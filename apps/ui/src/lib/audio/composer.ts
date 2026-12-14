import { DEFAULT_AUDIO_SNAPSHOT, type AudioStateSnapshot } from "./contract.ts";
import type { Rig, SampleId } from "./engine.ts";
import { gainNode, playBuffer, vibraphone } from "./instruments.ts";
import { note } from "./recordings.ts";
import {
  availablePitchClasses,
  CHORD_TONES,
  colorChord,
  harmonicPressure,
  modeForThreat,
  nearestIn,
  PERIOD_SCORES,
  voicing,
  type Chord,
  type Mode,
} from "./theory.ts";

export type Harmony = { tonic: number; mode: Mode; chord: Chord; pcs: number[] };

export function followsBoard(s: AudioStateSnapshot) {
  return !s.confrontationDrop && !["lobby", "upkeep", "victory", "defeat", "epilogue", "confrontation"].includes(s.period);
}

export function tension(s: AudioStateSnapshot) {
  if (!followsBoard(s)) return 0;
  if (s.auditionPressure !== undefined) return s.auditionPressure;
  const scarcity = Math.max(s.agentLoad, s.diseaseLoad);
  const clock = s.turnsLeft === null ? 0 : Math.max(0, 1 - s.turnsLeft / 8);
  const spent = s.incidents + s.outbreaks;
  const pressure = (s.threatLevel - 2) * 0.09 +
    (s.agentLoad + s.diseaseLoad) * 0.12 +
    Math.min(0.16, s.primedAgentCities * 0.022 + s.primedMedusaCities * 0.04) +
    spent * 0.048 + clock * 0.32 +
    (s.minCoverLeft <= 2 ? 0.09 : 0) +
    Math.min(0.14, s.satellitesActive * 0.03 + s.pursuitCities * 0.016) +
    (s.inInfiltration ? 0.13 : 0) + (s.resolvingThreats ? 0.08 : 0);
  // Any one exhausted supply deserves the alarm even on an otherwise quiet board.
  return Math.min(1, Math.max(pressure, clock * 0.88, scarcity ** 3 * 0.92, spent / 8) +
    (s.escalationActive ? 0.36 : 0));
}

function harmony(s: AudioStateSnapshot, base: Chord, bar: number, pressure = tension(s)): Harmony {
  const score = PERIOD_SCORES[s.period];
  const color = harmonicPressure(s.threatLevel, pressure);
  const mode = modeForThreat(score.mode, color);
  const chord = colorChord(base, color, score.tonic, bar);
  return { tonic: score.tonic, mode, chord, pcs: availablePitchClasses(chord, mode, score.tonic) };
}

type Cursor = { at: number; period: AudioStateSnapshot["period"]; bar: number; section: number; chorus: number; pressure: number };
type Bar = { before: Cursor; cursor: Cursor; bpm: number; chords: Harmony[] };
type Session = {
  ctx: BaseAudioContext;
  dry: GainNode;
  send: GainNode;
  audio: AudioBuffer;
  sources: Map<AudioScheduledSourceNode, number>;
};

