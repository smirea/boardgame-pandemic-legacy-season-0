import type { AudioPeriod } from "./contract.ts";

/** Pure harmony and arrangement data for the score. No Web Audio here, so it runs under `bun test`. */

export type Quality =
  | "m7"
  | "m9"
  | "m11"
  | "m6"
  | "mM7"
  | "mb6"
  | "mb9"
  | "m7b5"
  | "dim7"
  | "7b9"
  | "7alt"
  | "13"
  | "sus"
  | "maj9"
  | "maj7#11"
  | "69";

export type Chord = { root: number; q: Quality };
export type Bar = Chord[];
export type SectionName = "A" | "A2" | "B" | "T";
export type Section = { name: SectionName; bars: Bar[] };

export type Mode = "dorian" | "aeolian" | "phrygian" | "harmonic" | "lydian" | "ionian";
export type Lead = "vibes" | "guitar" | "reed" | "trumpet" | "rhodes";

export type Texture = {
  bass: "walk" | "two" | "pedal" | "ostinato";
  drums: "brushes" | "ride" | "pulse" | "tick" | "none";
  comp: "rhodes" | "vibes" | "guitar" | "none";
  leads: readonly Lead[];
  pad: "reeds" | "cello" | "brass" | "none";
  /** 0..1: how often a phrase carries melody rather than breathing. */
  density: number;
  /** 0..1: vinyl air and room tone under the band. */
  air: number;
  /** 0..1: overall push (ride accents, comping rate, bass anticipations). */
  energy: number;
};

export type PeriodScore = {
  bpm: number;
  /** Long-eighth share of a beat: 0.5 is straight, 0.66 is a hard triplet swing. */
  swing: number;
  tonic: number;
  mode: Mode;
  form: Section[];
  texture: Texture;
  /** Scale-step shape of the period's signature cell; phrases quote and vary it. */
  motif: readonly number[];
  /** Bed level, so a lobby sits further back than a crisis. */
  level: number;
};

export const MODES: Record<Mode, readonly number[]> = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  ionian: [0, 2, 4, 5, 7, 9, 11],
};

