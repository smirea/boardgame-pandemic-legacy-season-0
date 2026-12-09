import { TRAILER_DURATION_MS } from "./storyboard.ts";

export const AUDIO_SAMPLE_RATE = 48_000;

/**
 * Deterministic 48 kHz stereo procedural 1962 Cold War espionage score + frame-locked analog foley.
 * Zero external audio assets: runs identically in Web Audio API (live browser playback) and Bun CLI (WAV export).
 *
 * Key: D Minor / D Phrygian · 116 BPM (quarter note ≈ 517.24 ms).
 */
export type RenderedScore = {
  sampleRate: number;
  length: number;
  left: Float32Array;
  right: Float32Array;
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Deterministic PRNG (Mulberry32) so every noise burst, brush snare, and explosion crackle is 100% reproducible. */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Mixer {
  readonly sr: number;
  readonly length: number;
  readonly dryL: Float32Array;
  readonly dryR: Float32Array;
  readonly revL: Float32Array;
  readonly revR: Float32Array;

  constructor(durationSec: number, sr: number) {
    this.sr = sr;
    this.length = Math.ceil(durationSec * sr);
    this.dryL = new Float32Array(this.length);
    this.dryR = new Float32Array(this.length);
    this.revL = new Float32Array(this.length);
    this.revR = new Float32Array(this.length);
  }

  /** Adds a mono sample at `idx` with equal-power stereo panning (-1..+1) and optional reverb send. */
  add(idx: number, sample: number, pan = 0, revSend = 0.22) {
    if (idx < 0 || idx >= this.length) return;
    const p = (pan + 1) * 0.25 * Math.PI;
    const gl = Math.cos(p);
    const gr = Math.sin(p);
    this.dryL[idx] = this.dryL[idx]! + sample * gl;
    this.dryR[idx] = this.dryR[idx]! + sample * gr;
    if (revSend > 0) {
      this.revL[idx] = this.revL[idx]! + sample * gl * revSend;
      this.revR[idx] = this.revR[idx]! + sample * gr * revSend;
    }
  }

  /** Warm acoustic upright bass pluck with woody body harmonics and slight pitch pull. */
  uprightBass(startSec: number, midi: number, durSec: number, gain: number, pan = -0.1) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const f0 = midiToHz(midi);
    let phase = 0;
    const rng = makeRng(start ^ (midi * 997));
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const env = (1 - Math.exp(-t / 0.008)) * Math.exp(-t / (durSec * 0.62));
      const pull = 1 + 0.014 * Math.exp(-t / 0.022);
      phase += (2 * Math.PI * f0 * pull) / this.sr;
      const bright = Math.exp(-t * 5.2);
      const body =
        Math.sin(phase) * 0.78 +
        Math.sin(phase * 2) * (0.28 + 0.22 * bright) +
        Math.sin(phase * 3) * (0.11 * bright) +
        Math.sin(phase * 4) * (0.05 * bright);
      const fret = t < 0.012 ? (rng() * 2 - 1) * Math.exp(-t / 0.004) * 0.22 : 0;
      this.add(start + i, (body + fret) * env * gain, pan, 0.14);
    }
  }

  /** Classic 1962 baritone spy electric guitar twang with subtle vibrato and spring splash. */
  spyGuitar(startSec: number, midi: number, durSec: number, gain: number, pan = 0.28) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const f0 = midiToHz(midi);
    let phase = 0;
    const rng = makeRng(start + midi * 313);
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const env = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / (durSec * 0.55));
      const vib = 1 + 0.0038 * Math.sin(2 * Math.PI * 5.4 * t) * Math.min(1, t * 4);
      phase += (2 * Math.PI * f0 * vib) / this.sr;
      const hDecay = Math.exp(-t * 6.5);
      // Hollow-body spy guitar harmonic signature (strong 1st, 2nd, 3rd, 5th + pick transient).
      const sig =
        Math.sin(phase) * 0.52 +
        Math.sin(phase * 2) * (0.34 + 0.14 * hDecay) +
        Math.sin(phase * 3) * (0.24 * hDecay) +
        Math.sin(phase * 4) * (0.12 * hDecay) +
        Math.sin(phase * 5) * (0.09 * hDecay);
      const pick = t < 0.009 ? (rng() * 2 - 1) * Math.exp(-t / 0.0025) * 0.26 : 0;
      const driven = Math.tanh((sig + pick) * 1.45);
      this.add(start + i, driven * env * gain, pan, 0.42);
    }
  }

  /** Shimmering 1962 vibraphone bar with classic 5.5 Hz motor-fan tremolo. */
  vibraphone(startSec: number, midi: number, durSec: number, gain: number, pan = -0.3) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const f0 = midiToHz(midi);
    const w0 = (2 * Math.PI * f0) / this.sr;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const env = (1 - Math.exp(-t / 0.006)) * Math.exp(-t / (durSec * 0.58));
      const trem = 0.78 + 0.22 * Math.sin(2 * Math.PI * 5.6 * t);
      const mallet = Math.sin(w0 * 4 * i) * Math.exp(-t / 0.045) * 0.25;
      const bar = Math.sin(w0 * i) * 0.82 + Math.sin(w0 * 3.98 * i) * Math.exp(-t / 0.18) * 0.16;
      this.add(start + i, (bar * trem + mallet) * env * gain, pan, 0.48);
    }
  }

  /** Cinematic Cold War brass section (detuned sawtooth + resonant filter opening + warm saturation). */
  brass(startSec: number, midis: readonly number[], durSec: number, attackSec: number, gain: number, pan = 0) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const detunes = [-0.0055, -0.0018, 0.002, 0.0058];
    const phases = midis.flatMap((m) => detunes.map((d) => ({ f: midiToHz(m) * (1 + d), p: 0 })));
    let lp = 0;
    const norm = 1 / Math.sqrt(phases.length);
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const atk = Math.min(1, t / Math.max(0.015, attackSec));
      const rel = t > durSec - 0.22 ? Math.max(0, (durSec - t) / 0.22) : 1;
      const env = Math.pow(atk, 0.75) * rel;
      let sum = 0;
      for (const osc of phases) {
        osc.p = (osc.p + osc.f / this.sr) % 1;
        sum += osc.p * 2 - 1;
      }
      const cutoff = 260 + env * 2200 + Math.exp(-t * 4) * 900;
      const alpha = Math.min(0.85, (2 * Math.PI * cutoff) / this.sr);
      lp += alpha * (sum * norm - lp);
      const warm = Math.tanh(lp * 1.9);
      this.add(start + i, warm * env * gain, pan, 0.36);
    }
  }

  /** Colossal Hollywood / Bond trailer sub-bass + low trombone BRAAM. */
  braam(startSec: number, midi: number, durSec: number, gain: number) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const base = midiToHz(midi);
    const ratios = [0.5, 1.0, 1.004, 0.996, 1.5, 2.0, 2.006];
    const p = ratios.map(() => 0);
    let lp = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const env = (1 - Math.exp(-t / 0.025)) * Math.exp(-t / (durSec * 0.56));
      const drop = 1 + 0.06 * Math.exp(-t / 0.09);
      let s = 0;
      for (let k = 0; k < ratios.length; k++) {
        p[k] = (p[k]! + (base * ratios[k]! * drop) / this.sr) % 1;
        const saw = p[k]! * 2 - 1;
        const sin = Math.sin(2 * Math.PI * p[k]!);
        s += k === 0 ? sin * 1.2 : saw * 0.42;
      }
      const cutoff = 180 + Math.exp(-t * 1.6) * 1650;
      const alpha = Math.min(0.8, (2 * Math.PI * cutoff) / this.sr);
      lp += alpha * (s * 0.32 - lp);
      const saturated = Math.tanh(lp * 2.4);
      this.add(start + i, saturated * env * gain, 0, 0.44);
    }
  }

  /** Suspenseful bowed tremolo strings / rising harmonic tension cluster. */
  tremoloStrings(startSec: number, midis: readonly number[], durSec: number, gain: number, riseSemitones = 0) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const voices = midis.flatMap((m, idx) => [
      { m, d: -0.004, p: 0, pan: idx % 2 === 0 ? -0.45 : 0.45 },
      { m, d: 0.004, p: 0, pan: idx % 2 === 0 ? 0.45 : -0.45 },
    ]);
    let lp = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const u = t / durSec;
      const env = Math.sin(Math.min(1, u / 0.18) * (Math.PI / 2)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      const bow = 0.72 + 0.28 * Math.sin(2 * Math.PI * (8.5 + u * 6) * t);
      const pitchMul = Math.pow(2, (riseSemitones * u * u) / 12);
      let sL = 0;
      let sR = 0;
      for (const v of voices) {
        const f = midiToHz(v.m) * (1 + v.d) * pitchMul;
        v.p = (v.p + f / this.sr) % 1;
        const tri = Math.abs(v.p * 4 - 2) - 1;
        const saw = v.p * 2 - 1;
        const sample = (tri * 0.55 + saw * 0.45) * 0.22;
        if (v.pan < 0) sL += sample;
        else sR += sample;
      }
      const alpha = Math.min(0.85, (2 * Math.PI * (1200 + u * 2600)) / this.sr);
      lp += alpha * ((sL + sR) * 0.5 - lp);
      const idx = start + i;
      if (idx >= 0 && idx < this.length) {
        const g = env * bow * gain;
        this.dryL[idx] = this.dryL[idx]! + (sL * 0.65 + lp * 0.35) * g;
        this.dryR[idx] = this.dryR[idx]! + (sR * 0.65 + lp * 0.35) * g;
        this.revL[idx] = this.revL[idx]! + sL * g * 0.48;
        this.revR[idx] = this.revR[idx]! + sR * g * 0.48;
      }
    }
  }

  /** Eerie biohazard tritone glassy drone for MEDUSA & COdA moments. */
  medusaDrone(startSec: number, durSec: number, gain: number) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const freqs = [midiToHz(74), midiToHz(80), midiToHz(86) * 1.003, midiToHz(62)];
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const u = t / durSec;
      const env = Math.min(1, u / 0.15) * Math.min(1, (1 - u) / 0.2);
      const shimmer = 0.68 + 0.32 * Math.sin(2 * Math.PI * 3.1 * t);
      let s = 0;
      for (let k = 0; k < freqs.length; k++) {
        s += Math.sin(2 * Math.PI * freqs[k]! * t + k * 0.8) * (k === 3 ? 0.35 : 0.22);
      }
      this.add(start + i, s * shimmer * env * gain, Math.sin(t * 1.4) * 0.35, 0.58);
    }
  }

  /** Swinging 1962 jazz brushed snare / sharp rim click. */
  brushSnare(startSec: number, gain: number, accent = false) {
    const start = Math.floor(startSec * this.sr);
    const dur = accent ? 0.17 : 0.095;
    const count = Math.floor(dur * this.sr);
    const rng = makeRng(start ^ 0x51a7);
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const n = rng() * 2 - 1;
      hp = 0.84 * (hp + n - prev);
      prev = n;
      const env = Math.exp(-t / (accent ? 0.055 : 0.028));
      const snap = accent ? Math.sin(2 * Math.PI * 215 * t) * Math.exp(-t / 0.025) * 0.6 : 0;
      this.add(start + i, (hp * 0.72 + snap) * env * gain, -0.18, accent ? 0.28 : 0.16);
    }
  }

  /** Crisp 1962 jazz ride cymbal shimmer. */
  ride(startSec: number, gain: number, dur = 0.24) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(dur * this.sr);
    const rng = makeRng(start ^ 0x9931);
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const n = rng() * 2 - 1;
      hp = 0.92 * (hp + n - prev);
      prev = n;
      const bell = (Math.sin(2 * Math.PI * 3420 * t) + Math.sin(2 * Math.PI * 5180 * t)) * 0.12;
      const env = Math.exp(-t / (dur * 0.36));
      this.add(start + i, (hp * 0.65 + bell) * env * gain, 0.32, 0.2);
    }
  }

  /** Deep booming cinema war-drum / timpani hit. */
  boomHit(startSec: number, gain: number, pitchHz = 92) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(0.65 * this.sr);
    const rng = makeRng(start ^ 0x22f1);
    let phase = 0;
    let lp = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const f = pitchHz * (0.45 + 0.95 * Math.exp(-t / 0.055));
      phase += (2 * Math.PI * f) / this.sr;
      const body = Math.sin(phase) * Math.exp(-t / 0.22);
      const n = rng() * 2 - 1;
      lp += 0.16 * (n - lp);
      const slap = lp * Math.exp(-t / 0.045) * 1.1;
      this.add(start + i, Math.tanh((body + slap) * 1.4) * gain, 0, 0.34);
    }
  }

  /** Mechanical Swiss clock tick / Geiger telemetry pulse. */
  clockTick(startSec: number, gain: number, high = true) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(0.032 * this.sr);
    const f = high ? 2480 : 1840;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const s = (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.72 * t)) * Math.exp(-t / 0.0045);
      this.add(start + i, s * gain, high ? 0.15 : -0.15, 0.18);
    }
  }

  /** Crisp 1962 mechanical typewriter clack. */
  typewriter(startSec: number, gain: number, bell = false) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor((bell ? 0.35 : 0.04) * this.sr);
    const rng = makeRng(start ^ 0x77c1);
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const n = rng() * 2 - 1;
      hp = 0.72 * (hp + n - prev);
      prev = n;
      const key = (hp * 0.85 + Math.sin(2 * Math.PI * 1350 * t) * 0.35) * Math.exp(-t / 0.006);
      const ding = bell ? Math.sin(2 * Math.PI * 2680 * t) * Math.exp(-t / 0.12) * 0.4 : 0;
      this.add(start + i, (key + ding) * gain, -0.05, 0.15);
    }
  }

  /** Crisp paper dossier / blueprint snap or passport leather slap. */
  paperSnap(startSec: number, gain: number, heavy = false) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor((heavy ? 0.18 : 0.12) * this.sr);
    const rng = makeRng(start ^ 0x331b);
    let bp = 0;
    let prev = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const n = rng() * 2 - 1;
      const hp = n - prev * 0.85;
      prev = n;
      bp += (heavy ? 0.22 : 0.38) * (hp - bp);
      const env = Math.exp(-t / (heavy ? 0.045 : 0.025));
      const thump = heavy ? Math.sin(2 * Math.PI * 110 * t) * Math.exp(-t / 0.028) * 0.75 : 0;
      this.add(start + i, (bp * 1.4 + thump) * env * gain, 0.06, 0.18);
    }
  }

  /** Heavy rubber ink stamp impact (ALIAS BURNED / DOOR 41). */
  stampThump(startSec: number, gain: number) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(0.24 * this.sr);
    const rng = makeRng(start ^ 0x44a9);
    let lp = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const body = Math.sin(2 * Math.PI * (125 * Math.exp(-t * 14) + 48) * t) * Math.exp(-t / 0.055);
      const n = rng() * 2 - 1;
      lp += 0.3 * (n - lp);
      const slap = lp * Math.exp(-t / 0.014) * 1.25;
      this.add(start + i, Math.tanh((body + slap) * 1.6) * gain, 0, 0.25);
    }
  }

  /** Metallic silver foil scratch-off scrape. */
  foilScratch(startSec: number, durSec: number, gain: number) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const rng = makeRng(start ^ 0x812d);
    let hp = 0;
    let prev = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const n = rng() * 2 - 1;
      hp = 0.88 * (hp + n - prev);
      prev = n;
      const stroke = 0.55 + 0.45 * Math.sin(2 * Math.PI * 11 * t);
      const env = Math.sin((t / durSec) * Math.PI);
      this.add(start + i, hp * stroke * env * gain, 0.18, 0.12);
    }
  }

  /** Stereo Doppler vehicle flyby (twin-prop airliner / spy roadster). */
  vehicleWhoosh(startSec: number, durSec: number, gain: number, panFrom = -0.7, panTo = 0.7) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const rng = makeRng(start ^ 0x1962);
    let lp = 0;
    let propPhase = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const u = t / durSec;
      const env = Math.sin(u * Math.PI);
      const doppler = 1.25 - u * 0.48;
      propPhase += (2 * Math.PI * 78 * doppler) / this.sr;
      const n = rng() * 2 - 1;
      const alpha = Math.min(0.6, (2 * Math.PI * (340 + env * 1200)) / this.sr);
      lp += alpha * (n - lp);
      const prop = (0.65 + 0.35 * Math.sin(propPhase)) * lp + Math.sin(propPhase * 2) * 0.14;
      const pan = panFrom + (panTo - panFrom) * u;
      this.add(start + i, prop * env * gain, pan, 0.25);
    }
  }

  /** Crisp Recon Satellite / PEARL radar sonar ping. */
  radarPing(startSec: number, gain: number, freq = 1480, pan = 0.2) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(0.55 * this.sr);
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const env = (1 - Math.exp(-t / 0.003)) * Math.exp(-t / 0.16);
      const s = Math.sin(2 * Math.PI * freq * t) + 0.18 * Math.sin(2 * Math.PI * freq * 2.01 * t);
      this.add(start + i, s * env * gain, pan, 0.55);
    }
  }

  /** Tense low double heartbeat (Sabik COdA unmasking silence beat). */
  heartbeat(startSec: number, gain: number) {
    for (const [offset, amp, pitch] of [
      [0, 1.0, 56],
      [0.19, 0.72, 48],
    ] as const) {
      const start = Math.floor((startSec + offset) * this.sr);
      const count = Math.floor(0.22 * this.sr);
      let phase = 0;
      for (let i = 0; i < count; i++) {
        const t = i / this.sr;
        phase += (2 * Math.PI * (pitch + 28 * Math.exp(-t / 0.03))) / this.sr;
        const env = (1 - Math.exp(-t / 0.008)) * Math.exp(-t / 0.055);
        this.add(start + i, Math.sin(phase) * env * gain * amp, 0, 0.16);
      }
    }
  }

  /** Sweeping cinematic trailer riser into a major cut or explosion. */
  riser(startSec: number, durSec: number, gain: number) {
    const start = Math.floor(startSec * this.sr);
    const count = Math.floor(durSec * this.sr);
    const rng = makeRng(start ^ 0xbeef);
    let lp = 0;
    let phase = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const u = t / durSec;
      const curve = u * u * u;
      const n = rng() * 2 - 1;
      const cutoff = 180 + curve * 5200;
      const alpha = Math.min(0.85, (2 * Math.PI * cutoff) / this.sr);
      lp += alpha * (n - lp);
      phase += (2 * Math.PI * (146.8 + curve * 620)) / this.sr;
      const tone = Math.sin(phase) * 0.45 * curve;
      const tail = u > 0.96 ? (1 - u) / 0.04 : 1;
      this.add(start + i, (lp * 1.2 + tone) * (0.1 + 0.9 * curve) * tail * gain, Math.sin(u * 12) * 0.25, 0.45);
    }
  }

  /**
   * Cinema-grade multi-stage pyrotechnic explosion:
   * transient crack + pitch-dropping sub-bass concussive shockwave + roaring low-passed fireball + debris scatter.
   */
  explosion(startSec: number, gain: number, kind: "incident" | "medusa" | "briefcase" = "incident", pan = 0) {
    const start = Math.floor(startSec * this.sr);
    const dur = kind === "briefcase" ? 1.15 : 1.55;
    const count = Math.floor(dur * this.sr);
    const rng = makeRng(start ^ (kind.length * 4099));
    let subPhase = 0;
    let lpRoar = 0;
    let hpDebris = 0;
    let prevN = 0;
    for (let i = 0; i < count; i++) {
      const t = i / this.sr;
      const n = rng() * 2 - 1;
      // 1. Blinding initial transient crack
      const crack = n * Math.exp(-t / 0.016) * 1.45;
      // 2. Concussive sub-bass pitch drop (110Hz -> 27Hz)
      const subF = 27 + 88 * Math.exp(-t / 0.075);
      subPhase += (2 * Math.PI * subF) / this.sr;
      const sub = Math.sin(subPhase) * Math.exp(-t / 0.42) * 1.15;
      // 3. Sweeping low-pass fireball roar
      const roarCut = 120 + 2400 * Math.exp(-t / 0.24);
      const alpha = Math.min(0.85, (2 * Math.PI * roarCut) / this.sr);
      lpRoar += alpha * (n - lpRoar);
      const roar = lpRoar * Math.exp(-t / 0.58) * 1.6;
      // 4. Stereo crackle debris / bio-hiss
      hpDebris = 0.86 * (hpDebris + n - prevN);
      prevN = n;
      const crackleMask = rng() > 0.94 ? 1.8 : 0.35;
      const debris = hpDebris * crackleMask * Math.exp(-t / 0.45) * (kind === "medusa" ? 0.55 : 0.42);
      // Optional eerie bio-ring harmonic on MEDUSA outbreak blasts
      const bioRing =
        kind === "medusa" ? Math.sin(2 * Math.PI * (622 - t * 90) * t) * Math.exp(-t / 0.35) * 0.24 : 0;

      const sum = Math.tanh((crack + sub + roar + debris + bioRing) * 1.35);
      this.add(start + i, sum * gain, pan, 0.42);
    }
  }

  /** Renders final mastered stereo buffers with 6-tap algorithmic hall reverb and warm soft-knee limiting. */
  master(): RenderedScore {
    const left = new Float32Array(this.length);
    const right = new Float32Array(this.length);

    // 6-tap prime-length stereo feedback delay network (total loop gain 0.66 < 1.0 for lush, unconditionally stable hall tail).
    const tapsL = [1487, 2111, 2903, 3727, 4637, 5501];
    const tapsR = [1601, 2269, 3049, 3911, 4801, 5717];
    const gains = [0.16, 0.14, 0.12, 0.1, 0.08, 0.06];
    const wetL = new Float32Array(this.length);
    const wetR = new Float32Array(this.length);

    let dampL = 0;
    let dampR = 0;
    for (let i = 0; i < this.length; i++) {
      let accL = this.revL[i]!;
      let accR = this.revR[i]!;
      for (let k = 0; k < tapsL.length; k++) {
        const dl = i - tapsL[k]!;
        const dr = i - tapsR[k]!;
        if (dl >= 0) accL += wetR[dl]! * gains[k]!;
        if (dr >= 0) accR += wetL[dr]! * gains[k]!;
      }
      dampL += 0.34 * (accL - dampL);
      dampR += 0.34 * (accR - dampR);
      wetL[i] = dampL;
      wetR[i] = dampR;
    }

    // Mix dry + lush reverb, apply clean DC-block highpass and gentle mastering fade-out at 27.6s–28.0s.
    let dcL = 0;
    let dcR = 0;
    let prevInL = 0;
    let prevInR = 0;
    let peak = 0.001;
    const fadeStart = Math.floor(27.45 * this.sr);

    for (let i = 0; i < this.length; i++) {
      const fade = i > fadeStart ? Math.max(0, 1 - (i - fadeStart) / (this.length - fadeStart)) : 1;
      const inL = (this.dryL[i]! + wetL[i]! * 0.42) * fade;
      const inR = (this.dryR[i]! + wetR[i]! * 0.42) * fade;
      dcL = 0.996 * (dcL + inL - prevInL);
      dcR = 0.996 * (dcR + inR - prevInR);
      prevInL = inL;
      prevInR = inR;
      const limL = Math.tanh(dcL * 1.18);
      const limR = Math.tanh(dcR * 1.18);
      left[i] = limL;
      right[i] = limR;
      const a = Math.max(Math.abs(limL), Math.abs(limR));
      if (a > peak) peak = a;
    }

    const norm = Math.min(1.0, 0.91 / peak);
    for (let i = 0; i < this.length; i++) {
      left[i] = left[i]! * norm;
      right[i] = right[i]! * norm;
    }

    return { sampleRate: this.sr, length: this.length, left, right };
  }
}

