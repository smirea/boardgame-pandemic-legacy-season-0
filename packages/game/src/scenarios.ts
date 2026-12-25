import type { GameSession } from "./engine";
import { createGameSession, stackSummary } from "./engine";
import { phaseOf, topDecision } from "./helpers";
import type { PlayerId } from "./ids";
import { optionsFor } from "./options";
import type { Decision, Phase, World } from "./state";

export type AutoSetupOptions = {
  seed?: number;
  players?: { id: PlayerId; name: string }[];
  sabikChoice?: "accept" | "decline";
};

export type MilestoneId =
  | "lobby"
  | "prologue-aliases"
  | "prologue-play"
  | "january-forge"
  | "january-play"
  | "february-play"
  | "march-medusa"
  | "april-passport2"
  | "april-play"
  | "may-morris"
  | "june-infiltration"
  | "july-satellites"
  | "august-soviet"
  | "september-pearl"
  | "october-play"
  | "november-offer"
  | "november-cia"
  | "november-sabik"
  | "december-cia"
  | "december-sabik"
  | "december-standoff"
  | "january-upkeep"
  | "january-postgame"
  | "finished-cia"
  | "finished-sabik";

export type MilestoneMeta = {
  id: MilestoneId;
  label: string;
  month: number;
  summary: string;
};

export const MILESTONES: readonly MilestoneMeta[] = [
  { id: "lobby", label: "Lobby (Prologue)", month: 0, summary: "3 seated agents ready to launch Prologue" },
  { id: "prologue-aliases", label: "Prologue — Temporary aliases", month: 0, summary: "Choose after the deal. Return a card or exchange it while others decide." },
  { id: "prologue-play", label: "Prologue — Turn 1", month: 0, summary: "Active Turn 1 actions in Washington" },
  { id: "january-forge", label: "Jan — Forge Allied Passports", month: 1, summary: "Paused at Allied Passport creation" },
  { id: "january-play", label: "January — Turn 1", month: 1, summary: "Allied Passports forged, first real month" },
  { id: "february-play", label: "February — Trials", month: 2, summary: "MEDUSA trials active in Africa" },
  { id: "march-medusa", label: "March — Box 0001 MEDUSA", month: 3, summary: "Disease cubes and Treat action unlocked" },
  { id: "april-passport2", label: "April — Box 0007 Second Passport", month: 4, summary: "Paused at Neutral Passport reveal" },
  { id: "april-play", label: "April — Symptoms & Dual Passports", month: 4, summary: "Two passports, Symptoms, Control Centers" },
  { id: "may-morris", label: "May — Dr. Helen Morris", month: 5, summary: "Pursuit, Checkpoints, Dr. Morris command" },
  { id: "june-infiltration", label: "June — Sabik's Safehouse", month: 6, summary: "Box 0006 Infiltration blueprint unlocked" },
  { id: "july-satellites", label: "July — Recon Satellites", month: 7, summary: "Box 0008 Satellites overhead" },
  { id: "august-soviet", label: "August — Box 0002 Soviet Passport", month: 8, summary: "Paused at Soviet Passport reveal" },
  { id: "september-pearl", label: "September — PEARL Compound", month: 9, summary: "Box 0003 false bottom & 17-room PEARL" },
  { id: "october-play", label: "October — Cuban Missile Crisis", month: 10, summary: "PEARL Medical Ward, Infrared Goggles" },
  { id: "november-offer", label: "November — Sabik's Offer", month: 11, summary: "Paused at CIA vs Sabik branch vote" },
  { id: "november-cia", label: "November — CIA Branch", month: 11, summary: "Declined Sabik, Tunnels & Box 0005 sealed" },
  { id: "november-sabik", label: "November — Sabik Branch", month: 11, summary: "Opened Box 0005, Langley HQ Infiltration" },
  { id: "december-cia", label: "December — CIA Finale", month: 12, summary: "One Chance Only on CIA branch" },
  { id: "december-sabik", label: "December — Sabik Finale", month: 12, summary: "One Chance Only on Sabik branch" },
  { id: "december-standoff", label: "December — COdA Syringe Standoff", month: 12, summary: "Paused at December confrontation consensus" },
  { id: "january-upkeep", label: "January — Spend Budget (Upkeep)", month: 1, summary: "Post-mission Spend Budget shop" },
  { id: "january-postgame", label: "January — Postgame Evaluation", month: 1, summary: "End-of-game mission evaluation" },
  { id: "finished-cia", label: "Campaign Finale — CIA Branch", month: 12, summary: "Completed 1962 Annual Review & CIA Epilogue" },
  { id: "finished-sabik", label: "Campaign Finale — Sabik / ZODIAC", month: 12, summary: "Completed 1962 Annual Review & ZODIAC Epilogue" },
] as const;

type Command = Parameters<GameSession["dispatch"]>[0];

