import { note, take, type Take } from "./recordings.ts";
import type { FoleyCue, StingerKind } from "./contract.ts";
import type { Rig } from "./engine.ts";
import { gainNode, noiseBurst, route, toneBurst, vibraphone, type Out } from "./instruments.ts";
import { availablePitchClasses, CHORD_TONES, midiToHz, nearestIn, type Chord, type Mode } from "./theory.ts";

export type FoleyFamily =
  "paper" | "hardware" | "ritual" | "radio" | "pieces" | "vehicles" | "cards" | "weapons" | "security" | "crisis" | "ui";

export type FoleySpec = { id: FoleyCue; label: string; family: FoleyFamily; detail: string };

/** Keyed by cue so the type checker rejects a cue without a catalog entry. */
const FOLEY_INFO: Record<FoleyCue, Omit<FoleySpec, "id">> = {
  "paper-slide": {
    label: "Paper Slide",
    family: "paper",
    detail: "Briefing slip or City card gliding across dark walnut desk",
  },
  "paper-rip": {
    label: "Paper Rip",
    family: "paper",
    detail: "Jagged fiber tear destroying a Field Report, Budget, or Legacy card",
  },
  "folder-tuck": {
    label: "Folder Tuck",
    family: "paper",
    detail: "Filing Coop's notes or completed Psych Eval into manila pockets",
  },
  "door-peel": {
    label: "Door Peel",
    family: "paper",
    detail: "Perforated Dossier Door separating along its dotted tear track",
  },
  "contact-strike": { label: "Contact Strike", family: "paper", detail: "Pencil scoring a burned Contact off the roster" },
  "sticker-press": {
    label: "Sticker Press",
    family: "paper",
    detail: "Legacy sticker peeled from its backing and rubbed onto the board",
  },
  "box-lid": {
    label: "Box Lid Lift",
    family: "hardware",
    detail: "Cardboard suction & slide opening the persistent 1962 Game Box",
  },
  "false-bottom-pry": {
    label: "False Bottom",
    family: "hardware",
    detail: "Fibreboard creak and snap as a hidden box floor is pried up",
  },
  "briefcase-knock": { label: "Case Knock", family: "hardware", detail: "Knuckles on the hollow New Zealand briefcase" },
  "briefcase-clasp": {
    label: "Case Clasps",
    family: "hardware",
    detail: "Dual brass latches snapping open on Door 14's New Zealand briefcase",
  },
  "briefcase-blast": {
    label: "Detonation",
    family: "hardware",
    detail: "Contained charge blasting the bugged New Zealand briefcase (Door 24)",
  },
  "hatchway-unlock": {
    label: "Hatchway Bolt",
    family: "hardware",
    detail: "Heavy steel bolt drawn back on a compound hatch",
  },
  typewriter: {
    label: "Typewriter",
    family: "ritual",
    detail: "1962 mechanical carriage key strike on passport security paper",
  },
  "foil-scratch": {
    label: "Foil Scratch",
    family: "ritual",
    detail: "Metallic scrape flaking silver dust off a Passport Cover Track pip",
  },
  "stamp-thump": {
    label: "Stamp Slam",
    family: "ritual",
    detail: "Turned-wood rubber stamp impacting AUTHORIZED or ALIAS BURNED",
  },
  "symptom-lock": { label: "Symptom Lock", family: "ritual", detail: "Spring latch clicking a MEDUSA symptom into place" },
  "radar-ping": {
    label: "Radar Ping",
    family: "radio",
    detail: "Soviet reconnaissance Satellite sweep across an active region",
  },
  "radio-static": { label: "Radio static", family: "radio", detail: "Brief squelch as a field transmission comes through" },
  "radio-click": {
    label: "Radio Click",
    family: "radio",
    detail: "Shortwave cipher handset click marking Nagra III debrief playback",
  },
  "pawn-pickup": { label: "Pawn Lift", family: "pieces", detail: "Weighted standee lifted off the map" },
  "pawn-place": { label: "Pawn Set", family: "pieces", detail: "Standee base knocking down onto a city" },
  "agent-add": { label: "Agent Placed", family: "pieces", detail: "Enemy agent token clacking onto a city stack" },
  "agent-neutralize": { label: "Agent Removed", family: "pieces", detail: "Agent token swept off the board" },
  "cube-add": { label: "MEDUSA Cube", family: "pieces", detail: "Translucent contagion cube dropped on a city" },
  "cube-treat": { label: "Cube Treated", family: "pieces", detail: "Cubes lifted back to the supply" },
  "safehouse-build": { label: "Safehouse", family: "pieces", detail: "Wooden safehouse set down on a city" },
  "checkpoint-place": { label: "Checkpoint", family: "pieces", detail: "Steel checkpoint barrier token placed on a route" },
  "action-token-clink": { label: "Action Token", family: "pieces", detail: "Brass action token clinking onto the track" },
  "pursuit-step": { label: "Pursuit Steps", family: "pieces", detail: "Footsteps on wet pavement as Pursuit closes in" },
  "vehicle-car": { label: "Roadster", family: "vehicles", detail: "1962 straight-six roadster purring off between cities" },
  "vehicle-boat": { label: "Coastal Launch", family: "vehicles", detail: "Launch hull slapping through its own wake" },
  "vehicle-plane": { label: "Twin-Prop", family: "vehicles", detail: "Twin-prop airliner passing overhead" },
  "van-roll": { label: "Van Roll", family: "vehicles", detail: "Surveillance van rumbling along a route" },
  "card-deal": { label: "Card Deal", family: "cards", detail: "Card flicked off the deck to a seat" },
  "card-flip": { label: "Card Flip", family: "cards", detail: "Card snapped face up" },
  "card-play": { label: "Card Play", family: "cards", detail: "Card slapped down to resolve" },
  "card-discard": { label: "Card Discard", family: "cards", detail: "Card tossed onto the discard pile" },
  "deck-shuffle": { label: "Shuffle", family: "cards", detail: "Riffle, bridge, and squared deck" },
  "weapon-shears": { label: "Shears", family: "weapons", detail: "Tailor's shears snipping a card in two" },
  "weapon-shredder": { label: "Shredder", family: "weapons", detail: "Office shredder whirr and tear" },
  "weapon-match": { label: "Match", family: "weapons", detail: "Match strike, flare, and crackling flame" },
  "weapon-acid": { label: "Acid Flask", family: "weapons", detail: "Flask glug and paper fizzing away" },
  "security-token-flip": { label: "Token Flip", family: "security", detail: "Bakelite security token flipped over" },
  "security-token-match": {
    label: "Token Match",
    family: "security",
    detail: "City cards match the crossing’s security tokens",
  },
  "security-alarm": { label: "Alarm Bell", family: "security", detail: "Compound alarm bell rattling" },
  "incident-hit": { label: "Incident", family: "crisis", detail: "An Incident lands on a city" },
  "outbreak-surge": { label: "Outbreak", family: "crisis", detail: "MEDUSA outbreak surging into neighbours" },
  "consensus-vote": { label: "Vote Cast", family: "crisis", detail: "The last ballot lands on the ready sheet" },
  "ui-hover": { label: "Hover", family: "ui", detail: "A light brush of paper" },
  "ui-confirm": { label: "Confirm", family: "ui", detail: "A light tap of wood" },
  "ui-undo": { label: "Undo", family: "ui", detail: "Paper drawn back across the desk" },
  "ui-reject": { label: "Reject", family: "ui", detail: "Double knock on a refused move" },
};

