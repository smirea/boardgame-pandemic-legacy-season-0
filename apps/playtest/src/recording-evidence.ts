import {
  buildAnimationCues,
  createEngineState,
  optionsFor,
  parseSave,
  phaseOf,
  recordedOverrides,
  recordingEngine,
  recordingFrames,
  replayRecording,
  topDecision,
  undoApplied,
  violations,
  type AnimationCue,
  type Command,
  type GameRecording,
  type Phase,
  type SeatId,
  type World,
} from "@repo/game";
import {
  ALL_COMMAND_IDS,
  ALL_CUE_IDS,
  ALL_OBJECTIVE_KINDS,
  createCoverageSnapshot,
  recordStepCoverage,
  type CoverageSnapshot,
} from "./coverage.ts";

export function difference(a: unknown, b: unknown, path = "world"): string | null {
  if (a === b) return null;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) {
    return path;
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) return path + ".length";
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    const mismatch = difference(left[key], right[key], path + "." + key);
    if (mismatch) return mismatch;
  }
  return null;
}

export function boundary(world: World) {
  const { month, attempt, results, finalScore } = world.campaign;
  if (!Array.isArray(world.table?.seats) || !Array.isArray(results) ||
      results.some(r => !Number.isInteger(r?.month) || ![1, 2].includes(r?.attempt) || !r.evaluation) ||
      !Number.isInteger(month) || ![1, 2].includes(attempt)) {
    throw new Error("Invalid table, campaign or results");
  }
  const invalid = violations(world);
  if (invalid.length) throw new Error(invalid.join(", "));
  return {
    month, attempt, phase: phaseOf(world), turn: world.game?.turn ?? null,
    pending: topDecision(world)?.t ?? null, results: results.length, finalScore,
  };
}

function mechanic(cmd: Command): string {
  switch (cmd.type) {
    case "ACTION": return "actions/" + cmd.action.a;
    case "PLAY": return "events/" + cmd.play.e;
    case "DECIDE": return "decisions/" + cmd.answer.t;
    default: return cmd.type;
  }
}

function alternatives(world: World, command: Command) {
  // Saves omit undo history. A reconstructed undo stack cannot prove Undo was offered after reload.
  const options = optionsFor(world, command.player);
  const chosen = options.find(o => !difference(o.command, command))?.key;
  const others = new Set<string>();
  for (const option of options) {
    const id = mechanic(option.command);
    if (id !== mechanic(command)) others.add(id);
    else if (chosen !== option.key && command.type === "DECIDE") others.add(id + "/" + option.key);
  }
  return { chosen, alternatives: [...others] };
}

export type Move = {
  index: number;
  id: string;
  phase: Phase;
  phaseAfter: Phase;
  cues: AnimationCue["cue"][] | null;
  turn: number | null;
  command: Command;
  chosen?: string;
  alternatives: string[];
  effects: string[];
  undoneBy?: number;
  undoOf?: number;
};

function hits(snapshot: CoverageSnapshot): string[] {
  return Object.entries(snapshot).flatMap(([bucket, counts]) =>
    Object.keys(counts).map(id => bucket + "/" + id));
}

function normalizedFrames(record: GameRecording) {
  const initial = parseSave(record.initial);
  const frames = recordingFrames(record);
  // Some older patches start from a normalized save, without carrying the migration themselves.
  return difference(initial.world, frames[0]) ? recordingFrames({ ...record, initial }) : frames;
}

