import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { untrack } from "svelte";
import { Playback, UNDO_RATE } from "./playback.ts";
import { describe } from "./sequence.ts";
import type { Channels, Sequence, Timeline } from "./sequence.ts";

const LOG_LENGTH = 6;

export type LogEntry = { id: number; lines: string[] };

/**
 * The desk's live poses, as state components can read, with a running log of what each sequence said it would do.
 * The playing itself is `Playback`, which knows nothing about Svelte.
 */
export class Stage {
  poses = $state<Record<string, Channels>>({});
  log = $state.raw<LogEntry[]>([]);
  canUndo = $state(false);
  undoDepth = $state(0);
  /** Playback rate multiplier (1 = real time; 0.25/0.5 for inspection, 2 for fast-forward). */
  speed = $state(1);

  /** Called whenever something starts moving, so a renderer that rests between frames can wake up. */
  onwake: (() => void) | null = null;

  #playback = new Playback(this.poses);
  #logId = 0;

  add(actor: string, channels: Channels) {
    this.poses[actor] = { ...channels };
  }

  /** `passing` motion (a hover, a glance) plays like any other but is not logged and cannot be undone. */
  play(sequence: Sequence, kind: "action" | "passing" = "action"): Timeline {
    return untrack(() => {
      const timeline = this.#playback.play(sequence, kind);
      if (kind === "action") this.#note(describe(timeline));
      this.#started();
      return timeline;
    });
  }

  /** Plays the latest action backwards, from wherever its pieces have got to. */
  undo(): Timeline | null {
    return untrack(() => {
      const timeline = this.#playback.undo();
      if (!timeline) return null;
      this.#note([`Undo: "${timeline.name}" played backwards at ${UNDO_RATE}× speed`]);
      this.#started();
      return timeline;
    });
  }

  /** Cancels in-flight motion and clears undo history before an atomic desk reconfiguration. */
  reset() {
    untrack(() => {
      this.#playback.reset();
      this.canUndo = false;
      this.undoDepth = 0;
      this.onwake?.();
    });
  }

  /** Advances by `ms` scaled by `speed` and reports whether anything moved, so the caller knows to draw a frame. */
  tick(ms: number): boolean {
    return this.#playback.tick(ms * this.speed);
  }

  #started() {
    this.canUndo = this.#playback.canUndo;
    this.undoDepth = this.#playback.undoDepth;
    this.onwake?.();
  }

  #note(lines: string[]) {
    this.log = [{ id: ++this.#logId, lines }, ...this.log].slice(0, LOG_LENGTH);
  }
}

/** Connects a 2D/DOM Stage to a self-stopping requestAnimationFrame loop (0 idle frames at rest; respects reduced motion). */
export function attachStageRaf(stage: Stage): () => void {
  let rafId = 0;
  let lastTick = 0;

  const wake = () => {
    if (typeof window === "undefined") return;
    if (prefersReducedMotion()) {
      stage.tick(100_000);
      return;
    }
    if (rafId) return;
    lastTick = performance.now();
    const tick = (now: number) => {
      const dt = lastTick ? Math.min(120, now - lastTick) : 16;
      lastTick = now;
      if (stage.tick(dt)) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        lastTick = 0;
      }
    };
    rafId = requestAnimationFrame(tick);
  };

  stage.onwake = wake;
  return () => {
    if (stage.onwake === wake) stage.onwake = null;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
}
