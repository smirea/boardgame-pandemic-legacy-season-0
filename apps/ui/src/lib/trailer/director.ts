import { pack, type Affiliation, type CityId, type RoomId } from "@repo/game";
import type { DisguiseId } from "#lib/agents/identity.svelte.ts";
import { CITY_POS } from "#lib/board/mapData.ts";
import { compile, sample, type Channels, type Sequence, type Timeline } from "#lib/motion/sequence.ts";
import { CALM_DREAD, dreadChannels, type DreadState } from "#lib/scene/dread.ts";
import {
  CAMERA,
  CAMPAIGN_MONTHS,
  DECK,
  MAP_D,
  passportRest,
  SEATS,
  sheetToDesk,
  standingPose,
  threatSlotPose,
} from "#lib/scene/layout.ts";
import type { BoardCityPieces, BoardSatellite } from "#lib/scene/parts/BoardPieces.svelte";
import type { ExplosionSpec } from "#lib/scene/parts/ExplosionBurst.svelte";
import { passportOpen, pawnHop } from "#lib/scene/sequences.ts";
import { CARD_THICKNESS, TRIAL_CARDS, type Table } from "#lib/scene/table.svelte.ts";
import { shotAt, TRAILER_DURATION_MS, type TrailerShot } from "./storyboard.ts";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

function lerpPose(a: Channels, b: Channels, t: number): Channels {
  const out: Channels = {};
  for (const k of Object.keys(a)) {
    out[k] = lerp(a[k]!, b[k] ?? a[k]!, t);
  }
  return out;
}

// Canonical camera presets (in desk metres) for dramatic cinema framing.
const CAM_COLD_START: Channels = { x: -0.24, y: 0.72, z: 0.48, tx: -0.05, ty: 0.01, tz: 0.05 };
const CAM_WIDE_HERO: Channels = { x: 0.0, y: 1.38, z: 0.43, tx: 0.0, ty: 0.0, tz: 0.02 };

const PASSPORT_OPEN_TARGET: Channels = { x: 0.055, y: 0.02, z: MAP_D / 2 - 0.088, ry: -1.5 };
const CAM_PASSPORT_LEAN: Channels = {
  x: PASSPORT_OPEN_TARGET.x!,
  y: 0.56,
  z: PASSPORT_OPEN_TARGET.z! + 0.31,
  tx: PASSPORT_OPEN_TARGET.x!,
  ty: 0.02,
  tz: PASSPORT_OPEN_TARGET.z! - 0.008,
};

const CAM_TRAVEL_START: Channels = { x: -0.15, y: 0.88, z: 0.36, tx: 0.02, ty: 0.01, tz: -0.05 };
const CAM_TRAVEL_END: Channels = { x: 0.14, y: 0.74, z: 0.25, tx: 0.11, ty: 0.01, tz: -0.09 };

const CAM_CRISIS_START: Channels = { x: 0.12, y: 0.96, z: 0.36, tx: 0.12, ty: 0.01, tz: -0.06 };
const CAM_CRISIS_END: Channels = { x: 0.07, y: 0.76, z: 0.26, tx: 0.11, ty: 0.01, tz: -0.05 };

const CAM_MACRO_START: Channels = { x: 0.06, y: 0.42, z: 0.09, tx: 0.19, ty: 0.015, tz: -0.13 };
const CAM_MACRO_END: Channels = { x: 0.21, y: 0.39, z: 0.04, tx: 0.14, ty: 0.015, tz: -0.08 };

const CAM_OUTRO_START: Channels = { x: 0.03, y: 1.24, z: 0.42, tx: 0.02, ty: 0.0, tz: -0.01 };
const CAM_OUTRO_END: Channels = { x: 0.0, y: 1.46, z: 0.44, tx: 0.0, ty: 0.0, tz: 0.02 };

/** Build a standing pawn channel record cleanly from a city spot. */
function standChannels(city: CityId, place = 0, sharing = 1): Channels {
  const s = standingPose(city, place, sharing);
  return { ...s, rx: 0, vehRy: 0, vehPitch: 0, vehRoll: 0, car: 0, ferry: 0, plane: 0 };
}

/** Pre-compile deterministic motion timelines using the REAL `#lib/scene/sequences.ts` engine! */
type CompiledTrailers = {
  passportThrow: Timeline;
  greenFlight: Timeline;
  pinkLaunch: Timeline;
  blackRoadster: Timeline;
};

