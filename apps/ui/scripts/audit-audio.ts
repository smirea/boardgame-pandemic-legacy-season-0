#!/usr/bin/env bun
/**
 * Offline audit of the adaptive film score: the director against real milestone campaigns, the arranger's five
 * stems, the lookahead scheduler on a simulated jittery clock, and every instrument, foley, and stinger rendered
 * into a recording AudioContext that rejects NaN, unbounded gains, and automation browsers would throw on.
 *
 * Exits non-zero on any failed check.
 */
import type { AnimationCue, PlayerView } from "@repo/game";
import type { AudioDirectorState, FoleyId, StingerId } from "../src/lib/contracts.ts";

// Svelte runes only exist inside the compiler; the audio modules use `$state` as plain reactive fields.
(globalThis as Record<string, unknown>).$state = <T>(value: T) => value;

const game = await import("@repo/game");
const { deriveDirectorState, idleDirectorState } = await import("../src/lib/audio/director.ts");
const arranger = await import("../src/lib/audio/arranger.ts");
const theory = await import("../src/lib/audio/theory.ts");
const { INSTRUMENT_IDS, playInstrument } = await import("../src/lib/audio/instruments.ts");
const { FOLEY_IDS, renderFoley } = await import("../src/lib/audio/foley.ts");
const { STINGER_IDS, composeStinger, renderStinger, stingerKey } = await import("../src/lib/audio/stingers.ts");
const { cueSounds, CueGate } = await import("../src/lib/audio/cues.ts");
const { FilmScore, SCHEDULE_AHEAD, TICK_MS } = await import("../src/lib/audio/score.ts");
const { makeHallImpulse, makeTapeCurve } = await import("../src/lib/audio/engine.ts");

type StemId = (typeof arranger.STEMS)[number];

/* -------------------------------------------------------------------------- */
/* Check harness                                                              */
/* -------------------------------------------------------------------------- */

let passed = 0;
const failures: string[] = [];

function check(name: string, ok: boolean, detail = "") {
  if (ok) passed++;
  else failures.push(detail ? `${name} — ${detail}` : name);
}

function section(title: string) {
  console.log(`\n▌ ${title}`);
}

const fmt = (n: number, digits = 2) => n.toFixed(digits);

/* -------------------------------------------------------------------------- */
/* Recording AudioContext                                                     */
/* -------------------------------------------------------------------------- */

const SAMPLE_RATE = 48000;
const NYQUIST = SAMPLE_RATE / 2;

class MockParam {
  private current: number;
  /** Values the code actually asked for; the constructor default only counts when nothing else was ever set. */
  values: number[] = [];
  constructor(
    readonly rec: Recorder,
    readonly owner: MockNode,
    readonly name: string,
    readonly initial: number,
  ) {
    this.current = initial;
  }
  get value() {
    return this.current;
  }
  set value(v: number) {
    this.val(v, "value");
    this.current = v;
  }
  private time(t: number, op: string) {
    if (!Number.isFinite(t) || t < 0) this.rec.issue(`${this.owner.kind}.${this.name}.${op} at invalid time ${t}`);
  }
  private val(v: number, op: string) {
    if (!Number.isFinite(v)) this.rec.issue(`${this.owner.kind}.${this.name}.${op} non-finite value ${v}`);
    this.values.push(v);
  }
  setValueAtTime(v: number, t: number) {
    this.val(v, "setValueAtTime");
    this.time(t, "setValueAtTime");
    return this;
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.val(v, "linearRamp");
    this.time(t, "linearRamp");
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.val(v, "exponentialRamp");
    this.time(t, "exponentialRamp");
    if (!(v > 0)) this.rec.issue(`${this.owner.kind}.${this.name}.exponentialRamp to non-positive ${v} (throws in browsers)`);
    return this;
  }
  setTargetAtTime(v: number, t: number, tc: number) {
    this.val(v, "setTargetAtTime");
    this.time(t, "setTargetAtTime");
    if (!(tc > 0) || !Number.isFinite(tc)) this.rec.issue(`${this.owner.kind}.${this.name}.setTargetAtTime bad time constant ${tc}`);
    return this;
  }
  cancelScheduledValues(t: number) {
    this.time(t, "cancel");
    return this;
  }
}

class MockNode {
  outputs: (MockNode | MockParam)[] = [];
  params: MockParam[] = [];
  started: number | null = null;
  stopped: number | null = null;
  loop = false;
  buffer: MockBuffer | null = null;
  type = "";
  constructor(
    readonly rec: Recorder,
    readonly kind: string,
  ) {
    rec.nodes.push(this);
  }
  param(name: string, initial: number) {
    const p = new MockParam(this.rec, this, name, initial);
    this.params.push(p);
    return p;
  }
  connect<T extends MockNode | MockParam>(dest: T): T {
    if (!dest) this.rec.issue(`${this.kind}.connect to undefined`);
    this.outputs.push(dest);
    return dest;
  }
  disconnect() {}
  start(t = 0) {
    if (!Number.isFinite(t) || t < 0) this.rec.issue(`${this.kind}.start invalid ${t}`);
    this.started = t;
    this.rec.starts.push({ node: this, t, at: this.rec.ctx.currentTime });
  }
  stop(t = 0) {
    if (!Number.isFinite(t)) this.rec.issue(`${this.kind}.stop invalid ${t}`);
    this.stopped = t;
  }
}

