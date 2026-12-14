import { upgradeWardrobe } from "./wardrobeUpgrade";
import { restoreSavedWorld } from "./historyUpgrade";
import {
  applyFitting,
  canPreparePassport,
  signatureRefusal,
  defaultAliasEntries,
  createWardrobe,
  fittingAccess,
  fittingRefusal,
  markSeen,
  markWornSeen,
  recordSharedSections,
  unseenGear,
  type Fitting,
} from "./wardrobe";
import {
  canCancelUndoVote,
  castUndoVote,
  createDebugController,
  entriesSince,
  markTopUndoRevealed,
  pruneUndoVote,
  pushUndoEntry,
  requestUndo,
  tablePlayers,
} from "@stefan.inc/boardgame-engine";
import type {
  DebugController,
  DebugStorage,
  UndoEntry as EngineUndoEntry,
  VoteChoice,
} from "@stefan.inc/boardgame-engine";
import type { Action } from "./actions";
import { actionReveals, applyAction, checkAction } from "./actions";
import { pack } from "./content/pack";
import {
  allAliasesChosen,
  chooseStartingAlias,
  type StartingAlias,
  createGame,
  drawOneThreatCard,
  drawTwoPlayerCards,
  revealFirstPlayerCard,
  evaluateObjectivesResolved,
  finishTurn,
  flipOpeningThreat,
  type IncidentHistory,
  prepareObjectives,
  prepareThreatAndBoardSetup,
  prepareTrialCities,
  resolveIncidentWave,
  runCheckSurveillance,
  runHassledCheck,
  runLegacySetupStep,
  runMopUp,
  setupPlayerDeck,
  startThreatStep,
} from "./flow";
import {
  createdUnburnedAliases,
  recordAliasMissions,
  availableTempAliases,
  discardableHandCards,
  ensureHandLimitDecisions,
  handLimit,
  hasPendingWork,
  phaseOf,
  pushEffect,
  resolveOneCoverScratch,
  resolvePassportLoss,
  returnBurnedPassport,
  seatOfPlayer,
  silentSymptomDrafts,
  topDecision,
  topFrame,
} from "./helpers";
import type { Affiliation, OccupationId, EventId, PassportColor, PlayerId, SeatId } from "./ids";
import { PASSPORT_COLORS, SEAT_IDS } from "./ids";
import {
  applyPurchase,
  checkPurchase,
  checkRefund,
  closeGame,
  codedLegacyDrafts,
  evaluatePsych1,
  evaluatePsych2,
  finishGameEndSteps,
  newCampaign,
  readLegacyPause,
  resolveJuneTrial,
  resolveMayReports,
  refundPurchase,
  resolveGameEndSteps,
} from "./legacy";
import { normalizePlayerDeckPiles, normalizeThreatStrataSizes, peekThreatTop } from "./odds";
import type { Answer, Play } from "./plays";
import {
  applyDecide,
  applyPlay,
  checkDecide,
  checkPlay,
  decisionUndoable,
  playReveals,
  resolveBriefcase,
  resolveRoomReward,
} from "./plays";
import type { StackSession, StackStepResult, StackTransition } from "./stack";
import { createStackEngine, hasFrame, popFrame, pushSequence, stackFromSequence } from "./stack";
import type { Decision, EffectFrame, LogEntry, Phase, Purchase, UndoSubject, World } from "./state";
import type { AnimationCue } from "./timeline";
import { buildAnimationCues } from "./timeline";

export type Command =
  | {
      type: "SIGN_PASSPORT";
      player: PlayerId;
      color: PassportColor;
      affiliation: Affiliation;
      name: string;
      occupation: OccupationId;
    }
  // Older recordings used player for inspections and recorded wear receipts separately.
  | ({ type: "FIT"; player: PlayerId; viewer?: PlayerId } & Fitting)
  | { type: "SEEN_GEAR"; player: PlayerId; viewer?: PlayerId; items: string[] }
  | { type: "JOIN"; player: PlayerId; name: string; seat?: SeatId }
  | { type: "LEAVE"; player: PlayerId }
  | { type: "SEAT"; player: PlayerId; seat: SeatId }
  | { type: "TAKE_SEAT"; player: PlayerId; name: string; seat: SeatId }
  | { type: "ASSIGN_PASSPORT"; player: PlayerId; seat: SeatId; passport: PassportColor }
  | { type: "BEGIN_JANUARY"; player: PlayerId }
  | { type: "START_GAME"; player: PlayerId }
  | { type: "RESOLVE_DOOR_14"; player: PlayerId; choice: "open" | "blow-up" }
  | { type: "FLIP_OPENING_THREAT"; player: PlayerId }
  | { type: "PICK_EVENTS"; player: PlayerId; events: EventId[]; discretionaryBoxes?: number }
  | { type: "CONFIRM_EVENTS"; player: PlayerId }
  | ({ type: "CHOOSE_ALIAS"; player: PlayerId } & StartingAlias)
  | { type: "BEGIN_TURN"; player: PlayerId }
  | { type: "ACTION"; player: PlayerId; action: Action }
  | { type: "PLAY"; player: PlayerId; play: Play }
  | { type: "DECIDE"; player: PlayerId; answer: Answer }
  | { type: "UNDO"; player: PlayerId }
  | { type: "UNDO_VOTE"; player: PlayerId; vote: VoteChoice | null }
  | { type: "CANCEL_UNDO_VOTE"; player: PlayerId }
  | { type: "END_ACTIONS"; player: PlayerId }
  | { type: "DRAW_PLAYER_CARDS"; player: PlayerId; reveal?: 1 | 2 }
  | { type: "DRAW_THREAT"; player: PlayerId }
  | { type: "CONTINUE"; player: PlayerId }
  | { type: "PURCHASE"; player: PlayerId; purchase: Purchase }
  | { type: "REFUND"; player: PlayerId; index: number }
  | { type: "FINISH_UPKEEP"; player: PlayerId };

export type UndoEntry = EngineUndoEntry<World, UndoSubject, SeatId>;

export function undoApplied(command: Command, beforeDepth: number, afterDepth: number) {
  // A seat change can settle an open vote. Other phase changes only clear history.
  return afterDepth < beforeDepth && (command.type === "UNDO" || command.type === "UNDO_VOTE" ||
    command.type === "LEAVE" || command.type === "TAKE_SEAT");
}

export type EngineState = {
  world: World;
  undo: UndoEntry[];
};

export type Save = {
  version: 2;
  world: World;
};

export type GameStepResult = StackStepResult<EngineState, EffectFrame, LogEntry, AnimationCue>;
export type GameTransition = StackTransition<
  EngineState,
  EffectFrame,
  Command,
  LogEntry,
  AnimationCue
>;
export type GameSession = StackSession<
  EngineState,
  EffectFrame,
  Command,
  LogEntry,
  AnimationCue
>;

const WAIT_FRAMES = new Set<EffectFrame["t"]>([
  "lobby",
  "wait-opening-threats",
  "wait-events",
  "wait-aliases",
  "wait-begin-turn",
  "wait-actions",
  "wait-draw-cards",
  "wait-draw-threat",
  "decide",
  "wait-continue",
  "wait-upkeep",
  "finished",
]);

