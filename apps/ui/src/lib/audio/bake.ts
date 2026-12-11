import { createAudioRng } from "@stefan.inc/boardgame-engine";

/**
 * Buffers rendered once in plain JS while the page idles: noise beds, reverb impulses, and the drum kit.
 * A ride cymbal is ~40 inharmonic partials; voicing it from oscillators on every eighth note would cost more
 * nodes per second than the rest of the score together, so it is baked here and replayed with a pitch nudge.
 */
export type NoiseColor = "white" | "pink" | "brown";
export type SampleId =
  | "ride"
  | "ride-bell"
  | "brush-tap"
  | "brush-swish"
  | "hat-chick"
  | "kick-feather"
  | "rim-click"
  | "tick"
  | "tock"
  | "crackle";

export type Baked = { channels: Float32Array[] };

function fold(take: Float32Array, length: number, foldLen: number): Float32Array {
  // A loop that starts where it ended: the overrun past `length` fades in over the head.
  const out = take.slice(0, length);
  for (let i = 0; i < foldLen; i++) {
    const t = i / foldLen;
    out[i] = take[i]! * Math.sqrt(t) + take[length + i]! * Math.sqrt(1 - t);
  }
  return out;
}

export function bakeNoise(color: NoiseColor, seconds: number, sr: number, seed: number): Baked {
  const length = Math.floor(seconds * sr);
  const foldLen = Math.floor(sr * 0.4);
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < 2; ch++) {
    const rng = createAudioRng(seed + ch * 7919);
    const take = new Float32Array(length + foldLen);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let last = 0;
    for (let i = 0; i < take.length; i++) {
      const w = rng() * 2 - 1;
      if (color === "white") {
        take[i] = w;
      } else if (color === "pink") {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        take[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      } else {
        last = (last + 0.02 * w) / 1.02;
        take[i] = last * 3.4;
      }
    }
    channels.push(fold(take, length, foldLen));
  }
  return { channels };
}

/** Diffuse stereo tail: decorrelated noise under an exponential decay, darkened as it rings out. */
export function bakeImpulse(
  seconds: number,
  sr: number,
  opts: { decay: number; darkStart: number; darkEnd: number; predelay: number; seed: number },
): Baked {
  const length = Math.floor(seconds * sr);
  const pre = Math.floor(opts.predelay * sr);
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < 2; ch++) {
    const rng = createAudioRng(opts.seed + ch * 104729);
    const data = new Float32Array(length);
    let lp = 0;
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / sr;
      const pos = (i - pre) / (length - pre);
      const env = Math.exp(-t * opts.decay) * (1 - Math.exp(-t / 0.004)) * (1 - pos);
      const dark = opts.darkStart + (opts.darkEnd - opts.darkStart) * pos;
      lp = lp * dark + (rng() * 2 - 1) * (1 - dark);
      data[i] = lp * env;
    }
    // Unit energy, not unit peak: a peak-normalised tail of noise rings ~20 dB hotter than the dry signal.
    let energy = 0;
    for (let i = 0; i < length; i++) energy += data[i]! * data[i]!;
    const norm = energy > 0 ? 1 / Math.sqrt(energy) : 0;
    for (let i = 0; i < length; i++) data[i] = data[i]! * norm;
    channels.push(data);
  }
  return { channels };
}

function mono(length: number, write: (data: Float32Array) => void): Baked {
  const data = new Float32Array(length);
  write(data);
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(data[i]!));
  if (peak > 0) for (let i = 0; i < length; i++) data[i] = (data[i]! / peak) * 0.9;
  return { channels: [data] };
}

/** One-pole low/high split used to shape the baked kit without a filter graph. */
function onePole(cutoff: number, sr: number) {
  const a = Math.exp((-2 * Math.PI * cutoff) / sr);
  let y = 0;
  return (x: number) => (y = (1 - a) * x + a * y);
}

function bakeCymbal(sr: number, seconds: number, seed: number, bell: boolean): Baked {
  const rng = createAudioRng(seed);
  const partials = Array.from({ length: bell ? 18 : 42 }, (_, i) => {
    const f = bell ? 620 * (1 + i * 0.73 + rng() * 0.31) : 340 + Math.pow(rng(), 1.6) * 8600;
    return {
      w: (2 * Math.PI * f) / sr,
      phase: rng() * Math.PI * 2,
      amp: (bell ? 1 : 0.35 + rng() * 0.65) / Math.sqrt(1 + f / 1800),
      decay: (bell ? 1.4 : 1.1) * (0.45 + rng() * 0.9) * Math.pow(2400 / Math.max(800, f), 0.42),
    };
  });
  const length = Math.floor(seconds * sr);
  const nrng = createAudioRng(seed ^ 0x5a5a);
  return mono(length, (data) => {
    for (let i = 0; i < length; i++) {
      const t = i / sr;
      let s = 0;
      for (const p of partials) s += Math.sin(p.phase + p.w * i) * p.amp * Math.exp(-t / p.decay);
      const n = nrng() * 2 - 1;
      const stick = n * Math.exp(-t / 0.006) * 0.6;
      const wash = n * Math.exp(-t / (bell ? 0.35 : 0.9)) * (bell ? 0.05 : 0.22);
      data[i] = (s * 0.32 + stick + wash) * (1 - Math.exp(-t / 0.0008));
    }
  });
}