class MockBuffer {
  readonly duration: number;
  private channels: Float32Array[];
  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.duration = length / sampleRate;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(ch: number) {
    return this.channels[ch]!;
  }
}

class Recorder {
  nodes: MockNode[] = [];
  starts: { node: MockNode; t: number; at: number }[] = [];
  issues: string[] = [];
  ctx: MockContext;
  constructor() {
    this.ctx = new MockContext(this);
  }
  issue(msg: string) {
    if (this.issues.length < 50) this.issues.push(msg);
  }
}

class MockContext {
  sampleRate = SAMPLE_RATE;
  currentTime = 0;
  state = "running";
  destination: MockNode;
  constructor(readonly rec: Recorder) {
    this.destination = new MockNode(rec, "destination");
  }
  createGain() {
    const n = new MockNode(this.rec, "gain");
    (n as unknown as { gain: MockParam }).gain = n.param("gain", 1);
    return n;
  }
  createOscillator() {
    const n = new MockNode(this.rec, "oscillator");
    Object.assign(n, { frequency: n.param("frequency", 440), detune: n.param("detune", 0) });
    return n;
  }
  createBufferSource() {
    const n = new MockNode(this.rec, "buffer-source");
    Object.assign(n, { playbackRate: n.param("playbackRate", 1) });
    return n;
  }
  createBiquadFilter() {
    const n = new MockNode(this.rec, "biquad");
    Object.assign(n, { frequency: n.param("frequency", 350), Q: n.param("Q", 1), gain: n.param("gain", 0) });
    return n;
  }
  createStereoPanner() {
    const n = new MockNode(this.rec, "panner");
    Object.assign(n, { pan: n.param("pan", 0) });
    return n;
  }
  createAnalyser() {
    const n = new MockNode(this.rec, "analyser");
    Object.assign(n, { fftSize: 2048, getFloatTimeDomainData: (a: Float32Array) => a.fill(0) });
    return n;
  }
  createConvolver() {
    return new MockNode(this.rec, "convolver");
  }
  createBuffer(ch: number, len: number, rate: number) {
    return new MockBuffer(ch, len, rate);
  }
}

function mockNoise(rec: Recorder) {
  const make = () => {
    const b = rec.ctx.createBuffer(2, SAMPLE_RATE, SAMPLE_RATE);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return b;
  };
  return { white: make(), pink: make(), brown: make() };
}

function mockVoice(rec: Recorder) {
  const out = rec.ctx.createGain();
  const send = rec.ctx.createGain();
  return {
    voice: { ctx: rec.ctx, noise: mockNoise(rec), out, send } as unknown as import("../src/lib/audio/instruments.ts").Voice,
    out,
  };
}

/** Max gain a parameter ever reaches, from its initial value and every automation target. */
function paramMax(p: MockParam): number {
  return p.values.length ? Math.max(...p.values.map(Math.abs)) : Math.abs(p.initial);
}

/** Worst-case coherent amplitude a source can deliver into `target`, multiplying gains along every path. Peaks are
 * summed only across sources sounding at the same moment, so a 36-crack paper tear is not scored as one chord. */
function pathGain(node: MockNode, target: MockNode, seen = new Set<MockNode>()): number {
  if (node === target) return 1;
  if (seen.has(node)) return 0;
  seen.add(node);
  let own = 1;
  if (node.kind === "gain") own = paramMax((node as unknown as { gain: MockParam }).gain);
  if (node.kind === "biquad" && node.type === "peaking") own = Math.pow(10, paramMax((node as unknown as { gain: MockParam }).gain) / 20);
  let total = 0;
  for (const out of node.outputs) if (out instanceof MockNode) total += pathGain(out, target, new Set(seen));
  return own * total;
}

type DspReport = { nodes: number; peak: number; blend: number; issues: string[] };

/** Static analysis of everything a render created: automation validity, source lifetimes, frequency range, peak gain. */
function analyse(rec: Recorder, out: MockNode): DspReport {
  const issues = [...rec.issues];
  let peak = 0;
  const voices: { start: number; end: number; gain: number }[] = [];
  for (const n of rec.nodes) {
    if (n.kind === "oscillator") {
      const freq = (n as unknown as { frequency: MockParam }).frequency;
      for (const f of freq.values) if (!(f > 0 && f < NYQUIST)) issues.push(`oscillator frequency ${f} outside (0, Nyquist)`);
      if (n.started !== null && (n.stopped === null || n.stopped <= n.started)) issues.push("oscillator started without a later stop (leak)");
    }
    if (n.kind === "buffer-source" && n.started !== null && n.loop && n.stopped === null) issues.push("looping buffer source never stops (leak)");
    if (n.kind === "biquad") {
      const freq = (n as unknown as { frequency: MockParam }).frequency;
      for (const f of freq.values) if (!(f > 0 && f < NYQUIST)) issues.push(`filter frequency ${f} outside (0, Nyquist)`);
    }
    const modulator = n.outputs.some((o) => o instanceof MockParam);
    if (n.kind === "gain" && !modulator) {
      const g = paramMax((n as unknown as { gain: MockParam }).gain);
      if (g > 1.25) issues.push(`audio-path gain reaches ${fmt(g)}`);
    }
    if ((n.kind === "oscillator" || n.kind === "buffer-source") && n.started !== null && !modulator) {
      const end = n.stopped ?? n.started + (n.buffer ? n.buffer.duration / paramMax((n as unknown as { playbackRate: MockParam }).playbackRate) : 0);
      voices.push({ start: n.started, end, gain: pathGain(n, out) });
    }
  }
  // `peak` adds every concurrent source in phase (the worst case, right for one note's partials); `blend` adds
  // concurrent sources by power, which is how separate notes, strokes and noise bursts actually combine.
  let blend = 0;
  for (const v of voices) {
    const live = voices.filter((o) => o.start <= v.start && v.start < o.end);
    peak = Math.max(peak, live.reduce((acc, o) => acc + o.gain, 0));
    blend = Math.max(blend, Math.sqrt(live.reduce((acc, o) => acc + o.gain * o.gain, 0)));
  }
  return { nodes: rec.nodes.length, peak, blend, issues };
}

