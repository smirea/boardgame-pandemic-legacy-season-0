import { audioSettings } from "./settings.svelte.ts";

export type NoiseColor = "white" | "pink" | "brown";

export type AudioGraph = {
  ctx: AudioContext;
  /** Final user volume, after the glue compressor so mute and volume never change how hard the mix is compressed. */
  master: GainNode;
  /** Everything the score plays enters here. */
  music: GainNode;
  /** Dialogue duck (about -10 dB) and the darkening filter that follows it. */
  voiceDuck: GainNode;
  duckFilter: BiquadFilterNode;
  /** Brief dip under a stinger so the hit lands in a hole rather than on top of the band. */
  momentDuck: GainNode;
  stingers: GainNode;
  sfx: GainNode;
  /** Voice acting connects here; it skips the tape saturation so dialogue stays clean. */
  voice: GainNode;
  /** Reverb send bus feeding the generated studio hall. */
  reverb: GainNode;
  noise: Record<NoiseColor, AudioBuffer>;
};

const VOICE_DUCK_GAIN = Math.pow(10, -10 / 20);
const DUCK_CUTOFF = 4200;
const OPEN_CUTOFF = 20000;

let graph: AudioGraph | null = null;
let unlocked = false;
let unlockBound = false;
let voiceDucking = false;
const readyCallbacks = new Set<(g: AudioGraph) => void>();
const runningCallbacks = new Set<(running: boolean) => void>();

function makeNoiseBuffer(ctx: BaseAudioContext, color: NoiseColor, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  // The buffer loops for long beds, so its tail is crossfaded into its head to hide the seam.
  const fold = Math.floor(ctx.sampleRate * 0.25);
  for (let ch = 0; ch < 2; ch++) {
    const take = new Float32Array(length + fold);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < take.length; i++) {
      const w = Math.random() * 2 - 1;
      if (color === "white") take[i] = w;
      else if (color === "pink") {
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
    const data = buffer.getChannelData(ch);
    data.set(take.subarray(0, length));
    for (let i = 0; i < fold; i++) {
      const x = i / fold;
      data[i] = take[i]! * Math.sqrt(x) + take[length + i]! * Math.sqrt(1 - x);
    }
  }
  return buffer;
}

/**
 * A dark 1962 scoring-stage hall: discrete early reflections off near walls, an 18 ms pre-delay, then a diffuse tail
 * that loses its top end as it decays, the way a real room absorbs highs first.
 */
export function makeHallImpulse(ctx: BaseAudioContext, seconds = 3, rt60 = 2.4): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  const preDelay = Math.floor(rate * 0.018);
  const decayPerSample = Math.log(1000) / (rt60 * rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let k = 0; k < 11; k++) {
      const at = Math.floor(rate * (0.006 + 0.007 * k + Math.random() * 0.006 + ch * 0.0023));
      if (at < length) data[at] = (data[at] ?? 0) + (Math.random() < 0.5 ? -1 : 1) * 0.55 * Math.pow(0.8, k);
    }
    let lp = 0;
    for (let i = preDelay; i < length; i++) {
      const age = (i - preDelay) / length;
      const damping = 0.35 + 0.6 * age;
      const raw = (Math.random() * 2 - 1) * Math.exp(-(i - preDelay) * decayPerSample);
      lp = lp * damping + raw * (1 - damping);
      const fadeIn = Math.min(1, (i - preDelay) / (rate * 0.03));
      data[i] = (data[i] ?? 0) + lp * 0.9 * fadeIn;
    }
  }
  return buffer;
}

/** Gentle odd-harmonic tape curve: transparent at normal levels, rounding peaks instead of clipping them. */
export function makeTapeCurve(drive = 1.6, size = 2048): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(size * 4));
  const norm = Math.tanh(drive);
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / norm;
  }
  return curve;
}

function buildGraph(): AudioGraph | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const ctx = new Ctor({ latencyHint: "interactive" });

  const master = ctx.createGain();
  const music = ctx.createGain();
  const voiceDuck = ctx.createGain();
  const duckFilter = ctx.createBiquadFilter();
  const momentDuck = ctx.createGain();
  const stingers = ctx.createGain();
  const sfx = ctx.createGain();
  const voice = ctx.createGain();
  const reverb = ctx.createGain();
  const hall = ctx.createConvolver();
  const hallReturn = ctx.createGain();
  const tapeIn = ctx.createGain();
  const tape = ctx.createWaveShaper();
  const tapeOut = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();

  duckFilter.type = "lowpass";
  duckFilter.frequency.value = OPEN_CUTOFF;
  duckFilter.Q.value = 0.5;
  hall.buffer = makeHallImpulse(ctx);
  hallReturn.gain.value = 0.42;
  tapeIn.gain.value = 0.85;
  tape.curve = makeTapeCurve();
  tape.oversample = "2x";
  tapeOut.gain.value = 0.92;
  glue.threshold.value = -16;
  glue.knee.value = 14;
  glue.ratio.value = 3.2;
  glue.attack.value = 0.012;
  glue.release.value = 0.24;

  music.connect(voiceDuck);
  voiceDuck.connect(duckFilter);
  duckFilter.connect(momentDuck);
  momentDuck.connect(tapeIn);
  stingers.connect(tapeIn);
  sfx.connect(tapeIn);
  reverb.connect(hall);
  hall.connect(hallReturn);
  hallReturn.connect(tapeIn);
  tapeIn.connect(tape);
  tape.connect(tapeOut);
  tapeOut.connect(glue);
  voice.connect(glue);
  glue.connect(master);
  master.connect(ctx.destination);

  return {
    ctx,
    master,
    music,
    voiceDuck,
    duckFilter,
    momentDuck,
    stingers,
    sfx,
    voice,
    reverb,
    noise: {
      white: makeNoiseBuffer(ctx, "white", 2),
      pink: makeNoiseBuffer(ctx, "pink", 4),
      brown: makeNoiseBuffer(ctx, "brown", 4),
    },
  };
}

