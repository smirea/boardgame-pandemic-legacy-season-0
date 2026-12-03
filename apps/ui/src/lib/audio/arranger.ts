import type { AudioDirectorState, SpeakerId } from "../contracts.ts";
import {
  ACT_SCORES,
  type Chord,
  chordIntervals,
  chordName,
  clamp01,
  type Groove,
  MOTIFS,
  type MotifId,
  type MotifVoice,
  rootlessVoicing,
  seeded,
  spreadVoicing,
  STEALTH_PHRASE,
} from "./theory.ts";

export const STEMS = ["bed", "pulse", "harmony", "leitmotif", "tension"] as const;
export type StemId = (typeof STEMS)[number];

export type InstrumentId =
  | "bass"
  | "bass-pizz"
  | "brush-sweep"
  | "brush-tap"
  | "ride"
  | "hat"
  | "rim"
  | "snare"
  | "timpani"
  | "tom"
  | "tick"
  | "heartbeat"
  | "vibraphone"
  | "rhodes"
  | "pad"
  | "trumpet"
  | "flugelhorn"
  | "harpsichord"
  | "staccato"
  | "pizzicato"
  | "cello"
  | "cimbalom"
  | "glass"
  | "ponticello"
  | "brass"
  | "brass-swell"
  | "room";

/** One scheduled note. `beat` and `dur` are in beats from the bar's downbeat, `midi` may be fractional for detune. */
export type NoteEvent = {
  stem: StemId;
  instrument: InstrumentId;
  beat: number;
  dur: number;
  midi: number;
  vel: number;
};

export type Meter = 4 | 5;

export type PhrasePlan = {
  index: number;
  act: AudioDirectorState["act"];
  keyRoot: number;
  chords: readonly Chord[];
  meter: Meter;
  stealth: boolean;
};

export type BarPlan = {
  index: number;
  barInPhrase: number;
  tempo: number;
  meter: Meter;
  swing: number;
  groove: Groove;
  keyRoot: number;
  chord: Chord;
  chordLabel: string;
  motif: MotifId | null;
  levels: Record<StemId, number>;
  events: NoteEvent[];
};

export const PHRASE_BARS = 4;

const SPEAKER_MOTIF: Record<SpeakerId, MotifId | null> = {
  cooper: "cooper",
  morris: "morris",
  sabik: "sabik",
  narrator: null,
};

const MOTIF_INSTRUMENT: Record<MotifVoice, InstrumentId> = {
  trumpet: "trumpet",
  flugelhorn: "flugelhorn",
  vibraphone: "vibraphone",
  harpsichord: "harpsichord",
  cello: "cello",
  cimbalom: "cimbalom",
  glass: "glass",
  brass: "brass",
};

/** Hysteresis keeps the band from flapping between grooves while tension hovers at a boundary. */
const GROOVE_MARGIN = 0.04;

export function chooseGroove(state: AudioDirectorState, previous: Groove | null): Groove {
  if (state.dramaticSilence) return "silence";
  if (!state.inGame) return "lobby";
  if (state.infiltrationActive) return "stealth";
  if (state.finaleMode) return "finale";
  const rank = previous === "drive" ? 2 : previous === "pulse" ? 1 : 0;
  if (state.tension >= 0.66 - (rank >= 2 ? GROOVE_MARGIN : 0)) return "drive";
  if (state.tension >= 0.38 - (rank >= 1 ? GROOVE_MARGIN : 0)) return "pulse";
  return "swing";
}

export function tempoFor(state: AudioDirectorState, groove: Groove): number {
  const base = ACT_SCORES[state.act].baseTempo;
  switch (groove) {
    case "silence":
      return 60;
    case "lobby":
      return Math.round(base * 0.9);
    case "stealth":
      return Math.round(base * 0.88);
    default:
      return Math.round(base * (1 + 0.1 * clamp01(state.tension)));
  }
}