let compiledCache: CompiledTrailers | null = null;

function getCompiled(): CompiledTrailers {
  if (compiledCache) return compiledCache;

  const greenRest = passportRest(SEATS.indexOf("green"));
  const passportStart: Record<string, Channels> = {
    "passport-green": { x: greenRest.x, y: greenRest.y, z: greenRest.z, ry: greenRest.ry, open: 0 },
    camera: { ...CAM_WIDE_HERO },
  };
  const passportSeq = passportOpen(
    {
      actor: "passport-green",
      who: "Green agent",
      rest: passportStart["passport-green"]!,
      open: PASSPORT_OPEN_TARGET,
    },
    CAM_PASSPORT_LEAN,
    null,
  );

  const buildHop = (actor: string, who: string, fromCity: CityId, toCity: CityId, mode: "land" | "sea" | "air") => {
    const startPose = standChannels(fromCity, 0, 1);
    const endStand = standingPose(toCity, 0, 1);
    const seq: Sequence = pawnHop(
      actor,
      who,
      { x: startPose.x!, y: startPose.y!, z: startPose.z! },
      endStand,
      toCity,
      [],
      mode,
    );
    return compile(seq, { [actor]: startPose });
  };

  compiledCache = {
    passportThrow: compile(passportSeq, passportStart),
    greenFlight: buildHop("pawn-green", "Green agent", "washington", "london", "air"),
    pinkLaunch: buildHop("pawn-pink", "Pink agent", "algiers", "cairo", "sea"),
    blackRoadster: buildHop("pawn-black", "Black agent", "east-berlin", "moscow", "land"),
  };
  return compiledCache;
}

const EARLY_PIECES: readonly BoardCityPieces[] = [
  { city: "washington", safehouse: "permanent", vans: ["allied"] },
  { city: "london", safehouse: "permanent" },
  { city: "moscow", agents: 2 },
  { city: "prague", agents: 2 },
  { city: "havana", agents: 1 },
  { city: "cairo", agents: 1 },
];

const TRAVEL_PIECES: readonly BoardCityPieces[] = [
  { city: "washington", safehouse: "permanent", vans: ["allied"] },
  { city: "london", safehouse: "permanent", vans: ["allied"] },
  { city: "paris", safehouse: "temporary" },
  { city: "istanbul", safehouse: "permanent", vans: ["neutral"] },
  { city: "moscow", agents: 3, vans: ["soviet"] },
  { city: "prague", agents: 2 },
  { city: "warsaw", agents: 2 },
  { city: "cairo", agents: 2, vans: ["neutral"] },
  { city: "novosibirsk", agents: 2, safehouse: "temporary" },
  { city: "havana", agents: 2 },
];

const CRISIS_PIECES_EARLY: readonly BoardCityPieces[] = [
  ...TRAVEL_PIECES.filter((p) => p.city !== "cairo"),
  { city: "east-berlin", agents: 3 },
  { city: "cairo", agents: 2, cubes: 2, vans: ["neutral"] },
  { city: "lagos", cubes: 2 },
];

const CRISIS_PIECES_OUTBREAK: readonly BoardCityPieces[] = [
  { city: "washington", safehouse: "permanent", vans: ["allied"] },
  { city: "london", safehouse: "permanent", vans: ["allied"] },
  { city: "istanbul", safehouse: "permanent", vans: ["neutral"] },
  { city: "moscow", agents: 3, cubes: 2, vans: ["soviet"] },
  { city: "prague", agents: 3, cubes: 3 },
  { city: "east-berlin", agents: 3, cubes: 2 },
  { city: "warsaw", agents: 2, cubes: 1 },
  { city: "cairo", agents: 2, cubes: 3, vans: ["neutral"] },
  { city: "lagos", cubes: 3 },
  { city: "khartoum", cubes: 2 },
  { city: "algiers", cubes: 2 },
  { city: "novosibirsk", agents: 3, cubes: 2, safehouse: "temporary" },
  { city: "havana", agents: 2 },
];

const CRISIS_DREAD: DreadState = {
  threatRate: 4,
  primedAgents: ["moscow", "prague"],
  primedMedusa: ["cairo", "lagos"],
  medusaIntensity: 3,
  satelliteRegion: "europe",
  december: true,
};

