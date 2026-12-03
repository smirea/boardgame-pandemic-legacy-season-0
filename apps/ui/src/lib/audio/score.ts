import type { AudioDirectorState } from "../contracts.ts";
import {
  type BarPlan,
  beatSeconds,
  barSeconds,
  type NoteEvent,
  PHRASE_BARS,
  type PhrasePlan,
  planBar,
  planPhrase,
  replanLeitmotif,
  type StemId,
  STEMS,
} from "./arranger.ts";
import { idleDirectorState } from "./director.ts";
import { type AudioGraph, onAudioReady, onAudioRunningChange, setVoiceDucking } from "./engine.ts";
import { playInstrument, type Voice } from "./instruments.ts";
import { ACT_SCORES } from "./theory.ts";

/** Scheduler wake interval and how far ahead of the audio clock notes are committed. */
export const TICK_MS = 25;
export const SCHEDULE_AHEAD = 0.12;

const STEM_SENDS: Record<StemId, number> = { bed: 0.5, pulse: 0.25, harmony: 0.4, leitmotif: 0.45, tension: 0.6 };

type Stem = { gain: GainNode; send: GainNode; analyser: AnalyserNode; target: number; scratch: Float32Array<ArrayBuffer> };

type PlannedBar = { plan: BarPlan; phrase: PhrasePlan; start: number };

type Queued = { time: number; ev: NoteEvent; beat: number };

export type StemTelemetry = { target: number; gain: number; rms: number };

export type ScoreTelemetry = {
  running: boolean;
  state: AudioDirectorState;
  bar: {
    index: number;
    barInPhrase: number;
    phrase: number;
    tempo: number;
    meter: number;
    groove: BarPlan["groove"];
    chord: string;
    motif: BarPlan["motif"];
    key: number;
    beat: number;
  } | null;
  stems: Record<StemId, StemTelemetry>;
  queued: number;
  notesPerBar: number;
};

/**
 * The film score: a bar-quantized five-stem sequencer. A 25 ms timer wakes it, but every note is placed on the
 * AudioContext clock up to 120 ms ahead, so timer jitter never reaches the groove. Grooves, meter, and key change
 * on bar and phrase boundaries; stem levels crossfade across the bar; a character's leitmotif cuts in on the next beat.
 */
export class FilmScore {
  private state: AudioDirectorState = idleDirectorState();
  private graph: AudioGraph | null = null;
  private stems: Record<StemId, Stem> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private playing = false;
  private running = false;
  private nextBarTime = 0;
  private barIndex = 0;
  private barInPhrase = 0;
  private phraseIndex = 0;
  private phrase: PhrasePlan | null = null;
  private planned: PlannedBar[] = [];
  private queue: Queued[] = [];
  private unsubs: (() => void)[] = [];

  start() {
    if (this.playing) return;
    this.playing = true;
    this.unsubs.push(
      onAudioReady((g) => this.attach(g)),
      onAudioRunningChange((running) => {
        this.running = running;
        this.syncTimer();
      }),
    );
  }

  stop() {
    this.playing = false;
    for (const off of this.unsubs.splice(0)) off();
    this.syncTimer();
    if (this.stems && this.graph) {
      const t = this.graph.ctx.currentTime;
      for (const id of STEMS) this.stems[id].gain.gain.setTargetAtTime(0, t, 0.4);
    }
    this.queue = [];
    this.planned = [];
  }

  update(next: AudioDirectorState) {
    const prev = this.state;
    this.state = next;
    if (prev.voiceDucking !== next.voiceDucking) setVoiceDucking(next.voiceDucking);
    if (!this.graph || !this.stems) return;
    if (prev.storySpeaker !== next.storySpeaker) this.recastLeitmotif();
    if (prev.dramaticSilence !== next.dramaticSilence) {
      // Silence cannot wait for the barline: the room must drop out under the line that calls for it.
      const plan = planBar({
        state: next,
        phrase: this.phrase ?? planPhrase(next, 0, null),
        barInPhrase: this.barInPhrase,
        barIndex: this.barIndex,
        previousGroove: null,
      });
      this.applyLevels(plan.levels, this.graph.ctx.currentTime, next.dramaticSilence ? 0.6 : 1.2);
      if (next.dramaticSilence) this.queue = this.queue.filter((q) => q.time < this.graph!.ctx.currentTime + SCHEDULE_AHEAD);
    }
  }

