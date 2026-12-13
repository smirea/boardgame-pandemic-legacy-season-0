import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { getContext, onDestroy, setContext, tick, untrack } from "svelte";
import type { SessionView } from "#lib/session/session.svelte.ts";
import type { Channels, Step } from "./sequence.ts";
import { attachStageRaf, Stage } from "./stage.svelte.ts";

const directions = {
  portrait: { x: 0.38, y: 0.025, turn: 0, ms: 335 },
  dialogue: { x: 0, y: 0.22, turn: 0, ms: 205 },
  deck: { x: -0.12, y: 0.14, turn: -5, ms: 250 },
  paper: { x: -0.08, y: 0.08, turn: -3, ms: 275 },
  leaf: { x: 0.025, y: 0.015, turn: 1, ms: 210 },
  sheet: { x: 0.08, y: 0.025, turn: 2, ms: 245 },
  panel: { x: 0, y: 0.055, turn: 0, ms: 180 },
  stamp: { x: 0, y: -0.08, turn: -3, ms: 165 },
  mirror: { x: -0.18, y: 0, turn: 0, ms: 225 },
  receipt: { x: -0.08, y: -0.02, turn: -3, ms: 240 },
  book: { x: -0.08, y: 0.03, turn: -6, ms: 355 },
  slot: { x: 0, y: 0, turn: 0, ms: 190 },
  token: { x: 0, y: -0.28, turn: -5, ms: 235 },
};

type Role = keyof typeof directions;
type Frame = { node: HTMLElement; role: Role; rect: DOMRect; opacity: number; accent: string };
type Options = { skipInitial?: boolean; reduced?: () => boolean; speed?: () => number; quiet?: () => boolean };

export function actor(role: Role, identity: string | number) {
  return role + "/" + identity;
}

function measure(root: HTMLElement) {
  const frames = new Map<string, Frame>();
  for (const node of root.querySelectorAll<HTMLElement>("[data-motion]")) {
    if (node.closest("[data-departing]") || node.closest("[data-choreography]") !== root) continue;
    const key = node.dataset.motion!;
    const role = key.split("/", 1)[0] as Role;
    if (!Object.hasOwn(directions, role)) throw new Error("Unknown motion role " + role);
    if (frames.has(key)) throw new Error("Duplicate motion actor " + key);
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const style = getComputedStyle(node);
    if (style.visibility === "hidden") continue;
    frames.set(key, { node, role, rect, opacity: Number(style.opacity), accent: style.getPropertyValue("--accent") });
  }
  return frames;
}

function release(node: HTMLElement) {
  for (const property of ["translate", "scale", "rotate", "opacity"]) node.style.removeProperty(property);
}

function bookCover(root: HTMLElement, key: string, rect: DOMRect) {
  const home = root.querySelector<HTMLElement>(`[data-home="${CSS.escape(key)}"]`);
  if (!home) throw new Error("No passport cover for " + key);
  return { ...rest, ...difference(home.getBoundingClientRect(), rect), turn: parseFloat(getComputedStyle(home).rotate) || 0, opacity: 0 };
}

function departing(root: HTMLElement, frame: Frame, key: string) {
  const { node, rect, accent } = frame;
  const copy = node.cloneNode(true) as HTMLElement;
  const canvases = node.querySelectorAll("canvas");
  copy.querySelectorAll("canvas").forEach((canvas, i) => {
    const original = canvases[i]!;
    if (original.width && original.height) canvas.getContext("2d")?.drawImage(original, 0, 0);
  });
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  copy.dataset.departing = frame.role;
  copy.dataset.departingKey = key;
  for (const item of [copy, ...copy.querySelectorAll("*")]) {
    for (const attribute of ["id", "name", "autofocus", "data-motion", "data-origin", "data-return", "data-home", "popover", "popovertarget"]) item.removeAttribute(attribute);
  }
  const origin = root.getBoundingClientRect();
  Object.assign(copy.style, {
    position: "absolute", pointerEvents: "none", inset: "auto", margin: "0", zIndex: "var(--z-cover)",
    left: rect.left - origin.left + "px", top: rect.top - origin.top + "px",
    width: rect.width + "px", height: rect.height + "px", transition: "none", animation: "none",
  });
  copy.style.setProperty("--accent", accent);
  root.append(copy);
  return copy;
}

const rest = { x: 0, y: 0, scale: 1, turn: 0, flip: 0, opacity: 1 };
function offset(frame: Frame, exit: boolean) {
  const { role, rect } = frame;
  const { x, y, turn } = directions[role];
  return { flip: 0, x: x * rect.width * (exit && role !== "portrait" && role !== "mirror" ? -1 : 1),
    y: y * rect.height * (exit ? -1 : 1), turn: exit ? -turn : turn,
    scale: role === "stamp" ? 1.14 : role === "token" ? 0.8 : 1, opacity: 0 };
}

