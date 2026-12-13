import { createMilestoneScenario, toSave, viewFor, type CityId, type ObjectiveView } from "@repo/game";
import { expect, test } from "bun:test";
import { boardOf } from "./board.ts";

test("Only active, disclosed objectives mark their cities, and pursuit follows its current positions", () => {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 2 })).world;
  const game = viewFor(world, "p1").game!;
  const objective = (kind: ObjectiveView["kind"], city: CityId): ObjectiveView => ({
    ...game.objectives[0]!, kind, status: "active", targetCities: undefined,
    positions: [{ city, active: 0, required: null }],
  });
  const missions: ObjectiveView[] = [
    { ...objective("known-cities", "rome"), targetCities: ["rome"] },
    { ...objective("unknown-city", "paris"), targetRevealed: true, revealedTargetCity: "paris" },
    { ...objective("unknown-city", "lima"), targetRevealed: false, remainingCandidates: ["lima"], eliminatedCities: ["bogota"] },
    { ...objective("disrupt-trial", "cairo"), trialCities: ["cairo"] },
    objective("infiltration", "washington"),
    objective("quarantine-exposed", "tokyo"),
    objective("bug-existing-control-center", "osaka"),
    { ...objective("pursuit", "delhi"), pursuitStartCity: "hanoi" },
  ];
  const marks = boardOf({ ...game, objectives: missions }).stickers;
  expect(marks.rome?.target).toBe(true);
  expect(marks.paris?.target).toBe(true);
  expect(marks.lima?.target).toBeFalsy();
  expect(marks.bogota?.eliminated).toBe(true);
  expect(marks.cairo?.trial).toBe(true);
  expect(marks.washington?.infiltration).toBe(true);
  expect(marks.tokyo?.quarantine).toBe(true);
  expect(marks.osaka?.bugCenter).toBe(true);
  expect(marks.delhi?.pursuit).toBe(true);
  expect(marks.hanoi?.pursuit).toBeFalsy();
  const start = { ...objective("pursuit", "hanoi"), positions: [], pursuitStartCity: "hanoi" } satisfies ObjectiveView;
  expect(boardOf({ ...game, objectives: [start] }).stickers.hanoi?.pursuit).toBe(true);
  for (const status of ["completed", "failed"] as const) {
    const objectives = missions.map(o => ({ ...o, status }));
    expect(boardOf({ ...game, objectives }).stickers).toEqual(boardOf({ ...game, objectives: [] }).stickers);
  }
});
