import { expect, test } from "bun:test";
import {
  createGameSession, createMilestoneScenario, createRecording, pushDecision, recordGameStep, toSave,
  type Command,
} from "@repo/game";
import { inspectRecording } from "./recording-evidence";

test("verification recovers missing Intensify data in older recordings but rejects contradictory evidence", () => {
  const save = toSave(createMilestoneScenario("prologue-play", { playerCount: 2 }));
  const { world } = save;
  pushDecision(world, { t: "escalation", step: "intensify", escalationsLeft: 1 });
  const player = world.table.seats.find(s => s.seat === world.game!.active)!.player;
  const command: Command = { type: "DECIDE", player, answer: { t: "escalation" } };
  const game = createGameSession({ save });
  expect(game.dispatch(command).ok).toBe(true);
  const after = toSave(game).world;
  const summary = after.game!.log.find(e => e.t === "escalation" && e.step === "intensify");
  if (summary?.t !== "escalation") throw new Error("Missing Intensify step");
  const verify = () => {
    const record = createRecording(save, { startedAt: 0 });
    recordGameStep(record, world, after, command, { at: 1 });
    return inspectRecording(record).verified;
  };
  delete summary.intensified;
  expect(verify()).toBe(1);
  summary.intensified = [];
  expect(verify()).toBe(0);
});