/** Stem gains the sequencer crossfades toward each bar. */
export function stemLevels(state: AudioDirectorState, groove: Groove): Record<StemId, number> {
  const t = clamp01(state.tension);
  const speaking = state.storySpeaker !== null && state.storySpeaker !== "narrator";
  switch (groove) {
    case "silence":
      return { bed: 0.2, pulse: 0.14, harmony: 0, leitmotif: 0, tension: 0.06 };
    case "lobby":
      return { bed: 0.5, pulse: 0.42, harmony: 0.55, leitmotif: speaking ? 0.7 : 0.4, tension: 0 };
    case "stealth":
      return { bed: 0.34, pulse: 0.62, harmony: 0.32, leitmotif: speaking ? 0.55 : 0.22, tension: 0.3 + 0.3 * t };
    default: {
      const finale = groove === "finale" ? 0.1 : 0;
      return {
        bed: 0.52 - 0.08 * t,
        pulse: 0.72 + 0.28 * t,
        harmony: 0.68 + 0.18 * t,
        leitmotif: (speaking ? 0.78 : 0.52) + 0.12 * t,
        tension: Math.min(1, 0.06 + 0.9 * t * t + finale + (state.medusaActive ? 0.12 : 0)),
      };
    }
  }
}

export function planPhrase(state: AudioDirectorState, index: number, previous: PhrasePlan | null): PhrasePlan {
  const score = ACT_SCORES[state.act];
  const stealth = state.infiltrationActive && state.inGame && !state.dramaticSilence;
  const hot = previous?.meter === 5 ? 0.5 : 0.55;
  const oddMeterAct = state.act === "act2-morris" || state.act === "act3-pearl";
  const meter: Meter = oddMeterAct && state.inGame && !stealth && !state.dramaticSilence && state.tension >= hot ? 5 : 4;
  return {
    index,
    act: state.act,
    keyRoot: score.root,
    chords: stealth ? STEALTH_PHRASE : score.phrases[index % score.phrases.length]!,
    meter,
    stealth,
  };
}

export function motifFor(state: AudioDirectorState, phraseIndex: number, groove: Groove): MotifId | null {
  if (groove === "silence") return null;
  const speakerMotif = state.storySpeaker ? SPEAKER_MOTIF[state.storySpeaker] : null;
  if (speakerMotif) return speakerMotif;
  if (groove === "stealth") return null;
  if (groove === "lobby") return phraseIndex % 2 === 1 ? "agency" : null;
  const actMotif = ACT_SCORES[state.act].motif;
  if (state.act === "act1-espionage" && phraseIndex % 4 === 3) return "cooper";
  if (groove === "finale" || groove === "drive") return actMotif;
  return phraseIndex % 2 === 1 ? actMotif : null;
}

function swingAt(beat: number, swing: number): number {
  const whole = Math.floor(beat);
  return Math.abs(beat - whole - 0.5) < 1e-6 ? whole + swing : beat;
}

/** Keeps a bass note inside the upright's sweet spot: low enough to anchor, high enough for laptop speakers. */
function bassRegister(midi: number, keyRoot: number): number {
  let m = midi;
  while (m < keyRoot - 5) m += 12;
  while (m > keyRoot + 7) m -= 12;
  return m;
}

function nearestPitchClass(target: number, pitchClassOf: number): number {
  const up = (((pitchClassOf - target) % 12) + 12) % 12;
  return up > 6 ? target + up - 12 : target + up;
}

type BarContext = {
  state: AudioDirectorState;
  phrase: PhrasePlan;
  barInPhrase: number;
  barIndex: number;
  groove: Groove;
  meter: Meter;
  swing: number;
  chord: Chord;
  next: Chord;
  rand: () => number;
};

function push(out: NoteEvent[], ev: NoteEvent) {
  out.push({ ...ev, vel: clamp01(ev.vel) });
}