  getState(): AudioDirectorState {
    return this.state;
  }

  /** The key the band is in right now, so stingers land in it rather than against it. */
  keyRoot(): number {
    return this.phrase?.keyRoot ?? ACT_SCORES[this.state.act].root;
  }

  currentChordDegree(): number {
    return this.currentBar()?.plan.chord.degree ?? 0;
  }

  getTelemetry(): ScoreTelemetry {
    const current = this.currentBar();
    const now = this.graph?.ctx.currentTime ?? 0;
    const stems = {} as Record<StemId, StemTelemetry>;
    for (const id of STEMS) {
      const stem = this.stems?.[id];
      let rms = 0;
      if (stem && this.running) {
        stem.analyser.getFloatTimeDomainData(stem.scratch);
        let sum = 0;
        for (const s of stem.scratch) sum += s * s;
        rms = Math.sqrt(sum / stem.scratch.length);
      }
      stems[id] = { target: stem?.target ?? 0, gain: stem?.gain.gain.value ?? 0, rms };
    }
    return {
      running: this.running && this.playing,
      state: this.state,
      bar: current
        ? {
            index: current.plan.index,
            barInPhrase: current.plan.barInPhrase,
            phrase: current.phrase.index,
            tempo: current.plan.tempo,
            meter: current.plan.meter,
            groove: current.plan.groove,
            chord: current.plan.chordLabel,
            motif: current.plan.motif,
            key: current.plan.keyRoot,
            beat: Math.max(0, (now - current.start) / beatSeconds(current.plan.tempo)),
          }
        : null,
      stems,
      queued: this.queue.length,
      notesPerBar: current?.plan.events.length ?? 0,
    };
  }

  /** Binds the score to a graph. `start` does this on unlock; the offline audit binds a recording graph directly. */
  attach(g: AudioGraph) {
    if (this.graph === g) return;
    this.graph = g;
    const stems = {} as Record<StemId, Stem>;
    for (const id of STEMS) {
      const gainNode = g.ctx.createGain();
      gainNode.gain.value = 0;
      const send = g.ctx.createGain();
      send.gain.value = STEM_SENDS[id];
      const analyser = g.ctx.createAnalyser();
      analyser.fftSize = 512;
      gainNode.connect(g.music);
      gainNode.connect(analyser);
      send.connect(g.reverb);
      stems[id] = { gain: gainNode, send, analyser, target: 0, scratch: new Float32Array(new ArrayBuffer(512 * 4)) };
    }
    this.stems = stems;
    setVoiceDucking(this.state.voiceDucking);
    this.syncTimer();
  }

