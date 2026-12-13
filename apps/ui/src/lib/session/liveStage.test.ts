import { expect, test } from "bun:test";
import { createInitialWorld, viewFor, type Decision } from "@repo/game";
import type { Attendance } from "./attendance.ts";
import { LiveStageRoom, visibleStage } from "./liveStage.ts";
import { parseMsg, parseSnapshot, wireSnapshot, type LiveStage } from "./protocol.ts";

const room: Attendance = {
  host: "a", present: [{ id: "a", name: "Anna" }, { id: "b", name: "Lu" }], assignments: [], request: null,
};
const forecast: LiveStage = { kind: "forecast", seat: "seat-1", order: ["second", "first"], picked: "first" };
const forge: LiveStage = {
  kind: "forge", seat: "green", affiliation: "allied", step: "passport", name: "Anna", occupation: "clinic-planner",
};

function table(decision: Decision = { t: "forecast", seat: "seat-1", cards: [
  { kind: "city", id: "first", city: "paris" }, { kind: "city", id: "second", city: "tokyo" },
] }) {
  const world = createInitialWorld();
  world.table.seats = [{ seat: "seat-1", player: "a", name: "Anna" }, { seat: "seat-2", player: "b", name: "Lu" }];
  world.campaign.seating = [{ seat: "seat-1", passport: "green" }, { seat: "seat-2", passport: "white" }];
  world.stack.push({ t: "decide", decision });
  const stages = new LiveStageRoom();
  function send(from: string, stage: LiveStage | null, revision = "now") {
    return stages.update(world, room, "now", from, { t: "stage", revision, stage });
  }
  return { world, stages, send };
}

test("Stage messages and snapshots accept the same drafts and reject malformed selections and signatures", () => {
  const view = viewFor(createInitialWorld(), "a");
  const packet = wireSnapshot({ revision: "now", view, moment: null, narrationMaster: null, ballots: [], attendance: room, cues: [] });
  const message = (stage: unknown) => parseMsg({ t: "stage", revision: "now", stage });
  const snapshot = (liveStage: unknown) => parseSnapshot({ ...packet, snapshot: { ...packet.snapshot, liveStage } });
  for (const stage of [null, forecast, forge]) {
    expect(message(stage)).toMatchObject({ stage });
    expect(snapshot(stage).snapshot.liveStage).toEqual(stage);
  }
  for (const stage of [
    {}, { ...forecast, order: ["first", "first"] }, { ...forecast, order: ["x".repeat(65)] }, { ...forecast, picked: "absent" }, { ...forecast, seat: "green" },
    { ...forge, step: "unknown" }, { ...forge, name: "x".repeat(37) }, { ...forge, name: "Anna\nB" }, { ...forge, affiliation: "neutral" },
    { ...forge, signing: 1 }, { ...forge, step: "occupation", signing: true },
  ]) {
    expect(() => message(stage)).toThrow();
    expect(() => snapshot(stage)).toThrow();
  }
  expect(() => parseMsg({ t: "stage", stage: null })).toThrow();
  expect(() => message(undefined)).toThrow();
});

test("Only the Forecast holder can share or clear a permutation of the current cards", () => {
  const { world, send, stages } = table();
  expect(send("b", forecast)).toBe(false);
  expect(send("a", { ...forecast, order: ["first", "other"] })).toBe(false);
  expect(send("a", forecast)).toBe(true);
  expect(send("b", null)).toBe(false);
  expect(send("a", null, "old")).toBe(false);
  expect(stages.publish(world, room, false)).toEqual(forecast);
  expect(send("a", null)).toBe(true);
  expect(stages.publish(world, room, false)).toBeNull();
});

test("Forecast card identities are visible to teammates and hidden from unseated viewers", () => {
  const { world } = table();
  expect(visibleStage(forecast, viewFor(world, "b"))).toEqual(forecast);
  expect(visibleStage(forecast, viewFor(world, "spectator"))).toBeNull();
});

test("Only the next signer can share a passport and the draft expires when signing advances", () => {
  const decision: Decision = { t: "create-aliases", affiliation: "allied" };
  const { world, send, stages } = table(decision);
  expect(send("b", forge)).toBe(false);
  expect(send("b", { ...forge, seat: "white" })).toBe(false);
  expect(send("a", forge)).toBe(true);
  decision.signed = { green: { name: forge.name, occupation: forge.occupation } };
  expect(stages.publish(world, room, false)).toBeNull();
  expect(send("a", forge)).toBe(false);
  expect(send("b", { ...forge, seat: "white", occupation: "research-assistant" })).toBe(true);
});

test("Reassigning a seat or restoring the table discards its live order", () => {
  const { world, send, stages } = table();
  send("a", forecast);
  expect(stages.publish(world, { ...room, assignments: [{ player: "a", by: "b", name: "Lu" }] }, false)).toBeNull();
  send("a", forecast);
  expect(stages.publish(world, room, true)).toBeNull();
});

test("Disconnecting mid-signature clears the autograph animation while keeping the draft for recovery", () => {
  const decision: Decision = { t: "create-aliases", affiliation: "allied" };
  const { world, send, stages } = table(decision);
  expect(send("a", { ...forge, signing: true })).toBe(true);
  const dropped = { ...room, present: [{ id: "b", name: "Lu" }] };
  expect(stages.publish(world, dropped, false)).toEqual(forge);
});
