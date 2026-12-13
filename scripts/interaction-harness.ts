#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export type ViewportSize = { width: number; height: number };

export type SelectorTarget =
  | { testid: string }
  | { selector: string }
  | { text: string };

export type Point = { x: number; y: number };
export type Control = Point & {
  label: string;
  text: string;
  kind: string;
  disabled: boolean;
  focused: boolean;
  selected: boolean;
  value?: string;
};
export type Screen = {
  status: string[];
  controls: Control[];
  scroll: boolean;
};

export function controlCaption({ label, text }: Control) {
  return text && text !== label ? `${label} (${text})` : label;
}

// Runs in the page. Measure the same exposed pixels we can point at, including partial stacks.
function readScreen(aim?: Point): Screen {
  const selector = "button, a[href], input, textarea, select, summary, [role=button], [role=slider], [tabindex='0']";
  function ownerOf(hit: Element) {
    return hit.closest(selector) ?? hit.closest("canvas");
  }
  function visible(element: Element) {
    return !element.closest("[inert]") && element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }
  function point(element: Element, r: DOMRect, control: boolean) {
    const left = Math.max(0, r.left);
    const right = Math.min(innerWidth, r.right);
    const top = Math.max(0, r.top);
    const bottom = Math.min(innerHeight, r.bottom);
    if (right - left < 2 || bottom - top < 2) return;
    // Inspection slips and arrival notices intentionally let the pointer hit the board below.
    if (!control && element.closest(":popover-open, [role=tooltip], [role=status]") && getComputedStyle(element).pointerEvents === "none") {
      const x = (left + right) / 2;
      const y = (top + bottom) / 2;
      const dialog = document.elementFromPoint(x, y)?.closest("dialog:modal, [aria-modal=true]");
      if (!dialog || dialog.contains(element)) return { x, y };
    }
    if (control && aim) {
      const hit = document.elementFromPoint(aim.x, aim.y);
      if (hit && ownerOf(hit) === element) return aim;
    }
    for (const dy of [0.5, 0.15, 0.85]) {
      for (const dx of [0.5, 0.15, 0.85, 0.04, 0.96]) {
        const x = Math.floor(left + (right - left) * dx);
        const y = Math.floor(top + (bottom - top) * dy);
        const hit = document.elementFromPoint(x, y);
        if (hit && (control ? ownerOf(hit) === element : element.contains(hit) || hit.contains(element))) {
          return { x, y };
        }
      }
    }
  }
  const status: string[] = [];
  const words = new Map<Element, string[]>();
  const range = new Range();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    const text = node.textContent?.trim().replace(/\s+/g, " ");
    if (!parent || !text || parent.closest("svg, script, style, select") || !visible(parent)) continue;
    range.selectNodeContents(node);
    if (!Array.from(range.getClientRects()).some((r) => point(parent, r, false))) continue;
    const owner = ownerOf(parent);
    if (owner) {
      const parts = words.get(owner) ?? [];
      parts.push(text);
      words.set(owner, parts);
    } else status.push(text);
  }

  const controls: Control[] = [];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector + ", canvas"))) {
    if (!visible(el)) continue;
    const pos = point(el, el.getBoundingClientRect(), true);
    if (!pos) continue;
    const field = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement ? el : null;
    const text = words.get(el)?.join(" ") ?? "";
    const kind = field?.type ?? el.getAttribute("role") ?? el.localName;
    const picture = el instanceof HTMLCanvasElement ? el.closest("[role=img]") : null;
    const label = el.ariaLabel || picture?.ariaLabel || field?.labels?.[0]?.innerText?.trim() || el.getAttribute("placeholder") || text || el.title || kind;
    controls.push({
      ...pos, label: label.replace(/\s+/g, " ").trim(), text, kind,
      disabled: el.matches(":disabled, [aria-disabled=true]"),
      focused: el === document.activeElement,
      selected: el.matches(":checked, [aria-pressed=true], [aria-selected=true], [aria-checked=true]"),
      value: field instanceof HTMLSelectElement ? field.selectedOptions[0]?.text :
        field && !["password", "checkbox", "radio", "file"].includes(kind) ? field.value : undefined,
    });
  }
  return { status, controls, scroll: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight };
}

