import type { InstrumentId } from "./arranger.ts";
import type { NoiseColor } from "./engine.ts";
import { clamp, midiToFreq } from "./theory.ts";

/** Where one note renders: its stem bus and that stem's reverb send. */
export type Voice = {
  ctx: BaseAudioContext;
  noise: Record<NoiseColor, AudioBuffer>;
  out: AudioNode;
  send: AudioNode | null;
};

export type Note = { midi: number; dur: number; vel: number };

const FLOOR = 0.0001;

type SampleBank = Record<"ride" | "hat" | "rim" | "snare" | "tick", AudioBuffer>;
const banks = new WeakMap<BaseAudioContext, SampleBank>();

function renderSample(
  ctx: BaseAudioContext,
  seconds: number,
  fn: (t: number, white: number) => number,
): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * seconds));
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const v = fn(i / rate, Math.random() * 2 - 1);
    data[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  if (peak > 0) for (let i = 0; i < length; i++) data[i] = data[i]! / peak;
  return buffer;
}

/**
 * Metal and wood that would cost a dozen oscillators per hit are rendered once per context: a ride cymbal's
 * inharmonic partials, the hi-hat chick, the rim click, the snare, and the chronometer tick.
 */
function sampleBank(ctx: BaseAudioContext): SampleBank {
  const cached = banks.get(ctx);
  if (cached) return cached;
  const TAU = Math.PI * 2;
  const ridePartials = [
    [2650, 0.9, 0.55],
    [3170, 0.7, 0.5],
    [4230, 0.75, 0.45],
    [5370, 0.6, 0.4],
    [6620, 0.55, 0.3],
    [8110, 0.45, 0.25],
    [10450, 0.35, 0.2],
  ] as const;
  const phases = ridePartials.map(() => Math.random() * TAU);
  let hp = 0;
  let prev = 0;
  const bank: SampleBank = {
    ride: renderSample(ctx, 1.4, (t, w) => {
      let s = 0;
      ridePartials.forEach(([f, a, tau], k) => (s += a * Math.sin(TAU * f * t + phases[k]!) * Math.exp(-t / tau)));
      return s * 0.6 + w * 0.35 * Math.exp(-t / 0.18);
    }),
    hat: renderSample(ctx, 0.12, (t, w) => {
      hp = 0.55 * (hp + w - prev);
      prev = w;
      return hp * Math.exp(-t / 0.025) + 0.3 * Math.sin(TAU * 7200 * t) * Math.exp(-t / 0.015);
    }),
    rim: renderSample(ctx, 0.08, (t, w) =>
      Math.sin(TAU * 1750 * t) * Math.exp(-t / 0.011) +
      0.6 * Math.sin(TAU * 820 * t) * Math.exp(-t / 0.02) +
      0.5 * w * Math.exp(-t / 0.004),
    ),
    snare: renderSample(ctx, 0.3, (t, w) =>
      0.7 * w * Math.exp(-t / 0.09) + 0.6 * Math.sin(TAU * 190 * t) * Math.exp(-t / 0.045) + 0.3 * Math.sin(TAU * 330 * t) * Math.exp(-t / 0.03),
    ),
    tick: renderSample(ctx, 0.03, (t, w) =>
      Math.sin(TAU * 4200 * t) * Math.exp(-t / 0.0022) + 0.6 * Math.sin(TAU * 6900 * t) * Math.exp(-t / 0.0014) + 0.25 * w * Math.exp(-t / 0.0008),
    ),
  };
  banks.set(ctx, bank);
  return bank;
}

function route(v: Voice, node: AudioNode, sendAmount: number) {
  node.connect(v.out);
  if (v.send && sendAmount > 0) {
    const send = v.ctx.createGain();
    send.gain.value = sendAmount;
    node.connect(send);
    send.connect(v.send);
  }
}

function osc(v: Voice, type: OscillatorType, freq: number, t: number, end: number, detuneCents = 0): OscillatorNode {
  const o = v.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(clamp(freq, 10, v.ctx.sampleRate / 2 - 100), t);
  if (detuneCents) o.detune.setValueAtTime(detuneCents, t);
  o.start(t);
  o.stop(end);
  return o;
}

function gain(v: Voice, value = 0): GainNode {
  const g = v.ctx.createGain();
  g.gain.value = value;
  return g;
}

function filter(v: Voice, type: BiquadFilterType, freq: number, q = 0.7, dbGain = 0): BiquadFilterNode {
  const f = v.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = clamp(freq, 20, v.ctx.sampleRate / 2 - 100);
  f.Q.value = q;
  if (dbGain) f.gain.value = dbGain;
  return f;
}