const TRAVEL_DREAD: DreadState = {
  threatRate: 3,
  primedAgents: ["moscow"],
  primedMedusa: [],
  medusaIntensity: 0,
  satelliteRegion: "europe",
  december: false,
};

export type SuperCardState = {
  kicker: string;
  headline: string;
  accent: "espionage" | "medusa" | "blueprint" | "classified" | "attention";
  opacity: number;
  slidePx: number;
  align: "bottom-left" | "bottom-right";
};

export type TrailerFrameState = {
  timeMs: number;
  clockSec: number;
  shot: TrailerShot;
  /** Which major overlay replaces the 3D desk canvas ("desk" shows the live 3D desk). */
  activeStage: "desk" | "passport" | "handlers" | "cards" | "pearl";
  /** Cold open Saul Bass geometric iris (0 = closed crimson card, 1 = fully open onto desk). */
  irisOpen: number;
  /** Cold open typed telegraph chars count. */
  coldTypeChars: number;
  /** Additive blast / cut flash opacity (0..1) and color tone. */
  flashOpacity: number;
  flashTone: "warm" | "medusa" | "crimson";
  /** Final cinema fade-to-black curtain (0..1). */
  fadeToBlack: number;
  /** Cinematic supercard typography (null when clear). */
  superCard: SuperCardState | null;
  /** Grand finale Shot 10 title lockup progress (0 = hidden, 0..1 = active). */
  titleLockup: number;
  titleTypeChars: number;
  /** 3D Desk overlays */
  boardPieces: readonly BoardCityPieces[];
  satellites: readonly BoardSatellite[];
  explosions: readonly ExplosionSpec[];
  cameraShake: readonly [number, number, number];
  /** PassportBooklet state (Shot 02b & Shot 09b) */
  passportView: {
    affiliation: Affiliation;
    disguise: DisguiseId;
    coverScratched: number;
    burnStamp: number;
    zoom: number;
  };
  /** Character Handlers montage state (Shot 04 & Shot 08a) */
  handlerView: {
    active: "coop" | "morris" | "sabik-hidden" | "sabik-unmasked";
    localProgress: number;
    slamScale: number;
  };
  /** Cards tabletop slam state (Shot 05) */
  cardsView: {
    localMs: number;
    escalationSlam: number;
    flanksIn: number;
  };
  /** PEARL Infiltration Blueprint state (Shot 07 & Shot 09c) */
  pearlView: {
    openedDoors: number;
    door41Slammed: boolean;
    pawnRoom: RoomId;
    revealedTokens: Record<string, boolean>;
    tunnels: Record<string, boolean>;
    handIndex: number;
    zoom: number;
  };
};

function explosionProgress(timeMs: number, startMs: number, durationMs: number): number {
  if (timeMs < startMs || timeMs > startMs + durationMs) return 0;
  return clamp01((timeMs - startMs) / durationMs);
}

function shakeImpulse(timeMs: number, triggerMs: number, strength: number): number {
  const dt = timeMs - triggerMs;
  if (dt < 0 || dt > 620) return 0;
  return Math.exp(-dt / 155) * strength;
}