export const CHORD_TONES: Record<Quality, readonly number[]> = {
  m7: [0, 3, 7, 10],
  m9: [0, 3, 7, 10, 14],
  m11: [0, 3, 7, 10, 14, 17],
  m6: [0, 3, 7, 9, 14],
  mM7: [0, 3, 7, 11, 14],
  mb6: [0, 3, 7, 10, 20],
  mb9: [0, 3, 7, 10, 13],
  m7b5: [0, 3, 6, 10, 17],
  dim7: [0, 3, 6, 9],
  "7b9": [0, 4, 7, 10, 13],
  "7alt": [0, 4, 8, 10, 13, 15],
  "13": [0, 4, 7, 10, 14, 21],
  sus: [0, 5, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  "maj7#11": [0, 4, 7, 11, 14, 18],
  "69": [0, 4, 7, 9, 14],
};

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function parseChord(symbol: string): Chord {
  const m = /^([A-G])([b#]?)(.*)$/.exec(symbol.trim());
  if (!m) throw new Error(`Bad chord symbol: ${symbol}`);
  const q = m[3] as Quality;
  if (!(q in CHORD_TONES)) throw new Error(`Unknown chord quality in ${symbol}`);
  const root = (LETTER[m[1]!]! + (m[2] === "b" ? 11 : m[2] === "#" ? 1 : 0)) % 12;
  return { root, q };
}

function section(name: SectionName, chart: string): Section {
  return { name, bars: chart.split("|").map((bar) => bar.trim().split(/\s+/).map(parseChord)) };
}

const QUIET: Texture = {
  bass: "two",
  drums: "brushes",
  comp: "vibes",
  leads: ["vibes"],
  pad: "reeds",
  density: 0.5,
  air: 0.5,
  energy: 0.3,
};

/**
 * Every period is a 16–32 bar form with its own bridge and turnaround, so a cue never reads as a loop.
 * All charts centre on D (the trailer's key) and lean on the modal colours the threat track bends.
 */
export const PERIOD_SCORES: Record<AudioPeriod, PeriodScore> = {
  lobby: {
    bpm: 80,
    swing: 0.64,
    tonic: 2,
    mode: "dorian",
    level: 0.72,
    motif: [0, 2, 1, -1, 0],
    form: [
      section("A", "Dm9 | Dm9 | G13 | G13 | Dm9 | Bbmaj7#11 A7b9 | Dm9 | Em7b5 A7alt"),
      section("A2", "Dm9 | Dm9 | G13 | G13 | Fmaj9 | Ebmaj7#11 | Dm9 | Dm9"),
      section("B", "Gm9 | C13 | Fmaj9 | Bbmaj7#11 | Em7b5 | A7b9 | Dm11 | Em7b5 A7alt"),
      section("T", "Dm9 | Dm9 | G13 | Bbmaj7#11 | Dm9 G13 | Dm9 | Ebmaj7#11 | A7alt"),
    ],
    texture: { ...QUIET, leads: ["vibes", "guitar", "vibes"], density: 0.45, air: 0.7, energy: 0.22 },
  },
  prologue: {
    bpm: 92,
    swing: 0.63,
    tonic: 2,
    mode: "dorian",
    level: 0.8,
    motif: [0, -1, -2, 0, 3],
    form: [
      section("A", "Dm11 | Dm11 | Ebmaj7#11 | Ebmaj7#11 | Dm11 | Dm11 | Em7b5 | A7b9"),
      section("A2", "Dm11 | Dm11 | Ebmaj7#11 | Ebmaj7#11 | Gm9 | C13 | Fmaj9 | A7alt"),
      section("B", "Bbmaj7#11 | Bbmaj7#11 | Gm9 | Gm9 | Em7b5 | A7b9 | Dm6 | Dm6"),
      section("T", "Dm11 | G13 | Dm11 | G13 | Bbmaj7#11 | A7alt | Dm9 | A7alt"),
    ],
    texture: {
      bass: "walk",
      drums: "brushes",
      comp: "rhodes",
      leads: ["guitar", "reed", "vibes"],
      pad: "cello",
      density: 0.55,
      air: 0.55,
      energy: 0.35,
    },
  },
  "act1-espionage": {
    bpm: 112,
    swing: 0.64,
    tonic: 2,
    mode: "dorian",
    level: 0.86,
    motif: [0, 1, 2, 1, -2, 0],
    form: [
      section("A", "Dm9 | Dm9 | Em7b5 A7b9 | Dm9 | Gm9 | C13 | Fmaj9 | Em7b5 A7alt"),
      section("A2", "Dm9 | Dm9 | Em7b5 A7b9 | Dm9 | Gm9 | C13 | Bbmaj7#11 | A7alt"),
      section("B", "Fm9 | Bb13 | Ebmaj9 | Ebmaj9 | Em7b5 | A7b9 | Dm6 | Bbmaj7#11 A7alt"),
      section("T", "Dm9 | G13 | Dm9 | G13 | Gm9 A7b9 | Dm9 Bbmaj7#11 | Em7b5 | A7alt"),
    ],
    texture: {
      bass: "walk",
      drums: "ride",
      comp: "rhodes",
      leads: ["guitar", "vibes", "trumpet", "guitar"],
      pad: "brass",
      density: 0.62,
      air: 0.4,
      energy: 0.55,
    },
  },
  "medusa-dawn": {
    bpm: 104,
    swing: 0.6,
    tonic: 2,
    mode: "aeolian",
    level: 0.82,
    motif: [0, -1, 1, -3, 0],
    form: [
      section("A", "DmM7 | DmM7 | Bbmaj7#11 | Bbmaj7#11 | Gm9 | Ebmaj7#11 | Em7b5 | A7alt"),
      section("B", "Cm9 | F13 | Bbmaj9 | Ebmaj7#11 | Abmaj7#11 | Gm9 | Em7b5 | A7b9"),
      section("A2", "DmM7 | DmM7 | Bbmaj7#11 | Bbmaj7#11 | Gm6 | Ebmaj7#11 | Dm9 | Dm9"),
    ],
    texture: {
      bass: "walk",
      drums: "brushes",
      comp: "vibes",
      leads: ["reed", "vibes", "guitar"],
      pad: "cello",
      density: 0.5,
      air: 0.45,
      energy: 0.42,
    },
  },
  "act2-paranoia": {
    bpm: 118,
    swing: 0.62,
    tonic: 2,
    mode: "aeolian",
    level: 0.88,
    motif: [0, 1, 0, -1, -2, 2],
    form: [
      section("A", "Dm9 | Ebmaj7#11 | Dm9 | Ebmaj7#11 | Dm9 | Ebmaj7#11 | Gm9 | A7alt"),
      section("A2", "Dm9 | Ebmaj7#11 | Dm9 | Ebmaj7#11 | Bbmaj7#11 | Gm9 | Em7b5 | A7b9"),
      section("B", "Gm11 | C13 | Fmaj9 | Bbmaj7#11 | Em7b5 | A7b9 | Dm6 | Dm6"),
      section("T", "Dm9 Ebmaj7#11 | Dm9 Ebmaj7#11 | Gm9 | Ebmaj7#11 | Em7b5 | A7alt | Dm9 | A7alt"),
    ],
    texture: {
      bass: "ostinato",
      drums: "ride",
      comp: "rhodes",
      leads: ["guitar", "trumpet", "vibes"],
      pad: "brass",
      density: 0.58,
      air: 0.35,
      energy: 0.62,
    },
  },
  infiltration: {
    bpm: 96,
    swing: 0.55,
    tonic: 2,
    mode: "phrygian",
    level: 0.74,
    motif: [0, 1, 0, -2],
    form: [
      section("A", "Dm7 | Dm7 | Ebmaj7#11 | Dm7 | Dm7 | Bbmaj7#11 | Ebmaj7#11 | A7alt"),
      section("B", "Gm9 | Gm9 | Ebmaj7#11 | Ebmaj7#11 | Em7b5 | Em7b5 | A7b9 | A7alt"),
    ],
    texture: {
      bass: "pedal",
      drums: "pulse",
      comp: "none",
      leads: ["guitar", "vibes"],
      pad: "cello",
      density: 0.38,
      air: 0.3,
      energy: 0.4,
    },
  },
  "act3-schism": {
    bpm: 124,
    swing: 0.6,
    tonic: 2,
    mode: "aeolian",
    level: 0.9,
    motif: [0, 2, 3, 2, 0, -1],
    form: [
      section("A", "Dm9 | Dm9 | Bbmaj7#11 | A7alt | Dm9 | Dm9 | Gm9 | A7b9"),
      section("A2", "Dm9 | Dm9 | Bbmaj7#11 | A7alt | Fm9 | Bb13 | Ebmaj7#11 | A7alt"),
      section("B", "Gm9 | Gm9 | Cm9 | F13 | Bbmaj7#11 | Ebmaj7#11 | Em7b5 | A7b9"),
      section("T", "Dm9 | Ebmaj7#11 | Dm9 | Ebmaj7#11 | Gm9 | A7alt | Dm9 | A7alt"),
    ],
    texture: {
      bass: "walk",
      drums: "ride",
      comp: "rhodes",
      leads: ["trumpet", "guitar", "vibes", "trumpet"],
      pad: "brass",
      density: 0.66,
      air: 0.3,
      energy: 0.74,
    },
  },
  "december-crisis": {
    bpm: 132,
    swing: 0.5,
    tonic: 2,
    mode: "phrygian",
    level: 0.86,
    motif: [0, 1, 0, 1, -2],
    form: [
      section("A", "Dm7 | Dm7 | Ebmaj7#11 | Ebmaj7#11 | Dm7 | Dm7 | Bbmaj7#11 | A7alt"),
      section("A2", "Dm7 | Dm7 | Ebmaj7#11 | Ebmaj7#11 | Gm9 | Gm9 | Ebmaj7#11 | A7alt"),
      section("B", "Bbmaj7#11 | Bbmaj7#11 | Gm9 | Gm9 | Em7b5 | Em7b5 | A7b9 | A7alt"),
    ],
    texture: {
      bass: "ostinato",
      drums: "tick",
      comp: "guitar",
      leads: ["trumpet", "reed"],
      pad: "cello",
      density: 0.44,
      air: 0.2,
      energy: 0.85,
    },
  },
  confrontation: {
    bpm: 60,
    swing: 0.5,
    tonic: 2,
    mode: "phrygian",
    level: 0.66,
    motif: [0, 1, 0],
    form: [
      section("A", "Dm7 | Dm7 | Ebmaj7#11 | Ebmaj7#11 | Dm7 | Dm7 | Bbmaj7#11 | A7alt"),
      section("B", "Gm9 | Gm9 | Ebmaj7#11 | Ebmaj7#11 | Em7b5 | Em7b5 | A7alt | A7alt"),
    ],
    texture: {
      bass: "pedal",
      drums: "none",
      comp: "none",
      leads: ["vibes"],
      pad: "cello",
      density: 0.2,
      air: 0.25,
      energy: 0.15,
    },
  },
  upkeep: {
    bpm: 88,
    swing: 0.64,
    tonic: 2,
    mode: "dorian",
    level: 0.74,
    motif: [0, 2, 4, 2, 1],
    form: [
      section("A", "Fmaj9 | Dm9 | Gm9 | C13 | Fmaj9 | Bbmaj7#11 | Em7b5 | A7b9"),
      section("A2", "Dm9 | G13 | Dm9 | G13 | Bbmaj9 | Gm9 | Em7b5 | A7b9"),
      section("B", "Bbmaj9 | Bbmaj9 | Ebmaj7#11 | Ebmaj7#11 | Gm9 | C13 | Fmaj9 | A7alt"),
      section("T", "Dm9 | G13 | Fmaj9 | Bbmaj7#11 | Gm9 | A7b9 | Dm9 | Em7b5 A7b9"),
    ],
    texture: { ...QUIET, bass: "two", comp: "rhodes", leads: ["vibes", "reed"], density: 0.5, air: 0.6, energy: 0.28 },
  },
  victory: {
    bpm: 100,
    swing: 0.62,
    tonic: 2,
    mode: "lydian",
    level: 0.86,
    motif: [0, 2, 4, 3, 4],
    form: [
      section("A", "Dmaj9 | Dmaj9 | Gmaj9 | Gmaj9 | Bm9 | E13 | Gmaj7#11 | A13"),
      section("B", "Fmaj7#11 | Fmaj7#11 | Bbmaj9 | A13 | Dmaj9 | Bm9 | Em9 | A13"),
    ],
    texture: {
      bass: "walk",
      drums: "ride",
      comp: "vibes",
      leads: ["trumpet", "vibes"],
      pad: "brass",
      density: 0.6,
      air: 0.35,
      energy: 0.6,
    },
  },
  defeat: {
    bpm: 66,
    swing: 0.55,
    tonic: 2,
    mode: "harmonic",
    level: 0.72,
    motif: [0, -1, -2, -4],
    form: [
      section("A", "Dm6 | Dm6 | Bbmaj7#11 | Bbmaj7#11 | Gm9 | Gm9 | Em7b5 | A7b9"),
      section("B", "DmM7 | Dm7 | Bbmaj7#11 | Ebmaj7#11 | Gm6 | Em7b5 | A7b9 | Dm6"),
    ],
    texture: {
      bass: "two",
      drums: "none",
      comp: "rhodes",
      leads: ["reed", "vibes"],
      pad: "cello",
      density: 0.32,
      air: 0.6,
      energy: 0.12,
    },
  },
  epilogue: {
    bpm: 76,
    swing: 0.63,
    tonic: 2,
    mode: "dorian",
    level: 0.76,
    motif: [0, 2, 1, -1, 0],
    form: [
      section("A", "Dm9 | Dm9 | G13 | G13 | Bbmaj9 | A7b9 | Dm9 | Dm9"),
      section("B", "Fmaj9 | Ebmaj7#11 | Dmaj9 | Dmaj9 | Gm9 | C13 | Fmaj9 | A7alt"),
      section("A2", "Dm9 | Dm9 | G13 | G13 | Bbmaj7#11 | A7b9 | Dmaj9 | Dmaj9"),
    ],
    texture: { ...QUIET, comp: "rhodes", leads: ["vibes", "reed", "vibes"], density: 0.42, air: 0.75, energy: 0.2 },
  },
};

export function formBars(form: readonly Section[]): number {
  return form.reduce((sum, s) => sum + s.bars.length, 0);
}

/** Threat bends the melody's mode: cool Dorian, then natural minor, then Phrygian's flat second. */
export function modeForThreat(base: Mode, threat: 2 | 3 | 4): Mode {
  if (base === "lydian" || base === "ionian" || base === "harmonic") return base;
  if (threat >= 4) return "phrygian";
  if (threat === 3) return base === "phrygian" ? "phrygian" : "aeolian";
  return base;
}

const MINOR_TONIC: ReadonlySet<Quality> = new Set(["m7", "m9", "m11", "m6"]);

/**
 * Threat recolours the chart: at 3 the tonic minors take a flat sixth and dominants a flat ninth;
 * at 4 the tonic takes a flat ninth, dominants go altered, and every fourth tonic bar slips to the Phrygian bII.
 */
export function colorChord(chord: Chord, threat: 2 | 3 | 4, tonic: number, barInSection: number): Chord {
  if (threat === 2) return chord;
  const isTonic = chord.root === tonic && MINOR_TONIC.has(chord.q);
  if (threat === 3) {
    if (isTonic) return { root: chord.root, q: "mb6" };
    if (chord.q === "13") return { root: chord.root, q: "7b9" };
    return chord;
  }
  if (isTonic) {
    if (barInSection % 4 === 3) return { root: (tonic + 1) % 12, q: "maj7#11" };
    return { root: chord.root, q: "mb9" };
  }
  if (chord.q === "13" || chord.q === "7b9") return { root: chord.root, q: "7alt" };
  if (chord.q === "m9" || chord.q === "m11") return { root: chord.root, q: "m7" };
  return chord;
}

/** Pitch classes a line may land on over `chord`: chord tones plus scale tones that do not rub a half step above them. */
export function availablePitchClasses(chord: Chord, mode: Mode, tonic: number): number[] {
  const tones = new Set(CHORD_TONES[chord.q].map((i) => (chord.root + i) % 12));
  const out = new Set(tones);
  for (const step of MODES[mode]) {
    const pc = (tonic + step) % 12;
    if (tones.has(pc)) continue;
    if (tones.has((pc + 11) % 12)) continue;
    out.add(pc);
  }
  return [...out].sort((a, b) => a - b);
}

/** Nearest MIDI note at or around `near` whose pitch class is in `pcs`. */
export function nearestIn(pcs: readonly number[], near: number, direction: -1 | 0 | 1 = 0): number {
  for (let d = direction === 0 ? 0 : 1; d < 13; d++) {
    const up = near + d;
    const down = near - d;
    if (direction >= 0 && pcs.includes(((up % 12) + 12) % 12)) return up;
    if (direction <= 0 && pcs.includes(((down % 12) + 12) % 12)) return down;
  }
  return near;
}

/** Step `steps` scale degrees through `pcs` from `from` (which need not be in the set). */
export function stepIn(pcs: readonly number[], from: number, steps: number): number {
  let note = from;
  const dir = steps >= 0 ? 1 : -1;
  for (let i = 0; i < Math.abs(steps); i++) note = nearestIn(pcs, note + dir, dir as 1 | -1);
  return note;
}

/** Rootless jazz voicing (3-7-9 or 7-3-13 shapes) in the comping register around `center`. */
export function voicing(chord: Chord, center: number, spread = 4): number[] {
  const tones = CHORD_TONES[chord.q];
  const colour = tones.slice(1);
  const pcs = colour.slice(0, spread).map((i) => (chord.root + i) % 12);
  const notes = pcs.map((pc) => {
    let n = center - 6 + ((pc - (center - 6)) % 12 + 12) % 12;
    if (n > center + 6) n -= 12;
    return n;
  });
  return [...new Set(notes)].sort((a, b) => a - b);
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
