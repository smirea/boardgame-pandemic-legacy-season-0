import type { FoleyId } from "../contracts.ts";
import type { NoiseColor } from "./engine.ts";
import type { Voice } from "./instruments.ts";
import { clamp } from "./theory.ts";

const FLOOR = 0.0001;

type Burst = {
  color?: NoiseColor;
  at: number;
  dur: number;
  gain: number;
  attack?: number;
  type?: BiquadFilterType;
  freq?: number;
  freqEnd?: number;
  q?: number;
  /** Second filter in series, for the narrow resonant bands of metal and wood. */
  type2?: BiquadFilterType;
  freq2?: number;
  q2?: number;
  send?: number;
  pan?: number;
};

function burst(v: Voice, b: Burst) {
  const ctx = v.ctx;
  const t = Math.max(ctx.currentTime, b.at);
  const attack = Math.min(b.attack ?? 0.003, b.dur * 0.5);
  const src = ctx.createBufferSource();
  src.buffer = v.noise[b.color ?? "white"];
  src.loop = true;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(Math.max(FLOOR, b.gain), t + attack);
  env.gain.exponentialRampToValueAtTime(FLOOR, t + Math.max(attack + 0.005, b.dur));
  let tail: AudioNode = src;
  if (b.type) {
    const f = ctx.createBiquadFilter();
    f.type = b.type;
    f.frequency.setValueAtTime(clamp(b.freq ?? 1000, 20, 18000), t);
    if (b.freqEnd !== undefined) f.frequency.exponentialRampToValueAtTime(clamp(b.freqEnd, 20, 18000), t + b.dur);
    f.Q.value = b.q ?? 0.8;
    tail.connect(f);
    tail = f;
  }
  if (b.type2) {
    const f = ctx.createBiquadFilter();
    f.type = b.type2;
    f.frequency.value = clamp(b.freq2 ?? 1000, 20, 18000);
    f.Q.value = b.q2 ?? 1;
    tail.connect(f);
    tail = f;
  }
  tail.connect(env);
  let out: AudioNode = env;
  if (b.pan) {
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(b.pan, -1, 1);
    env.connect(p);
    out = p;
  }
  out.connect(v.out);
  if (v.send && b.send) {
    const s = ctx.createGain();
    s.gain.value = b.send;
    out.connect(s);
    s.connect(v.send);
  }
  src.start(t, Math.random() * Math.max(0, src.buffer.duration - b.dur - 0.1));
  src.stop(t + b.dur + 0.05);
}

type Tone = {
  type?: OscillatorType;
  at: number;
  dur: number;
  freq: number;
  freqEnd?: number;
  gain: number;
  attack?: number;
  lowpass?: number;
  send?: number;
  /** Amplitude-modulation rate, for propellers and engines. */
  am?: number;
  pan?: number;
  panEnd?: number;
};

