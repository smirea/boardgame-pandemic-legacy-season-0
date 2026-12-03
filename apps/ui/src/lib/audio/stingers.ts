import type { FoleyId, StingerId } from "../contracts.ts";
import type { InstrumentId } from "./arranger.ts";
import { renderFoley } from "./foley.ts";
import { playInstrument, type Voice } from "./instruments.ts";

export type StingerStep =
  | { at: number; instrument: InstrumentId; midi: number; dur: number; vel: number }
  | { at: number; foley: FoleyId; intensity: number };

export type StingerScore = {
  /** How far the band dips under the hit, and for how long. */
  duck: { db: number; hold: number };
  steps: StingerStep[];
};

type Steps = StingerStep[];

function chord(out: Steps, at: number, instrument: InstrumentId, notes: number[], dur: number, vel: number) {
  for (const midi of notes) out.push({ at, instrument, midi, dur, vel });
}

function roll(out: Steps, at: number, midi: number, strokes: number, span: number, from: number, to: number) {
  for (let i = 0; i < strokes; i++) {
    const x = strokes === 1 ? 1 : i / (strokes - 1);
    out.push({ at: at + (span * i) / strokes, instrument: "timpani", midi, dur: 0.3, vel: from + (to - from) * x });
  }
}

function line(out: Steps, at: number, instrument: InstrumentId, notes: number[], step: number, dur: number, vel: number) {
  notes.forEach((midi, i) => out.push({ at: at + i * step, instrument, midi, dur, vel }));
}

/**
 * Every stinger is written in semitones above the score's current key root `k` (bass register), so a hit always
 * lands inside the harmony the band is playing.
 */
