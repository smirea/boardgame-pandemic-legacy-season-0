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

const curves = new WeakMap<BaseAudioContext, Map<number, Float32Array<ArrayBuffer>>>();

/** Cached tanh curve: warm tube-style saturation without per-note allocation. */
export function saturator(ctx: BaseAudioContext, drive: number): WaveShaperNode {
  let byDrive = curves.get(ctx);
  if (!byDrive) curves.set(ctx, (byDrive = new Map()));
  let curve = byDrive.get(drive);
  if (!curve) {
    curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
    }
    byDrive.set(drive, curve);
  }
  const ws = ctx.createWaveShaper();
  ws.curve = curve;
  ws.oversample = "2x";
  return ws;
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

/** Plucked upright: gut-string pull into pitch, a woody body bump, and a finger-on-string transient. */
export function uprightBass(out: Out, noise: AudioBuffer, t: number, midi: number, dur: number, vel: number): void {
  const { ctx } = out;
  const f0 = midiToHz(midi);
  const fund = osc(ctx, "triangle", f0);
  const body = osc(ctx, "sine", f0);
  const octave = osc(ctx, "sine", f0 * 2);
  for (const o of [fund, body, octave]) {
    const target = o === octave ? f0 * 2 : f0;
    o.frequency.setValueAtTime(target * 1.013, t);
    o.frequency.exponentialRampToValueAtTime(target, t + 0.045);
  }
  const lp = filter(ctx, "lowpass", 600, 1.1);
  lp.frequency.setValueAtTime(700 + vel * 1100, t);
  lp.frequency.setTargetAtTime(260 + vel * 120, t + 0.01, 0.11);
  const wood = filter(ctx, "peaking", 165, 1.4, 4.5);
  const mix = gainNode(ctx, 1);
  fund.connect(gainNode(ctx, 0.55)).connect(mix);
  body.connect(gainNode(ctx, 0.7)).connect(mix);
  octave.connect(gainNode(ctx, 0.16 + vel * 0.08)).connect(mix);
  mix.connect(lp).connect(wood);
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const end = envelope(amp.gain, t, {
    peak: 0.34 * vel,
    attack: 0.006,
    decay: Math.max(0.12, dur * 0.5),
    sustain: 0.32,
    hold: dur,
    release: 0.045,
  });
  wood.connect(amp);
  route(out, amp, -0.06, 0.08);
  for (const o of [fund, body, octave]) {
    o.start(t);
    o.stop(end);
  }
  noiseBurst(out, noise, t, { dur: 0.028, gain: 0.05 * vel, type: "bandpass", freq: 1400, q: 1.3, pan: -0.06 });
}

/** Vibraphone bar (1 : 4 : 10 partials) through the shared motor-fan bus so every bar trembles in step. */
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

/** Suitcase electric piano: a soft FM tine whose bark grows with velocity. */
export function rhodes(out: Out, t: number, midi: number, dur: number, vel: number, pan: number): void {
  const { ctx } = out;
  const f0 = midiToHz(midi);
  const carrier = osc(ctx, "sine", f0);
  const mod = osc(ctx, "sine", f0);
  const modDepth = ctx.createGain();
  modDepth.gain.setValueAtTime(f0 * (0.6 + vel * 1.8), t);
  modDepth.gain.setTargetAtTime(f0 * 0.18, t + 0.002, 0.35);
  mod.connect(modDepth).connect(carrier.frequency);
  const tine = osc(ctx, "sine", f0 * 7.02);
  const tineAmp = ctx.createGain();
  tineAmp.gain.value = 0;
  envelope(tineAmp.gain, t, { peak: 0.05 * vel, attack: 0.001, decay: 0.03, sustain: 0.001, hold: 0.08, release: 0.02 });
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const end = envelope(amp.gain, t, { peak: 0.11 * (0.5 + vel * 0.5), attack: 0.004, decay: 1.1, sustain: 0.18, hold: dur, release: 0.09 });
  const warm = filter(ctx, "lowpass", 2600, 0.5);
  carrier.connect(warm).connect(amp);
  tine.connect(tineAmp).connect(amp);
  route(out, amp, pan, 0.3);
  for (const o of [carrier, mod, tine]) {
    o.start(t);
    o.stop(end);
  }
}

