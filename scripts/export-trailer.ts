#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { encodeWav16, renderTrailerScore } from "../apps/ui/src/lib/trailer/audioScore.ts";
import { TRAILER_DURATION_MS, TRAILER_FPS } from "../apps/ui/src/lib/trailer/storyboard.ts";

const USAGE = `Export the Pandemic Legacy: Season 0 launch trailer to a 1080p MP4 with 48 kHz stereo score.

  ./scripts/export-trailer.ts [--out docs/media/trailer.mp4] [--poster docs/media/trailer-poster.png]
                              [--fps 30] [--scale 1.5] [--url http://127.0.0.1:PORT]
                              [--keyframes-only <dir>] [--software]

  --out             Output MP4 path (default: docs/media/trailer.mp4)
  --poster          Hero poster PNG path (default: docs/media/trailer-poster.png)
  --fps             Frame rate (default: 30)
  --scale           Device pixel ratio on the 1280x720 cinema frame (1.5 -> 1920x1080 Full HD)
  --url             Existing running UI origin (if omitted, starts a temporary Vite server automatically)
  --keyframes-only  Capture 14 director keyframe PNGs into <dir> instead of encoding full video
  --software        Use SwiftShader software WebGL instead of hardware ANGLE`;

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "docs/media/trailer.mp4" },
    poster: { type: "string", default: "docs/media/trailer-poster.png" },
    fps: { type: "string", default: String(TRAILER_FPS) },
    scale: { type: "string", default: "1.5" },
    url: { type: "string" },
    "keyframes-only": { type: "string" },
    software: { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const repoRoot = resolve(dirname(new URL(import.meta.url).pathname), "..");
const outPath = resolve(repoRoot, values.out);
const posterPath = resolve(repoRoot, values.poster);
const fps = Number(values.fps);
const dpr = Number(values.scale);
if (!Number.isFinite(fps) || fps <= 0 || fps > 60) throw new Error(`Invalid --fps: ${values.fps}`);
if (!Number.isFinite(dpr) || dpr <= 0 || dpr > 3) throw new Error(`Invalid --scale: ${values.scale}`);

const VIEW_W = 1280;
const VIEW_H = 720;
const POSTER_MS = 26_600;
const STEP_TIMEOUT_MS = 30_000;

const chromePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p));
if (!chromePath) throw new Error("No Chrome binary found. Set CHROME_PATH.");