/* -------------------------------------------------------------------------- */
/* 1. Director                                                                */
/* -------------------------------------------------------------------------- */

section("Director — milestone campaigns");

const MILESTONES = [
  { id: "prologue-play", act: "act1-espionage", medusa: false, finale: false },
  { id: "march-medusa", act: "act2-medusa", medusa: true, finale: false },
  { id: "may-morris", act: "act2-morris", medusa: true, finale: false },
  { id: "september-pearl", act: "act3-pearl", medusa: true, finale: false },
  { id: "december-cia", act: "act3-finale", medusa: true, finale: true },
] as const;

function crisisOf(view: PlayerView): PlayerView {
  const v = structuredClone(view);
  const g = v.game!;
  g.threatLevelIndex = 5;
  const cities = Object.values(g.cities);
  cities.slice(0, 5).forEach((c, i) => {
    c.agents = 3;
    c.incidents = i < 3 ? 1 : 0;
    c.outbreaks = i < 2 ? 1 : 0;
    c.pursuit = i === 0;
  });
  g.satellites = ["europe", "asia"] as typeof g.satellites;
  g.pendingTop = { t: "escalation", step: "increase", escalationsLeft: 1 } as typeof g.pendingTop;
  return v;
}

const baselines: { id: string; tension: number }[] = [];
for (const m of MILESTONES) {
  const started = performance.now();
  const session = game.createMilestoneScenario(m.id, { playerCount: 3, seed: 7 });
  const world = session.state.world;
  const viewer = world.table.seats[0]!.player;
  const view = game.viewFor(world, viewer);
  const phase = view.phase;
  const state = deriveDirectorState(view, phase);
  const crisis = deriveDirectorState(crisisOf(view), phase);
  const infiltrating = structuredClone(view);
  const seat = infiltrating.game!.seats[0]!;
  infiltrating.game!.players[seat].infiltration = { site: "langley", room: "lg-entrance" } as never;
  const stealth = deriveDirectorState(infiltrating, phase);
  const story = deriveDirectorState(view, phase, { storySpeaker: "sabik", dramaticSilence: true, voiceDucking: true });
  const ms = performance.now() - started;

  console.log(
    `  ${m.id.padEnd(16)} month ${String(state.month).padStart(2)} ${state.act.padEnd(15)} phase ${phase.padEnd(16)} tension ${fmt(state.tension)} → crisis ${fmt(crisis.tension)}  medusa=${state.medusaActive} finale=${state.finaleMode} (${Math.round(ms)} ms)`,
  );
  check(`${m.id}: act`, state.act === m.act, `got ${state.act}`);
  check(`${m.id}: in game`, state.inGame);
  check(`${m.id}: medusaActive`, state.medusaActive === m.medusa, `got ${state.medusaActive}`);
  check(`${m.id}: finaleMode`, state.finaleMode === m.finale);
  check(`${m.id}: tension in range`, state.tension >= 0 && state.tension <= 1);
  check(`${m.id}: crisis raises tension`, crisis.tension > state.tension + 0.3, `${fmt(state.tension)} → ${fmt(crisis.tension)}`);
  check(`${m.id}: crisis is severe`, crisis.tension >= 0.75, fmt(crisis.tension));
  check(`${m.id}: crisis flags escalation`, crisis.escalationActive && crisis.threatPhase);
  check(`${m.id}: infiltration detected`, stealth.infiltrationActive && !state.infiltrationActive);
  check(
    `${m.id}: story options pass through`,
    story.storySpeaker === "sabik" && story.dramaticSilence && story.voiceDucking && !state.dramaticSilence,
  );
  baselines.push({ id: m.id, tension: state.tension });
}
check(
  "December baseline sits above the Prologue baseline",
  baselines.at(-1)!.tension > baselines[0]!.tension,
  baselines.map((b) => `${b.id}=${fmt(b.tension)}`).join(" "),
);
{
  const lobby = game.createMilestoneScenario("lobby", { playerCount: 3, seed: 7 });
  const view = game.viewFor(lobby.state.world, lobby.state.world.table.seats[0]!.player);
  const state = deriveDirectorState(view, view.phase);
  check("lobby is calm and out of game", !state.inGame && state.tension === 0, `${state.inGame} ${state.tension}`);
}
{
  const months = [0, 2, 3, 4, 5, 8, 9, 11, 12].map((m) => `${m}:${idleDirectorState(m).act}`);
  console.log(`  month → act  ${months.join("  ")}`);
}

/* -------------------------------------------------------------------------- */
/* 2. Arranger — five stems                                                   */
/* -------------------------------------------------------------------------- */

section("Arranger — five stems, progressions, leitmotifs");

function stateWith(patch: Partial<AudioDirectorState>): AudioDirectorState {
  return { ...idleDirectorState(1), inGame: true, ...patch };
}

