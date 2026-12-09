#!/usr/bin/env bun
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const USAGE = `Screenshot the running app and /debug surfaces at laptop size in headless Chrome.

  capture.ts [target ...] [--size 1440x900] [--out <dir>] [--url <origin>] [--full]

  target     One or more of:
               debug               The /debug workbench index (full page)
               table               The live table at /
               <slug>              Any /debug/<slug> endpoint (e.g. renderer, cards, tone)
               renderer:passport   /debug/renderer with Green passport thrown open (+ motion log & pose check)
               renderer:move       /debug/renderer after hopping Green pawn to London (+ motion log & pose check)
               renderer:card       /debug/renderer after drawing the top card (+ motion log & pose check)
             Default when omitted: renderer renderer:passport cards tone
  --size     Viewport. Reference is 1440x900; 1280x720 is the smallest laptop supported.
  --out      Directory for output PNGs (default: temp dir outside the repo).
  --url      Origin of the running app (default: http://127.0.0.1:$UI_PORT).
  --full     Capture full scrolling height even for viewport targets.
  --hover    CSS selector to hover before shooting (verifies tooltips & top-layer occlusion).
  --click    CSS selector to click before shooting (verifies interactive states & overlays).
  --no-audit Skip automated overflow and top-layer occlusion checks.

The app must already be running (bun run dev). In a worktree, run under \`env-manager run --\`.`;

const SETTLE_MS = 900;
const STEP_TIMEOUT_MS = 18_000;
const DEFAULT_TARGETS = ["renderer", "renderer:passport", "cards", "tone"];
const RENDERER_ACTIONS = new Set(["passport", "move", "card"]);

const repoRoot = resolve(dirname(new URL(import.meta.url).pathname), "../../../..");
const catalogPath = join(repoRoot, "apps/ui/src/lib/debug/catalog.ts");
const knownSlugs = new Set<string>();
if (existsSync(catalogPath)) {
  const source = readFileSync(catalogPath, "utf8");
  for (const match of source.matchAll(/slug:\s*"([a-z0-9-]+)"/g)) {
    knownSlugs.add(match[1]!);
  }
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: "string", default: "1440x900" },
    out: { type: "string" },
    url: { type: "string" },
    full: { type: "boolean", default: false },
    hover: { type: "string" },
    click: { type: "string" },
    "no-audit": { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const size = /^(\d{3,5})x(\d{3,5})$/.exec(values.size);
if (!size) throw new Error(`--size must look like 1440x900, got ${values.size}`);
const width = Number(size[1]);
const height = Number(size[2]);
if (width < 1280) {
  throw new Error(`${values.size} is narrower than a laptop. DESIGN.md puts phones and narrow windows out of scope.`);
}

type ParsedTarget = {
  raw: string;
  fileStem: string;
  path: string;
  fullPage: boolean;
  rendererAction?: "passport" | "move" | "card";
};

function parseTarget(raw: string): ParsedTarget {
  if (raw === "debug") return { raw, fileStem: "debug", path: "/debug", fullPage: true };
  if (raw === "table") return { raw, fileStem: "table", path: "/", fullPage: values.full };
  const [slug, action] = raw.split(":");
  if (!slug || (knownSlugs.size > 0 && !knownSlugs.has(slug))) {
    throw new Error(`Unknown target "${raw}". Known slugs: ${[...knownSlugs].join(", ")}, debug, table`);
  }
  if (action !== undefined) {
    if (slug !== "renderer" || !RENDERER_ACTIONS.has(action)) {
      throw new Error(`Unsupported action "${action}" on "${slug}". Supported: renderer:passport, renderer:move, renderer:card`);
    }
    return {
      raw,
      fileStem: `renderer-${action}`,
      path: "/debug/renderer",
      fullPage: values.full,
      rendererAction: action as "passport" | "move" | "card",
    };
  }
  return {
    raw,
    fileStem: slug,
    path: `/debug/${slug}`,
    fullPage: values.full,
  };
}

const targets = (positionals.length > 0 ? positionals : DEFAULT_TARGETS).map(parseTarget);

if (!values.url && !process.env.UI_PORT) {
  throw new Error("UI_PORT is not set. Run from the repo root, or pass --url.");
}
const origin = (values.url ?? `http://127.0.0.1:${process.env.UI_PORT}`).replace(/\/$/, "");
await fetch(origin).catch(() => {
  throw new Error(`Nothing is serving ${origin}. Start the app with \`bun run dev\`, or pass --url.`);
});

const chromePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => path && existsSync(path));
if (!chromePath) throw new Error("No Chrome found. Set CHROME_PATH to a Chrome or Chromium binary.");