function difference(a: DOMRect, b: DOMRect) {
  return { x: a.left + a.width / 2 - b.left - b.width / 2, y: a.top + a.height / 2 - b.top - b.height / 2,
    scale: Math.min(a.width / b.width, a.height / b.height) };
}

class Layout {
  stage = new Stage();
  #nodes = new Map<string, HTMLElement>();
  #detach = attachStageRaf(this.stage, () => this.#paint());
  #next = 0;
  #retired = new Set<string>();
  #targets = new WeakMap<HTMLElement, { key: string; width: number; height: number; left: number; top: number }>();

  #paint() {
    for (const key of this.#retired) {
      if (this.stage.poses[key]!.done !== 1) continue;
      delete this.stage.poses[key];
      this.#retired.delete(key);
    }
    for (const [key, node] of this.#nodes) {
      const pose = this.stage.poses[key]!;
      if (pose.done === 1) {
        if (node.hasAttribute("data-departing")) node.remove();
        else release(node);
        this.#nodes.delete(key);
        delete this.stage.poses[key];
        continue;
      }
      if (!node.isConnected) continue;
      node.style.translate = pose.x + "px " + pose.y + "px";
      node.style.rotate = pose.flip ? "y " + pose.flip + "deg" : pose.turn + "deg";
      node.style.scale = String(pose.scale);
      if (!node.dataset.motion?.startsWith("slot/")) node.style.opacity = String(pose.opacity);
    }
  }

  #move(node: HTMLElement, name: string, from: Channels, to: Channels, ms: number, delay = 0) {
    const move = "item" + this.#next++;
    this.#nodes.set(move, node);
    this.stage.add(move, { ...from, done: 0 });
    const steps: Step[] = delay ? [{ wait: delay }] : [];
    steps.push({ move, to, ms, ease: "toss" }, { move, to: { done: 1 }, ms: 0 });
    this.stage.play({ name, steps }, "passing");
  }

  reconcile(root: HTMLElement, before: Map<string, Frame>) {
    // Measure the resting layout without a previous run's transform. Both reads happen before paint.
    for (const [id, node] of this.#nodes) {
      if (node.hasAttribute("data-departing")) continue;
      const target = this.#targets.get(node);
      if (target && node.isConnected && node.dataset.motion === target.key &&
        node.offsetWidth === target.width && node.offsetHeight === target.height &&
        node.offsetLeft === target.left && node.offsetTop === target.top) continue;
      release(node);
      this.#nodes.delete(id);
      this.#retired.add(id);
    }
    const after = measure(root);
    const deck = [...before.values()].find(frame => frame.role === "deck");
    const print = [...after.values()].find(frame => frame.role === "paper" || frame.role === "leaf");
    const leaf = [...before.values()].find(frame => frame.role === "leaf");
    const source = deck ?? (print?.role === "leaf" && leaf?.node !== print.node ? leaf : undefined);
    const turning = source && print && !before.has(print.node.dataset.motion!);
    for (const [key, frame] of before) {
      if (after.has(key) || frame.opacity === 0 || frame.role === "slot") continue;
      const { origin, return: fallback } = frame.node.dataset;
      if (frame.role === "panel" && !origin) continue;
      const home = (origin && after.get(origin)) || (fallback && after.get(fallback));
      if (frame.role === "receipt" && !home) continue;
      const copy = departing(root, frame, key);
      if (home) {
        this.#move(copy, "Return " + frame.role, { ...rest, opacity: frame.opacity },
          { ...rest, ...difference(home.rect, frame.rect), opacity: 0, turn: 3 }, 230);
      } else if (frame.role === "book") {
        this.#move(copy, "Close the passport", { ...rest, opacity: frame.opacity }, bookCover(root, key, frame.rect), 235);
      } else if (turning && frame === source) {
        const delta = difference(print.rect, frame.rect);
        this.#move(copy, "Lift the visible face", { ...rest, opacity: frame.opacity },
          { ...rest, x: delta.x / 2, y: delta.y / 2 - 18, scale: (1 + delta.scale) / 2, flip: -90 }, 140);
      } else {
        this.#move(copy, "Withdraw " + frame.role, { ...rest, opacity: frame.opacity },
          offset(frame, true), frame.role === "portrait" ? 220 : 145);
      }
    }
    for (const [key, frame] of after) {
      let previous = before.get(key);
      const { role, node, rect } = frame;
      if (!previous) {
        for (const [id, copy] of this.#nodes) {
          if (copy.dataset.departingKey !== key) continue;
          previous = { ...frame, rect: copy.getBoundingClientRect(), opacity: Number(getComputedStyle(copy).opacity) };
          this.#nodes.delete(id);
          this.#retired.add(id);
          copy.remove();
          break;
        }
      }
      if ([...this.#nodes.values()].includes(node)) continue;
      if (role === "slot" && !previous) continue;
      this.#targets.set(node, { key, width: node.offsetWidth, height: node.offsetHeight, left: node.offsetLeft, top: node.offsetTop });
      if (turning && frame === print) {
        const delta = difference(source.rect, rect);
        this.#move(node, "Turn to the newly issued face",
          { ...rest, x: delta.x / 2, y: delta.y / 2 - 18, scale: (1 + delta.scale) / 2, flip: 90 }, rest, 195, 140);
      } else if (previous) {
        if (role === "panel") continue;
        const delta = difference(previous.rect, rect);
        if (Math.abs(delta.x) + Math.abs(delta.y) < 1 && Math.abs(delta.scale - 1) < 0.005 && (role === "slot" || previous.opacity === 1)) continue;
        this.#move(node, "Reposition " + role,
          { ...rest, ...delta, opacity: previous.opacity }, rest, 195);
      } else {
        const origin = (node.dataset.previewOrigin && before.get(node.dataset.previewOrigin)) ||
          (node.dataset.origin && before.get(node.dataset.origin));
        if (origin) {
          this.#move(node, "Lift " + role, { ...rest, ...difference(origin.rect, rect), turn: -3, opacity: 0.15 }, rest, 295);
          continue;
        }
        if (role === "receipt") continue;
        if (role === "book") {
          this.#move(node, "Open the passport", bookCover(root, key, rect), rest, directions.book.ms);
          continue;
        }
        const replacing = !!root.querySelector(`[data-departing="${role}"]`);
        this.#move(node, "Present " + role, offset(frame, false), rest, directions[role].ms,
          replacing && role === "dialogue" ? 95 : replacing && role === "portrait" ? 125 : 0);
      }
    }
    this.#paint();
  }

  clear() {
    this.stage.reset();
    for (const node of this.#nodes.values()) {
      if (node.hasAttribute("data-departing")) node.remove();
      else release(node);
    }
    this.#nodes.clear();
    this.#retired.clear();
    for (const id of Object.keys(this.stage.poses)) delete this.stage.poses[id];
  }

  dispose() {
    this.clear();
    this.#detach();
  }
}