type Fingerprint = {
  name: string;
  bars: ReturnType<typeof arranger.planBar>[];
  onsetsPerBar: number;
  notesPerBeat: number;
  instruments: Set<string>;
  energy: number;
  centroid: number;
  tempo: number;
  meters: Set<number>;
  grooves: Set<string>;
  motifs: Set<string | null>;
  levels: Record<StemId, number>;
};

const NOMINAL_HZ: Partial<Record<string, number>> = {
  "brush-sweep": 4200,
  "brush-tap": 3000,
  ride: 5500,
  hat: 7500,
  rim: 1750,
  snare: 900,
  tick: 4200,
  heartbeat: 70,
  room: 250,
};

function fingerprint(name: string, state: AudioDirectorState, bars = 8): Fingerprint {
  const plans: ReturnType<typeof arranger.planBar>[] = [];
  let phrase: ReturnType<typeof arranger.planPhrase> | null = null;
  let barInPhrase = arranger.PHRASE_BARS;
  let phraseIndex = 0;
  for (let i = 0; i < bars; i++) {
    if (barInPhrase >= arranger.PHRASE_BARS) {
      phrase = arranger.planPhrase(state, phraseIndex++, phrase);
      barInPhrase = 0;
    }
    plans.push(
      arranger.planBar({ state, phrase: phrase!, barInPhrase, barIndex: i, previousGroove: plans.at(-1)?.groove ?? null }),
    );
    barInPhrase++;
  }
  let onsets = 0;
  let beats = 0;
  let energy = 0;
  let weighted = 0;
  const instruments = new Set<string>();
  for (const bar of plans) {
    beats += bar.meter;
    const times = new Set<string>();
    for (const ev of bar.events) {
      times.add(ev.beat.toFixed(3));
      instruments.add(ev.instrument);
      const e = ev.vel * bar.levels[ev.stem] * Math.min(ev.dur, 2);
      const hz = NOMINAL_HZ[ev.instrument] ?? theory.midiToFreq(ev.midi);
      energy += e;
      weighted += e * Math.log2(hz);
    }
    onsets += times.size;
  }
  const last = plans.at(-1)!;
  return {
    name,
    bars: plans,
    onsetsPerBar: onsets / plans.length,
    notesPerBeat: plans.reduce((s, b) => s + b.events.length, 0) / beats,
    instruments,
    energy: energy / plans.length,
    centroid: energy > 0 ? Math.pow(2, weighted / energy) : 0,
    tempo: last.tempo,
    meters: new Set(plans.map((b) => b.meter)),
    grooves: new Set(plans.map((b) => b.groove)),
    motifs: new Set(plans.map((b) => b.motif)),
    levels: last.levels,
  };
}

const SCENES = {
  calm: fingerprint("calm (act I, t=0.1)", stateWith({ act: "act1-espionage", tension: 0.1 })),
  mid: fingerprint("mid (act I, t=0.5)", stateWith({ act: "act1-espionage", tension: 0.5 })),
  crisis: fingerprint("crisis (act I, t=0.9)", stateWith({ act: "act1-espionage", tension: 0.9, medusaActive: false })),
  morrisCrisis: fingerprint("crisis (Morris, t=0.9)", stateWith({ act: "act2-morris", month: 6, tension: 0.9, medusaActive: true })),
  medusa: fingerprint("MEDUSA (Mar, t=0.3)", stateWith({ act: "act2-medusa", month: 3, tension: 0.3, medusaActive: true })),
  stealth: fingerprint("infiltration stealth", stateWith({ act: "act2-morris", month: 6, tension: 0.6, infiltrationActive: true })),
  silence: fingerprint("dramatic near-silence", stateWith({ act: "act3-pearl", month: 11, tension: 0.8, dramaticSilence: true })),
  finale: fingerprint("December finale", stateWith({ act: "act3-finale", month: 12, tension: 0.7, finaleMode: true, medusaActive: true })),
  lobby: fingerprint("lobby", idleDirectorState(0)),
};

console.log("  scene                    groove      tempo meter onsets/bar notes/beat  energy  centroid  stems bed/pul/har/lei/ten");
for (const f of Object.values(SCENES)) {
  const lv = arranger.STEMS.map((s) => fmt(f.levels[s])).join("/");
  console.log(
    `  ${f.name.padEnd(24)} ${[...f.grooves].join(",").padEnd(11)} ${String(f.tempo).padStart(5)} ${[...f.meters].join(",").padStart(5)} ${fmt(f.onsetsPerBar, 1).padStart(10)} ${fmt(f.notesPerBeat, 1).padStart(10)} ${fmt(f.energy).padStart(7)} ${String(Math.round(f.centroid)).padStart(7)} Hz  ${lv}`,
  );
}

for (const f of Object.values(SCENES)) {
  for (const bar of f.bars) {
    for (const ev of bar.events) {
      const bad =
        !(ev.beat >= 0 && ev.beat < bar.meter) ||
        !(ev.dur > 0) ||
        !Number.isFinite(ev.midi) ||
        ev.midi < 0 ||
        ev.midi > 127 ||
        !(ev.vel >= 0 && ev.vel <= 1);
      if (bad) {
        check(`${f.name}: event bounds`, false, JSON.stringify(ev));
        break;
      }
    }
    for (const stem of arranger.STEMS) {
      const l = bar.levels[stem];
      if (!(l >= 0 && l <= 1)) check(`${f.name}: stem level ${stem}`, false, String(l));
    }
  }
}
check("every scene's events stay inside their bar", failures.every((f) => !f.includes("event bounds")));

