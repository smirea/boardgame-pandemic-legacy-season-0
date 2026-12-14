import { expect, test } from "bun:test";
import { createMilestoneScenario, viewFor } from "@repo/game";
import { fieldLine } from "./fieldLines.ts";

test("A handoff uses the recipient’s operative and active cover even in another region", () => {
  const view = structuredClone(viewFor(createMilestoneScenario("january-play").state.world, "p1"));
  const recipient = view.game!.players["seat-2"];
  const operative = view.campaign.wardrobe.operatives[recipient.passport!];
  operative.person = "otto";
  recipient.location = "washington";
  for (const affiliation of ["allied", "neutral", "soviet"] as const) {
    recipient.activeAlias = affiliation;
    expect(fieldLine(view, view, [], recipient.seat)).toEqual({ person: "otto", affiliation, reaction: "thanks" });
  }
});

test("A burned identity signs off in its own accent before the temporary cover returns to American", () => {
  const view = viewFor(createMilestoneScenario("prologue-play").state.world, "p1");
  const seat = "seat-1";
  const passport = view.campaign.seating.find(s => s.seat === seat)!.passport!;
  const person = view.campaign.wardrobe.operatives[passport].person;
  const burn = fieldLine(view, view, [
    { cue: "alias-changed", seat, from: "soviet", to: null },
    { cue: "alias-burned", seat, passport, alias: "soviet" },
  ]);
  expect(burn).toEqual({ person, affiliation: "soviet", reaction: "burned" });
  expect(fieldLine(view, view, [{ cue: "turn-changed", seat, turn: 1 }])).toEqual({ person, affiliation: "allied", reaction: "turn" });
});
