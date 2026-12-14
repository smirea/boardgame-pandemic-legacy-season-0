import {
  addRecordNote,
  applyPatches,
  framesOf,
  parseRecording,
  recordStep,
  replayRecording as engineReplayRecording,
  startRecording,
} from "@stefan.inc/boardgame-engine";
import type {
  GameRecording as EngineGameRecording,
  RecordNote,
  RecordNoteKind,
  RecordedStep as EngineRecordedStep,
} from "@stefan.inc/boardgame-engine";
import type { Command, EngineState, RecordedRules, Save } from "./engine";
import { createEngineState, createSeasonEngine, gameEngine, parseSave, toSave } from "./engine";
import { phaseOf, topDecision } from "./helpers";
import { recoverRecordedDiscard, restoreSavedWorld } from "./historyUpgrade";
import type { Phase, World } from "./state";
import { upgradeRecordingSteps } from "./wardrobeUpgrade";

export type { RecordNote, RecordNoteKind };
export type RecordedStep = EngineRecordedStep<Command>;
export type GameRecording = EngineGameRecording<Save, Command>;

export function createRecording(
  initial: Save,
  options: { id?: string; startedAt?: number; meta?: Record<string, unknown> } = {},
): GameRecording {
  const meta = options.meta;
  return startRecording<Save, Command>(initial, {
    id: options.id ?? `game-${initial.world.campaign.month}-a${initial.world.campaign.attempt}`,
    ...(options.startedAt !== undefined ? { startedAt: options.startedAt } : {}),
    ...(meta !== undefined ? { meta } : {}),
  });
}

function needsMigration({ version, world: { campaign, game } }: Save) {
  if (version !== 2) return true;
  for (const state of [campaign, game?.prologueRestore]) {
    if (state && (state.wardrobe?.version !== 2 || state.wardrobe.sharedSections === undefined)) return true;
  }
  return !!game && ("peekedThreatCards" in game || game.ignoredRestrictionsThisTurn === undefined ||
    game.playerDeckPiles === undefined || game.threatStrataSizes === undefined || game.removedSatellites === undefined);
}

// Only the first append after loading can cross a migration. The lobby and the
// wardrobe command boundary tell us nothing about the last recorded game state.
const continued = new WeakSet<GameRecording>();

export function recordGameStep(
  recording: GameRecording,
  before: World,
  after: World,
  command: Command,
  options: { at?: number; by?: string | null; phaseBefore?: Phase; phaseAfter?: Phase } = {},
): boolean {
  const previous = continued.has(recording)
    ? toSave(before)
    : recording.steps.reduce((save, step) => applyPatches(save, step.patch), recording.initial);
  if (recording.initial.world.campaign.wardrobe?.version === undefined && recording.meta.wardrobeUpgradeAt === undefined) {
    recording.meta.wardrobeUpgradeAt = recording.steps.length;
  }
  const recorded = recordStep(recording, previous, toSave(after), {
    at: options.at ?? Date.now(),
    by: options.by ?? command.player,
    command,
    phaseBefore: options.phaseBefore ?? phaseOf(before),
    phaseAfter: options.phaseAfter ?? phaseOf(after),
    recordNoOp: true,
  });
  continued.add(recording);
  return recorded;
}

export function addGameRecordNote(recording: GameRecording, note: RecordNote): void {
  addRecordNote(recording, note);
}

export function recordingFrames(
  recording: GameRecording,
  options?: { freeze?: boolean },
): World[] {
  let previous: World | undefined;
  return framesOf(recording, options).map(save => {
    const world = needsMigration(save) ? parseSave(save).world : restoreSavedWorld(save.world, previous);
    previous = previous ? recoverRecordedDiscard(world, previous, true) : world;
    return previous;
  });
}

export function parseGameRecording(raw: unknown): GameRecording {
  return parseRecording<Save, Command>(raw);
}

function returnCheckpoints(before: EngineState, after: EngineState): EngineState {
  const choice = topDecision(before.world);
  const game = after.world.game;
  if (choice?.t !== "december-choice" || choice.variant !== "cia-sabik" || !game?.checkpoints.length) return after;
  const supplies = { ...game.supplies, checkpointTokens: game.supplies.checkpointTokens + game.checkpoints.length };
  return { ...after, world: { ...after.world, game: { ...game, supplies, checkpoints: [] } } };
}