  private syncTimer() {
    const shouldTick = this.playing && this.running && this.graph !== null;
    if (shouldTick && !this.timer) {
      this.resync();
      this.timer = setInterval(() => this.tick(), TICK_MS);
      this.tick();
    } else if (!shouldTick && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** After a pause (hidden tab, mute) the clock is wherever it is: start a fresh bar instead of replaying stale ones. */
  private resync() {
    if (!this.graph) return;
    const now = this.graph.ctx.currentTime;
    if (this.nextBarTime < now + 0.05) {
      this.nextBarTime = now + 0.08;
      this.queue = [];
      this.planned = [];
    }
  }

  /** Commits every note due before the lookahead horizon on the graph's clock. */
  tick() {
    const g = this.graph;
    if (!g || !this.stems) return;
    const now = g.ctx.currentTime;
    if (this.nextBarTime < now - 0.25) this.resync();
    const horizon = now + SCHEDULE_AHEAD;
    while (this.nextBarTime < horizon) this.planNextBar();
    let i = 0;
    while (i < this.queue.length && this.queue[i]!.time < horizon) {
      const q = this.queue[i]!;
      if (q.time >= now - 0.02) this.render(q);
      i++;
    }
    if (i > 0) this.queue.splice(0, i);
    this.planned = this.planned.filter((p) => p.start + barSeconds(p.plan) > now - 0.5);
  }

  private planNextBar() {
    const state = this.state;
    const actChanged = this.phrase !== null && this.phrase.act !== state.act;
    const stealthChanged = this.phrase !== null && this.phrase.stealth !== (state.infiltrationActive && state.inGame);
    if (this.phrase === null || this.barInPhrase >= PHRASE_BARS || actChanged || stealthChanged) {
      this.phrase = planPhrase(state, this.phraseIndex, this.phrase);
      this.phraseIndex += 1;
      this.barInPhrase = 0;
    }
    const previous = this.planned.at(-1)?.plan.groove ?? null;
    const plan = planBar({
      state,
      phrase: this.phrase,
      barInPhrase: this.barInPhrase,
      barIndex: this.barIndex,
      previousGroove: previous,
    });
    const start = this.nextBarTime;
    const beat = beatSeconds(plan.tempo);
    this.applyLevels(plan.levels, start, barSeconds(plan) / 3);
    for (const ev of plan.events) this.enqueue({ time: start + ev.beat * beat, ev, beat });
    this.planned.push({ plan, phrase: this.phrase, start });
    this.nextBarTime = start + barSeconds(plan);
    this.barIndex += 1;
    this.barInPhrase += 1;
  }

  private enqueue(q: Queued) {
    let i = this.queue.length;
    while (i > 0 && this.queue[i - 1]!.time > q.time) i--;
    this.queue.splice(i, 0, q);
  }

  private render(q: Queued) {
    const g = this.graph!;
    const stem = this.stems![q.ev.stem];
    const voice: Voice = { ctx: g.ctx, noise: g.noise, out: stem.gain, send: stem.send };
    playInstrument(q.ev.instrument, voice, q.time, { midi: q.ev.midi, dur: q.ev.dur * q.beat, vel: q.ev.vel });
  }

  private applyLevels(levels: Record<StemId, number>, at: number, timeConstant: number) {
    if (!this.stems) return;
    for (const id of STEMS) {
      const stem = this.stems[id];
      stem.target = levels[id];
      stem.gain.gain.setTargetAtTime(levels[id], at, Math.max(0.05, timeConstant));
    }
  }

  private currentBar(): PlannedBar | null {
    if (!this.graph) return this.planned.at(-1) ?? null;
    const now = this.graph.ctx.currentTime;
    for (let i = this.planned.length - 1; i >= 0; i--) {
      if (this.planned[i]!.start <= now) return this.planned[i]!;
    }
    return this.planned[0] ?? null;
  }

  private recastLeitmotif() {
    const g = this.graph;
    if (!g) return;
    const cutoff = g.ctx.currentTime + SCHEDULE_AHEAD;
    this.queue = this.queue.filter((q) => q.ev.stem !== "leitmotif" || q.time < cutoff);
    for (const bar of this.planned) {
      const beat = beatSeconds(bar.plan.tempo);
      const fromBeat = Math.max(0, Math.ceil((cutoff - bar.start) / beat));
      if (fromBeat >= bar.plan.meter) continue;
      const { motif, events } = replanLeitmotif(bar.plan, this.state, bar.phrase, fromBeat);
      bar.plan = { ...bar.plan, motif };
      for (const ev of events) this.enqueue({ time: bar.start + ev.beat * beat, ev, beat });
    }
    if (this.stems) {
      const levels = planBar({
        state: this.state,
        phrase: this.phrase ?? planPhrase(this.state, 0, null),
        barInPhrase: Math.max(0, this.barInPhrase - 1),
        barIndex: this.barIndex,
        previousGroove: this.planned.at(-1)?.plan.groove ?? null,
      }).levels;
      this.applyLevels(levels, g.ctx.currentTime, 0.25);
    }
  }
}

export const filmScore = new FilmScore();
