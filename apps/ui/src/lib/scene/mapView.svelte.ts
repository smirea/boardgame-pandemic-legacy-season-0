import { MathUtils, OrthographicCamera } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
import type { frameBoard } from "./framing.ts";

const home = { x: 0, y: 0, zoom: 1 };
const wheelLimit = 2.4;
type Point = { x: number; y: number };
const directions: Record<string, [number, number]> = {
  a: [1, 0], arrowleft: [1, 0], d: [-1, 0], arrowright: [-1, 0],
  w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1],
};

// Orbit the crop in screen space so the perspective lens keeps its authored tilt, folds and stage motion.
export class MapView {
  frame?: ReturnType<typeof frameBoard>;
  #stage = new Stage();
  #camera = new OrthographicCamera();
  #controls: OrbitControls<OrthographicCamera>;
  #held = new Set<string>();
  #raf = 0;
  #inputRaf = 0;
  #pendingDx = 0;
  #pendingDy = 0;
  #pendingScale = 1;
  #focus?: Point;
  #last = 0;
  #contacts = new Map<number, Point>();
  #origin: Point = { x: 0, y: 0 };
  #board?: HTMLElement;
  dragging = $state(false);
  #suppress = false;

  constructor(private enabled: () => boolean, private reduced: () => boolean) {
    this.#stage.add("map", home);
    this.#camera.position.z = 1;
    this.#controls = new OrbitControls(this.#camera);
    this.#controls.minZoom = 1;
  }

