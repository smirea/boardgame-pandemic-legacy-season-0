import { DEFAULT_AUDIO_SNAPSHOT, type AudioPeriod, type AudioStateSnapshot } from "./contract.ts";
import type { Rig } from "./engine.ts";
import {
  mutedTrumpet,
  noiseBurst,
  padChord,
  playBuffer,
  reed,
  rhodes,
  spyGuitar,
  toneBurst,
  uprightBass,
  vibraphone,
  type Out,
} from "./instruments.ts";
import {
  availablePitchClasses,
  CHORD_TONES,
  colorChord,
  MODES,
  modeForThreat,
  nearestIn,
  PERIOD_SCORES,
  stepIn,
  voicing,
  midiToHz,
  type Chord,
  type Lead,
  type Mode,
  type PeriodScore,
  type Texture,
} from "./theory.ts";

const LOOKAHEAD = 0.32;
const MEDUSA_ERA: ReadonlySet<AudioPeriod> = new Set([
  "medusa-dawn",
  "act2-paranoia",
  "act3-schism",
  "december-crisis",
  "confrontation",
]);
const WAKE_MS = 60;

export type Harmony = { tonic: number; mode: Mode; chord: Chord; pcs: number[] };

type SectionPlan = {
  bass: Texture["bass"];
  drums: boolean;
  comp: boolean;
  pad: boolean;
  lead: Lead;
};

type Note = { at: number; midi: number; beats: number; vel: number };

const LEAD_RANGE: Record<Lead, [number, number]> = {
  vibes: [62, 84],
  guitar: [45, 66],
  reed: [50, 72],
  trumpet: [60, 79],
  rhodes: [60, 80],
};

/** Two-bar rhythm cells in beats (0..8): where a phrase's notes fall, before swing and humanizing. */
const CELLS: readonly (readonly number[])[] = [
  [0, 0.5, 1, 2, 3.5],
  [0.5, 1.5, 2, 3, 4.5, 5],
  [0, 1.5, 2.5, 4, 5.5],
  [1, 1.5, 2, 2.5, 3, 4],
  [0, 2, 3.5, 4.5, 6],
  [0.5, 1, 1.5, 3, 5.5, 6],
  [0, 0.5, 1, 1.5, 2, 4],
  [2, 2.5, 3, 3.5, 4.5],
];

const COMP_CELLS: readonly (readonly number[])[] = [[0, 1.5], [1.5], [0.5, 2.5], [2.5], [0, 2.5], [1.5, 3.5], [3.5], [0.5, 2]];

