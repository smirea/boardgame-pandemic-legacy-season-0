import type { Phase, PlayerView } from "@repo/game";
import type { AudioDirectorState, CampaignAct, SpeakerId } from "../contracts.ts";
import { ACT_SCORES, clamp01 } from "./theory.ts";

export type DirectorOptions = {
  storySpeaker?: SpeakerId | null;
  dramaticSilence?: boolean;
  voiceDucking?: boolean;
};

export function actForMonth(month: number): CampaignAct {
  if (month >= 12) return "act3-finale";
  if (month >= 9) return "act3-pearl";
  if (month >= 5) return "act2-morris";
  if (month >= 3) return "act2-medusa";
  return "act1-espionage";
}

/** Saturating 0..1 curve: the first incident matters far more than the fifth. */
function saturate(count: number, halfAt: number): number {
  return count <= 0 ? 0 : 1 - Math.pow(0.5, count / halfAt);
}

const IN_GAME_PHASES = new Set<Phase>([
  "setup.legacy",
  "setup.threat",
  "setup.events",
  "setup.aliases",
  "playing.surveillance",
  "playing.actions",
  "playing.draw",
  "playing.threat",
  "over",
]);

export type TensionBreakdown = {
  threat: number;
  incidents: number;
  outbreaks: number;
  primed: number;
  pursuit: number;
  satellites: number;
  escalation: number;
  cover: number;
  dread: number;
};

/** Each pressure's share of the 0..1 crisis meter; weights sum past 1 so a board on fire pins the meter. */
const WEIGHTS: Omit<TensionBreakdown, "dread"> = {
  threat: 0.22,
  incidents: 0.16,
  outbreaks: 0.16,
  primed: 0.18,
  pursuit: 0.08,
  satellites: 0.06,
  escalation: 0.14,
  cover: 0.1,
};

function coverCriticalOf(view: PlayerView): boolean {
  const game = view.game;
  if (!game) return false;
  for (const seat of game.seats) {
    const player = game.players[seat];
    if (!player.passport || !player.activeAlias) continue;
    const alias = view.campaign.passports[player.passport]?.aliases[player.activeAlias];
    if (!alias || !alias.created || alias.burned) continue;
    if (alias.coverTrackLength - alias.coverScratched <= 2) return true;
  }
  return false;
}

export function tensionBreakdown(view: PlayerView, act: CampaignAct, coverCritical: boolean): TensionBreakdown {
  const game = view.game;
  const dread = ACT_SCORES[act].dread;
  if (!game) {
    return { threat: 0, incidents: 0, outbreaks: 0, primed: 0, pursuit: 0, satellites: 0, escalation: 0, cover: 0, dread };
  }
  let incidents = 0;
  let outbreaks = 0;
  let primed = 0;
  let pursuit = 0;
  for (const city of Object.values(game.cities)) {
    incidents += city.incidents ?? 0;
    outbreaks += city.outbreaks ?? 0;
    if ((city.agents ?? 0) >= 3 || (city.diseaseCubes ?? 0) >= 3) primed += 1;
    if (city.pursuit) pursuit += 1;
  }
  return {
    threat: WEIGHTS.threat * clamp01(game.threatLevelIndex / 5),
    incidents: WEIGHTS.incidents * saturate(incidents, 2),
    outbreaks: WEIGHTS.outbreaks * saturate(outbreaks, 1.5),
    primed: WEIGHTS.primed * saturate(primed, 2),
    pursuit: WEIGHTS.pursuit * saturate(pursuit, 1),
    satellites: WEIGHTS.satellites * saturate(game.satellites.length, 1.5),
    escalation: game.pendingTop?.t === "escalation" ? WEIGHTS.escalation : 0,
    cover: coverCritical ? WEIGHTS.cover : 0,
    dread,
  };
}

/** Reads the table the way a film composer reads a scene: which act, how bad it is, and who holds the stage. */
export function deriveDirectorState(
  view: PlayerView,
  phase: Phase,
  opts: DirectorOptions = {},
): AudioDirectorState {
  const month = view.campaign.month;
  const act = actForMonth(month);
  const game = view.game;
  const inGame = game !== null && IN_GAME_PHASES.has(phase);
  const coverCritical = inGame && coverCriticalOf(view);
  const escalationActive = inGame && game?.pendingTop?.t === "escalation";

  let tension = 0;
  if (inGame) {
    const parts = tensionBreakdown(view, act, coverCritical);
    tension = clamp01(Object.values(parts).reduce((sum, v) => sum + v, 0));
  }

  const medusaActive =
    view.campaign.openedBoxes.includes("0001") ||
    (game !== null &&
      Object.values(game.cities).some((city) => (city.diseaseCubes ?? 0) > 0 || city.contaminated));

  const infiltrationActive =
    inGame && game !== null && game.seats.some((seat) => game.players[seat].infiltration !== null);

  return {
    act,
    month,
    branch: view.campaign.branch,
    tension,
    medusaActive,
    infiltrationActive,
    threatPhase: inGame && (phase === "playing.threat" || escalationActive),
    escalationActive,
    coverCritical,
    finaleMode: month === 12,
    storySpeaker: opts.storySpeaker ?? null,
    dramaticSilence: opts.dramaticSilence ?? false,
    voiceDucking: opts.voiceDucking ?? false,
    inGame,
  };
}

/** The calm before anything is on the table: lobby and title screens. */
export function idleDirectorState(month = 0): AudioDirectorState {
  return {
    act: actForMonth(month),
    month,
    branch: "cia",
    tension: 0,
    medusaActive: month >= 3,
    infiltrationActive: false,
    threatPhase: false,
    escalationActive: false,
    coverCritical: false,
    finaleMode: month === 12,
    storySpeaker: null,
    dramaticSilence: false,
    voiceDucking: false,
    inGame: false,
  };
}
