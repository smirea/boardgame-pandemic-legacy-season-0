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

function compareSave(save: Snapshot, runs: Inspection[], errors: string[]) {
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
  const candidates: { run: Inspection; index: number }[] = [];
  for (const run of runs) {
    if (record) {
      if (!samePrefix(record, run.record) || record.steps.length > run.verified) continue;
      candidates.push({ run, index: record.steps.length });
    } else {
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

function samePrefix(short: GameRecording, long: GameRecording) {
  return short.startedAt === long.startedAt && short.steps.length <= long.steps.length &&
    isDeepStrictEqual(short.initial, long.initial) &&
    short.steps.every((step, index) => isDeepStrictEqual(step, long.steps[index]));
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

  const runs: Inspection[] = [];
  const duplicates: { file: string; countedIn: string; steps: number }[] = [];
  for (const source of records.sort((a, b) => b.record.steps.length - a.record.steps.length)) {
    const { record, file } = source;
    try {
      const match = runs.find(run => samePrefix(record, run.record));
      if (match) {
        duplicates.push({ file, countedIn: match.file, steps: record.steps.length });
        continue;
      }
      const conflict = runs.find(run => record.startedAt === run.record.startedAt &&
        (record.id === run.record.id || isDeepStrictEqual(record.initial, run.record.initial)));
      if (conflict) {
        errors.push(`${file}: conflicting history with ${conflict.file}. Excluded. Run forks separately.`);
        continue;
      }
      const run = { ...source, ...inspectRecording(record) };
      runs.push(run);
      errors.push(...run.errors.map(e => file + ": " + e));
      warnings.push(...run.warnings.map(w => file + ": " + w));
    } catch (error) {
      errors.push(`${file}: ${error instanceof Error ? error.message : error}`);
    }
  }
  runs.sort((a, b) => a.record.startedAt - b.record.startedAt);
  const checkpoints = saves.map(save => compareSave(save, runs, errors));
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
