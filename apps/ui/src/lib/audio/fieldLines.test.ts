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

test("A contact recognizes their own operative in disguise and treats another operative as a visitor", () => {
  const view = structuredClone(viewFor(createMilestoneScenario("january-play").state.world, "p1"));
  const holder = view.game!.players["seat-1"];
  const other = view.game!.players["seat-2"];
  view.campaign.passports[holder.passport!].aliases.allied.assets.push({
    id: "shop-owner", city: "atlanta", boxesChecked: 0, dead: false,
  });
  const arrive = (seat: typeof holder.seat) => {
    view.game!.players[seat].location = "atlanta";
    return fieldLine(view, view, [{ cue: "pawn-move", seat, from: "washington", to: "atlanta", by: "drive" }]);
  };
  expect(arrive(holder.seat)).toEqual({ contact: "shop-owner", reaction: "greet" });
  holder.activeAlias = "neutral";
  expect(arrive(holder.seat)).toEqual({ contact: "shop-owner", reaction: "disguise" });
  expect(arrive(other.seat)).toEqual({ contact: "shop-owner", reaction: "visitor" });
});

test("A familiar contact speaks before a stranger in the same city and lost contacts stay silent", () => {
  const view = structuredClone(viewFor(createMilestoneScenario("january-play").state.world, "p1"));
  const visitor = view.game!.players["seat-2"];
  visitor.location = "atlanta";
  const local = view.campaign.passports[visitor.passport!].aliases.allied;
  const stranger = view.campaign.passports.black.aliases.allied;
  stranger.assets.push({ id: "crime-boss", city: "atlanta", boxesChecked: 0, dead: false });
  local.assets.push({ id: "politician", city: "atlanta", boxesChecked: 0, dead: false });
  const arrive = () => fieldLine(view, view, [{ cue: "pawn-move", seat: visitor.seat, from: "washington", to: "atlanta", by: "drive" }]);
  expect(arrive()).toEqual({ contact: "politician", reaction: "greet" });
  local.assets[0]!.dead = true;
  expect(arrive()).toEqual({ contact: "crime-boss", reaction: "visitor" });
  stranger.burned = true;
  expect(arrive()).not.toHaveProperty("contact");
});

test("Each side of a rendezvous speaks in its own current cover", () => {
  const view = structuredClone(viewFor(createMilestoneScenario("january-play").state.world, "p1"));
  const visitor = view.game!.players["seat-1"];
  const host = view.game!.players["seat-2"];
  visitor.activeAlias = "neutral";
  host.activeAlias = "soviet";
  visitor.location = host.location = "atlanta";
  const line = fieldLine(view, view, [{ cue: "pawn-move", seat: visitor.seat, from: "washington", to: "atlanta", by: "drive" }]);
  expect(line).toEqual({
    person: view.campaign.wardrobe.operatives[visitor.passport!].person, affiliation: "neutral", reaction: "greet",
    reply: { person: view.campaign.wardrobe.operatives[host.passport!].person, affiliation: "soviet", reaction: "reply" },
  });
});

test("Only the teammate who benefits from an Event thanks the player who played it", () => {
  const view = structuredClone(viewFor(createMilestoneScenario("january-play").state.world, "p1"));
  const recipient = view.game!.players["seat-2"];
  recipient.activeAlias = "neutral";
  const event = { cue: "event-played", seat: "seat-1", event: "extended-time", detail: "" } as const;
  const tokens = { cue: "action-tokens-changed", seat: recipient.seat, from: 0, to: 2 } as const;
  expect(fieldLine(view, view, [event, tokens])).toEqual({
    person: view.campaign.wardrobe.operatives[recipient.passport!].person, affiliation: "neutral", reaction: "favor",
  });
  expect(fieldLine(view, view, [event, { ...tokens, seat: event.seat }])).toBeUndefined();
  expect(fieldLine(view, view, [event])).toBeUndefined();
});

test("A team reports a sweep only when it cleared the city during Mop Up", () => {
  const view = structuredClone(viewFor(createMilestoneScenario("january-play").state.world, "p1"));
  const van = view.game!.teams.find(t => t.affiliation === "allied")!;
  van.city = "washington";
  const cleared = { cue: "agents-changed", city: van.city, from: 2, to: 0 } as const;
  const draw = { ...view, phase: "playing.draw" } as const;
  expect(fieldLine(view, draw, [cleared])).toEqual({ team: "allied", reaction: "clear" });
  expect(fieldLine(view, view, [cleared])).not.toHaveProperty("team");
  expect(fieldLine(view, draw, [])).toBeUndefined();
});