function hidden(): boolean {
  return typeof document !== "undefined" && document.hidden;
}

export function isAudioRunning(): boolean {
  return graph !== null && graph.ctx.state === "running" && !hidden() && !audioSettings.muted;
}

function applySettings() {
  if (!graph) return;
  const now = graph.ctx.currentTime;
  graph.master.gain.setTargetAtTime(audioSettings.muted ? 0 : audioSettings.master, now, 0.04);
  graph.music.gain.setTargetAtTime(audioSettings.music, now, 0.08);
  graph.stingers.gain.setTargetAtTime(Math.min(1, audioSettings.music * 1.15), now, 0.08);
  graph.sfx.gain.setTargetAtTime(audioSettings.sfx, now, 0.03);
  graph.voice.gain.setTargetAtTime(audioSettings.voice, now, 0.04);

  const shouldRun = unlocked && !audioSettings.muted && !hidden();
  const ctx = graph.ctx;
  if (!shouldRun && ctx.state === "running") {
    void ctx.suspend().then(notifyRunning, () => {});
  } else if (shouldRun && ctx.state === "suspended") {
    void ctx.resume().then(notifyRunning, () => {});
  } else {
    notifyRunning();
  }
}

function notifyRunning() {
  const running = isAudioRunning();
  for (const cb of runningCallbacks) cb(running);
}

/** Creates the graph on the first real gesture (browsers refuse to start audio before one) and wires lifecycle. */
export function bindAudioUnlock() {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;
  const wake = () => {
    if (!graph) {
      graph = buildGraph();
      if (!graph) return;
      audioSettings.subscribe(applySettings);
      document.addEventListener("visibilitychange", applySettings);
      setVoiceDucking(voiceDucking);
    }
    unlocked = true;
    window.removeEventListener("pointerdown", wake, { capture: true });
    window.removeEventListener("keydown", wake, { capture: true });
    applySettings();
    for (const cb of readyCallbacks) cb(graph);
  };
  window.addEventListener("pointerdown", wake, { capture: true, passive: true });
  window.addEventListener("keydown", wake, { capture: true, passive: true });
}

export function onAudioReady(cb: (g: AudioGraph) => void): () => void {
  readyCallbacks.add(cb);
  if (graph && unlocked) cb(graph);
  return () => readyCallbacks.delete(cb);
}

/** Fires whenever the context starts or stops rendering (gesture unlock, mute, tab hidden or shown). */
export function onAudioRunningChange(cb: (running: boolean) => void): () => void {
  runningCallbacks.add(cb);
  cb(isAudioRunning());
  return () => runningCallbacks.delete(cb);
}

/** The graph only while it is audible: one-shots skip work entirely when muted, locked, or hidden. */
export function activeAudio(): AudioGraph | null {
  return graph && unlocked && isAudioRunning() ? graph : null;
}

export function peekAudio(): AudioGraph | null {
  return graph;
}

export function setVoiceDucking(active: boolean) {
  voiceDucking = active;
  if (!graph) return;
  const now = graph.ctx.currentTime;
  graph.voiceDuck.gain.setTargetAtTime(active ? VOICE_DUCK_GAIN : 1, now, active ? 0.12 : 0.45);
  graph.duckFilter.frequency.setTargetAtTime(active ? DUCK_CUTOFF : OPEN_CUTOFF, now, active ? 0.12 : 0.6);
}

export function isVoiceDucking(): boolean {
  return voiceDucking;
}

/** Pulls the band down for a stinger, then lets it breathe back in. */
export function dipMusic(g: AudioGraph, db: number, holdSeconds: number) {
  const t = g.ctx.currentTime;
  const p = g.momentDuck.gain;
  p.cancelScheduledValues(t);
  p.setValueAtTime(p.value, t);
  p.setTargetAtTime(Math.pow(10, -Math.abs(db) / 20), t, 0.03);
  p.setTargetAtTime(1, t + holdSeconds, 0.5);
}

/** Destination for voice-acting playback (`<audio>` via MediaElementSource or decoded buffers). */
export function voiceDestination(): AudioNode | null {
  return graph?.voice ?? null;
}