const POST_END_FRAMES = new Set<EffectFrame["t"]>([
  "wait-continue",
  "resolve-postgame",
  "clear-end-area",
  "route-after-postgame",
  "wait-upkeep",
  "close-game",
  "finished",
]);

export function isWaitFrame(frame: EffectFrame): boolean {
  return WAIT_FRAMES.has(frame.t);
}

function hasPostEndFrame(stack: readonly EffectFrame[]): boolean {
  return hasFrame(stack, (f) => POST_END_FRAMES.has(f.t));
}

export function createInitialWorld(seed = 1): World {
  return {
    campaign: newCampaign(seed),
    game: null,
    table: { seats: [], undoVote: null },
    stack: [{ t: "lobby" }],
  };
}

/** Builds the canonical Effect Stack for a given coarse phase (used for v1 save migration and test staging). */
export function stackForPhase(phase: Phase): EffectFrame[] {
  switch (phase) {
    case "lobby":
      return stackFromSequence({ t: "lobby" });
    case "setup.legacy":
      return stackFromSequence(
        { t: "prepare-threat-board" },
        { t: "wait-opening-threats" },
        { t: "wait-events" },
        { t: "setup-player-deck" },
        { t: "wait-aliases" },
        { t: "start-turn" },
      );
    case "setup.threat":
      return stackFromSequence(
        { t: "wait-opening-threats" },
        { t: "wait-events" },
        { t: "setup-player-deck" },
        { t: "wait-aliases" },
        { t: "start-turn" },
      );
    case "setup.events":
      return stackFromSequence(
        { t: "wait-events" },
        { t: "setup-player-deck" },
        { t: "wait-aliases" },
        { t: "start-turn" },
      );
    case "setup.aliases":
      return stackFromSequence({ t: "wait-aliases" }, { t: "start-turn" });
    case "playing.surveillance":
      return stackFromSequence(
        { t: "wait-begin-turn" },
        { t: "finish-surveillance" },
        { t: "wait-actions" },
        { t: "mop-up" },
        { t: "wait-draw-cards" },
        { t: "check-hand-limit" },
        { t: "check-hassled" },
        { t: "start-threat-step" },
        { t: "wait-draw-threat" },
        { t: "finish-turn" },
      );
    case "playing.actions":
      return stackFromSequence(
        { t: "wait-actions" },
        { t: "mop-up" },
        { t: "wait-draw-cards" },
        { t: "check-hand-limit" },
        { t: "check-hassled" },
        { t: "start-threat-step" },
        { t: "wait-draw-threat" },
        { t: "finish-turn" },
      );
    case "playing.draw":
      return stackFromSequence(
        { t: "wait-draw-cards" },
        { t: "check-hand-limit" },
        { t: "check-hassled" },
        { t: "start-threat-step" },
        { t: "wait-draw-threat" },
        { t: "finish-turn" },
      );
    case "playing.threat":
      return stackFromSequence({ t: "wait-draw-threat" }, { t: "finish-turn" });
    case "over":
      return stackFromSequence(
        { t: "wait-continue" },
        { t: "resolve-postgame" },
        { t: "route-after-postgame" },
      );
    case "postgame":
      return stackFromSequence({ t: "route-after-postgame" });
    case "upkeep":
      return stackFromSequence({ t: "wait-upkeep" }, { t: "close-game" });
    case "finished":
      return stackFromSequence({ t: "finished" });
  }
}

/** Clones `world` with its Effect Stack staged at `phase` (plus optional top decisions). */
export function stagePhase(world: World, phase: Phase, topDecisions: Decision[] = []): World {
  const cloned = structuredClone(world);
  cloned.stack = stackForPhase(phase);
  if (topDecisions.length > 0) {
    pushSequence(
      cloned.stack,
      topDecisions.map((decision): EffectFrame => ({ t: "decide", decision })),
    );
  }
  return cloned;
}

/** Human-readable top-to-bottom stack breadcrumbs for UI, CLI, and debugging. */
export function stackSummary(world: World): string[] {
  const out: string[] = [];
  for (let i = world.stack.length - 1; i >= 0; i--) {
    const frame = world.stack[i]!;
    if (frame.t === "decide") {
      const d = frame.decision;
      if (d.t === "escalation") out.push(`decide:escalation(${d.step})`);
      else if ("seat" in d) out.push(`decide:${d.t}(${d.seat})`);
      else out.push(`decide:${d.t}`);
    } else if (frame.t === "scratch-cover") {
      out.push(`scratch-cover(${frame.seat})`);
    } else {
      out.push(frame.t);
    }
  }
  return out;
}

function defaultPassportForSeat(world: World, seat: SeatId): PassportColor {
  const existing = world.campaign.seating.find((s) => s.seat === seat)?.passport;
  if (existing) return existing;
  const taken = new Set(
    world.campaign.seating.map((s) => s.passport).filter((p): p is PassportColor => p !== null),
  );
  const idx = SEAT_IDS.indexOf(seat);
  const preferred = PASSPORT_COLORS[idx]!;
  if (!taken.has(preferred)) return preferred;
  return PASSPORT_COLORS.find((c) => !taken.has(c)) ?? preferred;
}

export function seatGame(world: World, assignedTemporaries = false): void {
  const seating = buildGameSeating(world);
  world.campaign.seating = seating.map((s) => ({
    seat: s.seat,
    passport: s.passport ?? defaultPassportForSeat(world, s.seat),
  }));
  recordSharedSections(world.campaign);
  createGame(world, seating, assignedTemporaries);
}

function buildGameSeating(world: World): { seat: SeatId; passport: PassportColor | null }[] {
  const seatOrder = SEAT_IDS.filter((s) => world.table.seats.some((ts) => ts.seat === s));
  return seatOrder.map((seat) => {
    const existing = world.campaign.seating.find((s) => s.seat === seat);
    const passport =
      world.campaign.month === 0 ? null : (existing?.passport ?? defaultPassportForSeat(world, seat));
    return { seat, passport };
  });
}

export function maxPickableEvents(
  c: Pick<World["campaign"], "unlockedEvents" | "funding">,
  discretionaryBoxes: number,
): number {
  return Math.min(c.unlockedEvents.length, c.funding + discretionaryBoxes);
}

/** Single legality truth for every command in every phase. Returns null if legal, else error reason. */
export function reject(world: World, cmd: Command, undoDepth = 0): string | null {
  return refusal(world, cmd, undoDepth);
}