const COMPOSERS: Record<StingerId, (k: number) => StingerScore> = {
  "game-start": (k) => {
    const s: Steps = [];
    roll(s, 0, k - 12, 14, 1.1, 0.2, 0.75);
    chord(s, 1.15, "brass", [k + 12, k + 15, k + 19, k + 23], 1.6, 0.85);
    s.push({ at: 1.15, instrument: "bass", midi: k, dur: 1.2, vel: 0.9 });
    s.push({ at: 1.15, instrument: "ride", midi: 0, dur: 1, vel: 0.9 });
    line(s, 1.25, "vibraphone", [k + 24, k + 27, k + 31, k + 35, k + 38], 0.11, 1.4, 0.75);
    return { duck: { db: 8, hold: 2.4 }, steps: s };
  },
  escalation: (k) => {
    const s: Steps = [];
    roll(s, 0, k - 12, 12, 0.92, 0.2, 0.7);
    chord(s, 0, "ponticello", [k + 19, k + 20, k + 21], 0.9, 0.75);
    chord(s, 1.0, "brass", [k + 12, k + 16, k + 19, k + 22, k + 25], 0.4, 0.85);
    s.push({ at: 1.0, instrument: "snare", midi: 0, dur: 0.3, vel: 0.9 });
    s.push({ at: 1.0, instrument: "timpani", midi: k - 12, dur: 1.2, vel: 0.9 });
    s.push({ at: 1.0, instrument: "bass", midi: k, dur: 0.9, vel: 0.75 });
    return { duck: { db: 9, hold: 1.8 }, steps: s };
  },
  incident: (k) => {
    const s: Steps = [];
    chord(s, 0, "brass", [k + 12, k + 13, k + 19], 0.3, 1);
    s.push({ at: 0, instrument: "rim", midi: 0, dur: 0.1, vel: 1 });
    s.push({ at: 0, instrument: "snare", midi: 0, dur: 0.2, vel: 0.8 });
    s.push({ at: 0, instrument: "timpani", midi: k - 12, dur: 1, vel: 0.9 });
    line(s, 0.32, "pizzicato", [k + 24, k + 23, k + 19], 0.14, 0.2, 0.75);
    s.push({ at: 0.2, instrument: "ponticello", midi: k + 31, dur: 0.9, vel: 0.6 });
    return { duck: { db: 7, hold: 1 }, steps: s };
  },
  outbreak: (k) => {
    const s: Steps = [];
    chord(s, 0, "ponticello", [k + 24, k + 25], 0.6, 0.8);
    roll(s, 0.1, k - 12, 6, 0.5, 0.2, 0.7);
    chord(s, 0.6, "glass", [k + 36, k + 37, k + 42], 1.8, 0.9);
    chord(s, 0.6, "brass", [k, k + 6, k + 12], 1.1, 0.9);
    s.push({ at: 0.6, instrument: "timpani", midi: k - 12, dur: 1.4, vel: 1 });
    return { duck: { db: 9, hold: 1.6 }, steps: s };
  },
  "alias-burned": (k) => {
    // The beat of nothing before the stamp is the point: the band has already dropped out when it lands.
    const s: Steps = [];
    s.push({ at: 0.38, foley: "stamp-slam", intensity: 1.2 });
    s.push({ at: 0.38, instrument: "timpani", midi: k - 12, dur: 1.4, vel: 1 });
    s.push({ at: 0.38, instrument: "snare", midi: 0, dur: 0.3, vel: 1 });
    chord(s, 0.38, "brass", [k, k + 12, k + 15, k + 18], 0.9, 1);
    s.push({ at: 0.6, instrument: "ponticello", midi: k + 25, dur: 1.3, vel: 0.65 });
    return { duck: { db: 16, hold: 1.4 }, steps: s };
  },
  "satellite-launch": (k) => {
    const s: Steps = [];
    s.push({ at: 0, foley: "radar-ping", intensity: 1 });
    line(s, 0.15, "glass", [k + 36, k + 38, k + 40, k + 42], 0.18, 0.7, 0.7);
    s.push({ at: 0.45, instrument: "vibraphone", midi: k + 24, dur: 1.2, vel: 0.7 });
    s.push({ at: 0.75, instrument: "vibraphone", midi: k + 30, dur: 1.2, vel: 0.65 });
    s.push({ at: 1.2, foley: "radar-ping", intensity: 0.6 });
    return { duck: { db: 5, hold: 1.4 }, steps: s };
  },
  "box-open": (k) => {
    const s: Steps = [];
    s.push({ at: 0, foley: "box-lid", intensity: 0.9 });
    line(s, 0.35, "vibraphone", [k + 24, k + 27, k + 31, k + 35, k + 38, k + 43], 0.12, 1.6, 0.7);
    chord(s, 0.35, "brass-swell", [k, k + 7, k + 11, k + 15], 1.8, 0.5);
    s.push({ at: 0.5, instrument: "glass", midi: k + 48, dur: 2, vel: 0.55 });
    return { duck: { db: 7, hold: 2.2 }, steps: s };
  },
  "false-bottom": (k) => {
    const s: Steps = [];
    s.push({ at: 0, foley: "box-crush", intensity: 0.8 });
    s.push({ at: 0.05, instrument: "heartbeat", midi: 0, dur: 0.3, vel: 1 });
    s.push({ at: 0.05, instrument: "timpani", midi: k - 12, dur: 1.6, vel: 1 });
    chord(s, 0.45, "brass", [k + 8, k + 12, k + 15, k + 20], 0.9, 0.85);
    chord(s, 1.35, "brass-swell", [k, k + 3, k + 7, k + 11], 1.8, 0.9);
    chord(s, 1.35, "glass", [k + 36, k + 37, k + 43], 2.2, 0.8);
    s.push({ at: 1.35, instrument: "cimbalom", midi: k + 25, dur: 1, vel: 0.7 });
    return { duck: { db: 14, hold: 3 }, steps: s };
  },
  "morris-snap": (k) => {
    const s: Steps = [];
    line(s, 0, "harpsichord", [k + 43, k + 41, k + 39, k + 38, k + 36], 0.05, 0.12, 0.95);
    chord(s, 0.3, "staccato", [k + 24, k + 27, k + 31], 0.18, 1);
    s.push({ at: 0.3, instrument: "rim", midi: 0, dur: 0.1, vel: 0.9 });
    s.push({ at: 0.3, instrument: "bass-pizz", midi: k, dur: 0.3, vel: 0.9 });
    return { duck: { db: 6, hold: 0.8 }, steps: s };
  },
  "objective-complete": (k) => {
    const s: Steps = [];
    line(s, 0, "flugelhorn", [k + 31, k + 35, k + 36], 0.22, 0.5, 0.8);
    chord(s, 0.5, "vibraphone", [k + 24, k + 28, k + 31, k + 35], 1.3, 0.7);
    s.push({ at: 0.5, instrument: "bass", midi: k, dur: 1.2, vel: 0.8 });
    s.push({ at: 0.5, instrument: "ride", midi: 0, dur: 1, vel: 0.6 });
    return { duck: { db: 6, hold: 1.6 }, steps: s };
  },
  "objective-fail": (k) => {
    const s: Steps = [];
    line(s, 0, "trumpet", [k + 27, k + 26, k + 24], 0.3, 0.45, 0.75);
    s.push({ at: 0.9, instrument: "cello", midi: k + 12, dur: 1.2, vel: 0.7 });
    s.push({ at: 0.9, instrument: "bass-pizz", midi: k, dur: 0.4, vel: 0.8 });
    return { duck: { db: 6, hold: 1.8 }, steps: s };
  },
  "mission-success": (k) => {
    const s: Steps = [];
    const cadence: [number, number[], number][] = [
      [0, [k + 8, k + 12, k + 15, k + 20], 0.55],
      [0.6, [k + 10, k + 14, k + 17, k + 22], 0.55],
      [1.2, [k + 12, k + 16, k + 19, k + 23, k + 26], 2.4],
    ];
    for (const [at, notes, dur] of cadence) {
      chord(s, at, "brass", notes, dur, notes.length > 4 ? 0.78 : 0.9);
      s.push({ at, instrument: "timpani", midi: notes[0]! - 24, dur: 0.8, vel: 0.85 });
    }
    s.push({ at: 1.2, instrument: "bass", midi: k, dur: 2, vel: 0.8 });
    s.push({ at: 1.2, instrument: "ride", midi: 0, dur: 1, vel: 0.9 });
    line(s, 1.3, "vibraphone", [k + 28, k + 31, k + 35, k + 38, k + 40], 0.1, 1.8, 0.6);
    // Open flugelhorn, not the Harmon-muted trumpet: the win is the one moment the band stops whispering.
    line(s, 0, "flugelhorn", [k + 32, k + 34, k + 36], 0.6, 0.55, 0.85);
    return { duck: { db: 12, hold: 3.6 }, steps: s };
  },
  "mission-fail": (k) => {
    const s: Steps = [];
    const descent: [number, number[]][] = [
      [0, [k + 12, k + 15, k + 19]],
      [0.9, [k + 8, k + 12, k + 15]],
      [1.8, [k + 5, k + 8, k + 12]],
      [2.7, [k, k + 3, k + 7, k + 12]],
    ];
    for (const [at, notes] of descent) chord(s, at, "brass", notes, 0.85, 0.7);
    line(s, 0, "cello", [k + 19, k + 17, k + 15, k + 12], 0.9, 0.85, 0.75);
    s.push({ at: 2.7, instrument: "timpani", midi: k - 12, dur: 1.6, vel: 0.8 });
    s.push({ at: 3.4, instrument: "heartbeat", midi: 0, dur: 0.3, vel: 0.6 });
    return { duck: { db: 12, hold: 4 }, steps: s };
  },
};

export const STINGER_IDS = Object.keys(COMPOSERS) as StingerId[];

/** Brings any key root into the upright bass register the stinger scripts are written from. */
export function stingerKey(keyRoot: number): number {
  let k = keyRoot;
  while (k < 33) k += 12;
  while (k > 44) k -= 12;
  return k;
}

export function composeStinger(id: StingerId, keyRoot: number): StingerScore {
  return COMPOSERS[id](stingerKey(keyRoot));
}

/** Plays a stinger's notes on `music` and its foley on `sfx`, starting at `t0`. The caller dips the band. */
export function renderStinger(music: Voice, sfx: Voice, id: StingerId, keyRoot: number, t0: number): StingerScore {
  const score = composeStinger(id, keyRoot);
  for (const step of score.steps) {
    if ("foley" in step) renderFoley(step.foley, sfx, t0 + step.at, step.intensity);
    else playInstrument(step.instrument, music, t0 + step.at, { midi: step.midi, dur: step.dur, vel: step.vel });
  }
  return score;
}