const keyCodes: Record<string, number> = {
  Backspace: 8, Tab: 9, Enter: 13, Escape: 27, Space: 32, PageUp: 33, PageDown: 34,
  End: 35, Home: 36, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Delete: 46,
};
const editableTypes = ["text", "search", "password", "email", "tel", "url", "number", "textarea"];

export type LayoutAudit = {
  pageScroll: { vertical: boolean; horizontal: boolean };
  overflows: { text: string; scrollW: number; clientW: number }[];
  topLayerIssues: { kind: string; detail: string }[];
};

export type MotionMeasurement = {
  actor: string;
  newDeskSequences: string[];
  newSequencerSequences: string[];
  frames: number;
  startPose: Record<string, number> | null;
  endPose: Record<string, number> | null;
  totalDelta: number;
  maxStep: number;
  hasMidTransitionSample: boolean;
  midSampleProgress: number | null;
};

export type MotionExpectation = {
  /** Actor name in `window.__desk.stage.poses` (e.g. `pawn-green`, `threat-marker`, `card-4`, `ring`). */
  actor: string;
  /** Optional channel subset to measure displacement over (defaults to all numeric channels on the actor pose). */
  channels?: readonly string[];
  /** Minimum total channel delta expected during the animation (default > 0.001). */
  minDelta?: number;
  /** Maximum single-frame jump allowed before flagging a teleport (optional). */
  maxAllowedStep?: number;
  /** Require at least one mid-flight sample strictly between start and end (default true). */
  requireMidFlight?: boolean;
  /** Require at least one new Stage sequence entry (default true). */
  requireSequenceLog?: boolean;
  /** How long to sample `requestAnimationFrame` poses in ms (default 800). */
  sampleMs?: number;
};

const DEFAULT_TIMEOUT_MS = 18_000;

export function parseViewportSize(raw: string): ViewportSize {
  const m = /^(\d{3,5})x(\d{3,5})$/.exec(raw.trim());
  if (!m) throw new Error(`Invalid viewport "${raw}", expected WIDTHxHEIGHT (e.g. 1440x900)`);
  const width = Number(m[1]);
  const height = Number(m[2]);
  if (width < 1280) {
    throw new Error(`${raw} is narrower than a laptop (min 1280px). AGENTS.md puts phones and narrow windows out of scope.`);
  }
  return { width, height };
}

export function resolveChromeBinary(): string {
  const found = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error("No Chrome/Chromium binary found. Set CHROME_PATH.");
  return found;
}

export async function resolveAppOrigin(explicitUrl?: string): Promise<string> {
  const raw = explicitUrl ?? (process.env.UI_PORT ? `http://127.0.0.1:${process.env.UI_PORT}` : undefined);
  if (!raw) {
    throw new Error("App origin not specified and UI_PORT is unset. Pass --url or run under `env-manager run --`.");
  }
  const origin = raw.replace(/\/$/, "");
  await fetch(origin).catch(() => {
    throw new Error(`Nothing is serving ${origin}. Start the app with \`bun run dev\` or pass --url.`);
  });
  return origin;
}

type PendingCall = { resolve: (v: any) => void; reject: (e: Error) => void };

class CdpConnection {
  #ws: WebSocket;
  #nextId = 0;
  #pending = new Map<number, PendingCall>();
  onEvent: (method: string, params: any) => void = () => {};