export function bakeSample(id: SampleId, sr: number): Baked {
  switch (id) {
    case "ride":
      return bakeCymbal(sr, 2.2, 0x1962, false);
    case "ride-bell":
      return bakeCymbal(sr, 1.8, 0x0b11, true);
    case "brush-tap": {
      const rng = createAudioRng(31);
      const lp = onePole(5200, sr);
      const low = onePole(900, sr);
      const length = Math.floor(0.22 * sr);
      return mono(length, (data) => {
        for (let i = 0; i < length; i++) {
          const t = i / sr;
          const n = rng() * 2 - 1;
          const shaped = lp(n) - low(n) * 0.7;
          const body = Math.sin(2 * Math.PI * 182 * t) * Math.exp(-t / 0.03) * 0.35;
          data[i] = (shaped * Math.exp(-t / 0.045) + body) * (1 - Math.exp(-t / 0.0015));
        }
      });
    }
    case "brush-swish": {
      const rng = createAudioRng(47);
      const length = Math.floor(0.5 * sr);
      let lpY = 0;
      let hpY = 0;
      return mono(length, (data) => {
        for (let i = 0; i < length; i++) {
          const t = i / sr;
          const pos = t / 0.5;
          // The bristles sweep: the band rises and falls across the stroke.
          const cutoff = 2200 + Math.sin(Math.PI * pos) * 3400;
          const a = Math.exp((-2 * Math.PI * cutoff) / sr);
          const n = rng() * 2 - 1;
          lpY = (1 - a) * n + a * lpY;
          hpY = 0.985 * hpY + 0.015 * lpY;
          data[i] = (lpY - hpY) * Math.sin(Math.PI * Math.min(1, pos * 1.15)) ** 1.4;
        }
      });
    }
    case "hat-chick": {
      const rng = createAudioRng(59);
      const lp = onePole(7000, sr);
      const length = Math.floor(0.11 * sr);
      return mono(length, (data) => {
        let prev = 0;
        for (let i = 0; i < length; i++) {
          const t = i / sr;
          const n = rng() * 2 - 1;
          const hpn = n - prev;
          prev = n;
          data[i] = lp(hpn) * Math.exp(-t / 0.022) + Math.sin(2 * Math.PI * 4100 * t) * Math.exp(-t / 0.01) * 0.2;
        }
      });
    }
    case "kick-feather": {
      const length = Math.floor(0.36 * sr);
      return mono(length, (data) => {
        let phase = 0;
        for (let i = 0; i < length; i++) {
          const t = i / sr;
          const f = 46 + 34 * Math.exp(-t / 0.04);
          phase += (2 * Math.PI * f) / sr;
          data[i] = Math.sin(phase) * Math.exp(-t / 0.13) * (1 - Math.exp(-t / 0.003));
        }
      });
    }
    case "rim-click": {
      const rng = createAudioRng(71);
      const length = Math.floor(0.09 * sr);
      return mono(length, (data) => {
        for (let i = 0; i < length; i++) {
          const t = i / sr;
          const ring = Math.sin(2 * Math.PI * 1720 * t) * 0.6 + Math.sin(2 * Math.PI * 3260 * t) * 0.3;
          data[i] = (ring + (rng() * 2 - 1) * 0.4) * Math.exp(-t / 0.012);
        }
      });
    }
    case "tick":
    case "tock": {
      const rng = createAudioRng(id === "tick" ? 83 : 89);
      const f1 = id === "tick" ? 3150 : 2380;
      const f2 = id === "tick" ? 5420 : 4060;
      const length = Math.floor(0.07 * sr);
      return mono(length, (data) => {
        for (let i = 0; i < length; i++) {
          const t = i / sr;
          const escapement = Math.sin(2 * Math.PI * f1 * t) * Math.exp(-t / 0.006);
          const case_ = Math.sin(2 * Math.PI * f2 * t) * Math.exp(-t / 0.0035) * 0.45;
          const wood = Math.sin(2 * Math.PI * 820 * t) * Math.exp(-t / 0.012) * 0.3;
          data[i] = escapement + case_ + wood + (rng() * 2 - 1) * Math.exp(-t / 0.0015) * 0.5;
        }
      });
    }
    case "crackle": {
      // Sparse dust on an old acetate: a click every few hundred ms, the odd louder pop.
      const rng = createAudioRng(97);
      const length = Math.floor(7 * sr);
      const data = new Float32Array(length);
      let i = 0;
      while (i < length) {
        i += Math.floor((0.02 + rng() * 0.35) * sr);
        const amp = rng() < 0.08 ? 0.9 : 0.15 + rng() * 0.3;
        const width = 2 + Math.floor(rng() * 10);
        for (let k = 0; k < width && i + k < length; k++) {
          data[i + k] = (rng() * 2 - 1) * amp * Math.exp(-k / 3);
        }
      }
      return { channels: [data] };
    }
  }
}

export const SAMPLE_IDS: readonly SampleId[] = [
  "ride",
  "ride-bell",
  "brush-tap",
  "brush-swish",
  "hat-chick",
  "kick-feather",
  "rim-click",
  "tick",
  "tock",
  "crackle",
];
