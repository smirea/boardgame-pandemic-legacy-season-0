import { midiToHz } from "./theory.ts";

/** Where a voice lands: a dry node, plus a reverb send at a per-voice level. */
export type Out = { ctx: BaseAudioContext; dry: AudioNode; send: AudioNode };

const SILENT = 0.0001;

export function gainNode(ctx: BaseAudioContext, value: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/** Connects `node` to the out, panned, with `wet` of it sent to the reverb. */
export function route(out: Out, node: AudioNode, pan: number, wet: number): void {
  const { ctx } = out;
  let tail: AudioNode = node;
  if (pan !== 0) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    tail.connect(p);
    tail = p;
  }
  tail.connect(out.dry);
  if (wet > 0) tail.connect(gainNode(ctx, wet)).connect(out.send);
}

/** Attack to `peak`, fall toward `sustain * peak`, then release at `t + hold`. Every target stays finite and > 0. */
export function envelope(
  param: AudioParam,
  t: number,
  o: { peak: number; attack: number; decay: number; sustain: number; hold: number; release: number },
): number {
  const peak = Math.max(SILENT * 2, o.peak);
  param.setValueAtTime(SILENT, t);
  param.linearRampToValueAtTime(peak, t + Math.max(0.001, o.attack));
  param.setTargetAtTime(Math.max(SILENT, peak * o.sustain), t + o.attack, Math.max(0.005, o.decay));
  const end = t + Math.max(o.attack + 0.005, o.hold);
  param.setTargetAtTime(SILENT, end, Math.max(0.004, o.release));
  return end + o.release * 6;
}

function osc(ctx: BaseAudioContext, type: OscillatorType, hz: number): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = Math.max(1, hz);
  return o;
}

function filter(ctx: BaseAudioContext, type: BiquadFilterType, hz: number, q = 0.7, gain = 0): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  if (gain) f.gain.value = gain;
  return f;
}

export function playBuffer(
  out: Out,
  buffer: AudioBuffer,
  t: number,
  o: { gain: number; rate?: number; pan?: number; wet?: number; offset?: number; duration?: number; tone?: number },
): void {
  const { ctx } = out;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = o.rate ?? 1;
  const g = gainNode(ctx, Math.max(0, o.gain));
  let tail: AudioNode = src;
  if (o.tone) {
    const lp = filter(ctx, "lowpass", o.tone, 0.5);
    tail.connect(lp);
    tail = lp;
  }
  tail.connect(g);
  route(out, g, o.pan ?? 0, o.wet ?? 0);
  if (o.duration !== undefined) src.start(t, o.offset ?? 0, o.duration);
  else src.start(t, o.offset ?? 0);
}

/** Filtered burst from a looping noise bed, starting at a random point so no two bursts match. */
export function noiseBurst(
  out: Out,
  noise: AudioBuffer,
  t: number,
  o: {
    dur: number;
    gain: number;
    attack?: number;
    type?: BiquadFilterType;
    freq?: number;
    freqEnd?: number;
    q?: number;
    pan?: number;
    wet?: number;
    seed?: number;
  },
): void {
  const { ctx } = out;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const env = ctx.createGain();
  const attack = o.attack ?? 0.004;
  env.gain.value = 0;
  env.gain.setValueAtTime(SILENT, t);
  env.gain.linearRampToValueAtTime(Math.max(SILENT * 2, o.gain), t + attack);
  env.gain.exponentialRampToValueAtTime(SILENT, t + Math.max(attack + 0.008, o.dur));
  let tail: AudioNode = src;
  if (o.type) {
    const f = filter(ctx, o.type, o.freq ?? 1200, o.q ?? 0.8);
    f.frequency.setValueAtTime(o.freq ?? 1200, t);
    if (o.freqEnd !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.freqEnd), t + o.dur);
    tail.connect(f);
    tail = f;
  }
  tail.connect(env);
  route(out, env, o.pan ?? 0, o.wet ?? 0);
  const offset = ((o.seed ?? Math.random()) * 0.97 * noise.duration) % noise.duration;
  src.start(t, offset, o.dur + 0.05);
}

/** A pitched blip with an optional sweep: the building block of clicks, clinks, and thumps. */
export function toneBurst(
  out: Out,
  t: number,
  o: {
    hz: number;
    hzEnd?: number;
    dur: number;
    gain: number;
    type?: OscillatorType;
    attack?: number;
    pan?: number;
    wet?: number;
    lowpass?: number;
  },
): void {
  const { ctx } = out;
  const o1 = osc(ctx, o.type ?? "sine", o.hz);
  o1.frequency.setValueAtTime(Math.max(1, o.hz), t);
  if (o.hzEnd !== undefined) o1.frequency.exponentialRampToValueAtTime(Math.max(1, o.hzEnd), t + o.dur);
  const env = ctx.createGain();
  const attack = o.attack ?? 0.003;
  env.gain.value = 0;
  env.gain.setValueAtTime(SILENT, t);
  env.gain.linearRampToValueAtTime(Math.max(SILENT * 2, o.gain), t + attack);
  env.gain.exponentialRampToValueAtTime(SILENT, t + Math.max(attack + 0.006, o.dur));
  let tail: AudioNode = o1;
  if (o.lowpass) {
    const lp = filter(ctx, "lowpass", o.lowpass, 0.7);
    tail.connect(lp);
    tail = lp;
  }
  tail.connect(env);
  route(out, env, o.pan ?? 0, o.wet ?? 0);
  o1.start(t);
  o1.stop(t + o.dur + 0.05);
}

// ── Band ────────────────────────────────────────────────────────────────────

export function vibraphone(out: Out, t: number, midi: number, dur: number, vel: number, pan: number): void {
  const { ctx } = out;
  const f0 = midiToHz(midi);
  const bar = osc(ctx, "sine", f0);
  const fourth = osc(ctx, "sine", f0 * 3.99);
  const mallet = osc(ctx, "sine", f0 * 9.9);
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const ring = Math.min(3.2, Math.max(0.6, dur * 1.4));
  const end = envelope(amp.gain, t, { peak: 0.16 * vel, attack: 0.003, decay: ring * 0.55, sustain: 0.02, hold: dur, release: 0.18 });
  const g4 = ctx.createGain();
  g4.gain.value = 0;
  envelope(g4.gain, t, { peak: 0.14, attack: 0.002, decay: 0.12, sustain: 0.01, hold: dur, release: 0.05 });
  const gm = ctx.createGain();
  gm.gain.value = 0;
  envelope(gm.gain, t, { peak: 0.08 * vel, attack: 0.001, decay: 0.014, sustain: 0.001, hold: 0.05, release: 0.01 });
  bar.connect(amp);
  fourth.connect(g4).connect(amp);
  mallet.connect(gm).connect(amp);
  route(out, amp, pan, 0.42);
  for (const o of [bar, fourth, mallet]) {
    o.start(t);
    o.stop(end);
  }
}
