import {loadRecordings} from "./recordings.ts";
import { bakeImpulse, bakeNoise, bakeSample, SAMPLE_IDS, type Baked, type NoiseColor, type SampleId } from "./bake.ts";
import { audioSettings } from "./settings.svelte.ts";

export type { NoiseColor, SampleId } from "./bake.ts";

/** A bus has a dry input and a reverb send; both land on the bus fader. */
export type Bus = { dry: GainNode; send: GainNode };

type SoundBank = {
  ctx: BaseAudioContext;
  recordings: Promise<AudioBuffer | null>;
  impulses: Record<"plate" | "room" | "hall", AudioBuffer>;
  noise: Record<NoiseColor, AudioBuffer>;
  samples: Record<SampleId, AudioBuffer>;
};

export type Rig = SoundBank & {
  output: GainNode;
  music: Bus;
  stinger: Bus;
  sfx: Bus;
  voice: GainNode;
  faders: {
    master: GainNode;
    music: GainNode;
    musicDuck: GainNode;
    stinger: GainNode;
    sfx: GainNode;
    voice: GainNode;
  };
  analyser: AnalyserNode;
};

export function tableRecordings(ctx: BaseAudioContext) {
  // The live mixer reports a failed bank once, even if several cues were waiting on it.
  return loadRecordings(ctx).catch(() => null);
}

export type BakedAssets = {
  noise: Record<NoiseColor, Baked>;
  samples: Record<SampleId, Baked>;
  plate: Baked;
  room: Baked;
  hall: Baked;
};

/** Bakes run at this rate before any context exists; a context at another rate resamples them on playback. */
export const BAKE_RATE = 48_000;

type BakeStep = (into: Partial<BakedAssets>) => void;

