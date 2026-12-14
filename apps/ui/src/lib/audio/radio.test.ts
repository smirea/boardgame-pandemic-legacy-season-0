import { expect, test } from "bun:test";
import type { ReadingEntry } from "@repo/game";
import { liveHandler } from "./radio.ts";

function readings(...refs: string[]): ReadingEntry[] {
  return refs.map((ref, id) => ({
    id,
    ref,
    kind: ref.startsWith("legacy/") ? "legacy" : ref.startsWith("debrief/") ? "debrief" : "operations",
    month: 0,
    gameIndex: 0,
    title: "",
    text: "",
  }));
}

test("Coop leaves the live channel in May and Morris needs her disclosed handover", () => {
  const campaign = { branch: "cia" as const, readings: readings("legacy/01-01") };
  expect(liveHandler({ ...campaign, month: 4 })).toBe("coop");
  expect(liveHandler({ ...campaign, month: 5 })).toBeNull();
  expect(liveHandler({ ...campaign, month: 5, readings: readings("legacy/05-01") })).toBe("morris");
});

test("Sabik can call only after his encounter and sealed briefing on the accepted branch, and falls silent after debrief 158", () => {
  const campaign = { month: 11, branch: "sabik" as const };
  expect(liveHandler({ ...campaign, readings: readings("operations/76") })).toBeNull();
  expect(liveHandler({ ...campaign, readings: readings("legacy/sealed-11-03") })).toBeNull();
  const disclosed = readings("legacy/05-01", "operations/76", "legacy/sealed-11-03");
  expect(liveHandler({ ...campaign, readings: disclosed })).toBe("sabik");
  expect(liveHandler({ ...campaign, branch: "cia", readings: disclosed })).toBe("morris");
  expect(liveHandler({ month: 12, branch: "sabik", readings: [...disclosed, ...readings("debrief/158")] })).toBeNull();
});
