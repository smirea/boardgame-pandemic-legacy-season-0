import { expect, test } from "bun:test";
import { createGameSession, createRecording, recordGameStep, toSave } from "@repo/game";
import { parseCampaignSave, presentTransition, resumePresentation, saveCampaign } from "./presentation";
import { loadReplay } from "./replay";

test("an interrupted recording ends at the shared reading and hides later cards and consequences", () => {
  const engine = createGameSession({ seed: 8 });
  for (const name of ["Alice", "Ben"]) engine.dispatch({ type: "JOIN", name, player: name });
  const before = engine.state.world;
  const record = createRecording(toSave(before), { startedAt: 10 });
  const start = { type: "START_GAME", player: "Alice" } as const;
  engine.dispatch(start);
  const after = engine.state.world;
  recordGameStep(record, before, after, start, { at: 12 });
  const pending = presentTransition(before, after)!;
  pending.index = pending.moments.findIndex((m) => m.kind === "reading");
  const saved = parseCampaignSave(JSON.parse(JSON.stringify(saveCampaign(after, pending, record))));
  const resumed = resumePresentation(saved)!;
  const replay = loadReplay(saved.record);
  expect(replay.frames.at(-1)?.moment).toEqual(resumed.moments[resumed.index]);
  expect(replay.frames.every((frame) => frame.world.game === null)).toBe(true);
  const complete = loadReplay(saveCampaign(after, null, record).record);
  expect(complete.frames.at(-1)?.world.game?.openingThreatsLeft).toBe(9);
});