function chain(...nodes: AudioNode[]): AudioNode {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i]!.connect(nodes[i + 1]!);
  return nodes[nodes.length - 1]!;
}

/** Plucked or struck: near-instant attack, then an exponential fall. Returns when the voice has died away. */
function pluck(p: AudioParam, t: number, peak: number, attack: number, tau: number): number {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(Math.max(FLOOR, peak), t + attack);
  p.setTargetAtTime(0, t + attack, tau);
  return t + attack + tau * 6;
}

/** Bowed or blown: ramp in, hold for the note, release. Returns when the release has finished. */
function swell(p: AudioParam, t: number, peak: number, attack: number, hold: number, release: number): number {
  const top = Math.max(FLOOR, peak);
  const attackEnd = t + Math.min(attack, Math.max(0.005, hold));
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(top, attackEnd);
  p.setValueAtTime(top, Math.max(attackEnd, t + hold));
  p.setTargetAtTime(0, Math.max(attackEnd, t + hold), release / 3);
  return Math.max(attackEnd, t + hold) + release * 2;
}

function noise(v: Voice, color: NoiseColor, t: number, end: number): AudioBufferSourceNode {
  const src = v.ctx.createBufferSource();
  src.buffer = v.noise[color];
  src.loop = true;
  src.start(t, Math.random() * Math.max(0, src.buffer.duration - 0.5));
  src.stop(end);
  return src;
}

function sample(v: Voice, which: keyof SampleBank, t: number, rate = 1): AudioBufferSourceNode {
  const src = v.ctx.createBufferSource();
  src.buffer = sampleBank(v.ctx)[which];
  src.playbackRate.value = rate;
  src.start(t);
  return src;
}

function vibrato(v: Voice, target: AudioParam, t: number, end: number, rate: number, cents: number, delay: number) {
  const lfo = osc(v, "sine", rate, t, end);
  const depth = gain(v, 0);
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(cents, t + delay);
  lfo.connect(depth);
  depth.connect(target);
}

function tremolo(v: Voice, node: GainNode, t: number, end: number, rate: number, depthAmount: number) {
  const lfo = osc(v, "sine", rate, t, end);
  const depth = gain(v, depthAmount);
  lfo.connect(depth);
  depth.connect(node.gain);
}

/** Timpani and heartbeat sit an octave up from the written note so laptop speakers still carry the hit. */
function speakerSafe(midi: number, lo: number): number {
  let m = midi;
  while (m < lo) m += 12;
  return m;
}

function bass(v: Voice, t: number, n: Note, pizz: boolean) {
  const f = midiToFreq(n.midi);
  const tau = pizz ? 0.16 : clamp(n.dur * 0.45, 0.18, 0.6);
  const env = gain(v);
  const end = pluck(env.gain, t, 0.22 * n.vel, 0.006, tau);
  const body = filter(v, "lowpass", 400 + 1800 * n.vel, 1.1);
  body.frequency.setValueAtTime(400 + 1800 * n.vel, t);
  body.frequency.setTargetAtTime(320, t + 0.01, 0.12);
  const fund = osc(v, "sine", f * 1.015, t, end);
  fund.frequency.exponentialRampToValueAtTime(f, t + 0.04);
  const tri = osc(v, "triangle", f, t, end);
  const presence = osc(v, "sine", f * 2, t, end);
  const presenceGain = gain(v, 0.35);
  fund.connect(body);
  tri.connect(body);
  presence.connect(presenceGain).connect(body);
  chain(body, env);
  route(v, env, 0.08);

  const knock = gain(v);
  pluck(knock.gain, t, (pizz ? 0.28 : 0.18) * n.vel, 0.002, 0.012);
  chain(noise(v, "white", t, t + 0.08), filter(v, "bandpass", 900, 2.2), knock);
  route(v, knock, 0.05);
}

function cymbal(v: Voice, t: number, n: Note, which: "ride" | "hat" | "rim" | "snare", level: number, send: number) {
  const g = gain(v, level * n.vel);
  sample(v, which, t).connect(g);
  route(v, g, send);
}

function brushSweep(v: Voice, t: number, n: Note) {
  const g = gain(v);
  const len = Math.max(0.12, n.dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.07 * n.vel, t + len * 0.35);
  g.gain.setTargetAtTime(0, t + len * 0.4, len * 0.2);
  chain(noise(v, "pink", t, t + len * 1.6), filter(v, "highpass", 1600, 0.6), filter(v, "bandpass", 4200, 0.7), g);
  route(v, g, 0.12);
}

