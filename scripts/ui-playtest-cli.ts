#!/usr/bin/env bun
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { BrowserHarness, controlCaption, parseViewportSize, resolveAppOrigin, type Screen } from "./interaction-harness.ts";

const help = `./scripts/ui-playtest-cli.ts start RUN URL HOST [PEER ...]   (serve for foreground)
./scripts/ui-playtest-cli.ts RUN SEAT [command ...]          (omit command for shell)
./scripts/ui-playtest-cli.ts stop RUN

open [WIDTHxHEIGHT] [URL or /path]  | state | wait | resize WIDTHxHEIGHT | reload
click TARGET    hover TARGET    scroll x,y dy [dx]    key Space    type TEXT
drag FROM | TO
fill LABEL | VALUE
shot [reason]
note none/essential/optional | intent | expected | observed | emphasis
notes | images | help | quit
Targets are unique labels, substrings or x,y. Quote the entire argument containing | in a shell.
Example: ./scripts/ui-playtest-cli.ts run1 host fill 'Your name | Pat'`;

type Stamp = { game: string; turn: number };
type Frame = {
  time: string;
  seat: string;
  frame: number;
  viewport: string;
  step: string;
  table: Stamp | null;
  screenshot?: string;
};
type Ledger = {
  origin: string;
  seats: string[];
  sizes: Record<string, string>;
  frames: Record<string, Frame>;
  turns: Record<string, number>;
  captures: number;
  images: Record<string, string>;
};

function name(value: string) {
  if (!/^[a-z][a-z0-9-]{0,23}$/.test(value) || Object.hasOwn(Object.prototype, value)) {
    throw new Error("Use 1–24 lowercase letters, digits or hyphens starting with a letter.");
  }
  return value;
}

function target(raw: string) {
  if (!raw.trim()) throw new Error("Give a control label or x,y.");
  const m = /^(\d+),(\d+)$/.exec(raw.trim());
  return m ? { x: Number(m[1]), y: Number(m[2]) } : { text: raw.trim() };
}

function fields(raw: string, count: number) {
  const values = raw.split("|").map((part) => part.trim());
  if (values.length !== count || values.some((v) => !v)) throw new Error(`Expected ${count} non-empty fields separated by |. See help.`);
  return values;
}

function describe(screen: Screen) {
  const lines = screen.controls.map((c) => [
    `${c.x},${c.y}`, c.focused && "FOCUS", c.disabled && "disabled", c.selected && "selected",
    c.kind !== "button" && c.kind, controlCaption(c), c.value !== undefined && JSON.stringify(c.value),
  ].filter(Boolean).join(" "));
  return [screen.scroll && "Document scrolls", screen.status.join(" · "), ...lines].filter(Boolean).join("\n")
    || "No exposed controls or text yet. Run state again or take a shot.";
}

// Debug campaign also uses .live. Count only the poster route's live table, never a replay.
function table(browser: BrowserHarness) {
  return browser.evaluate<Stamp | null>(`(() => {
    if (location.pathname !== "/") return null;
    const header = document.querySelector('.live [data-orders] header [data-mission]');
    if (!header || header.closest("[inert]")) return null;
    const turn = header.dataset.turn ? Number(header.dataset.turn) : Number(/^Turn (\\d+)$/.exec(header.innerText.trim())?.[1]);
    const game = header.dataset.mission || document.querySelector('.live .date')?.innerText.replace(/\\s+/g, " ").trim();
    return Number.isInteger(turn) && turn > 0 && game ? { game, turn } : null;
  })()`);
}