const { calm, crisis, stealth, silence, morrisCrisis, medusa, finale, lobby, mid } = SCENES;
check("calm grooves as cool-jazz swing", calm.grooves.has("swing") && calm.instruments.has("bass") && calm.instruments.has("brush-sweep") && calm.instruments.has("vibraphone"));
check("calm swings its eighths", calm.bars.every((b) => b.swing > 0.55));
check("mid tension tightens into a straight pulse", mid.grooves.has("pulse") && mid.bars.every((b) => b.swing === 0.5));
check("crisis drives harder than calm (onsets)", crisis.onsetsPerBar > calm.onsetsPerBar * 1.4, `${fmt(crisis.onsetsPerBar)} vs ${fmt(calm.onsetsPerBar)}`);
check("crisis is denser than calm (notes/beat)", crisis.notesPerBeat > calm.notesPerBeat * 1.4);
check("crisis tempo is faster than calm", crisis.tempo > calm.tempo);
check("crisis carries more energy than calm", crisis.energy > calm.energy * 1.3, `${fmt(crisis.energy)} vs ${fmt(calm.energy)}`);
check("crisis adds timpani, snare and brass", ["timpani", "snare", "brass"].every((i) => crisis.instruments.has(i)));
check("crisis tension stem is loud", crisis.levels.tension > 0.7 && calm.levels.tension < 0.2);
check("Morris crisis goes to 5/4", morrisCrisis.meters.has(5));
check("Morris drives on harpsichord", morrisCrisis.instruments.has("harpsichord"));
check("MEDUSA weaves glass harmonics", medusa.instruments.has("glass") && !calm.instruments.has("glass"));
check("MEDUSA comps on Rhodes", medusa.instruments.has("rhodes"));
check("stealth keeps the chronometer and pizzicato bass", stealth.instruments.has("tick") && stealth.instruments.has("bass-pizz"));
check("stealth strips brass, ride and snare", !["brass", "brass-swell", "ride", "snare"].some((i) => stealth.instruments.has(i)));
check("stealth is quieter than calm", stealth.energy < calm.energy, `${fmt(stealth.energy)} vs ${fmt(calm.energy)}`);
check("near-silence is only room tone and heartbeat", [...silence.instruments].every((i) => i === "room" || i === "heartbeat"));
check("near-silence carries under a quarter of calm's energy", silence.energy < calm.energy * 0.25, `${fmt(silence.energy)} vs ${fmt(calm.energy)}`);
check("near-silence mutes harmony and leitmotif", silence.levels.harmony === 0 && silence.levels.leitmotif === 0);
check("finale ticks relentlessly", finale.instruments.has("tick") && finale.grooves.has("finale"));
check("lobby stays gentle", lobby.grooves.has("lobby") && lobby.levels.tension === 0);
check(
  "spectral centroids are distinct across calm / crisis / stealth / silence",
  new Set([calm, crisis, stealth, silence].map((f) => Math.round(f.centroid / 25))).size === 4,
  [calm, crisis, stealth, silence].map((f) => Math.round(f.centroid)).join(" "),
);

const SPEAKER_INSTRUMENT = { cooper: "trumpet", morris: "harpsichord", sabik: "cello" } as const;
for (const [speaker, instrument] of Object.entries(SPEAKER_INSTRUMENT)) {
  for (const base of [calm, stealth]) {
    const f = fingerprint(
      `${speaker} over ${base.name}`,
      { ...(base === calm ? stateWith({ act: "act1-espionage", tension: 0.1 }) : stateWith({ act: "act2-morris", month: 6, tension: 0.6, infiltrationActive: true })), storySpeaker: speaker as "cooper" },
      4,
    );
    check(`${speaker} takes the leitmotif (${base === calm ? "calm" : "stealth"})`, f.motifs.size === 1 && f.motifs.has(speaker), [...f.motifs].join(","));
    check(`${speaker} plays on ${instrument}`, f.bars.some((b) => b.events.some((e) => e.stem === "leitmotif" && e.instrument === instrument)));
  }
}

for (const [id, motif] of Object.entries(theory.MOTIFS)) {
  const ok = motif.bars.length === 4 && motif.bars.every((bar) => bar.every((n) => n.beat >= 0 && n.beat + n.dur <= 4 + 1e-6 && n.vel > 0 && n.vel <= 1));
  check(`motif ${id} is a well-formed 4-bar phrase`, ok);
}
const sabikIntervals = theory.MOTIFS.sabik.bars.flat().map((n) => n.pitch);
check("Sabik's lament uses the minor second and the augmented second", sabikIntervals.includes(1) && sabikIntervals.includes(4) && sabikIntervals.includes(8) && sabikIntervals.includes(7));