const outDir = resolve(values.out ?? (await mkdtemp(join(tmpdir(), "design-critic-"))));
await mkdir(outDir, { recursive: true });
const profileDir = await mkdtemp(join(tmpdir(), "design-critic-chrome-"));

const chrome = Bun.spawn(
  [
    chromePath,
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    "--use-gl=angle",
    "--use-angle=swiftshader",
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

async function devtoolsUrl(): Promise<string> {
  const decoder = new TextDecoder();
  let log = "";
  const deadline = setTimeout(() => chrome.kill(), STEP_TIMEOUT_MS);
  try {
    for await (const chunk of chrome.stderr) {
      log += decoder.decode(chunk);
      const found = /DevTools listening on (ws:\/\/\S+)/.exec(log);
      if (found) return found[1]!;
    }
  } finally {
    clearTimeout(deadline);
  }
  throw new Error(`Chrome exited before opening its DevTools port:\n${log}`);
}

type Pending = { resolve: (value: any) => void; reject: (error: Error) => void };

class Cdp {
  #socket: WebSocket;
  #nextId = 0;
  #pending = new Map<number, Pending>();
  onEvent: (method: string, params: any) => void = () => {};

  private constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id === undefined) return this.onEvent(message.method, message.params);
      const pending = this.#pending.get(message.id);
      this.#pending.delete(message.id);
      if (message.error) pending?.reject(new Error(`${message.error.message} (${message.error.code})`));
      else pending?.resolve(message.result);
    });
  }

  static connect(url: string): Promise<Cdp> {
    return new Promise((done, fail) => {
      const socket = new WebSocket(url);
      socket.addEventListener("open", () => done(new Cdp(socket)));
      socket.addEventListener("error", () => fail(new Error(`Could not connect to Chrome at ${url}`)));
    });
  }

  send(method: string, params: object = {}, sessionId?: string): Promise<any> {
    const id = ++this.#nextId;
    return new Promise((resolve, reject) => {
      this.#pending.set(id, { resolve, reject });
      this.#socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  close() {
    this.#socket.close();
  }
}

let cdp: Cdp | undefined;
try {
  cdp = await Cdp.connect(await devtoolsUrl());
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const page = (method: string, params: object = {}) => cdp!.send(method, params, sessionId);

  const pageErrors: string[] = [];
  cdp.onEvent = (method, params) => {
    if (method === "Runtime.exceptionThrown") {
      pageErrors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    }
  };

  await page("Page.enable");
  await page("Runtime.enable");
  await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });

  const evaluate = async (expression: string) => {
    const { result, exceptionDetails } = await page("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };

  const waitFor = async (expression: string, what: string) => {
    const deadline = Date.now() + STEP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (await evaluate(expression).catch(() => false)) return;
      await Bun.sleep(100);
    }
    throw new Error(`Timed out waiting for ${what} at ${await evaluate("location.href")}`);
  };

  const settle = async (extraMs = SETTLE_MS) => {
    await evaluate(`document.fonts.ready.then(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((done) => { i.onload = i.onerror = done; }))))`);
    await Bun.sleep(extraMs);
  };

  const shoot = async (name: string, fullPage: boolean, targetPath: string) => {
    const params: Record<string, unknown> = { format: "png" };
    if (fullPage) {
      const { cssContentSize } = await page("Page.getLayoutMetrics");
      params.captureBeyondViewport = true;
      params.clip = { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 };
    }
    const { data } = await page("Page.captureScreenshot", params);
    const file = join(outDir, `${name}-${width}x${height}.png`);
    await Bun.write(file, Buffer.from(data, "base64"));
    const { vertical, horizontal } = await evaluate(
      "({ vertical: document.documentElement.scrollHeight > innerHeight, horizontal: document.documentElement.scrollWidth > innerWidth })",
    );
    const scrollFlag =
      !fullPage && (horizontal || (targetPath === "/" && vertical))
        ? `  PAGE SCROLLS (DESIGN.md §1${horizontal ? ", horizontal" : ""})`
        : "";
    console.log(`${file}${scrollFlag}`);

    if (!values["no-audit"]) {
      const audit = await evaluate(`(() => {
        const overflows = [];
        for (const el of document.querySelectorAll("button, [role='button'], .glyph-name, .file-tag, .slip-title")) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (el.scrollWidth > el.clientWidth + 2) {
            const text = (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 40);
            overflows.push({ text, scrollW: Math.round(el.scrollWidth), clientW: Math.round(el.clientWidth) });
          }
        }
        const occlusions = [];
        for (const pop of document.querySelectorAll("[role='tooltip'], [data-top-layer]")) {
          const r = pop.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.left < -1 || r.top < -1 || r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1) {
            occlusions.push({ kind: "clipped-viewport", rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
          }
          const pts = [
            [r.left + r.width / 2, r.top + r.height / 2],
            [r.left + 8, r.top + 8],
            [r.right - 8, r.top + 8],
            [r.left + 8, r.bottom - 8],
            [r.right - 8, r.bottom - 8],
          ];
          for (const [x, y] of pts) {
            if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) continue;
            const hit = document.elementFromPoint(x, y);
            if (hit && !pop.contains(hit) && hit !== pop) {
              occlusions.push({ kind: "occluded", by: hit.tagName + (hit.className ? "." + String(hit.className).trim().split(/\\s+/)[0] : "") });
              break;
            }
          }
        }
        return { overflows: overflows.slice(0, 8), occlusions: occlusions.slice(0, 8) };
      })()`);
      for (const o of audit.overflows as { text: string; scrollW: number; clientW: number }[]) {
        console.log(`  AUDIT OVERFLOW: "${o.text}" (${o.scrollW}px > ${o.clientW}px)`);
      }
      for (const occ of audit.occlusions as { kind: string; by?: string; rect?: number[] }[]) {
        console.log(`  AUDIT LAYER: ${occ.kind} ${occ.by ? `by ${occ.by}` : JSON.stringify(occ.rect)}`);
      }
    }
  };

  for (const target of targets) {
    await page("Page.navigate", { url: `${origin}${target.path}` });
    await waitFor(`document.readyState === "complete"`, `${target.path} load`);

    if (target.path === "/debug/renderer") {
      await waitFor(`Boolean(window.__desk) && Boolean(document.querySelector(".frame canvas"))`, "3D desk canvas");
      await settle(1100);
    } else if (target.path === "/debug/cards") {
      await waitFor(`document.querySelectorAll("canvas").length > 0`, "city card canvases");
      await settle(700);
    } else {
      await settle(500);
    }

    if (target.rendererAction) {
      const actionMap = {
        passport: { call: `window.__desk.togglePassport("green")`, actor: "passport-green" },
        move: { call: `window.__desk.clickCity("london")`, actor: "pawn-green" },
        card: { call: `window.__desk.clickDeck()`, actor: "card-4" },
      } as const;
      const spec = actionMap[target.rendererAction];
      const report = await evaluate(`(async () => {
        const samples = [];
        const start = performance.now();
        ${spec.call};
        await new Promise((done) => {
          function sample() {
            const pose = window.__desk?.stage?.poses?.[${JSON.stringify(spec.actor)}];
            if (pose) samples.push({ t: Math.round(performance.now() - start), x: pose.x ?? 0, y: pose.y ?? 0, z: pose.z ?? 0, open: pose.open ?? 0 });
            if (performance.now() - start < 950) requestAnimationFrame(sample);
            else done();
          }
          requestAnimationFrame(sample);
        });
        let maxStep = 0;
        for (let i = 1; i < samples.length; i++) {
          const a = samples[i - 1], b = samples[i];
          const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
          if (d > maxStep) maxStep = d;
        }
        return {
          frames: samples.length,
          maxStepCm: Number((maxStep * 100).toFixed(2)),
          log: window.__desk?.stage?.log?.[0]?.lines ?? [],
        };
      })()`);
      await Bun.sleep(250);
      await shoot(target.fileStem, target.fullPage, target.path);
      console.log(`  motion(${target.rendererAction}): ${report.frames} frames, max step ${report.maxStepCm} cm`);
      for (const line of report.log as string[]) {
        console.log(`  seq: ${line}`);
      }
      continue;
    }

    if (values.click) {
      await evaluate(`document.querySelector(${JSON.stringify(values.click)})?.click()`);
      await Bun.sleep(600);
    }
    if (values.hover) {
      const box = await evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(values.hover)});
        if (!el) return null;
        el.scrollIntoView({ block: "center" });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (box) {
        await page("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y });
        await Bun.sleep(280);
      }
    }

    await shoot(target.fileStem, target.fullPage, target.path);
  }

  if (pageErrors.length > 0) {
    console.error(`\n${pageErrors.length} uncaught page ${pageErrors.length === 1 ? "error" : "errors"}:`);
    for (const error of new Set(pageErrors)) console.error(`  ${error.split("\n")[0]}`);
    process.exitCode = 1;
  }
} finally {
  cdp?.close();
  chrome.kill();
  await chrome.exited;
  await rm(profileDir, { recursive: true, force: true });
}
