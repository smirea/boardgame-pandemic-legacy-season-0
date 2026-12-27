import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { getContext, onDestroy, setContext, tick, untrack } from "svelte";
import { motionMs } from "#lib/design/tokens.ts";
import type { SessionView } from "#lib/session/session.svelte.ts";
import type { Channels, Step } from "./sequence.ts";
import { attachStageRaf, Stage } from "./stage.svelte.ts";

const directions = {
  portrait: { x: 0.38, y: 0.025, turn: 0, ms: motionMs.deliberate },
  dialogue: { x: 0, y: 0.22, turn: 0, ms: motionMs.fast },
  deck: { x: -0.12, y: 0.14, turn: -5, ms: motionMs.standard },
  loss: { x: 0.14, y: 0.075, turn: 4, ms: motionMs.standard },
  paper: { x: -0.08, y: 0.08, turn: -3, ms: motionMs.standard },
  leaf: { x: 0.025, y: 0.015, turn: 1, ms: motionMs.standard },
  map: { x: 0, y: 0.065, turn: -1, ms: motionMs.standard },
  sheet: { x: 0.08, y: 0.025, turn: 2, ms: motionMs.standard },
  panel: { x: 0, y: 0.055, turn: 0, ms: motionMs.fast },
  stamp: { x: 0, y: -0.08, turn: -3, ms: motionMs.fast },
  mirror: { x: -0.18, y: 0, turn: 0, ms: motionMs.standard },
  receipt: { x: -0.08, y: -0.02, turn: -3, ms: motionMs.standard },
  book: { x: -0.08, y: 0.03, turn: -6, ms: motionMs.deliberate },
  slot: { x: 0, y: 0, turn: 0, ms: motionMs.fast },
  token: { x: 0, y: -0.28, turn: -5, ms: motionMs.standard },
};

type Role = keyof typeof directions;
type Frame = { node: HTMLElement; role: Role; rect: DOMRect; opacity: number; accent: string; pose: typeof rest; cover?: ReturnType<typeof bookCover> };
class Frames extends Map<string, Frame> {
  receipts = new Set<string>();
}
type Options = { skipInitial?: boolean; reduced?: () => boolean; speed?: () => number; quiet?: () => boolean; frame?: () => unknown };

export function actor(role: Role, identity: string | number) {
  return role + "/" + identity;
}

function restingBounds(node: HTMLElement, pose?: typeof rest) {
  const bounds = node.getBoundingClientRect();
  if (!pose) return bounds;
  // A leaf at ninety degrees has zero projected width. Keep its full face and its rotation separate.
  return new DOMRect(
    bounds.x + (bounds.width - node.offsetWidth) / 2 - pose.x,
    bounds.y + (bounds.height - node.offsetHeight) / 2 - pose.y,
    node.offsetWidth, node.offsetHeight,
  );
}

function paint(node: HTMLElement, pose: Channels) {
  node.style.translate = pose.x + "px " + pose.y + "px";
  node.style.rotate = pose.flip ? "y " + pose.flip + "deg" : pose.turn + "deg";
  node.style.scale = String(pose.scale);
  if (!node.dataset.motion?.startsWith("slot/")) node.style.opacity = String(pose.opacity);
}