function refusal(world: World, cmd: Command, undoDepth: number, recorded?: RecordedRules): string | null {
  const phase = phaseOf(world);
  if (phase === "finished") return "Campaign is already finished";
  const top = topFrame(world);
  const seat = seatOfPlayer(world, cmd.player);
  const game = world.game;
  const c = world.campaign;
  if ((cmd.type === "FIT" || cmd.type === "SEEN_GEAR") && cmd.viewer !== undefined &&
    (typeof cmd.viewer !== "string" || !cmd.viewer.trim())) return "Invalid wardrobe viewer";

  switch (cmd.type) {
    case "SIGN_PASSPORT": {
      if (!seat || !game || !PASSPORT_COLORS.includes(cmd.color)) return "A seated operative is required";
      if (
        top?.t !== "decide" ||
        top.decision.t !== "create-aliases" ||
        top.decision.affiliation !== cmd.affiliation
      )
        return "Passport office closed";
      if (!canPreparePassport(c.seating, top.decision.signed, seat, cmd.color)) return "This is not your passport";
      if (top.decision.signed?.[cmd.color]) return "Already signed";
      const issue = signatureRefusal(cmd.affiliation, cmd.name, cmd.occupation);
      if (issue) return issue;
      if (Object.values(top.decision.signed ?? {}).some((s) => s.occupation === cmd.occupation))
        return "Occupation already assigned";
      return null;
    }
    case "FIT": {
      if (!seat || !game || c.month === 0) return "A seated operative is required";
      if (!PASSPORT_COLORS.includes(cmd.color)) return "Invalid passport";
      const signing = top?.t === "decide" && top.decision.t === "create-aliases" ? top.decision : null;
      const forging = signing?.affiliation === cmd.affiliation;
      if (forging && signing) {
        if (!canPreparePassport(c.seating, signing.signed, seat, cmd.color)) return "This is not your passport";
        if (signing.signed?.[cmd.color]) return "Already signed";
      } else if (c.seating.find(s => s.seat === seat)?.passport !== cmd.color) return "This is not your passport";
      const alias = c.passports[cmd.color]?.aliases[cmd.affiliation];
      if (!forging && !alias?.created) return "Passport not issued";
      if (alias?.burned) return "That alias is burned";
      return fittingRefusal(c.wardrobe, cmd, fittingAccess(c.seating, signing));
    }
    case "SEEN_GEAR": {
      if (!seat) return "A seated viewer is required";
      if (!Array.isArray(cmd.items) || !cmd.items.length || new Set(cmd.items).size !== cmd.items.length)
        return "Invalid wardrobe receipt";
      const fresh = unseenGear(c.wardrobe, cmd.viewer ?? cmd.player);
      return cmd.items.every((id) => fresh.includes(id)) ? null : "Unknown or already seen piece";
    }
    case "JOIN": {
      if (phase !== "lobby") return "Players can only join in the lobby";
      if (!cmd.name.trim()) return "Player name cannot be empty";
      if (world.table.seats.some((s) => s.player === cmd.player)) return "Already joined";
      if (world.table.seats.length >= 4) return "Table is full (max 4 players)";
      if (cmd.seat) {
        if (!SEAT_IDS.includes(cmd.seat)) return "Invalid seat";
        if (world.table.seats.some((s) => s.seat === cmd.seat)) return `${cmd.seat} is already taken`;
      }
      return null;
    }

    case "LEAVE": {
      if (phase !== "lobby") return "Players can only leave in the lobby";
      if (!seat) return "Not at the table";
      return null;
    }

    case "SEAT": {
      if (phase !== "lobby") return "Can only change seats in the lobby";
      if (!seat) return "Join the table first";
      if (!SEAT_IDS.includes(cmd.seat)) return "Invalid seat";
      if (world.table.seats.some((s) => s.seat === cmd.seat && s.player !== cmd.player)) {
        return `${cmd.seat} is taken`;
      }
      return null;
    }

    case "TAKE_SEAT": {
      if (!cmd.name.trim()) return "Player name cannot be empty";
      if (!SEAT_IDS.includes(cmd.seat)) return "Invalid seat";
      if (!world.table.seats.some((s) => s.seat === cmd.seat)) return `${cmd.seat} is not in this game`;
      if (world.table.seats.some((s) => s.player === cmd.player && s.seat !== cmd.seat)) {
        return "Already seated at another seat";
      }
      return null;
    }

    case "ASSIGN_PASSPORT": {
      if (phase !== "lobby") return "Can only assign passports in the lobby";
      if (!seat) return "Join the table first";
      if (!SEAT_IDS.includes(cmd.seat)) return "Invalid seat";
      if (!PASSPORT_COLORS.includes(cmd.passport)) return "Invalid passport color";
      return null;
    }

    case "BEGIN_JANUARY": {
      if (phase !== "lobby") return "Can only advance to January from the lobby";
      if (!seat) return "Join the table first";
      if (c.month !== 0) return "Already past the Prologue";
      if (!recorded?.oneSeatJanuary && world.table.seats.length < 2) return "Seat a second player before leaving training";
      return null;
    }

    case "START_GAME": {
      if (phase !== "lobby") return "Game already in progress";
      if (!seat) return "Join the table first";
      if (world.table.seats.length < 2 || world.table.seats.length > 4) {
        return "Need 2 to 4 players seated to start";
      }
      if (c.month > 12) return "Campaign is already finished";
      return null;
    }

    case "RESOLVE_DOOR_14": {
      if (phase !== "lobby" && phase !== "upkeep") {
        return "Ignored Door 14 briefcase can only be resolved in lobby or upkeep";
      }
      if (!seat) return "Must be seated";
      if (phase === "upkeep" && top?.t !== "wait-upkeep") return "Resolve pending choice first";
      if (c.door14State !== "ignored") return "Door 14 briefcase is not waiting to be resolved";
      if (cmd.choice !== "open" && cmd.choice !== "blow-up") return "Choose open or blow-up";
      return null;
    }

    case "FLIP_OPENING_THREAT": {
      if (phase !== "setup.threat") return "Not in setup.threat phase";
      if (!seat || !game) return "Must be seated";
      if (top?.t !== "wait-opening-threats") return "Resolve the pending setup choice first";
      if (game.openingThreatsLeft <= 0) return "All 9 opening Threat cards already flipped";
      return null;
    }

    case "PICK_EVENTS": {
      if (phase !== "setup.events") return "Not in setup.events phase";
      if (!seat || !game) return "Must be seated";
      if (top?.t !== "wait-events") return "Resolve the pending setup choice first";
      const disc = cmd.discretionaryBoxes ?? 0;
      if (!Number.isInteger(disc) || disc < 0) return "Invalid discretionaryBoxes";
      if (disc > 0) {
        if (c.discretionaryBudgetBoxesLeft === null || disc > c.discretionaryBudgetBoxesLeft) {
          return `Only ${c.discretionaryBudgetBoxesLeft ?? 0} Discretionary Budget box(es) remaining`;
        }
      }
      const allowedMax = maxPickableEvents(c, disc);
      if (cmd.events.length > allowedMax) {
        return `Can select at most ${allowedMax} Event cards (Funding ${c.funding}${disc > 0 ? ` + ${disc} Discretionary` : ""})`;
      }
      if (new Set(cmd.events).size !== cmd.events.length) return "Duplicate events";
      for (const ev of cmd.events) {
        if (!c.unlockedEvents.includes(ev)) return `Event ${ev} is not unlocked`;
      }
      return null;
    }

    case "CONFIRM_EVENTS": {
      if (phase !== "setup.events") return "Not in setup.events phase";
      if (!seat || !game) return "Must be seated";
      if (top?.t !== "wait-events") return "Resolve the pending setup choice first";
      const disc = game.discretionaryCheckedThisGame;
      const expected = maxPickableEvents(c, disc);
      if (game.pickedEvents.length !== expected) {
        return `Must select exactly ${expected} Event card(s) (currently ${game.pickedEvents.length})`;
      }
      return null;
    }

    case "CHOOSE_ALIAS": {
      if (phase !== "setup.aliases") return "Not in setup.aliases phase";
      if (!seat || !game) return "Must be seated";
      if (top?.t !== "wait-aliases") return "Resolve the pending setup choice first";
      const player = game.players[seat];
      if (!player.passport) {
        if (cmd.temporary === undefined || cmd.affiliation !== undefined) return "Choose a temporary alias";
        if (cmd.temporary === null) return player.tempAlias ? null : "No temporary alias to return";
        return availableTempAliases(game).includes(cmd.temporary) ? null : "Temporary alias unavailable";
      }
      if (cmd.temporary !== undefined) return "Choose an alias from your passport";
      if (game.aliasesChosen.includes(seat)) return "You already chose your starting alias";
      const valid = createdUnburnedAliases(c, player.passport);
      if (!valid.includes(cmd.affiliation)) {
        return `Valid aliases for ${player.passport}: ${valid.join(", ")}`;
      }
      return null;
    }

    case "BEGIN_TURN": {
      if (phase !== "playing.surveillance") return "Not in Check Surveillance step";
      if (!seat || !game) return "Must be seated";
      if (seat !== game.active) return `Waiting for ${game.active} to begin their turn`;
      if (top?.t !== "wait-begin-turn") {
        return hasPendingWork(world) ? "Resolve pending choice first" : "Surveillance already checked";
      }
      return null;
    }

    case "ACTION": {
      if (world.table.undoVote) return "Resolve the open undo vote first";
      if (phase !== "playing.actions") return "Actions can only be performed during Do Actions step";
      if (!seat) return "Must be seated";
      return checkAction(world, seat, cmd.action, recorded?.legacyTracking);
    }

    case "PLAY": {
      if (world.table.undoVote) return "Resolve the open undo vote first";
      if (game?.firstDraw) return "Finish revealing the pair first";
      if (!seat) return "Must be seated";
      return checkPlay(world, seat, cmd.play);
    }

    case "DECIDE": {
      if (world.table.undoVote) return "Resolve the open undo vote first";
      if (!seat) return "Must be seated";
      return checkDecide(world, seat, cmd.answer);
    }

    case "UNDO": {
      if (world.table.undoVote) return "An undo vote is already open";
      if (!phase.startsWith("playing.")) return "Undo is only available during your turn";
      if (!seat || !game) return "Must be seated";
      if (seat !== game.active) return "Only the active player may undo";
      if (undoDepth <= 0) return "Nothing to undo";
      return null;
    }

    case "UNDO_VOTE": {
      if (!world.table.undoVote) return "No undo vote is open";
      if (!seat) return "Sit down first";
      return null;
    }

    case "CANCEL_UNDO_VOTE": {
      if (!world.table.undoVote) return "No undo vote is open";
      if (!canCancelUndoVote(world.table.undoVote, cmd.player)) {
        return "Only the player who asked to undo can withdraw it";
      }
      return null;
    }

    case "END_ACTIONS": {
      if (world.table.undoVote) return "Resolve the open undo vote first";
      if (phase !== "playing.actions") return "Not in Do Actions step";
      if (!seat || !game) return "Must be seated";
      if (seat !== game.active) return "Only the active player may end Do Actions";
      if (top?.t !== "wait-actions") return "Resolve pending choices before ending Do Actions";
      return null;
    }

    case "DRAW_PLAYER_CARDS": {
      if (world.table.undoVote) return "Resolve the open undo vote first";
      if (phase !== "playing.draw") return "Not in Draw Player Cards step";
      if (!seat || !game) return "Must be seated";
      if (seat !== game.active) return "Only the active player may draw Player cards";
      if (cmd.reveal !== undefined && cmd.reveal !== (game.firstDraw ? 2 : 1)) return "This card has already turned";
      if (top?.t !== "wait-draw-cards") {
        return hasPendingWork(world)
          ? "Resolve pending choices before drawing"
          : "Player cards already drawn this turn";
      }
      return null;
    }

    case "DRAW_THREAT": {
      if (world.table.undoVote) return "Resolve the open undo vote first";
      if (phase !== "playing.threat") return "Not in Draw Threat Cards step";
      if (!seat || !game) return "Must be seated";
      if (seat !== game.active) return "Only the active player may draw Threat cards";
      if (top?.t !== "wait-draw-threat") {
        return "Resolve pending choices before drawing next Threat card";
      }
      if (game.threatsLeft <= 0) return "No Threat cards left to draw this turn";
      return null;
    }

    case "CONTINUE": {
      if (phase !== "over") return "Game is not awaiting game-end resolution";
      if (!seat || !game) return "Must be seated";
      if (top?.t !== "wait-continue") return "Resolve pending choice first";
      return null;
    }

    case "PURCHASE": {
      if (phase !== "upkeep") return "Purchases are only allowed in Spend Budget (upkeep)";
      if (!seat || !game) return "Must be seated";
      if (top?.t !== "wait-upkeep") return "Resolve pending choice first";
      return checkPurchase(world, cmd.purchase);
    }

    case "REFUND": {
      if (phase !== "upkeep") return "Refunds are only allowed in upkeep";
      if (!seat || !game) return "Must be seated";
      if (top?.t !== "wait-upkeep") return "Resolve pending choice first";
      return checkRefund(world, cmd.index);
    }

    case "FINISH_UPKEEP": {
      if (phase !== "upkeep") return "Not in upkeep";
      if (!seat || !game || !game.upkeep) return "Must be seated";
      if (top?.t !== "wait-upkeep") return "Resolve pending choice first";
      if (game.upkeep.done.includes(cmd.player)) return "Already confirmed upkeep";
      return null;
    }
  }
}