function walkingBass(cx: BarContext, out: NoteEvent[]) {
  const { phrase, chord, next, meter, rand, groove } = cx;
  const key = phrase.keyRoot;
  const root = bassRegister(key + chord.degree, key);
  const target = bassRegister(key + next.degree, key);
  const tones = chordIntervals(chord).map((i) => root + i);
  const instrument: InstrumentId = "bass";
  if (groove === "lobby") {
    push(out, { stem: "pulse", instrument, beat: 0, dur: 1.9, midi: root, vel: 0.78 });
    push(out, { stem: "pulse", instrument, beat: 2, dur: 1.9, midi: tones[2] ?? root + 7, vel: 0.62 });
    return;
  }
  let prev = root;
  for (let beat = 0; beat < meter; beat++) {
    let midi: number;
    if (beat === 0) midi = root;
    else if (beat === meter - 1) midi = target + (target >= prev ? -1 : 1);
    else {
      const pool = [...tones, root + 2, root + 5, root + 12].filter((m) => Math.abs(m - prev) <= 7 && m !== prev);
      midi = pool[Math.floor(rand() * pool.length)] ?? root + 7;
    }
    midi = bassRegister(midi, key);
    push(out, { stem: "pulse", instrument, beat, dur: 0.92, midi, vel: beat % 2 === 0 ? 0.84 : 0.7 });
    if (beat === 2 && rand() < 0.22) {
      push(out, { stem: "pulse", instrument, beat: beat + cx.swing, dur: 0.3, midi: midi + (rand() < 0.5 ? 1 : -1), vel: 0.45 });
    }
    prev = midi;
  }
}

function ostinatoBass(cx: BarContext, out: NoteEvent[], kind: "pulse" | "drive" | "finale") {
  const { phrase, chord, meter } = cx;
  const key = phrase.keyRoot;
  const root = bassRegister(key + chord.degree, key);
  const fifth = root + (chord.quality === "m7b5" || chord.quality === "dim7" ? 6 : 7);
  const steps = meter * 2;
  const shapes: Record<typeof kind, number[]> = {
    pulse: [0, 0, 12, 0, 7, 0, 10, 12],
    drive: meter === 5 ? [0, 0, 7, 0, 0, 7, 0, 10, 12, 7] : [0, 0, 12, 0, 0, 7, 10, 12],
    finale: [0, 0, 1, 0, 0, 0, 1, -1],
  };
  const shape = shapes[kind];
  for (let i = 0; i < steps; i++) {
    const rel = shape[i % shape.length]!;
    const midi = rel === 7 ? fifth : root + rel;
    const accent = meter === 5 ? (i === 0 || i === 3 || i === 6 ? 0.9 : 0.62) : i % 4 === 0 ? 0.9 : 0.66;
    push(out, { stem: "pulse", instrument: "bass", beat: i / 2, dur: 0.42, midi, vel: accent });
  }
}