function measure(root: HTMLElement, active = new Map<HTMLElement, typeof rest>()) {
  const frames = new Frames();
  for (const node of root.querySelectorAll<HTMLElement>("[data-motion]")) {
    if (node.closest("[data-departing], [data-motion-hidden], [data-pending-print]") || node.closest("[data-choreography]") !== root) continue;
    const key = node.dataset.motion!;
    const role = key.split("/", 1)[0] as Role;
    if (!Object.hasOwn(directions, role)) throw new Error("Unknown motion role " + role);
    if (role === "receipt") frames.receipts.add(key);
    if (frames.has(key)) throw new Error("Duplicate motion actor " + key);
    const pose = active.get(node);
    const rect = restingBounds(node, pose);
    if (!rect.width || !rect.height) continue;
    const style = getComputedStyle(node);
    if (style.visibility === "hidden") continue;
    const opacity = Number(style.opacity);
    const cover = role === "book" ? bookCover(root, key, rect) : undefined;
    frames.set(key, { node, role, rect, cover, opacity, pose: pose ?? { ...rest, opacity }, accent: style.getPropertyValue("--accent") });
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
    position: "absolute", pointerEvents: "none", inset: "auto", margin: "0", zIndex: "var(--z-departure, var(--z-cover))",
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
  if (role === "slot" && exit) return { ...rest, opacity: 0, scale: 0.96, y: -rect.height * 0.045 };
  const { x, y, turn } = directions[role];
  return { flip: 0, x: x * rect.width * (exit && role !== "portrait" && role !== "mirror" ? -1 : 1),
    y: y * rect.height * (exit ? -1 : 1), turn: exit ? -turn : turn,
    scale: role === "stamp" ? 1.14 : role === "token" ? 0.8 : role === "map" ? 0.88 : 1, opacity: 0 };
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
  #turning = new WeakSet<HTMLElement>();
  #targets = new WeakMap<HTMLElement, { key: string; rect: DOMRect }>();
  #held?: { key: string; frame: Frame; copy: HTMLElement };

  capture(root: HTMLElement) {
    const active = new Map<HTMLElement, typeof rest>();
    for (const [id, node] of this.#nodes) {
      if (!node.hasAttribute("data-departing")) active.set(node, { ...this.stage.poses[id] } as typeof rest);
    }
    return measure(root, active);
  }

  #paint() {
    for (const key of this.#retired) {
      if (this.stage.poses[key]!.done !== 1) continue;
      delete this.stage.poses[key];
      this.#retired.delete(key);
    }
    for (const [key, node] of this.#nodes) {
      const pose = this.stage.poses[key]!;
      if (this.#held?.copy === node) this.#held.frame.pose = { ...pose } as typeof rest;
      if (pose.done === 1) {
        if (this.#held?.copy === node) paint(node, pose);
        else if (node.hasAttribute("data-departing")) node.remove();
        else release(node);
        this.#nodes.delete(key);
        delete this.stage.poses[key];
        continue;
      }
      if (!node.isConnected) continue;
      paint(node, pose);
    }
  }

  #move(node: HTMLElement, name: string, from: Channels, to: Channels, ms: number, delay = 0, arc = 0) {
    const move = "item" + this.#next++;
    this.#nodes.set(move, node);
    this.stage.add(move, { ...from, done: 0 });
    const steps: Step[] = delay ? [{ wait: delay }] : [];
    steps.push({ move, to, ms, arc, ease: "toss" }, { move, to: { done: 1 }, ms: 0 });
    this.stage.play({ name, steps }, "passing");
  }

  reconcile(root: HTMLElement, before: Frames) {
    // Measure the resting layout without a previous run's transform. Both reads happen before paint.
    for (const node of this.#nodes.values()) if (!node.hasAttribute("data-departing")) release(node);
    const after = measure(root);
    for (const [id, node] of this.#nodes) {
      if (node.hasAttribute("data-departing")) continue;
      const target = this.#targets.get(node);
      const next = target && after.get(target.key);
      if (target && next?.node === node && target.rect.width === next.rect.width && target.rect.height === next.rect.height &&
          target.rect.left === next.rect.left && target.rect.top === next.rect.top) continue;
      this.#nodes.delete(id);
      this.#retired.add(id);
    }
    const pending = root.querySelector<HTMLElement>("[data-pending-print]:not([data-motion-hidden] *)");
    if (this.#held && (!pending || this.#held.copy.parentElement !== pending)) {
      const { key, frame } = this.#held;
      if (frame.role === "deck") {
        frame.rect.x += frame.pose.x;
        frame.rect.y += frame.pose.y;
        frame.pose.x = frame.pose.y = 0;
      }
      before.set(key, frame);
      this.#held.copy.remove();
      this.#held = undefined;
    }
    // A second step can arrive while only the outgoing side is still visible.
    for (const [key, frame] of before) {
      if (Math.abs(frame.pose.flip) < 90 || after.has(key)) continue;
      for (const [id, node] of this.#nodes) {
        const role = node.dataset.departing;
        if (role !== "deck" && role !== "leaf" && role !== "paper") continue;
        const pose = { ...this.stage.poses[id] } as typeof rest;
        if (!this.#turning.has(node) || Math.abs(pose.flip) >= 90) continue;
        const rect = restingBounds(node, pose);
        before.delete(key);
        before.set(node.dataset.departingKey!, { ...frame, role, rect, pose, node, opacity: pose.opacity });
        this.#nodes.delete(id);
        this.#retired.add(id);
        node.remove();
        break;
      }
    }
    const deck = [...before.values()].find(frame => frame.role === "deck");
    const print = [...after.values()].find(frame => frame.role === "paper" || frame.role === "leaf");
    const leaf = [...before.values()].find(frame => frame.role === "leaf" || frame.role === "paper");
    const source = deck ?? (leaf?.node !== print?.node && (leaf?.role === "leaf" || print?.role === "leaf") ? leaf : undefined);
    const turning = source && print && !before.has(print.node.dataset.motion!);
    const lift = source ? Math.round(140 * (1 - Math.min(1, Math.abs(source.pose.flip) / 90))) : 0;
    for (const [key, frame] of before) {
      if (after.has(key) || frame.opacity === 0 || (frame.role === "slot" && !frame.node.hasAttribute("data-withdrawal"))) continue;
      const { origin, return: fallback } = frame.node.dataset;
      if (frame.role === "panel" && !origin) continue;
      const home = (origin && after.get(origin)) || (fallback && after.get(fallback));
      if (frame.role === "receipt" && (!home || after.receipts.has(key))) continue;
      if (pending && (frame === leaf || frame === deck)) {
        const copy = departing(pending, frame, key);
        copy.style.zIndex = "0";
        paint(copy, frame.pose);
        this.#held = { key, frame, copy };
        if (frame.role === "deck") {
          const { x, y } = difference(pending.getBoundingClientRect(), frame.rect);
          this.#move(copy, "Carry the deck to the reading", frame.pose, { ...rest, x, y }, motionMs.standard);
        }
        continue;
      }
      if (Math.abs(frame.pose.flip) >= 90) continue;
      const copy = departing(root, frame, key);
      if (home) {
        this.#move(copy, "Return " + frame.role, frame.pose,
          { ...rest, ...difference(home.rect, frame.rect), opacity: 0, turn: 3 }, motionMs.standard);
      } else if (frame.cover) {
        this.#move(copy, "Close the passport", frame.pose, frame.cover, motionMs.standard);
      } else if (turning && frame === source) {
        this.#turning.add(copy);
        const delta = difference(print.rect, frame.rect);
        this.#move(copy, "Lift the visible face", frame.pose,
          { ...rest, x: delta.x / 2, y: delta.y / 2 - 18, scale: (1 + delta.scale) / 2, flip: frame.pose.flip > 0 ? 90 : -90 }, lift);
      } else {
        this.#move(copy, "Withdraw " + frame.role, frame.pose,
          offset(frame, true), frame.role === "portrait" ? 220 : 145);
      }
    }
    for (const [key, frame] of after) {
      let previous = before.get(key);
      const { role, node, rect } = frame;
      if (!previous) {
        for (const [id, copy] of this.#nodes) {
          if (copy.dataset.departingKey !== key) continue;
          const pose = { ...this.stage.poses[id] } as typeof rest;
          const rect = restingBounds(copy, pose);
          previous = { ...frame, rect, opacity: pose.opacity, pose };
          this.#nodes.delete(id);
          this.#retired.add(id);
          copy.remove();
          break;
        }
      }
      if ([...this.#nodes.values()].includes(node)) continue;
      if (role === "slot" && !previous) continue;
      if (role === "receipt" && !previous && before.receipts.has(key)) continue;
      this.#targets.set(node, { key, rect });
      if (turning && frame === print && !previous) {
        const delta = difference(source.rect, rect);
        this.#move(node, "Turn to the newly issued face",
          { ...rest, x: delta.x / 2, y: delta.y / 2 - 18, scale: (1 + delta.scale) / 2, flip: 90 }, rest, motionMs.standard, lift);
      } else if (previous) {
        if (role === "panel" && before.has(key)) continue;
        const delta = difference(previous.rect, rect);
        const pose = previous.pose;
        const from = { ...pose, x: pose.x + delta.x, y: pose.y + delta.y, scale: pose.scale * delta.scale };
        if (role === "portrait" && previous.node !== node) {
          const copy = departing(root, previous, key);
          this.#move(copy, "Release the previous expression", pose, { ...rest, ...difference(rect, previous.rect), opacity: 0 }, motionMs.fast);
          this.#move(node, "Change expression", { ...from, opacity: 0 }, rest, motionMs.fast);
          continue;
        }
        if (Math.abs(from.x) + Math.abs(from.y) < 1 && Math.abs(from.scale - 1) < 0.005 &&
            !from.turn && !from.flip && (role === "slot" || previous.opacity === 1)) continue;
        const liftOver = node.hasAttribute("data-lift-over") && Math.abs(from.x) > rect.width;
        this.#move(node, "Reposition " + role, from, rest, liftOver ? 510 : 195, 0, liftOver ? -rect.height * 0.7 : 0);
      } else {
        if (node.dataset.dealFrom) {
          const stack = after.get(node.dataset.dealFrom);
          if (!stack) throw new Error("Missing deck for " + key);
          const delta = difference(stack.rect, rect);
          this.#move(node, "Deal from the stack", { ...rest, ...delta, flip: 90, opacity: 0 }, rest,
            motionMs.deliberate, 100 + Number(node.dataset.dealIndex) * 85, -rect.height * 0.18);
          continue;
        }
        const origin = (node.dataset.previewOrigin && before.get(node.dataset.previewOrigin)) ||
          (node.dataset.origin && before.get(node.dataset.origin));
        if (origin) {
          this.#move(node, "Lift " + role, { ...rest, ...difference(origin.rect, rect), turn: -3, opacity: 0.15 }, rest, motionMs.standard);
          continue;
        }
        if (role === "receipt") continue;
        if (frame.cover) {
          this.#move(node, "Open the passport", frame.cover, rest, directions.book.ms);
          continue;
        }
        const replacing = !!root.querySelector(`[data-departing="${role}"]`);
        const entrance = offset(frame, false);
        if (role === "map") {
          this.#move(node, "Bring the city into view", entrance, rest, directions.map.ms, 72);
        } else if (role === "loss" && (leaf || replacing)) {
          this.#move(node, "Set out the cards to destroy", entrance, rest, directions.loss.ms, 72);
        } else if (replacing && role === "portrait") {
          entrance.x = -rect.width * 0.18;
          this.#move(node, "Take the stage", entrance, rest, motionMs.standard, 20);
        } else {
          this.#move(node, "Present " + role, entrance, rest, directions[role].ms, replacing && role === "dialogue" ? 55 : 0);
        }
      }
    }
    this.#paint();
  }

  clear() {
    this.#held?.copy.remove();
    this.#held = undefined;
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
  let pending: ((local: boolean) => void) | undefined;
  let privateTurn: { frame: unknown } | undefined;
  let displayedFrame: unknown;
  let revision = 0;
  let first = true;
  function clear() {
    if (document.hidden) layout.clear();
  }
  $effect(() => {
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  });
  $effect(() => { layout.stage.speed = options.speed?.() ?? 1; });
  $effect(() => { displayedFrame = options.frame?.(); });
  function prepare(local = false) {
    const element = root();
    if (!element) return;
    const frame = untrack(() => options.frame?.());
    if (displayedFrame !== frame && untrack(() => options.quiet?.())) {
      // A restore replaces the table. The first local gesture must measure its new DOM.
      revision++;
      pending = undefined;
      privateTurn = undefined;
      first = false;
      untrack(() => layout.clear());
      return;
    }
    if (local) privateTurn = { frame };
    // Keep the first visible pose when a second turn arrives between the DOM update and measurement.
    pending ??= untrack(() => {
      const initial = first;
      const hidden = element.querySelector("[data-motion-hidden]");
      const before = initial ? new Frames() : layout.capture(element);
      first = false;
      return (sameFrame: boolean) => {
        if (!active || !element.isConnected) return;
        if (hidden || element.querySelector("[data-motion-hidden]") || document.hidden ||
            (initial && options.skipInitial) || options.reduced?.() || prefersReducedMotion() || (!sameFrame && options.quiet?.())) layout.clear();
        else layout.reconcile(element, before);
      };
    });
    const current = ++revision;
    void tick().then(() => {
      if (revision !== current) return;
      const apply = pending;
      const sameFrame = !!privateTurn && privateTurn.frame === options.frame?.();
      pending = undefined;
      privateTurn = undefined;
      apply?.(sameFrame);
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

type CampaignMotion = { frame: () => SessionView["view"]; moving: () => boolean; prepare: (local?: boolean) => void };

export function campaignMotion(session: () => SessionView, root: () => HTMLElement | undefined, change: () => unknown, reduced: () => boolean) {
  let accepted = $state<string>();
  const moving = () => accepted === session().revision && !document.hidden &&
    (session().mode !== "join" || session().status === "connected");
  const frame = () => session().view;
  const prepare = watchLayout(root, () => [change(), session().revision], {
    frame, speed: () => session().playbackRate, reduced, quiet: () => !moving(),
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
  setContext<CampaignMotion>(playback, { frame, moving, prepare });
  return moving;
}

export function quietArrival() {
  const campaign = liveMotion();
  return untrack(() => !!campaign && !campaign.moving());
}

export function liveMotion() {
  return getContext<CampaignMotion | undefined>(playback);
}