  private constructor(ws: WebSocket) {
    this.#ws = ws;
    const disconnected = () => {
      for (const pending of this.#pending.values()) pending.reject(new Error("Chrome disconnected. Reopen this seat."));
      this.#pending.clear();
    };
    ws.addEventListener("close", disconnected);
    ws.addEventListener("error", disconnected);
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id === undefined) {
        this.onEvent(msg.method, msg.params);
        return;
      }
      const pending = this.#pending.get(msg.id);
      this.#pending.delete(msg.id);
      if (msg.error) pending?.reject(new Error(`${msg.error.message} (${msg.error.code})`));
      else pending?.resolve(msg.result);
    });
  }

  get connected() {
    return this.#ws.readyState === WebSocket.OPEN;
  }

  static connect(url: string): Promise<CdpConnection> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const failed = () => reject(new Error("Could not connect to Chrome DevTools."));
      ws.addEventListener("open", () => {
        ws.removeEventListener("close", failed);
        ws.removeEventListener("error", failed);
        resolve(new CdpConnection(ws));
      });
      ws.addEventListener("close", failed);
      ws.addEventListener("error", failed);
    });
  }

  send(method: string, params: object = {}, sessionId?: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<any> {
    if (!this.connected) return Promise.reject(new Error("Chrome disconnected. Reopen this seat."));
    const id = ++this.#nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error(`CDP timeout (${timeoutMs}ms) on ${method}`));
      }, timeoutMs);
      this.#pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.#ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  close() {
    this.#ws.close();
  }
}

export class BrowserHarness {
  readonly origin: string;
  #chrome?: ReturnType<typeof Bun.spawn>;
  #profileDir?: string;
  #cdp: CdpConnection;
  #sessionId: string;
  #size: ViewportSize;
  #errors: string[] = [];

  private constructor(
    origin: string,
    chrome: ReturnType<typeof Bun.spawn> | undefined,
    profileDir: string | undefined,
    cdp: CdpConnection,
    sessionId: string,
    size: ViewportSize,
  ) {
    this.origin = origin;
    this.#chrome = chrome;
    this.#profileDir = profileDir;
    this.#cdp = cdp;
    this.#sessionId = sessionId;
    this.#size = size;

    cdp.onEvent = (method, params) => {
      if (method === "Runtime.exceptionThrown") {
        const msg = params.exceptionDetails?.exception?.description ?? params.exceptionDetails?.text ?? "Uncaught exception";
        this.#errors.push(`EXCEPTION: ${msg}`);
      } else if (method === "Runtime.consoleAPICalled" && params.type === "error") {
        const msg = (params.args ?? []).map((a: any) => a.value ?? a.description ?? "").join(" ");
        this.#errors.push(`CONSOLE: ${msg}`);
      }
    };
  }

