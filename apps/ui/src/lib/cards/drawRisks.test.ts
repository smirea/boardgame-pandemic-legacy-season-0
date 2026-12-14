import { expect, test } from "bun:test";
import { drawRisks } from "./tally.ts";

test("Only drawable cities light up, with tiers at 20% and 50% and both flashpoints taking priority", () => {
  const primed = { city: "paris", agents: 3, cubes: 3 } as const;
  const risks = drawRisks({
    count: 10, level: 1, nextLevel: 2, drawsRemaining: 1, strata: [],
    cityOdds: { paris: 0.5, london: 0.5, madrid: 0.19, rome: 0 },
    infectionOdds: { paris: 0.1, cairo: 0.2 },
    atRisk: [
      { ...primed, kind: "outbreak", odds: 0.1, chainCities: [] },
      { ...primed, kind: "incident", odds: 0.5, chainCities: [] },
    ],
  });
  expect(new Set(risks)).toEqual(new Set([
    { city: "paris", kind: "outbreak", pct: 10 },
    { city: "paris", kind: "incident", pct: 50 },
    { city: "london", kind: "chance-high", pct: 50 },
    { city: "cairo", kind: "chance-mid", pct: 20 },
    { city: "madrid", kind: "chance-low", pct: 19 },
  ]));
});

test("A city with both cards uses the chance of either draw without counting the overlap twice", () => {
  const spots = drawRisks({
    count: 4, level: 2, nextLevel: 2, drawsRemaining: 2,
    cityOdds: { paris: 0.5 }, infectionOdds: { paris: 0.5 }, atRisk: [],
    strata: [{ size: 4, cards: [
      { id: "a", kind: "city", city: "paris" },
      { id: "b", kind: "infection", infectionId: "i", city: "paris", startingIntensity: 1 },
      { id: "c", kind: "city", city: "rome" },
      { id: "d", kind: "city", city: "london" },
    ] }],
  });
  expect(spots[0]?.pct).toBeCloseTo(100 * 5 / 6);
});