export interface RecordedRules extends IncidentHistory {
  omitAliasStats?: boolean;
  keepBriefcaseApprovals?: boolean;
  keepDecemberBonus?: boolean;
  earlyDecemberRetirement?: boolean;
  burnNames?: ReadonlyMap<SeatId, string>;
  keepRecordedSeats?: boolean;
  codedLegacyText?: boolean;
  originalInfectionNote?: boolean;
  restoreUndoSeats?: boolean;
  silentSymptomShortfall?: boolean;
  openingEffect?: string;
  legacyTracking?: boolean;
  simultaneousPassports?: boolean;
  immediatePassportReturn?: boolean;
  earlyInfections?: boolean;
  earlyEscalationDiscard?: boolean;
  originalTrainingText?: boolean;
  oneSeatJanuary?: boolean;
  assignedTemporaries?: boolean;
  earlyFirstPlayer?: boolean;
  /** A table that signed its unclaimed booklets before filing. */
  signedSpares?: boolean;
  /** The names a recorded signature filed, which predate portrait-matched defaults. */
  filedNames?: Partial<Record<PassportColor, string>>;
  discardUnspecifiedTarget?: boolean;
  earlyMayReports?: boolean;
  delayedSabikSetup?: boolean;
  lateTrials?: boolean;
  resumeTrials?: boolean;
}