export class Composer {
  readonly #rig: Rig;
  readonly #rand: () => number;
  readonly #bed: GainNode;
  readonly #bedSend: GainNode;
  readonly #out: Out;
  readonly #vibesOut: Out;
  readonly #rhodesOut: Out;
  readonly #layers: {
    drone: GainNode;
    droneFilter: BiquadFilterNode;
    metal: GainNode;
    air: GainNode;
    crackle: GainNode;
  };
  readonly #persistent: AudioScheduledSourceNode[] = [];
  #timer: ReturnType<typeof setTimeout> | null = null;
  #running = false;

  #state: AudioStateSnapshot = { ...DEFAULT_AUDIO_SNAPSHOT };
  #period: AudioPeriod = "lobby";
  #pending: AudioPeriod | null = null;
  #score: PeriodScore = PERIOD_SCORES.lobby;
  #bpm = PERIOD_SCORES.lobby.bpm;
  #nextBar = 0;
  #section = 0;
  #barInSection = 0;
  #bar = 0;
  #plan: SectionPlan;
  #lastBass = 38;
  #lastLead = 69;
  #restStreak = 0;
  #phraseNotes: Note[] = [];
  #harmony: Harmony;
  #beats: { time: number; bar: number; beat: number }[] = [];

  constructor(rig: Rig, opts: { random?: () => number } = {}) {
    this.#rig = rig;
    this.#rand = opts.random ?? Math.random;
    const { ctx } = rig;
    this.#bed = ctx.createGain();
    this.#bed.gain.value = 0;
    this.#bed.connect(rig.music.dry);
    this.#bedSend = ctx.createGain();
    this.#bedSend.gain.value = 0;
    this.#bedSend.connect(rig.music.send);
    const bedIn = ctx.createGain();
    bedIn.connect(this.#bed);
    const sendIn = ctx.createGain();
    sendIn.connect(this.#bedSend);
    this.#out = { ctx, dry: bedIn, send: sendIn };
    this.#vibesOut = this.#tremoloBus(5.4, 0.22, 0.32);
    this.#rhodesOut = this.#tremoloBus(3.8, 0.12, 0.45);
    this.#layers = this.#buildLayers();
    this.#plan = { bass: "two", drums: true, comp: true, pad: true, lead: "vibes" };
    this.#harmony = this.#harmonyFor({ root: 2, q: "m9" });
  }

  get running(): boolean {
    return this.#running;
  }

  get period(): AudioPeriod {
    return this.#period;
  }

  get bpm(): number {
    return this.#bpm;
  }

  /** The chord under the band right now, so tonal foley and stingers land in key. */
  harmony(): Harmony {
    return this.#harmony;
  }

  /** The beat being heard (not the one being scheduled), for meters and reel animation. */
  position(): { bar: number; beat: number } {
    const now = this.#rig.ctx.currentTime;
    let pos = { bar: 0, beat: 0 };
    for (const b of this.#beats) {
      if (b.time > now) break;
      pos = { bar: b.bar, beat: b.beat };
    }
    return pos;
  }

  /** Motor-fan tremolo: a shared amplitude LFO plus a slow stereo drift every note on this bus shares. */
  #tremoloBus(rate: number, depth: number, pan: number): Out {
    const { ctx } = this.#rig;
    const amp = ctx.createGain();
    amp.gain.value = 1 - depth;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = depth;
    lfo.connect(lfoDepth).connect(amp.gain);
    const panner = ctx.createStereoPanner();
    const drift = ctx.createOscillator();
    drift.frequency.value = rate / 9;
    const driftDepth = ctx.createGain();
    driftDepth.gain.value = pan;
    drift.connect(driftDepth).connect(panner.pan);
    amp.connect(panner);
    panner.connect(this.#out.dry);
    lfo.start();
    drift.start();
    this.#persistent.push(lfo, drift);
    return { ctx, dry: amp, send: this.#out.send };
  }

  #buildLayers() {
    const { ctx, noise, samples } = this.#rig;
    const out = this.#out;
    const start = (n: AudioScheduledSourceNode) => {
      n.start();
      this.#persistent.push(n);
      return n;
    };

    // MEDUSA: a detuned, slowly beating root-and-tritone drone with a bowed-glass shimmer above it.
    const drone = ctx.createGain();
    drone.gain.value = 0;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 520;
    droneFilter.Q.value = 3;
    droneFilter.connect(drone);
    for (const [hz, type, level, detune] of [
      [midiToHz(38), "sawtooth", 0.22, -9],
      [midiToHz(38), "sawtooth", 0.22, 8],
      [midiToHz(44), "triangle", 0.18, 4],
      [midiToHz(62), "sine", 0.05, 13],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      o.detune.value = detune;
      o.connect(this.#gain(level)).connect(droneFilter);
      start(o);
    }
    const sweep = ctx.createOscillator();
    sweep.frequency.value = 0.043;
    sweep.connect(this.#gain(260)).connect(droneFilter.frequency);
    start(sweep);
    const bowed = ctx.createBufferSource();
    bowed.buffer = noise.pink;
    bowed.loop = true;
    const bowBand = ctx.createBiquadFilter();
    bowBand.type = "bandpass";
    bowBand.frequency.value = midiToHz(74);
    bowBand.Q.value = 28;
    const glass = ctx.createGain();
    glass.gain.value = 0.9;
    const glassLfo = ctx.createOscillator();
    glassLfo.frequency.value = 0.11;
    glassLfo.connect(this.#gain(0.6)).connect(glass.gain);
    bowed.connect(bowBand).connect(glass).connect(drone);
    start(bowed);
    start(glassLfo);
    drone.connect(out.dry);
    drone.connect(this.#gain(0.6)).connect(out.send);

    // Thin cover: a bowed-cymbal ring that sharpens the top of the mix.
    const metal = ctx.createGain();
    metal.gain.value = 0;
    const metalSrc = ctx.createBufferSource();
    metalSrc.buffer = noise.white;
    metalSrc.loop = true;
    for (const [hz, q] of [
      [6480, 22],
      [9120, 30],
      [4310, 18],
    ] as const) {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = hz;
      band.Q.value = q;
      metalSrc.connect(band).connect(metal);
    }
    start(metalSrc);
    metal.connect(out.dry);
    metal.connect(this.#gain(0.8)).connect(out.send);

    // Room tone and acetate dust under everything.
    const air = ctx.createGain();
    air.gain.value = 0;
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = noise.pink;
    airSrc.loop = true;
    const airHp = ctx.createBiquadFilter();
    airHp.type = "highpass";
    airHp.frequency.value = 240;
    const airLp = ctx.createBiquadFilter();
    airLp.type = "lowpass";
    airLp.frequency.value = 3800;
    airSrc.connect(airHp).connect(airLp).connect(air);
    air.connect(out.dry);
    start(airSrc);
    const crackle = ctx.createGain();
    crackle.gain.value = 0;
    const crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = samples.crackle;
    crackleSrc.loop = true;
    const crackleBand = ctx.createBiquadFilter();
    crackleBand.type = "bandpass";
    crackleBand.frequency.value = 2600;
    crackleBand.Q.value = 0.7;
    crackleSrc.connect(crackleBand).connect(crackle);
    crackle.connect(out.dry);
    start(crackleSrc);

    return { drone, droneFilter, metal, air, crackle };
  }

  #gain(value: number): GainNode {
    const g = this.#rig.ctx.createGain();
    g.gain.value = value;
    return g;
  }

  start(): void {
    if (this.#running) return;
    this.#running = true;
    const now = this.#rig.ctx.currentTime;
    this.#nextBar = now + 0.12;
    this.#enterPeriod(this.#state.period, true);
    this.#applyLayers(4);
    this.#wake();
  }

  /** Schedules every bar that starts before `until` on the rig's clock; an offline render has no timer to wake it. */
  prime(until: number): void {
    if (!this.#running) return;
    while (this.#nextBar < until) this.#scheduleBar(this.#nextBar);
  }

  /** Fades the band out and stops scheduling. The bed nodes stay built, so a restart is instant. */
  stop(): void {
    if (!this.#running) return;
    this.#running = false;
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    const now = this.#rig.ctx.currentTime;
    this.#bed.gain.cancelScheduledValues(now);
    this.#bed.gain.setTargetAtTime(0, now, 0.35);
    this.#bedSend.gain.cancelScheduledValues(now);
    this.#bedSend.gain.setTargetAtTime(0, now, 0.35);
  }

  dispose(): void {
    this.stop();
    const at = this.#rig.ctx.currentTime + 2;
    for (const n of this.#persistent) {
      try {
        n.stop(at);
      } catch {
        // Already stopped.
      }
    }
    this.#persistent.length = 0;
  }

  setState(next: AudioStateSnapshot): void {
    const prev = this.#state;
    this.#state = { ...next };
    if (next.period !== this.#period) this.#pending = next.period;
    else this.#pending = null;
    if (this.#running) {
      const urgent = next.confrontationDrop !== prev.confrontationDrop;
      this.#applyLayers(urgent ? 1.1 : 2.2);
    }
  }

  #wake = () => {
    if (!this.#running) return;
    const { ctx } = this.#rig;
    // A suspended context stands still; if it slipped behind (tab restored), rejoin on the next bar instead of bursting.
    if (this.#nextBar < ctx.currentTime - 0.05) this.#nextBar = ctx.currentTime + 0.08;
    while (this.#nextBar < ctx.currentTime + LOOKAHEAD) this.#scheduleBar(this.#nextBar);
    this.#beats = this.#beats.filter((b) => b.time > ctx.currentTime - 4);
    this.#timer = setTimeout(this.#wake, WAKE_MS);
  };

  #enterPeriod(period: AudioPeriod, immediate: boolean) {
    this.#period = period;
    this.#pending = null;
    this.#score = PERIOD_SCORES[period];
    if (immediate) this.#bpm = this.#score.bpm;
    this.#section = 0;
    this.#barInSection = 0;
    this.#plan = this.#planSection();
  }

  /** Bed levels glide; the drone, edge, and air follow the table's state with long, click-free time constants. */
  #applyLayers(tau: number) {
    const { ctx } = this.#rig;
    const now = ctx.currentTime;
    const s = this.#state;
    const score = PERIOD_SCORES[this.#pending ?? this.#period];
    const level = this.#running ? score.level * (s.confrontationDrop ? 0.08 : 1) : 0;
    this.#bed.gain.cancelScheduledValues(now);
    this.#bed.gain.setTargetAtTime(level, now, s.confrontationDrop ? 0.6 : tau * 0.5);
    this.#bedSend.gain.cancelScheduledValues(now);
    this.#bedSend.gain.setTargetAtTime(level, now, tau * 0.5);

    const medusaEra = MEDUSA_ERA.has(this.#pending ?? this.#period);
    const medusa = Math.min(1, s.primedMedusaCities / 3) * 0.85 + (medusaEra ? 0.12 : 0);
    this.#layers.drone.gain.setTargetAtTime(medusa * 0.16, now, tau);
    this.#layers.droneFilter.Q.setTargetAtTime(2 + medusa * 6, now, tau);
    const edge = s.minCoverLeft <= 0 ? 1 : s.minCoverLeft === 1 ? 0.75 : s.minCoverLeft === 2 ? 0.45 : 0;
    this.#layers.metal.gain.setTargetAtTime(edge * 0.05, now, tau);
    this.#layers.air.gain.setTargetAtTime(score.texture.air * 0.018, now, tau);
    this.#layers.crackle.gain.setTargetAtTime(score.texture.air * 0.05, now, tau);
  }

  #energy(): number {
    const s = this.#state;
    const t = this.#score.texture;
    return Math.min(1, t.energy + (s.threatLevel - 2) * 0.12 + (s.escalationActive ? 0.25 : 0));
  }

  #planSection(): SectionPlan {
    const t = this.#score.texture;
    const name = this.#score.form[this.#section]!.name;
    const r = this.#rand;
    const leads = t.leads;
    const lead = leads[(this.#section + Math.floor(r() * 2)) % leads.length]!;
    // Arrangers thin the opening chorus and let the bridge breathe: the drums lay out of some A sections,
    // the bass two-beats the first A before walking.
    const bass: Texture["bass"] = t.bass === "walk" && name === "A" && r() < 0.6 ? "two" : t.bass;
    return {
      bass,
      drums: t.drums !== "none" && !(name === "A" && this.#section === 0 && r() < 0.35),
      comp: t.comp !== "none" && !(name === "B" && r() < 0.25),
      pad: t.pad !== "none" && (name !== "A" || r() < 0.55),
      lead,
    };
  }

  #harmonyFor(chord: Chord): Harmony {
    const mode = modeForThreat(this.#score.mode, this.#state.threatLevel);
    return { tonic: this.#score.tonic, mode, chord, pcs: availablePitchClasses(chord, mode, this.#score.tonic) };
  }

  #chordsAt(section: number, bar: number): Chord[] {
    const form = this.#score.form;
    const sec = form[section % form.length]!;
    const raw = sec.bars[bar % sec.bars.length]!;
    return raw.map((c) => colorChord(c, this.#state.threatLevel, this.#score.tonic, bar));
  }

  #nextChord(): Chord {
    const form = this.#score.form;
    const sec = form[this.#section]!;
    if (this.#barInSection + 1 < sec.bars.length) return this.#chordsAt(this.#section, this.#barInSection + 1)[0]!;
    return this.#chordsAt((this.#section + 1) % form.length, 0)[0]!;
  }

  #scheduleBar(t0: number) {
    if (this.#pending && this.#pending !== this.#period) {
      this.#enterPeriod(this.#pending, false);
      this.#transitionFill(t0);
    }
    const s = this.#state;
    const target = this.#score.bpm * (s.escalationActive ? 1.04 : 1) * (s.threatLevel === 4 ? 1.03 : 1);
    this.#bpm += (target - this.#bpm) * 0.5;
    if (Math.abs(target - this.#bpm) < 0.5) this.#bpm = target;
    const beat = 60 / this.#bpm;
    const chords = this.#chordsAt(this.#section, this.#barInSection);
    const next = this.#nextChord();
    this.#harmony = this.#harmonyFor(chords[0]!);
    for (let b = 0; b < 4; b++) this.#beats.push({ time: t0 + b * beat, bar: this.#bar, beat: b });

    const sec = this.#score.form[this.#section]!;
    const lastBar = this.#barInSection === sec.bars.length - 1;
    // Breathing: each four-bar phrase may drop a layer out and bring it back on the next.
    const phraseStart = this.#barInSection % 4 === 0;
    if (phraseStart && this.#barInSection > 0) {
      const r = this.#rand;
      const t = this.#score.texture;
      if (t.comp !== "none") this.#plan.comp = r() > 0.18;
      if (t.pad !== "none") this.#plan.pad = r() > 0.35;
      if (t.drums !== "none") this.#plan.drums = r() > 0.1;
    }

    this.#bass(t0, beat, chords, next);
    if (this.#plan.drums) this.#drums(t0, beat, lastBar);
    if (this.#plan.comp) this.#comp(t0, beat, chords);
    if (this.#plan.pad) this.#pad(t0, beat, chords);
    if (this.#barInSection % 2 === 0) this.#phrase();
    this.#playPhraseNotes(t0, beat);
    this.#tension(t0, beat);

    this.#nextBar = t0 + 4 * beat;
    this.#bar += 1;
    this.#barInSection += 1;
    if (this.#barInSection >= sec.bars.length) {
      this.#barInSection = 0;
      this.#section = (this.#section + 1) % this.#score.form.length;
      this.#plan = this.#planSection();
    }
  }

  #swung(t0: number, beat: number, pos: number, spread = 0.008): number {
    const whole = Math.floor(pos);
    const frac = pos - whole;
    const swing = this.#score.swing;
    const offset = frac === 0.5 ? swing : frac;
    return t0 + (whole + offset) * beat + (this.#rand() - 0.5) * 2 * spread;
  }

  #transitionFill(t0: number) {
    const { samples } = this.#rig;
    playBuffer(this.#out, samples.ride, t0, { gain: 0.08, rate: 0.82, pan: 0.3, wet: 0.5, tone: 5200 });
    playBuffer(this.#out, samples["kick-feather"], t0, { gain: 0.22 });
  }

  // ── Bass ──────────────────────────────────────────────────────────────────

  #bassNote(root: number, near: number): number {
    // Upright register D1..D3, preferring the octave closest to the last note.
    let best = 0;
    let bestDist = Infinity;
    for (let n = 28; n <= 52; n++) {
      if (((n - root) % 12 + 12) % 12 !== 0) continue;
      const d = Math.abs(n - near) + (n < 33 ? 4 : 0);
      if (d < bestDist) {
        best = n;
        bestDist = d;
      }
    }
    return best;
  }

  #bass(t0: number, beat: number, chords: Chord[], next: Chord) {
    const { noise } = this.#rig;
    const r = this.#rand;
    const energy = this.#energy();
    const play = (pos: number, midi: number, beats: number, vel: number) => {
      const at = this.#swung(t0, beat, pos, 0.006) - 0.004;
      uprightBass(this.#out, noise.brown, at, midi, beats * beat * 0.94, Math.min(1, vel));
      this.#lastBass = midi;
    };
    const style = this.#plan.bass;
    const half = chords.length > 1;

    if (style === "walk") {
      const segments = half ? [chords[0]!, chords[1]!] : [chords[0]!];
      const beatsPer = 4 / segments.length;
      segments.forEach((chord, si) => {
        const target = si + 1 < segments.length ? segments[si + 1]! : next;
        const pcs = availablePitchClasses(chord, this.#harmony.mode, this.#score.tonic);
        const root = this.#bassNote(chord.root, this.#lastBass);
        const targetRoot = this.#bassNote(target.root, root);
        const line: number[] = [root];
        const dir = targetRoot >= root ? 1 : -1;
        for (let i = 1; i < beatsPer - 1; i++) {
          const prev = line[i - 1]!;
          const leap = r() < 0.3 ? 2 : 1;
          const candidate = stepIn(pcs, prev, dir * leap);
          line.push(candidate < 28 || candidate > 52 ? stepIn(pcs, prev, -dir) : candidate);
        }
        if (beatsPer > 1) {
          const approach = r() < 0.6 ? targetRoot + (r() < 0.5 ? 1 : -1) : targetRoot + (r() < 0.5 ? 7 : -5);
          line.push(Math.max(28, Math.min(52, approach)));
        }
        line.forEach((midi, i) => {
          const pos = si * beatsPer + i;
          play(pos, midi, 1, (pos % 2 === 1 ? 0.86 : 0.8) + r() * 0.1);
        });
        if (r() < energy * 0.18) {
          const ghostPos = si * beatsPer + beatsPer - 1 - 0.5;
          if (ghostPos > 0) play(ghostPos, line[line.length - 2] ?? root, 0.25, 0.35);
        }
      });
      return;
    }

    if (style === "two") {
      const chordA = chords[0]!;
      const chordB = chords[1] ?? chordA;
      const root = this.#bassNote(chordA.root, this.#lastBass);
      play(0, root, 2, 0.92);
      const second = chords[1] ? this.#bassNote(chordB.root, root) : r() < 0.6 ? root + 7 > 52 ? root - 5 : root + 7 : root;
      play(2, second, 2, 0.8);
      if (r() < 0.32) {
        const nextRoot = this.#bassNote(next.root, second);
        play(3.5, nextRoot + (r() < 0.5 ? 1 : -1), 0.5, 0.55);
      }
      return;
    }

    if (style === "pedal") {
      const chord = chords[0]!;
      const root = this.#bassNote(chord.root, 38);
      play(0, root, 2.5, 0.9);
      if (r() < 0.55) play(2.5, root, 0.5, 0.45);
      if (r() < 0.4) play(3.5, root + 1, 0.5, 0.5);
      return;
    }

    // Ostinato: a coiled root-b2-fifth figure in eighths that tightens with the energy.
    const chord = chords[0]!;
    const root = this.#bassNote(chord.root, 38);
    const figure = [0, 0, 7, 0, 1, 0, 10, 7];
    const accents = [1, 0.45, 0.75, 0.5, 0.85, 0.45, 0.8, 0.6];
    figure.forEach((step, i) => {
      if (accents[i]! < 0.5 && r() > 0.4 + energy * 0.5) return;
      const pos = i * 0.5;
      const chordHere = chords.length > 1 && pos >= 2 ? chords[1]! : chord;
      const base = chordHere === chord ? root : this.#bassNote(chordHere.root, root);
      play(pos, Math.min(52, base + step), 0.45, accents[i]! * (0.85 + energy * 0.2));
    });
  }

  // ── Drums ─────────────────────────────────────────────────────────────────

  #drums(t0: number, beat: number, lastBar: boolean) {
    const { samples } = this.#rig;
    const r = this.#rand;
    const kind = this.#state.inInfiltration && this.#score.texture.drums !== "none" ? "pulse" : this.#score.texture.drums;
    const energy = this.#energy();
    const s = this.#state;
    const out = this.#out;
    const thinCover = s.minCoverLeft <= 2;
    const hit = (id: keyof Rig["samples"], pos: number, gain: number, o: { rate?: number; pan?: number; wet?: number; tone?: number } = {}) =>
      playBuffer(out, samples[id], this.#swung(t0, beat, pos, 0.005), {
        gain,
        rate: (o.rate ?? 1) * (1 + (r() - 0.5) * 0.03),
        pan: o.pan ?? 0,
        wet: o.wet ?? 0.18,
        tone: o.tone,
      });

    if (kind === "brushes") {
      for (let b = 0; b < 4; b++) {
        hit("brush-swish", b, 0.05 + energy * 0.03, { pan: b % 2 ? 0.18 : -0.12, tone: 7000 });
        if (b % 2 === 1) {
          hit("brush-tap", b, 0.11 + energy * 0.05, { pan: 0.1 });
          hit("hat-chick", b, 0.05, { pan: -0.3 });
        }
      }
      if (r() < 0.35 + energy * 0.3) hit("brush-tap", 3.5, 0.06, { pan: 0.1 });
      if (r() < 0.25) hit("kick-feather", 0, 0.16);
    } else if (kind === "ride") {
      const rideId = thinCover && r() < 0.4 ? "ride-bell" : "ride";
      const ride = [0, 1, 1.5, 2, 3, 3.5];
      for (const pos of ride) {
        const skip = pos % 1 !== 0;
        hit(rideId, pos, (skip ? 0.045 : 0.075) + energy * 0.03, { pan: 0.34, wet: 0.24, tone: 9000 });
      }
      if (s.escalationActive) {
        hit("ride", 0.5, 0.04, { pan: 0.34, tone: 9000 });
        hit("ride", 2.5, 0.04, { pan: 0.34, tone: 9000 });
        hit("kick-feather", 2, 0.2);
      }
      hit("hat-chick", 1, 0.07, { pan: -0.3 });
      hit("hat-chick", 3, 0.07, { pan: -0.3 });
      if (r() < 0.4) hit("kick-feather", 0, 0.18 + energy * 0.1);
      for (const pos of [0.5, 1.5, 2.5, 3.5]) {
        if (r() < energy * 0.22) hit("brush-tap", pos, 0.05 + r() * 0.05, { pan: 0.08 });
      }
      if (s.threatLevel >= 3 && r() < 0.5) hit("rim-click", 3, 0.04 + (s.threatLevel - 3) * 0.03, { pan: 0.1 });
    } else if (kind === "pulse") {
      for (let i = 0; i < 8; i++) hit("hat-chick", i * 0.5, i % 2 ? 0.025 : 0.04, { pan: -0.25, tone: 6000 });
      hit("kick-feather", 0, 0.22);
      if (r() < 0.6) hit("kick-feather", 1.5, 0.12);
      if (r() < 0.45) hit("rim-click", 3, 0.035, { pan: 0.2, wet: 0.4 });
    } else if (kind === "tick") {
      for (let b = 0; b < 4; b++) hit(b % 2 ? "tock" : "tick", b, 0.09, { pan: b % 2 ? 0.25 : -0.25, wet: 0.12 });
      for (let i = 0; i < 8; i++) if (i % 2 || r() < 0.5) hit("hat-chick", i * 0.5, 0.03, { pan: -0.3 });
      hit("kick-feather", 0, 0.24);
      hit("kick-feather", 2, 0.16);
      if (s.escalationActive) for (let b = 0; b < 4; b++) hit("ride", b, 0.05, { pan: 0.34, tone: 8000 });
    }

    if (lastBar && kind !== "tick") {
      // Triplet brush fill into the next section.
      for (let i = 0; i < 3; i++) hit("brush-tap", 3 + i / 3, 0.06 + i * 0.025, { pan: 0.1 - i * 0.1 });
    }
  }

  // ── Comping and pads ──────────────────────────────────────────────────────

  #comp(t0: number, beat: number, chords: Chord[]) {
    const kind = this.#score.texture.comp;
    if (kind === "none") return;
    const r = this.#rand;
    const energy = this.#energy();
    if (kind === this.#plan.lead && this.#phraseNotes.length) return;
    if (r() > 0.55 + energy * 0.4) return;
    const cell = COMP_CELLS[Math.floor(r() * COMP_CELLS.length)]!;
    cell.forEach((pos, i) => {
      const chord = chords.length > 1 && pos >= 2 ? chords[1]! : chords[0]!;
      const at = this.#swung(t0, beat, pos, 0.01);
      const until = cell[i + 1] ?? (pos < 2 ? 2.5 : 4);
      const beats = Math.max(0.4, (until - pos) * 0.9);
      const vel = 0.45 + r() * 0.25 + energy * 0.15;
      if (kind === "guitar") {
        const root = 40 + (((chord.root - 4) % 12) + 12) % 12;
        for (const midi of [root, root + 7, root + 12]) {
          spyGuitar(this.#out, at, midi, beat * 0.3, vel * 0.6, true, -0.22);
        }
        return;
      }
      const notes = voicing(chord, kind === "vibes" ? 67 : 61, kind === "vibes" ? 3 : 4);
      notes.forEach((midi, n) => {
        const roll = n * 0.012;
        if (kind === "vibes") vibraphone(this.#vibesOut, at + roll, midi, beats * beat, vel * 0.7, -0.2 + n * 0.1);
        else rhodes(this.#rhodesOut, at + roll, midi, beats * beat, vel, -0.15 + n * 0.1);
      });
    });
  }

  #pad(t0: number, beat: number, chords: Chord[]) {
    const color = this.#score.texture.pad;
    if (color === "none") return;
    const r = this.#rand;
    const bar = this.#barInSection;
    if (color === "brass") {
      // Muted brass only swells at phrase ends, where it means something.
      if (bar % 4 !== 2 || r() > 0.7) return;
      const chord = chords[chords.length - 1]!;
      padChord(this.#out, t0 + beat, voicing(chord, 58, 3), beat * 5, 0.7 + this.#energy() * 0.3, "brass");
      return;
    }
    const chord = chords[0]!;
    const root = 38 + (((chord.root - 2) % 12) + 12) % 12;
    const tones = CHORD_TONES[chord.q];
    const notes = color === "cello" ? [root, root + tones[1]! + 12, root + tones[3]!] : voicing(chord, 55, 3);
    padChord(this.#out, t0, notes, beat * 4.1, 0.7, color);
  }

  // ── Melody ────────────────────────────────────────────────────────────────

  #phrase() {
    const r = this.#rand;
    const t = this.#score.texture;
    this.#phraseNotes = [];
    const lead = this.#plan.lead;
    const [lo, hi] = LEAD_RANGE[lead];
    // Breathe: rest more after long runs, never sing more than three phrases in a row.
    const restChance = (1 - t.density) + (this.#restStreak < 0 ? 0.25 : 0);
    if ((r() < restChance && this.#restStreak < 2) || this.#restStreak <= -3) {
      this.#restStreak = Math.max(0, this.#restStreak) + 1;
      return;
    }
    this.#restStreak = Math.min(0, this.#restStreak) - 1;

    const useMotif = this.#barInSection % 8 === 0 || r() < 0.3;
    const cell = useMotif
      ? CELLS[0]!.slice(0, Math.max(3, this.#score.motif.length))
      : CELLS[Math.floor(r() * CELLS.length)]!;
    const pcs = this.#harmony.pcs;
    const center = (lo + hi) / 2;
    let note = nearestIn(pcs, Math.round(this.#lastLead * 0.6 + center * 0.4));
    const motif = this.#score.motif;
    const invert = r() < 0.25 ? -1 : 1;
    cell.forEach((pos, i) => {
      if (useMotif && i < motif.length) {
        const base = i === 0 ? note : this.#phraseNotes[0]!.midi;
        note = i === 0 ? note : stepIn(pcs, base, motif[i]! * invert);
      } else {
        const progress = i / Math.max(1, cell.length - 1);
        const dir = progress < 0.55 ? 1 : -1;
        const leap = r() < 0.2 ? 2 : 1;
        note = stepIn(pcs, note, (r() < 0.78 ? dir : -dir) * leap);
      }
      while (note > hi) note -= 12;
      while (note < lo) note += 12;
      const nextPos = cell[i + 1] ?? 8;
      const arch = Math.sin(Math.PI * ((i + 0.5) / cell.length));
      const syncopated = pos % 1 !== 0;
      this.#phraseNotes.push({
        at: pos,
        midi: note,
        beats: Math.min(i === cell.length - 1 ? 3 : 1.6, (nextPos - pos) * 0.92),
        vel: 0.55 + arch * 0.3 + (syncopated ? 0.08 : 0) + (r() - 0.5) * 0.08,
      });
    });
    this.#lastLead = note;
  }

  #playPhraseNotes(t0: number, beat: number) {
    const half = this.#barInSection % 2;
    const lead = this.#plan.lead;
    const { noise } = this.#rig;
    for (const n of this.#phraseNotes) {
      const local = n.at - half * 4;
      if (local < 0 || local >= 4) continue;
      const at = this.#swung(t0, beat, local, 0.012) + 0.006;
      const dur = n.beats * beat;
      const vel = Math.max(0.2, Math.min(1, n.vel));
      switch (lead) {
        case "vibes":
          vibraphone(this.#vibesOut, at, n.midi, dur, vel, 0.12);
          break;
        case "guitar":
          spyGuitar(this.#out, at, n.midi, dur, vel, dur < beat * 0.45, 0.26);
          break;
        case "reed":
          reed(this.#out, noise.pink, at, n.midi, dur, vel);
          break;
        case "trumpet":
          mutedTrumpet(this.#out, at, n.midi, dur, vel);
          break;
        case "rhodes":
          rhodes(this.#rhodesOut, at, n.midi, dur, vel, 0.1);
          break;
      }
    }
  }

  // ── Live tension ──────────────────────────────────────────────────────────

  #tension(t0: number, beat: number) {
    const s = this.#state;
    const r = this.#rand;
    const { noise, samples } = this.#rig;
    const out = this.#out;
    if (s.primedAgentCities > 0) {
      // A muffled heartbeat under the bass: lub on one, dub just after.
      const level = Math.min(1, s.primedAgentCities / 3);
      toneBurst(out, t0, { hz: 62, hzEnd: 41, dur: 0.24, gain: 0.16 * level, lowpass: 180 });
      toneBurst(out, t0 + beat * 0.42, { hz: 55, hzEnd: 38, dur: 0.2, gain: 0.1 * level, lowpass: 160 });
      if (s.primedAgentCities >= 2 && this.#barInSection % 2 === 1) {
        padChord(out, t0 + beat * 2, [38, 45, 51], beat * 1.6, 0.5 * level, "brass");
      }
    }
    if (s.primedMedusaCities > 0 && r() < Math.min(0.8, s.primedMedusaCities * 0.25)) {
      // Glassy overtone on a tritone above the tonic, drifting in and out.
      const pos = Math.floor(r() * 8) * 0.5;
      const midi = 80 + (r() < 0.5 ? 0 : 6);
      toneBurst(out, t0 + pos * beat, { hz: midiToHz(midi), hzEnd: midiToHz(midi) * 0.995, dur: 2.2, gain: 0.018, attack: 0.6, wet: 0.9, pan: r() * 1.2 - 0.6 });
    }
    if (s.satellitesActive > 0) {
      const every = s.satellitesActive >= 3 ? 1 : s.satellitesActive === 2 ? 2 : 4;
      if (this.#bar % every === 0) {
        const hz = midiToHz(81 + MODES[this.#harmony.mode][4]! - 7);
        const pan = this.#bar % 2 ? 0.55 : -0.55;
        toneBurst(out, t0 + beat * 2.5, { hz, hzEnd: hz * 0.998, dur: 0.9, gain: 0.03, attack: 0.002, wet: 0.95, pan, lowpass: 3800 });
        noiseBurst(out, noise.white, t0 + beat * 2.5, { dur: 0.6, gain: 0.006, type: "bandpass", freq: 2400, freqEnd: 900, q: 4, pan, wet: 0.6 });
      }
    }
    if (this.#period === "december-crisis" && this.#score.texture.drums !== "tick") {
      for (let b = 0; b < 4; b++) playBuffer(out, samples[b % 2 ? "tock" : "tick"], t0 + b * beat, { gain: 0.05 });
    }
  }
}
