import { expect, test } from "bun:test";
import { createMilestoneScenario, viewFor, type Action, type Answer, type OptionItem } from "@repo/game";
import { orderFor } from "./orderPlan.ts";
import { actionRows, immediate } from "./orders.ts";

const { world } = createMilestoneScenario("prologue-play").state;
const view = viewFor(world, "p1");

function action(action: Action, preview: Partial<OptionItem> = {}): OptionItem {
  return { key: action.a, label: action.a, category: "action", command: { type: "ACTION", player: "p1", action }, ...preview };
}

function decision(answer: Answer): OptionItem {
  return { key: JSON.stringify(answer), label: answer.t, category: "decision", command: { type: "DECIDE", player: "p1", answer } };
}

test("Only a single routine order can bypass review, and aiming never authorizes a reveal or a permanent choice", () => {
  const token = action({ a: "spend-action-token" });
  expect(immediate(view, [token])).toBe(true);
  expect(immediate(view, [token, action({ a: "treat" })])).toBe(false);
  expect(immediate(view, [action({ a: "build-safehouse" })])).toBe(true);
  for (const item of [
    action({ a: "identify-target-city", objective: "pro-1", cards: [] }),
    action({ a: "acquire-targets", objective: "pro-1" }),
    action({ a: "tracking-device-peek" }),
    action({ a: "use-help-from-sabik", restriction: "oversight-required" }),
    action({ a: "change-alias", affiliation: "neutral" }),
    action({ a: "build-safehouse", relocateFrom: "washington" }),
    action({ a: "assemble-team", cards: [], relocateTeam: "allied-1" }),
    decision({ t: "remove-agents-board", city: "london" }),
  ]) expect(immediate(view, [item], true)).toBe(false);
});

test("A flight requires a chosen destination and every move with an arrival cost or passenger requires review", () => {
  const flight = action({ a: "commercial-flight", card: "city:saigon" }, { symptomsOnArrival: 0 });
  expect(immediate(view, [flight])).toBe(false);
  expect(immediate(view, [flight], true)).toBe(true);
  const drive = action({ a: "drive", to: "atlanta" }, { symptomsOnArrival: 0 });
  expect(immediate(view, [drive])).toBe(true);
  for (const risk of [
    { payment: { pool: ["city:sydney"], count: 1 } },
    { passengers: ["allied-1"] },
    { blockedOnArrival: { seat: "seat-1", reason: "blocked" } },
    { removesPursuit: true },
    { moveCheckpoint: true },
  ] satisfies Partial<OptionItem>[]) expect(immediate(view, [{ ...drive, ...risk }], true)).toBe(false);
  const exposed = structuredClone(view);
  exposed.campaign.rules.push("H");
  exposed.game!.cities.atlanta.diseaseCubes = 1;
  expect(immediate(exposed, [drive], true)).toBe(false);
  const team = action({ a: "drive-team", team: "allied-1", to: "atlanta" });
  expect(immediate(view, [team], true)).toBe(false);
  expect(immediate(view, [{ ...team, removesPursuit: false }])).toBe(false);
  expect(immediate(view, [{ ...team, removesPursuit: false }], true)).toBe(true);
});

test("Transfers and discard recovery require review when the receiving hand would overflow", () => {
  const table = structuredClone(view);
  const players = table.game!.players;
  const give = { a: "share-intel", direction: "give", target: "seat-2", card: "city:saigon" } as const;
  expect(immediate(table, [action({ ...give, extraDiscard: "city:sydney" })], true)).toBe(false);
  const draw = action({ a: "first-assistant-draw", card: "city:sydney" });
  expect(immediate(table, [draw])).toBe(false);
  for (const [item, seat] of [
    [action(give), "seat-2"],
    [action({ ...give, direction: "take" }), "seat-1"],
    [action({ a: "politician-give", to: "seat-2", card: give.card }), "seat-2"],
    [action({ a: "aluminum-take", from: "seat-2", card: give.card }), "seat-1"],
    [action({ a: "spy-camera-draw" }), "seat-1"],
    [draw, "seat-1"],
  ] as const) {
    const recipient = players[seat];
    recipient.handLimit = recipient.hand.length + 1;
    expect(immediate(table, [item], true)).toBe(true);
    recipient.handLimit--;
    expect(immediate(table, [item], true)).toBe(false);
  }
});

test("Board decisions target legal cities on the map even when the player can decline", () => {
  for (const t of ["remove-agents-board", "remove-safehouse", "place-counter-surveillance", "border-security"] as const) {
    const choices = (["london", "moscow"] as const).map(city =>
      decision(t === "border-security" ? { t, neighbor: city } : { t, city }));
    const decline = t === "remove-agents-board" ? decision({ t, skip: true })
      : t === "border-security" ? decision({ t, done: true }) : undefined;
    if (decline) choices.push(decline);
    const order = orderFor(view, t, choices);
    expect(order.decline).toBe(decline);
    expect(order.plan.kind === "cities" && order.plan.map && new Set(order.plan.cities.keys())).toEqual(new Set(["london", "moscow"]));
  }
});

test("Every action row carries a plain description and surfaces status only when disabled or non-obvious", () => {
  const rows = actionRows(view);
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.description.length).toBeGreaterThan(0);
    expect(row.description).not.toMatch(/^(?:Example|As an action|One action|Free action)\b/i);
    expect(row.description).not.toMatch(/\bhere\b/i);
    if (row.reason) expect(row.status).toBe(row.reason);
  }
  const drive = rows.find(r => r.kind === "drive")!;
  expect(drive.reason).toBeUndefined();
  expect(drive.status).toBeUndefined();
  const unrecorded = rows.find(r => r.kind === "unrecorded-flight")!;
  expect(unrecorded.reason).toBeTruthy();
  expect(unrecorded.description).toContain("fly to any city");
  expect(unrecorded.status).toBe(unrecorded.reason);

  const spent = viewFor({ ...world, game: { ...world.game!, actionsLeft: 0 } }, "p1");
  const spentRows = actionRows(spent);
  const spentDrive = spentRows.find(r => r.kind === "drive")!;
  expect(spentDrive.reason).toBe("No actions left.");
  expect(spentDrive.status).toBeUndefined();
  const spentNeutralize = spentRows.find(r => r.kind === "neutralize-agent")!;
  expect(spentNeutralize.status).toBe("No agents in Washington.");
});
