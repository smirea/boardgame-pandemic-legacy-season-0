import { createAudioRng } from "@stefan.inc/boardgame-engine";

/**
 * Buffers rendered once in plain JS while the page idles: noise beds, reverb impulses, and the drum kit.
 * A ride cymbal is ~40 inharmonic partials; voicing it from oscillators on every eighth note would cost more
 * nodes per second than the rest of the score together, so it is baked here and replayed with a pitch nudge.
 */
export type NoiseColor = "white" | "pink" | "brown";
export type SampleId =
  | "brush-tap"
  | "brush-swish"
  | "kick-feather"
  | "rim-click";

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

export function bakeSample(id: SampleId, sr: number): Baked {
  switch (id) {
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
  }
}

export const SAMPLE_IDS: readonly SampleId[] = [
  "brush-tap",
  "brush-swish",
  "kick-feather",
  "rim-click",
];

export type BakedAssets = {
  noise: Record<NoiseColor, Baked>;
  samples: Record<SampleId, Baked>;
  plate: Baked;
  room: Baked;
  hall: Baked;
};

export type BakeStep = (into: Partial<BakedAssets>) => void;

export function bakeSteps(sr: number): BakeStep[] {
  const steps: BakeStep[] = [
    (a) => (a.noise = { white: bakeNoise("white", 3, sr, 11), pink: bakeNoise("pink", 9, sr, 13), brown: bakeNoise("brown", 9, sr, 17) }),
    (a) => (a.plate = bakeImpulse(2.6, sr, { decay: 2.1, darkStart: 0.35, darkEnd: 0.86, predelay: 0.012, seed: 0x9a7e })),
    (a) => (a.room = bakeImpulse(0.95, sr, { decay: 4.2, darkStart: 0.5, darkEnd: 0.9, predelay: 0.004, seed: 0x400d })),
    (a) => (a.hall = bakeImpulse(3.6, sr, { decay: 1.5, darkStart: 0.45, darkEnd: 0.9, predelay: 0.022, seed: 0x4a11 })),
  ];
  for (const id of SAMPLE_IDS) {
    steps.push((a) => {
      a.samples ??= {} as Record<SampleId, Baked>;
      a.samples[id] = bakeSample(id, sr);
    });
  }
  return steps;
}

/** Bakes everything synchronously (an offline render or a gesture that beat the idle warm-up). */
export function bakeAll(sr: number): BakedAssets {
  const into: Partial<BakedAssets> = {};
  for (const step of bakeSteps(sr)) step(into);
  return into as BakedAssets;
}
