import { createMilestoneScenario, type MilestoneId } from "@repo/game";

export const TRAILER_DURATION_MS = 28_000;
export const TRAILER_FPS = 30;
export const TRAILER_TOTAL_FRAMES = Math.round((TRAILER_DURATION_MS / 1000) * TRAILER_FPS);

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

export type TrailerShot = {
  id: TrailerShotId;
  index: number;
  code: string;
  title: string;
  startMs: number;
  endMs: number;
  milestone: MilestoneId;
  surface: string;
  superKicker: string;
  superHeadline: string;
  cameraNote: string;
  actionSummary: string;
  audioNote: string;
};

export const TRAILER_SHOTS: readonly TrailerShot[] = [
  {
    id: "cold-open",
    index: 1,
    code: "SHOT 01",
    title: "Cold Open — Saul Bass Iris & Situation Room",
    startMs: 0,
    endMs: 2800,
    milestone: "prologue-play",
    surface: "Saul Bass Iris → 3D Desk",
    superKicker: "OCTOBER 1962 · EYES ONLY",
    superHeadline: "THE WORLD IS ON THE BRINK",
    cameraNote: "Low sweeping dolly rising from the glowing ashtray across the folded 1962 world map.",
    actionSummary: "Geometric crimson iris slices open onto the lamp-lit walnut desk with 4 live agent standees.",
    audioNote: "Desk lamp click, typewriter clacks, smoky upright bass ostinato, vibraphone chord.",
  },
  {
    id: "forged-covers",
    index: 2,
    code: "SHOT 02",
    title: "Three Passports, One Agent",
    startMs: 2800,
    endMs: 6200,
    milestone: "august-soviet",
    surface: "3D Passport Throw → PassportBooklet",
    superKicker: "THREE AFFILIATIONS · LIVE DISGUISES",
    superHeadline: "FORGE YOUR COVER. TRUST NO IDENTITY.",
    cameraNote: "Camera leans over throwing 3D passport, whip-cutting to open security spread.",
    actionSummary: "Green passport spins open on map; cycles Allied → Neutral → Soviet leather, disguises snap on, cover scratches to ALIAS BURNED.",
    audioNote: "Leather slap, paper flicks, metallic cover-foil scrape, crimson stamp thump at 5.8s.",
  },
  {
    id: "covert-travel",
    index: 3,
    code: "SHOT 03",
    title: "Covert Travel — 3D Vehicle Morphs",
    startMs: 6200,
    endMs: 9800,
    milestone: "july-satellites",
    surface: "3D Desk + BoardPieces + Pawn Vehicles",
    superKicker: "LAND · SEA · AIR COVERT TRANSIT",
    superHeadline: "CROSS EVERY BORDER.",
    cameraNote: "Low tracking sweep across Atlantic & Europe as 3 pawns morph mid-flight.",
    actionSummary: "Twin-prop airliner flies Washington → London, coastal launch cuts Algiers → Cairo, spy roadster tears East Berlin → Moscow beneath an orbiting Recon Satellite.",
    audioNote: "Swinging brushed jazz snare & ride kick in, stereo prop/roadster flybys, radar sonar ping.",
  },
  {
    id: "the-handlers",
    index: 4,
    code: "SHOT 04",
    title: "The Handlers & The Conspiracy",
    startMs: 9800,
    endMs: 12600,
    milestone: "may-morris",
    surface: "CAST_ROSTER + PaperSheet",
    superKicker: "COOP · DR. HELEN MORRIS · AGENT SABIK",
    superHeadline: "EVERY HANDLER HAS A SECRET.",
    cameraNote: "Punchy 3-beat overhead dossier slams onto dark walnut wood.",
    actionSummary: "Coop's coffee-ringed memo snaps into Dr. Morris's crimson-ruled UPDATE takeover, then Sabik's shadowed dead-drop slip.",
    audioNote: "Three crisp paper impacts, sudden cold sting on Morris, dark bowed cello on Sabik.",
  },
  {
    id: "escalation",
    index: 5,
    code: "SHOT 05",
    title: "Escalation & The Cards That Hunt You",
    startMs: 12600,
    endMs: 15600,
    milestone: "april-play",
    surface: "CityCard + DeckCard on DeskSurface",
    superKicker: "THREAT DECK · SATELLITES · SYMPTOMS",
    superHeadline: "ONE SLIP BLOWS THE MISSION.",
    cameraNote: "Overhead snap-zoom onto fanned City Cards as ESCALATION slams center frame.",
    actionSummary: "Moscow, East Berlin & Havana cards fan across the desk before ESCALATION, Recon Satellite & Symptom cards slam down.",
    audioNote: "Riffle fan, massive brass stab on ESCALATION, rising orchestral string tension.",
  },
  {
    id: "detonation-medusa",
    index: 6,
    code: "SHOT 06",
    title: "Incident Detonation & MEDUSA Outbreak",
    startMs: 15600,
    endMs: 19200,
    milestone: "december-cia",
    surface: "3D Desk + BoardPieces + ExplosionBurst",
    superKicker: "THREAT LEVEL 4 · PROJECT MEDUSA",
    superHeadline: "SURVIVE PROJECT MEDUSA.",
    cameraNote: "Dramatic push-in over Europe & Africa with physical 3D camera shake on blast impacts.",
    actionSummary: "Threat jumps to 4, months slash to DEC, Moscow erupts in a 3-agent Incident explosion while green MEDUSA bio-outbreaks detonate across Cairo & Prague.",
    audioNote: "Riser into 3 frame-locked concussive explosions, sub-bass shockwaves, MEDUSA bio-drone.",
  },
  {
    id: "pearl-breach",
    index: 7,
    code: "SHOT 07",
    title: "Breach PEARL Compound",
    startMs: 19200,
    endMs: 22000,
    milestone: "september-pearl",
    surface: "InfiltrationBlueprint (PEARL 17-Room)",
    superKicker: "BOX 0003 · NOVOSIBIRSK FACILITY",
    superHeadline: "INFILTRATE PEARL.",
    cameraNote: "Architectural cyanotype wipe panning subtly into the unfolding 14-door floor plan.",
    actionSummary: "Sealed doors D7–D14 peel open, Security Tokens flip & glow gold-matched to the City Card hand, agent enters Records Room as Door 41 slams crimson.",
    audioNote: "Blueprint snap, perforated tear clicks, keypad tones, Door 41 heavy stamp.",
  },
  {
    id: "the-unmasking",
    index: 8,
    code: "SHOT 08",
    title: "Sabik Unmasked & Tabletop Arsenal",
    startMs: 22000,
    endMs: 23800,
    milestone: "november-offer",
    surface: "Sabik COdA Reveal → 3D Macro Sweep + Flash Blast",
    superKicker: "OPS 76 · AN OFFER",
    superHeadline: "12 MONTHS. PERMANENT CONSEQUENCES.",
    cameraNote: "Stark shadow push-in on Sabik unmasked, hard-cutting to low 3D piece macro & white-hot blast.",
    actionSummary: "Music cuts to heartbeat as translucent COdA-scarred Sabik confronts the table, then a rapid macro sweep across 3D vans & cubes explodes white-hot.",
    audioNote: "Sudden silence cut, double heartbeat thud, high glassy sting, briefcase blast.",
  },
  {
    id: "climax-montage",
    index: 9,
    code: "SHOT 09",
    title: "4-Beat Climax Surge",
    startMs: 23800,
    endMs: 25000,
    milestone: "december-sabik",
    surface: "4 × 0.30s Beat-Locked Hard Cuts",
    superKicker: "ONE CHANCE ONLY",
    superHeadline: "",
    cameraNote: "Four 300ms staccato cuts locked directly to booming snare & brass hits.",
    actionSummary: "Airliner banking over crisis globe → 3 Passports fanned → PEARL LION'S TOOTH alarm → triple December midnight explosions.",
    audioNote: "Four escalating snare + brass staccato impacts accelerating into final braam.",
  },
  {
    id: "title-slam",
    index: 10,
    code: "SHOT 10",
    title: "Saul Bass Grand Finale Title Slam",
    startMs: 25000,
    endMs: 28000,
    milestone: "december-cia",
    surface: "Saul Bass Venetian Blinds + End Lockup",
    superKicker: "1962 · FULL 12-MONTH CO-OP LEGACY ENGINE",
    superHeadline: "PANDEMIC LEGACY: SEASON 0",
    cameraNote: "Slow regal pull-back over the smoldering midnight desk behind kinetic Saul Bass geometry.",
    actionSummary: "Colossal title lockup slams into place with Allied, Neutral & Soviet medallions, typewriter footer types in, crisp cinema fade to black.",
    audioNote: "Colossal D-minor cinema brass & sub-bass braam resolving on lingering Dm9 vibraphone chord.",
  },
] as const;

export function shotAt(timeMs: number): TrailerShot {
  const t = Math.max(0, Math.min(TRAILER_DURATION_MS - 1, timeMs));
  return TRAILER_SHOTS.find((s) => t >= s.startMs && t < s.endMs) ?? TRAILER_SHOTS[TRAILER_SHOTS.length - 1]!;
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