/** Pure deterministic frame evaluator for ANY timestamp `timeMs` in `[0, TRAILER_DURATION_MS]`. */
export function evaluateTrailerFrame(rawTimeMs: number): TrailerFrameState {
  const timeMs = Math.max(0, Math.min(TRAILER_DURATION_MS, rawTimeMs));
  const clockSec = timeMs / 1000;
  const shot = shotAt(timeMs);

  // Determine which full-screen surface is active right now.
  let activeStage: TrailerFrameState["activeStage"] = "desk";
  if (timeMs >= 4300 && timeMs < 6200) activeStage = "passport";
  else if (timeMs >= 9800 && timeMs < 12600) activeStage = "handlers";
  else if (timeMs >= 12600 && timeMs < 15600) activeStage = "cards";
  else if (timeMs >= 19200 && timeMs < 22000) activeStage = "pearl";
  else if (timeMs >= 22000 && timeMs < 22900) activeStage = "handlers";
  else if (timeMs >= 24100 && timeMs < 24400) activeStage = "passport";
  else if (timeMs >= 24400 && timeMs < 24700) activeStage = "pearl";

  // Shot 01 Cold Open Iris (0..920ms closed crimson title, 920..1450ms crisp slice open onto 3D desk).
  const irisOpen = timeMs < 920 ? 0 : smoothstep(920, 1480, timeMs);
  const coldTypeChars = Math.floor(clamp01((timeMs - 90) / 760) * 34);

  // Live 3D Explosions across Shots 06, 08b, 09d, and lingering smoke in Shot 10!
  const rawExplosions: ExplosionSpec[] = [
    { id: "moscow-incident", city: "moscow", kind: "incident", progress: explosionProgress(timeMs, 16000, 1750), seed: 11 },
    { id: "cairo-medusa", city: "cairo", kind: "medusa", progress: explosionProgress(timeMs, 17080, 1750), seed: 23 },
    { id: "prague-medusa", city: "prague", kind: "medusa", progress: explosionProgress(timeMs, 17920, 1500), seed: 37 },
    { id: "macro-briefcase", city: "moscow", kind: "briefcase", progress: explosionProgress(timeMs, 23520, 520), seed: 51 },
    { id: "climax-moscow", city: "moscow", kind: "incident", progress: explosionProgress(timeMs, 24700, 1600), seed: 67 },
    { id: "climax-berlin", city: "east-berlin", kind: "medusa", progress: explosionProgress(timeMs, 24730, 1550), seed: 79 },
    { id: "climax-cairo", city: "cairo", kind: "medusa", progress: explosionProgress(timeMs, 24760, 1550), seed: 89 },
  ];
  const explosions = rawExplosions.filter((e) => e.progress > 0);

  // Deterministic physical 3D camera shake from explosions & major impacts!
  const shakeAmp =
    shakeImpulse(timeMs, 16000, 0.022) +
    shakeImpulse(timeMs, 17080, 0.018) +
    shakeImpulse(timeMs, 17920, 0.016) +
    shakeImpulse(timeMs, 23520, 0.024) +
    shakeImpulse(timeMs, 24700, 0.026);
  const cameraShake: readonly [number, number, number] =
    shakeAmp > 0.0005
      ? [
          Math.sin(timeMs * 0.071) * shakeAmp,
          Math.cos(timeMs * 0.093) * shakeAmp * 0.65,
          Math.sin(timeMs * 0.059 + 1.3) * shakeAmp * 0.8,
        ]
      : [0, 0, 0];

  // Brief bright pyrotechnic flash pulses on detonations & Title Slam.
  let flashOpacity = 0;
  let flashTone: TrailerFrameState["flashTone"] = "warm";
  const checkFlash = (triggerMs: number, spanMs: number, peak: number, tone: TrailerFrameState["flashTone"]) => {
    const dt = timeMs - triggerMs;
    if (dt >= 0 && dt < spanMs) {
      const f = Math.pow(1 - dt / spanMs, 2.2) * peak;
      if (f > flashOpacity) {
        flashOpacity = f;
        flashTone = tone;
      }
    }
  };
  checkFlash(13380, 260, 0.28, "crimson");
  checkFlash(16000, 340, 0.42, "warm");
  checkFlash(17080, 320, 0.34, "medusa");
  checkFlash(17920, 280, 0.28, "medusa");
  checkFlash(23520, 320, 0.85, "warm");
  checkFlash(24700, 300, 0.48, "crimson");
  checkFlash(25000, 420, 0.65, "warm");

  // Board pieces & satellites evolve smoothly across the campaign narrative!
  let boardPieces: readonly BoardCityPieces[] = EARLY_PIECES;
  let satellites: readonly BoardSatellite[] = [];
  if (timeMs >= 6200 && timeMs < 15600) {
    boardPieces = TRAVEL_PIECES;
    satellites = [{ region: "europe", angle: (timeMs - 6200) * 0.00085 }];
  } else if (timeMs >= 15600 && timeMs < 17080) {
    boardPieces = CRISIS_PIECES_EARLY;
    satellites = [{ region: "europe", angle: (timeMs - 6200) * 0.0011 }];
  } else if (timeMs >= 17080) {
    boardPieces = CRISIS_PIECES_OUTBREAK;
    satellites = [
      { region: "europe", angle: (timeMs - 6200) * 0.0011 },
      { region: "asia", angle: (timeMs - 15000) * 0.00095 + 1.8 },
    ];
  }

  // PassportBooklet progression (Shot 02b: 4300-6200ms, Shot 09b: 24100-24400ms).
  let passportView: TrailerFrameState["passportView"] = {
    affiliation: "allied",
    disguise: "glasses",
    coverScratched: 2,
    burnStamp: 0,
    zoom: 1,
  };
  if (timeMs >= 4300 && timeMs < 4850) {
    const u = (timeMs - 4300) / 550;
    passportView = { affiliation: "allied", disguise: "glasses", coverScratched: 2, burnStamp: 0, zoom: 0.98 + u * 0.03 };
  } else if (timeMs >= 4850 && timeMs < 5350) {
    const u = (timeMs - 4850) / 500;
    passportView = { affiliation: "neutral", disguise: "shades", coverScratched: 5, burnStamp: 0, zoom: 1.0 + u * 0.03 };
  } else if (timeMs >= 5350 && timeMs < 6200) {
    const scratchStep = Math.min(10, 6 + Math.floor(clamp01((timeMs - 5350) / 420) * 4.5));
    const burnStamp = timeMs >= 5760 ? easeOutCubic((timeMs - 5760) / 180) : 0;
    passportView = {
      affiliation: "soviet",
      disguise: "fedora",
      coverScratched: timeMs >= 5760 ? 10 : scratchStep,
      burnStamp,
      zoom: 1.02 + clamp01((timeMs - 5350) / 850) * 0.04,
    };
  } else if (timeMs >= 24100 && timeMs < 24400) {
    passportView = { affiliation: "soviet", disguise: "fedora", coverScratched: 10, burnStamp: 1, zoom: 1.06 };
  }

  // Character Handlers montage (Shot 04: 9800-12600ms, Shot 08a: 22000-22900ms).
  let handlerView: TrailerFrameState["handlerView"] = { active: "coop", localProgress: 0, slamScale: 1 };
  if (timeMs >= 9800 && timeMs < 10720) {
    const u = clamp01((timeMs - 9800) / 920);
    handlerView = { active: "coop", localProgress: u, slamScale: 1.06 - easeOutCubic(u * 2.8) * 0.06 };
  } else if (timeMs >= 10720 && timeMs < 11620) {
    const u = clamp01((timeMs - 10720) / 900);
    handlerView = { active: "morris", localProgress: u, slamScale: 1.08 - easeOutCubic(u * 3.2) * 0.08 };
  } else if (timeMs >= 11620 && timeMs < 12600) {
    const u = clamp01((timeMs - 11620) / 980);
    handlerView = { active: "sabik-hidden", localProgress: u, slamScale: 1.06 - easeOutCubic(u * 2.8) * 0.06 };
  } else if (timeMs >= 22000 && timeMs < 22900) {
    const u = clamp01((timeMs - 22000) / 900);
    handlerView = { active: "sabik-unmasked", localProgress: u, slamScale: 1.0 + u * 0.06 };
  }

  // Shot 05 Cards tabletop spread (12600-15600ms).
  const cardsLocalMs = Math.max(0, timeMs - 12600);
  const cardsView = {
    localMs: cardsLocalMs,
    escalationSlam: timeMs >= 13380 ? easeOutCubic((timeMs - 13380) / 210) : 0,
    flanksIn: timeMs >= 14120 ? easeOutCubic((timeMs - 14120) / 360) : 0,
  };

  // Shot 07 & 09c PEARL Blueprint breach (19200-22000ms).
  const pearlLocalMs = timeMs >= 24400 ? 2800 : Math.max(0, timeMs - 19200);
  const openedDoors =
    pearlLocalMs < 350 ? 6 : pearlLocalMs < 750 ? 9 : pearlLocalMs < 1150 ? 12 : 14;
  const door41Slammed = pearlLocalMs >= 1980;
  const pawnRoom: RoomId =
    pearlLocalMs < 550
      ? "pearl-entrance"
      : pearlLocalMs < 1150
        ? "pearl-gatehouse"
        : pearlLocalMs < 1700
          ? "pearl-monitoring-room"
          : "pearl-records-room";
  const pearlCorridors = pack.sites.pearl.edges.filter((e) => !e.hatchway);
  const pearlHatches = pack.sites.pearl.edges.filter((e) => e.hatchway);
  const revealedCount =
    pearlLocalMs < 400 ? 0 : pearlLocalMs < 950 ? 4 : pearlLocalMs < 1500 ? 9 : pearlCorridors.length;
  const revealedTokens: Record<string, boolean> = {};
  for (let i = 0; i < Math.min(revealedCount, pearlCorridors.length); i++) {
    const edge = pearlCorridors[i]!;
    for (let slot = 0; slot < edge.securitySlots; slot++) {
      revealedTokens[`pearl:${edge.id}:${slot}`] = true;
    }
  }
  const tunnels: Record<string, boolean> = {};
  if (pearlLocalMs >= 1400) {
    for (const h of pearlHatches.slice(0, 2)) tunnels[`pearl:${h.id}`] = true;
  }
  const handIndex = pearlLocalMs < 900 ? 0 : pearlLocalMs < 1700 ? 2 : 1;
  const pearlView = {
    openedDoors,
    door41Slammed,
    pawnRoom,
    revealedTokens,
    tunnels,
    handIndex,
    zoom: 1.0 + clamp01(pearlLocalMs / 2800) * 0.04,
  };

  // Kinetic Supercards (bold 1962 editorial typography that enters crisply and clears before cuts).
  const buildSuper = (
    startMs: number,
    endMs: number,
    kicker: string,
    headline: string,
    accent: SuperCardState["accent"],
    align: SuperCardState["align"] = "bottom-left",
  ): SuperCardState | null => {
    if (timeMs < startMs || timeMs >= endMs) return null;
    const inP = easeOutCubic((timeMs - startMs) / 260);
    const outP = smoothstep(endMs - 220, endMs, timeMs);
    const opacity = inP * (1 - outP);
    return { kicker, headline, accent, opacity, slidePx: (1 - inP) * 18, align };
  };

  const superCard =
    buildSuper(1350, 2750, "OCTOBER 1962 · COLD WAR", "THE WORLD IS ON THE BRINK.", "classified") ??
    buildSuper(3050, 4280, "DIPLOMATIC COVER", "FORGE YOUR IDENTITY.", "attention") ??
    buildSuper(4480, 6160, "THREE PASSPORTS · ONE AGENT", "TRUST NO COVER.", "espionage", "bottom-right") ??
    buildSuper(6550, 9680, "LAND · SEA · AIR TRANSIT", "CROSS EVERY BORDER.", "attention") ??
    buildSuper(10000, 12550, "LANGLEY · DEAD DROPS · BETRAYAL", "EVERY HANDLER HAS A SECRET.", "espionage") ??
    buildSuper(13450, 15520, "ESCALATION · SATELLITES · SYMPTOMS", "ONE SLIP BLOWS THE MISSION.", "espionage") ??
    buildSuper(15850, 17200, "THREAT LEVEL 4 · INCIDENT", "CONTAIN THE SPY RING.", "espionage") ??
    buildSuper(17200, 19120, "BIOLOGICAL CONTAGION", "SURVIVE PROJECT MEDUSA.", "medusa") ??
    buildSuper(19450, 21920, "BOX 0003 · NOVOSIBIRSK", "INFILTRATE PEARL.", "blueprint", "bottom-right") ??
    buildSuper(22100, 23760, "OPS 76 · PERMANENT LEGACY", "12 MONTHS. ZERO UNDO.", "classified", "bottom-right");

  // Shot 10 Grand Finale Title Lockup (25000 - 28000ms).
  const titleLockup = timeMs >= 25000 ? easeOutCubic((timeMs - 25000) / 420) : 0;
  const titleTypeChars = timeMs >= 25350 ? Math.floor(clamp01((timeMs - 25350) / 900) * 52) : 0;
  const fadeToBlack = smoothstep(27350, 27980, timeMs);

  return {
    timeMs,
    clockSec,
    shot,
    activeStage,
    irisOpen,
    coldTypeChars,
    flashOpacity,
    flashTone,
    fadeToBlack,
    superCard,
    titleLockup,
    titleTypeChars,
    boardPieces,
    satellites,
    explosions,
    cameraShake,
    passportView,
    handlerView,
    cardsView,
    pearlView,
  };
}