  get pose() { return this.#stage.poses.map!; }
  get away() { return this.pose.zoom! > 1; }

  reset = () => {
    this.stop();
    if (!this.away) return;
    this.#stage.play({ name: "Fit map", steps: [
      { move: "map", to: home, ms: this.reduced() ? 0 : 280, ease: "glide" },
    ] }, "passing");
  };

  #move(dx: number, dy: number, scale = 1, focus?: Point) {
    const frame = this.frame;
    if (!frame || frame.spanX <= 0 || frame.spanY <= 0 || !this.enabled()) return;
    const camera = this.#camera;
    const controls = this.#controls;
    const pose = this.pose;
    if (pose.zoom === 1 && scale >= 1) return;
    this.#stage.reset();
    camera.right = frame.width / frame.spanX / 2;
    camera.left = -camera.right;
    camera.top = frame.height / frame.spanY / 2;
    camera.bottom = -camera.top;
    camera.zoom = pose.zoom!;
    controls.target.set(pose.x!, pose.y!, 0);
    camera.position.set(pose.x!, pose.y!, 1);
    if (scale !== 1) {
      // Switching from pinch to wheel must not snap an already closer view back out.
      const pinch = focus && "pinchZoom" in frame ? frame.pinchZoom : 0;
      controls.maxZoom = Math.max(wheelLimit, camera.zoom, pinch);
      controls.dollyIn(scale);
    }
    if (focus) {
      // Keep the same patch of paper between the fingers, even at the zoom limits.
      const correction = 1 - camera.zoom / pose.zoom!;
      dx += (focus.x - frame.midX) * correction;
      dy += (focus.y - frame.midY) * correction;
    }
    if (dx || dy) controls.pan(dx, dy);
    const limit = (1 - 1 / camera.zoom) / 2;
    pose.x = MathUtils.clamp(controls.target.x, -limit, limit);
    pose.y = MathUtils.clamp(controls.target.y, -limit, limit);
    pose.zoom = camera.zoom;
  }

  pan(key: string) {
    if (!directions[key] || !this.away || !this.enabled()) return false;
    this.#held.add(key);
    if (!this.#raf) {
      this.#last = performance.now() - 16;
      this.#step(performance.now());
    }
    return true;
  }

  #step = (now: number) => {
    this.#raf = 0;
    if (!this.#held.size) return;
    if (!this.enabled()) return this.stop();
    const step = Math.min(50, now - this.#last) * 0.65;
    this.#last = now;
    let dx = 0, dy = 0;
    for (const key of this.#held) {
      const [x, y] = directions[key]!;
      dx += x;
      dy += y;
    }
    this.#move(dx * step, dy * step);
    this.#raf = requestAnimationFrame(this.#step);
  };

  #queueInput(dx: number, dy: number, scale = 1, focus?: Point) {
    this.#pendingDx += dx;
    this.#pendingDy += dy;
    this.#pendingScale *= scale;
    this.#focus ??= focus;
    if (this.#inputRaf) return;
    this.#inputRaf = requestAnimationFrame(() => {
      this.#inputRaf = 0;
      const moveX = this.#pendingDx;
      const moveY = this.#pendingDy;
      const dolly = this.#pendingScale;
      const anchor = this.#focus;
      this.#focus = undefined;
      this.#pendingDx = 0;
      this.#pendingDy = 0;
      this.#pendingScale = 1;
      this.#move(moveX, moveY, dolly, anchor);
    });
  }

  stop = () => {
    cancelAnimationFrame(this.#raf);
    this.#raf = 0;
    cancelAnimationFrame(this.#inputRaf);
    this.#inputRaf = 0;
    this.#pendingDx = 0;
    this.#pendingDy = 0;
    this.#pendingScale = 1;
    this.#focus = undefined;
    this.#held.clear();
    for (const id of this.#contacts.keys()) {
      if (this.#board?.hasPointerCapture(id)) this.#board.releasePointerCapture(id);
    }
    this.#contacts.clear();
    this.dragging = false;
    this.#suppress = false;
  };

  attach = (board: HTMLElement) => {
    this.#board = board;
    const detach = attachStageRaf(this.#stage);
    // Route gestures ourselves. Native OrbitControls captures clicks immediately and consumes contextmenu.
    this.#controls.domElement = board;
    const abort = new AbortController();
    const options = { signal: abort.signal, capture: true };
    const overUi = (target: EventTarget | null) =>
      target instanceof Element && !!target.closest("[popover], [data-top-layer], [data-map-reset], aside");
    window.addEventListener("blur", this.stop, { signal: abort.signal });
    window.addEventListener("resize", this.stop, { signal: abort.signal });
    window.addEventListener("keyup", event => this.#held.delete(event.key.toLowerCase()), options);
    board.addEventListener("wheel", event => {
      if (!this.enabled() || !event.deltaY || overUi(event.target)) return;
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? board.clientHeight : 1);
      this.#queueInput(0, 0, Math.exp(pixels * (event.ctrlKey ? 0.01 : 0.0015)));
    }, { ...options, passive: false });
    board.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      if (event.isPrimary) this.#suppress = false;
      if (!this.enabled() || overUi(event.target)) return;
      const touch = event.pointerType === "touch";
      if (!touch && (!event.isPrimary || !this.away)) return;
      if ((!event.isPrimary && !this.#contacts.size) || this.#contacts.size >= 2) return;
      this.#contacts.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.#contacts.size === 2) {
        const { left, top } = board.getBoundingClientRect();
        this.#origin = { x: left, y: top };
        this.#suppress = this.dragging = true;
        for (const id of this.#contacts.keys()) board.setPointerCapture(id);
      }
    }, options);
    window.addEventListener("pointermove", event => {
      const drag = this.#contacts.get(event.pointerId);
      if (!drag) return;
      if (!this.enabled() || !(event.buttons & 1)) return this.stop();
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (this.#contacts.size === 2) {
        const [a, b] = this.#contacts.values();
        const other = a === drag ? b! : a!;
        const distance = (x: number, y: number) => Math.max(1, Math.hypot(x - other.x, y - other.y));
        this.#queueInput(dx / 2, dy / 2, distance(drag.x, drag.y) / distance(event.clientX, event.clientY), {
          x: (drag.x + other.x) / 2 - this.#origin.x,
          y: (drag.y + other.y) / 2 - this.#origin.y,
        });
      } else {
        if (!this.dragging && Math.hypot(dx, dy) < (event.pointerType === "touch" ? 8 : 5)) return;
        if (!this.dragging) board.setPointerCapture(event.pointerId);
        this.#suppress = this.dragging = true;
        this.#queueInput(dx, dy);
      }
      drag.x = event.clientX;
      drag.y = event.clientY;
    }, options);
    const end = (event: PointerEvent) => {
      if (this.#contacts.delete(event.pointerId) && !this.#contacts.size) this.dragging = false;
    };
    window.addEventListener("pointerup", end, options);
    window.addEventListener("pointercancel", end, options);
    board.addEventListener("click", event => {
      if (!this.#suppress || !event.detail) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, options);
    return () => {
      abort.abort();
      this.stop();
      this.#board = undefined;
      this.#controls.domElement = null;
      detach();
    };
  };
}
