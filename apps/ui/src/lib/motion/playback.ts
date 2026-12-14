import { channelsOf, compile, sample } from "./sequence.ts";
import type { Channels, Sequence, Timeline } from "./sequence.ts";

export const UNDO_RATE = 1.4;
/** How long a channel takes to ease onto a path it was not exactly on, and to spend the speed it arrived with. */
const JOIN_MS = 220;

/** How a channel came to a run: how far off the run's path it was, how fast it was moving, and when. */
type Join = { apart: number; speed: number; at: number };

type Run = {
  timeline: Timeline;
  channels: [actor: string, channel: string][];
  time: number;
  backwards: boolean;
  /** Real time since this run started, or since it was turned around. */
  since: number;
  /** The earliest moment a newer sequence took a channel from this one. Playing it backwards starts there, not at its end. */
  cut: number;
  joins: Map<string, Join>;
  /** The runs this one interrupted, by channel, so that undoing it lets them finish what they were doing. */
  took: Map<string, Run>;
};

const smooth = (p: number) => (p >= 1 ? 1 : p * p * (3 - 2 * p));

/** What is left of a channel's old speed `ms` after a takeover: full speed at first, and exactly gone, at rest, by JOIN_MS. */
const momentum = (speed: number, ms: number) => (ms >= JOIN_MS ? 0 : speed * ms * (1 - ms / JOIN_MS) ** 2);

/**
 * Plays sequences onto a record of poses that it is given and writes into; `tick` advances whatever is playing.
 *
 * Nothing ever jumps, because every channel has exactly one owner, the newest run that moves it, and every
 * change of owner is a join: the channel starts from where it is, at the speed it has, and eases onto the new
 * path. So a new sequence can take a piece over in mid-air (input is never blocked), undo can turn a move round
 * before it lands, and undoing an interruption hands the piece back to the move it interrupted.
 */
export class Playback {
  #poses: Record<string, Channels>;
  #running: Run[] = [];
  #history: Run[] = [];
  #owner = new Map<string, Run>();
  #speed = new Map<string, number>();

  constructor(poses: Record<string, Channels>) {
    this.#poses = poses;
  }

  get canUndo() {
    return this.#history.length > 0;
  }

  get undoDepth() {
    return this.#history.length;
  }

  /** Reports whether any active run animates an actor other than `excluded`. */
  hasActiveActorOtherThan(excluded: string): boolean {
    for (const run of this.#running) {
      for (const [actor] of run.channels) {
        if (actor !== excluded) return true;
      }
    }
    return false;
  }

  /** Cancels every active run and clears undo history before an atomic scene reconfiguration. */
  reset() {
    this.#running = [];
    this.#history = [];
    this.#owner.clear();
    this.#speed.clear();
  }

  /** `passing` motion (a hover, a glance) plays like any other but is not logged and cannot be undone. */
  play(sequence: Sequence, kind: "action" | "passing" = "action"): Timeline {
    const timeline = compile(sequence, this.#poses);
    const run: Run = { timeline, channels: channelsOf(timeline), time: 0, backwards: false, since: 0, cut: Infinity, joins: new Map(), took: new Map() };
    for (const [actor, channel] of run.channels) {
      const key = `${actor}.${channel}`;
      const interrupted = this.#take(key, run);
      if (interrupted) run.took.set(key, interrupted);
    }
    this.#running.push(run);
    if (kind === "action") this.#history.push(run);
    return timeline;
  }

  /** Plays the latest action backwards, from wherever its pieces have got to. */
  undo(): Timeline | null {
    const run = this.#history.pop();
    if (!run) return null;
    if (!this.#running.includes(run)) this.#running.push(run);
    run.time = Math.min(run.time, run.cut);
    run.backwards = true;
    run.since = 0;
    run.joins.clear();
    for (const [actor, channel] of run.channels) this.#take(`${actor}.${channel}`, run);
    return run.timeline;
  }

  /** Advances by `ms` and reports whether anything moved, so the caller knows to draw a frame. */
  tick(ms: number): boolean {
    if (this.#running.length === 0) return false;
    const speed = new Map<string, number>();
    for (const run of this.#running) {
      run.since += ms;
      // A run turned round in mid-flight brakes into its reverse instead of flipping direction between two frames.
      const rate = run.backwards ? -UNDO_RATE * smooth(run.since / JOIN_MS) : 1;
      run.time = Math.min(run.timeline.duration, Math.max(0, run.time + ms * rate));
      const path = sample(run.timeline, run.time);
      for (const [actor, channel] of run.channels) {
        const key = `${actor}.${channel}`;
        if (this.#owner.get(key) !== run) continue;
        const before = this.#poses[actor]![channel]!;
        let value = path[actor]![channel]!;
        const join = run.joins.get(key);
        if (join) {
          const joined = run.since - join.at;
          value += join.apart * (1 - smooth(joined / JOIN_MS)) + momentum(join.speed, joined);
        }
        this.#poses[actor]![channel] = value;
        if (ms > 0) speed.set(key, (value - before) / ms);
      }
    }
    this.#speed = speed;

    const finished = this.#running.filter((run) => {
      const arrived = run.backwards ? run.time <= 0 : run.time >= run.timeline.duration;
      const latest = Math.max(-Infinity, ...[...run.joins.values()].map((join) => join.at));
      return arrived && run.since - latest >= JOIN_MS;
    });
    this.#running = this.#running.filter((run) => !finished.includes(run));
    for (const run of finished) {
      if (run.backwards) this.#handBack(run);
      for (const [key, owner] of this.#owner) {
        if (owner !== run) continue;
        this.#owner.delete(key);
        this.#speed.delete(key);
      }
    }
    return true;
  }

  /** Makes `run` the owner of a channel, joining it from its present value and speed, and returns the run it interrupted. */
  #take(key: string, run: Run): Run | null {
    const [actor, channel] = key.split(".") as [string, string];
    const previous = this.#owner.get(key);
    const interrupted = previous && previous !== run && !previous.backwards ? previous : null;
    if (interrupted) interrupted.cut = Math.min(interrupted.cut, interrupted.time);
    const apart = this.#poses[actor]![channel]! - sample(run.timeline, run.time)[actor]![channel]!;
    const moving = this.#speed.get(key) ?? 0;
    if (apart || moving) run.joins.set(key, { apart, speed: moving, at: run.since });
    else run.joins.delete(key);
    this.#owner.set(key, run);
    return interrupted;
  }

  /** An undone run gives each channel back to the run it interrupted, which carries on from where it was cut short. */
  #handBack(run: Run) {
    for (const [key, earlier] of run.took) {
      if (this.#owner.get(key) !== run || earlier.backwards) continue;
      if (!this.#running.includes(earlier)) {
        earlier.time = Math.min(earlier.time, earlier.cut);
        earlier.since = 0;
        earlier.joins.clear();
        this.#running.push(earlier);
      }
      earlier.cut = Infinity;
      this.#take(key, earlier);
    }
  }
}