function drums(cx: BarContext, out: NoteEvent[]) {
  const { groove, meter, swing, barInPhrase, state, rand } = cx;
  const t = state.tension;
  const fill = barInPhrase === PHRASE_BARS - 1;
  switch (groove) {
    case "lobby":
      for (let b = 0; b < meter; b++) push(out, { stem: "pulse", instrument: "brush-sweep", beat: b, dur: 1, midi: 0, vel: 0.35 });
      break;
    case "swing":
      for (let b = 0; b < meter; b++) {
        push(out, { stem: "pulse", instrument: "brush-sweep", beat: b, dur: 1, midi: 0, vel: 0.42 + 0.1 * (b % 2) });
        push(out, { stem: "pulse", instrument: "ride", beat: b, dur: 1, midi: 0, vel: b % 2 === 0 ? 0.5 : 0.62 });
        if (b % 2 === 1) {
          push(out, { stem: "pulse", instrument: "ride", beat: b + swing, dur: 0.5, midi: 0, vel: 0.38 });
          push(out, { stem: "pulse", instrument: "hat", beat: b, dur: 0.1, midi: 0, vel: 0.45 });
          push(out, { stem: "pulse", instrument: "brush-tap", beat: b, dur: 0.2, midi: 0, vel: 0.5 });
        }
      }
      if (fill) push(out, { stem: "pulse", instrument: "rim", beat: meter - 1 + swing, dur: 0.1, midi: 0, vel: 0.55 });
      if (rand() < 0.3) push(out, { stem: "pulse", instrument: "brush-tap", beat: 2 + swing, dur: 0.2, midi: 0, vel: 0.35 });
      break;
    case "pulse":
    case "drive": {
      const drive = groove === "drive";
      for (let i = 0; i < meter * 2; i++) {
        const beat = i / 2;
        push(out, { stem: "pulse", instrument: "ride", beat, dur: 0.5, midi: 0, vel: i % 2 === 0 ? 0.5 : 0.34 });
        if (i % 2 === 1) push(out, { stem: "pulse", instrument: "hat", beat, dur: 0.1, midi: 0, vel: 0.32 });
        // Chopped sixteenth hats are what turn a pulse into a chase.
        if (drive) push(out, { stem: "pulse", instrument: "hat", beat: beat + 0.25, dur: 0.05, midi: 0, vel: 0.18 + 0.1 * t });
      }
      const backbeats = meter === 5 ? [1.5, 3, 4] : [1, 3];
      for (const b of backbeats) push(out, { stem: "pulse", instrument: drive ? "snare" : "rim", beat: b, dur: 0.2, midi: 0, vel: drive ? 0.62 : 0.6 });
      if (drive) {
        for (const b of meter === 5 ? [0, 2.5] : [0, 2]) {
          push(out, { stem: "pulse", instrument: "timpani", beat: b, dur: 1.5, midi: cx.phrase.keyRoot + cx.chord.degree - 12, vel: 0.62 + 0.2 * t });
        }
        if (fill) for (let s = 0; s < 4; s++) push(out, { stem: "pulse", instrument: "tom", beat: meter - 1 + s / 4, dur: 0.25, midi: 50 - s * 3, vel: 0.5 + s * 0.1 });
      } else if (barInPhrase % 2 === 0) {
        push(out, { stem: "pulse", instrument: "tom", beat: 0, dur: 0.8, midi: 45, vel: 0.5 });
      }
      break;
    }
    case "stealth":
      for (let i = 0; i < meter * 2; i++) {
        push(out, { stem: "pulse", instrument: "tick", beat: i / 2, dur: 0.05, midi: i % 2 === 0 ? 100 : 95, vel: i % 2 === 0 ? 0.42 : 0.3 });
      }
      if (barInPhrase % 2 === 1) push(out, { stem: "pulse", instrument: "rim", beat: 3, dur: 0.1, midi: 0, vel: 0.36 });
      break;
    case "finale":
      for (let i = 0; i < meter * 2; i++) {
        push(out, { stem: "pulse", instrument: "tick", beat: i / 2, dur: 0.05, midi: i % 2 === 0 ? 100 : 95, vel: 0.55 });
      }
      for (const b of [0, 2.5]) push(out, { stem: "pulse", instrument: "timpani", beat: b, dur: 1.6, midi: cx.phrase.keyRoot - 12, vel: 0.6 + 0.3 * t });
      for (const b of [1, 3]) push(out, { stem: "pulse", instrument: "rim", beat: b, dur: 0.1, midi: 0, vel: 0.5 + 0.2 * t });
      if (t >= 0.5) for (const b of [1, 3]) push(out, { stem: "pulse", instrument: "snare", beat: b, dur: 0.2, midi: 0, vel: 0.4 + 0.3 * t });
      break;
    case "silence":
      for (let b = 0; b < meter; b++) {
        push(out, { stem: "pulse", instrument: "heartbeat", beat: b, dur: 0.25, midi: 0, vel: 0.62 });
        push(out, { stem: "pulse", instrument: "heartbeat", beat: b + 0.3, dur: 0.25, midi: 0, vel: 0.4 });
      }
      break;
  }
}