function message(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function serve(root: string, socket: string, origin: string, seats: string[]) {
  if (!seats.length || new Set(seats.map(name)).size !== seats.length) throw new Error("Supply distinct seats, host first.");
  const path = join(root, "ledger.json");
  const ledger: Ledger = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {
    origin, seats, sizes: {}, frames: {}, turns: {}, captures: 0, images: {},
  };
  if (origin !== ledger.origin || seats.join() !== ledger.seats.join()) {
    throw new Error("Resume with the original URL and ordered seats, or use a fresh run.");
  }
  const browsers = new Map<string, BrowserHarness>();
  const seen = new Map<string, string>();
  function snapshot(seat: string, screen: Screen) {
    const labels = screen.controls.map(({ label, text, value, disabled, selected }) => [label, text, value, disabled, selected]);
    return JSON.stringify([screen.status, labels, ledger.images[seat]]);
  }
  function connected(seat: string) {
    const browser = browsers.get(seat);
    if (browser?.connected) return browser;
    browsers.delete(seat);
  }
  const file = (seat: string, kind: string) => join(root, seat, kind + ".jsonl");
  const append = (seat: string, kind: string, row: object) => appendFileSync(file(seat, kind), JSON.stringify(row) + "\n");
  function save() {
    writeFileSync(path + ".new", JSON.stringify(ledger, null, 2));
    renameSync(path + ".new", path);
  }
  const completed = () => Object.values(ledger.turns).reduce((sum, v) => sum + v, 0);
  const receiver = () => seats[ledger.captures % seats.length]!;
  const stamp = () => new Date().toISOString();
  function frame(seat: string, step: string, current: Stamp | null): Frame {
    return {
      seat, step, table: current, time: stamp(), viewport: ledger.sizes[seat]!,
      frame: ledger.frames[seat]?.frame ?? 0,
    };
  }
  async function capture(seat: string, browser: BrowserHarness, info: Frame, reason: string, turn?: number) {
    const id = turn ? `turn-${turn}` : `frame-${info.frame}-${Date.now()}`;
    const path = join(root, seat, id + ".png");
    await browser.screenshot(path + ".new");
    renameSync(path + ".new", path);
    ledger.images[seat] = path;
    append(seat, "screenshots", { ...info, reason, completed: turn, screenshot: path });
    return path;
  }

  async function observe() {
    const host = connected(seats[0]!);
    if (!host) return;
    const current = await table(host);
    if (!current) return;
    const previous = ledger.turns[current.game] ?? 0;
    // Training can restart with exactly the same date. Archive its prior advances once.
    if (current.turn === 1 && previous > 0) {
      ledger.turns[`${current.game} #${Object.keys(ledger.turns).length}`] = previous;
      ledger.turns[current.game] = 0;
      save();
    } else if (current.turn - 1 > previous) {
      ledger.turns[current.game] = current.turn - 1;
      save();
    }
    const due = (ledger.captures + 1) * 3;
    if (completed() < due) return;
    const seat = receiver();
    const browser = connected(seat);
    if (!browser) return;
    const view = await table(browser);
    if (!view || view.game !== current.game || view.turn !== current.turn) return;
    if (await browser.evaluate<boolean>(`!!document.querySelector('.live .board[aria-busy="true"]')`)) return;
    await capture(seat, browser, frame(seat, "rotation", view), "rotation", due);
    ledger.captures++;
    save();
  }

  async function open(seat: string, arg: string) {
    const parts = arg ? arg.split(/\s+/) : [];
    const size = /^\d+x/.test(parts[0] ?? "") ? parts.shift()! : ledger.sizes[seat] ?? "1440x932";
    const { width, height } = parseViewportSize(size);
    if (parts.length > 1) throw new Error("open [WIDTHxHEIGHT] [URL or /path]");
    const url = new URL(parts[0] ?? "/", origin);
    if (url.origin !== origin) throw new Error("Use the run's origin for every seat.");
    let browser = connected(seat);
    const profileDir = join(root, ".profiles", seat);
    browser ??= await BrowserHarness.reconnect(origin, parseViewportSize(ledger.sizes[seat] ?? size), profileDir);
    if (browser) {
      browsers.set(seat, browser);
      if (parts.length) throw new Error("Already open. Use the visible controls or reload.");
      if (size !== ledger.sizes[seat]) await browser.resize(width, height);
    } else {
      browser = await BrowserHarness.launch({ origin, size: { width, height }, profileDir }).catch((error) => {
        console.error(stamp(), seat, message(error));
        throw new Error("Could not launch Chrome. Ask the lead to check the runner log.");
      });
      try {
        await browser.goto(url.href, { settleMs: 900 });
      } catch (error) {
        await browser.dispose();
        throw error;
      }
      browsers.set(seat, browser);
    }
    ledger.sizes[seat] = size;
    save();
    return browser;
  }

  async function command(seat: string, cmd: string, arg: string) {
    if (!seats.includes(seat)) throw new Error("Unknown seat.");
    if (cmd === "notes" || cmd === "images") {
      const notes = file(seat, cmd === "notes" ? "feedback" : "screenshots");
      return existsSync(notes) ? readFileSync(notes, "utf8").trim() : "No entries yet.";
    }
    const browser = cmd === "open" ? await open(seat, arg) : connected(seat);
    if (!browser) throw new Error("Open this seat first.");
    const current = await table(browser);
    const last = ledger.frames[seat];
    if (cmd === "note" || cmd === "shot") {
      const info = last ?? frame(seat, "open", current);
      if (cmd === "shot") {
        const path = await capture(seat, browser, frame(seat, info.step, current), arg || "directed");
        if (last) last.screenshot = path;
        save();
        return path;
      }
      const [finding, intent, expected, observed, emphasis] = fields(arg, 5);
      if (!["none", "essential", "optional"].includes(finding!)) throw new Error("Use none, essential or optional.");
      if (!info.screenshot && finding !== "none") {
        info.screenshot = await capture(seat, browser, frame(seat, info.step, current), "feedback");
        save();
      }
      const note = { ...info, recorded: stamp(), finding, intent, expected, observed, emphasis };
      append(seat, "feedback", note);
      return JSON.stringify(note);
    }

    if (cmd !== "state") {
      const detail = cmd === "type" || cmd === "open" ? "" : cmd === "fill" ? arg.split("|")[0] : arg;
      const info = frame(seat, `${cmd} ${detail}`.trim(), current);
      info.frame++;
      try {
        switch (cmd) {
          case "open": break;
          case "click": await browser.click(target(arg), 450); break;
          case "hover": await browser.hover(target(arg)); break;
          case "drag": {
            const [from, to] = fields(arg, 2);
            await browser.drag(target(from!), target(to!));
            break;
          }
          case "scroll": {
            const [at, dy, dx = "0", extra] = arg.split(/\s+/);
            if (extra || !Number.isFinite(Number(dy)) || !Number.isFinite(Number(dx))) throw new Error("scroll x,y dy [dx]");
            await browser.scroll(target(at!), Number(dy), Number(dx));
            break;
          }
          case "fill": {
            const [label, value] = fields(arg, 2);
            await browser.fill(label!, value!);
            break;
          }
          case "type": await browser.type(arg); break;
          case "key": {
            if (!arg) throw new Error("Give a key, e.g. Escape.");
            await browser.pressKey(arg);
            break;
          }
          case "resize": {
            const size = parseViewportSize(arg);
            await browser.resize(size.width, size.height);
            ledger.sizes[seat] = info.viewport = arg;
            break;
          }
          case "reload": await browser.reload(); break;
          default: throw new Error("Unknown command. See help.");
        }
        append(seat, "inputs", info);
      } catch (error) {
        append(seat, "inputs", { ...info, error: message(error) });
        throw error;
      } finally {
        ledger.frames[seat] = info;
        save();
      }
    }
    if (browser.errors.length) {
      console.error(stamp(), seat, browser.errors);
      browser.clearErrors();
    }
    const warning = await observe().catch((error) => {
      console.error(stamp(), message(error));
      return "Could not check rotation. Ask the lead to check the runner log.";
    });
    const screen = await browser.screen();
    seen.set(seat, snapshot(seat, screen));
    const pic = ledger.images[seat];
    const frameId = ledger.frames[seat]?.frame ?? 0;
    return [
      `${seat} ${ledger.sizes[seat]} · frame ${frameId} · ${completed()} turns completed · next image ${receiver()} at ${(ledger.captures + 1) * 3}`,
      pic && `Latest image: ${pic}`,
      warning,
      describe(screen),
    ].filter(Boolean).join("\n");
  }

  let queue = Promise.resolve();
  function enqueue<T>(task: () => Promise<T>) {
    const result = queue.then(task);
    queue = result.then(() => {}, () => {});
    return result;
  }
  let stopping = false;

  async function waitForChange(seat: string, signal: AbortSignal) {
    const previous = seen.get(seat);
    const until = Date.now() + 45_000;
    while (previous && !stopping && !signal.aborted && Date.now() < until) {
      const changed = await enqueue(async () => {
        const browser = connected(seat);
        return !browser || snapshot(seat, await browser.screen()) !== previous;
      });
      if (changed) break;
      // Leave other seats and rotating captures free to act between observations.
      await Bun.sleep(1000);
    }
    if (stopping || signal.aborted) return new Response("Interrupted.", { status: 503 });
    return new Response(await enqueue(() => command(seat, "state", "")));
  }

  async function shutdown() {
    if (stopping) return;
    stopping = true;
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);
    clearInterval(timer);
    await queue;
    await Promise.all([...browsers.values()].map((browser) => browser.dispose()));
    await server.stop();
  }
  const server = Bun.serve({
    unix: socket,
    async fetch(req) {
      if (stopping) return new Response("Stopping.", { status: 503 });
      if (req.method === "GET") return new Response("Ready");
      try {
        const [seat, cmd, arg] = await req.json() as string[];
        if (seat === ":stop") {
          setTimeout(() => void shutdown(), 10);
          return new Response("Stopping");
        }
        if (cmd === "wait") return await waitForChange(seat!, req.signal);
        return new Response(await enqueue(() => command(seat!, cmd!, arg!)));
      } catch (error) {
        return new Response(message(error), { status: 400 });
      }
    },
  });
  for (const seat of seats) mkdirSync(join(root, seat), { recursive: true, mode: 0o700 });
  save();
  let checking = false;
  const timer = setInterval(async () => {
    if (checking) return;
    checking = true;
    try {
      await enqueue(observe);
    } catch (error) {
      console.error(stamp(), message(error));
    } finally {
      checking = false;
    }
  }, 1000);
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  console.log(`Ready: ${root}`);
}