  static async #attach(
    origin: string, size: ViewportSize, cdp: CdpConnection, targetId: string,
    chrome?: ReturnType<typeof Bun.spawn>, temporaryProfile?: string,
  ) {
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    const harness = new BrowserHarness(origin, chrome, temporaryProfile, cdp, sessionId, size);
    await harness.resize(size.width, size.height);
    return harness;
  }

  static async reconnect(origin: string, size: ViewportSize, profileDir: string) {
    const portFile = Bun.file(join(profileDir, "DevToolsActivePort"));
    if (!await portFile.exists()) return;
    const endpoint = /^(\d+)\n(\/devtools\/browser\/[\da-f-]+)\s*$/i.exec(await portFile.text());
    if (!endpoint) return;
    const cdp = await CdpConnection.connect(`ws://127.0.0.1:${endpoint[1]}${endpoint[2]}`).catch(() => null);
    if (!cdp) return;
    try {
      const { targetInfos } = await cdp.send("Target.getTargets");
      const page = targetInfos.find((t: { type: string; url: string }) => t.type === "page" && t.url.startsWith(origin + "/"));
      if (!page) throw new Error("The existing browser has no matching table tab.");
      return await BrowserHarness.#attach(origin, size, cdp, page.targetId);
    } catch (error) {
      cdp.close();
      throw error;
    }
  }

  static async launch(options: {
    origin: string;
    size?: ViewportSize;
    swiftshader?: boolean;
    profileDir?: string;
  }): Promise<BrowserHarness> {
    const chromePath = resolveChromeBinary();
    const size = options.size ?? { width: 1440, height: 932 };
    const profileDir = options.profileDir ?? await mkdtemp(join(tmpdir(), "season0-harness-"));

    await mkdir(profileDir, { recursive: true, mode: 0o700 });
    const glAngle = options.swiftshader || process.platform !== "darwin" ? "swiftshader" : "metal";
    const chrome = Bun.spawn(
      [
        chromePath,
        "--headless=new",
        "--remote-debugging-port=0",
        `--user-data-dir=${profileDir}`,
        "--use-gl=angle",
        `--use-angle=${glAngle}`,
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-crash-reporter",
        "--hide-scrollbars",
        "--mute-audio",
        "about:blank",
      ],
      { stdout: "ignore", stderr: "pipe" },
    );

    const decoder = new TextDecoder();
    let stderrLog = "";
    let wsUrl = "";
    const reader = chrome.stderr.getReader();
    // A detached macOS crash handler can inherit stderr and keep the runner alive after Chrome exits.
    void chrome.exited.then(() => reader.cancel()).catch(() => {});
    const deadline = setTimeout(() => chrome.kill(), DEFAULT_TIMEOUT_MS);
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        stderrLog += decoder.decode(value, { stream: true });
        const found = /DevTools listening on (ws:\/\/\S+)/.exec(stderrLog);
        if (found) {
          wsUrl = found[1]!;
          break;
        }
      }
    } finally {
      clearTimeout(deadline);
    }
    // Keep draining Chrome stderr so the macOS pipe buffer never stalls WebGL.
    void (async () => {
      try {
        while (!(await reader.read()).done) {}
      } catch {}
    })();

    if (!wsUrl) {
      chrome.kill();
      await chrome.exited;
      if (!options.profileDir) await rm(profileDir, { recursive: true, force: true });
      throw new Error(`Chrome exited before opening DevTools:\n${stderrLog}`);
    }

    let cdp: CdpConnection | undefined;
    try {
      cdp = await CdpConnection.connect(wsUrl);
      const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
      return await BrowserHarness.#attach(options.origin, size, cdp, targetId, chrome, options.profileDir ? undefined : profileDir);
    } catch (error) {
      cdp?.close();
      chrome.kill();
      await chrome.exited;
      if (!options.profileDir) await rm(profileDir, { recursive: true, force: true });
      throw error;
    }
  }

  get connected() {
    return this.#cdp.connected && (!this.#chrome || this.#chrome.exitCode === null);
  }

  get size(): ViewportSize {
    return this.#size;
  }

  get errors(): readonly string[] {
    return this.#errors;
  }

  clearErrors(): void {
    this.#errors = [];
  }

  assertNoErrors(context = "page"): void {
    if (this.#errors.length > 0) {
      throw new Error(`Uncaught browser errors during ${context}:\n  ${[...new Set(this.#errors)].join("\n  ")}`);
    }
  }

  async cdp(method: string, params: object = {}): Promise<any> {
    return this.#cdp.send(method, params, this.#sessionId);
  }

  async evaluate<T = any>(expression: string): Promise<T> {
    const { result, exceptionDetails } = await this.cdp("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text ?? "Runtime.evaluate failed");
    }
    return result?.value as T;
  }

  async resize(width: number, height: number): Promise<void> {
    if (width < 1280) {
      throw new Error(`Refusing resize below laptop width (1280px): ${width}x${height}`);
    }
    this.#size = { width, height };
    await this.cdp("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await Bun.sleep(150);
  }

  async waitFor(expression: string, what: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (!this.connected) throw new Error("Chrome disconnected. Reopen this seat.");
      const ok = await this.evaluate<boolean>(`Boolean(${expression})`).catch(() => false);
      if (ok) return;
      await Bun.sleep(80);
    }
    const href = await this.evaluate<string>("location.href").catch(() => "(unknown)");
    throw new Error(`Timed out after ${timeoutMs}ms waiting for ${what} at ${href}`);
  }

  async settle(extraMs = 600): Promise<void> {
    await this.evaluate(
      `document.fonts.ready.then(() => Promise.all([...document.images].filter((i) => !i.complete && i.loading !== "lazy").map((i) => i.decode())))`,
    );
    await Bun.sleep(extraMs);
  }

  async goto(path: string, options: { settleMs?: number } = {}): Promise<void> {
    const url = path.startsWith("http") ? path : `${this.origin}${path.startsWith("/") ? path : `/${path}`}`;
    await this.cdp("Page.navigate", { url });
    await this.waitFor(`document.readyState === "complete"`, `${path} load`);
    if (options.settleMs !== 0) {
      await this.settle(options.settleMs ?? 500);
    }
  }

  async reload(): Promise<void> {
    const previous = await this.evaluate<number>("performance.timeOrigin");
    await this.cdp("Page.reload");
    await this.waitFor(`performance.timeOrigin !== ${previous} && document.readyState === "complete"`, "reload");
    await this.settle(900);
  }

  async screen(aim?: Point): Promise<Screen> {
    return this.evaluate<Screen>(`(${readScreen.toString()})(${JSON.stringify(aim)})`);
  }

  async locate(target: SelectorTarget | Point, aim?: Point): Promise<Point & { text: string; kind?: string }> {
    if ("x" in target) {
      const { x, y } = target;
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= this.size.width || y >= this.size.height) {
        throw new Error("Point outside the viewport");
      }
      return { x, y, text: `${x},${y}` };
    }
    if ("text" in target) {
      const needle = target.text.trim().toLowerCase();
      const { controls } = await this.screen(aim);
      const matches = controls.filter((c) => controlCaption(c).toLowerCase().includes(needle));
      const exact = matches.filter((c) => [c.label, c.text, controlCaption(c)].some((s) => s.toLowerCase() === needle));
      const choices = exact.length ? exact : matches;
      if (!needle || choices.length !== 1) {
        throw new Error(choices.length ? "Ambiguous control. Give its full label or x,y." : "No exposed control matches. Check state or scroll.");
      }
      const control = choices[0]!;
      return { x: control.x, y: control.y, kind: control.kind, text: control.label };
    }
    const selector = "testid" in target ? `'[data-testid="' + CSS.escape(${JSON.stringify(target.testid)}) + '"]'` : JSON.stringify(target.selector);
    const pos = await this.evaluate<(Point & { text: string }) | null>(`(() => {
      const el = document.querySelector(${selector});
      if (!el) return null;
      el.scrollIntoView({ block: "nearest" });
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (!el.contains(document.elementFromPoint(x, y))) return null;
      return { x, y, text: (el.textContent || "").trim() };
    })()`);
    if (!pos) throw new Error(`Target not exposed: ${JSON.stringify(target)}`);
    return pos;
  }

  async #aim(target: SelectorTarget | Point): Promise<Point> {
    const { x, y, text } = await this.locate(target);
    await this.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    if ("text" in target) {
      await Bun.sleep(100);
      const current = await this.locate(target, { x, y });
      if (current.text !== text || current.x !== x || current.y !== y) {
        throw new Error("Control moved on hover. Check state and aim again.");
      }
    }
    return { x, y };
  }

  async click(target: SelectorTarget | Point, settleMs = 250): Promise<void> {
    const pos = await this.#aim(target);
    await this.cdp("Input.dispatchMouseEvent", { type: "mousePressed", ...pos, button: "left", buttons: 1, clickCount: 1 });
    await this.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", ...pos, button: "left", clickCount: 1 });
    if (settleMs > 0) await Bun.sleep(settleMs);
  }

  async hover(target: SelectorTarget | Point, settleMs = 280): Promise<void> {
    const { x, y } = await this.locate(target);
    await this.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    if (settleMs > 0) await Bun.sleep(settleMs);
  }

  async drag(from: SelectorTarget | Point, to: SelectorTarget | Point): Promise<void> {
    const start = await this.#aim(from);
    const end = await this.locate(to);
    let pos = start;
    await this.cdp("Input.dispatchMouseEvent", { type: "mousePressed", ...start, button: "left", buttons: 1, clickCount: 1 });
    try {
      for (let i = 1; i <= 24; i++) {
        pos = { x: start.x + (end.x - start.x) * i / 24, y: start.y + (end.y - start.y) * i / 24 };
        await this.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", ...pos, button: "left", buttons: 1 });
        await Bun.sleep(16);
      }
    } finally {
      await this.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", ...pos, button: "left", clickCount: 1 });
    }
    await Bun.sleep(250);
  }

  async scroll(target: SelectorTarget | Point, deltaY: number, deltaX = 0): Promise<void> {
    const { x, y } = await this.locate(target);
    await this.cdp("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX, deltaY });
    await Bun.sleep(250);
  }

  async fill(label: string, value: string): Promise<void> {
    const field = await this.locate({ text: label });
    if (!field.kind || !editableTypes.includes(field.kind)) {
      throw new Error("Give the label of an editable field.");
    }
    await this.click({ text: label });
    if (!(await this.screen()).controls.some((control) => control.focused && control.label === field.text)) {
      throw new Error("Could not focus that field.");
    }
    await this.type(value, true);
  }

  async type(text: string, replace = false): Promise<void> {
    if (!await this.evaluate(`(() => {
      const el = document.activeElement;
      return el?.isContentEditable || (el?.matches("input, textarea") && !el.matches(":disabled, [readonly]") && ${JSON.stringify(editableTypes)}.includes(el.type));
    })()`)) {
      throw new Error("Focus an editable field first.");
    }
    if (replace) {
      await this.pressKey(process.platform === "darwin" ? "Meta+a" : "Ctrl+a", 0);
      if (!text) await this.pressKey("Backspace", 0);
    }
    if (text) await this.cdp("Input.insertText", { text });
    await Bun.sleep(150);
  }

  async pressKey(combo: string, settleMs = 200): Promise<void> {
    const parts = combo.split("+");
    const key = parts.pop()!;
    const flags = new Map([["Alt", 1], ["Ctrl", 2], ["Meta", 4], ["Shift", 8]]);
    let modifiers = 0;
    for (const part of parts) {
      const flag = flags.get(part);
      if (!flag) throw new Error(`Unknown modifier: ${part}`);
      modifiers |= flag;
    }
    const code = /^[a-z]$/i.test(key) ? "Key" + key.toUpperCase() : /^\d$/.test(key) ? "Digit" + key : key;
    const windowsVirtualKeyCode = keyCodes[key] ?? (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
    const press = { key: key === "Space" ? " " : key, code, windowsVirtualKeyCode, modifiers };
    const text = modifiers & 7 ? undefined : key === "Enter" ? "\r" : press.key.length === 1 ? press.key : undefined;
    await this.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...press, text, commands: combo === "Meta+a" ? ["selectAll"] : undefined });
    await this.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...press });
    if (settleMs > 0) await Bun.sleep(settleMs);
  }

  async screenshot(filePath: string, options: { fullPage?: boolean } = {}): Promise<string> {
    await mkdir(dirname(filePath), { recursive: true });
    const params: Record<string, unknown> = { format: "png" };
    if (options.fullPage) {
      const { cssContentSize } = await this.cdp("Page.getLayoutMetrics");
      params.captureBeyondViewport = true;
      params.clip = { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 };
    }
    const { data } = await this.cdp("Page.captureScreenshot", params);
    await Bun.write(filePath, Buffer.from(data, "base64"));
    return filePath;
  }

  async auditLayout(): Promise<LayoutAudit> {
    return this.evaluate<LayoutAudit>(`(() => {
      const pageScroll = {
        vertical: document.documentElement.scrollHeight > window.innerHeight + 1,
        horizontal: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
      const overflows = [];
      for (const el of document.querySelectorAll("button, [role='button'], .glyph-name, .file-tag, .slip-title")) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (el.scrollWidth > el.clientWidth + 2) {
          const text = (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 48);
          overflows.push({ text, scrollW: Math.round(el.scrollWidth), clientW: Math.round(el.clientWidth) });
        }
      }
      const topLayerIssues = [];
      for (const pop of document.querySelectorAll("[role='tooltip'], [data-top-layer]")) {
        const r = pop.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.left < -1 || r.top < -1 || r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1) {
          topLayerIssues.push({
            kind: "clipped-viewport",
            detail: JSON.stringify([Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]),
          });
        }
        const pts = [
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.left + 8, r.top + 8],
          [r.right - 8, r.top + 8],
        ];
        for (const [x, y] of pts) {
          if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) continue;
          const hit = document.elementFromPoint(x, y);
          if (hit && !pop.contains(hit) && hit !== pop) {
            topLayerIssues.push({
              kind: "occluded",
              detail: hit.tagName + (hit.className ? "." + String(hit.className).trim().split(/\\s+/)[0] : ""),
            });
            break;
          }
        }
      }
      return { pageScroll, overflows: overflows.slice(0, 12), topLayerIssues: topLayerIssues.slice(0, 12) };
    })()`);
  }

  /**
   * Executes a live trigger (JS expression in page context) while sampling `window.__desk.stage.poses[actor]`
   * across animation frames and tracking newly appended Stage sequence descriptions.
   */
  async measureMotion(
    triggerExpression: string,
    expectation: MotionExpectation,
  ): Promise<MotionMeasurement> {
    const sampleMs = expectation.sampleMs ?? 800;
    const channels = expectation.channels ?? null;
    const measurement = await this.evaluate<MotionMeasurement>(`(async () => {
      const desk = window.__desk;
      if (!desk?.stage) throw new Error("window.__desk.stage is missing on this page");
      const seqStage = window.__sequencer?.stage ?? null;
      const actor = ${JSON.stringify(expectation.actor)};
      const channelFilter = ${JSON.stringify(channels)};

      const readPose = () => {
        const raw = desk.stage.poses?.[actor];
        if (!raw) return null;
        const out = {};
        for (const [k, v] of Object.entries(raw)) {
          if (typeof v === "number" && (!channelFilter || channelFilter.includes(k))) out[k] = v;
        }
        return out;
      };

      const dist = (a, b) => {
        if (!a || !b) return 0;
        let sumSq = 0;
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const k of keys) {
          const d = (b[k] ?? 0) - (a[k] ?? 0);
          sumSq += d * d;
        }
        return Math.sqrt(sumSq);
      };

      const prevDeskMaxId = desk.stage.recent?.[0]?.id ?? 0;
      const prevSeqMaxId = seqStage?.recent?.[0]?.id ?? 0;
      const startPose = readPose();
      const samples = [];
      const start = performance.now();

      const triggerResult = await (async () => { ${triggerExpression} })();
      if (triggerResult && typeof triggerResult === "object" && "error" in triggerResult && triggerResult.error) {
        throw new Error(String(triggerResult.error));
      }

      await new Promise((done) => {
        function tick() {
          const elapsed = performance.now() - start;
          const pose = readPose();
          if (pose) samples.push({ t: Math.round(elapsed), pose });
          if (elapsed < ${sampleMs}) requestAnimationFrame(tick);
          else done();
        }
        requestAnimationFrame(tick);
      });

      const endPose = samples.at(-1)?.pose ?? readPose();
      let maxStep = 0;
      for (let i = 1; i < samples.length; i++) {
        const step = dist(samples[i - 1].pose, samples[i].pose);
        if (step > maxStep) maxStep = step;
      }

      // Measure peak displacement from start across all samples (handles transient pulses like ring.drawn 0->1->0)
      let peakDist = 0;
      let peakPose = endPose;
      for (const s of samples) {
        const d = dist(startPose, s.pose);
        if (d > peakDist) {
          peakDist = d;
          peakPose = s.pose;
        }
      }
      const totalDelta = Math.max(dist(startPose, endPose), peakDist);

      let hasMidTransitionSample = false;
      let midSampleProgress = null;
      if (totalDelta > 1e-5 && startPose && peakPose) {
        for (const s of samples) {
          const fromStart = dist(startPose, s.pose);
          const toPeak = dist(s.pose, peakPose);
          if (fromStart > totalDelta * 0.05 && toPeak > totalDelta * 0.05) {
            hasMidTransitionSample = true;
            midSampleProgress = Number((fromStart / totalDelta).toFixed(3));
            break;
          }
        }
      }

      const newDeskSequences = (desk.stage.recent ?? [])
        .filter((e) => e.id > prevDeskMaxId && Array.isArray(e.actors) && e.actors.includes(actor))
        .map((e) => e.name)
        .reverse();
      const newSequencerSequences = (seqStage?.recent ?? [])
        .filter((e) => e.id > prevSeqMaxId && Array.isArray(e.actors) && e.actors.includes(actor))
        .map((e) => e.name)
        .reverse();

      return {
        actor,
        newDeskSequences,
        newSequencerSequences,
        frames: samples.length,
        startPose,
        endPose,
        totalDelta: Number(totalDelta.toFixed(5)),
        maxStep: Number(maxStep.toFixed(5)),
        hasMidTransitionSample,
        midSampleProgress,
      };
    })()`);

    this.assertNoErrors(`measureMotion(${expectation.actor})`);

    const minDelta = expectation.minDelta ?? 0.001;
    const requireMidFlight = expectation.requireMidFlight ?? true;
    const requireSequenceLog = expectation.requireSequenceLog ?? true;
    const totalNewSeqs = measurement.newDeskSequences.length + measurement.newSequencerSequences.length;

    if (requireSequenceLog && totalNewSeqs === 0) {
      throw new Error(
        `Motion expectation failed for "${expectation.actor}": 0 new Stage sequences moved actor "${expectation.actor}" (likely silent snap).`,
      );
    }
    if (measurement.totalDelta < minDelta) {
      throw new Error(
        `Motion expectation failed for "${expectation.actor}": totalDelta=${measurement.totalDelta} < minDelta=${minDelta}`,
      );
    }
    if (requireMidFlight && !measurement.hasMidTransitionSample) {
      throw new Error(
        `Motion expectation failed for "${expectation.actor}": no mid-transition frame detected across ${measurement.frames} frames (totalDelta=${measurement.totalDelta}, maxStep=${measurement.maxStep}) — element snapped instead of interpolating.`,
      );
    }
    if (expectation.maxAllowedStep !== undefined && measurement.maxStep > expectation.maxAllowedStep) {
      throw new Error(
        `Motion expectation failed for "${expectation.actor}": maxStep=${measurement.maxStep} exceeded maxAllowedStep=${expectation.maxAllowedStep} (teleport detected).`,
      );
    }

    return measurement;
  }

  async dispose(): Promise<void> {
    const chrome = this.#chrome;
    await this.#cdp.send("Browser.close", {}, undefined, 2000).catch(() => chrome?.kill());
    this.#cdp.close();
    if (chrome) {
      const timeout = setTimeout(() => chrome.kill("SIGKILL"), 3000);
      await chrome.exited;
      clearTimeout(timeout);
    }
    if (this.#profileDir) await rm(this.#profileDir, { recursive: true, force: true });
  }
}

export type InteractionCase = {
  name: string;
  run: (harness: BrowserHarness) => Promise<string | void>;
};

export async function runInteractionSuite(
  cases: readonly InteractionCase[],
  options: { origin: string; size?: ViewportSize; swiftshader?: boolean },
): Promise<{ passed: number; failed: number }> {
  const harness = await BrowserHarness.launch(options);
  let passed = 0;
  let failed = 0;
  try {
    for (const tc of cases) {
      harness.clearErrors();
      const started = performance.now();
      try {
        const note = await tc.run(harness);
        const ms = Math.round(performance.now() - started);
        console.log(`PASS  ${tc.name} (${ms}ms)${note ? ` — ${note}` : ""}`);
        passed++;
      } catch (err) {
        const ms = Math.round(performance.now() - started);
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`FAIL  ${tc.name} (${ms}ms)\n      ${msg}`);
        failed++;
      }
    }
  } finally {
    await harness.dispose();
  }
  return { passed, failed };
}
