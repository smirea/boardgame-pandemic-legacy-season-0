#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { MILESTONES } from "@repo/game/scenarios.ts";

const USAGE = `Screenshot the table at each /debug milestone, at laptop size, in a headless Chrome.

  capture.ts [milestone ...] [--size 1440x900] [--out <dir>] [--url <origin>]

  milestone  Ids from packages/game/src/scenarios.ts (default: all of them), or "debug" for the /debug gallery.
  --size     Viewport. The reference is 1440x900; 1280x720 is the smallest laptop the table must hold at.
  --out      Where the PNGs go (default: a new folder in the system temp directory, never the repo).
  --url      The running app (default: http://127.0.0.1:$UI_PORT).

The app must already be running (bun run dev). In a worktree, run this under \`env-manager run --\` so UI_PORT is
the worktree's own port.`;

// The /debug loader announces each scenario with a toast that stays up for 2.6 s and would sit in every shot.
const SETTLE_MS = 3200;
const STEP_TIMEOUT_MS = 15_000;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: "string", default: "1440x900" },
    out: { type: "string" },
    url: { type: "string" },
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
if (width < 1280) throw new Error(`${values.size} is narrower than a laptop. DESIGN.md puts phones and narrow windows out of scope.`);

const known = new Map(MILESTONES.map((m, i) => [m.id as string, { ...m, order: i + 1 }]));
const targets = positionals.length > 0 ? positionals : [...known.keys()];
const unknown = targets.filter((id) => id !== "debug" && !known.has(id));
if (unknown.length > 0) throw new Error(`Unknown milestone: ${unknown.join(", ")}. Known: debug, ${[...known.keys()].join(", ")}`);

if (!values.url && !process.env.UI_PORT) throw new Error("UI_PORT is not set. Run from the repo root, or pass --url.");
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
    const { result, exceptionDetails } = await page("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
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

  const settle = async () => {
    await evaluate(`document.fonts.ready.then(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((done) => { i.onload = i.onerror = done; }))))`);
    await Bun.sleep(SETTLE_MS);
  };

  const shoot = async (name: string, fullPage: boolean) => {
    const params: Record<string, unknown> = { format: "png" };
    if (fullPage) {
      const { cssContentSize } = await page("Page.getLayoutMetrics");
      params.captureBeyondViewport = true;
      params.clip = { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 };
    }
    const { data } = await page("Page.captureScreenshot", params);
    const file = join(outDir, `${name}-${width}x${height}.png`);
    await Bun.write(file, Buffer.from(data, "base64"));
    const scrolls = !fullPage && (await evaluate("document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth"));
    console.log(`${file}${scrolls ? "  PAGE SCROLLS (DESIGN.md §1)" : ""}`);
  };

  for (const id of targets) {
    await page("Page.navigate", { url: `${origin}/debug` });
    await waitFor(`document.querySelectorAll("button.milestone-card").length > 0`, "the /debug milestone launcher");

    if (id === "debug") {
      await settle();
      await shoot("00-debug", true);
      continue;
    }

    const milestone = known.get(id)!;
    const clicked = await evaluate(`(() => {
      const label = ${JSON.stringify(milestone.label)};
      const button = [...document.querySelectorAll("button.milestone-card")].find((b) => b.querySelector("strong")?.textContent?.trim() === label);
      button?.click();
      return Boolean(button);
    })()`);
    if (!clicked) throw new Error(`/debug has no launcher labelled "${milestone.label}" for ${id}`);
    await waitFor(`location.pathname === "/"`, `${id} to open the table`);
    await settle();
    await shoot(`${String(milestone.order).padStart(2, "0")}-${id}`, false);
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