function runAutoFrame(draft: EngineState, frame: EffectFrame, rules: RecordedRules): void {
  const world = draft.world;
  switch (frame.t) {
    case "prepare-objectives":
      if (!rules.delayedSabikSetup) prepareObjectives(world);
      break;
    case "may-reports":
      resolveMayReports(world, !!frame.afterGrant, !!rules.earlyMayReports);
      break;
    case "june-trial":
      resolveJuneTrial(world, frame);
      break;
    case "read-legacy-pause":
      readLegacyPause(world, frame.start);
      break;
    case "read-legacy-setup": {
      const count = world.game!.objectives.length;
      runLegacySetupStep(world, frame.resume);
      if (!rules.lateTrials && world.game!.objectives.length > count) prepareTrialCities(world, count);
      break;
    }
    case "prepare-threat-board":
      prepareThreatAndBoardSetup(world, rules.earlyInfections);
      break;
    case "setup-player-deck":
      setupPlayerDeck(world, rules);
      if (!rules.omitAliasStats) recordAliasMissions(world);
      break;
    case "start-turn":
      pushEffect(
        world,
        { t: "wait-begin-turn" },
        { t: "finish-surveillance" },
        { t: "wait-actions" },
        { t: "mop-up" },
        { t: "wait-draw-cards" },
        { t: "check-hand-limit" },
        { t: "check-hassled" },
        { t: "start-threat-step" },
        { t: "wait-draw-threat" },
        { t: "finish-turn" },
      );
      break;
    case "finish-surveillance":
      break;
    case "mop-up":
      runMopUp(world);
      break;
    case "discard-escalations": {
      const game = world.game!;
      if (!game.escalationsInPlay?.length) throw new Error("No Escalation cards in play");
      game.playerDiscard.push(...game.escalationsInPlay);
      delete game.escalationsInPlay;
      break;
    }
    case "check-hand-limit":
      ensureHandLimitDecisions(world);
      break;
    case "check-hassled":
      runHassledCheck(world);
      break;
    case "start-threat-step":
      startThreatStep(world);
      break;
    case "finish-turn":
      finishTurn(world);
      if (!world.game?.outcome) {
        pushEffect(world, { t: "start-turn" });
      }
      break;
    case "scratch-passports":
      resolvePassportLoss(world, frame, !!rules.simultaneousPassports, rules.immediatePassportReturn);
      break;
    case "return-burned-passport":
      returnBurnedPassport(world, frame.seat, frame.passport, frame.alias);
      break;
    case "incident-wave":
      resolveIncidentWave(world, frame.cities, frame.placed, rules);
      break;
    case "scratch-cover":
      resolveOneCoverScratch(world, frame.seat, frame.source, frame.more, rules.immediatePassportReturn);
      break;
    case "grant-room-reward":
      resolveRoomReward(world, frame.seat, frame.reward);
      break;
    case "check-objectives-resolved":
      evaluateObjectivesResolved(world);
      break;
    case "eval-psych":
      if (frame.which === 1) evaluatePsych1(world);
      else evaluatePsych2(world);
      break;
    case "resolve-postgame":
      resolveGameEndSteps(world, rules);
      break;
    case "clear-end-area":
      finishGameEndSteps(world, frame.surveillance, frame.contamination, rules);
      break;
    case "route-after-postgame":
      if (world.campaign.month === 12) {
        pushEffect(world, { t: "finished" });
      } else if (world.campaign.month === 0) {
        pushEffect(world, { t: "close-game" });
      } else {
        pushEffect(world, { t: "wait-upkeep" }, { t: "close-game" });
      }
      break;
    case "close-game":
      closeGame(world, rules);
      pushEffect(world, { t: "lobby" });
      break;
    default:
      throw new Error(`Unexpected auto frame '${frame.t}'`);
  }
}

