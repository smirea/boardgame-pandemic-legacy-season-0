import { DEFAULT_AUDIO_SNAPSHOT, type AudioStateSnapshot } from "./contract.ts";
import type { Rig, SampleId } from "./engine.ts";
import { gainNode, playBuffer, vibraphone } from "./instruments.ts";
import { note } from "./recordings.ts";
import {
  availablePitchClasses,
  CHORD_TONES,
  colorChord,
  modeForThreat,
  nearestIn,
  PERIOD_SCORES,
  voicing,
  type Chord,
  type Mode,
} from "./theory.ts";

export type Harmony = { tonic: number; mode: Mode; chord: Chord; pcs: number[] };

export function tension(s: AudioStateSnapshot) {
  if (s.confrontationDrop || ["lobby", "upkeep", "victory", "defeat", "epilogue"].includes(s.period)) return 0;
  return Math.min(
    1,
    (s.threatLevel - 2) * 0.18 +
      Math.min(0.27, s.primedAgentCities * 0.035 + s.primedMedusaCities * 0.065) +
      (s.minCoverLeft <= 2 ? 0.17 : 0) +
      Math.min(0.1, s.satellitesActive * 0.025) +
      (s.inInfiltration ? 0.16 : 0) +
      (s.escalationActive ? 0.45 : 0),
  );
}

function harmony(s: AudioStateSnapshot, base: Chord, bar: number): Harmony {
  const score = PERIOD_SCORES[s.period];
  const mode = modeForThreat(score.mode, s.threatLevel);
  const chord = colorChord(base, s.threatLevel, score.tonic, bar);
  return { tonic: score.tonic, mode, chord, pcs: availablePitchClasses(chord, mode, score.tonic) };
}

type Beat = { at: number; bar: number; beat: number; harmony: Harmony };
type Session = { ctx: BaseAudioContext; dry: GainNode; send: GainNode; audio: AudioBuffer };

export class Composer {
  readonly #rig: Rig;
  readonly #random: () => number;
  #state = DEFAULT_AUDIO_SNAPSHOT;
  #period = DEFAULT_AUDIO_SNAPSHOT.period;
  #session?: Session;
  #timer?: ReturnType<typeof setInterval>;
  #running = false;
  #beats: Beat[] = [];
  #bar = 0;
  #section = 0;
  #chorus = 0;
  #time = 0;
  #pressure = 0;
  #bpm = PERIOD_SCORES.lobby.bpm;

  constructor(rig: Rig, opts: { random?: () => number } = {}) {
    this.#rig = rig;
    this.#random = opts.random ?? Math.random;
  }

  get running() {
    return this.#running;
  }
  get period() {
    return this.#period;
  }
  get bpm() {
    return this.#bpm;
  }

  #playing() {
    return this.#beats.findLast((b) => b.at <= this.#rig.ctx.currentTime);
  }

  harmony() {
    return this.#playing()?.harmony ?? harmony(this.#state, PERIOD_SCORES[this.#state.period].form[0]!.bars[0]![0]!, 0);
  }

  position() {
    const beat = this.#playing();
    return { bar: beat?.bar ?? 0, beat: beat?.beat ?? 0 };
  }

  setState(next: AudioStateSnapshot) {
    this.#state = next;
    if (this.#session) this.#mix(this.#session);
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
    const session = { ctx, dry, send, audio };
    this.#session = session;
    this.#mix(session);
    this.#time = ctx.currentTime + 0.055;
    this.#beats = [];
    this.#reset();
    return session;
  }

  #reset() {
    this.#period = this.#state.period;
    this.#section = this.#bar = this.#chorus = 0;
    this.#pressure = tension(this.#state);
  }

  #schedule = () => {
    const session = this.#session;
    if (!session || session.ctx.state !== "running") {
      clearInterval(this.#timer);
      this.#timer = undefined;
      return;
    }
    if (this.#timer !== undefined) return;
    const cue = () => {
      const now = session.ctx.currentTime;
      if (this.#time < now) this.#time = now + 0.04;
      if (this.#time < now + 0.18) this.#playBar(session);
    };
    cue();
    this.#timer = setInterval(cue, 70);
  };

  start() {
    if (this.#running) return;
    this.#running = true;
    void this.#rig.recordings.then((audio) => {
      if (!audio || !this.#running || this.#session) return;
      const session = this.#begin(audio);
      session.ctx.addEventListener("statechange", this.#schedule);
      this.#schedule();
    });
  }

  async prime(until: number) {
    const audio = await this.#rig.recordings;
    if (!audio) throw new Error("Table recordings unavailable");
    const session = this.#session ?? this.#begin(audio);
    while (this.#time < until) this.#playBar(session);
  }

  stop() {
    this.#running = false;
    clearInterval(this.#timer);
    this.#timer = undefined;
    const session = this.#session;
    this.#session = undefined;
    this.#beats = [];
    if (!session) return;
    session.ctx.removeEventListener("statechange", this.#schedule);
    for (const bus of [session.dry, session.send]) bus.gain.setTargetAtTime(0, session.ctx.currentTime, 0.06);
    setTimeout(() => {
      session.dry.disconnect();
      session.send.disconnect();
    }, 550);
  }

  #playBar(out: Session) {
    const state = this.#state;
    if (this.#period !== state.period) this.#reset();
    const score = PERIOD_SCORES[this.#period];
    const section = score.form[this.#section]!;
    const bar = this.#bar;
    const chords = section.bars[bar]!.map((c) => harmony(state, c, bar));
    const chordAt = (pos: number) => chords[Math.floor((pos * chords.length) / 4)]!;
    this.#pressure += (tension(state) - this.#pressure) * 0.38;
    const push = this.#pressure;
    this.#bpm = score.bpm + push * 7;
    const beat = 60 / this.#bpm;
    const start = this.#time;
    const swing = 0.5 + (score.swing - 0.5) * 0.58;
    const at = (pos: number) => start + pos * beat + 0.012 * this.#random();
    const level = score.texture.energy;
    const variation = (this.#chorus + this.#section) % 3;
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

    this.#beats = this.#beats.filter((b) => b.at > start - 6);
    for (let i = 0; i < 4; i++) this.#beats.push({ at: start + i * beat, bar, beat: i, harmony: chordAt(i) });
    if (!spare || bar % 2 === 0) bass(0, root, 1.6, 1);
    if (!breakBar && !spare) {
      const mid = nearestIn([chords.length > 1 || bar % 4 === 3 ? second.root : fifth], 43);
      if (push > 0.38 || (variation === 1 && bar % 2 === 1)) bass(1 + swing, root, 0.4, 0.45);
      bass(2, mid, push > 0.5 ? 0.85 : 1.25, 0.77);
      if (turnaround || push > 0.62 || (bar % 4 === 2 && variation === 2)) {
        const next = section.bars[bar + 1] ?? score.form[(this.#section + 1) % score.form.length]!.bars[0]!;
        bass(3 + swing, nearestIn([next[0]!.root], 41) - 1, 0.44, 0.64);
      }

      for (const i of [0, 2]) {
        drum("brush-swish", i, 0.042 + level * 0.025, 0.24);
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
    if (!spare && !breakBar && (bar < 4 || section.name === "B" || variation === 2)) {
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

    this.#time += beat * 4;
    if (++this.#bar >= section.bars.length) {
      this.#bar = 0;
      if (++this.#section >= score.form.length) {
        this.#section = 0;
        this.#chorus++;
      }
    }
  }
}