function bakeSteps(sr: number): BakeStep[] {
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
export function bakeAll(sr = BAKE_RATE): BakedAssets {
  const into: Partial<BakedAssets> = {};
  for (const step of bakeSteps(sr)) step(into);
  return into as BakedAssets;
}

function toBuffer(ctx: BaseAudioContext, baked: Baked, sr: number): AudioBuffer {
  const len = baked.channels[0]!.length;
  const buffer = ctx.createBuffer(baked.channels.length, len, sr);
  baked.channels.forEach((data, ch) => buffer.copyToChannel(data as Float32Array<ArrayBuffer>, ch));
  return buffer;
}

export function buildRig(ctx: BaseAudioContext, destination: AudioNode, assets: BakedAssets, sr = BAKE_RATE): Rig {
  if (ctx.sampleRate !== sr) throw new Error("Bake the room impulses at the context sample rate");
  const noise = {} as Record<NoiseColor, AudioBuffer>;
  for (const color of ["white", "pink", "brown"] as const) noise[color] = toBuffer(ctx, assets.noise[color], sr);
  const samples = {} as Record<SampleId, AudioBuffer>;
  for (const id of SAMPLE_IDS) samples[id] = toBuffer(ctx, assets.samples[id], sr);
  const impulses = {
    plate: toBuffer(ctx, assets.plate, sr),
    room: toBuffer(ctx, assets.room, sr),
    hall: toBuffer(ctx, assets.hall, sr),
  };
  return connectMixer(destination, { ctx, recordings: tableRecordings(ctx), noise, samples, impulses });
}

/**
 * Builds the whole mixer on any context, live or offline:
 * music → plate → fader → voice duck ─┐
 * stinger → hall → fader ─────────────┤ (stingers never duck under narration)
 * sfx → room → fader ─────────────────┼→ master → glue compressor → limiter → out
 * voice → fader ──────────────────────┘
 */
function connectMixer(destination: AudioNode, { ctx, recordings, noise, samples, impulses }: SoundBank): Rig {
  const gain = (value: number) => {
    const node = ctx.createGain();
    node.gain.value = value;
    return node;
  };

  const master = gain(1);
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.knee.value = 14;
  glue.ratio.value = 3;
  glue.attack.value = 0.012;
  glue.release.value = 0.25;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  // DynamicsCompressorNode adds its own make-up gain (about +6 dB for these two); the trim takes it back.
  const trim = gain(0.55);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  master.connect(glue).connect(limiter).connect(trim).connect(destination);
  trim.connect(analyser);

  const makeBus = (impulse: AudioBuffer, wet: number, fader: GainNode): Bus => {
    const dry = gain(1);
    const send = gain(1);
    const verb = ctx.createConvolver();
    verb.normalize = false;
    verb.buffer = impulse;
    const wetGain = gain(wet);
    dry.connect(fader);
    send.connect(verb).connect(wetGain).connect(fader);
    return { dry, send };
  };

  const musicFader = gain(0);
  const musicDuck = gain(1);
  musicFader.connect(musicDuck).connect(master);
  const stingerFader = gain(0);
  stingerFader.connect(master);
  const sfxFader = gain(0);
  sfxFader.connect(master);
  const voiceFader = gain(0);
  voiceFader.connect(master);

  const music = makeBus(impulses.plate, 0.45, musicFader);
  const stinger = makeBus(impulses.hall, 0.6, stingerFader);
  const sfx = makeBus(impulses.room, 0.35, sfxFader);
  const voice = gain(1);
  voice.connect(voiceFader);

  return {
    ctx,
    recordings,
    impulses,
    output: trim,
    music,
    stinger,
    sfx,
    voice,
    noise,
    samples,
    faders: { master, music: musicFader, musicDuck, stinger: stingerFader, sfx: sfxFader, voice: voiceFader },
    analyser,
  };
}

// ── Live singleton ──────────────────────────────────────────────────────────

let live: { ctx: AudioContext; rig: Rig } | null = null;
let pendingCtx: AudioContext | null = null;
let bakedAssets: BakedAssets | null = null;
let bakeStarted = false;
let warm: { into: Partial<BakedAssets>; steps: BakeStep[] } | null = null;
let unlocked = false;
let unlockNotified = false;
let unlockBound = false;
let focused = true;
let duckLevel = 1;
let hushLevel = 1;
const unlockCallbacks = new Set<() => void>();

export function resetSessionMix() {
  duckLevel = hushLevel = 1;
  if (!live) return;
  // A suspended clock freezes scheduled notes, reverb tails and fader automation together.
  live.rig.output.disconnect();
  live.rig = connectMixer(live.ctx.destination, live.rig);
  applyMix();
}

function audible(): boolean {
  if (audioSettings.muted || !audioSettings.master) return false;
  if (typeof document !== "undefined" && document.hidden) return false;
  return focused;
}

/** Faders follow the mixer; the context itself suspends while muted, hidden, or blurred, so nothing is torn down. */
export function applyMix() {
  if (!live) {
    if (pendingCtx) {
      if (!audible() && pendingCtx.state === "running") void pendingCtx.suspend().catch(() => {});
      else if (unlocked && audible() && pendingCtx.state === "suspended") void pendingCtx.resume().catch(() => {});
    }
    return;
  }
  const { ctx, rig } = live;
  const now = ctx.currentTime;
  const f = rig.faders;
  f.master.gain.setTargetAtTime(audioSettings.muted ? 0 : audioSettings.master, now, 0.04);
  f.music.gain.setTargetAtTime(audioSettings.music * 0.9 * hushLevel, now, 0.12);
  f.musicDuck.gain.setTargetAtTime(duckLevel, now, duckLevel < 1 ? 0.12 : 0.45);
  f.stinger.gain.setTargetAtTime(audioSettings.sfx * 0.66 * hushLevel, now, 0.05);
  f.sfx.gain.setTargetAtTime(audioSettings.sfx * (hushLevel < 1 ? 0.6 + hushLevel * 0.4 : 1), now, 0.03);
  f.voice.gain.setTargetAtTime(audioSettings.voiceEnabled ? audioSettings.voice : 0, now, 0.04);

  if (!audible()) {
    if (ctx.state === "running") void ctx.suspend().catch(() => {});
  } else if (unlocked && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

function createAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  return new Ctor({ latencyHint: "interactive", sampleRate: BAKE_RATE });
}

function notifyUnlocked() {
  if (!unlocked || !live || unlockNotified) return;
  unlockNotified = true;
  for (const cb of unlockCallbacks) cb();
}

function finalizeLive(): { ctx: AudioContext; rig: Rig } | null {
  if (live) return live;
  if (!unlocked || !bakedAssets) return null;
  const ctx = pendingCtx ?? createAudioContext();
  pendingCtx = null;
  if (!ctx) return null;
  const rig = buildRig(ctx, ctx.destination, bakedAssets);
  live = { ctx, rig };
  audioSettings.subscribe(applyMix);
  applyMix();
  notifyUnlocked();
  return live;
}

/** Fallback when Workers are unavailable: bakes one piece per idle moment without blocking clicks. */
function warmUpMainThread() {
  if (bakedAssets) return;
  const soon = (run: () => void) =>
    typeof requestIdleCallback === "function" ? requestIdleCallback(run, { timeout: 1000 }) : setTimeout(run, 32);
  warm ??= { into: {}, steps: bakeSteps(BAKE_RATE) };
  const next = () => {
    if (!warm || bakedAssets) return;
    const step = warm.steps.shift();
    if (!step) {
      bakedAssets = warm.into as BakedAssets;
      warm = null;
      finalizeLive();
      return;
    }
    step(warm.into);
    soon(next);
  };
  soon(next);
}

/** Bakes noise beds, reverb impulses, and drum samples off-thread so the first click never stalls. */
function warmUp() {
  if (bakeStarted || bakedAssets || typeof window === "undefined") return;
  bakeStarted = true;
  if (typeof Worker !== "function") {
    warmUpMainThread();
    return;
  }
  try {
    const worker = new Worker(new URL("./bake.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<BakedAssets>) => {
      worker.terminate();
      bakedAssets = event.data;
      finalizeLive();
    };
    worker.onerror = () => {
      worker.terminate();
      warmUpMainThread();
    };
    worker.postMessage(BAKE_RATE);
  } catch {
    warmUpMainThread();
  }
}

/** Every gesture retries a resume: a context opened outside one (a narration autoplay) starts suspended. */
function unlock() {
  focused = true;
  unlocked = true;
  warmUp();
  if (!live) {
    // Open and unlock the AudioContext synchronously inside the user gesture; attach baked buffers once ready.
    pendingCtx ??= createAudioContext();
    if (pendingCtx && audible() && pendingCtx.state !== "running") void pendingCtx.resume().catch(() => {});
    finalizeLive();
  }
  if (live && audible() && live.ctx.state !== "running") void live.ctx.resume().catch(() => {});
}

/** Opens audio from inside a handler that is itself a user gesture (a PLAY button). */
export function unlockNow() {
  bindAudioUnlock();
  unlock();
}

/** Opens audio on the first real gesture and pauses it with the tab. Safe to call any number of times. */
export function bindAudioUnlock() {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;
  focused = typeof document.hasFocus === "function" ? document.hasFocus() : true;
  window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  window.addEventListener("keydown", unlock, { capture: true, passive: true });
  window.addEventListener("blur", () => {
    focused = false;
    applyMix();
  });
  window.addEventListener("focus", () => {
    focused = true;
    applyMix();
  });
  document.addEventListener("visibilitychange", applyMix);
  warmUp();
}

export function onAudioUnlocked(cb: () => void): () => void {
  unlockCallbacks.add(cb);
  if (unlockNotified) cb();
  return () => unlockCallbacks.delete(cb);
}

export function isAudioUnlocked(): boolean {
  return unlocked;
}

/** The live rig once a gesture has opened audio and buffers have finished baking. */
export function liveRig(): Rig | null {
  if (!unlocked) return null;
  return finalizeLive()?.rig ?? null;
}

/** The live rig only while something can actually be heard: one-shots skip work otherwise. */
export function audibleRig(): Rig | null {
  if (!unlocked || !audible()) return null;
  const l = finalizeLive();
  if (!l) return null;
  if (l.ctx.state === "suspended") void l.ctx.resume().catch(() => {});
  return l.rig;
}

/** True while sound can be heard right now (unmuted, visible, focused). */
export function isAudible(): boolean {
  return audible();
}

export function liveContext(): AudioContext | null {
  return live?.ctx ?? pendingCtx ?? null;
}

/** Narration ducks the score bus (stingers stay put). */
export function setMusicDuck(level: number) {
  duckLevel = Math.max(0.05, Math.min(1, level));
  applyMix();
}

/** Fast-forward replays hush the score and thin the foley. */
export function setReplayHush(level: number) {
  hushLevel = Math.max(0.05, Math.min(1, level));
  applyMix();
}

const meterScratch = new Float32Array(1024);

/** RMS of the master output, 0..1, read from the post-limiter tap. */
export function readMeter(): number {
  if (!live || live.ctx.state !== "running") return 0;
  live.rig.analyser.getFloatTimeDomainData(meterScratch);
  let sum = 0;
  for (let i = 0; i < meterScratch.length; i++) sum += meterScratch[i]! * meterScratch[i]!;
  const rms = Math.sqrt(sum / meterScratch.length);
  return Math.min(1, rms * 4.2);
}
