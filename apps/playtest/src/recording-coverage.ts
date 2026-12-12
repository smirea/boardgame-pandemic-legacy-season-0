import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import {
  parseGameRecording, parseSave, phaseOf,
  type GameRecording, type World,
} from "@repo/game";
import type { AuditState } from "./audit.ts";
import {
  createCoverageSnapshot, summarizeCoverage,
  type CoverageSnapshot,
} from "./coverage.ts";
import { boundary, difference, inspectRecording, type Move } from "./recording-evidence.ts";

type Source = { file: string; record: GameRecording };
type Snapshot = { file: string; world: World; record?: GameRecording };
type Inspection = ReturnType<typeof inspectRecording> & Source;
type Position = { run: Inspection; index: number };
type Refusal = AuditState["rejections"][number];

function readRefusals(input: unknown): Refusal[] {
  if (!Array.isArray(input)) throw new Error("Expected an audit rejections array");
  return input.map(row => {
    if (!row || typeof row.at !== "string" || typeof row.expr !== "string" ||
        typeof row.player !== "string" || typeof row.reason !== "string" || !row.reason.trim()) {
      throw new Error("Invalid refusal. Expected at, player, expr and reason");
    }
    return { at: row.at, player: row.player, expr: row.expr, reason: row.reason };
  });
}

function count(moves: Move[]) {
  const coverage = createCoverageSnapshot();
  const accepted = new Map<string, number>();
  const offered = new Set<string>();
  const used = new Set<string>();
  for (const move of moves) {
    const { id } = move;
    accepted.set(id, (accepted.get(id) ?? 0) + 1);
    used.add(id);
    for (const effect of move.effects) used.add(effect);
    if (move.chosen) used.add(id + "/" + move.chosen);
    for (const option of move.alternatives) offered.add(option);
    if (move.undoneBy !== undefined) continue;
    for (const hit of [id, ...move.effects]) {
      if (!hit.includes("/")) continue;
      const [key, item] = hit.split("/") as [keyof CoverageSnapshot, string];
      const bucket = coverage[key];
      bucket[item] = (bucket[item] ?? 0) + 1;
    }
  }
  return {
    accepted: Object.fromEntries(accepted),
    undone: moves.filter(m => m.undoneBy !== undefined).length,
    offeredUnused: [...offered].filter(id => !used.has(id)).sort(),
    coverage, registry: summarizeCoverage(coverage),
  };
}

function compareSave(save: Snapshot, runs: Inspection[], positions: Map<GameRecording, Position>, errors: string[]) {
  const { world, file, record } = save;
  const point = boundary(world);
  const history = world.campaign.results.map((result, index) => {
    const candidates = runs.filter(run => run.start.results <= index && run.finish.results > index);
    const exact = candidates.find(run =>
      !difference(result, run.frames[run.verified]!.campaign.results[index]));
    const base = { index, month: result.month, attempt: result.attempt, evaluation: result.evaluation };
    if (exact) return { ...base, status: "matched", recording: exact.file };
    if (!candidates.length) return { ...base, status: "unavailable" };
    const path = difference(result, candidates[0]!.frames[candidates[0]!.verified]!.campaign.results[index], "result");
    errors.push(`${file}: result ${index} differs at ${path} from ${candidates.map(c => c.file).join(", ")}`);
    return { ...base, status: "mismatch" };
  });
  const summary = { file, ...point, history, snapshotOnly: !record };
  const candidates: Position[] = [];
  if (record) {
    const position = positions.get(record);
    if (position && position.index <= position.run.verified) candidates.push(position);
  } else {
    for (const run of runs) {
      for (let index = run.verified; index >= 0; index--) {
        const frame = run.frames[index]!;
        if (frame.campaign.results.length !== point.results || frame.campaign.month !== point.month ||
            frame.campaign.attempt !== point.attempt || phaseOf(frame) !== point.phase ||
            (frame.game?.turn ?? null) !== point.turn) continue;
        if (!difference(world, frame)) return { ...summary, status: "matched", recording: run.file, frame: index };
        if (index > 0 && (point.phase === "lobby" || point.phase === "finished") &&
            (index === run.verified || phaseOf(run.frames[index - 1]!) !== point.phase)) {
          candidates.push({ run, index });
        }
      }
    }
  }
  if (candidates.length !== 1) {
    return { ...summary, status: "unavailable", reason: candidates.length ? "Ambiguous checkpoints" : "No matching replay boundary" };
  }
  const { run, index } = candidates[0]!;
  const mismatch = difference(world, run.frames[index]);
  if (mismatch) errors.push(`${file}: save differs from ${run.file} frame ${index} at ${mismatch}`);
  return { ...summary, status: mismatch ? "mismatch" : "matched", recording: run.file, frame: index };
}