function pulseStem(cx: BarContext, out: NoteEvent[]) {
  drums(cx, out);
  const { groove, phrase, chord, barInPhrase, meter } = cx;
  const key = phrase.keyRoot;
  switch (groove) {
    case "lobby":
    case "swing":
      walkingBass(cx, out);
      break;
    case "pulse":
      ostinatoBass(cx, out, "pulse");
      break;
    case "drive":
      ostinatoBass(cx, out, "drive");
      break;
    case "finale":
      ostinatoBass(cx, out, "finale");
      break;
    case "stealth": {
      const root = bassRegister(key + chord.degree, key);
      push(out, { stem: "pulse", instrument: "bass-pizz", beat: 0, dur: 0.5, midi: root, vel: 0.8 });
      push(out, { stem: "pulse", instrument: "bass-pizz", beat: 1.5, dur: 0.4, midi: root, vel: 0.5 });
      push(out, { stem: "pulse", instrument: "bass-pizz", beat: 2.5, dur: 0.4, midi: root + 7, vel: 0.6 });
      if (barInPhrase === PHRASE_BARS - 1) push(out, { stem: "pulse", instrument: "bass-pizz", beat: meter - 0.5, dur: 0.4, midi: root + 1, vel: 0.55 });
      break;
    }
    case "silence":
      break;
  }
}

function harmonyStem(cx: BarContext, out: NoteEvent[]) {
  const { groove, phrase, chord, meter, swing, state, barInPhrase, rand } = cx;
  const key = phrase.keyRoot;
  const medusaKeys: InstrumentId = state.act === "act2-medusa" ? "rhodes" : "vibraphone";
  const comp = rootlessVoicing(key, chord, 55, 72);
  const chordAt = (instrument: InstrumentId, beat: number, dur: number, vel: number, notes = comp) => {
    for (const midi of notes) push(out, { stem: "harmony", instrument, beat, dur, midi, vel });
  };
  switch (groove) {
    case "lobby":
      chordAt(medusaKeys, 0, meter, 0.48);
      break;
    case "swing": {
      const charleston = rand() < 0.6;
      chordAt(medusaKeys, 0, 1.4, 0.56);
      if (charleston) chordAt(medusaKeys, 1 + swing, 1.6, 0.48);
      else chordAt(medusaKeys, 2 + swing, 1.4, 0.46);
      if (barInPhrase === PHRASE_BARS - 1) chordAt(medusaKeys, 3 + swing, 0.6, 0.4);
      break;
    }
    case "pulse":
    case "drive":
    case "finale": {
      const morris = state.act === "act2-morris";
      const arp = [...rootlessVoicing(key, chord, 60, 79)];
      const instrument: InstrumentId = morris ? "harpsichord" : "staccato";
      const subdiv = morris && groove !== "pulse" ? 4 : 2;
      const steps = meter * subdiv;
      const order = [0, 1, 2, 3, 2, 1];
      for (let i = 0; i < steps; i++) {
        const midi = arp[order[i % order.length]! % arp.length]!;
        push(out, { stem: "harmony", instrument, beat: i / subdiv, dur: 0.9 / subdiv, midi, vel: (i % subdiv === 0 ? 0.62 : 0.44) + 0.15 * state.tension });
      }
      if (groove === "pulse") {
        chordAt(medusaKeys, 0, 1, 0.42);
        chordAt(medusaKeys, 2.5, 1, 0.36);
      } else if (barInPhrase % 2 === 0) {
        chordAt("brass", 0, 0.45, 0.58 + 0.2 * state.tension, spreadVoicing(key, chord, 48).slice(1, 4));
      }
      break;
    }
    case "stealth":
      chordAt("rhodes", 0, meter, 0.34, rootlessVoicing(key, chord, 50, 64));
      push(out, { stem: "harmony", instrument: "pizzicato", beat: 1, dur: 0.3, midi: key + chord.degree + 19, vel: 0.4 });
      push(out, { stem: "harmony", instrument: "pizzicato", beat: 3.5, dur: 0.3, midi: key + chord.degree + 24, vel: 0.32 });
      break;
    case "silence":
      break;
  }
}