function previousRetryOrder(patch: RecordedStep["patch"]) {
  const added = patch.flatMap(({ p, v }) => {
    if (p.length !== 4 || p[2] !== "readings" || !v || typeof v !== "object" || !("ref" in v)) return [];
    return [v.ref];
  });
  for (const [first, second] of [["operations/89", "operations/66"], ["operations/83", "operations/84"]] as const) {
    const index = added.indexOf(first);
    if (index < 0 || added[index + 1] !== second) continue;
    return (before: EngineState, after: EngineState) => {
      const { campaign, game } = after.world;
      const offset = campaign.readings.findIndex((entry, i) =>
        i >= before.world.campaign.readings.length && entry.ref === second);
      const a = campaign.readings[offset], b = campaign.readings[offset + 1];
      if (!a || b?.ref !== first) return after;
      const readings = [...campaign.readings];
      readings[offset] = { ...b, id: a.id };
      readings[offset + 1] = { ...a, id: b.id };
      const oldGame = game && { ...game, log: game.log.map(entry => {
        if (entry.t !== "reading") return entry;
        const card = entry.readingId === a.id ? b : entry.readingId === b.id ? a : null;
        return card ? { ...entry, ref: card.ref, title: card.title } : entry;
      }) };
      return { ...after, world: { ...after.world, game: oldGame, campaign: { ...campaign, readings } } };
    };
  }
}

// Preserve only obsolete effects the recording actually contains. Live decisions use today's rules.
export function recordedOverrides(steps: readonly RecordedStep[]) {
  const changes = new Map<Command, (before: EngineState, after: EngineState) => EngineState>();
  const restoredSabik = steps.some(({ command, patch }) => command?.type === "UNDO" &&
    patch.some(change => change.p.join(".") === "world.campaign.helpFromSabikBoxesLeft" && change.v === 1));
  for (const { command, patch } of steps) {
    if (command?.type === "CONTINUE" || command?.type === "DECIDE") {
      const reorder = previousRetryOrder(patch);
      if (reorder) changes.set(command, reorder);
    }
    if (command?.type === "DECIDE" && command.answer.t === "december-choice" && command.answer.choice === "a"
      && patch.some(change => change.len === 0 && change.p.join(".") === "world.game.checkpoints")) {
      changes.set(command, returnCheckpoints);
    }
    if (restoredSabik && command?.type === "ACTION" && command.action.a === "use-help-from-sabik") {
      changes.set(command, (before, after) => before.world.campaign.helpFromSabikBoxesLeft === 1
        ? {
            ...after,
            undo: [
              ...before.undo,
              {
                world: before.world,
                seat: before.world.game?.active ?? "seat-1",
                subject: { kind: "action", action: "use-help-from-sabik" },
                reveals: false,
              },
            ],
          }
        : after);
    }
  }
  return changes;
}

function recordedLegacyCodes({ p, v }: RecordedStep["patch"][number]): boolean {
  if (p[1] === "game" && p[2] === "log" && v && typeof v === "object" && "text" in v && typeof v.text === "string") {
    return v.text.startsWith("Relapse (09-11) added") || v.text.startsWith("Legacy 09-10:") ||
      v.text.includes("(Legacy 11-02 (Full Agent Status))");
  }
  if (p[1] !== "stack") return false;
  // A new decision can replace a frame, its decision, or just the source field.
  const decision = v && typeof v === "object" && "decision" in v ? v.decision : v;
  const source = decision && typeof decision === "object" && "source" in decision ? decision.source : v;
  return source === "Legacy sealed-11-03 (Sabik's PEARL Intel)" ||
    source === "Legacy sealed-11-04 (Sabik's Australian Contact)";
}

