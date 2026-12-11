#!/usr/bin/env bun
/**
 * Real-browser UI playtest CLI for Pandemic Legacy: Season 0.
 *
 * Drives 1..N isolated headless Chrome browser contexts (separate localStorage, IndexedDB, and WebRTC peers)
 * via Chrome DevTools Protocol over a lightweight local control daemon, letting human testers or playtest
 * sub-agents click real Svelte UI controls, type inputs, send shortcuts, capture screenshots, inspect live
 * DOM/HUD controls + engine state, assert zero console/overflow errors, and record UI mechanic coverage.
 *
 * Usage:
 *   bun scripts/ui-playtest-cli.ts start [--url http://127.0.0.1:14240] [--port 14299]
 *   bun scripts/ui-playtest-cli.ts open --session host [--path /] [--size 1440x900]
 *   bun scripts/ui-playtest-cli.ts state --session host
 *   bun scripts/ui-playtest-cli.ts click --session host (--testid ID | --text TEXT | --selector CSS)
 *   bun scripts/ui-playtest-cli.ts type --session host (--testid ID | --selector CSS) --value TEXT [--submit]
 *   bun scripts/ui-playtest-cli.ts key --session host --key KEY
 *   bun scripts/ui-playtest-cli.ts wait --session host (--testid ID | --text TEXT | --phase PHASE) [--ms 10000]
 *   bun scripts/ui-playtest-cli.ts shot --session host --out /tmp/shot.png
 *   bun scripts/ui-playtest-cli.ts resize --session host --size 1280x720
 *   bun scripts/ui-playtest-cli.ts coverage [--out path.json]
 *   bun scripts/ui-playtest-cli.ts errors [--session host]
 *   bun scripts/ui-playtest-cli.ts stop
 */
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const DEFAULT_PORT = 14299;
const DEFAULT_ORIGIN = "http://127.0.0.1:14240";

type Args = { cmd: string; flags: Record<string, string | boolean> };

function parseArgs(argv: string[]): Args {
  const [cmd = "help", ...rest] = argv;
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const tok = rest[i]!;
    if (!tok.startsWith("--")) continue;
    const eq = tok.indexOf("=");
    if (eq !== -1) {
      flags[tok.slice(2, eq)] = tok.slice(eq + 1);
    } else {
      const next = rest[i + 1];
      if (next && !next.startsWith("--")) {
        flags[tok.slice(2)] = next;
        i++;
      } else {
        flags[tok.slice(2)] = true;
      }
    }
  }
  return { cmd, flags };
}

function parseSize(raw: string | boolean | undefined): { width: number; height: number } {
  if (typeof raw !== "string") return { width: 1440, height: 900 };
  const m = /^(\d+)x(\d+)$/.exec(raw.trim());
  if (!m) throw new Error(`Invalid --size "${raw}", expected WIDTHxHEIGHT (e.g. 1440x900)`);
  return { width: Number(m[1]), height: Number(m[2]) };
}

class CdpClient {
  #ws: WebSocket;
  #nextId = 0;
  #pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  onEvent: (method: string, params: any, sessionId?: string) => void = () => {};

  constructor(ws: WebSocket) {
    this.#ws = ws;
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id === undefined) {
        this.onEvent(msg.method, msg.params, msg.sessionId);
        return;
      }
      const p = this.#pending.get(msg.id);
      this.#pending.delete(msg.id);
      if (msg.error) p?.reject(new Error(msg.error.message ?? JSON.stringify(msg.error)));
      else p?.resolve(msg.result);
    });
  }

  static connect(url: string): Promise<CdpClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => resolve(new CdpClient(ws)));
      ws.addEventListener("error", () => reject(new Error(`CDP WebSocket failed: ${url}`)));
    });
  }

  send(method: string, params: object = {}, sessionId?: string, timeoutMs = 15000): Promise<any> {
    const id = ++this.#nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error(`CDP timeout (${timeoutMs}ms) on ${method}`));
      }, timeoutMs);
      this.#pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.#ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  close() {
    this.#ws.close();
  }
}

type SessionTab = {
  name: string;
  browserContextId: string;
  targetId: string;
  sessionId: string;
  width: number;
  height: number;
  errors: string[];
};

type CoverageLog = {
  phases: Set<string>;
  months: Set<number>;
  decisions: Set<string>;
  testidsClicked: Set<string>;
  textsClicked: Set<string>;
  pathsVisited: Set<string>;
  actionsObserved: Set<string>;
  eventsObserved: Set<string>;
  branchesObserved: Set<string>;
  consoleErrors: { session: string; message: string }[];
  overflows: { session: string; path: string; detail: string }[];
};

