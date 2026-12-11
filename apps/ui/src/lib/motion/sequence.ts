/**
 * A sequence is plain data: who moves, to where, how long, and with what feel. From that one description the
 * timeline can be sampled at any time (so it plays forward, plays backward for undo, and scrubs), and it can
 * say in words what happens, for a log, a debugger, or a reviewer who cannot watch it.
 *
 * Actors are flat records of numbers. `x y z` are metres, `rx ry rz` are degrees, and any other channel
 * (`open`, `glow`) means whatever the actor's component says it means.
 */
export type Channels = Record<string, number>;

export type EaseName = "linear" | "snap" | "glide" | "toss" | "drop" | "settle";

export type Step =
  | {
      move: string;
      to: Channels;
      ms: number;
      ease?: EaseName;
      /** Extra height in metres at the top of the move, for anything that is lifted or thrown. */
      arc?: number;
      /** Names the destination in the description: "to the open desk". */
      place?: string;
      /** Replaces the generated wording when the geometry alone would read badly. */
      as?: string;
    }
  | { wait: number; why?: string }
  | { together: Step[] }
  | { inOrder: Step[] }
  /** A named instant other systems hang on: a sound, a state commit. */
  | { mark: string };

export type Sequence = { name: string; steps: Step[] };

export type Segment = {
  actor: string;
  start: number;
  end: number;
  from: Channels;
  to: Channels;
  ease: EaseName;
  arc: number;
  place?: string;
  as?: string;
};

export type Marker = { at: number; name: string };

export type Timeline = {
  name: string;
  duration: number;
  segments: Segment[];
  markers: Marker[];
  waits: { start: number; end: number; why?: string }[];
  start: Record<string, Channels>;
};

