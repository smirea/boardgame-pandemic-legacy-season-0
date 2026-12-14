import type { Evaluation, PlayerView } from "@repo/game";

export type AudioPeriod =
  | "lobby"
  | "prologue"
  | "act1-espionage"
  | "medusa-dawn"
  | "act2-paranoia"
  | "infiltration"
  | "act3-schism"
  | "december-crisis"
  | "confrontation"
  | "upkeep"
  | "victory"
  | "defeat"
  | "epilogue";

export type FoleyCue =
  // Existing 12 canonical cues (kept 100% backwards-compatible)
  | "paper-slide"
  | "paper-rip"
  | "folder-tuck"
  | "box-lid"
  | "door-peel"
  | "typewriter"
  | "foil-scratch"
  | "stamp-thump"
  | "radar-ping"
  | "radio-click"
  | "radio-static"
  | "briefcase-clasp"
  | "briefcase-blast"
  // Full tabletop interaction foley
  | "pawn-pickup"
  | "pawn-place"
  | "vehicle-car"
  | "vehicle-boat"
  | "vehicle-plane"
  | "van-roll"
  | "agent-add"
  | "agent-neutralize"
  | "cube-add"
  | "cube-treat"
  | "safehouse-build"
  | "checkpoint-place"
  | "action-token-clink"
  | "card-deal"
  | "card-flip"
  | "card-play"
  | "card-discard"
  | "deck-shuffle"
  | "symptom-lock"
  | "weapon-shears"
  | "weapon-shredder"
  | "weapon-match"
  | "weapon-acid"
  | "contact-strike"
  | "sticker-press"
  | "false-bottom-pry"
  | "briefcase-knock"
  | "security-token-flip"
  | "security-token-match"
  | "security-alarm"
  | "hatchway-unlock"
  | "incident-hit"
  | "outbreak-surge"
  | "pursuit-step"
  | "consensus-vote"
  | "ui-hover"
  | "ui-confirm"
  | "ui-undo"
  | "ui-reject";

export type StingerKind =
  | "escalation"
  | "incident"
  | "outbreak"
  | "alias-burned"
  | "box-reveal"
  | "false-bottom"
  | "objective-complete"
  | "objective-fail"
  | "morris-takeover"
  | "sabik-unmask"
  | "victory"
  | "defeat"
  | "epilogue";

export type AudioStateSnapshot = {
  period: AudioPeriod;
  auditionPressure?: number;
  month: number;
  threatLevel: 2 | 3 | 4;
  primedAgentCities: number;
  primedMedusaCities: number;
  agentLoad: number;
  diseaseLoad: number;
  incidents: number;
  outbreaks: number;
  pursuitCities: number;
  turnsLeft: number | null;
  resolvingThreats: boolean;
  minCoverLeft: number;
  satellitesActive: number;
  inInfiltration: boolean;
  escalationActive: boolean;
  confrontationDrop: boolean;
};

export type AudioMixSettings = {
  muted: boolean;
  master: number;
  music: number;
  sfx: number;
  voice: number;
  voiceEnabled: boolean;
  voiceRate: number;
};

export const DEFAULT_AUDIO_SNAPSHOT: AudioStateSnapshot = {
  period: "lobby",
  month: 0,
  threatLevel: 2,
  primedAgentCities: 0,
  primedMedusaCities: 0,
  agentLoad: 0,
  diseaseLoad: 0,
  incidents: 0,
  outbreaks: 0,
  pursuitCities: 0,
  turnsLeft: null,
  resolvingThreats: false,
  minCoverLeft: 10,
  satellitesActive: 0,
  inInfiltration: false,
  escalationActive: false,
  confrontationDrop: false,
};

export function evaluationMusic(evaluation: Evaluation | null) {
  if (evaluation === "SUCCEEDING") return "victory";
  if (evaluation === "FAILING") return "defeat";
  return "upkeep";
}

export function deriveAudioSnapshot(view: PlayerView | null, accent?: AudioPeriod, awaitingBriefing = view?.phase === "lobby"): AudioStateSnapshot {
  if (!view) return { ...DEFAULT_AUDIO_SNAPSHOT };
  const c = view.campaign;
  const g = view.game;
  const month = c.month;

  let period: AudioPeriod;
  if (accent) {
    period = accent;
  } else if (view.phase === "finished" || (month === 12 && c.readings.some(r => /^legacy\/(sealed-)?12-06$/.test(r.ref)))) {
    period = "epilogue";
  } else if (view.phase === "upkeep") {
    period = "upkeep";
  } else if (view.phase === "over" || view.phase === "postgame") {
    period = evaluationMusic(g?.outcome?.evaluation ?? null);
  } else if (awaitingBriefing) {
    period = "lobby";
  } else if (g && Object.values(g.players).some((p) => p.infiltration !== null)) {
    period = "infiltration";
  } else if (month === 0) {
    period = "prologue";
  } else if (month <= 2) {
    period = "act1-espionage";
  } else if (month <= 4) {
    period = "medusa-dawn";
  } else if (month <= 9) {
    period = "act2-paranoia";
  } else if (month <= 11) {
    period = "act3-schism";
  } else {
    period = "december-crisis";
  }

  let agents = 0;
  let cubes = 0;
  let pursuitCities = 0;
  let primedAgentCities = 0;
  let primedMedusaCities = 0;
  let minCoverLeft = 10;
  let satellitesActive = 0;
  let inInfiltration = false;
  let escalationActive = false;
  let threatLevel: 2 | 3 | 4 = 2;

  if (g) {
    threatLevel = g.threatLevel >= 4 ? 4 : g.threatLevel >= 3 ? 3 : 2;
    satellitesActive = g.satellites.length;
    escalationActive = g.pendingTop?.t === "escalation" || !!g.escalationsInPlay?.length;
    for (const ct of Object.values(g.cities)) {
      agents += ct.agents;
      cubes += ct.diseaseCubes;
      if (ct.pursuit) pursuitCities++;
      if (ct.agents >= 3) primedAgentCities += 1;
      if (ct.diseaseCubes >= 3) primedMedusaCities += 1;
    }
    for (const pl of Object.values(g.players)) {
      if (pl.infiltration) inInfiltration = true;
      if (pl.passport && pl.activeAlias) {
        const alias = c.passports[pl.passport].aliases[pl.activeAlias];
        const left = Math.max(0, alias.coverTrackLength - alias.coverScratched);
        if (left < minCoverLeft) minCoverLeft = left;
      }
    }
  }

  return {
    period,
    month,
    threatLevel,
    primedAgentCities,
    primedMedusaCities,
    agentLoad: agents / Math.max(1, agents + (g?.supplies.agents ?? 0)),
    diseaseLoad: cubes / Math.max(1, c.diseaseCubeSupplyMax),
    incidents: g?.stats.incidents ?? 0,
    outbreaks: g?.stats.outbreaks ?? 0,
    pursuitCities,
    turnsLeft: g && view.phase.startsWith("playing.") ? g.insights.playerDeck.turnsLeft : null,
    resolvingThreats: view.phase === "playing.threat" || view.phase === "playing.draw",
    minCoverLeft,
    satellitesActive,
    inInfiltration,
    escalationActive,
    confrontationDrop: period === "confrontation",
  };
}
