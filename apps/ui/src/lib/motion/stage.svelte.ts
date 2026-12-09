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
    const timeline = this.#playback.play(sequence, kind);
    if (kind === "action") this.#note(describe(timeline));
    this.#started();
    return timeline;
  }

  /** Plays the latest action backwards, from wherever its pieces have got to. */
  undo(): Timeline | null {
    const timeline = this.#playback.undo();
    if (!timeline) return null;
    this.#note([`Undo: "${timeline.name}" played backwards at ${UNDO_RATE}× speed`]);
    this.#started();
    return timeline;
  }

  /** Advances by `ms` scaled by `speed` and reports whether anything moved, so the caller knows to draw a frame. */
  tick(ms: number): boolean {
    return this.#playback.tick(ms * this.speed);
  }

  #started() {
    this.canUndo = this.#playback.canUndo;
    this.onwake?.();
  }

  #note(lines: string[]) {
    this.log = [{ id: ++this.#logId, lines }, ...this.log].slice(0, LOG_LENGTH);
  }
}