export function recordingEngine(steps: readonly RecordedStep[]) {
  const history = new Map<Command, RecordedRules>();
  for (const { command, patch, phaseAfter } of steps) {
    if (!command) continue;
    const rules: RecordedRules = {};
    // A recording may cross the upgrade when an older save resumes mid-mission.
    if (!patch.some(({ p }) => (p[2] === "passports" && p[6] === "stats") || p[4] === "aliasesUsed")) {
      rules.omitAliasStats = true;
    }
    if (patch.some(recordedLegacyCodes)) rules.codedLegacyText = true;
    // A single recording can cross the upgrade while sitting at funding.
    // In that case the first command carries the restored draw before its own effects.
    const firstLog = patch.find(({ p }) => p[1] === "game" && p[2] === "log")?.v;
    if (firstLog && typeof firstLog === "object" && "text" in firstLog &&
        typeof firstLog.text === "string" && firstLog.text.startsWith("Trial cities for ")) {
      rules.resumeTrials = true;
    }
    if (patch.some(({ p, v }) => {
      if (p[1] !== "game" || !v || typeof v !== "object") return false;
      const objectives = p.length === 2 && "objectives" in v ? v.objectives :
        p[2] === "objectives" ? (Array.isArray(v) ? v : [v]) : [];
      return Array.isArray(objectives) && objectives.some(o => o?.kind === "disrupt-trial" &&
        o.status === "active" && o.trialCardIds?.length === 0);
    })) rules.lateTrials = true;
    if (command.type === "FINISH_UPKEEP" && !patch.some(({ p }) => p[2] === "results")) rules.keepRecordedSeats = true;
    if (command.type === "RESOLVE_DOOR_14" &&
      !patch.some(({ p }) => p[2] === "upkeep" && p[3] === "done")) rules.keepBriefcaseApprovals = true;
    if (command.type === "UNDO" && patch.some(({ p }) =>
      p[0] === "world" && p[1] === "table" && p[2] === "seats"
    )) rules.restoreUndoSeats = true;
    if (command.type === "ACTION" && command.action.a === "tracking-device-peek" &&
      patch.some(({ p, v }) => p[2] === "players" && p[4] === "usedThisTurn" &&
        (v === "tracking-device" || (Array.isArray(v) && v.includes("tracking-device"))))) {
      rules.legacyTracking = true;
    }
    if (command.type === "SIGN_PASSPORT") {
      if (patch.some(({ p, v }) => p[2] === "passports" && p.at(-1) === "created" && v === true)) {
        rules.filedNames = Object.fromEntries(patch.flatMap(({ p, v }) =>
          p[2] === "passports" && p[4] === "aliases" && p[6] === "name" && typeof v === "string" ? [[p[3], v]] : []));
      } else rules.signedSpares = true;
    }
    if (command.type === "START_GAME" && patch.some(({ p, v }) =>
      p[1] === "game" && p.length === 2 && v && typeof v === "object" && "players" in v &&
      Object.values(v.players as NonNullable<World["game"]>["players"]).some(player => player.tempAlias)
    )) rules.assignedTemporaries = true;
    if (command.type === "CONFIRM_EVENTS") {
      rules.earlyFirstPlayer = !patch.some(({ p }) => p[2] === "firstPlayerPending");
      if (patch.some(({ p, v }) => p.at(-1) === "tempAlias" && !!v)) rules.assignedTemporaries = true;
    }
    if (command.type === "BEGIN_JANUARY" && patch.some(({ p, v }) => p[2] === "month" && v === 1)) rules.oneSeatJanuary = true;
    if (command.type === "DRAW_PLAYER_CARDS" && patch.some(({ p }) => p[2] === "playerDiscard") &&
      !patch.some(({ p }) => p[2] === "escalationsInPlay")) rules.earlyEscalationDiscard = true;
    const readings = new Set<string>();
    const returned = new Set<string>();
    let inquiry = false;
    let symptomSource = false;
    let shortfall = false;
    for (const { p, v } of patch) {
      if (!v || typeof v !== "object") continue;
      if (p[2] === "results" && "seats" in v && Array.isArray(v.seats) && v.seats.some(seat => seat?.passport === null)) {
        // Older results omitted losses or named the first page burned even before the deal.
        rules.burnNames = new Map(v.seats.filter(seat => seat?.burned).map(seat => [seat.seat, seat.burned.alias]));
      }
      if (p[2] === "results" && "month" in v && v.month === 12 && "evaluation" in v && v.evaluation === "FAILING" &&
        !patch.some(change => change.p[2] === "objectiveRetirement")) rules.earlyDecemberRetirement = true;
      if (p[2] === "readings" && "ref" in v && v.ref === "prologue-end" &&
        "text" in v && typeof v.text === "string" && v.text.includes("card(s) to the Threat deck.")) rules.originalTrainingText = true;
      if (p[1] !== "game") continue;
      if (p.length === 2 && "threatDiscard" in v && Array.isArray(v.threatDiscard) &&
        v.threatDiscard.some(card => card?.kind === "infection")) rules.earlyInfections = true;
      if (p[2] !== "log" || !("t" in v)) continue;
      if (v.t === "pursuit" && "detail" in v && typeof v.detail === "string" &&
        v.detail.startsWith("Escalation Pursuit spread to:") && v.detail.includes(" -> FAILED (") &&
        !v.detail.includes("[Soviet]")) rules.lastSovietCityOnly = true;
      if (v.t === "move" || (v.t === "action" && "action" in v && v.action === "disrupt-trial")) symptomSource = true;
      if (v.t === "note" && "text" in v && typeof v.text === "string") {
        if (v.text.startsWith("RELAPSE triggered")) symptomSource = true;
        if (v.text.startsWith("Symptom supply empty")) shortfall = true;
      }
      if (command.type === "FLIP_OPENING_THREAT" && v.t === "threat" && "effect" in v && typeof v.effect === "string") {
        rules.openingEffect = v.effect;
      }
      if (v.t === "escalation" && "detail" in v && typeof v.detail === "string" &&
        v.detail.endsWith("; placed in Threat discard")) rules.discardOnlyInfectionReport = true;
      if (v.t === "incident" && "detail" in v && typeof v.detail === "string" && "seq" in v && typeof v.seq === "number") {
        (rules.incidentDetails ??= new Map()).set(v.seq, v.detail);
      }
      if (v.t === "incident-cover" && "city" in v && typeof v.city === "string" && "seq" in v && typeof v.seq === "number") {
        (rules.incidentPlacements ??= new Map()).set(v.seq, v.city);
      }
      if (v.t === "reading" && "ref" in v && typeof v.ref === "string") readings.add(v.ref);
      if (v.t === "move" && "by" in v && v.by === "burned" && "seat" in v && typeof v.seat === "string") returned.add(v.seat);
      if (v.t === "reserve-cover") {
        if (!("holder" in v)) rules.simultaneousPassports = true;
        else if (typeof v.holder === "string" && returned.has(v.holder)) rules.immediatePassportReturn = true;
        if ("source" in v && typeof v.source === "string" && v.source.startsWith("Debrief 231")) inquiry = true;
      }
      if (v.t === "note" && "text" in v && typeof v.text === "string" &&
        v.text.startsWith("Moved hidden target card ")) rules.discardUnspecifiedTarget = true;
      if (command.type !== "FLIP_OPENING_THREAT" && v.t === "note" &&
        "text" in v && typeof v.text === "string" && v.text.startsWith("Rule B setup:")) rules.earlyInfections = true;
    }
    if (symptomSource && !shortfall) rules.silentSymptomShortfall = true;
    if (!rules.incidentPlacements && patch.some(({ p }) => p[2] === "stats" && p[3] === "incidents")) rules.lateIncidentCover = true;
    if (phaseAfter === "finished" || readings.has("legacy/12-06") || readings.has("legacy/sealed-12-06")) {
      const bonus = patch.find(({ p }) => p[2] === "door19BonusPending");
      // An award carried in from the lobby has no patch if it stayed pending.
      if (bonus?.v === true || (!bonus && !readings.has("door/19"))) rules.keepDecemberBonus = true;
      if (patch.some(({ p, v }) => p[2] === "log" && v && typeof v === "object" && "text" in v &&
        typeof v.text === "string" && v.text.startsWith("Step 4 (Check Game End Area)") &&
        v.text.endsWith("Infection card(s) for future games"))) rules.originalInfectionNote = true;
    }
    if (inquiry && returned.size) rules.immediatePassportReturn = true;
    if (readings.has("debrief/223") && readings.has("operations/62")) rules.earlyMayReports = true;
    if (readings.has("legacy/sealed-11-03") && readings.has("legacy/sealed-11-04")) rules.delayedSabikSetup = true;
    if (Object.keys(rules).length) history.set(command, rules);
  }
  return history.size ? createSeasonEngine(history) : gameEngine;
}

function engineWithOverrides(steps: RecordedStep[]): typeof gameEngine {
  const engine = recordingEngine(steps);
  const changes = recordedOverrides(steps);
  if (!changes.size) return engine;
  return {
    ...engine,
    createSession(initial) {
      const session = engine.createSession(initial);
      session.subscribe(({ command, before, after }) => {
        const corrected = changes.get(command)?.(before, after);
        if (corrected && corrected !== after) session.replaceState(corrected);
      });
      return session;
    },
  };
}

export function replayRecording(recording: GameRecording): {
  phase: Phase;
  world: Save["world"];
  stepCount: number;
} {
  const steps = upgradeRecordingSteps(recording);
  const replayed = engineReplayRecording(engineWithOverrides(steps), { ...recording, steps }, {
    toState: (save) => createEngineState({ save }),
    phaseOf: (state) => phaseOf(state.world),
  });
  return {
    phase: phaseOf(replayed.state.world),
    world: replayed.state.world,
    stepCount: replayed.stepCount - (steps.length - recording.steps.length),
  };
}
