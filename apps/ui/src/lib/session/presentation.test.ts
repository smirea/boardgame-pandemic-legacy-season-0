import { expect, test } from "bun:test";
import {
  createGameSession,
  createMilestoneScenario,
  createRecording,
  endGameNow,
  openBox,
  pack,
  pushReading,
  recordGameStep,
  stackForPhase,
  toSave,
  viewFor,
} from "@repo/game";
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

test("a shared reading with a delayed reveal never sends the other side before its turn", () => {
  const before = createGameSession().state.world;
  const after = structuredClone(before);
  const card = pack.legacyArchive["legacy/sealed-12-02"]!;
  pushReading(after, "legacy", card.id, "", `[FRONT]\n${card.front}\n\n[BACK]\n${card.back}`);
  const sequence = presentTransition(before, after)!.moments.filter((item) => item.kind === "reading");
  expect(sequence[0]!.reading.text).not.toContain(card.back!);
  expect(sequence[1]!.reading.text).toContain(card.back!);
});

test("opening the compound does not disclose unopened rooms in the shared history", () => {
  const world = structuredClone(createGameSession().state.world);
  openBox(world, "0003");
  const entries = viewFor(world, "guest").campaign.readings;
  const box = entries.find((entry) => entry.ref === "box/0003")!;
  const rooms = pack.sites.pearl.rooms;
  for (const room of rooms) expect(box.text).not.toContain(room.name.toUpperCase() + "\n");
});

test("a saved Prologue keeps its recording through the last debrief even after the game closes", () => {
  const before = structuredClone(createMilestoneScenario("prologue-play", { playerCount: 2, seed: 1 }).state.world);
  endGameNow(before, "Player deck empty");
  before.stack = stackForPhase("over");
  const engine = createGameSession({ world: before });
  const command = { type: "CONTINUE", player: before.table.seats[0]!.player } as const;
  engine.dispatch(command);
  const after = engine.state.world;
  const recording = createRecording(toSave(before));
  recordGameStep(recording, before, after, command);
  const pending = presentTransition(before, after)!;
  const save = parseCampaignSave(saveCampaign(after, pending, recording));
  expect(save.record).toBeDefined();
  expect(loadReplay(save.record).frames.at(-1)!.moment).toEqual(pending.moments[0]!);
});