function findCopy(record: GameRecording, frames: World[], runs: Inspection[]): Position | undefined {
  const initial = frames[0]!;
  const length = record.steps.length;
  for (const run of runs) {
    for (let offset = 0; offset + length <= run.verified; offset++) {
      const start = run.frames[offset]!;
      if (start.campaign.results.length !== initial.campaign.results.length ||
          start.game?.turn !== initial.game?.turn || difference(start, initial)) continue;
      const same = record.steps.every((step, index) => {
        const other = run.record.steps[offset + index]!;
        return step.index === index && !difference(step.command, other.command) &&
          !difference(frames[index + 1], run.frames[offset + index + 1]);
      });
      if (same) return { run, index: offset + length };
    }
  }
}

function historySlots(run: Inspection) {
  const slots = new Set<string>();
  for (const move of run.moves) {
    const before = run.frames[move.index]!;
    const { results, month, attempt } = before.campaign;
    if (!before.game) {
      const starts = move.command.type === "START_GAME";
      if (!starts || run.start.results < results.length) slots.add("lobby/" + results.length);
      if (!starts) continue;
    }
    const last = results.at(-1);
    const recorded = before.game?.outcome && last?.month === month && last.attempt === attempt &&
      move.phase !== "over";
    slots.add("attempt/" + (results.length - (recorded ? 1 : 0)));
  }
  return slots;
}

function conflicts(a: Inspection, b: Inspection) {
  const left = a.frames[a.verified]!.campaign.results;
  const right = b.frames[b.verified]!.campaign.results;
  const common = Math.min(left.length, right.length);
  if (!isDeepStrictEqual(left.slice(0, common), right.slice(0, common))) return true;
  if (!a.moves.length || !b.moves.length) return false;
  if (!difference(a.frames[0], b.frames[0])) return true;
  if (a.start.phase === "lobby" && b.moves.some(m => m.phase === "lobby" && !difference(a.frames[0], b.frames[m.index]))) return true;
  if (b.start.phase === "lobby" && a.moves.some(m => m.phase === "lobby" && !difference(b.frames[0], a.frames[m.index]))) return true;
  const slots = historySlots(a);
  return [...historySlots(b)].some(slot => slots.has(slot));
}

function follows(a: Inspection, b: Inspection) {
  return a.verified > 0 && a.verified === a.record.steps.length && b.verified > 0 && a.finish.results === b.start.results &&
    a.finish.phase === b.start.phase && !difference(a.frames[a.verified], b.frames[0]);
}

function reconcile(candidates: Inspection[], errors: string[]) {
  const runs: Inspection[] = [];
  const remaining = new Set(candidates);
  for (const seed of candidates) {
    if (!remaining.delete(seed)) continue;
    // Join in both directions before comparing slots. The shortest file may bridge two longer ones.
    const chain = [seed];
    while (remaining.size) {
      const first = chain[0]!;
      const last = chain.at(-1)!;
      const next = candidates.find(other => remaining.has(other) && (follows(last, other) || follows(other, first)));
      if (!next) break;
      remaining.delete(next);
      if (follows(last, next)) chain.push(next);
      else chain.unshift(next);
    }
    const conflict = runs.find(other => chain.some(run => conflicts(run, other)));
    if (conflict) {
      const files = chain.map(run => run.file).join(", ");
      errors.push(`${files}: conflicting or overlapping history with ${conflict.file}. Excluded. Run forks separately.`);
    } else {
      runs.push(...chain);
    }
  }
  return runs;
}