async function main() {
  const [first, second, ...args] = process.argv.slice(2);
  if (!first || ["help", "--help", "-h"].includes(first)) return console.log(help);
  const admin = ["start", "serve", "stop"].includes(first);
  if (!second) throw new Error(help);
  const run = name(admin ? second : first);
  if (["start", "serve", "stop", "help"].includes(run)) throw new Error("Reserved run name.");
  const root = join(homedir(), ".local", "share", "medusa", run);
  const unix = join(root, "play.sock");
  const endpoint = "http://localhost/";
  const ready = () => fetch(endpoint, { unix }).then((r) => r.text()).then(() => true).catch(() => false);
  async function send(...body: string[]) {
    const response = await fetch(endpoint, { unix, method: "POST", body: JSON.stringify(body) }).catch(() => {
      throw new Error(`Cannot reach ${run}. Check the runner before repeating an input.`);
    });
    const text = await response.text();
    if (!response.ok) throw new Error(text);
    console.log(text);
  }

  if (first === "stop") {
    await send(":stop");
    for (let i = 0; i < 150; i++) {
      await Bun.sleep(100);
      if (!await ready()) return;
    }
    throw new Error("Runner is still stopping.");
  }
  if (admin) {
    if (await ready()) throw new Error("Already running.");
    if (args.length < 2) throw new Error(help);
    mkdirSync(root, { recursive: true, mode: 0o700 });
    if (first === "serve") {
      const origin = await resolveAppOrigin(new URL(args[0]!).origin);
      const stale = lstatSync(unix, { throwIfNoEntry: false });
      if (stale?.isSocket()) {
        if (await ready() || lstatSync(unix, { throwIfNoEntry: false })?.ino !== stale.ino) {
          throw new Error("Another runner started.");
        }
        unlinkSync(unix);
      }
      return serve(root, unix, origin, args.slice(1));
    }
    const log = join(root, ".runner.log");
    const child = Bun.spawn([process.execPath, import.meta.path, "serve", run, ...args], {
      detached: true, stdin: "ignore", stdout: "ignore", stderr: Bun.file(log),
    });
    child.unref();
    for (let i = 0; i < 100 && child.exitCode === null; i++) {
      await Bun.sleep(100);
      if (await ready()) return console.log(`Ready: ${run}`);
    }
    throw new Error(`Start failed. See ${log}`);
  }

  const seat = name(second);
  if (args.length) return send(seat, args[0]!, args.slice(1).join(" "));
  const lines = createInterface({ input: process.stdin, output: process.stdout, prompt: seat + "> " });
  let closed = false;
  lines.once("close", () => { closed = true; });
  if (process.stdin.isTTY) lines.prompt();
  for await (const line of lines) {
    const [cmd, ...rest] = line.trim().split(/\s+/);
    if (cmd === "quit" || cmd === "exit") break;
    if (cmd === "help") console.log(help);
    else if (cmd) await send(seat, cmd, rest.join(" ")).catch((error) => console.error(message(error)));
    if (process.stdin.isTTY && !closed) lines.prompt();
  }
  lines.close();
}

await main().catch((error) => {
  console.error(message(error));
  process.exitCode = 1;
});