async function runDaemon(origin: string, port: number) {
  const chromePath = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ].find((p) => p && existsSync(p));
  if (!chromePath) throw new Error("Chrome/Chromium binary not found; set CHROME_PATH");

  const profileDir = await mkdtemp(join(tmpdir(), "season0-ui-playtest-"));
  const chrome = Bun.spawn(
    [
      chromePath,
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "--use-gl=angle",
      process.platform === "darwin" ? "--use-angle=metal" : "--use-angle=swiftshader",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--mute-audio",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" },
  );

  const decoder = new TextDecoder();
  let stderrLog = "";
  let wsUrl = "";
  const stderrReader = chrome.stderr.getReader();
  while (true) {
    const { value, done } = await stderrReader.read();
    if (done) break;
    stderrLog += decoder.decode(value, { stream: true });
    const m = /DevTools listening on (ws:\/\/\S+)/.exec(stderrLog);
    if (m) {
      wsUrl = m[1]!;
      break;
    }
  }
  // Keep draining Chrome stderr so macOS pipe buffer never fills and stalls headless WebGL/SwiftShader.
  void (async () => {
    try {
      while (!(await stderrReader.read()).done) {
        // discard
      }
    } catch {
      // closed on shutdown
    }
  })();
  if (!wsUrl) throw new Error(`Chrome failed to expose DevTools:\n${stderrLog}`);

  const cdp = await CdpClient.connect(wsUrl);
  const tabs = new Map<string, SessionTab>();
  const tabBySessionId = new Map<string, SessionTab>();

  const cov: CoverageLog = {
    phases: new Set(),
    months: new Set(),
    decisions: new Set(),
    testidsClicked: new Set(),
    textsClicked: new Set(),
    pathsVisited: new Set(),
    actionsObserved: new Set(),
    eventsObserved: new Set(),
    branchesObserved: new Set(),
    consoleErrors: [],
    overflows: [],
  };

  cdp.onEvent = (method, params, sessionId) => {
    const tab = sessionId ? tabBySessionId.get(sessionId) : undefined;
    if (!tab) return;
    if (method === "Runtime.exceptionThrown") {
      const msg = `EXCEPTION: ${params.exceptionDetails?.exception?.description ?? params.exceptionDetails?.text ?? "unknown"}`;
      tab.errors.push(msg);
      cov.consoleErrors.push({ session: tab.name, message: msg });
    } else if (method === "Runtime.consoleAPICalled" && params.type === "error") {
      const msg = `CONSOLE: ${(params.args ?? []).map((a: any) => a.value ?? a.description ?? "").join(" ")}`;
      tab.errors.push(msg);
      cov.consoleErrors.push({ session: tab.name, message: msg });
    } else if (method === "Page.javascriptDialogOpening" && sessionId) {
      void cdp.send("Page.handleJavaScriptDialog", { accept: true }, sessionId).catch(() => {});
    }
  };

  const evalOn = async (tab: SessionTab, expression: string) => {
    const { result, exceptionDetails } = await cdp.send(
      "Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true },
      tab.sessionId,
    );
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text ?? "Eval failed");
    }
    return result?.value;
  };

  async function ensureTab(name: string, width: number, height: number): Promise<SessionTab> {
    const existing = tabs.get(name);
    if (existing) {
      if (existing.width !== width || existing.height !== height) {
        await cdp.send(
          "Emulation.setDeviceMetricsOverride",
          { width, height, deviceScaleFactor: 1, mobile: false },
          existing.sessionId,
        );
        existing.width = width;
        existing.height = height;
      }
      return existing;
    }
    const { browserContextId } = await cdp.send("Target.createBrowserContext", { disposeOnDetach: true });
    const { targetId } = await cdp.send("Target.createTarget", {
      url: "about:blank",
      browserContextId,
    });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    await cdp.send(
      "Emulation.setDeviceMetricsOverride",
      { width, height, deviceScaleFactor: 1, mobile: false },
      sessionId,
    );
    const tab: SessionTab = { name, browserContextId, targetId, sessionId, width, height, errors: [] };
    tabs.set(name, tab);
    tabBySessionId.set(sessionId, tab);
    return tab;
  }

  async function inspectTab(tab: SessionTab) {
    const snap = await evalOn(
      tab,
      `(() => {
        const isVisible = (el) => {
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) return false;
          const s = getComputedStyle(el);
          return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0;
        };
        const controls = [...document.querySelectorAll("button, a[href], input, textarea, [role='button'], [data-testid]")]
          .filter(isVisible)
          .slice(0, 90)
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              tag: el.tagName.toLowerCase(),
              testid: el.getAttribute("data-testid") || undefined,
              text: (el.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 80) || undefined,
              aria: el.getAttribute("aria-label") || undefined,
              placeholder: el.getAttribute("placeholder") || undefined,
              value: "value" in el && typeof el.value === "string" ? el.value.slice(0, 40) : undefined,
              disabled: Boolean(el.disabled || el.getAttribute("aria-disabled") === "true"),
              pressed: el.getAttribute("aria-pressed") || undefined,
              rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
            };
          });
        const headings = [...document.querySelectorAll("h1, h2, h3")]
          .filter(isVisible)
          .map((el) => (el.textContent || "").replace(/\\s+/g, " ").trim())
          .filter(Boolean)
          .slice(0, 12);
        const overflow = {
          viewport: [window.innerWidth, window.innerHeight],
          scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
          ok: document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight,
        };
        const dbg = window.DEBUG;
        const view = dbg?.getView?.() ?? null;
        const game = view?.game ?? null;
        const summary = view
          ? {
              phase: view.phase,
              month: view.campaign.month,
              monthName: view.campaign.monthName,
              attempt: view.campaign.attempt,
              branch: view.campaign.branch,
              funding: view.campaign.funding,
              readingsCount: view.campaign.readingsCount,
              openedBoxes: view.campaign.openedBoxes,
              openedDoorsCount: view.campaign.openedDoors.length,
              seats: view.table.seats.map((s) => ({ seat: s.seat, name: s.name })),
              decisionOwner: view.decisionOwner,
              canUndo: view.canUndo,
              optionCount: view.options.length,
              optionSample: view.options.slice(0, 16).map((o) => ({ key: o.key, category: o.category, label: o.label })),
              game: game
                ? {
                    turn: game.turn,
                    active: game.active,
                    actionsLeft: game.actionsLeft,
                    threatLevel: game.threatLevel,
                    playerDeckCount: game.playerDeckCount,
                    threatDeckCount: game.threatDeckCount,
                    pendingTop: game.pendingTop,
                    outcome: game.outcome,
                    objectives: game.objectives.map((o) => ({ id: o.id, title: o.title, status: o.status })),
                    activePlayer: game.players[game.active]
                      ? {
                          location: game.players[game.active].location,
                          infiltration: game.players[game.active].infiltration,
                          hand: game.players[game.active].hand.map((h) => ({ id: h.id, kind: h.card.kind, city: h.card.city, event: h.card.event, symptom: h.card.symptom })),
                        }
                      : null,
                  }
                : null,
            }
          : null;
        return {
          url: location.href,
          path: location.pathname + location.search,
          headings,
          overflow,
          controls,
          view: summary,
        };
      })()`,
    );

    if (snap?.path) cov.pathsVisited.add(snap.path);
    if (snap?.overflow && !snap.overflow.ok) {
      cov.overflows.push({
        session: tab.name,
        path: snap.path,
        detail: `scroll=${snap.overflow.scroll.join("x")} > viewport=${snap.overflow.viewport.join("x")}`,
      });
    }
    if (snap?.view) {
      cov.phases.add(snap.view.phase);
      cov.months.add(snap.view.month);
      cov.branchesObserved.add(snap.view.branch);
      if (snap.view.game?.pendingTop?.t) cov.decisions.add(snap.view.game.pendingTop.t);
      for (const opt of snap.view.optionSample ?? []) {
        if (opt.category === "action") cov.actionsObserved.add(String(opt.key).split(":")[0]!);
        if (opt.category === "event") cov.eventsObserved.add(String(opt.key).split(":")[1] ?? opt.key);
      }
    }
    return { ...snap, errors: tab.errors };
  }

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      cdp.close();
    } catch {}
    try {
      chrome.kill();
    } catch {}
    await rm(profileDir, { recursive: true, force: true }).catch(() => {});
  };

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/health") {
        return Response.json({ ok: true, origin, sessions: [...tabs.keys()] });
      }
      if (req.method !== "POST") return new Response("POST required", { status: 405 });
      const body = (await req.json()) as Record<string, any>;
      try {
        switch (url.pathname) {
          case "/open": {
            const name = String(body.session || "host");
            const size = parseSize(body.size);
            const tab = await ensureTab(name, size.width, size.height);
            const path = String(body.path || "/");
            const fullUrl = path.startsWith("http") ? path : `${origin.replace(/\/$/, "")}${path.startsWith("/") ? "" : "/"}${path}`;
            await cdp.send("Page.navigate", { url: fullUrl }, tab.sessionId);
            await Bun.sleep(900);
            return Response.json({ ok: true, state: await inspectTab(tab) });
          }

          case "/resize": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            const size = body.width && body.height
              ? { width: Number(body.width), height: Number(body.height) }
              : parseSize(body.size);
            await cdp.send(
              "Emulation.setDeviceMetricsOverride",
              { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: false },
              tab.sessionId,
            );
            tab.width = size.width;
            tab.height = size.height;
            await Bun.sleep(300);
            return Response.json({ ok: true, state: await inspectTab(tab) });
          }

          case "/state": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            return Response.json({ ok: true, state: await inspectTab(tab) });
          }

          case "/click": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            const { testid, text, selector } = body;
            const clicked = await evalOn(
              tab,
              `(() => {
                const vis = (el) => {
                  const r = el.getBoundingClientRect();
                  const s = getComputedStyle(el);
                  return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
                };
                let el = null;
                const tid = ${JSON.stringify(testid ?? null)};
                const txt = ${JSON.stringify(text ?? null)};
                const sel = ${JSON.stringify(selector ?? null)};
                if (tid) el = document.querySelector('[data-testid="' + CSS.escape(tid) + '"]');
                else if (sel) el = document.querySelector(sel);
                else if (txt) {
                  const needle = txt.toLowerCase();
                  const all = [...document.querySelectorAll("button, a, [role='button'], [data-testid]")].filter(vis);
                  el = all.find((n) => (n.textContent || "").replace(/\\s+/g, " ").trim().toLowerCase() === needle)
                    || all.find((n) => (n.textContent || "").replace(/\\s+/g, " ").trim().toLowerCase().includes(needle));
                }
                if (!el) return null;
                if (el.disabled) throw new Error("Element is disabled: " + (el.getAttribute("data-testid") || el.textContent?.trim()));
                el.click();
                return {
                  testid: el.getAttribute("data-testid") || null,
                  text: (el.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 80),
                };
              })()`,
            );
            if (!clicked) {
              return Response.json(
                { ok: false, error: `No matching visible element (testid=${testid}, text=${text}, selector=${selector})` },
                { status: 404 },
              );
            }
            if (clicked.testid) cov.testidsClicked.add(clicked.testid);
            if (clicked.text) cov.textsClicked.add(clicked.text);
            await Bun.sleep(350);
            return Response.json({ ok: true, clicked, state: await inspectTab(tab) });
          }

          case "/type": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            const { testid, selector, value, submit } = body;
            const ok = await evalOn(
              tab,
              `(() => {
                const tid = ${JSON.stringify(testid ?? null)};
                const sel = ${JSON.stringify(selector ?? null)};
                const val = ${JSON.stringify(String(value ?? ""))};
                const el = tid ? document.querySelector('[data-testid="' + CSS.escape(tid) + '"]') : (sel ? document.querySelector(sel) : document.activeElement);
                if (!el || !("value" in el)) return false;
                el.focus();
                el.value = val;
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
                if (${Boolean(submit)} && el.form) {
                  el.form.requestSubmit();
                }
                return true;
              })()`,
            );
            if (!ok) return Response.json({ ok: false, error: "Input element not found" }, { status: 404 });
            await Bun.sleep(250);
            return Response.json({ ok: true, state: await inspectTab(tab) });
          }

          case "/key": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            const key = String(body.key || "Escape");
            await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key }, tab.sessionId);
            await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key }, tab.sessionId);
            await Bun.sleep(250);
            return Response.json({ ok: true, state: await inspectTab(tab) });
          }

          case "/wait": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            const { testid, text, phase, ms = 10000 } = body;
            const deadline = Date.now() + Number(ms);
            while (Date.now() < deadline) {
              const matched = await evalOn(
                tab,
                `(() => {
                  const tid = ${JSON.stringify(testid ?? null)};
                  const txt = ${JSON.stringify(text ?? null)};
                  const ph = ${JSON.stringify(phase ?? null)};
                  if (tid && document.querySelector('[data-testid="' + CSS.escape(tid) + '"]')) return true;
                  if (txt && document.body.innerText.toLowerCase().includes(txt.toLowerCase())) return true;
                  if (ph && window.DEBUG?.getView?.()?.phase === ph) return true;
                  return false;
                })()`,
              ).catch(() => false);
              if (matched) return Response.json({ ok: true, state: await inspectTab(tab) });
              await Bun.sleep(150);
            }
            return Response.json({ ok: false, error: "Wait timed out", state: await inspectTab(tab) }, { status: 408 });
          }

          case "/eval": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            const result = await evalOn(tab, String(body.expr || "null"));
            return Response.json({ ok: true, result });
          }

          case "/shot": {
            const tab = tabs.get(String(body.session || "host"));
            if (!tab) return Response.json({ ok: false, error: "Session not open" }, { status: 404 });
            const out = String(body.out || join(tmpdir(), `season0-${tab.name}-${Date.now()}.png`));
            await mkdir(dirname(out), { recursive: true });
            const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }, tab.sessionId);
            await writeFile(out, Buffer.from(data, "base64"));
            return Response.json({ ok: true, file: out, width: tab.width, height: tab.height });
          }

          case "/coverage": {
            const report = {
              phases: [...cov.phases].sort(),
              months: [...cov.months].sort((a, b) => a - b),
              decisions: [...cov.decisions].sort(),
              actionsObserved: [...cov.actionsObserved].sort(),
              eventsObserved: [...cov.eventsObserved].sort(),
              branchesObserved: [...cov.branchesObserved].sort(),
              testidsClicked: [...cov.testidsClicked].sort(),
              pathsVisited: [...cov.pathsVisited].sort(),
              consoleErrors: cov.consoleErrors,
              overflows: cov.overflows,
            };
            if (body.out) {
              await mkdir(dirname(String(body.out)), { recursive: true });
              await writeFile(String(body.out), JSON.stringify(report, null, 2));
            }
            return Response.json({ ok: true, coverage: report });
          }

          case "/errors": {
            const sess = body.session ? tabs.get(String(body.session)) : null;
            const list = sess ? sess.errors : cov.consoleErrors;
            return Response.json({ ok: true, count: list.length, errors: list, overflows: cov.overflows });
          }

          case "/stop": {
            setTimeout(async () => {
              server.stop(true);
              await shutdown();
              process.exit(0);
            }, 50);
            return Response.json({ ok: true, stopped: true });
          }

          default:
            return Response.json({ ok: false, error: `Unknown endpoint ${url.pathname}` }, { status: 404 });
        }
      } catch (err) {
        return Response.json(
          { ok: false, error: err instanceof Error ? err.message : String(err) },
          { status: 500 },
        );
      }
    },
  });

  process.on("SIGINT", async () => {
    server.stop(true);
    await shutdown();
    process.exit(0);
  });
  process.on("SIGTERM", async () => {
    server.stop(true);
    await shutdown();
    process.exit(0);
  });

  console.log(`UI playtest daemon listening on http://127.0.0.1:${port} -> ${origin}`);
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv.slice(2));
  const port = Number(flags.port || DEFAULT_PORT);
  const origin = String(flags.url || DEFAULT_ORIGIN);
  const base = `http://127.0.0.1:${port}`;

  if (cmd === "daemon") {
    await runDaemon(origin, port);
    return;
  }

  if (cmd === "start") {
    const alive = await fetch(`${base}/health`).then((r) => r.ok).catch(() => false);
    if (alive) {
      console.log(JSON.stringify({ ok: true, alreadyRunning: true, port }));
      return;
    }
    const child = Bun.spawn(
      ["bun", import.meta.path, "daemon", `--url=${origin}`, `--port=${port}`],
      { stdout: "ignore", stderr: "ignore", detached: true },
    );
    child.unref();
    for (let i = 0; i < 60; i++) {
      await Bun.sleep(150);
      const ok = await fetch(`${base}/health`).then((r) => r.ok).catch(() => false);
      if (ok) {
        console.log(JSON.stringify({ ok: true, started: true, port, origin }));
        return;
      }
    }
    throw new Error(`UI playtest daemon failed to start on port ${port}`);
  }

  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    console.log("Usage: bun scripts/ui-playtest-cli.ts <start|open|state|click|type|key|wait|eval|shot|resize|coverage|errors|stop> [flags]");
    return;
  }

  const res = await fetch(`${base}/${cmd}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(flags),
  }).catch(() => null);

  if (!res) {
    if (cmd === "stop") {
      console.log(JSON.stringify({ ok: true, stopped: true }));
      return;
    }
    throw new Error(`Daemon not running on port ${port}. Start it with: ./scripts/ui-playtest-cli.ts start`);
  }
  const json = await res.json();
  if (cmd === "stop") {
    for (let i = 0; i < 20; i++) {
      await Bun.sleep(100);
      const stillAlive = await fetch(`${base}/health`).then((r) => r.ok).catch(() => false);
      if (!stillAlive) break;
    }
  }
  console.log(JSON.stringify(json, null, 2));
  if (!json.ok) process.exitCode = 1;
}

await main();