/** Answers the setup phases both drivers below share. Returns false for any other phase. */
function advanceSetup(
  { world, undo }: GameSession["state"],
  dispatch: (command: Command) => void,
  sabikChoice?: "accept" | "decline",
): boolean {
  const phase = phaseOf(world);
  const offers = (player: PlayerId) => optionsFor(world, player, undo.length);
  const lead = world.table.seats[0]!.player;
  if (phase === "setup.legacy") {
    const opts = offers(lead);
    const pick = (sabikChoice && opts.find((o) => o.key === `sabik-offer:${sabikChoice}`)) ?? opts[0];
    if (!pick) throw new Error("Stuck in setup.legacy with no options");
    dispatch(pick.command);
    return true;
  }
  if (phase === "setup.threat") {
    const opts = offers(lead);
    const pick = opts.find((o) => o.category === "decision") ?? opts[0];
    if (!pick) throw new Error("Stuck in setup.threat");
    dispatch(pick.command);
    return true;
  }
  if (phase === "setup.events") {
    dispatch({ type: "CONFIRM_EVENTS", player: lead });
    return true;
  }
  if (phase === "setup.aliases") {
    for (const ts of world.table.seats) {
      if (world.game!.aliasesChosen.includes(ts.seat)) continue;
      const opts = offers(ts.player);
      if (opts[0]) {
        dispatch(opts[0].command);
        break;
      }
    }
    return true;
  }
  return false;
}

/** The first pending decision any seat can answer. */
function decisionCommand({ world, undo }: GameSession["state"]): Command | undefined {
  for (const ts of world.table.seats) {
    const pick = optionsFor(world, ts.player, undo.length).find((o) => o.category === "decision");
    if (pick) return pick.command;
  }
}

const TURN_STEPS = {
  "playing.surveillance": "BEGIN_TURN",
  "playing.actions": "END_ACTIONS",
  "playing.draw": "DRAW_PLAYER_CARDS",
  "playing.threat": "DRAW_THREAT",
} as const;

/** The command that moves the active player's turn on from its current phase. */
function turnStep(world: World): Command | undefined {
  const phase = phaseOf(world);
  if (!(phase in TURN_STEPS)) return undefined;
  const player = world.table.seats.find((s) => s.seat === world.game!.active)!.player;
  return { type: TURN_STEPS[phase as keyof typeof TURN_STEPS], player };
}

/**
 * Helper that runs any session forward across setup / legacy / postgame / upkeep using legal options.
 * Useful for staged testing of specific months, player counts (2p/3p/4p), and CIA vs Sabik branches.
 */
export function advanceThroughMonth(
  session: GameSession,
  options: {
    sabikChoice?: "accept" | "decline";
    forceLose?: boolean;
    maxSteps?: number;
  } = {},
): Phase {
  const maxSteps = options.maxSteps ?? 4000;
  let steps = 0;
  let started = false;

  const dispatchOrThrow = (cmd: Parameters<GameSession["dispatch"]>[0]) => {
    const res = session.dispatch(cmd);
    if (!res.ok) {
      throw new Error(
        `advanceThroughMonth rejected ${cmd.type} in ${phaseOf(session.state.world)}: ${res.error}`,
      );
    }
  };

  while (steps++ < maxSteps) {
    const { world, undo } = session.state;
    const phase = phaseOf(world);
    if (phase === "finished") return phase;
    if (started && phase === "lobby") return "lobby";

    const lead = world.table.seats[0]?.player;
    if (!lead) throw new Error("No players joined");

    if (phase === "lobby") {
      started = true;
      dispatchOrThrow({ type: "START_GAME", player: lead });
      continue;
    }

    if (phase === "over") {
      dispatchOrThrow({ type: "CONTINUE", player: lead });
      continue;
    }

    if (phase === "upkeep") {
      for (const s of world.table.seats) {
        const opts = optionsFor(world, s.player, undo.length);
        const dec = opts.find((o) => o.category === "decision");
        if (dec) {
          dispatchOrThrow(dec.command);
          break;
        }
        const fin = opts.find((o) => o.key === "finish-upkeep");
        if (fin) {
          dispatchOrThrow(fin.command);
          break;
        }
      }
      if (phaseOf(session.state.world) === "lobby") return "lobby";
      continue;
    }

    if (phase === "postgame") {
      let acted = false;
      for (const ts of world.table.seats) {
        const opts = optionsFor(world, ts.player, undo.length);
        if (opts[0]) {
          dispatchOrThrow(opts[0].command);
          acted = true;
          break;
        }
      }
      if (acted) continue;
      throw new Error(`Stuck in postgame: stack=${JSON.stringify(stackSummary(world))}`);
    }

    if (advanceSetup(session.state, dispatchOrThrow, options.sabikChoice)) continue;

    if (phase.startsWith("playing.")) {
      const command = decisionCommand(session.state) ?? turnStep(world);
      if (command) dispatchOrThrow(command);
    }
  }
  throw new Error(`advanceThroughMonth exceeded ${maxSteps} steps`);
}

