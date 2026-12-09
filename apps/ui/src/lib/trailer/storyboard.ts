import { createMilestoneScenario, type CityId, type MilestoneId } from "@repo/game";
import {
  createVideoTimeline,
  type CompiledVideoShot,
} from "@stefan.inc/boardgame-engine";

export const TRAILER_FPS = 30;

export type TrailerShotId =
  | "cold-open"
  | "forged-covers"
  | "covert-travel"
  | "the-handlers"
  | "escalation"
  | "detonation-medusa"
  | "pearl-breach"
  | "the-unmasking"
  | "climax-montage"
  | "title-slam";

export type TrailerShotMeta = {
  milestone: MilestoneId;
};

export type TrailerCuePayload = {
  city?: CityId;
  explosionKind?: "incident" | "medusa" | "briefcase";
  seed?: number;
};

export type TrailerShot = CompiledVideoShot<TrailerShotId, TrailerShotMeta>;

export const TRAILER_TIMELINE = createVideoTimeline<
  TrailerShotId,
  TrailerShotMeta,
  TrailerCuePayload
>(TRAILER_FPS)
  .shot({
    id: "cold-open",
    code: "SHOT 01",
    title: "Cold Open — Saul Bass Iris & Situation Room",
    durationMs: 2800,
    surfaceLabel: "Saul Bass Iris → 3D Desk",
    cameraNote: "Low sweeping dolly rising from the glowing ashtray across the folded 1962 world map.",
    actionSummary: "Geometric crimson iris slices open onto the lamp-lit walnut desk with 4 live agent standees.",
    audioNote: "Desk lamp click, typewriter clacks, smoky upright bass ostinato, vibraphone chord.",
    meta: { milestone: "prologue-play" },
  })
  .shot({
    id: "forged-covers",
    code: "SHOT 02",
    title: "Three Passports, One Agent",
    durationMs: 3400,
    surfaceLabel: "3D Passport Throw → PassportBooklet",
    cameraNote: "Camera leans over throwing 3D passport, whip-cutting to open security spread.",
    actionSummary: "Green passport spins open on map; cycles Allied → Neutral → Soviet leather, disguises snap on, cover scratches to ALIAS BURNED.",
    audioNote: "Leather slap, paper flicks, metallic cover-foil scrape, crimson stamp thump at 5.8s.",
    meta: { milestone: "august-soviet" },
  })
  .shot({
    id: "covert-travel",
    code: "SHOT 03",
    title: "Covert Travel — 3D Vehicle Morphs",
    durationMs: 3600,
    surfaceLabel: "3D Desk + BoardPieces + Pawn Vehicles",
    cameraNote: "Low tracking sweep across Atlantic & Europe as 3 pawns morph mid-flight.",
    actionSummary: "Twin-prop airliner flies Washington → London, coastal launch cuts Algiers → Cairo, spy roadster tears East Berlin → Moscow beneath an orbiting Recon Satellite.",
    audioNote: "Swinging brushed jazz snare & ride kick in, stereo prop/roadster flybys, radar sonar ping.",
    meta: { milestone: "july-satellites" },
  })
  .shot({
    id: "the-handlers",
    code: "SHOT 04",
    title: "The Handlers & The Conspiracy",
    durationMs: 2800,
    surfaceLabel: "CAST_ROSTER + PaperSheet",
    cameraNote: "Punchy 3-beat overhead dossier slams onto dark walnut wood.",
    actionSummary: "Coop's coffee-ringed memo snaps into Dr. Morris's crimson-ruled UPDATE takeover, then Sabik's shadowed dead-drop slip.",
    audioNote: "Three crisp paper impacts, sudden cold sting on Morris, dark bowed cello on Sabik.",
    meta: { milestone: "may-morris" },
  })
  .shot({
    id: "escalation",
    code: "SHOT 05",
    title: "Escalation & The Cards That Hunt You",
    durationMs: 3000,
    surfaceLabel: "CityCard + DeckCard on DeskSurface",
    cameraNote: "Overhead snap-zoom onto fanned City Cards as ESCALATION slams center frame.",
    actionSummary: "Moscow, East Berlin & Havana cards fan across the desk before ESCALATION, Recon Satellite & Symptom cards slam down.",
    audioNote: "Riffle fan, massive brass stab on ESCALATION, rising orchestral string tension.",
    meta: { milestone: "april-play" },
  })
  .shot({
    id: "detonation-medusa",
    code: "SHOT 06",
    title: "Incident Detonation & MEDUSA Outbreak",
    durationMs: 3600,
    surfaceLabel: "3D Desk + BoardPieces + ExplosionBurst",
    cameraNote: "Dramatic push-in over Europe & Africa with physical 3D camera shake on blast impacts.",
    actionSummary: "Threat jumps to 4, months slash to DEC, Moscow erupts in a 3-agent Incident explosion while green MEDUSA bio-outbreaks detonate across Cairo & Prague.",
    audioNote: "Riser into 3 frame-locked concussive explosions, sub-bass shockwaves, MEDUSA bio-drone.",
    meta: { milestone: "december-cia" },
  })
  .shot({
    id: "pearl-breach",
    code: "SHOT 07",
    title: "Breach PEARL Compound",
    durationMs: 2800,
    surfaceLabel: "InfiltrationBlueprint (PEARL 17-Room)",
    cameraNote: "Architectural cyanotype wipe panning subtly into the unfolding 14-door floor plan.",
    actionSummary: "Sealed doors D7–D14 peel open, Security Tokens flip & glow gold-matched to the City Card hand, agent enters Records Room as Door 41 slams crimson.",
    audioNote: "Blueprint snap, perforated tear clicks, keypad tones, Door 41 heavy stamp.",
    meta: { milestone: "september-pearl" },
  })
  .shot({
    id: "the-unmasking",
    code: "SHOT 08",
    title: "Sabik Unmasked & Tabletop Arsenal",
    durationMs: 1800,
    surfaceLabel: "Sabik COdA Reveal → 3D Macro Sweep + Flash Blast",
    cameraNote: "Stark shadow push-in on Sabik unmasked, hard-cutting to low 3D piece macro & white-hot blast.",
    actionSummary: "Music cuts to heartbeat as translucent COdA-scarred Sabik confronts the table, then a rapid macro sweep across 3D vans & cubes explodes white-hot.",
    audioNote: "Sudden silence cut, double heartbeat thud, high glassy sting, briefcase blast.",
    meta: { milestone: "november-offer" },
  })
  .shot({
    id: "climax-montage",
    code: "SHOT 09",
    title: "4-Beat Climax Surge",
    durationMs: 1200,
    surfaceLabel: "4 × 0.30s Beat-Locked Hard Cuts",
    cameraNote: "Four 300ms staccato cuts locked directly to booming snare & brass hits.",
    actionSummary: "Airliner banking over crisis globe → 3 Passports fanned → PEARL LION'S TOOTH alarm → triple December midnight explosions.",
    audioNote: "Four escalating snare + brass staccato impacts accelerating into final braam.",
    meta: { milestone: "december-sabik" },
  })
  .shot({
    id: "title-slam",
    code: "SHOT 10",
    title: "Saul Bass Grand Finale Title Slam",
    durationMs: 3000,
    surfaceLabel: "Saul Bass Venetian Blinds + End Lockup",
    cameraNote: "Slow regal pull-back over the smoldering midnight desk behind kinetic Saul Bass geometry.",
    actionSummary: "Colossal title lockup slams into place with Allied, Neutral & Soviet medallions, typewriter footer types in, crisp cinema fade to black.",
    audioNote: "Colossal D-minor cinema brass & sub-bass braam resolving on lingering Dm9 vibraphone chord.",
    meta: { milestone: "december-cia" },
  })

  // Frame-locked 3D explosions, impacts, flashes & camera shakes
  .cue({
    id: "alias-burned-stamp",
    kind: "stamp",
    color: "var(--signal-espionage)",
    at: { shot: "forged-covers", offsetMs: 2980 },
    durationMs: 260,
  })
  .cue({
    id: "escalation-slam",
    kind: "slam",
    color: "var(--signal-espionage)",
    at: { shot: "escalation", offsetMs: 780 },
    durationMs: 260,
    flash: 0.28,
    flashTone: "crimson",
  })
  .cue({
    id: "moscow-incident",
    kind: "explosion",
    color: "var(--signal-espionage)",
    at: { shot: "detonation-medusa", offsetMs: 400 },
    durationMs: 1750,
    shake: 0.022,
    flash: 0.42,
    flashTone: "warm",
    payload: { city: "moscow", explosionKind: "incident", seed: 11 },
  })
  .cue({
    id: "cairo-medusa",
    kind: "explosion",
    color: "var(--signal-medusa)",
    at: { shot: "detonation-medusa", offsetMs: 1480 },
    durationMs: 1750,
    shake: 0.018,
    flash: 0.34,
    flashTone: "medusa",
    payload: { city: "cairo", explosionKind: "medusa", seed: 23 },
  })
  .cue({
    id: "prague-medusa",
    kind: "explosion",
    color: "var(--signal-medusa)",
    at: { shot: "detonation-medusa", offsetMs: 2320 },
    durationMs: 1500,
    shake: 0.016,
    flash: 0.28,
    flashTone: "medusa",
    payload: { city: "prague", explosionKind: "medusa", seed: 37 },
  })
  .cue({
    id: "door-41-slam",
    kind: "stamp",
    color: "var(--signal-blueprint)",
    at: { shot: "pearl-breach", offsetMs: 1980 },
    durationMs: 260,
  })
  .cue({
    id: "macro-briefcase",
    kind: "explosion",
    color: "var(--signal-attention)",
    at: { shot: "the-unmasking", offsetMs: 1520 },
    durationMs: 520,
    shake: 0.024,
    flash: 0.85,
    flashTone: "warm",
    payload: { city: "moscow", explosionKind: "briefcase", seed: 51 },
  })
  .cue({
    id: "climax-moscow",
    kind: "explosion",
    color: "var(--signal-espionage)",
    at: { shot: "climax-montage", offsetMs: 900 },
    durationMs: 1600,
    shake: 0.026,
    flash: 0.48,
    flashTone: "crimson",
    payload: { city: "moscow", explosionKind: "incident", seed: 67 },
  })
  .cue({
    id: "climax-berlin",
    kind: "explosion",
    color: "var(--signal-medusa)",
    at: { shot: "climax-montage", offsetMs: 930 },
    durationMs: 1550,
    payload: { city: "east-berlin", explosionKind: "medusa", seed: 79 },
  })
  .cue({
    id: "climax-cairo",
    kind: "explosion",
    color: "var(--signal-medusa)",
    at: { shot: "climax-montage", offsetMs: 960 },
    durationMs: 1550,
    payload: { city: "cairo", explosionKind: "medusa", seed: 89 },
  })
  .cue({
    id: "title-braam",
    kind: "braam",
    color: "var(--signal-espionage)",
    at: { shot: "title-slam", offsetMs: 0 },
    durationMs: 420,
    flash: 0.65,
    flashTone: "warm",
  })

  // Kinetic 1962 editorial supercards
  .superCard({ id: "sup-cold", kicker: "OCTOBER 1962 · COLD WAR", headline: "THE WORLD IS ON THE BRINK.", accent: "classified", at: 1350, durationMs: 1400 })
  .superCard({ id: "sup-cover", kicker: "DIPLOMATIC COVER", headline: "FORGE YOUR IDENTITY.", accent: "attention", at: 3050, durationMs: 1230 })
  .superCard({ id: "sup-passports", kicker: "THREE PASSPORTS · ONE AGENT", headline: "TRUST NO COVER.", accent: "espionage", align: "bottom-right", at: 4480, durationMs: 1680 })
  .superCard({ id: "sup-transit", kicker: "LAND · SEA · AIR TRANSIT", headline: "CROSS EVERY BORDER.", accent: "attention", at: 6550, durationMs: 3130 })
  .superCard({ id: "sup-handlers", kicker: "LANGLEY · DEAD DROPS · BETRAYAL", headline: "EVERY HANDLER HAS A SECRET.", accent: "espionage", at: 10000, durationMs: 2550 })
  .superCard({ id: "sup-escalation", kicker: "ESCALATION · SATELLITES · SYMPTOMS", headline: "ONE SLIP BLOWS THE MISSION.", accent: "espionage", at: 13450, durationMs: 2070 })
  .superCard({ id: "sup-threat4", kicker: "THREAT LEVEL 4 · INCIDENT", headline: "CONTAIN THE SPY RING.", accent: "espionage", at: 15850, durationMs: 1350 })
  .superCard({ id: "sup-medusa", kicker: "BIOLOGICAL CONTAGION", headline: "SURVIVE PROJECT MEDUSA.", accent: "medusa", at: 17200, durationMs: 1920 })
  .superCard({ id: "sup-pearl", kicker: "BOX 0003 · NOVOSIBIRSK", headline: "INFILTRATE PEARL.", accent: "blueprint", align: "bottom-right", at: 19450, durationMs: 2470 })
  .superCard({ id: "sup-legacy", kicker: "OPS 76 · PERMANENT LEGACY", headline: "12 MONTHS. ZERO UNDO.", accent: "classified", align: "bottom-right", at: 22100, durationMs: 1660 })
  .build();

