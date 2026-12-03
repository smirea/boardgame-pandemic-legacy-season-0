import type { CampaignAct } from "../contracts.ts";

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function clamp(value: number, lo: number, hi: number): number {
  if (!Number.isFinite(value)) return lo;
  return Math.max(lo, Math.min(hi, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

/** Deterministic per-bar randomness so a replayed bar sounds the same and the audit can fingerprint it. */
export function seeded(...parts: number[]): () => number {
  let h = 0x9e3779b9;
  for (const p of parts) h = Math.imul(h ^ Math.floor(p * 9973), 0x85ebca6b) ^ (h >>> 13);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type ChordQuality =
  | "m"
  | "mMaj7"
  | "m7"
  | "m6"
  | "m9"
  | "maj7"
  | "maj7#11"
  | "7b9"
  | "m7b5"
  | "dim7"
  | "sus"
  | "quartal"
  | "maj";

const QUALITY_INTERVALS: Record<ChordQuality, readonly number[]> = {
  m: [0, 3, 7],
  mMaj7: [0, 3, 7, 11],
  m7: [0, 3, 7, 10],
  m6: [0, 3, 7, 9],
  m9: [0, 3, 7, 10, 14],
  maj7: [0, 4, 7, 11],
  "maj7#11": [0, 4, 7, 11, 18],
  "7b9": [0, 4, 7, 10, 13],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  sus: [0, 5, 7, 10],
  quartal: [0, 5, 10, 15],
  maj: [0, 4, 7],
};

/** A chord as semitones above the key root, so one progression plays in any act's key. */
export type Chord = { degree: number; quality: ChordQuality };

export function chordIntervals(chord: Chord): readonly number[] {
  return QUALITY_INTERVALS[chord.quality];
}

const NOTE_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

export function noteName(midi: number): string {
  return NOTE_NAMES[((Math.round(midi) % 12) + 12) % 12]!;
}

export function chordName(keyRoot: number, chord: Chord): string {
  const q = chord.quality === "maj" ? "" : chord.quality;
  return `${noteName(keyRoot + chord.degree)}${q}`;
}

/**
 * Close voicing of a chord's upper tones inside [lo, hi], dropping the root so the bass owns it. That is how a 1962
 * vibraphone or Rhodes player comps under a walking bass.
 */
export function rootlessVoicing(keyRoot: number, chord: Chord, lo: number, hi: number): number[] {
  const root = keyRoot + chord.degree;
  const intervals = chordIntervals(chord);
  const tones = intervals.length <= 3 ? intervals : intervals.filter((i) => i % 12 !== 0);
  const notes: number[] = [];
  for (const interval of tones) {
    let n = root + interval;
    while (n < lo) n += 12;
    while (n > hi) n -= 12;
    if (!notes.includes(n)) notes.push(n);
  }
  return notes.sort((a, b) => a - b);
}

/** Full chord stacked from a low root, octave doubled, for pads and brass. */
export function spreadVoicing(keyRoot: number, chord: Chord, bassOctaveMidi: number): number[] {
  let root = keyRoot + chord.degree;
  while (root < bassOctaveMidi) root += 12;
  while (root >= bassOctaveMidi + 12) root -= 12;
  return [root, ...chordIntervals(chord).map((i) => root + 12 + i)];
}

export type Groove = "lobby" | "swing" | "pulse" | "drive" | "stealth" | "finale" | "silence";

export type ActScore = {
  /** MIDI note of the key root in the upright bass register. */
  root: number;
  baseTempo: number;
  /** Four-bar phrases; the arranger cycles through them, one chord per bar. */
  phrases: readonly (readonly Chord[])[];
  /** The leitmotif the act plays when no character holds the stage. */
  motif: MotifId;
  /** Floor added to board tension so later acts never relax to the January groove. */
  dread: number;
};

const c = (degree: number, quality: ChordQuality): Chord => ({ degree, quality });

/**
 * The harmonic map of the campaign. Act I lives on the minor line cliché (i, i(maj7), i7, i6) and the Barry cadence
 * i -> bVI -> iv -> V7b9; MEDUSA leans on the Neapolitan bII; Morris drives the Andalusian descent; PEARL and the
 * finale stack chromatic mediants under a b9 dominant.
 */
export const ACT_SCORES: Record<CampaignAct, ActScore> = {
  "act1-espionage": {
    root: 40,
    baseTempo: 112,
    phrases: [
      [c(0, "m"), c(0, "mMaj7"), c(0, "m7"), c(0, "m6")],
      [c(8, "maj7"), c(5, "m9"), c(6, "m7b5"), c(7, "7b9")],
      [c(0, "mMaj7"), c(0, "m6"), c(5, "m9"), c(8, "maj7")],
      [c(0, "mMaj7"), c(8, "maj7"), c(5, "m9"), c(7, "7b9")],
    ],
    motif: "agency",
    dread: 0,
  },
  "act2-medusa": {
    root: 36,
    baseTempo: 104,
    phrases: [
      [c(0, "m9"), c(1, "maj7#11"), c(0, "mMaj7"), c(7, "7b9")],
      [c(5, "m9"), c(8, "maj7"), c(1, "maj7#11"), c(7, "7b9")],
    ],
    motif: "medusa",
    dread: 0.06,
  },
  "act2-morris": {
    root: 38,
    baseTempo: 118,
    phrases: [
      [c(0, "m"), c(10, "maj"), c(8, "maj7"), c(7, "7b9")],
      [c(5, "m7"), c(0, "m"), c(2, "m7b5"), c(7, "7b9")],
      [c(0, "mMaj7"), c(8, "maj7"), c(5, "m9"), c(7, "7b9")],
    ],
    motif: "morris",
    dread: 0.1,
  },
  "act3-pearl": {
    root: 35,
    baseTempo: 98,
    phrases: [
      [c(0, "mMaj7"), c(8, "maj7"), c(5, "m9"), c(7, "7b9")],
      [c(0, "m9"), c(1, "maj7"), c(10, "sus"), c(7, "7b9")],
      [c(0, "mMaj7"), c(4, "maj7"), c(1, "maj7#11"), c(11, "dim7")],
    ],
    motif: "pearl",
    dread: 0.16,
  },
  "act3-finale": {
    root: 37,
    baseTempo: 124,
    phrases: [
      [c(0, "m"), c(8, "maj7"), c(1, "maj7"), c(7, "7b9")],
      [c(0, "mMaj7"), c(0, "m7"), c(5, "m9"), c(7, "7b9")],
    ],
    motif: "finale",
    dread: 0.3,
  },
};

/** Hollow quartal harmony that hides the key: what the band plays while a pawn creeps through a compound. */
export const STEALTH_PHRASE: readonly Chord[] = [c(0, "quartal"), c(1, "quartal"), c(0, "quartal"), c(10, "sus")];

export type MotifId = "agency" | "medusa" | "morris" | "pearl" | "finale" | "cooper" | "sabik";

export type MotifVoice = "trumpet" | "flugelhorn" | "vibraphone" | "harpsichord" | "cello" | "cimbalom" | "glass" | "brass";

/** One note of a phrase: `beat` from the bar's start, `pitch` in semitones above the key root. */
export type MotifNote = { beat: number; dur: number; pitch: number; vel: number };

export type Motif = {
  voice: MotifVoice;
  /** Doubling voice that joins when tension rises (Sabik's cimbalom over his cello, brass under the finale). */
  double?: MotifVoice;
  /** Octave the phrase sits in, as MIDI of the key root there. */
  octave: number;
  /** Bars of the phrase; a 4-bar motif spans one harmonic phrase. */
  bars: readonly (readonly MotifNote[])[];
};

const n = (beat: number, dur: number, pitch: number, vel = 0.8): MotifNote => ({ beat, dur, pitch, vel });

/**
 * Leitmotifs. Cooper's is a lazy blue-note trumpet line; Morris's a clipped harpsichord sequence in sixteenths;
 * Sabik's a cello lament built on the minor second and the augmented second of the phrygian-dominant scale.
 * Every pitch is relative to the key root, so a motif follows the act's key when a character crosses acts.
 */
export const MOTIFS: Record<MotifId, Motif> = {
  agency: {
    voice: "vibraphone",
    double: "trumpet",
    octave: 64,
    bars: [
      [n(0, 0.75, 0), n(0.75, 0.5, 3), n(1.5, 0.5, 7), n(2, 1.75, 11, 0.9)],
      [n(0.5, 0.5, 10), n(1, 0.5, 7), n(1.5, 0.5, 5), n(2, 2, 3, 0.7)],
      [n(0, 0.75, 7), n(0.75, 0.75, 8), n(1.5, 0.5, 7), n(2, 0.5, 3), n(2.5, 1.5, 2)],
      [n(0, 0.5, 0), n(0.5, 0.5, -1), n(1, 3, 0, 0.7)],
    ],
  },
  cooper: {
    voice: "trumpet",
    double: "flugelhorn",
    octave: 64,
    bars: [
      [n(0.5, 0.5, 7), n(1, 0.5, 10), n(1.5, 1.5, 12, 0.9), n(3.5, 0.5, 10)],
      [n(0, 0.66, 7), n(0.66, 0.34, 6), n(1, 0.5, 5), n(1.5, 0.5, 3), n(2, 2, 0, 0.75)],
      [n(0.5, 0.5, 3), n(1, 0.5, 5), n(1.5, 0.5, 6), n(2, 1, 7, 0.9), n(3, 1, 10)],
      [n(0, 1.5, 12, 0.85), n(1.5, 0.5, 10), n(2, 2, 7, 0.7)],
    ],
  },
  morris: {
    voice: "harpsichord",
    octave: 62,
    bars: [
      [n(0, 0.25, 12), n(0.25, 0.25, 7), n(0.5, 0.25, 3), n(0.75, 0.25, 7), n(1, 0.25, 12), n(1.25, 0.25, 15), n(1.5, 0.5, 14), n(2, 0.25, 10), n(2.25, 0.25, 7), n(2.5, 0.25, 3), n(2.75, 0.25, 7), n(3, 1, 10)],
      [n(0, 0.25, 10), n(0.25, 0.25, 5), n(0.5, 0.25, 2), n(0.75, 0.25, 5), n(1, 0.25, 10), n(1.25, 0.25, 14), n(1.5, 0.5, 12), n(2, 0.25, 8), n(2.25, 0.25, 5), n(2.5, 0.25, 2), n(2.75, 0.25, 5), n(3, 1, 8)],
      [n(0, 0.25, 8), n(0.25, 0.25, 3), n(0.5, 0.25, 0), n(0.75, 0.25, 3), n(1, 0.5, 8), n(1.5, 0.5, 7), n(2, 0.25, 7), n(2.25, 0.25, 11), n(2.5, 0.25, 14), n(2.75, 0.25, 17), n(3, 1, 13)],
      [n(0, 0.5, 12), n(0.5, 0.5, 11), n(1, 0.5, 12), n(1.5, 0.5, 7), n(2, 2, 0, 0.7)],
    ],
  },
  sabik: {
    voice: "cello",
    double: "cimbalom",
    octave: 52,
    bars: [
      [n(0, 1.5, 7), n(1.5, 0.5, 8), n(2, 2, 7, 0.7)],
      [n(0, 0.75, 4), n(0.75, 0.75, 1), n(1.5, 0.5, 4), n(2, 2, 5, 0.75)],
      [n(0, 1, 8), n(1, 0.5, 7), n(1.5, 0.5, 4), n(2, 1, 1), n(3, 1, 0)],
      [n(0, 0.5, -1), n(0.5, 0.5, 0), n(1, 0.5, 1), n(1.5, 2.5, 0, 0.6)],
    ],
  },
  medusa: {
    voice: "glass",
    octave: 76,
    bars: [
      [n(0, 2, 0, 0.6), n(2, 2, 1, 0.6)],
      [n(0, 3, 6, 0.55), n(3, 1, 5, 0.5)],
      [n(0, 2, 1, 0.6), n(2, 2, 0, 0.55)],
      [n(0, 4, -1, 0.5)],
    ],
  },
  pearl: {
    voice: "cello",
    double: "brass",
    octave: 47,
    bars: [
      [n(0, 2, 0, 0.85), n(2, 2, 1, 0.85)],
      [n(0, 1, 0), n(1, 1, 6, 0.9), n(2, 2, 5, 0.7)],
      [n(0, 2, 3, 0.8), n(2, 1, 1), n(3, 1, 0)],
      [n(0, 4, -1, 0.75)],
    ],
  },
  finale: {
    voice: "brass",
    double: "trumpet",
    octave: 61,
    bars: [
      [n(0, 0.5, 7), n(0.5, 0.5, 10), n(1, 2, 12, 0.95), n(3, 1, 13)],
      [n(0, 2, 12, 0.9), n(2, 1, 7), n(3, 1, 8)],
      [n(0, 0.5, 7), n(0.5, 0.5, 4), n(1, 0.5, 1), n(1.5, 0.5, 4), n(2, 2, 7, 0.95)],
      [n(0, 1, 8), n(1, 1, 7), n(2, 2, 0, 0.8)],
    ],
  },
};