function applyCommand(draft: EngineState, cmd: Command, rules?: RecordedRules): void {
  const world = draft.world;
  const seat = seatOfPlayer(world, cmd.player);

  switch (cmd.type) {
    case "SIGN_PASSPORT": {
      const top = topFrame(world);
      if (top?.t !== "decide" || top.decision.t !== "create-aliases") throw new Error("No forge in progress");
      const decision = top.decision;
      const signed = (decision.signed ??= {});
      signed[cmd.color] = { name: cmd.name.trim(), occupation: cmd.occupation };
      world.campaign.wardrobe.operatives[cmd.color].fixed = true;
      if (!rules?.signedSpares && world.campaign.seating.every(({ passport }) => passport && signed[passport])) {
        const entries = defaultAliasEntries(decision.affiliation, signed, world.campaign.wardrobe);
        for (const color of PASSPORT_COLORS) entries[color].name = rules?.filedNames?.[color] ?? entries[color].name;
        applyDecide(world, { t: "create-aliases", entries });
      }
      break;
    }
    case "FIT": {
      const mode = topDecision(world)?.t === "create-aliases" ? "forge" : "wardrobe";
      applyFitting(world.campaign.wardrobe, cmd, mode, cmd.viewer);
      // An older snapshot may have a different wearer but still own the reward.
      for (const prev of draft.undo) {
        const wardrobe = prev.world.campaign.wardrobe;
        if (!fittingRefusal(wardrobe, cmd)) applyFitting(wardrobe, cmd, mode);
        if (cmd.viewer) markWornSeen(wardrobe, cmd.viewer, cmd);
      }
      break;
    }
    case "SEEN_GEAR": {
      const viewer = cmd.viewer ?? cmd.player;
      markSeen(world.campaign.wardrobe, viewer, cmd.items);
      for (const prev of draft.undo) {
        const fresh = unseenGear(prev.world.campaign.wardrobe, viewer);
        const visible = cmd.items.filter((id) => fresh.includes(id));
        if (visible.length) markSeen(prev.world.campaign.wardrobe, viewer, visible);
      }
      break;
    }
    case "JOIN": {
      const assignedSeat =
        cmd.seat ?? SEAT_IDS.find((s) => !world.table.seats.some((ts) => ts.seat === s))!;
      world.table.seats.push({ player: cmd.player, name: cmd.name.trim(), seat: assignedSeat });
      if (!world.campaign.seating.some((s) => s.seat === assignedSeat)) {
        world.campaign.seating.push({
          seat: assignedSeat,
          passport: defaultPassportForSeat(world, assignedSeat),
        });
      }
      break;
    }

    case "LEAVE": {
      world.table.seats = world.table.seats.filter((s) => s.player !== cmd.player);
      if (world.table.undoVote) {
        const { vote, outcome } = pruneUndoVote(world.table.undoVote, tablePlayers(world.table));
        if (outcome === "approved" && draft.undo.length > 0) {
          const prev = draft.undo.pop()!.world;
          prev.table.seats = world.table.seats;
          prev.table.undoVote = null;
          draft.world = prev;
        } else {
          world.table.undoVote = vote;
        }
      }
      break;
    }

    case "SEAT": {
      const entry = world.table.seats.find((s) => s.player === cmd.player);
      if (entry) entry.seat = cmd.seat;
      if (!world.campaign.seating.some((s) => s.seat === cmd.seat)) {
        world.campaign.seating.push({
          seat: cmd.seat,
          passport: defaultPassportForSeat(world, cmd.seat),
        });
      }
      break;
    }

    case "TAKE_SEAT": {
      const entry = world.table.seats.find((s) => s.seat === cmd.seat);
      if (entry) {
        const prevPlayer = entry.player;
        entry.player = cmd.player;
        entry.name = cmd.name.trim();
        if (world.game?.upkeep) {
          world.game.upkeep.done = world.game.upkeep.done.map((id) =>
            id === prevPlayer ? cmd.player : id,
          );
        }
        if (world.table.undoVote) {
          const { vote, outcome } = pruneUndoVote(world.table.undoVote, tablePlayers(world.table));
          if (outcome === "approved" && draft.undo.length > 0) {
            const prev = draft.undo.pop()!.world;
            prev.table.seats = world.table.seats;
            prev.table.undoVote = null;
            draft.world = prev;
          } else {
            world.table.undoVote = vote;
          }
        }
      }
      break;
    }

    case "ASSIGN_PASSPORT": {
      // Ensure every seated player has an explicit passport entry before swapping so swaps are atomic.
      for (const s of world.table.seats) {
        if (!world.campaign.seating.some((entry) => entry.seat === s.seat)) {
          const fallback = defaultPassportForSeat(world, s.seat);
          world.campaign.seating.push({ seat: s.seat, passport: fallback });
        }
      }
      let existing = world.campaign.seating.find((s) => s.seat === cmd.seat);
      if (!existing) {
        existing = { seat: cmd.seat, passport: defaultPassportForSeat(world, cmd.seat) };
        world.campaign.seating.push(existing);
      }
      const prevPassport = existing.passport;
      const other = world.campaign.seating.find(
        (s) => s.seat !== cmd.seat && s.passport === cmd.passport,
      );
      if (other) {
        other.passport = prevPassport;
      }
      existing.passport = cmd.passport;
      break;
    }

    case "BEGIN_JANUARY": {
      const c = world.campaign;
      c.month = 1;
      c.attempt = 1;
      if (c.legacyIndex < 5) {
        c.legacyIndex = 5;
        if (!c.intelFile.some((x) => x.id === "legacy/00-05")) {
          c.intelFile.push({
            id: "legacy/00-05",
            title: "Coop's Notes",
            text: pack.legacyArchive["legacy/00-05"]!.back,
          });
        }
      }
      break;
    }

    case "START_GAME": {
      seatGame(world, rules?.assignedTemporaries);
      world.stack.length = 0;
      pushEffect(
        world,
        { t: "read-legacy-setup" },
        { t: "prepare-threat-board" },
        { t: "wait-opening-threats" },
        { t: "wait-events" },
        { t: "setup-player-deck" },
        { t: "wait-aliases" },
        { t: "start-turn" },
      );
      break;
    }

    case "RESOLVE_DOOR_14": {
      const approvals = rules?.keepBriefcaseApprovals && world.game?.upkeep?.done;
      resolveBriefcase(world, cmd.choice);
      if (approvals && world.game?.upkeep) world.game.upkeep.done = approvals;
      break;
    }

    case "FLIP_OPENING_THREAT":
      flipOpeningThreat(world, rules?.openingEffect);
      break;

    case "PICK_EVENTS":
      world.game!.pickedEvents = [...cmd.events];
      world.game!.discretionaryCheckedThisGame = cmd.discretionaryBoxes ?? 0;
      break;

    case "CONFIRM_EVENTS":
      popFrame(world.stack);
      break;

    case "CHOOSE_ALIAS":
      chooseStartingAlias(world, seat!, cmd);
      break;

    case "BEGIN_TURN":
      popFrame(world.stack);
      runCheckSurveillance(world);
      break;

    case "ACTION":
      if (rules?.legacyTracking && cmd.action.a === "tracking-device-peek") {
        world.game!.players[seat!].usedThisTurn.push("tracking-device");
      }
      applyAction(world, seat!, cmd.action, rules?.discardUnspecifiedTarget);
      break;

    case "PLAY":
      applyPlay(world, seat!, cmd.play);
      break;

    case "DECIDE":
      applyDecide(world, cmd.answer, rules?.immediatePassportReturn, rules);
      break;

    case "UNDO": {
      const result = requestUndo(draft.undo, tablePlayers(world.table), cmd.player, {
        minVotersForVote: 1,
      });
      if (result.kind === "immediate") {
        const prev = draft.undo.pop()!.world;
        if (!rules?.restoreUndoSeats) prev.table.seats = world.table.seats;
        prev.table.undoVote = null;
        draft.world = prev;
      } else if (result.kind === "vote") {
        world.table.undoVote = result.vote;
      }
      break;
    }

    case "UNDO_VOTE": {
      const active = world.table.undoVote;
      if (!active) break;
      const { vote, outcome } = castUndoVote(active, tablePlayers(world.table), cmd.player, cmd.vote);
      if (outcome === "approved" && draft.undo.length > 0) {
        const prev = draft.undo.pop()!.world;
        if (!rules?.restoreUndoSeats) prev.table.seats = world.table.seats;
        prev.table.undoVote = null;
        draft.world = prev;
      } else {
        world.table.undoVote = vote;
      }
      break;
    }

    case "CANCEL_UNDO_VOTE":
      world.table.undoVote = null;
      break;

    case "END_ACTIONS":
      popFrame(world.stack);
      break;

    case "DRAW_PLAYER_CARDS":
      if (cmd.reveal === 1 && world.game!.playerDeck.length >= 2) {
        revealFirstPlayerCard(world);
        break;
      }
      popFrame(world.stack);
      drawTwoPlayerCards(world, rules?.earlyEscalationDiscard);
      break;

    case "DRAW_THREAT":
      drawOneThreatCard(world, rules);
      break;

    case "CONTINUE":
      popFrame(world.stack);
      break;

    case "PURCHASE":
      applyPurchase(world, cmd.purchase);
      break;

    case "REFUND":
      refundPurchase(world, cmd.index);
      break;

    case "FINISH_UPKEEP":
      if (world.game?.upkeep && !world.game.upkeep.done.includes(cmd.player)) {
        world.game.upkeep.done.push(cmd.player);
      }
      break;
  }
}

function seasonHandlers(history?: ReadonlyMap<Command, RecordedRules>) {
  // A replay may continue across a rules change. Only the command that recorded the old effect gets it.
  const active = history && new WeakMap<EngineState, RecordedRules>();
  return {
    apply(draft: EngineState, cmd: Command) {
      const rules = history?.get(cmd);
      if (active && rules) active.set(draft, rules);
      if (rules?.codedLegacyText) codedLegacyDrafts.add(draft.world);
      if (rules?.resumeTrials) prepareTrialCities(draft.world);
      if (rules?.silentSymptomShortfall && draft.world.game) silentSymptomDrafts.add(draft.world.game);
      if (!rules?.omitAliasStats && cmd.type !== "UNDO" && cmd.type !== "UNDO_VOTE" && cmd.type !== "CANCEL_UNDO_VOTE") {
        recordAliasMissions(draft.world);
      }
      applyCommand(draft, cmd, rules);
      if (!rules?.omitAliasStats && (cmd.type === "CHOOSE_ALIAS" ||
        (cmd.type === "ACTION" && cmd.action.a === "change-alias"))) recordAliasMissions(draft.world);
    },
    runAuto(draft: EngineState, frame: EffectFrame) {
      runAutoFrame(draft, frame, active?.get(draft) ?? {});
    },
  };
}