/** Hollow-body baritone spy guitar: palm-muted chug or open twang with a slow-blooming vibrato. */
export function spyGuitar(out: Out, t: number, midi: number, dur: number, vel: number, muted: boolean, pan = 0.24): void {
  const { ctx } = out;
  const f0 = midiToHz(midi);
  const a = osc(ctx, "sawtooth", f0);
  const b = osc(ctx, "square", f0 * 1.002);
  const lp = filter(ctx, "lowpass", 1000, muted ? 1.6 : 2.4);
  lp.frequency.setValueAtTime(muted ? 1500 + vel * 600 : 3200 + vel * 1400, t);
  lp.frequency.setTargetAtTime(muted ? 420 : 1300, t + 0.004, muted ? 0.05 : 0.3);
  const body = filter(ctx, "peaking", 820, 1, 3);
  const drive = saturator(ctx, 1.8);
  const mix = gainNode(ctx, 0.5);
  a.connect(mix);
  b.connect(gainNode(ctx, 0.5)).connect(mix);
  mix.connect(lp).connect(body).connect(drive);
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const hold = muted ? Math.min(dur, 0.16) : dur;
  const end = envelope(amp.gain, t, {
    peak: (muted ? 0.07 : 0.06) * vel,
    attack: 0.003,
    decay: muted ? 0.07 : dur * 0.7,
    sustain: muted ? 0.08 : 0.4,
    hold,
    release: muted ? 0.03 : 0.12,
  });
  drive.connect(amp);
  if (!muted && dur > 0.35) {
    const lfo = osc(ctx, "sine", 5.4);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(14, t + Math.min(0.5, dur * 0.6));
    lfo.connect(depth);
    depth.connect(a.detune);
    depth.connect(b.detune);
    lfo.start(t);
    lfo.stop(end);
  }
  route(out, amp, pan, muted ? 0.25 : 0.62);
  for (const o of [a, b]) {
    o.start(t);
    o.stop(end);
  }
}

/** Harmon-muted trumpet: buzzy pair of saws squeezed through the mute's nasal band, vibrato late in the note. */
export function mutedTrumpet(out: Out, t: number, midi: number, dur: number, vel: number, pan = 0.12): void {
  const { ctx } = out;
  const f0 = midiToHz(midi);
  const a = osc(ctx, "sawtooth", f0);
  const b = osc(ctx, "sawtooth", f0);
  b.detune.value = 6;
  const open = filter(ctx, "lowpass", 900, 0.9);
  open.frequency.setValueAtTime(700, t);
  open.frequency.linearRampToValueAtTime(2200 + vel * 1600, t + 0.07);
  open.frequency.setTargetAtTime(1600 + vel * 600, t + 0.08, 0.2);
  const mute = filter(ctx, "peaking", 1500, 2.4, 9);
  const thin = filter(ctx, "highpass", 380, 0.6);
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const end = envelope(amp.gain, t, { peak: 0.05 * vel, attack: 0.045, decay: 0.25, sustain: 0.75, hold: dur, release: 0.08 });
  a.connect(open);
  b.connect(open);
  open.connect(mute).connect(thin).connect(amp);
  if (dur > 0.4) {
    const lfo = osc(ctx, "sine", 5.1);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.setValueAtTime(0, t + dur * 0.45);
    depth.gain.linearRampToValueAtTime(11, t + dur);
    lfo.connect(depth);
    depth.connect(a.detune);
    depth.connect(b.detune);
    lfo.start(t);
    lfo.stop(end);
  }
  route(out, amp, pan, 0.5);
  for (const o of [a, b]) {
    o.start(t);
    o.stop(end);
  }
}