function advanceUntil(
  session: GameSession,
  stopWhen: (phase: Phase, dec: Decision | null) => boolean,
  sabikChoice?: "accept" | "decline",
  maxSteps = 4000,
): void {
  let steps = 0;
  while (steps++ < maxSteps) {
    const { world } = session.state;
    const phase = phaseOf(world);
    const dec = topDecision(world);
    if (stopWhen(phase, dec)) return;

    const lead = world.table.seats[0]!.player;
    if (phase === "lobby" || phase === "over") {
      const res = session.dispatch({ type: phase === "lobby" ? "START_GAME" : "CONTINUE", player: lead });
      if (!res.ok) throw new Error(res.error);
      continue;
    }
    if (advanceSetup(session.state, (command) => session.dispatch(command), sabikChoice)) continue;
    // The turn begins before anything waiting on it is answered; later steps wait for decisions.
    const command =
      phase === "playing.surveillance"
        ? turnStep(world)
        : ((dec ? decisionCommand(session.state) : undefined) ?? turnStep(world));
    if (command) {
      session.dispatch(command);
      continue;
    }
    throw new Error(`advanceUntil stalled at phase=${phase} stack=${JSON.stringify(stackSummary(world))}`);
  }
  throw new Error(`advanceUntil exceeded ${maxSteps} steps`);
}

/** Creates a fresh campaign with `playerCount` (2..4) players already seated in lobby. */
export function createSeatedCampaign(playerCount: 2 | 3 | 4 = 3, seed = 1): GameSession {
  const session = createGameSession({ seed });
  for (let i = 1; i <= playerCount; i++) {
    const res = session.dispatch({ type: "JOIN", player: `p${i}`, name: `Agent ${i}` });
    if (!res.ok) throw new Error(`Failed to join p${i}: ${res.error}`);
  }
  return session;
}

/**
 * Builds a deterministic, rule-legal GameSession parked at a key campaign milestone.
 * Used by `/debug` and automated browser QA to test every act without clicking through prior months.
 */
export function createMilestoneScenario(
  milestone: MilestoneId,
  options: { playerCount?: 2 | 3 | 4; seed?: number } = {},
): GameSession {
  const playerCount = options.playerCount ?? 3;
  const seed = options.seed ?? 42;
  const session = createSeatedCampaign(playerCount, seed);
  if (milestone === "lobby") return session;

  const targetMonth = MILESTONES.find((m) => m.id === milestone)?.month;
  if (targetMonth === undefined) {
    throw new Error(`Unknown milestone scenario: ${String(milestone)}`);
  }
  const sabikChoice: "accept" | "decline" =
    milestone === "december-sabik" || milestone === "november-sabik" || milestone === "finished-sabik"
      ? "accept"
      : "decline";

  if (targetMonth >= 1 && session.state.world.campaign.month === 0) {
    const lead = session.state.world.table.seats[0]!.player;
    const res = session.dispatch({ type: "BEGIN_JANUARY", player: lead });
    if (!res.ok) throw new Error(res.error);
  }

  let guard = 0;
  while (session.state.world.campaign.month < targetMonth && guard++ < 30) {
    advanceThroughMonth(session, { sabikChoice });
  }

  if (milestone === "prologue-aliases") {
    advanceUntil(session, phase => phase === "setup.aliases");
    return session;
  }
  if (milestone === "january-forge") {
    advanceUntil(session, (_p, dec) => dec?.t === "create-aliases" && dec.affiliation === "allied");
    return session;
  }
  if (milestone === "april-passport2") {
    advanceUntil(session, (_p, dec) => dec?.t === "create-aliases" && dec.affiliation === "neutral");
    return session;
  }
  if (milestone === "august-soviet") {
    advanceUntil(session, (_p, dec) => dec?.t === "create-aliases" && dec.affiliation === "soviet");
    return session;
  }
  if (milestone === "november-offer") {
    advanceUntil(session, (_p, dec) => dec?.t === "sabik-offer");
    return session;
  }
  if (milestone === "january-upkeep" || milestone === "january-postgame") {
    const targetPhase: Phase = milestone === "january-upkeep" ? "upkeep" : "over";
    advanceUntil(session, (phase) => phase === targetPhase);
    return session;
  }

  if (milestone === "december-standoff") {
    advanceUntil(session, (phase, dec) => phase === "playing.actions" && dec === null, "decline");
    const w = structuredClone(session.state.world);
    const objId = w.game?.objectives[0]?.id ?? "dec-12-03";
    w.stack.push({ t: "decide", decision: { t: "december-choice", variant: "cia-sabik", objectiveId: objId } });
    return createGameSession({ world: w });
  }

  if (milestone === "finished-cia" || milestone === "finished-sabik") {
    let finishGuard = 0;
    while (phaseOf(session.state.world) !== "finished" && finishGuard++ < 10) {
      advanceThroughMonth(session, { sabikChoice });
    }
    if (phaseOf(session.state.world) !== "finished") throw new Error(`Failed to finish ${milestone}`);
    return session;
  }

  advanceUntil(session, (phase, dec) => phase === "playing.actions" && dec === null, sabikChoice);
  return session;
}