function brushTap(v: Voice, t: number, n: Note) {
  const g = gain(v);
  const end = pluck(g.gain, t, 0.16 * n.vel, 0.003, 0.03);
  chain(noise(v, "white", t, end), filter(v, "bandpass", 3000, 0.9), g);
  route(v, g, 0.15);
}

function timpani(v: Voice, t: number, n: Note, tom: boolean) {
  const f = midiToFreq(speakerSafe(n.midi, tom ? 45 : 40));
  // A roll is a string of damped strokes; only a held note rings the full kettle.
  const tau = tom ? 0.12 : clamp(n.dur * 0.4, 0.06, 0.45);
  const out = gain(v);
  const end = pluck(out.gain, t, (tom ? 0.2 : 0.15) * n.vel, 0.004, tau);
  const partials = tom ? [[1, 1]] : [[1, 1], [1.5, 0.5], [1.98, 0.34], [2.44, 0.18]];
  for (const [ratio, amp] of partials) {
    const o = osc(v, "sine", f * ratio! * (tom ? 1.3 : 1.015), t, end);
    o.frequency.exponentialRampToValueAtTime(f * ratio!, t + (tom ? 0.1 : 0.06));
    const g = gain(v, amp);
    o.connect(g).connect(out);
  }
  const mallet = gain(v);
  pluck(mallet.gain, t, 0.3 * n.vel, 0.002, 0.015);
  chain(noise(v, "white", t, t + 0.1), filter(v, "lowpass", 700, 0.8), mallet, out);
  route(v, out, tom ? 0.15 : 0.3);
}

function heartbeat(v: Voice, t: number, n: Note) {
  const out = gain(v);
  const end = pluck(out.gain, t, 0.55 * n.vel, 0.008, 0.06);
  for (const [f0, f1, amp] of [[58, 42, 1], [116, 84, 0.55]] as const) {
    const o = osc(v, "sine", f0, t, end);
    o.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
    o.connect(gain(v, amp)).connect(out);
  }
  const lp = filter(v, "lowpass", 220, 0.7);
  out.connect(lp);
  route(v, lp, 0.05);
}

function tick(v: Voice, t: number, n: Note) {
  const g = gain(v, 0.2 * n.vel);
  sample(v, "tick", t, Math.pow(2, (n.midi - 100) / 12)).connect(g);
  route(v, g, 0.2);
}

function vibraphone(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = pluck(out.gain, t, 0.13 * n.vel, 0.003, clamp(n.dur * 0.6, 0.5, 1.3));
  osc(v, "sine", f, t, end).connect(out);
  const bar = gain(v);
  pluck(bar.gain, t, 0.35, 0.002, 0.08);
  osc(v, "sine", f * 4, t, Math.min(end, t + 0.6)).connect(bar).connect(out);
  const motor = gain(v, 0.8);
  tremolo(v, motor, t, end, 5.4, 0.22);
  out.connect(motor);
  route(v, motor, 0.35);
}

function rhodes(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = pluck(out.gain, t, 0.12 * n.vel, 0.004, clamp(n.dur * 0.7, 0.6, 1.6));
  const carrier = osc(v, "sine", f, t, end);
  const mod = osc(v, "sine", f, t, end);
  const index = gain(v);
  index.gain.setValueAtTime(f * 2.8 * n.vel, t);
  index.gain.setTargetAtTime(f * 0.35, t, 0.18);
  mod.connect(index).connect(carrier.frequency);
  carrier.connect(out);
  const tine = gain(v);
  pluck(tine.gain, t, 0.12, 0.001, 0.05);
  osc(v, "sine", f * 7.1, t, Math.min(end, t + 0.4)).connect(tine).connect(out);
  route(v, out, 0.28);
}

function pad(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = swell(out.gain, t, 0.07 * n.vel, 0.55, n.dur, 0.9);
  const lp = filter(v, "lowpass", 700 + 900 * n.vel, 0.4);
  for (const cents of [-7, 7]) osc(v, "sawtooth", f, t, end, cents).connect(lp);
  osc(v, "triangle", f / 2, t, end).connect(gain(v, 0.6)).connect(lp);
  lp.connect(out);
  route(v, out, 0.45);
}