let cachedScore: RenderedScore | null = null;

/** Composes and renders the complete 28.0s blockbuster soundtrack locked to every shot in `TRAILER_SHOTS`. */
export function renderTrailerScore(sampleRate = AUDIO_SAMPLE_RATE): RenderedScore {
  if (cachedScore && cachedScore.sampleRate === sampleRate) return cachedScore;

  const durationSec = TRAILER_DURATION_MS / 1000;
  const mix = new Mixer(durationSec, sampleRate);
  const beat = 60 / 116; // ~0.51724s per beat

  // --- ACT I (0.0s - 6.2s): COLD OPEN, TYPEWRITER, SMOKY SPY OSTINATO & PASSPORT THROW ---
  // Mechanical typewriter telegraph clacks on "1962 · EYES ONLY"
  for (let i = 0; i < 9; i++) {
    mix.typewriter(0.14 + i * 0.088, 0.24, i === 8);
  }
  // Tactical wristwatch pulse across Cold Open
  for (let i = 0; i < 10; i++) {
    mix.clockTick(0.2 + i * 0.258, 0.14, i % 2 === 0);
  }
  // Iris-open low breath braam onto 3D desk at 1.0s
  mix.braam(0.98, 38, 1.85, 0.48);

  // Smoky D-minor upright bass ostinato (1.0s -> 15.5s, intensifying smoothly across acts)
  const ostinato = [38, 41, 43, 44, 45, 44, 43, 41]; // D2 F2 G2 Ab2 A2 Ab2 G2 F2
  let step = 0;
  for (let t = 1.04; t < 15.45; t += beat * 0.5) {
    // Syncopated 1962 spy jazz bass pattern
    const pat = step % 8;
    const isHit = pat === 0 || pat === 2 || pat === 3 || pat === 5 || pat === 6;
    if (isHit) {
      const note = ostinato[pat]!;
      const boost = t >= 6.2 ? 0.52 : 0.42;
      mix.uprightBass(t, note, beat * 0.72, boost, -0.08);
    }
    step++;
  }

  // Classic 1962 chromatic spy vibraphone & guitar motif
  const motifTimes: [number, number, number][] = [
    [1.25, 62, 0.9], // D4
    [1.8, 70, 0.75], // Bb4
    [2.32, 69, 0.95], // A4
    [3.0, 68, 0.75], // Ab4
    [3.52, 67, 0.85], // G4
    [4.2, 65, 0.75], // F4
    [4.75, 64, 0.9], // E4
    [5.35, 62, 1.1], // D4
  ];
  for (const [t, midi, dur] of motifTimes) {
    mix.vibraphone(t, midi, dur, 0.26, -0.28);
    mix.spyGuitar(t + 0.012, midi - 12, dur * 0.92, 0.24, 0.3);
  }

  // Shot 02 foley: 3D passport throw slap, leather swaps, cover foil scrape, ALIAS BURNED stamp!
  mix.paperSnap(2.92, 0.52, true);
  mix.paperSnap(4.32, 0.44, true);
  mix.paperSnap(4.85, 0.36, false);
  mix.foilScratch(5.12, 0.52, 0.34);
  mix.stampThump(5.78, 0.78);
  mix.brass(5.78, [50, 57, 65], 0.55, 0.03, 0.34, 0);

  // --- ACT II (6.2s - 12.6s): COVERT 3D TRAVEL SWING & HANDLER RAPID-CUTS ---
  // Swinging jazz brushed snare & ride cymbal enters right on Shot 03!
  let barBeat = 0;
  for (let t = 6.2; t < 15.5; t += beat * 0.5) {
    const sub = barBeat % 4;
    if (sub === 0) mix.ride(t, 0.2, 0.26);
    if (sub === 2) {
      mix.ride(t, 0.16, 0.18);
      mix.brushSnare(t, 0.32, true);
    }
    if (sub === 3) mix.ride(t + beat * 0.08, 0.13, 0.12); // swung skip note!
    if (sub === 1) mix.brushSnare(t, 0.12, false);
    barBeat++;
  }

  // Shot 03: Spy guitar hero riff + 3D Airliner / Launch / Roadster stereo passes + Satellite sonar
  const travelRiff: [number, number][] = [
    [6.35, 50],
    [6.6, 53],
    [6.85, 55],
    [7.15, 56],
    [7.4, 57],
    [7.9, 60],
    [8.2, 57],
    [8.55, 56],
    [8.85, 55],
    [9.15, 53],
    [9.45, 50],
  ];
  for (const [t, m] of travelRiff) {
    mix.spyGuitar(t, m, 0.48, 0.3, 0.25);
  }
  mix.vehicleWhoosh(6.65, 1.35, 0.38, -0.78, 0.72); // Green Airliner WA -> London
  mix.radarPing(7.35, 0.3, 1520, 0.35);
  mix.vehicleWhoosh(7.85, 1.15, 0.32, 0.55, -0.45); // Black Roadster Berlin -> Moscow

  // Shot 04 (9.8s - 12.6s): Coop -> Dr. Morris -> Sabik dossier slams
  mix.paperSnap(9.82, 0.56, true); // Coop memo
  mix.vibraphone(9.9, 69, 0.85, 0.24, -0.2);
  mix.paperSnap(10.72, 0.65, true); // Morris hard crimson takeover
  mix.brass(10.72, [45, 52, 57, 61], 0.88, 0.035, 0.44, 0); // Sharp A7 tension snap
  mix.paperSnap(11.62, 0.58, true); // Sabik dead-drop slip
  mix.tremoloStrings(11.62, [50, 56, 62], 1.1, 0.32, 0);

  // --- ACT III (12.6s - 19.2s): ESCALATION SLAM, RISER & 3D EXPLOSIONS / MEDUSA OUTBREAK ---
  // Shot 05: Card fan & ESCALATION slam
  mix.paperSnap(12.64, 0.4, false);
  mix.paperSnap(12.82, 0.42, false);
  mix.paperSnap(13.0, 0.44, false);
  mix.boomHit(13.38, 0.78, 86);
  mix.brass(13.38, [38, 50, 56, 62, 65], 1.3, 0.03, 0.56, 0); // Massive ESCALATION brass stab!
  mix.radarPing(14.25, 0.32, 1660, -0.35); // Recon Satellite card
  mix.riser(14.1, 1.88, 0.48); // Unbearable orchestral riser straight into Moscow detonation!
  mix.tremoloStrings(13.8, [62, 65, 68, 74], 2.2, 0.38, 2);

  // Shot 06 (15.6s - 19.2s): Driving urgent pulse + 3 FRAME-LOCKED 3D EXPLOSIONS + MEDUSA DRONE!
  mix.stampThump(15.62, 0.7); // Threat marker slams to 4
  for (let t = 15.65; t < 19.15; t += beat * 0.25) {
    const idx = Math.round((t - 15.65) / (beat * 0.25));
    mix.uprightBass(t, idx % 4 === 0 ? 38 : idx % 4 === 2 ? 44 : 45, 0.14, 0.46, 0);
    if (idx % 2 === 0) mix.brushSnare(t, idx % 4 === 2 ? 0.44 : 0.2, idx % 4 === 2);
    if (idx % 4 === 0) mix.boomHit(t, 0.42, 78);
  }
  // EXPLOSION #1 (16.00s): Moscow 3-Agent Incident Detonation!
  mix.explosion(16.0, 0.92, "incident", 0.28);
  mix.brass(16.02, [38, 45, 50, 57], 1.0, 0.025, 0.5, 0.12);
  // EXPLOSION #2 (17.08s): Cairo MEDUSA Bio-Outbreak!
  mix.explosion(17.08, 0.85, "medusa", -0.05);
  mix.medusaDrone(16.95, 2.35, 0.34);
  // EXPLOSION #3 (17.92s): Prague Chain Outbreak!
  mix.explosion(17.92, 0.82, "medusa", 0.16);
  mix.radarPing(18.25, 0.3, 1420, -0.2);

  // --- ACT IV (19.2s - 23.8s): PEARL COMPOUND BREACH & SABIK UNMASKING ---
  // Shot 07 (19.2s - 22.0s): Blueprint unfold, door peels, security keypad chirps, Door 41 slam
  mix.paperSnap(19.22, 0.62, true);
  mix.radarPing(19.48, 0.28, 1780, -0.3);
  mix.radarPing(20.02, 0.26, 2040, 0.28);
  mix.radarPing(20.52, 0.26, 2320, -0.15);
  for (let t = 19.35; t < 21.85; t += beat * 0.5) {
    mix.uprightBass(t, 38, 0.28, 0.48, -0.1);
    mix.brushSnare(t + beat * 0.25, 0.24, false);
  }
  mix.tremoloStrings(19.3, [57, 62, 68], 2.55, 0.34, 1);
  mix.stampThump(21.18, 0.84); // DOOR 41: LION'S TOOTH LAUNCH SITE slam!
  mix.brass(21.18, [38, 50, 57, 65], 0.72, 0.02, 0.52, 0);

  // Shot 08 (22.0s - 23.8s): BREATHLESS SILENCE CUT ON SABIK UNMASKED -> BRIEFCASE FLASH BLAST!
  mix.medusaDrone(22.02, 0.92, 0.24);
  mix.heartbeat(22.14, 0.68);
  mix.heartbeat(22.64, 0.62);
  mix.clockTick(22.35, 0.16, true);
  mix.clockTick(22.85, 0.16, false);
  mix.riser(22.85, 0.75, 0.52);
  // White-hot briefcase / macro blast at 23.52s
  mix.explosion(23.52, 0.86, "briefcase", 0);

  // --- ACT V (23.8s - 28.0s): 4-BEAT CLIMAX MONTAGE -> GRAND FINALE TITLE SLAM ---
  // Shot 09 (23.8s - 25.0s): 4 razor-sharp 300ms beat-locked staccato hits!
  const montageHits: [number, readonly number[]][] = [
    [23.8, [38, 50, 57, 62]],
    [24.1, [39, 51, 58, 63]],
    [24.4, [41, 53, 60, 65]],
    [24.7, [45, 57, 64, 67]],
  ];
  for (const [t, chord] of montageHits) {
    mix.boomHit(t, 0.85, 92);
    mix.brushSnare(t, 0.52, true);
    mix.brass(t, chord, 0.27, 0.015, 0.62, 0);
  }
  mix.explosion(24.72, 0.74, "incident", 0);

  // Shot 10 (25.0s - 28.0s): COLOSSAL 1962 CINEMA TITLE SLAM + LINGERING SPY MINOR-9TH CHORD!
  mix.boomHit(25.0, 0.98, 68);
  mix.braam(25.0, 38, 2.75, 0.86);
  mix.brass(25.02, [38, 50, 57, 62, 65, 69], 2.55, 0.04, 0.68, 0);
  // Iconic lingering Bond/Ipcress minor-major-9th spy chord (D - F - A - C# - E) on vibraphone & guitar
  for (const [offset, m, pan] of [
    [0.52, 62, -0.35],
    [0.58, 65, 0.3],
    [0.64, 69, -0.2],
    [0.72, 73, 0.35],
    [0.8, 76, 0.0],
  ] as const) {
    mix.vibraphone(25.0 + offset, m, 2.25, 0.25, pan);
    mix.spyGuitar(25.0 + offset, m - 12, 2.1, 0.22, -pan);
  }
  // Crisp closing typewriter footer clacks
  for (let i = 0; i < 6; i++) {
    mix.typewriter(25.65 + i * 0.095, 0.18, i === 5);
  }

  const rendered = mix.master();
  cachedScore = rendered;
  return rendered;
}