for (const [act, score] of Object.entries(theory.ACT_SCORES)) {
  const ok = score.phrases.every((p) => p.length === arranger.PHRASE_BARS);
  check(`${act} phrases are four bars`, ok);
  const cadences = score.phrases.filter((p) => p.at(-1)!.quality === "7b9" || p.at(-1)!.quality === "dim7" || p.at(-1)!.quality === "m6" || p.at(-1)!.quality === "maj7");
  check(`${act} phrases end on a cadence`, cadences.length === score.phrases.length);
}
check("each act sits in its own key", new Set(Object.values(theory.ACT_SCORES).map((s) => s.root % 12)).size === 5);
check(
  "walking bass lands on the chord root every downbeat",
  calm.bars.every((b) => {
    const first = b.events.find((e) => e.instrument === "bass" && e.beat === 0);
    return first !== undefined && (first.midi - (b.keyRoot + b.chord.degree)) % 12 === 0;
  }),
);
{
  const hover = (t: number, prev: Parameters<typeof arranger.chooseGroove>[1]) => arranger.chooseGroove(stateWith({ tension: t }), prev);
  check("groove hysteresis holds pulse just under the line", hover(0.36, "pulse") === "pulse" && hover(0.36, "swing") === "swing");
  check("groove hysteresis holds drive just under the line", hover(0.63, "drive") === "drive" && hover(0.63, "pulse") === "pulse");
}

/* -------------------------------------------------------------------------- */
/* 3. Scheduler on a jittery clock                                            */
/* -------------------------------------------------------------------------- */

section("Scheduler — lookahead on a simulated clock");

function mockGraph(rec: Recorder) {
  const g = (kind: string) => {
    const n = rec.ctx.createGain();
    (n as MockNode & { label: string }).label = kind;
    return n;
  };
  return {
    ctx: rec.ctx,
    master: g("master"),
    music: g("music"),
    voiceDuck: g("voiceDuck"),
    duckFilter: rec.ctx.createBiquadFilter(),
    momentDuck: g("momentDuck"),
    stingers: g("stingers"),
    sfx: g("sfx"),
    voice: g("voice"),
    reverb: g("reverb"),
    noise: mockNoise(rec),
  } as unknown as import("../src/lib/audio/engine.ts").AudioGraph;
}

{
  const rec = new Recorder();
  const score = new FilmScore();
  const calmState = stateWith({ act: "act1-espionage", tension: 0.1 });
  score.update(calmState);
  score.attach(mockGraph(rec));
  let maxAhead = 0;
  let late = 0;
  let worstTickNodes = 0;
  const barsSeen = new Set<number>();
  const SIM = 32;
  while (rec.ctx.currentTime < SIM) {
    rec.ctx.currentTime += (TICK_MS + (Math.random() * 2 - 1) * 20) / 1000;
    const before = rec.starts.length;
    const nodesBefore = rec.nodes.length;
    score.tick();
    for (const s of rec.starts.slice(before)) {
      maxAhead = Math.max(maxAhead, s.t - s.at);
      if (s.t < s.at - 1e-9) late++;
    }
    worstTickNodes = Math.max(worstTickNodes, rec.nodes.length - nodesBefore);
    const bar = score.getTelemetry().bar;
    if (bar) barsSeen.add(bar.index);
  }
  const plan = arranger.planBar({ state: calmState, phrase: arranger.planPhrase(calmState, 0, null), barInPhrase: 0, barIndex: 0, previousGroove: null });
  const expectedBars = SIM / arranger.barSeconds(plan);
  console.log(
    `  ${SIM}s at ${plan.tempo} bpm: ${barsSeen.size} bars (expected ≈${fmt(expectedBars, 1)}), max lookahead ${Math.round(maxAhead * 1000)} ms, late notes ${late}, worst tick ${worstTickNodes} nodes`,
  );
  check("scheduler stays inside its 120 ms window", maxAhead <= SCHEDULE_AHEAD + 1e-6, `${maxAhead}`);
  check("scheduler never commits a note in the past", late === 0);
  check("scheduler keeps bar count in step with the clock", Math.abs(barsSeen.size - expectedBars) <= 1.5, `${barsSeen.size} vs ${fmt(expectedBars)}`);
  const report = analyse(rec, rec.nodes[0]!);
  check("32 s of score render with valid automation", report.issues.length === 0, report.issues.slice(0, 3).join("; "));

  score.update({ ...calmState, storySpeaker: "sabik" });
  check("story speaker recasts the current bar's leitmotif at once", score.getTelemetry().bar?.motif === "sabik", String(score.getTelemetry().bar?.motif));
  score.update({ ...calmState, storySpeaker: "sabik", dramaticSilence: true });
  const t = score.getTelemetry().stems;
  check("dramatic silence drops harmony and leitmotif targets immediately", t.harmony.target === 0 && t.leitmotif.target === 0 && t.bed.target <= 0.2);
  for (let i = 0; i < 200; i++) {
    rec.ctx.currentTime += 0.025;
    score.tick();
  }
  check("near-silence bars play the heartbeat groove", score.getTelemetry().bar?.groove === "silence");

  const startsBefore = rec.starts.length;
  rec.ctx.currentTime += 6;
  score.tick();
  const burst = rec.starts.length - startsBefore;
  check("a stalled clock resyncs instead of replaying stale bars", burst < 80, `${burst} sources in one tick`);
}

{
  const nodesPerBar: string[] = [];
  for (const [name, state] of [
    ["calm", stateWith({ act: "act1-espionage", tension: 0.1 })],
    ["crisis", stateWith({ act: "act2-morris", month: 6, tension: 0.95, medusaActive: true, escalationActive: true, coverCritical: true })],
    ["finale", stateWith({ act: "act3-finale", month: 12, tension: 0.9, finaleMode: true, medusaActive: true })],
  ] as const) {
    const rec = new Recorder();
    const score = new FilmScore();
    score.update(state);
    score.attach(mockGraph(rec));
    while (rec.ctx.currentTime < 16) {
      rec.ctx.currentTime += 0.025;
      score.tick();
    }
    const bars = (score.getTelemetry().bar?.index ?? 0) + 1;
    const perBar = rec.nodes.length / bars;
    nodesPerBar.push(`${name} ${Math.round(perBar)}`);
    check(`${name}: node churn per bar stays within budget`, perBar < 1400, `${Math.round(perBar)} nodes/bar`);
    const report = analyse(rec, rec.nodes[0]!);
    check(`${name}: score render automation valid`, report.issues.length === 0, report.issues.slice(0, 3).join("; "));
  }
  console.log(`  Web Audio nodes created per bar: ${nodesPerBar.join(", ")}`);
}