function tone(v: Voice, o: Tone) {
  const ctx = v.ctx;
  const t = Math.max(ctx.currentTime, o.at);
  const attack = Math.min(o.attack ?? 0.002, o.dur * 0.5);
  const osc = ctx.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(clamp(o.freq, 10, 18000), t);
  if (o.freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(clamp(o.freqEnd, 10, 18000), t + o.dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(Math.max(FLOOR, o.gain), t + attack);
  env.gain.exponentialRampToValueAtTime(FLOOR, t + Math.max(attack + 0.005, o.dur));
  let tail: AudioNode = osc;
  if (o.lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = clamp(o.lowpass, 20, 18000);
    tail.connect(f);
    tail = f;
  }
  if (o.am) {
    const trem = ctx.createGain();
    trem.gain.value = 0.55;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = o.am;
    const depth = ctx.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth);
    depth.connect(trem.gain);
    lfo.start(t);
    lfo.stop(t + o.dur + 0.05);
    tail.connect(trem);
    tail = trem;
  }
  tail.connect(env);
  let out: AudioNode = env;
  if (o.pan !== undefined) {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(clamp(o.pan, -1, 1), t);
    if (o.panEnd !== undefined) p.pan.linearRampToValueAtTime(clamp(o.panEnd, -1, 1), t + o.dur);
    env.connect(p);
    out = p;
  }
  out.connect(v.out);
  if (v.send && o.send) {
    const s = ctx.createGain();
    s.gain.value = o.send;
    out.connect(s);
    s.connect(v.send);
  }
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
}

/** Deterministic jitter is not wanted here: every tear and scratch should differ, like real paper and foil. */
const jitter = (spread: number) => (Math.random() * 2 - 1) * spread;

/** Paper fibres let go unevenly: dozens of tiny cracks of varying pitch over a low fibrous rasp. */
function paperTear(v: Voice, t: number, k: number) {
  const length = 0.55 + Math.random() * 0.2;
  const cracks = 34;
  let at = t;
  for (let i = 0; i < cracks; i++) {
    at += (length / cracks) * (0.4 + Math.random() * 1.2);
    burst(v, {
      at,
      dur: 0.008 + Math.random() * 0.02,
      gain: k * (0.18 + Math.random() * 0.22) * (1 - (0.4 * i) / cracks),
      type: "bandpass",
      freq: 1400 + Math.random() * 3800,
      q: 1.4 + Math.random() * 2,
      send: 0.05,
      pan: jitter(0.25),
    });
  }
  burst(v, { color: "pink", at: t, dur: length + 0.08, attack: 0.03, gain: 0.12 * k, type: "bandpass", freq: 2400, freqEnd: 900, q: 0.6 });
  burst(v, { color: "brown", at: t, dur: length, attack: 0.02, gain: 0.1 * k, type: "lowpass", freq: 600, q: 0.7 });
}

/** Rubbing a coin across foil: metallic resonances, chopped into strokes, with grain on top. */
function foilScratch(v: Voice, t: number, k: number) {
  const strokes = 4;
  for (let s = 0; s < strokes; s++) {
    const at = t + s * 0.11 + jitter(0.012);
    for (const [f, q] of [[3100, 9], [4700, 11], [6900, 8]] as const) {
      burst(v, { at, dur: 0.09, attack: 0.02, gain: 0.1 * k, type: "bandpass", freq: f + jitter(140), q, send: 0.08 });
    }
    for (let g = 0; g < 6; g++) {
      burst(v, { at: at + Math.random() * 0.08, dur: 0.006, gain: 0.12 * k, type: "highpass", freq: 5000 });
    }
  }
}

function stampSlam(v: Voice, t: number, k: number) {
  tone(v, { at: t, dur: 0.32, freq: 88, freqEnd: 44, gain: 0.7 * k, attack: 0.002, send: 0.2 });
  tone(v, { at: t, dur: 0.18, freq: 176, freqEnd: 96, gain: 0.35 * k, attack: 0.002 });
  burst(v, { color: "brown", at: t, dur: 0.12, gain: 0.6 * k, type: "lowpass", freq: 420, send: 0.25 });
  burst(v, { at: t, dur: 0.05, gain: 0.4 * k, type: "bandpass", freq: 1050, q: 1.2 });
  burst(v, { color: "pink", at: t + 0.05, dur: 0.12, gain: 0.06 * k, type: "bandpass", freq: 2600, q: 0.8 });
}

function cardSlide(v: Voice, t: number, k: number) {
  burst(v, { color: "pink", at: t, dur: 0.2, attack: 0.04, gain: 0.18 * k, type: "bandpass", freq: 1200, freqEnd: 3200, q: 0.7, send: 0.05 });
}

function piece(v: Voice, t: number, k: number) {
  burst(v, { at: t, dur: 0.05, gain: 0.32 * k, type: "bandpass", freq: 1100, q: 2.5, send: 0.08 });
  tone(v, { at: t, dur: 0.07, freq: 640, freqEnd: 520, gain: 0.12 * k });
}

function knock(v: Voice, t: number, k: number) {
  burst(v, { at: t, dur: 0.12, gain: 0.45 * k, type: "bandpass", freq: 220, q: 3, type2: "lowpass", freq2: 900, send: 0.12 });
  tone(v, { at: t, dur: 0.14, freq: 350, freqEnd: 300, gain: 0.18 * k });
}

function metalClick(v: Voice, t: number, k: number, pitch = 1) {
  burst(v, { at: t, dur: 0.02, gain: 0.35 * k, type: "highpass", freq: 2500 });
  tone(v, { at: t, dur: 0.18, freq: 3200 * pitch, gain: 0.06 * k, send: 0.1 });
  tone(v, { at: t, dur: 0.12, freq: 4700 * pitch, gain: 0.04 * k });
}

const FOLEY: Record<FoleyId, (v: Voice, t: number, k: number) => void> = {
  "card-slide": cardSlide,
  "card-flip": (v, t, k) => {
    burst(v, { at: t, dur: 0.03, gain: 0.3 * k, type: "highpass", freq: 2000 });
    burst(v, { color: "pink", at: t + 0.01, dur: 0.12, attack: 0.03, gain: 0.12 * k, type: "bandpass", freq: 900, freqEnd: 2600 });
    burst(v, { at: t + 0.12, dur: 0.025, gain: 0.25 * k, type: "highpass", freq: 1800 });
  },
  "card-deal": (v, t, k) => {
    burst(v, { color: "pink", at: t, dur: 0.08, attack: 0.01, gain: 0.2 * k, type: "bandpass", freq: 2200, freqEnd: 3800 });
    burst(v, { at: t + 0.07, dur: 0.02, gain: 0.22 * k, type: "bandpass", freq: 1500, q: 1.5 });
  },
  "paper-tear": paperTear,
  "box-crush": (v, t, k) => {
    for (let i = 0; i < 9; i++) {
      const at = t + i * 0.09 + jitter(0.03);
      burst(v, { color: "brown", at, dur: 0.12, gain: (0.35 + Math.random() * 0.3) * k, type: "lowpass", freq: 900 + jitter(300), send: 0.15 });
      burst(v, { at: at + 0.02, dur: 0.03, gain: 0.2 * k, type: "bandpass", freq: 1800 + jitter(600), q: 2 });
    }
    tone(v, { at: t, dur: 0.4, freq: 90, freqEnd: 50, gain: 0.4 * k });
  },
  "foil-scratch": foilScratch,
  "stamp-slam": stampSlam,
  "stamp-visa": (v, t, k) => {
    tone(v, { at: t, dur: 0.18, freq: 130, freqEnd: 72, gain: 0.35 * k });
    burst(v, { at: t, dur: 0.04, gain: 0.3 * k, type: "bandpass", freq: 1300, q: 1.4, send: 0.1 });
  },
  "folder-tuck": (v, t, k) => {
    cardSlide(v, t, k * 0.9);
    burst(v, { color: "brown", at: t + 0.2, dur: 0.1, gain: 0.3 * k, type: "lowpass", freq: 500 });
  },
  "box-lid": (v, t, k) => {
    burst(v, { color: "pink", at: t, dur: 0.45, attack: 0.25, gain: 0.16 * k, type: "lowpass", freq: 300, freqEnd: 1400, send: 0.1 });
    tone(v, { at: t + 0.42, dur: 0.08, freq: 220, freqEnd: 150, gain: 0.25 * k });
  },
  "door-peel": (v, t, k) => {
    const holes = 14;
    for (let i = 0; i < holes; i++) {
      const at = t + 0.6 * Math.pow(i / holes, 0.8);
      burst(v, { at, dur: 0.015, gain: 0.25 * k, type: "bandpass", freq: 2600 + jitter(500), q: 2 });
    }
    burst(v, { color: "pink", at: t, dur: 0.65, attack: 0.1, gain: 0.08 * k, type: "bandpass", freq: 1800, q: 0.7 });
  },
  "briefcase-knock": (v, t, k) => {
    knock(v, t, k);
    knock(v, t + 0.16, k * 0.85);
  },
  "briefcase-clasp": (v, t, k) => {
    metalClick(v, t, k);
    metalClick(v, t + 0.09, k * 0.9, 1.08);
  },
  "piece-place": piece,
  "pawn-move": (v, t, k) => {
    cardSlide(v, t, k * 0.6);
    piece(v, t + 0.16, k);
  },
  "flight-arc": (v, t, k) => {
    tone(v, { type: "sawtooth", at: t, dur: 1.6, freq: 96, freqEnd: 82, gain: 0.08 * k, attack: 0.5, lowpass: 700, am: 24, pan: -0.6, panEnd: 0.6, send: 0.2 });
    burst(v, { color: "pink", at: t, dur: 1.6, attack: 0.6, gain: 0.05 * k, type: "bandpass", freq: 800, freqEnd: 500, q: 0.6, send: 0.2 });
  },
  "van-drive": (v, t, k) => {
    tone(v, { type: "sawtooth", at: t, dur: 0.9, freq: 52, freqEnd: 64, gain: 0.12 * k, attack: 0.15, lowpass: 260, am: 18 });
    burst(v, { color: "brown", at: t, dur: 0.9, attack: 0.2, gain: 0.12 * k, type: "lowpass", freq: 400 });
  },
  "typewriter-key": (v, t, k) => {
    burst(v, { at: t, dur: 0.02, gain: 0.35 * k, type: "highpass", freq: 3000 });
    tone(v, { at: t + 0.004, dur: 0.05, freq: 2400, gain: 0.05 * k });
    burst(v, { color: "brown", at: t + 0.006, dur: 0.05, gain: 0.3 * k, type: "lowpass", freq: 500 });
  },
  "radio-click": (v, t, k) => {
    burst(v, { at: t, dur: 0.012, gain: 0.35 * k, type: "highpass", freq: 1500 });
    burst(v, { at: t + 0.015, dur: 0.14, attack: 0.01, gain: 0.07 * k, type: "bandpass", freq: 2000, q: 1.2 });
  },
  "radar-ping": (v, t, k) => {
    tone(v, { at: t, dur: 0.9, freq: 1420, freqEnd: 1380, gain: 0.12 * k, send: 0.6 });
    tone(v, { at: t, dur: 0.4, freq: 2840, gain: 0.03 * k });
  },
  "blueprint-switch": (v, t, k) => {
    burst(v, { color: "pink", at: t, dur: 0.22, attack: 0.05, gain: 0.16 * k, type: "lowpass", freq: 1600, freqEnd: 500 });
    burst(v, { at: t + 0.2, dur: 0.02, gain: 0.2 * k, type: "bandpass", freq: 1400, q: 1.5 });
  },
  "pen-strike": (v, t, k) => {
    burst(v, { at: t, dur: 0.26, attack: 0.02, gain: 0.22 * k, type: "bandpass", freq: 2200, freqEnd: 3600, q: 1.8 });
    burst(v, { color: "brown", at: t, dur: 0.22, gain: 0.08 * k, type: "lowpass", freq: 700 });
  },
  "ui-hover": (v, t, k) => {
    burst(v, { at: t, dur: 0.012, gain: 0.05 * k, type: "bandpass", freq: 3200, q: 2 });
  },
  "ui-click": (v, t, k) => {
    burst(v, { at: t, dur: 0.018, gain: 0.18 * k, type: "highpass", freq: 2200 });
    burst(v, { color: "brown", at: t + 0.004, dur: 0.03, gain: 0.12 * k, type: "lowpass", freq: 600 });
  },
};

export const FOLEY_IDS = Object.keys(FOLEY) as FoleyId[];

export function renderFoley(id: FoleyId, v: Voice, t: number, intensity = 1) {
  FOLEY[id](v, t, clamp(intensity, 0, 1.5));
}