/** Encodes a `RenderedScore` into a standard 16-bit PCM Stereo RIFF WAV binary (`Uint8Array`). */
export function encodeWav16(score: RenderedScore): Uint8Array {
  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = score.sampleRate * blockAlign;
  const dataSize = score.length * blockAlign;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, score.sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, "data");
  view.setUint32(40, dataSize, true);

  let ptr = 44;
  for (let i = 0; i < score.length; i++) {
    const l = Math.max(-1, Math.min(1, score.left[i]!));
    const r = Math.max(-1, Math.min(1, score.right[i]!));
    view.setInt16(ptr, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    ptr += 2;
    view.setInt16(ptr, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    ptr += 2;
  }
  return new Uint8Array(buf);
}

/** Lightweight browser audio player synchronized with the trailer playhead (`seek` / `play` / `pause`). */
export class TrailerAudioPlayer {
  #ctx: AudioContext | null = null;
  #buffer: AudioBuffer | null = null;
  #source: AudioBufferSourceNode | null = null;
  #gain: GainNode | null = null;
  #muted = false;
  #volume = 0.85;

  #ensureBuffer(): AudioBuffer {
    if (!this.#ctx) {
      this.#ctx = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE });
      this.#gain = this.#ctx.createGain();
      this.#gain.gain.value = this.#muted ? 0 : this.#volume;
      this.#gain.connect(this.#ctx.destination);
    }
    if (!this.#buffer) {
      const score = renderTrailerScore(this.#ctx.sampleRate);
      const buf = this.#ctx.createBuffer(2, score.length, score.sampleRate);
      buf.copyToChannel(score.left as Float32Array<ArrayBuffer>, 0);
      buf.copyToChannel(score.right as Float32Array<ArrayBuffer>, 1);
      this.#buffer = buf;
    }
    return this.#buffer;
  }

  async playFrom(timeMs: number) {
    this.stop();
    const buf = this.#ensureBuffer();
    if (this.#ctx!.state === "suspended") await this.#ctx!.resume();
    const src = this.#ctx!.createBufferSource();
    src.buffer = buf;
    src.connect(this.#gain!);
    const offsetSec = Math.max(0, Math.min(buf.duration - 0.01, timeMs / 1000));
    src.start(0, offsetSec);
    this.#source = src;
  }

  stop() {
    if (this.#source) {
      try {
        this.#source.stop();
      } catch {
        // Already stopped
      }
      this.#source.disconnect();
      this.#source = null;
    }
  }

  setMuted(muted: boolean) {
    this.#muted = muted;
    if (this.#gain) this.#gain.gain.value = this.#muted ? 0 : this.#volume;
  }

  setVolume(volume: number) {
    this.#volume = Math.max(0, Math.min(1, volume));
    if (this.#gain) this.#gain.gain.value = this.#muted ? 0 : this.#volume;
  }

  dispose() {
    this.stop();
    if (this.#ctx) {
      void this.#ctx.close();
      this.#ctx = null;
    }
    this.#buffer = null;
    this.#gain = null;
  }
}