// Keep the shared instruments on the real context, but own the sources they start for each bar.
function barOutput(session: Session, at: number) {
  const track = <T extends AudioScheduledSourceNode>(source: T) => {
    session.sources.set(source, at);
    source.onended = () => session.sources.delete(source);
    return source;
  };
  const ctx = new Proxy(session.ctx, {
    get(target, key) {
      if (key === "createBufferSource") return () => track(target.createBufferSource());
      if (key === "createOscillator") return () => track(target.createOscillator());
      const value = Reflect.get(target, key);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return { ...session, ctx };
}

function opening(state: AudioStateSnapshot, at: number): Cursor {
  return { at, period: state.period, bar: 0, section: 0, chorus: 0, pressure: tension(state) };
}

export class Composer {
  readonly #rig: Rig;
  readonly #random: () => number;
  #state = DEFAULT_AUDIO_SNAPSHOT;
  #session?: Session;
  #timer?: ReturnType<typeof setInterval>;
  #running = false;
  #bars: Bar[] = [];
  #next = opening(this.#state, 0);
  #planned = this.#state;

  constructor(rig: Rig, opts: { random?: () => number } = {}) {
    this.#rig = rig;
    this.#random = opts.random ?? Math.random;
  }

  get running() {
    return this.#running;
  }
  get period() {
    return this.#playing()?.cursor.period ?? this.#state.period;
  }
  get bpm() {
    return this.#playing()?.bpm ?? PERIOD_SCORES[this.period].bpm;
  }

  #playing() {
    const now = this.#rig.ctx.currentTime;
    const current = this.#bars.findLast((b) => b.cursor.at <= now);
    if (!current) return;
    const elapsed = now - current.cursor.at;
    return { ...current, beat: Math.min(3, Math.floor((elapsed * current.bpm) / 60)) };
  }

  harmony() {
    const current = this.#playing();
    if (!current) return harmony(this.#state, PERIOD_SCORES[this.#state.period].form[0]!.bars[0]![0]!, 0);
    return current.chords[Math.floor((current.beat * current.chords.length) / 4)]!;
  }

  position() {
    const current = this.#playing();
    return { bar: current?.cursor.bar ?? 0, beat: current?.beat ?? 0 };
  }

  setState(next: AudioStateSnapshot) {
    const transition = this.#state.period !== next.period;
    this.#state = next;
    if (this.#session && this.#running && transition) {
      const { audio } = this.#session;
      this.#retire();
      this.#listen(audio);
    } else if (this.#session) {
      this.#mix(this.#session);
    }
  }

  #mix(session: Session) {
    const level = this.#state.confrontationDrop ? 0.065 : PERIOD_SCORES[this.#state.period].level;
    for (const bus of [session.dry, session.send]) bus.gain.setTargetAtTime(level, session.ctx.currentTime, 0.24);
  }

  #begin(audio: AudioBuffer) {
    const { ctx, music } = this.#rig;
    const dry = gainNode(ctx, 0),
      send = gainNode(ctx, 0);
    dry.connect(music.dry);
    send.connect(music.send);
    const session: Session = { ctx, dry, send, audio, sources: new Map() };
    this.#session = session;
    this.#mix(session);
    this.#next = opening(this.#state, ctx.currentTime + 0.055);
    return session;
  }

  #fill(session: Session) {
    if (session.ctx.state !== "running") return;
    const now = session.ctx.currentTime;
    const state = this.#state;
    const planned = this.#planned;
    if (planned.period !== state.period || planned.threatLevel !== state.threatLevel || tension(planned) !== tension(state)) {
      // Leave the imminent downbeat alone, then rewind pressure and form together.
      const index = this.#bars.findIndex((b) => b.cursor.at > now + 0.04);
      if (index >= 0) {
        this.#next = index === 0 ? opening(state, this.#bars[index]!.cursor.at) : this.#bars[index]!.before;
        this.#bars.length = index;
        for (const [source, at] of session.sources) if (at >= this.#next.at) source.stop();
      }
    }
    this.#planned = state;
    const current = this.#bars.findLastIndex((b) => b.cursor.at <= now);
    if (current > 0) this.#bars.splice(0, current);
    if (this.#next.at < now) this.#next = { ...this.#next, at: now + 0.04 };
    // The longest observed callback gap under 150× throttling was 16.57 s.
    while (this.#next.at < now + 18) this.#playBar(session);
  }

  #schedule = () => {
    const session = this.#session;
    if (!session || session.ctx.state !== "running") {
      clearInterval(this.#timer);
      this.#timer = undefined;
      return;
    }
    if (this.#timer !== undefined) return;
    const cue = () => this.#fill(session);
    cue();
    this.#timer = setInterval(cue, 70);
  };

  start() {
    if (this.#running) return;
    this.#running = true;
    void this.#rig.recordings.then((audio) => {
      if (!audio || !this.#running || this.#session) return;
      this.#listen(audio);
    });
  }

  #listen(audio: AudioBuffer) {
    const session = this.#begin(audio);
    session.ctx.addEventListener("statechange", this.#schedule);
    this.#schedule();
  }

  async prime(until: number) {
    const audio = await this.#rig.recordings;
    if (!audio) throw new Error("Table recordings unavailable");
    const session = this.#session ?? this.#begin(audio);
    while (this.#next.at < until) this.#playBar(session);
  }

  stop() {
    this.#running = false;
    this.#retire();
  }

  #retire() {
    clearInterval(this.#timer);
    this.#timer = undefined;
    const session = this.#session;
    this.#session = undefined;
    this.#bars = [];
    if (!session) return;
    const now = session.ctx.currentTime;
    for (const [source, at] of session.sources) source.stop(at > now || session.ctx.state !== "running" ? now : now + 0.5);
    session.ctx.removeEventListener("statechange", this.#schedule);
    for (const bus of [session.dry, session.send]) bus.gain.setTargetAtTime(0, now, 0.11);
    setTimeout(() => {
      session.dry.disconnect();
      session.send.disconnect();
    }, 550);
  }

  #playBar(session: Session) {
    const state = this.#state;
    const cursor = this.#next.period === state.period ? this.#next : opening(state, this.#next.at);
    const { at: start, bar, section: sectionIndex, chorus } = cursor;
    const out = barOutput(session, start);
    const score = PERIOD_SCORES[state.period];
    const section = score.form[sectionIndex]!;
    const push = cursor.pressure + (tension(state) - cursor.pressure) * 0.38;
    const chords = section.bars[bar]!.map((c) => harmony(state, c, bar, push));
    const chordAt = (pos: number) => chords[Math.floor((pos * chords.length) / 4)]!;
    const bpm = score.bpm + push * 7;
    const beat = 60 / bpm;
    const swing = 0.5 + (score.swing - 0.5) * 0.58;
    const at = (pos: number) => start + pos * beat + 0.012 * this.#random();
    const level = score.texture.energy;
    const variation = (chorus + sectionIndex) % 3;
    const turnaround = bar === section.bars.length - 1;
    const spare = !score.texture.drums;
    const breakBar = bar % 8 === 7 && variation === 1 && push < 0.4;
    const root = nearestIn([chordAt(0).chord.root], 40);
    const second = chordAt(2).chord;
    const fifth = (second.root + CHORD_TONES[second.q][2]!) % 12;
    const bass = (pos: number, midi: number, len: number, v: number) =>
      note(out, out.audio, "bass", at(pos), midi, len * beat, 0.37 * v, -0.08);
    const drum = (id: SampleId, pos: number, v: number, pan: number) =>
      playBuffer(out, this.#rig.samples[id], at(pos), {
        gain: v * (0.85 + this.#random() * 0.24),
        rate: 0.92 + this.#random() * 0.1,
        tone: 4800,
        pan,
        wet: 0.23,
      });

    this.#bars.push({ before: this.#next, cursor, bpm, chords });
    if (!spare || bar % 2 === 0) bass(0, root, 1.6, 1);
    if (!breakBar && !spare) {
      const mid = nearestIn([chords.length > 1 || bar % 4 === 3 ? second.root : fifth], 43);
      if (push > 0.38 || (variation === 1 && bar % 2 === 1)) bass(1 + swing, root, 0.4, 0.45);
      bass(2, mid, push > 0.5 ? 0.85 : 1.25, 0.77);
      if (turnaround || push > 0.62 || (bar % 4 === 2 && variation === 2)) {
        const next = section.bars[bar + 1] ?? score.form[(sectionIndex + 1) % score.form.length]!.bars[0]!;
        bass(3 + swing, nearestIn([next[0]!.root], 41) - 1, 0.44, 0.64);
      }

      for (const i of [0, 2]) {
        drum("brush-swish", i, 0.017 + level * 0.01, 0.24);
        drum("brush-tap", i + 1, 0.052 + push * 0.05, 0.21);
        if (push > 0.2 || level > 0.45) drum("kick-feather", i, 0.055 + push * 0.08, -0.04);
        if (push > 0.54) drum("brush-tap", i + swing, 0.04, -0.24);
      }
      if ((bar + variation) % 2 === 0 || push > 0.33) drum("rim-click", 1 + swing, 0.04 + 0.035 * push, 0.23);
      if (push > 0.65 && bar % 2) drum("rim-click", 3 + swing, 0.055, -0.22);
    }

    const punches =
      breakBar || spare
        ? [0]
        : [
            [0, 1 + swing, 3],
            [swing, 2 + swing],
            [0, 2, 3 + swing],
            [swing, 2],
          ][(bar + variation) % 4]!;
    for (const pos of punches) {
      const chord = chordAt(pos).chord;
      const when = at(pos);
      const length = pos === 0 ? 1.48 : pos >= 3 ? 0.54 : 1.03;
      const keys = voicing(chord, 60 + variation, 4);
      keys.forEach((midi, i) =>
        note(
          out,
          out.audio,
          "piano",
          when + i * 0.008,
          midi,
          beat * length + 0.125,
          (pos === 0 ? 0.136 : 0.097) * (0.88 + this.#random() * 0.24),
          -0.25 + i * 0.035,
        ),
      );
    }

    // Leave whole phrases open for the players. The brass answers the piano across the bar line.
    const signal = !spare && push > 0.42 && (bar + variation) % (push > 0.76 ? 2 : 4) === 0;
    if (signal) {
      const pitch = nearestIn([chordAt(0).chord.root], 73);
      const echo = nearestIn(chordAt(2).pcs, pitch - 4);
      const velocity = 0.14 + 0.18 * push;
      vibraphone(out, at(swing), pitch, beat * 0.38, velocity, 0.16);
      vibraphone(out, at(1), pitch + 1, beat * 0.32, velocity * 0.78, 0.08);
      if (push > 0.65) vibraphone(out, at(1 + swing), pitch, beat * 0.32, velocity, 0.16);
      note(out, out.audio, "horn", at(2 + swing), echo - 12, beat * 0.9, 0.09, -0.12);
    } else if (!spare && !breakBar && (bar < 4 || section.name === "B" || variation === 2)) {
      const shape = bar % 4;
      const phrase =
        variation === 1
          ? [[1, 2 + swing, 3], [0], [2, 3 + swing], [0]]
          : [[swing, 1 + swing, 2], [0, 2 + swing], [], [1 + swing, 2]];
      if (shape === 0 || shape === 1 || this.#random() < score.texture.density) {
        const voice = (variation + Math.floor(bar / 4)) % 3;
        const positions = phrase[shape]!;
        for (const [i, pos] of positions.entries()) {
          const { chord, pcs } = chordAt(pos);
          const melodic = score.motif[(shape * 3 + i) % score.motif.length]!;
          const target = (voice === 1 ? 61 : 66) + melodic * 2 + (section.name === "B" ? 3 : 0);
          const tones = CHORD_TONES[chord.q].map((iv) => (chord.root + iv) % 12);
          const last = i === positions.length - 1;
          const midi = nearestIn(last || pos === 0 ? tones : pcs, target);
          const duration = beat * (last ? 1.62 : Math.min(0.82, positions[i + 1]! - pos));
          const t = at(pos) + 0.024;
          if (voice === 0) note(out, out.audio, "horn", t, midi, duration, 0.105, 0.18);
          else if (voice === 1) note(out, out.audio, "piano", t, midi + 12, duration, 0.138, -0.09);
          else vibraphone(out, t, midi + 12, duration, 0.35, 0.18);
        }
      }
    }

    const nextSection = turnaround ? (sectionIndex + 1) % score.form.length : sectionIndex;
    this.#next = {
      at: start + beat * 4,
      period: state.period,
      pressure: push,
      bar: turnaround ? 0 : bar + 1,
      section: nextSection,
      chorus: turnaround && nextSection === 0 ? chorus + 1 : chorus,
    };
  }
}
