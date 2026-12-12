import { pack, type GameRecording, type World } from "@repo/game";
import { createReplayLibrary } from "@stefan.inc/boardgame-engine/browser";
import { DEBUG_ID } from "#lib/storage.ts";

export type ReplaySummary = {
  id: string;
  month: number;
  monthName: string;
  attempt: 1 | 2;
  branch: "cia" | "sabik";
  steps: number;
  turns: number;
  startedAt: number;
  endedAt: number;
  evaluation: string | null;
  players: string[];
};

const keyOf = (record: GameRecording) => record.id;

export const replayLibrary = createReplayLibrary<GameRecording, World, ReplaySummary, "id">({
  dbName: "season0-replays",
  keyPath: "id",
  debugId: DEBUG_ID || null,
  keyOf,
  stepCountOf: (record) => record.steps.length,
  summarize: describeReplay,
  summaryStepsOf: (summary) => summary.steps,
});

export function describeReplay(record: GameRecording, world: World, previous?: ReplaySummary): ReplaySummary {
    const c = world.campaign;
    const g = world.game;
    const result = !g ? c.results.at(-1) : undefined;
    const month = result?.month ?? c.month;
    const monthName = pack.monthNames[month] ?? `Month ${month}`;
    const players = [...new Set(world.table.seats.map((s) => s.name).filter(Boolean))];
    return {
      id: record.id,
      month,
      monthName,
      attempt: result?.attempt ?? c.attempt,
      branch: c.branch,
      steps: record.steps.length,
      turns: g?.turn ?? result?.turns ?? previous?.turns ?? 0,
      startedAt: record.startedAt,
      endedAt: record.steps.at(-1)?.at ?? record.startedAt,
      evaluation:
        g?.outcome?.evaluation ??
        (typeof record.meta?.evaluation === "string" ? record.meta.evaluation : null) ??
        previous?.evaluation ??
        null,
      players: players.length > 0 ? players : (previous?.players ?? []),
    };
}