function horn(v: Voice, t: number, n: Note, kind: "trumpet" | "flugelhorn" | "brass") {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const level = kind === "brass" ? 0.16 : 0.22;
  const end = swell(out.gain, t, level * n.vel, kind === "flugelhorn" ? 0.06 : 0.035, n.dur * 0.95, 0.16);
  const tone = filter(v, "lowpass", 1200, 0.9);
  tone.frequency.setValueAtTime(900, t);
  tone.frequency.linearRampToValueAtTime(kind === "flugelhorn" ? 1700 : 3400 * n.vel + 600, t + 0.06);
  tone.frequency.setTargetAtTime(kind === "flugelhorn" ? 1300 : 2200, t + 0.08, 0.2);
  const voices = kind === "brass" ? [-6, 6] : [0];
  for (const cents of voices) {
    const o = osc(v, "sawtooth", f, t, end, cents);
    vibrato(v, o.detune, t, end, kind === "flugelhorn" ? 5 : 5.4, kind === "brass" ? 5 : 12, 0.3);
    o.connect(tone);
  }
  if (kind === "flugelhorn") osc(v, "triangle", f, t, end).connect(gain(v, 0.8)).connect(tone);
  let tail: AudioNode = tone;
  if (kind === "trumpet") {
    // A Harmon mute's nasal peak and thin bottom: what makes the line sound like a smoky 1962 club, not a fanfare.
    tail = chain(tone, filter(v, "highpass", 480, 0.7), filter(v, "peaking", 1700, 2.4, 9));
  }
  tail.connect(out);
  route(v, out, 0.4);
}

function brassSwell(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const peak = 0.12 * n.vel;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(peak, t + n.dur * 0.85);
  out.gain.setTargetAtTime(0, t + n.dur * 0.88, 0.12);
  const end = t + n.dur + 0.6;
  const lp = filter(v, "lowpass", 250, 0.8);
  lp.frequency.setValueAtTime(250, t);
  lp.frequency.linearRampToValueAtTime(400 + 1600 * n.vel, t + n.dur * 0.85);
  for (const cents of [-8, 0, 8]) osc(v, "sawtooth", f, t, end, cents).connect(lp);
  lp.connect(out);
  route(v, out, 0.5);
}

function harpsichord(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = pluck(out.gain, t, 0.17 * n.vel, 0.001, clamp(0.5 - (n.midi - 60) * 0.01, 0.18, 0.6));
  const bright = filter(v, "lowpass", 7000, 0.6);
  bright.frequency.setValueAtTime(7000, t);
  bright.frequency.setTargetAtTime(2200, t + 0.005, 0.12);
  osc(v, "sawtooth", f, t, end).connect(bright);
  osc(v, "square", f * 2, t, end).connect(gain(v, 0.18)).connect(bright);
  chain(bright, filter(v, "highpass", 180, 0.7), out);
  const quill = gain(v);
  pluck(quill.gain, t, 0.08 * n.vel, 0.001, 0.004);
  chain(noise(v, "white", t, t + 0.04), filter(v, "highpass", 3000, 0.7), quill, out);
  route(v, out, 0.25);
}

function staccato(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = swell(out.gain, t, 0.07 * n.vel, 0.012, Math.max(0.05, n.dur * 0.6), 0.09);
  const lp = filter(v, "lowpass", 2600, 0.7);
  for (const cents of [-8, 8]) osc(v, "sawtooth", f, t, end, cents).connect(lp);
  chain(lp, filter(v, "highpass", 200, 0.7), out);
  route(v, out, 0.3);
}

function pizzicato(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = pluck(out.gain, t, 0.16 * n.vel, 0.003, 0.09);
  const lp = filter(v, "lowpass", 2000, 0.8);
  lp.frequency.setTargetAtTime(600, t, 0.06);
  osc(v, "triangle", f, t, end).connect(lp);
  osc(v, "sine", f * 2, t, end).connect(gain(v, 0.3)).connect(lp);
  lp.connect(out);
  route(v, out, 0.35);
}

function cello(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = swell(out.gain, t, 0.2 * n.vel, 0.14, n.dur, 0.3);
  const strings = gain(v, 1);
  for (const cents of [0, 5]) {
    const o = osc(v, "sawtooth", f, t, end, cents);
    vibrato(v, o.detune, t, end, 5.3, 12, 0.35);
    o.connect(strings);
  }
  chain(strings, filter(v, "peaking", 280, 1.2, 5), filter(v, "peaking", 1500, 1.5, 3), filter(v, "lowpass", 2200, 0.8), out);
  const bow = gain(v);
  swell(bow.gain, t, 0.015 * n.vel, 0.1, n.dur, 0.2);
  chain(noise(v, "pink", t, end), filter(v, "bandpass", 2500, 1.2), bow, out);
  route(v, out, 0.4);
}