/** Low clarinet: odd-harmonic square under a soft breath. */
export function reed(out: Out, noise: AudioBuffer, t: number, midi: number, dur: number, vel: number, pan = -0.18): void {
  const { ctx } = out;
  const f0 = midiToHz(midi);
  const tone = osc(ctx, "square", f0);
  const sub = osc(ctx, "triangle", f0);
  const lp = filter(ctx, "lowpass", 1100 + vel * 600, 0.6);
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const end = envelope(amp.gain, t, { peak: 0.045 * vel, attack: 0.07, decay: 0.3, sustain: 0.85, hold: dur, release: 0.12 });
  tone.connect(lp);
  sub.connect(gainNode(ctx, 0.8)).connect(lp);
  lp.connect(amp);
  const lfo = osc(ctx, "sine", 4.6);
  const depth = gainNode(ctx, 5);
  lfo.connect(depth).connect(tone.detune);
  route(out, amp, pan, 0.48);
  for (const o of [tone, sub, lfo]) {
    o.start(t);
    o.stop(end);
  }
  noiseBurst(out, noise, t, { dur: Math.min(0.25, dur), gain: 0.012 * vel, attack: 0.05, type: "bandpass", freq: 2100, q: 0.8, pan, wet: 0.3 });
}

export type PadColor = "reeds" | "cello" | "brass";

/** A sustained chord: low reeds, a bowed cello section, or a muted brass swell that opens and closes. */
export function padChord(out: Out, t: number, notes: readonly number[], dur: number, vel: number, color: PadColor): void {
  const { ctx } = out;
  const swell = color === "brass";
  const lp = filter(ctx, "lowpass", 600, swell ? 1.4 : 0.6);
  if (swell) {
    lp.frequency.setValueAtTime(280, t);
    lp.frequency.linearRampToValueAtTime(900 + vel * 1300, t + dur * 0.55);
    lp.frequency.linearRampToValueAtTime(320, t + dur);
  } else {
    lp.frequency.value = color === "cello" ? 1100 : 780;
  }
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const per = (swell ? 0.03 : 0.024) * vel / Math.sqrt(Math.max(1, notes.length));
  const end = envelope(amp.gain, t, {
    peak: per,
    attack: swell ? dur * 0.5 : Math.min(1.2, dur * 0.3),
    decay: 0.8,
    sustain: swell ? 0.55 : 0.85,
    hold: dur,
    release: swell ? 0.35 : 0.6,
  });
  lp.connect(amp);
  const vib = osc(ctx, "sine", color === "cello" ? 5.2 : 4.4);
  const vibDepth = gainNode(ctx, color === "cello" ? 7 : 3);
  vib.connect(vibDepth);
  const oscs: OscillatorNode[] = [vib];
  notes.forEach((midi, i) => {
    const type: OscillatorType = color === "reeds" ? (i % 2 ? "triangle" : "square") : "sawtooth";
    for (const detune of swell ? [-7, 7] : [-4, 5]) {
      const o = osc(ctx, type, midiToHz(midi));
      o.detune.value = detune;
      vibDepth.connect(o.detune);
      o.connect(lp);
      oscs.push(o);
    }
  });
  route(out, amp, 0, 0.7);
  for (const o of oscs) {
    o.start(t);
    o.stop(end);
  }
}

/** Soft mallet timpani for stingers and phrase landings. */
export function timpani(out: Out, noise: AudioBuffer, t: number, midi: number, vel: number): void {
  toneBurst(out, t, { hz: midiToHz(midi) * 1.06, hzEnd: midiToHz(midi), dur: 1.4, gain: 0.32 * vel, wet: 0.35 });
  toneBurst(out, t, { hz: midiToHz(midi) * 1.5, dur: 0.5, gain: 0.08 * vel, wet: 0.35 });
  noiseBurst(out, noise, t, { dur: 0.09, gain: 0.08 * vel, type: "lowpass", freq: 900, wet: 0.3 });
}