export function watchLayout(root: () => HTMLElement | undefined, change: () => unknown, options: Options = {}) {
  const layout = new Layout();
  let active = true;
  let pending = false;
  let first = true;
  function clear() {
    if (document.hidden) layout.clear();
  }
  $effect(() => {
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  });
  $effect(() => { layout.stage.speed = options.speed?.() ?? 1; });
  function prepare(local = false) {
    const element = root();
    if (!element || pending) return;
    untrack(() => {
      pending = true;
      const initial = first;
      const before = initial ? new Map<string, Frame>() : measure(element);
      first = false;
      void tick().then(() => {
        pending = false;
        if (!active || !element.isConnected) return;
        if ((initial && options.skipInitial) || document.hidden || options.reduced?.() || prefersReducedMotion() || (!local && options.quiet?.())) layout.clear();
        else layout.reconcile(element, before);
      });
    });
  }
  $effect.pre(() => {
    change();
    options.reduced?.();
    prepare();
  });
  onDestroy(() => {
    active = false;
    layout.dispose();
  });
  return prepare;
}

const playback = Symbol("campaign motion");

type CampaignMotion = { moving: () => boolean; prepare: (local?: boolean) => void };

export function campaignMotion(session: () => SessionView, root: () => HTMLElement | undefined, change: () => unknown, reduced: () => boolean) {
  let accepted = $state<string>();
  const moving = () => accepted === session().revision && !document.hidden &&
    (session().mode !== "join" || session().status === "connected");
  const prepare = watchLayout(root, () => [change(), session().revision], {
    speed: () => session().playbackRate, reduced, quiet: () => !moving(),
  });
  $effect(() => {
    const source = session();
    if (source.mode === "join" && source.status !== "connected") {
      accepted = undefined;
      return;
    }
    return source.onTransition(() => {
      accepted = source.revision;
      untrack(prepare);
    });
  });
  setContext<CampaignMotion>(playback, { moving, prepare });
  return moving;
}

export function quietArrival() {
  const campaign = liveMotion();
  return untrack(() => !!campaign && !campaign.moving());
}

export function liveMotion() {
  return getContext<CampaignMotion | undefined>(playback);
}