export const FOLEY_CATALOG: readonly FoleySpec[] = Object.entries(FOLEY_INFO).map(([id, info]) => ({
  id: id as FoleyCue,
  ...info,
}));

export type StingerSpec = { id: StingerKind; label: string };

const STINGER_LABELS: Record<StingerKind, string> = {
  escalation: "Escalation",
  incident: "Incident",
  outbreak: "Outbreak",
  "alias-burned": "Alias Burned",
  "box-reveal": "Box Reveal",
  "false-bottom": "False Bottom",
  "objective-complete": "Objective Met",
  "objective-fail": "Objective Failed",
  "morris-takeover": "Morris Takeover",
  "sabik-unmask": "Sabik Unmasked",
  victory: "Victory",
  defeat: "Defeat",
  epilogue: "Epilogue",
};

export const STINGER_CATALOG: readonly StingerSpec[] = Object.entries(STINGER_LABELS).map(([id, label]) => ({
  id: id as StingerKind,
  label,
}));

/** The chord the band is on, so clinks, chimes and stingers land in key. */
export type KeyContext = { tonic: number; mode: Mode; chord: Chord };

export const DEFAULT_KEY: KeyContext = { tonic: 2, mode: "dorian", chord: { root: 2, q: "m9" } };

/** How long each stinger holds the stage, so the score can dip beneath it. */
export const STINGER_SECONDS: Record<StingerKind, number> = {
  escalation: 2.6,
  incident: 2.2,
  outbreak: 3,
  "alias-burned": 2.4,
  "box-reveal": 3.2,
  "false-bottom": 2.4,
  "objective-complete": 2.4,
  "objective-fail": 2.4,
  "morris-takeover": 3.4,
  "sabik-unmask": 3,
  victory: 5,
  defeat: 5,
  epilogue: 5,
};