function cimbalom(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = pluck(out.gain, t, 0.09 * n.vel, 0.001, 0.32);
  for (const cents of [-6, 0, 7]) osc(v, "triangle", f, t, end, cents).connect(out);
  const shimmer = gain(v);
  pluck(shimmer.gain, t, 0.5, 0.001, 0.07);
  osc(v, "sine", f * 3.01, t, Math.min(end, t + 0.5)).connect(shimmer).connect(out);
  const mallet = gain(v);
  pluck(mallet.gain, t, 0.12 * n.vel, 0.001, 0.005);
  chain(noise(v, "white", t, t + 0.04), filter(v, "bandpass", 2000, 1.4), mallet, out);
  const hp = filter(v, "highpass", 150, 0.7);
  out.connect(hp);
  route(v, hp, 0.45);
}

function glass(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = swell(out.gain, t, 0.05 * n.vel, Math.min(1.5, n.dur * 0.4), n.dur, 1.6);
  osc(v, "sine", f, t, end).connect(out);
  osc(v, "sine", f * 1.004, t, end).connect(out);
  osc(v, "sine", f * 2.003, t, end).connect(gain(v, 0.25)).connect(out);
  const pan = v.ctx.createStereoPanner();
  pan.pan.value = Math.random() * 0.8 - 0.4;
  chain(out, filter(v, "highpass", 400, 0.7), pan);
  route(v, pan, 0.7);
}

function ponticello(v: Voice, t: number, n: Note) {
  const f = midiToFreq(n.midi);
  const out = gain(v);
  const end = swell(out.gain, t, 0.08 * n.vel, 0.4, n.dur, 0.5);
  const trem = gain(v, 0.6);
  tremolo(v, trem, t, end, 10 + Math.random() * 3, 0.4);
  for (const cents of [0, 10]) osc(v, "sawtooth", f, t, end, cents).connect(trem);
  chain(trem, filter(v, "highpass", 1200, 0.7), filter(v, "peaking", 3200, 1.6, 8), out);
  route(v, out, 0.5);
}

function room(v: Voice, t: number, n: Note) {
  const out = gain(v);
  const end = swell(out.gain, t, 0.22 * n.vel, 1.2, n.dur, 1.4);
  const breath = gain(v, 0.6);
  tremolo(v, breath, t, end, 0.11, 0.35);
  chain(noise(v, "brown", t, end), filter(v, "lowpass", 380, 0.6), breath, out);
  const hiss = gain(v, 0.04);
  chain(noise(v, "pink", t, end), filter(v, "highpass", 5000, 0.6), hiss, out);
  route(v, out, 0.2);
}

const PLAYERS: Record<InstrumentId, (v: Voice, t: number, n: Note) => void> = {
  bass: (v, t, n) => bass(v, t, n, false),
  "bass-pizz": (v, t, n) => bass(v, t, n, true),
  "brush-sweep": brushSweep,
  "brush-tap": brushTap,
  ride: (v, t, n) => cymbal(v, t, n, "ride", 0.09, 0.2),
  hat: (v, t, n) => cymbal(v, t, n, "hat", 0.1, 0.1),
  rim: (v, t, n) => cymbal(v, t, n, "rim", 0.2, 0.3),
  snare: (v, t, n) => cymbal(v, t, n, "snare", 0.15, 0.35),
  timpani: (v, t, n) => timpani(v, t, n, false),
  tom: (v, t, n) => timpani(v, t, n, true),
  tick,
  heartbeat,
  vibraphone,
  rhodes,
  pad,
  trumpet: (v, t, n) => horn(v, t, n, "trumpet"),
  flugelhorn: (v, t, n) => horn(v, t, n, "flugelhorn"),
  brass: (v, t, n) => horn(v, t, n, "brass"),
  "brass-swell": brassSwell,
  harpsichord,
  staccato,
  pizzicato,
  cello,
  cimbalom,
  glass,
  ponticello,
  room,
};

export const INSTRUMENT_IDS = Object.keys(PLAYERS) as InstrumentId[];

export function playInstrument(id: InstrumentId, v: Voice, t: number, n: Note) {
  const note: Note = { midi: n.midi, dur: Math.max(0.02, n.dur), vel: clamp(n.vel, 0, 1) };
  if (note.vel <= 0) return;
  PLAYERS[id](v, Math.max(t, v.ctx.currentTime), note);
}
