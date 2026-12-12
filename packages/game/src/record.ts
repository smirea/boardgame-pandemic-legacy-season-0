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
import type { Command, Save } from "./engine";
import { createEngineState, gameEngine, parseSave, toSave } from "./engine";
import { phaseOf, topDecision } from "./helpers";
import { recoverRecordedDiscard, restoreTrialHistory } from "./historyUpgrade";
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

function needsMigration({ world: { campaign, game } }: Save) {
  return campaign.wardrobe?.version !== 2 || (game !== null && "peekedThreatCards" in game);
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
    const world = needsMigration(save) ? parseSave(save).world : restoreTrialHistory(save.world);
    previous = previous ? recoverRecordedDiscard(world, previous, true) : world;
    return previous;
  });
}

export function parseGameRecording(raw: unknown): GameRecording {
  return parseRecording<Save, Command>(raw);
}

function returnedCheckpoints({ command, patch }: RecordedStep) {
  return command?.type === "DECIDE" && command.answer.t === "december-choice" && command.answer.choice === "a"
    && patch.some(change => change.len === 0 && change.p.join(".") === "world.game.checkpoints");
}

// Earlier recordings explicitly returned every checkpoint on D144. Keep that historical effect
// confined to playback so the next recorded move sees the same routes and supply as its author.
export function recordedOutcome(entry: RecordedStep, before: World, after: World): World {
  if (!returnedCheckpoints(entry) || !after.game?.checkpoints.length) return after;
  const choice = topDecision(before);
  if (choice?.t !== "december-choice" || choice.variant !== "cia-sabik") return after;
  const game = after.game;
  const supplies = { ...game.supplies, checkpointTokens: game.supplies.checkpointTokens + game.checkpoints.length };
  return { ...after, game: { ...game, supplies, checkpoints: [] } };
}

function engineForRecording(steps: RecordedStep[]): typeof gameEngine {
  const prior = steps.find(returnedCheckpoints);
  if (!prior) return gameEngine;
  return {
    ...gameEngine,
    createSession(initial) {
      const session = gameEngine.createSession(initial);
      session.subscribe(({ command, before, after }) => {
        if (command !== prior.command) return;
        const world = recordedOutcome(prior, before.world, after.world);
        if (world !== after.world) session.replaceState({ ...after, world });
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
  const replayed = engineReplayRecording(engineForRecording(steps), { ...recording, steps }, {
    toState: (save) => createEngineState({ save }),
    phaseOf: (state) => phaseOf(state.world),
  });
  return {
    phase: phaseOf(replayed.state.world),
    world: replayed.state.world,
    stepCount: replayed.stepCount - (steps.length - recording.steps.length),
  };
}