export const createSeasonEngine = (history?: ReadonlyMap<Command, RecordedRules>) => createStackEngine<
  EngineState,
  EffectFrame,
  Command,
  LogEntry,
  AnimationCue
>({
  getStack: (state) => state.world.stack,
  isWait: isWaitFrame,
  interrupt: (draft) => {
    if (draft.world.game?.outcome && !hasPostEndFrame(draft.world.stack)) {
      draft.world.table.undoVote = null;
      draft.world.stack = stackFromSequence(
        { t: "wait-continue" },
        { t: "resolve-postgame" },
        { t: "route-after-postgame" },
      );
      return true;
    }
    return false;
  },
  pruneWait: (draft, frame) => {
    const game = draft.world.game;
    switch (frame.t) {
      case "wait-opening-threats":
        return (game?.openingThreatsLeft ?? 0) <= 0;
      case "wait-aliases":
        return allAliasesChosen(draft.world);
      case "wait-draw-threat":
        return (game?.threatsLeft ?? 0) <= 0;
      case "wait-upkeep": {
        const upkeep = game?.upkeep;
        if (!upkeep) return false;
        return draft.world.table.seats.every((s) => upkeep.done.includes(s.player));
      }
      case "decide": {
        if (frame.decision.t !== "hand-limit") return false;
        if (!game || game.outcome) return true;
        const seat = frame.decision.seat;
        return (
          game.players[seat].hand.length <= handLimit(draft.world, seat) ||
          discardableHandCards(game, seat).length === 0
        );
      }
      default:
        return false;
    }
  },
  ...seasonHandlers(history),
  check: (state, cmd) => refusal(state.world, cmd, state.undo.length, history?.get(cmd)),
  afterStep: (before, after, cmd) => {
    if (cmd.type === "ACTION" || cmd.type === "PLAY" || cmd.type === "DECIDE" || cmd.type === "END_ACTIONS") {
      const beforePhase = phaseOf(before.world);
      const afterPhase = phaseOf(after.world);
      const sameTurnPhase =
        beforePhase.startsWith("playing.") &&
        (afterPhase === beforePhase || (cmd.type === "END_ACTIONS" && afterPhase === "playing.draw")) &&
        before.world.game !== null &&
        after.world.game !== null &&
        !after.world.game.outcome &&
        before.world.game.turn === after.world.game.turn &&
        before.world.game.active === after.world.game.active;
      if (!sameTurnPhase) {
        return { world: after.world, undo: [] };
      }
      const prevLogLen = before.world.game?.log.length ?? 0;
      const revealedByEffect =
        after.world.game?.log
          .slice(prevLogLen)
          .some((e) => (e.t === "symptom" && e.action === "gained") || e.t === "cover" || e.t === "reserve-cover" || e.t === "reading") ??
        false;
      const seat = seatOfPlayer(before.world, cmd.player) ?? before.world.game!.active;
      if (cmd.type === "DECIDE") {
        if (decisionUndoable(cmd.answer)) {
          return {
            world: after.world,
            undo: pushUndoEntry(before.undo, {
              world: before.world,
              seat,
              subject: { kind: "decide", decision: cmd.answer.t },
              reveals: revealedByEffect,
            }),
          };
        }
        // A non-undoable decision (e.g. Forecast reorder or PEARL token flip) belongs to the move that opened it.
        return {
          world: after.world,
          undo: before.undo.length > 0 ? markTopUndoRevealed(before.undo) : [],
        };
      }
      const reveals =
        (cmd.type === "ACTION" && actionReveals(before.world, cmd.action)) ||
        (cmd.type === "PLAY" && playReveals(cmd.play)) ||
        revealedByEffect;
      const subject: UndoSubject =
        cmd.type === "END_ACTIONS" ? { kind: "end-actions" } : cmd.type === "ACTION"
          ? { kind: "action", action: cmd.action.a }
          : { kind: "play", play: cmd.play.e };
      return {
        world: after.world,
        undo: pushUndoEntry(before.undo, {
          world: before.world,
          seat,
          subject,
          reveals,
        }),
      };
    }
    if (
      cmd.type === "FIT" ||
      cmd.type === "SEEN_GEAR" ||
      cmd.type === "UNDO" ||
      cmd.type === "UNDO_VOTE" ||
      cmd.type === "CANCEL_UNDO_VOTE" ||
      cmd.type === "JOIN" ||
      cmd.type === "LEAVE" ||
      cmd.type === "SEAT" ||
      cmd.type === "TAKE_SEAT" ||
      cmd.type === "ASSIGN_PASSPORT" ||
      cmd.type === "BEGIN_JANUARY" ||
      cmd.type === "PICK_EVENTS" ||
      cmd.type === "PURCHASE" ||
      cmd.type === "REFUND" ||
      cmd.type === "FINISH_UPKEEP"
    ) {
      return after;
    }
    return after.undo.length === 0 ? after : { world: after.world, undo: [] };
  },
  deriveEvents: (before, after) => {
    if (!after.world.game) return [];
    const prevSeq = before.world.game?.log.at(-1)?.seq ?? -1;
    return entriesSince(after.world.game.log, prevSeq);
  },
  deriveCues: (before, after, command) => buildAnimationCues(before.world, after.world, command),
});

export const gameEngine = createSeasonEngine();

export function step(state: EngineState, cmd: Command): GameStepResult {
  return gameEngine.step(state, cmd);
}

function normalizeUndoEntries(entries: readonly (UndoEntry | World)[] | undefined): UndoEntry[] {
  if (!entries?.length) return [];
  return entries.map((entry) => {
    if ("world" in entry && "subject" in entry) {
      return { ...structuredClone(entry) };
    }
    const world = structuredClone(entry as World);
    return {
      world,
      seat: world.game?.active ?? "seat-1",
      subject: { kind: "action", action: "drive" },
      reveals: false,
    };
  });
}

export function createEngineState(
  options: { seed?: number; save?: Save; world?: World; undo?: readonly (UndoEntry | World)[] } = {},
): EngineState {
  const undo = normalizeUndoEntries(options.undo);
  if (options.save) {
    return { world: parseSave(options.save).world, undo };
  }
  if (options.world) {
    return { world: structuredClone(options.world), undo };
  }
  return { world: createInitialWorld(options.seed ?? 1), undo };
}

function liveState(options: Parameters<typeof createEngineState>[0]) {
  const state = createEngineState(options);
  prepareTrialCities(state.world);
  for (const entry of state.undo) prepareTrialCities(entry.world);
  return state;
}

export function createGameSession(
  options: { seed?: number; save?: Save; world?: World; undo?: readonly (UndoEntry | World)[] } = {},
): GameSession {
  return gameEngine.createSession(liveState(options));
}

export function toSave(source: GameSession | EngineState | World): Save {
  const world =
    "state" in source ? source.state.world : "world" in source ? source.world : source;
  return {
    version: 2,
    world: structuredClone(world),
  };
}