/* -------------------------------------------------------------------------- */
/* 4. DSP sanity — instruments, foley, stingers                               */
/* -------------------------------------------------------------------------- */

section("DSP — every instrument, foley and stinger");

{
  let worst = { id: "", peak: 0 };
  for (const id of INSTRUMENT_IDS) {
    for (const [midi, vel, dur] of [[28, 1, 0.3], [52, 0.6, 1.2], [76, 1, 2.5], [100, 0.3, 0.05]] as const) {
      const rec = new Recorder();
      const { voice, out } = mockVoice(rec);
      rec.ctx.currentTime = 1;
      playInstrument(id, voice, 1.01, { midi, dur, vel });
      const r = analyse(rec, out);
      check(`instrument ${id} @${midi}`, r.issues.length === 0, r.issues.slice(0, 2).join("; "));
      check(`instrument ${id} @${midi} makes sound`, r.peak > 0);
      check(`instrument ${id} @${midi} bounded`, r.peak <= 2, fmt(r.peak));
      if (r.peak > worst.peak) worst = { id: `${id}@${midi}`, peak: r.peak };
    }
  }
  console.log(`  ${INSTRUMENT_IDS.length} instruments × 4 registers; loudest worst-case coherent sum ${fmt(worst.peak)} (${worst.id})`);
}

{
  let worst = { id: "", peak: 0 };
  for (const id of FOLEY_IDS) {
    for (const k of [0.3, 1, 1.5]) {
      const rec = new Recorder();
      const { voice, out } = mockVoice(rec);
      renderFoley(id, voice, 0.01, k);
      const r = analyse(rec, out);
      check(`foley ${id} ×${k}`, r.issues.length === 0, r.issues.slice(0, 2).join("; "));
      check(`foley ${id} ×${k} makes sound`, r.peak > 0);
      if (k === 1) check(`foley ${id} level bounded at full intensity`, r.blend <= 1.2, fmt(r.blend));
      if (r.blend > worst.peak) worst = { id: `${id}×${k}`, peak: r.blend };
    }
  }
  const tear = new Recorder();
  renderFoley("paper-tear", mockVoice(tear).voice, 0, 1);
  const tearBursts = tear.starts.length;
  check("paper tear is jagged (many fibre cracks)", tearBursts >= 25, String(tearBursts));
  console.log(`  ${FOLEY_IDS.length} foley sounds × 3 intensities; paper tear ${tearBursts} fibre bursts; loudest ${fmt(worst.peak)} (${worst.id})`);
}

{
  const roots = Object.values(theory.ACT_SCORES).map((s) => s.root);
  let loudest = { id: "", peak: 0 };
  for (const id of STINGER_IDS) {
    for (const root of roots) {
      const rec = new Recorder();
      const music = mockVoice(rec);
      const sfx = mockVoice(rec);
      const score = renderStinger(music.voice, sfx.voice, id, root, 0.02);
      const r = analyse(rec, music.out);
      check(`stinger ${id} in ${theory.noteName(root)}`, r.issues.length === 0, r.issues.slice(0, 2).join("; "));
      check(`stinger ${id} has a sensible dip`, score.duck.db > 0 && score.duck.db <= 18 && score.duck.hold > 0);
      check(`stinger ${id} in ${theory.noteName(root)} level bounded`, r.blend > 0 && r.blend <= 1.2, fmt(r.blend));
      if (r.blend > loudest.peak) loudest = { id: `${id} in ${theory.noteName(root)}`, peak: r.blend };
    }
    const a = composeStinger(id, 40).steps;
    const b = composeStinger(id, 41).steps;
    const transposes = a.every((s, i) => {
      const o = b[i]!;
      if ("foley" in s || "foley" in o) return "foley" in s && "foley" in o;
      const pitched = !["ride", "rim", "snare", "heartbeat", "tick", "hat", "brush-tap", "brush-sweep", "room"].includes(s.instrument);
      return !pitched || o.midi - s.midi === 1;
    });
    check(`stinger ${id} is written relative to the score key`, transposes);
  }
  check("stinger key keeps the pitch class", roots.every((r) => stingerKey(r) % 12 === r % 12 && stingerKey(r + 24) === stingerKey(r)));
  const lengths = STINGER_IDS.map((id) => {
    const steps = composeStinger(id, 40).steps;
    return `${id} ${fmt(Math.max(...steps.map((s) => s.at + ("dur" in s ? s.dur : 0.5))), 1)}s`;
  });
  console.log(`  ${STINGER_IDS.length} stingers × ${roots.length} act keys, loudest ${fmt(loudest.peak)} (${loudest.id}): ${lengths.join(", ")}`);
}