/**
 * Repetition fatigue: the same cue fired again within moments comes back softer and slightly retuned,
 * and a flood of any foley thins out, so a burst of moves never turns into a machine gun.
 */
export class Fatigue {
  #hits = new Map<string, number[]>();
  #all: number[] = [];

  again(cue: string, now: number): { gain: number; rate: number } {
    const recent = (this.#hits.get(cue) ?? []).filter((t) => now - t < 1.6);
    recent.push(now);
    this.#hits.set(cue, recent);
    this.#all = this.#all.filter((t) => now - t < 1).concat(now);
    const repeats = recent.length - 1;
    const flood = Math.max(0, this.#all.length - 10);
    const gain = Math.max(0.38, Math.pow(0.84, repeats)) * Math.max(0.45, 1 - flood * 0.05);
    const cents = (Math.random() - 0.5) * (50 + repeats * 24);
    return { gain, rate: Math.pow(2, cents / 1200) };
  }
}

export type CueOptions = {
  /** Start time on the rig's clock (defaults to now). */
  at?: number;
  /** 0..1.5: how hard the gesture was. */
  intensity?: number;
  pan?: number;
  key?: KeyContext;
  /** From `Fatigue.again`. */
  gain?: number;
  rate?: number;
};

function keyNote(key: KeyContext, near: number, degree: "root" | "third" | "fifth" | "color"): number {
  const pcs = availablePitchClasses(key.chord, key.mode, key.tonic);
  const tones = { root: 0, third: CHORD_TONES[key.chord.q][1] === 3 ? 3 : 4, fifth: 7, color: 14 }[degree];
  const pc = (key.chord.root + tones) % 12;
  return nearestIn(pcs.includes(pc) ? [pc] : pcs, near);
}

type Kit = {
  out: Out;
  noise: Rig["noise"];
  t: number;
  k: number;
  p: number;
  pan: number;
  key: KeyContext;
  rand: () => number;
};

function kit(rig: Rig, out: Out, o: CueOptions): Kit {
  return {
    out,
    noise: rig.noise,
    t: o.at ?? rig.ctx.currentTime + 0.005,
    k: Math.max(0.05, (o.intensity ?? 1) * (o.gain ?? 1)),
    p: o.rate ?? 1,
    pan: o.pan ?? 0,
    key: o.key ?? DEFAULT_KEY,
    rand: Math.random,
  };
}

const place = ["card-place-1", "card-place-2", "card-place-3", "card-place-4"] as const;
const slide = ["card-slide-2", "card-slide-3", "card-slide-4", "card-slide-5"] as const;
const fan = ["card-slide-6", "card-slide-7", "card-slide-8"] as const;
const paper = ["card-shove-1", "card-shove-2", "card-shove-3", "card-shove-4"] as const;
const lift = ["cards-pack-take-out-1", "cards-pack-take-out-2"] as const;
const tear = ["cards-pack-open-1", "cards-pack-open-2"] as const;
const wood = ["chip-lay-1", "chip-lay-2", "chip-lay-3"] as const;
const glass = ["chips-collide-1", "chips-collide-2", "chips-collide-3", "chips-collide-4"] as const;
const stack = ["chips-stack-1", "chips-stack-2", "chips-stack-4", "chips-stack-5", "chips-stack-6"] as const;
const scatter = ["chips-handle-1", "chips-handle-2", "chips-handle-5"] as const;
const handle = ["chips-handle-3", "chips-handle-4", "chips-handle-6"] as const;
const recorded = {
  "paper-slide": [paper, 0.22, 1.12],
  "folder-tuck": [lift, 0.25, 0.95],
  "paper-rip": [tear, 0.42, 0.88],
  "door-peel": [tear, 0.33, 1.08],
  "sticker-press": [["card-fan-1", "card-fan-2"], 0.21, 1.1],
  "box-lid": [lift, 0.36, 0.62],
  "false-bottom-pry": [tear, 0.43, 0.66],
  typewriter: [stack, 0.12, 1.04],
  "radio-click": [wood, 0.13, 1.12],
  "pawn-pickup": [handle, 0.18, 0.8],
  "pawn-place": [wood, 0.32, 0.7],
  "agent-add": [stack, 0.28, 0.8],
  "agent-neutralize": [scatter, 0.2, 0.95],
  "cube-add": [glass, 0.26, 0.93],
  "cube-treat": [handle, 0.23, 1],
  "safehouse-build": [wood, 0.37, 0.57],
  "checkpoint-place": [stack, 0.32, 0.63],
  "action-token-clink": [glass, 0.18, 0.79],
  "security-token-flip": [["chips-stack-3", "chips-handle-4"], 0.3, 0.89],
  "card-deal": [slide, 0.32, 1.14],
  "card-flip": [fan, 0.33, 1.26],
  "card-play": [place, 0.39, 0.91],
  "card-discard": [slide, 0.28, 0.88],
  "deck-shuffle": [["card-shuffle"], 0.24, 1.04],
  "consensus-vote": [place, 0.23, 1.1],
  "ui-hover": [["card-slide-1"], 0.038, 1.4],
  "ui-confirm": [wood, 0.15, 0.93],
  "ui-undo": [fan, 0.13, 1.16],
  "ui-reject": [stack, 0.2, 0.5],
} as const satisfies Partial<Record<FoleyCue, [readonly Take[], number, number]>>;

const previous = new WeakMap<readonly Take[], number>();
function isRecording(cue: FoleyCue): cue is keyof typeof recorded {
  return Object.hasOwn(recorded, cue);
}

function playRecording(x: Kit, rig: Rig, cue: keyof typeof recorded) {
  const [choices, volume, pitch] = recorded[cue];
  const last = previous.get(choices);
  const index =
    last === undefined
      ? Math.floor(x.rand() * choices.length)
      : (last + 1 + Math.floor(x.rand() * (choices.length - 1))) % choices.length;
  previous.set(choices, index);
  void rig.recordings.then((audio) => {
    if (!audio) return;
    const now = rig.ctx.currentTime;
    if (now - x.t > 0.25) return;
    const t = Math.max(x.t, now);
    take(x.out, audio, choices[index]!, t, volume * x.k, pitch * x.p * (0.96 + x.rand() * 0.08), x.pan, 0.16);
    if (cue === "ui-reject" || cue === "box-lid")
      take(x.out, audio, "chip-lay-2", t + (cue === "box-lid" ? 0.51 : 0.11), volume * x.k * 0.52, 0.54, x.pan, 0.27);
  });
}

function crackles(x: Kit, at: number, span: number, count: number, freq: number, gain: number) {
  for (let i = 0; i < count; i++) {
    const dt = x.rand() * span;
    noiseBurst(x.out, x.noise.white, at + dt, {
      dur: 0.008 + x.rand() * 0.02,
      gain: gain * (0.4 + x.rand() * 0.8),
      type: "bandpass",
      freq: freq * (0.7 + x.rand() * 0.8),
      q: 1.5,
      pan: x.pan + (x.rand() - 0.5) * 0.4,
    });
  }
}

export function playCue(rig: Rig, cue: FoleyCue, o: CueOptions = {}): void {
  const x = kit(rig, { ctx: rig.ctx, dry: rig.sfx.dry, send: rig.sfx.send }, o);
  if (isRecording(cue)) return playRecording(x, rig, cue);
  x.k *= 0.52;
  const { out, noise, t, k, p, pan, rand } = x;
  const n = (dt: number, opts: Parameters<typeof noiseBurst>[3], color: keyof Rig["noise"] = "white") =>
    noiseBurst(out, noise[color], t + dt, {
      ...opts,
      gain: opts.gain * k,
      freq: opts.freq !== undefined ? opts.freq * p : undefined,
      freqEnd: opts.freqEnd !== undefined ? opts.freqEnd * p : undefined,
      pan: opts.pan ?? pan,
    });
  const tn = (dt: number, opts: Parameters<typeof toneBurst>[2]) =>
    toneBurst(out, t + dt, {
      ...opts,
      gain: opts.gain * k,
      hz: opts.hz * p,
      hzEnd: opts.hzEnd !== undefined ? opts.hzEnd * p : undefined,
      pan: opts.pan ?? pan,
    });

  switch (cue) {
    case "radio-static":
      n(0, { dur: 0.14, gain: 0.19, type: "bandpass", freq: 1700, freqEnd: 3100, q: 1.5 });
      n(0.054, { dur: 0.033, gain: 0.13, type: "highpass", freq: 2400 });
      break;
    case "contact-strike":
      n(0, { dur: 0.28, gain: 0.14, attack: 0.02, type: "bandpass", freq: 2100, freqEnd: 3200, q: 2.4 });
      n(0.26, { dur: 0.02, gain: 0.1, type: "highpass", freq: 3000 });
      break;
    case "briefcase-knock":
      for (const dt of [0, 0.17]) {
        tn(dt, { hz: 185, hzEnd: 150, dur: 0.14, gain: 0.3, type: "triangle", wet: 0.25 });
        tn(dt, { hz: 545, dur: 0.06, gain: 0.08 });
        n(dt, { dur: 0.05, gain: 0.1, type: "bandpass", freq: 900, q: 1.2 }, "pink");
      }
      break;
    case "briefcase-clasp":
      tn(0, { hz: 1920, hzEnd: 880, dur: 0.045, gain: 0.22, type: "triangle" });
      tn(0.11, { hz: 2180, hzEnd: 940, dur: 0.05, gain: 0.22, type: "triangle" });
      n(0.14, { dur: 0.08, gain: 0.12, type: "bandpass", freq: 2200, q: 1.8 });
      break;
    case "briefcase-blast":
      tn(0, { hz: 125, hzEnd: 28, dur: 0.6, gain: 0.5, type: "sawtooth", lowpass: 420, wet: 0.4 });
      n(0, { dur: 0.75, gain: 0.45, type: "lowpass", freq: 900, freqEnd: 160 }, "brown");
      n(0.01, { dur: 0.35, gain: 0.24, type: "bandpass", freq: 2600, freqEnd: 900, q: 0.8 });
      crackles(x, t + 0.12, 0.8, 14, 3200, 0.08 * k);
      break;
    case "hatchway-unlock":
      tn(0, { hz: 92, hzEnd: 60, dur: 0.18, gain: 0.32, type: "triangle" });
      n(0, { dur: 0.07, gain: 0.16, type: "lowpass", freq: 700 }, "brown");
      n(0.12, { dur: 0.34, gain: 0.12, attack: 0.08, type: "bandpass", freq: 900, freqEnd: 1500, q: 3 });
      tn(0.48, { hz: 80, hzEnd: 48, dur: 0.22, gain: 0.4, type: "triangle", wet: 0.3 });
      tn(0.48, { hz: 412, dur: 0.9, gain: 0.05, wet: 0.5 });
      tn(0.48, { hz: 1133, dur: 0.6, gain: 0.03, wet: 0.5 });
      break;
    case "foil-scratch": {
      const strokes = 5 + Math.floor(rand() * 3);
      for (let i = 0; i < strokes; i++) {
        n(i * 0.045, { dur: 0.04, gain: 0.12 + rand() * 0.06, type: "bandpass", freq: 4800 + rand() * 1600, q: 3.2 });
      }
      tn(0.02, { hz: 4710, dur: 0.12, gain: 0.012 });
      tn(0.05, { hz: 6930, dur: 0.1, gain: 0.008 });
      break;
    }
    case "stamp-thump":
      tn(0, { hz: 165, hzEnd: 46, dur: 0.17, gain: 0.42 });
      n(0.004, { dur: 0.07, gain: 0.26, type: "lowpass", freq: 520 }, "pink");
      n(0.1, { dur: 0.06, gain: 0.05, attack: 0.02, type: "bandpass", freq: 700, q: 1.5 }, "pink");
      break;
    case "symptom-lock":
      tn(0, { hz: 1240, hzEnd: 900, dur: 0.025, gain: 0.18, type: "triangle" });
      tn(0.03, { hz: 310, hzEnd: 210, dur: 0.08, gain: 0.22, type: "triangle" });
      n(0.03, { dur: 0.04, gain: 0.1, type: "bandpass", freq: 2600, q: 2 });
      break;
    case "radar-ping": {
      const hz = midiToHz(keyNote(x.key, 88, "fifth"));
      toneBurst(out, t, { hz, hzEnd: hz * 0.997, dur: 0.7, gain: 0.16 * k, wet: 0.7, pan });
      toneBurst(out, t + 0.01, { hz: hz * 2, dur: 0.35, gain: 0.05 * k, wet: 0.7, pan });
      toneBurst(out, t + 0.38, { hz, hzEnd: hz * 0.997, dur: 0.5, gain: 0.05 * k, wet: 0.9, pan: -pan });
      break;
    }
    case "pursuit-step":
      for (const dt of [0, 0.21]) {
        n(dt, { dur: 0.04, gain: 0.16, type: "lowpass", freq: 1300 }, "pink");
        tn(dt, { hz: 120, hzEnd: 80, dur: 0.06, gain: 0.14 });
        n(dt + 0.045, { dur: 0.03, gain: 0.08, type: "bandpass", freq: 2200, q: 1.2 });
      }
      break;
    case "vehicle-car": {
      const { ctx } = out;
      const engine = ctx.createOscillator();
      engine.type = "sawtooth";
      engine.frequency.setValueAtTime(38 * p, t);
      engine.frequency.linearRampToValueAtTime(34 * p, t + 0.3);
      engine.frequency.exponentialRampToValueAtTime(58 * p, t + 1.5);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 320;
      lp.Q.value = 2;
      const firing = ctx.createGain();
      firing.gain.value = 0.6;
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(14, t);
      lfo.frequency.linearRampToValueAtTime(24, t + 1.5);
      const lfoDepth = gainNode(ctx, 0.4);
      lfo.connect(lfoDepth).connect(firing.gain);
      const amp = ctx.createGain();
      amp.gain.value = 0;
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(0.3 * k, t + 0.25);
      amp.gain.setTargetAtTime(0.0001, t + 1.3, 0.25);
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(-0.5, t);
      panner.pan.linearRampToValueAtTime(0.6, t + 1.8);
      engine.connect(lp).connect(firing).connect(amp).connect(panner);
      route(out, panner, 0, 0.15);
      engine.start(t);
      lfo.start(t);
      engine.stop(t + 2.6);
      lfo.stop(t + 2.6);
      n(0.1, { dur: 1.6, gain: 0.06, attack: 0.4, type: "lowpass", freq: 260 }, "brown");
      break;
    }
    case "vehicle-boat":
      n(0, { dur: 1.9, gain: 0.2, attack: 0.6, type: "lowpass", freq: 500, freqEnd: 800, q: 0.7 }, "brown");
      n(0.2, { dur: 1.4, gain: 0.07, attack: 0.5, type: "bandpass", freq: 1400, freqEnd: 900, q: 0.6 }, "pink");
      for (const dt of [0.3, 0.75, 1.2])
        n(dt, { dur: 0.09, gain: 0.12, type: "bandpass", freq: 420 + rand() * 200, q: 2 }, "pink");
      for (let i = 0; i < 8; i++) tn(i * 0.2, { hz: 46, hzEnd: 40, dur: 0.12, gain: 0.08, lowpass: 200 });
      break;
    case "vehicle-plane": {
      const { ctx } = out;
      const amp = ctx.createGain();
      amp.gain.value = 0;
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(0.2 * k, t + 1.1);
      amp.gain.linearRampToValueAtTime(0.0001, t + 2.6);
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(-0.8, t);
      panner.pan.linearRampToValueAtTime(0.8, t + 2.6);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(500, t);
      lp.frequency.linearRampToValueAtTime(1400, t + 1.1);
      lp.frequency.linearRampToValueAtTime(400, t + 2.6);
      const buzz = ctx.createGain();
      buzz.gain.value = 0.7;
      const props = ctx.createOscillator();
      props.frequency.value = 23;
      props.connect(gainNode(ctx, 0.3)).connect(buzz.gain);
      for (const hz of [104, 106.5]) {
        const eng = ctx.createOscillator();
        eng.type = "sawtooth";
        eng.frequency.setValueAtTime(hz * p, t);
        eng.frequency.linearRampToValueAtTime(hz * 0.86 * p, t + 2.6);
        eng.connect(lp);
        eng.start(t);
        eng.stop(t + 2.7);
      }
      lp.connect(buzz).connect(amp).connect(panner);
      route(out, panner, 0, 0.35);
      props.start(t);
      props.stop(t + 2.7);
      n(0.2, { dur: 2.4, gain: 0.05, attack: 1, type: "bandpass", freq: 900, freqEnd: 500, q: 0.5 }, "pink");
      break;
    }
    case "van-roll":
      n(0, { dur: 0.8, gain: 0.2, attack: 0.15, type: "lowpass", freq: 240, q: 1.2 }, "brown");
      crackles(x, t + 0.1, 0.6, 6, 1800, 0.04 * k);
      tn(0, { hz: 55, hzEnd: 48, dur: 0.7, gain: 0.08, lowpass: 160 });
      break;
    case "weapon-shears":
      for (const dt of [0, 0.17]) {
        n(dt, { dur: 0.07, gain: 0.12, attack: 0.03, type: "bandpass", freq: 4200, freqEnd: 6400, q: 4 });
        tn(dt + 0.065, { hz: 3200, hzEnd: 2300, dur: 0.025, gain: 0.14, type: "triangle" });
        n(dt + 0.06, { dur: 0.04, gain: 0.1, type: "highpass", freq: 2500 });
      }
      break;
    case "weapon-shredder": {
      const { ctx } = out;
      const motor = ctx.createOscillator();
      motor.type = "sawtooth";
      motor.frequency.setValueAtTime(70 * p, t);
      motor.frequency.linearRampToValueAtTime(118 * p, t + 0.18);
      motor.frequency.setValueAtTime(118 * p, t + 1.0);
      motor.frequency.exponentialRampToValueAtTime(40 * p, t + 1.4);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 900;
      lp.Q.value = 3;
      const teeth = ctx.createGain();
      teeth.gain.value = 0.6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 31;
      lfo.connect(gainNode(ctx, 0.35)).connect(teeth.gain);
      const amp = ctx.createGain();
      amp.gain.value = 0;
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(0.16 * k, t + 0.1);
      amp.gain.setTargetAtTime(0.0001, t + 1.1, 0.12);
      motor.connect(lp).connect(teeth).connect(amp);
      route(out, amp, pan, 0.15);
      motor.start(t);
      lfo.start(t);
      motor.stop(t + 1.8);
      lfo.stop(t + 1.8);
      crackles(x, t + 0.2, 0.8, 40, 2400, 0.14 * k);
      n(0.2, { dur: 0.8, gain: 0.1, attack: 0.1, type: "bandpass", freq: 2000, q: 0.9 }, "pink");
      break;
    }
    case "weapon-match":
      n(0, { dur: 0.13, gain: 0.22, attack: 0.01, type: "bandpass", freq: 2800, freqEnd: 4200, q: 1.6 });
      n(0.1, { dur: 0.35, gain: 0.2, attack: 0.04, type: "lowpass", freq: 600, freqEnd: 2400 }, "pink");
      n(0.15, { dur: 1.3, gain: 0.06, attack: 0.2, type: "lowpass", freq: 420 }, "brown");
      crackles(x, t + 0.25, 1.1, 18, 3000, 0.07 * k);
      break;
    case "weapon-acid":
      for (let i = 0; i < 3; i++)
        tn(i * 0.12, { hz: 480 + rand() * 120, hzEnd: 900 + rand() * 300, dur: 0.07, gain: 0.12 });
      n(0.35, { dur: 1.5, gain: 0.1, attack: 0.15, type: "highpass", freq: 3800, freqEnd: 5200 });
      n(0.35, { dur: 1.2, gain: 0.05, attack: 0.3, type: "bandpass", freq: 1500, q: 0.8 }, "pink");
      crackles(x, t + 0.4, 1.3, 24, 5200, 0.06 * k);
      break;
    case "security-token-match": {
      const a = keyNote(x.key, 79, "third");
      const b = keyNote(x.key, a + 4, "fifth");
      vibraphone(out, t, a, 0.6, 0.75 * k, pan - 0.1);
      vibraphone(out, t + 0.11, b, 0.9, 0.8 * k, pan + 0.1);
      tn(0, { hz: 1500, dur: 0.02, gain: 0.08, type: "triangle" });
      break;
    }
    case "security-alarm": {
      const { ctx } = out;
      const bell = ctx.createOscillator();
      bell.type = "square";
      bell.frequency.value = 870 * p;
      const ring = ctx.createOscillator();
      ring.type = "sine";
      ring.frequency.value = 2290 * p;
      const hammer = ctx.createGain();
      hammer.gain.value = 0.5;
      const lfo = ctx.createOscillator();
      lfo.type = "square";
      lfo.frequency.value = 17;
      lfo.connect(gainNode(ctx, 0.5)).connect(hammer.gain);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2600;
      const amp = ctx.createGain();
      amp.gain.value = 0;
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(0.07 * k, t + 0.02);
      amp.gain.setTargetAtTime(0.0001, t + 0.9, 0.08);
      bell.connect(lp);
      ring.connect(gainNode(ctx, 0.4)).connect(lp);
      lp.connect(hammer).connect(amp);
      route(out, amp, pan, 0.35);
      for (const o2 of [bell, ring, lfo]) {
        o2.start(t);
        o2.stop(t + 1.5);
      }
      break;
    }
    case "incident-hit":
      tn(0, { hz: 95, hzEnd: 40, dur: 0.45, gain: 0.42, wet: 0.3 });
      n(0, { dur: 0.12, gain: 0.26, type: "lowpass", freq: 1200 }, "pink");
      tn(0.01, { hz: 1310, dur: 0.6, gain: 0.025, wet: 0.6 });
      tn(0.01, { hz: 1388, dur: 0.6, gain: 0.02, wet: 0.6 });
      break;
    case "outbreak-surge": {
      n(0, { dur: 0.9, gain: 0.16, attack: 0.6, type: "bandpass", freq: 300, freqEnd: 2400, q: 1.6 }, "pink");
      tn(0, { hz: 48, hzEnd: 36, dur: 1, gain: 0.3, attack: 0.5, lowpass: 200 });
      const g = midiToHz(keyNote(x.key, 86, "root"));
      toneBurst(out, t + 0.3, { hz: g, dur: 1.2, gain: 0.03 * k, attack: 0.3, wet: 0.8, pan: -0.3 });
      toneBurst(out, t + 0.3, { hz: g * Math.pow(2, 6 / 12), dur: 1.2, gain: 0.025 * k, attack: 0.3, wet: 0.8, pan: 0.3 });
      break;
    }
    default:
      throw new Error(`No foley voice for ${cue satisfies never}`);
  }
}

const phrases = {
  escalation: [0, 1, 7, 13],
  incident: [7, 6, 0],
  outbreak: [12, 13, 7, 6, 0],
  "alias-burned": [14, 13, 7],
  "box-reveal": [0, 7, 10, 14, 15],
  "false-bottom": [0, 12, 13, 19],
  "objective-complete": [7, 12, 14, 16, 21],
  "objective-fail": [14, 13, 12],
  "morris-takeover": [10, 7, 0, 1],
  "sabik-unmask": [0, 7, 6, 10],
  victory: [4, 7, 11, 14, 16, 19, 21],
  defeat: [15, 14, 12, 7, 3, 0],
  epilogue: [0, 7, 10, 14, 15, 12],
} as const satisfies Record<StingerKind, readonly number[]>;

export function playStingerCue(rig: Rig, kind: StingerKind, o: CueOptions = {}): void {
  const out = { ctx: rig.ctx, ...rig.stinger };
  const { t, key, k } = kit(rig, out, o);
  const root = nearestIn([key.tonic], 39);
  const reveal = kind === "false-bottom" || kind === "box-reveal";
  const steps = phrases[kind];
  const span = STINGER_SECONDS[kind];
  void rig.recordings.then((audio) => {
    if (!audio) return;
    const start = Math.max(t, rig.ctx.currentTime) + (kind === "alias-burned" ? 0.42 : 0);
    note(out, audio, "bass", start, root, 1.4, 0.42 * k, -0.05);
    if (kind === "false-bottom") note(out, audio, "piano", start, root + 19, 1.3, 0.19 * k, 0.03);
    const beat = (span - 0.85) / steps.length;
    steps.forEach((interval, i) => {
      const at = start + i * beat + (kind === "false-bottom" ? 0.45 : 0);
      const last = i === steps.length - 1;
      const pitch = root + 12 + interval;
      note(out, audio, "piano", at, pitch, last ? 1.6 : 0.78, 0.26 * k, -0.21);
      if (reveal || kind === "victory" || kind === "epilogue") vibraphone(out, at + 0.04, pitch + 12, 1.15, 0.46 * k, 0.14);
      else if (last || i === 0)
        note(out, audio, "horn", at + 0.04, pitch < 57 ? pitch + 12 : pitch, last ? 1.05 : beat, 0.17 * k, 0.23);
    });
  });
}