/**
 * Applies exact deterministic 3D actor poses onto a live `Table`'s `Stage` for timestamp `timeMs`.
 * Guarantees frame-perfect scrubbing and identical forward/backward/capture rendering.
 */
export function applyDeskFrame(table: Table, timeMs: number) {
  const compiled = getCompiled();
  const poses = table.stage.poses;

  const setPose = (actor: string, next: Channels) => {
    const target = poses[actor];
    if (!target) return;
    for (const [k, v] of Object.entries(next)) target[k] = v;
  };

  // Baseline passport rest poses & deck card stack.
  for (const seat of SEATS) {
    const rest = passportRest(SEATS.indexOf(seat));
    setPose(`passport-${seat}`, { x: rest.x, y: rest.y, z: rest.z, ry: rest.ry, open: 0 });
  }
  TRIAL_CARDS.forEach((_, idx) => {
    const turn = [3, -4, 2, -2, 5][idx % 5]!;
    setPose(`card-${idx}`, {
      x: DECK.x,
      y: DECK.y + 0.0008 + idx * CARD_THICKNESS,
      z: DECK.z,
      rx: 0,
      ry: DECK.ry + turn,
      rz: 180,
    });
  });

  // Default calm standing pawns.
  setPose("pawn-black", standChannels("moscow"));
  setPose("pawn-green", standChannels("washington"));
  setPose("pawn-pink", standChannels("paris"));
  setPose("pawn-white", standChannels("cairo"));

  // Default calm months (JAN only) & threat slot 0.
  CAMPAIGN_MONTHS.forEach((_, idx) => setPose(`month-${idx}`, { crossed: 0 }));
  setPose("threat-marker", { ...threatSlotPose(0) });
  setPose("dread", dreadChannels(CALM_DREAD));
  setPose("ring", { x: 0, y: 0, z: 0, drawn: 0 });

  // --- SHOT 01 (0 - 2800ms): Low sweeping dolly across the Situation Room desk ---
  if (timeMs < 2800) {
    const t = smoothstep(850, 2780, timeMs);
    setPose("camera", lerpPose(CAM_COLD_START, CAM_WIDE_HERO, t));
    // Subtle hover ring drawing around Moscow right as camera settles!
    const moscowSpot = sheetToDesk({ x: CITY_POS.moscow.x, y: CITY_POS.moscow.y + 3 });
    setPose("ring", {
      x: moscowSpot.x,
      y: moscowSpot.y,
      z: moscowSpot.z,
      drawn: smoothstep(1850, 2450, timeMs),
    });
    return;
  }

  // --- SHOT 02a (2800 - 4300ms): Real compiled 3D Passport Throw & Camera Lean ---
  if (timeMs < 4300) {
    const localMs = (timeMs - 2800) * 0.88;
    const sampled = sample(compiled.passportThrow, localMs);
    if (sampled["passport-green"]) setPose("passport-green", sampled["passport-green"]);
    if (sampled.camera) setPose("camera", sampled.camera);
    setPose("month-0", { crossed: 1 });
    return;
  }

  // --- SHOT 03 (6200 - 9800ms): Simultaneous 3D Vehicle Morphs across the Globe ---
  if (timeMs < 15600) {
    const t = clamp01((timeMs - 6200) / 3600);
    setPose("camera", lerpPose(CAM_TRAVEL_START, CAM_TRAVEL_END, smoothstep(0, 1, t)));
    setPose("dread", dreadChannels(TRAVEL_DREAD));
    setPose("threat-marker", { ...threatSlotPose(3) });
    for (let m = 0; m < 6; m++) setPose(`month-${m}`, { crossed: 1 });

    // Stretch real compiled pawnHop timelines so every gleaming 3D vehicle morph reads crisply!
    const sampleHop = (tl: Timeline, actor: string, startMs: number, stretchMs: number) => {
      const local = clamp01((timeMs - startMs) / stretchMs) * tl.duration;
      const p = sample(tl, local)[actor];
      if (p) setPose(actor, p);
    };
    sampleHop(compiled.greenFlight, "pawn-green", 6350, 1950);
    sampleHop(compiled.pinkLaunch, "pawn-pink", 6950, 1850);
    sampleHop(compiled.blackRoadster, "pawn-black", 7550, 1800);
    setPose("pawn-white", standChannels("istanbul"));
    return;
  }

  // --- SHOT 06 (15600 - 22900ms): Threat 4 Crisis, Incident Detonation & MEDUSA Outbreaks ---
  if (timeMs < 22900) {
    const t = clamp01((timeMs - 15600) / 3600);
    setPose("camera", lerpPose(CAM_CRISIS_START, CAM_CRISIS_END, smoothstep(0, 1, t)));
    const threatT = easeOutCubic((timeMs - 15600) / 320);
    const tFrom = threatSlotPose(3);
    const tTo = threatSlotPose(5);
    setPose("threat-marker", {
      x: lerp(tFrom.x, tTo.x, threatT),
      y: lerp(tFrom.y, tTo.y, threatT) + Math.sin(threatT * Math.PI) * 0.025,
      z: lerp(tFrom.z, tTo.z, threatT),
      rx: lerp(tFrom.rx, tTo.rx, threatT),
      rz: lerp(tFrom.rz, tTo.rz, threatT),
    });
    // Rapid month cross-off sweep MAR -> NOV
    for (let m = 0; m < 11; m++) {
      const crossAt = 15600 + m * 120;
      setPose(`month-${m}`, { crossed: clamp01((timeMs - crossAt) / 140) });
    }
    const dreadBlend = smoothstep(15600, 17150, timeMs);
    setPose("dread", lerpPose(dreadChannels(TRAVEL_DREAD), dreadChannels(CRISIS_DREAD), dreadBlend));

    setPose("pawn-green", standChannels("london"));
    setPose("pawn-black", standChannels("moscow"));
    setPose("pawn-pink", standChannels("cairo"));
    setPose("pawn-white", standChannels("prague"));
    return;
  }

  // --- SHOT 08b (22900 - 23800ms): Ultra-Low 3D Macro Arsenal Sweep + Briefcase Blast ---
  if (timeMs < 23800) {
    const t = clamp01((timeMs - 22900) / 900);
    setPose("camera", lerpPose(CAM_MACRO_START, CAM_MACRO_END, smoothstep(0, 1, t)));
    setPose("dread", dreadChannels(CRISIS_DREAD));
    setPose("threat-marker", { ...threatSlotPose(5) });
    for (let m = 0; m < 11; m++) setPose(`month-${m}`, { crossed: 1 });
    setPose("pawn-black", standChannels("moscow"));
    setPose("pawn-white", standChannels("prague"));
    setPose("pawn-green", standChannels("east-berlin"));
    setPose("pawn-pink", standChannels("cairo"));
    return;
  }

  // --- SHOT 09a (23800 - 24100ms): Climax Cut 1 — Airliner skimming over crisis Europe! ---
  if (timeMs < 24100) {
    const t = clamp01((timeMs - 23800) / 300);
    setPose("camera", lerpPose({ x: -0.06, y: 0.56, z: 0.14, tx: -0.06, ty: 0.04, tz: -0.08 }, { x: 0.02, y: 0.52, z: 0.12, tx: 0.02, ty: 0.04, tz: -0.1 }, t));
    setPose("dread", dreadChannels(CRISIS_DREAD));
    setPose("threat-marker", { ...threatSlotPose(5) });
    for (let m = 0; m < 11; m++) setPose(`month-${m}`, { crossed: 1 });
    const midFlight = sample(compiled.greenFlight, compiled.greenFlight.duration * (0.44 + t * 0.16))["pawn-green"];
    if (midFlight) setPose("pawn-green", midFlight);
    return;
  }

  // --- SHOT 09d (24700 - 25000ms): Climax Cut 4 — Triple Midnight Eruption! ---
  if (timeMs < 25000) {
    const t = clamp01((timeMs - 24700) / 300);
    setPose("camera", lerpPose({ x: 0.1, y: 0.88, z: 0.32, tx: 0.12, ty: 0.01, tz: -0.06 }, { x: 0.08, y: 0.8, z: 0.28, tx: 0.12, ty: 0.01, tz: -0.06 }, t));
    setPose("dread", dreadChannels(CRISIS_DREAD));
    setPose("threat-marker", { ...threatSlotPose(5) });
    for (let m = 0; m < 12; m++) setPose(`month-${m}`, { crossed: 1 });
    return;
  }

  // --- SHOT 10 (25000 - 28000ms): Regal Outro Pull-Back over Smoldering December Desk ---
  const t = clamp01((timeMs - 25000) / 3000);
  setPose("camera", lerpPose(CAM_OUTRO_START, CAM_OUTRO_END, easeOutCubic(t)));
  setPose("dread", dreadChannels(CRISIS_DREAD));
  setPose("threat-marker", { ...threatSlotPose(5) });
  for (let m = 0; m < 12; m++) setPose(`month-${m}`, { crossed: 1 });
  setPose("pawn-green", standChannels("london"));
  setPose("pawn-black", standChannels("moscow"));
  setPose("pawn-pink", standChannels("cairo"));
  setPose("pawn-white", standChannels("washington"));
}

/** Ensures the 3D desk home camera matches the canonical layout when reset. */
export const DESK_HOME_CAMERA = CAMERA.home;