const ffmpegPath = Bun.which("ffmpeg");
if (!values["keyframes-only"] && !ffmpegPath) {
  throw new Error("ffmpeg is required on PATH to encode the MP4 trailer.");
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
      const msg = JSON.parse(String(event.data));
      if (msg.id === undefined) return this.onEvent(msg.method, msg.params);
      const p = this.#pending.get(msg.id);
      this.#pending.delete(msg.id);
      if (msg.error) p?.reject(new Error(`${msg.error.message} (${msg.error.code})`));
      else p?.resolve(msg.result);
    });
  }

  static connect(url: string): Promise<Cdp> {
    return new Promise((done, fail) => {
      const socket = new WebSocket(url);
      socket.addEventListener("open", () => done(new Cdp(socket)));
      socket.addEventListener("error", () => fail(new Error(`Could not connect to Chrome CDP at ${url}`)));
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

async function waitForHttp(origin: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${origin}/debug/trailer?capture=1`);
      if (res.ok) return;
    } catch {
      // keep polling until server is listening
    }
    await Bun.sleep(200);
  }
  throw new Error(`Timed out waiting for UI server at ${origin}`);
}

const workDir = await mkdtemp(join(tmpdir(), "season0-trailer-"));
const profileDir = join(workDir, "chrome-profile");
await mkdir(profileDir, { recursive: true });

let devServer: Bun.Subprocess | null = null;
let chrome: Bun.Subprocess | null = null;
let cdp: Cdp | null = null;

try {
  let origin = values.url?.replace(/\/$/, "");
  if (!origin) {
    const port = 19420 + Math.floor(Math.random() * 400);
    origin = `http://127.0.0.1:${port}`;
    console.log(`Starting temporary Vite UI server on ${origin}…`);
    devServer = Bun.spawn(
      ["bun", "--filter", "@repo/ui", "dev", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
      {
        cwd: repoRoot,
        stdout: "ignore",
        stderr: "pipe",
      },
    );
    await waitForHttp(origin, 25_000);
  } else {
    await waitForHttp(origin, 5_000);
  }

  const glArgs = values.software
    ? ["--use-gl=angle", "--use-angle=swiftshader"]
    : process.platform === "darwin"
      ? ["--use-gl=angle", "--use-angle=metal"]
      : ["--use-gl=angle", "--use-angle=swiftshader"];

  chrome = Bun.spawn(
    [
      chromePath,
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      ...glArgs,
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

  const devtoolsUrl = await (async () => {
    const decoder = new TextDecoder();
    let log = "";
    const timer = setTimeout(() => chrome?.kill(), STEP_TIMEOUT_MS);
    try {
      for await (const chunk of chrome.stderr as ReadableStream<Uint8Array>) {
        log += decoder.decode(chunk);
        const m = /DevTools listening on (ws:\/\/\S+)/.exec(log);
        if (m) return m[1]!;
      }
    } finally {
      clearTimeout(timer);
    }
    throw new Error(`Chrome exited before exposing DevTools:\n${log}`);
  })();

  cdp = await Cdp.connect(devtoolsUrl);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const page = (method: string, params: object = {}) => cdp!.send(method, params, sessionId);

  const pageErrors: string[] = [];
  cdp.onEvent = (method, params) => {
    if (method === "Runtime.exceptionThrown") {
      const msg = params.exceptionDetails.exception?.description ?? params.exceptionDetails.text;
      console.error("  [page error]", msg);
      pageErrors.push(msg);
    }
    if (method === "Runtime.consoleAPICalled" && params.type === "error") {
      const txt = (params.args ?? []).map((a: any) => a.value ?? a.description ?? "").join(" ");
      console.error("  [console.error]", txt);
    }
  };

  await page("Page.enable");
  await page("Runtime.enable");
  await page("Emulation.setDeviceMetricsOverride", {
    width: VIEW_W,
    height: VIEW_H,
    deviceScaleFactor: dpr,
    mobile: false,
  });

  const evaluate = async (expression: string) => {
    const { result, exceptionDetails } = await page("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };

  const waitFor = async (expression: string, label: string) => {
    const deadline = Date.now() + STEP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (await evaluate(expression).catch(() => false)) return;
      await Bun.sleep(120);
    }
    throw new Error(`Timed out waiting for ${label}`);
  };

  console.log(`Loading ${origin}/debug/trailer?capture=1 (${Math.round(VIEW_W * dpr)}x${Math.round(VIEW_H * dpr)})…`);
  await page("Page.navigate", { url: `${origin}/debug/trailer?capture=1` });
  await waitFor(`Boolean(window.__trailer) && window.__trailer.isReady()`, "trailer stage assets & 3D desk");
  await Bun.sleep(400);

  const capturePng = async (ms: number): Promise<Buffer> => {
    await evaluate(`window.__trailer.seek(${ms})`);
    const { data } = await page("Page.captureScreenshot", { format: "png" });
    return Buffer.from(data, "base64");
  };

  if (values["keyframes-only"]) {
    const keyDir = resolve(values["keyframes-only"]);
    await mkdir(keyDir, { recursive: true });
    const keyframes = [
      ["01-cold-iris", 650],
      ["02-cold-desk", 2200],
      ["03-passport-3d", 3850],
      ["04-passport-burned", 5950],
      ["05-vehicles-travel", 7400],
      ["06-handler-coop", 10200],
      ["07-handler-morris", 11100],
      ["08-handler-sabik", 12100],
      ["09-cards-escalation", 14600],
      ["10-moscow-explosion", 16220],
      ["11-medusa-outbreak", 17420],
      ["12-pearl-breach", 21450],
      ["13-sabik-unmasked", 22450],
      ["14-macro-blast", 23600],
      ["15-climax-eruption", 24820],
      ["16-title-slam", 26400],
    ] as const;
    for (const [name, ms] of keyframes) {
      const png = await capturePng(ms);
      const file = join(keyDir, `${name}.png`);
      await Bun.write(file, png);
      console.log(`  keyframe ${name} (${ms} ms) -> ${file}`);
    }
    if (pageErrors.length > 0) {
      throw new Error(`Page errors during keyframe capture:\n${pageErrors.join("\n")}`);
    }
    process.exit(0);
  }

  // 1. Render sample-accurate 48 kHz stereo soundtrack WAV
  console.log("Synthesizing 48 kHz stereo 1962 espionage score & foley…");
  const audioT0 = performance.now();
  const score = renderTrailerScore(48_000);
  const wavPath = join(workDir, "score.wav");
  await Bun.write(wavPath, encodeWav16(score));
  console.log(`  score.wav ready in ${Math.round(performance.now() - audioT0)} ms`);

  // 2. Capture hero poster PNG
  await mkdir(dirname(outPath), { recursive: true });
  await mkdir(dirname(posterPath), { recursive: true });
  await Bun.write(posterPath, await capturePng(POSTER_MS));
  console.log(`  poster saved -> ${posterPath}`);

  // 3. Stream deterministic frames directly into ffmpeg H.264 + AAC encoder
  const totalFrames = Math.round((TRAILER_DURATION_MS / 1000) * fps);
  const frameStepMs = 1000 / fps;
  console.log(`Rendering ${totalFrames} frames at ${fps} fps (${Math.round(VIEW_W * dpr)}x${Math.round(VIEW_H * dpr)})…`);

  const ffmpeg = Bun.spawn(
    [
      ffmpegPath!,
      "-y",
      "-f",
      "image2pipe",
      "-vcodec",
      "png",
      "-framerate",
      String(fps),
      "-i",
      "pipe:0",
      "-i",
      wavPath,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "libx264",
      "-preset",
      "slow",
      "-crf",
      "23",
      "-maxrate",
      "4500k",
      "-bufsize",
      "9000k",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "48000",
      "-movflags",
      "+faststart",
      "-shortest",
      outPath,
    ],
    { stdin: "pipe", stdout: "ignore", stderr: "pipe" },
  );

  const ffmpegStderrPromise = new Response(ffmpeg.stderr as ReadableStream<Uint8Array>).text();
  const renderT0 = performance.now();

  for (let i = 0; i < totalFrames; i++) {
    const ms = Math.min(TRAILER_DURATION_MS, i * frameStepMs);
    const png = await capturePng(ms);
    ffmpeg.stdin.write(png);
    if ((i + 1) % 60 === 0 || i === totalFrames - 1) {
      const elapsedSec = (performance.now() - renderT0) / 1000;
      const rate = (i + 1) / Math.max(0.01, elapsedSec);
      const pct = Math.round(((i + 1) / totalFrames) * 100);
      console.log(`  [${String(pct).padStart(3)}%] frame ${i + 1}/${totalFrames} (${(ms / 1000).toFixed(2)}s) · ${rate.toFixed(1)} fps`);
    }
  }
  await ffmpeg.stdin.end();

  const exitCode = await ffmpeg.exited;
  const ffmpegLog = await ffmpegStderrPromise;
  if (exitCode !== 0) {
    throw new Error(`ffmpeg exited with code ${exitCode}:\n${ffmpegLog}`);
  }

  if (pageErrors.length > 0) {
    throw new Error(`Uncaught browser errors during export:\n${pageErrors.join("\n")}`);
  }

  const stat = await Bun.file(outPath).stat();
  console.log(`\nExported launch trailer -> ${outPath} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
} finally {
  cdp?.close();
  if (chrome) {
    chrome.kill();
    await chrome.exited;
  }
  if (devServer) {
    devServer.kill();
    await devServer.exited;
  }
  await rm(workDir, { recursive: true, force: true });
}