export function inspectRecording(record: GameRecording) {
  const frames = normalizedFrames(record);
  const overrides = recordedOverrides(record.steps);
  const engine = recordingEngine(record.steps);
  let state = createEngineState({ save: record.initial });
  const moves: Move[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  const undo: Move[] = [];
  const deferredHands = new Set<SeatId>();
  const start = boundary(state.world);
  if (state.world.game) warnings.push("Starts in progress. Earlier actions and prior undo history unavailable.");
  if (record.meta.reading) warnings.push("Presentation pending. Engine changes do not prove player discovery.");
  if (!record.steps.length) warnings.push("No recorded commands.");
  const wardrobe = record.initial.world.campaign.wardrobe;
  const firstCurrent = typeof record.meta.wardrobeUpgradeAt === "number" ? record.meta.wardrobeUpgradeAt : record.steps.length;
  let migratedUndo = false;
  let verified = 0;
  for (const [index, entry] of record.steps.entries()) {
    try {
      const command = entry.command;
      const frame = frames[index + 1]!;
      if (entry.index !== index) throw new Error(`expected step index ${index}, found ${entry.index}`);
      if (!Array.isArray(entry.patch)) throw new Error("missing patch");
      if (command === null) {
        warnings.push(`Step ${index} has no command. No credit.`);
        if (difference(frames[index], frame)) {
          warnings.push("State changed without a command. Remaining history unverified.");
          break;
        }
        verified++;
        continue;
      }
      if (!command || !ALL_COMMAND_IDS.includes(command.type) || typeof command.player !== "string") {
        throw new Error("invalid command");
      }
      const before = state.world;
      const undoBefore = state.undo.length;
      const coverage = createCoverageSnapshot();
      let rewound = false;
      let cues: Move["cues"] = null;
      if (wardrobe && wardrobe.version === undefined && index < firstCurrent &&
          (command.type === "FIT" || command.type === "SEEN_GEAR")) {
        // A legacy fitting can expand to several commands. Only the game replay knows that migration.
        const replay = replayRecording({ ...record, steps: record.steps.slice(0, index + 1) });
        state = { ...state, world: replay.world };
        migratedUndo = state.undo.length > 0;
      } else {
        const result = engine.step(state, command);
        if (!result.ok) throw new Error(`replay rejected ${command.type} in ${phaseOf(before)}: ${result.error}`);
        state = overrides.get(command)?.(state, result.state) ?? result.state;
        const adjusted = state.world !== result.state.world;
        if (state.undo !== result.state.undo) warnings.push(`Step ${index} preserved an older Undo of the last Help from Sabik box.`);
        if (adjusted) warnings.push(state.world.campaign.readings !== result.state.world.campaign.readings
          ? `Step ${index} preserved the recorded replacement objective order.`
          : `Step ${index} preserved the original D144 checkpoint return.`);
        cues = (adjusted ? buildAnimationCues(before, state.world, command) : result.cues).map(item => item.cue);
        // Legacy gear also changes the snapshots inside the engine's private undo stack.
        rewound = undoApplied(command, undoBefore, state.undo.length);
        if (migratedUndo && rewound) {
          const replay = replayRecording({ ...record, steps: record.steps.slice(0, index + 1) });
          if (difference(state.world, replay.world)) cues = null;
          state = { ...state, world: replay.world };
        }
        if (!state.undo.length) migratedUndo = false;
        recordStepCoverage(coverage, before, command, state.world, result.events, rewound, deferredHands);
      }
      const mismatch = difference(state.world, frame);
      if (mismatch) throw new Error(`command replay and recorded patch differ at ${mismatch}`);
      for (const world of [before, frame]) {
        for (const obj of world.game?.objectives ?? []) {
          if (!ALL_OBJECTIVE_KINDS.includes(obj.kind)) throw new Error(`unregistered objective kind ${obj.kind}`);
        }
      }
      for (const cue of cues ?? []) {
        if (!ALL_CUE_IDS.includes(cue)) throw new Error(`unregistered cue ${cue}`);
      }
      if (!cues) warnings.push(`Step ${index} used legacy wardrobe replay. Ordered cues unavailable.`);
      const id = mechanic(command);
      const move: Move = {
        index, id, phase: phaseOf(before), phaseAfter: phaseOf(frame), cues, turn: before.game?.turn ?? null, command,
        ...alternatives(before, command), effects: hits(coverage).filter(hit => hit !== id),
      };
      if (rewound) {
        const original = undo.pop();
        if (!original) throw new Error("undo target unavailable");
        original.undoneBy = index;
        move.undoOf = original.index;
      } else if (state.undo.length > undoBefore) {
        undo.push(move);
      }
      undo.length = state.undo.length;
      moves.push(move);
      verified++;
    } catch (error) {
      errors.push(`Step ${index}: ${error instanceof Error ? error.message : error}. Remaining history unverified.`);
      break;
    }
  }
  const end = frames[verified]!;
  const finish = boundary(end);
  if (finish.phase !== "lobby" && finish.phase !== "finished") warnings.push("Attempt still open.");
  const pendingOptions = finish.pending ? end.table.seats.flatMap(({ player }) =>
    optionsFor(end, player).filter(o => o.category === "decision").map(o => ({ player, key: o.key }))) : [];
  return { frames, start, finish, verified, moves, pendingOptions, warnings, errors };
}
