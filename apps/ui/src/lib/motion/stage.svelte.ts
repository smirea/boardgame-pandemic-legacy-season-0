import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
import { untrack } from "svelte";
import { Playback, UNDO_RATE } from "./playback.ts";
import { describe } from "./sequence.ts";
import type { Channels, Sequence, Timeline } from "./sequence.ts";

const LOG_LENGTH = 6;
const RECENT_LENGTH = 24;

export type LogEntry = { id: number; lines: string[] };
export type RecentSequence = {
  id: number;
  name: string;
  kind: "action" | "passing";
  actors: readonly string[];
  lines: string[];
};

/**
 * The desk's live poses, as state components can read, with a running log of what each sequence said it would do.
 * The playing itself is `Playback`, which knows nothing about Svelte.
 */
export class Stage {
  poses = $state<Record<string, Channels>>({});
  log = $state.raw<LogEntry[]>([]);
  recent = $state.raw<RecentSequence[]>([]);
  canUndo = $state(false);
  undoDepth = $state(0);
  /** Playback rate multiplier (1 = real time; 0.25/0.5 for inspection, 2 for fast-forward). */
  speed = $state(1);

  /** Called whenever something starts moving, so a renderer that rests between frames can wake up. */
  onwake: (() => void) | null = null;

  #playback = new Playback(this.poses);
  #logId = 0;
  #recentId = 0;

  add(actor: string, channels: Channels) {
    this.poses[actor] = { ...channels };
  }

  /** `passing` motion (a hover, a glance, or cue-driven live motion) plays without joining the local undo stack. */
  play(sequence: Sequence, kind: "action" | "passing" = "action"): Timeline {
    return untrack(() => {
      const timeline = this.#playback.play(sequence, kind);
      const lines = describe(timeline);
      const actors = [...new Set(timeline.segments.map((s) => s.actor))];
      this.recent = [{ id: ++this.#recentId, name: sequence.name, kind, actors, lines }, ...this.recent].slice(
        0,
        RECENT_LENGTH,
      );
      if (kind === "action") this.#note(lines);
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

  hasActiveActorOtherThan(actor: string): boolean {
    return this.#playback.hasActiveActorOtherThan(actor);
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
export function attachStageRaf(stage: Stage, render?: () => void, timing: "motion" | "reading" = "motion"): () => void {
  let rafId = 0;
  let lastTick = 0;

  const wake = () => {
    if (typeof window === "undefined") return;
    if (timing === "motion" && prefersReducedMotion()) {
      stage.tick(100_000);
      render?.();
      return;
    }
    if (rafId) return;
    lastTick = performance.now();
    const tick = (now: number) => {
      const dt = lastTick ? Math.min(120, now - lastTick) : 16;
      lastTick = now;
      if (stage.tick(dt)) {
        render?.();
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