{
  const curve = makeTapeCurve();
  let monotonic = true;
  for (let i = 1; i < curve.length; i++) if (curve[i]! < curve[i - 1]!) monotonic = false;
  check("tape curve is monotonic and unity-bounded", monotonic && Math.abs(curve[0]! + 1) < 1e-6 && Math.abs(curve.at(-1)! - 1) < 1e-6);
  check("tape curve is near-linear at low level", Math.abs(curve[Math.floor(curve.length * 0.55)]! - 0.1 * 1.6 / Math.tanh(1.6)) < 0.03);
  const rec = new Recorder();
  const ir = makeHallImpulse(rec.ctx as unknown as BaseAudioContext) as unknown as MockBuffer;
  const data = ir.getChannelData(0);
  const tenth = Math.floor(data.length / 10);
  const energy = (from: number) => data.subarray(from, from + tenth).reduce((s, v) => s + v * v, 0);
  check("hall impulse is finite", data.every((v) => Number.isFinite(v)));
  check("hall impulse decays", energy(data.length - tenth) < energy(0) * 0.01, `${energy(0)} → ${energy(data.length - tenth)}`);
  check("hall impulse has discrete early reflections", data.subarray(0, Math.floor(SAMPLE_RATE * 0.018)).some((v) => Math.abs(v) > 0.05));
}

/* -------------------------------------------------------------------------- */
/* 5. Cue bridge                                                              */
/* -------------------------------------------------------------------------- */

section("Cue bridge — AnimationCue → foley & stingers");

{
  const session = game.createMilestoneScenario("prologue-play", { playerCount: 3, seed: 7 });
  const view = game.viewFor(session.state.world, session.state.world.table.seats[0]!.player);
  const CUES: AnimationCue[] = [
    { cue: "phase-change", from: "lobby", to: "setup.legacy" },
    { cue: "turn-changed", turn: 2, seat: "p1" as never },
    { cue: "box-opened", box: "0001" },
    { cue: "box-opened", box: "0003" },
    { cue: "door-opened", door: "11" as never },
    { cue: "pawn-move", seat: "p1" as never, from: "washington" as never, to: "london" as never, by: "drive" },
    { cue: "pawn-move", seat: "p1" as never, from: "washington" as never, to: "london" as never, by: "commercial-flight" },
    { cue: "team-move", team: "t1" as never, from: null, to: "london" as never, by: "drive" },
    { cue: "card-drawn", seat: "p1" as never, cards: ["a", "b"] as never },
    { cue: "threat-drawn", city: "london" as never, card: "x", effect: "agent" },
    { cue: "incident", city: "london" as never, bottomCard: "x", title: "t", detail: "d" },
    { cue: "outbreak", city: "london" as never, chain: false },
    { cue: "escalation", step: "increase", detail: "" },
    { cue: "satellite", region: "europe" as never, action: "launched" },
    { cue: "cover-scratch", seat: "p1" as never, result: "blank", source: "x" },
    { cue: "alias-burned", seat: "p1" as never, passport: "green" as never, alias: "allied" },
    { cue: "infiltration-step", seat: "p1" as never, site: "langley", room: "lg-entrance" as never, detail: "" },
    { cue: "objective-resolved", objective: "o", status: "completed", detail: "" },
    { cue: "objective-resolved", objective: "o", status: "failed", detail: "" },
    { cue: "game-ended", reason: "lost" },
  ];
  const heard = new Set<string>();
  for (const cue of CUES) {
    const sounds = cueSounds(cue, view);
    check(`cue ${cue.cue} has a sound`, sounds.length > 0);
    for (const s of sounds) {
      heard.add(`${s.kind}:${s.id}`);
      const known = s.kind === "foley" ? FOLEY_IDS.includes(s.id as FoleyId) : STINGER_IDS.includes(s.id as StingerId);
      check(`cue ${cue.cue} → ${s.id} is a known sound`, known);
    }
  }
  for (const id of ["escalation", "incident", "outbreak", "alias-burned", "satellite-launch", "box-open", "false-bottom", "objective-complete", "objective-fail", "mission-fail", "game-start"]) {
    check(`gameplay reaches stinger ${id}`, heard.has(`stinger:${id}`));
  }
  for (const id of ["foil-scratch", "door-peel", "card-deal", "card-flip", "flight-arc", "stamp-visa", "pawn-move", "van-drive", "blueprint-switch"]) {
    check(`gameplay reaches foley ${id}`, heard.has(`foley:${id}`));
  }

  const gate = new CueGate();
  const esc = cueSounds({ cue: "escalation", step: "increase", detail: "" }, view);
  const first = gate.admit([...esc, ...esc, ...esc], 10);
  const again = gate.admit(esc, 12);
  const later = gate.admit(esc, 17);
  check("an Escalation's four steps sound once", first.length === 1 && again.length === 0 && later.length === 1);
  const pieces = Array.from({ length: 30 }, () => ({ kind: "foley" as const, id: "piece-place" as const, intensity: 1, delay: 0 }));
  const thinned = gate.admit(pieces, 20);
  check("30 agents placed become a short staggered patter", thinned.length === 4 && thinned[3]!.delay > thinned[0]!.delay);
  console.log(`  ${CUES.length} cue kinds mapped → ${heard.size} distinct sounds; escalation steps deduped; 30 placements → ${thinned.length} taps`);
}

/* -------------------------------------------------------------------------- */

const total = passed + failures.length;
console.log(`\n${"─".repeat(72)}`);
if (failures.length) {
  console.log(`AUDIO AUDIT FAILED — ${failures.length} of ${total} checks failed:`);
  for (const f of failures.slice(0, 40)) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`AUDIO AUDIT PASSED — ${total} checks`);
