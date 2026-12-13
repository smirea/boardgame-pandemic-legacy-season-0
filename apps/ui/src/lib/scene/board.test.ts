import { createMilestoneScenario, pack, toSave, viewFor, type CityId, type ObjectiveView } from "@repo/game";
import { expect, test } from "bun:test";
import { CITY_RIM, labelOffset, type MapStickerState } from "#lib/board/mapData.ts";
import { boardOf, samePieces } from "./board.ts";
import { tokenLayout } from "./tokenLayout.ts";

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

test("Non-layout sticker changes do not trigger piece transfers while objective marks do", () => {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 2 })).world;
  const game = viewFor(world, "p1").game!;
  const base = boardOf(game);
  const visualOnly = {
    ...base,
    stickers: { ...base.stickers, paris: { ...base.stickers.paris, eliminated: true, contaminated: true, bugged: true, counterSurveillance: true } },
  };
  expect(samePieces(base, visualOnly)).toBe(true);
  const marked = { ...base, stickers: { ...base.stickers, paris: { ...base.stickers.paris, target: true } } };
  expect(samePieces(base, marked)).toBe(false);
});

test("Crowded European quarantine and control-center objectives keep space for vans and tokens without throwing", () => {
  const europe = pack.cities.filter(c => c.region === "europe").map(c => c.id);
  for (const state of [
    { exposedIntensity: 2, quarantine: true },
    { controlCenter: true, bugCenter: true },
    { exposedIntensity: 2, quarantine: true, controlCenter: true, bugCenter: true },
  ]) {
    const stickers: MapStickerState = Object.fromEntries(europe.map(id => [id, state]));
    for (const target of europe) {
      const pieces = europe.map(city => ({
        city,
        vans: city === target ? (["allied", "neutral"] as const) : ([] as const),
        agents: 3, cubes: 3, surveillance: 3,
        pawns: city === target ? 2 : 0,
        safehouse: city === target ? ("temporary" as const) : null,
      }));
      const layout = tokenLayout(pieces, stickers);
      expect(layout.parkVans(target, 2)).toHaveLength(2);
      expect(layout.safehouse(target)).toBeDefined();
      expect(layout.placeEyes(target, 3, -Math.sign(labelOffset(target)) * (CITY_RIM + 10))).toHaveLength(3);
      expect(layout.placeAgents(target, 3)).toHaveLength(3);
    }
  }
});