const EASES: Record<EaseName, (p: number) => number> = {
  linear: (p) => p,
  snap: (p) => 1 - (1 - p) ** 4,
  glide: (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  toss: (p) => 1 - (1 - p) ** 2.4,
  drop: (p) => p ** 2.2,
  // A damped spring: overshoots its target once and rings down, like something set down with a little weight.
  settle: (p) => 1 - Math.exp(-6.5 * p) * Math.cos(9.5 * p) * (1 - p),
};

const EASE_WORDS: Record<EaseName, string> = {
  linear: "at a steady rate",
  snap: "fast, then easing in",
  glide: "easing out and in",
  toss: "thrown, slowing as it goes",
  drop: "falling, gathering speed",
  settle: "overshooting and ringing down",
};

export function compile(sequence: Sequence, start: Record<string, Channels>): Timeline {
  const state: Record<string, Channels> = {};
  for (const [actor, channels] of Object.entries(start)) state[actor] = { ...channels };

  const segments: Segment[] = [];
  const markers: Marker[] = [];
  const waits: Timeline["waits"] = [];

  const run = (step: Step, at: number): number => {
    if ("move" in step) {
      const current = state[step.move];
      if (!current) throw new Error(`"${sequence.name}" moves "${step.move}", which is not on the stage.`);
      const from: Channels = {};
      for (const channel of Object.keys(step.to)) {
        const value = current[channel];
        if (value === undefined) {
          throw new Error(`"${sequence.name}" moves ${step.move}.${channel}, a channel that actor does not have.`);
        }
        from[channel] = value;
      }
      if (step.arc && from.y === undefined && current.y === undefined) {
        throw new Error(`"${sequence.name}" arcs "${step.move}", which has no y channel.`);
      }
      segments.push({
        actor: step.move,
        start: at,
        end: at + step.ms,
        from,
        to: { ...step.to },
        ease: step.ease ?? "glide",
        arc: step.arc ?? 0,
        place: step.place,
        as: step.as,
      });
      Object.assign(current, step.to);
      return at + step.ms;
    }
    if ("wait" in step) {
      waits.push({ start: at, end: at + step.wait, why: step.why });
      return at + step.wait;
    }
    if ("mark" in step) {
      markers.push({ at, name: step.mark });
      return at;
    }
    if ("together" in step) return Math.max(at, ...step.together.map((inner) => run(inner, at)));
    let cursor = at;
    for (const inner of step.inOrder) cursor = run(inner, cursor);
    return cursor;
  };

  const duration = run({ inOrder: sequence.steps }, 0);
  segments.sort((a, b) => a.start - b.start);
  const frozenStart: Record<string, Channels> = {};
  for (const [actor, channels] of Object.entries(start)) frozenStart[actor] = { ...channels };
  return { name: sequence.name, duration, segments, markers, waits, start: frozenStart };
}

/** The pose of every actor the timeline moves, at `time` ms. Times outside the timeline clamp to its ends. */
export function sample(timeline: Timeline, time: number): Record<string, Channels> {
  const poses: Record<string, Channels> = {};
  const lifts: Record<string, number> = {};
  for (const segment of timeline.segments) {
    const pose = (poses[segment.actor] ??= { ...timeline.start[segment.actor] });
    if (time < segment.start || (time === 0 && timeline.duration > 0)) continue;
    const span = segment.end - segment.start;
    const linear = span === 0 || time >= segment.end ? 1 : (time - segment.start) / span;
    const progress = linear === 1 ? 1 : EASES[segment.ease](linear);
    for (const [channel, to] of Object.entries(segment.to)) {
      const from = segment.from[channel]!;
      pose[channel] = from + (to - from) * progress;
    }
    if (segment.arc && linear < 1) {
      lifts[segment.actor] = (lifts[segment.actor] ?? 0) + segment.arc * 4 * progress * (1 - progress);
    }
  }
  for (const [actor, lift] of Object.entries(lifts)) poses[actor]!.y = (poses[actor]!.y ?? 0) + lift;
  return poses;
}

export function actorsOf(timeline: Timeline): string[] {
  return [...new Set(timeline.segments.map((segment) => segment.actor))];
}

/** Every channel the timeline writes, as `[actor, channel]`. An arc writes `y` whether or not the move names it. */
export function channelsOf(timeline: Timeline): [actor: string, channel: string][] {
  const seen = new Set<string>();
  const channels: [string, string][] = [];
  for (const segment of timeline.segments) {
    for (const channel of [...Object.keys(segment.to), ...(segment.arc ? ["y"] : [])]) {
      const key = `${segment.actor}.${channel}`;
      if (seen.has(key)) continue;
      seen.add(key);
      channels.push([segment.actor, channel]);
    }
  }
  return channels;
}

const cm = (metres: number) => `${Math.round(Math.abs(metres) * 100)} cm`;
const degrees = (value: number) => `${Math.round(Math.abs(value))}°`;

function wording(segment: Segment): string {
  if (segment.as) return segment.as;
  const delta = (channel: string) => (segment.to[channel] ?? 0) - (segment.from[channel] ?? 0);
  const dx = delta("x");
  const dy = delta("y");
  const dz = delta("z");

  const travel: string[] = [];
  if (Math.abs(dx) >= 0.005) travel.push(`${cm(dx)} ${dx > 0 ? "right" : "left"}`);
  if (Math.abs(dz) >= 0.005) travel.push(`${cm(dz)} ${dz > 0 ? "toward the seat" : "away from the seat"}`);
  if (Math.abs(dy) >= 0.005) travel.push(`${cm(dy)} ${dy > 0 ? "up" : "down"}`);

  const flat = Math.abs(dx) >= 0.005 || Math.abs(dz) >= 0.005;
  const verb = segment.arc > 0 ? "hops" : flat ? "slides" : dy > 0 ? "lifts" : dy < 0 ? "lowers" : "";

  const parts: string[] = [];
  if (verb) parts.push(`${verb} ${travel.join(" and ")}`);
  if (segment.arc > 0) parts.push(`rising ${cm(segment.arc)} on the way`);

  const turns: [string, string][] = [
    ["rx", "tips"],
    ["ry", "turns"],
    ["rz", "rolls"],
  ];
  for (const [channel, word] of turns) {
    const amount = delta(channel);
    if (Math.abs(amount) < 0.5) continue;
    parts.push(Math.abs(Math.abs(amount) - 180) < 1 ? `flips over (${channel})` : `${word} ${degrees(amount)}`);
  }

  for (const channel of Object.keys(segment.to)) {
    if (["x", "y", "z", "rx", "ry", "rz"].includes(channel)) continue;
    parts.push(`${channel} ${round(segment.from[channel]!)} to ${round(segment.to[channel]!)}`);
  }

  return parts.length > 0 ? parts.join(", ") : "holds";
}

const round = (value: number) => Number(value.toFixed(2));

/** One line per thing that happens, in time order, generated from the sequence's own data. */
export function describe(timeline: Timeline): string[] {
  const actors = actorsOf(timeline);
  const lines: { at: number; text: string }[] = [];
  for (const segment of timeline.segments) {
    const place = segment.place ? ` to ${segment.place}` : "";
    lines.push({
      at: segment.start,
      text: `${segment.start}–${segment.end} ms  ${segment.actor} ${wording(segment)}${place} (${EASE_WORDS[segment.ease]})`,
    });
  }
  for (const wait of timeline.waits) {
    lines.push({ at: wait.start, text: `${wait.start}–${wait.end} ms  pause${wait.why ? `: ${wait.why}` : ""}` });
  }
  for (const marker of timeline.markers) lines.push({ at: marker.at, text: `${marker.at} ms  mark: ${marker.name}` });
  lines.sort((a, b) => a.at - b.at);
  return [
    `${timeline.name}: ${timeline.duration} ms, ${actors.length} ${actors.length === 1 ? "actor" : "actors"} (${actors.join(", ")})`,
    ...lines.map((line) => line.text),
  ];
}