function normalizeSavedWorld(world: Record<string, unknown>): World {
  const result = world as unknown as World;
  const game = world.game as Record<string, unknown> | null | undefined;
  let knownThreats = 0;
  if (game && typeof game === "object") {
    if (game.ignoredRestrictionsThisTurn === undefined) {
      const legacy = game.ignoredRestrictionThisTurn;
      game.ignoredRestrictionsThisTurn = typeof legacy === "string" ? [legacy] : [];
      delete game.ignoredRestrictionThisTurn;
    }
    if (game.removedSatellites === undefined) {
      game.removedSatellites = 0;
    }
    const typedGame = game as unknown as NonNullable<World["game"]>;
    if (game.playerDeckPiles === undefined) typedGame.playerDeckPiles = normalizePlayerDeckPiles(typedGame);
    if (game.threatStrataSizes === undefined) typedGame.threatStrataSizes = normalizeThreatStrataSizes(typedGame);
    const legacyPeek = game.peekedThreatCards;
    delete game.peekedThreatCards;
    if (Array.isArray(legacyPeek) && legacyPeek.length <= 2 &&
        legacyPeek.every((card, i) => card?.id === typedGame.threatDeck[i]?.id)) {
      knownThreats = legacyPeek.length;
    }
    const pending = topDecision(result);
    if (pending?.t === "forecast" && Array.isArray(pending.cards)) {
      knownThreats = Math.max(knownThreats, pending.cards.length);
    }
    for (const entry of typedGame.log) {
      if (entry.t === "action" && entry.action === "tracking-device-peek") {
        entry.detail = "Inspected the Threat deck with Tracking Device";
      }
    }
  }
  for (const campaign of [result.campaign, result.game?.prologueRestore]) {
    if (!campaign) continue;
    if (campaign.wardrobe === undefined) campaign.wardrobe = createWardrobe();
    const upgrade = campaign.wardrobe.sharedSections === undefined;
    if (upgrade) campaign.wardrobe.sharedSections = [];
    upgradeWardrobe(campaign.wardrobe);
    if (upgrade) recordSharedSections({ wardrobe: campaign.wardrobe, seating: campaign.seating });
  }
  const restored = restoreSavedWorld(result);
  if (restored.table.undoVote === undefined) restored.table.undoVote = null;
  if (restored.game && knownThreats) peekThreatTop(restored.game, knownThreats);
  return restored;
}

/** Parses v2 saves natively and upgrades legacy v1 saves into the Effect Stack format. */
export function parseSave(raw: unknown): Save {
  if (!raw || typeof raw !== "object") throw new Error("Invalid save: expected object");
  const obj = raw as Record<string, unknown>;

  if (obj.version === 2) {
    const world = obj.world as Record<string, unknown> | undefined;
    if (!world || typeof world !== "object") throw new Error("Invalid save: missing world");
    return { version: 2, world: normalizeSavedWorld(structuredClone(world)) };
  }

  if (obj.version === 1) {
    if (typeof obj.phase !== "string") throw new Error("Invalid v1 save: missing phase");
    if (!obj.world || typeof obj.world !== "object") throw new Error("Invalid v1 save: missing world");
    const cloned = structuredClone(obj.world) as Record<string, unknown>;
    const legacyTable = cloned.table as Record<string, unknown> | undefined;
    if (legacyTable && "ready" in legacyTable) delete legacyTable.ready;

    const phase = obj.phase as Phase;
    const baseStack = stackForPhase(phase);
    const legacyGame = cloned.game as Record<string, unknown> | null | undefined;
    const extraFrames: EffectFrame[] = [];

    if (legacyGame) {
      if (phase === "playing.surveillance" && legacyGame.surveillanceChecked === true) {
        if (baseStack[baseStack.length - 1]?.t === "wait-begin-turn") baseStack.pop();
      }
      if (phase === "playing.draw" && legacyGame.cardsDrawn === true) {
        if (baseStack[baseStack.length - 1]?.t === "wait-draw-cards") baseStack.pop();
      }
      const pending = Array.isArray(legacyGame.pending) ? (legacyGame.pending as Decision[]) : [];
      for (const dec of pending) {
        extraFrames.push({ t: "decide", decision: dec });
      }
      const coverQueue = Array.isArray(legacyGame.coverQueue)
        ? (legacyGame.coverQueue as { seat: SeatId; remaining: number; source: string }[])
        : [];
      for (const item of coverQueue) {
        for (let i = 0; i < item.remaining; i++) {
          extraFrames.push({
            t: "scratch-cover",
            seat: item.seat,
            source: item.source,
            more: item.remaining - 1 - i,
          });
        }
      }
      for (const obsolete of [
        "surveillanceChecked",
        "cardsDrawn",
        "queuedEscalations",
        "hassledChecked",
        "coverQueue",
        "pending",
        "endedVotes",
        "postgameResolved",
      ]) {
        delete legacyGame[obsolete];
      }
    }

    if (extraFrames.length > 0) pushSequence(baseStack, extraFrames);
    cloned.stack = baseStack;
    return { version: 2, world: normalizeSavedWorld(cloned) };
  }

  throw new Error(`Unsupported save version: ${String(obj.version)}`);
}

export function parseUndo(raw: unknown): UndoEntry[] {
  if (!Array.isArray(raw)) return [];
  try {
    return raw.map((entry) => {
      if (entry && typeof entry === "object" && "world" in entry && "subject" in entry) {
        const typed = entry as UndoEntry;
        const world = parseSave({ version: 2, world: typed.world }).world;
        prepareTrialCities(world);
        return {
          world,
          seat: typed.seat ?? world.game?.active ?? "seat-1",
          subject: typed.subject,
          reveals: Boolean(typed.reveals),
        };
      }
      const world = parseSave({ version: 2, world: entry }).world;
      prepareTrialCities(world);
      return {
        world,
        seat: world.game?.active ?? "seat-1",
        subject: { kind: "action", action: "drive" },
        reveals: false,
      };
    });
  } catch {
    return [];
  }
}

export function describeMonth(month: number, attempt: 1 | 2): string {
  const name = pack.monthNames[month] ?? `Month ${month}`;
  return month === 0 ? name : `${name} (Attempt ${attempt})`;
}

export type GameDebugController = DebugController<
  EngineState,
  Save,
  Command,
  EffectFrame,
  LogEntry,
  AnimationCue,
  { dispose: () => void }
>;

export function createGameDebugController(
  session: GameSession,
  options: {
    storage?: DebugStorage<Save>;
    maxCheckpoints?: number;
    maxTrace?: number;
  } = {},
): GameDebugController {
  let unsubscribe = () => {};
  const controller = createDebugController<
    EngineState,
    Save,
    Command,
    EffectFrame,
    LogEntry,
    AnimationCue,
    { dispose: () => void }
  >({
    getState: () => session.state,
    getSave: () => toSave(session),
    loadSave: (raw) => {
      session.replaceState(liveState({ save: parseSave(raw) }));
    },
    explain: (cmd) => session.check(cmd),
    send: (cmd) => {
      session.dispatch(cmd);
    },
    storage: options.storage,
    maxCheckpoints: options.maxCheckpoints,
    maxTrace: options.maxTrace,
    extra: {
      dispose: () => unsubscribe(),
    },
  });
  unsubscribe = session.subscribe((transition) => controller.pushTransition(transition));
  return controller;
}