TRAILER_TIMELINE.validate();

export const TRAILER_DURATION_MS = TRAILER_TIMELINE.durationMs;
export const TRAILER_TOTAL_FRAMES = TRAILER_TIMELINE.totalFrames;
export const TRAILER_SHOTS: readonly TrailerShot[] = TRAILER_TIMELINE.shots;
export const POSTER_TIME_MS = 26_600;

export function shotAt(timeMs: number): TrailerShot {
  return TRAILER_TIMELINE.shotAt(timeMs);
}

export type MilestoneTelemetry = {
  milestone: MilestoneId;
  monthLabel: string;
  threatRate: number;
  agentsOnBoard: number;
  cubesOnBoard: number;
  safehouses: number;
  activeObjectives: number;
  passportsCount: number;
};

const telemetryCache = new Map<MilestoneId, MilestoneTelemetry>();

const MONTH_LABELS = [
  "PROLOGUE",
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
] as const;

/** Queries the live `@repo/game` engine for real rule-valid campaign metrics backing each trailer shot. */
export function getMilestoneTelemetry(milestone: MilestoneId): MilestoneTelemetry {
  const cached = telemetryCache.get(milestone);
  if (cached) return cached;
  const session = createMilestoneScenario(milestone, { seed: 1962 });
  const { world } = session.state;
  const g = world.game;
  let agentsOnBoard = 0;
  let cubesOnBoard = 0;
  let safehouses = 0;
  if (g) {
    for (const city of Object.values(g.locations)) {
      agentsOnBoard += city.agents;
      cubesOnBoard += city.diseaseCubes;
      if (city.safehouse) safehouses += 1;
    }
  }
  const passportsCount = Object.values(world.campaign.passports).reduce(
    (sum, p) => sum + Object.keys(p.aliases).length,
    0,
  );
  const data: MilestoneTelemetry = {
    milestone,
    monthLabel: MONTH_LABELS[world.campaign.month] ?? `MONTH ${world.campaign.month}`,
    threatRate: g ? [2, 2, 2, 3, 3, 4][Math.min(5, g.threatLevelIndex)] ?? 2 : 2,
    agentsOnBoard,
    cubesOnBoard,
    safehouses,
    activeObjectives: g ? g.objectives.length : 0,
    passportsCount,
  };
  telemetryCache.set(milestone, data);
  return data;
}