function bedStem(cx: BarContext, out: NoteEvent[]) {
  const { groove, phrase, chord, meter, state } = cx;
  const key = phrase.keyRoot;
  if (groove === "silence") {
    push(out, { stem: "bed", instrument: "room", beat: 0, dur: meter, midi: 0, vel: 0.7 });
    return;
  }
  const pad = spreadVoicing(key, chord, 43).slice(1);
  const vel = groove === "stealth" ? 0.3 : 0.4 + 0.12 * state.tension;
  for (const midi of pad) push(out, { stem: "bed", instrument: "pad", beat: 0, dur: meter, midi, vel });
  if (groove === "stealth" || groove === "finale") {
    push(out, { stem: "bed", instrument: "room", beat: 0, dur: meter, midi: 0, vel: 0.4 });
  }
}

function leitmotifStem(cx: BarContext, out: NoteEvent[], motifId: MotifId | null, fromBeat: number) {
  if (!motifId) return;
  const motif = MOTIFS[motifId];
  const { phrase, barInPhrase, swing, state, groove } = cx;
  const bar = motif.bars[barInPhrase % motif.bars.length]!;
  const base = nearestPitchClass(motif.octave, phrase.keyRoot);
  const voices: InstrumentId[] = [MOTIF_INSTRUMENT[motif.voice]];
  const speaking = state.storySpeaker !== null && state.storySpeaker !== "narrator";
  if (motif.double && (state.tension >= 0.45 || speaking || groove === "finale")) voices.push(MOTIF_INSTRUMENT[motif.double]);
  for (const note of bar) {
    const beat = groove === "swing" || groove === "lobby" ? swingAt(note.beat, swing) : note.beat;
    if (beat + 1e-6 < fromBeat) continue;
    voices.forEach((instrument, i) => {
      const octaveShift = instrument === "cimbalom" ? 12 : instrument === "brass" && motif.voice !== "brass" ? -12 : 0;
      push(out, {
        stem: "leitmotif",
        instrument,
        beat,
        dur: note.dur,
        midi: base + note.pitch + octaveShift,
        vel: note.vel * (i === 0 ? 1 : 0.55),
      });
    });
  }
}

function tensionStem(cx: BarContext, out: NoteEvent[]) {
  const { groove, phrase, chord, meter, state, barInPhrase } = cx;
  if (groove === "silence") return;
  const key = phrase.keyRoot;
  const t = state.tension;
  const cadence = barInPhrase === PHRASE_BARS - 1;
  if (groove !== "stealth" && (t >= 0.5 || state.act.startsWith("act3")) && cadence) {
    for (const midi of spreadVoicing(key, chord, 36).slice(0, 4)) {
      push(out, { stem: "tension", instrument: "brass-swell", beat: 0, dur: meter, midi, vel: 0.45 + 0.5 * t });
    }
  }
  if (state.medusaActive && barInPhrase % 2 === 0) {
    const top = key + 36;
    for (const [rel, detune] of [[0, 0], [1, 0.06], [7, -0.05]] as const) {
      push(out, { stem: "tension", instrument: "glass", beat: 0, dur: meter * 2, midi: top + rel + detune, vel: 0.3 + 0.35 * t });
    }
  }
  if (groove !== "stealth" && t >= 0.6) {
    const center = key + chord.degree + 19;
    for (const rel of [0, 1, 2]) push(out, { stem: "tension", instrument: "ponticello", beat: 0, dur: meter, midi: center + rel, vel: 0.25 + 0.5 * (t - 0.6) / 0.4 });
  }
  if (groove === "stealth") {
    push(out, { stem: "tension", instrument: "ponticello", beat: 0, dur: meter, midi: key + 31, vel: 0.22 });
  }
  if (state.coverCritical) {
    push(out, { stem: "tension", instrument: "ponticello", beat: meter / 2, dur: meter / 2, midi: key + chord.degree + 25, vel: 0.3 });
  }
  if (state.escalationActive) {
    for (let b = 0; b < meter; b++) push(out, { stem: "tension", instrument: "timpani", beat: b, dur: 0.9, midi: key - 12 + (b % 2 === 1 ? 7 : 0), vel: 0.55 + 0.1 * b });
  } else if (t >= 0.7 && cadence && groove !== "stealth") {
    for (let s = 0; s < 8; s++) push(out, { stem: "tension", instrument: "timpani", beat: meter - 2 + s / 4, dur: 0.3, midi: key - 12, vel: 0.3 + s * 0.08 });
  }
}