export function recordingCoverage(files: string[]) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const records: Source[] = [];
  const saves: Snapshot[] = [];
  const refusals = new Map<string, Refusal>();
  const audits: string[] = [];
  for (const file of files) {
    try {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      if (raw?.initial !== undefined || raw?.steps !== undefined) {
        records.push({ file, record: parseGameRecording(raw) });
      } else if (raw?.rejections !== undefined && !raw.world) {
        for (const row of readRefusals(raw.rejections)) refusals.set(JSON.stringify(row), row);
        audits.push(file);
      } else {
        const { world } = parseSave(raw);
        boundary(world);
        const record = raw.record === undefined ? undefined : parseGameRecording(raw.record);
        if (record) records.push({ file, record });
        saves.push({ file, world, record });
      }
    } catch (error) {
      errors.push(`${file}: ${error instanceof Error ? error.message : error}`);
    }
  }

  const inspected: Inspection[] = [];
  for (const source of records) {
    const { record, file } = source;
    try {
      inspected.push({ ...source, ...inspectRecording(record) });
    } catch (error) {
      errors.push(`${file}: ${error instanceof Error ? error.message : error}`);
    }
  }
  inspected.sort((a, b) => b.verified - a.verified || a.errors.length - b.errors.length ||
    a.record.steps.length - b.record.steps.length ||
    Number(!!a.record.meta.reading) - Number(!!b.record.meta.reading) || a.file.localeCompare(b.file));
  const candidates: Inspection[] = [];
  for (const run of inspected) {
    if (!findCopy(run.record, run.frames, candidates)) candidates.push(run);
  }
  const runs = reconcile(candidates, errors);
  // A conflicting export can share a valid prefix with the retained history.
  // Bind checkpoints only after deciding which recordings contribute evidence.
  const positions = new Map<GameRecording, Position>();
  const duplicates: { file: string; countedIn: string; steps: number }[] = [];
  for (const run of inspected) {
    const { record, file } = run;
    if (runs.includes(run)) {
      positions.set(record, { run, index: record.steps.length });
    } else {
      const match = findCopy(record, run.frames, runs);
      if (match) {
        positions.set(record, match);
        duplicates.push({ file, countedIn: match.run.file, steps: record.steps.length });
        continue;
      }
    }
    errors.push(...run.errors.map(e => file + ": " + e));
    warnings.push(...run.warnings.map(w => file + ": " + w));
  }
  const checkpoints = saves.map(save => compareSave(save, runs, positions, errors));
  const recordings = runs.map(({ file, record, start, finish, moves, verified, frames, pendingOptions }) => ({
    file, id: record.id, startedAt: record.startedAt, start, finish,
    steps: record.steps.length, verified,
    comparedSaves: checkpoints.filter(s => "recording" in s && s.recording === file && s.frame === verified)
      .map(s => s.file),
    results: frames[verified]!.campaign.results.slice(start.results),
    moves, pendingOptions,
  }));
  const totals = count(runs.flatMap(run => run.moves));
  for (const { key, unregistered } of totals.registry.categories) {
    if (unregistered.length) errors.push(`Unregistered ${key}: ${unregistered.join(", ")}`);
  }
  if (!recordings.some(r => r.moves.length)) warnings.push("Command and effect evidence unavailable.");
  return {
    errors, warnings, duplicates, recordings, checkpoints,
    audits, refusals: audits.length ? [...refusals.values()] : null,
    ...totals,
  };
}
