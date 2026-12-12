import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createGameSession, createMilestoneScenario, createRecording, recordGameStep, toSave,
} from "@repo/game";
import { recordingCoverage } from "./recording-coverage";

test("A fork repeating a move after an undo cannot establish a second execution", () => {
  const save = toSave(createMilestoneScenario("prologue-play", { playerCount: 2 }));
  const player = save.world.table.seats.find(s => s.seat === save.world.game!.active)!.player;
  const dir = mkdtempSync(join(tmpdir(), "recording-coverage-"));
  try {
    const files = (["UNDO", "END_ACTIONS"] as const).map(type => {
      const game = createGameSession({ save });
      const record = createRecording(save, { startedAt: 0 });
      game.subscribe(({ before, after, command }) =>
        recordGameStep(record, before.world, after.world, command, { at: 1 }));
      expect(game.dispatch({ type: "ACTION", player, action: { a: "drive", to: "atlanta" } }).ok).toBe(true);
      expect(game.dispatch({ type, player }).ok).toBe(true);
      const file = join(dir, type + ".json");
      writeFileSync(file, JSON.stringify(record));
      return file;
    });
    const report = recordingCoverage(files);
    expect(report.transitions.commands.counts.ACTION).toBe(1);
    expect(report.transitions.cues.counts["pawn-move"]).toBe(1);
    expect(report.errors).toHaveLength(1);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