export type BarInput = {
  state: AudioDirectorState;
  phrase: PhrasePlan;
  barInPhrase: number;
  barIndex: number;
  previousGroove: Groove | null;
};

export function planBar({ state, phrase, barInPhrase, barIndex, previousGroove }: BarInput): BarPlan {
  const groove = chooseGroove(state, previousGroove);
  const meter: Meter = groove === "silence" || groove === "lobby" ? 4 : phrase.meter;
  const swing = groove === "swing" ? 0.66 - 0.06 * clamp01(state.tension) : groove === "lobby" ? 0.64 : 0.5;
  const chord = phrase.chords[barInPhrase % phrase.chords.length]!;
  const next = phrase.chords[(barInPhrase + 1) % phrase.chords.length]!;
  const motif = motifFor(state, phrase.index, groove);
  const cx: BarContext = {
    state,
    phrase,
    barInPhrase,
    barIndex,
    groove,
    meter,
    swing,
    chord,
    next,
    rand: seeded(barIndex, phrase.index, phrase.keyRoot),
  };
  const events: NoteEvent[] = [];
  bedStem(cx, events);
  pulseStem(cx, events);
  harmonyStem(cx, events);
  leitmotifStem(cx, events, motif, 0);
  tensionStem(cx, events);
  events.sort((a, b) => a.beat - b.beat);
  return {
    index: barIndex,
    barInPhrase,
    tempo: tempoFor(state, groove),
    meter,
    swing,
    groove,
    keyRoot: phrase.keyRoot,
    chord,
    chordLabel: chordName(phrase.keyRoot, chord),
    motif,
    levels: stemLevels(state, groove),
    events,
  };
}

/** Re-plans only the leitmotif for the rest of a bar, so a character entering mid-bar is heard on the next beat. */
export function replanLeitmotif(
  plan: BarPlan,
  state: AudioDirectorState,
  phrase: PhrasePlan,
  fromBeat: number,
): { motif: MotifId | null; events: NoteEvent[] } {
  const motif = motifFor(state, phrase.index, plan.groove);
  const cx: BarContext = {
    state,
    phrase,
    barInPhrase: plan.barInPhrase,
    barIndex: plan.index,
    groove: plan.groove,
    meter: plan.meter,
    swing: plan.swing,
    chord: plan.chord,
    next: plan.chord,
    rand: seeded(plan.index, phrase.index),
  };
  const events: NoteEvent[] = [];
  leitmotifStem(cx, events, motif, fromBeat);
  return { motif, events };
}

export function beatSeconds(tempo: number): number {
  return 60 / tempo;
}

export function barSeconds(plan: Pick<BarPlan, "tempo" | "meter">): number {
  return beatSeconds(plan.tempo) * plan.meter;
}
