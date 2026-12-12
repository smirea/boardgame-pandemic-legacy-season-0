import { expect, test } from "bun:test";
import type { Command, TableSeat } from "@repo/game";
import { vote } from "./agreement";
import { heldSeats, permission, requestSeatChange, voterSeats, type Attendance } from "./attendance";

const seats: TableSeat[] = [
  { player: "a", seat: "seat-1", name: "Anna" },
  { player: "b", seat: "seat-2", name: "Bruno" },
  { player: "c", seat: "seat-3", name: "Claire" },
];
const room: Attendance = {
  host: "a",
  present: [{ id: "a", name: "Anna" }, { id: "b", name: "Bruno" }, { id: "d", name: "Dara" }],
  assignments: [],
  request: null,
};
const action: Command = { type: "DRAW_THREAT", player: "c" };

test("A spectator cannot take an absent player's turn until every connected player agrees", () => {
  expect(permission(seats, room, "d", { type: "TAKE_SEAT", player: "d", name: "Dara", seat: "seat-3" })).toBeTruthy();
  const open = requestSeatChange(seats, room, "d", { kind: "request", seat: "seat-3" }, () => "cover");
  if (typeof open === "string") throw new Error(open);
  const approve = { kind: "approve", id: "cover" } as const;
  const first = requestSeatChange(seats, open, "a", approve, () => "unused");
  if (typeof first === "string") throw new Error(first);
  expect(permission(seats, first, "d", action)).toBeTruthy();
  const covered = requestSeatChange(seats, first, "b", approve, () => "unused");
  if (typeof covered === "string") throw new Error(covered);
  expect(permission(seats, covered, "d", action)).toBeNull();
  expect(permission(seats, covered, "d", { ...action, player: "b" })).toBeTruthy();
  const returned = { ...covered, present: [...covered.present, { id: "c", name: "Claire" }] };
  expect(heldSeats(seats, returned, "c")).toEqual([]);
  expect(permission(seats, returned, "c", action)).toBeTruthy();
});

test("Returning before a handover preserves the seat even if the last approval arrives late", () => {
  const open = requestSeatChange(seats, room, "a", { kind: "request", seat: "seat-3" }, () => "cover");
  if (typeof open === "string") throw new Error(open);
  const returned = { ...open, present: [...room.present, { id: "c", name: "Claire" }] };
  expect(typeof requestSeatChange(seats, returned, "b", { kind: "approve", id: "cover" }, () => "unused")).toBe("string");
  expect(permission(seats, returned, "c", action)).toBeNull();
  expect(permission(seats, returned, "a", action)).toBeTruthy();
});

test("A person covering a second operative gets one vote and cannot approve for someone else", () => {
  const assigned = { ...room, assignments: [{ player: "c", by: "a", name: "Anna" }] };
  const voters = voterSeats(seats, assigned);
  const initial = vote(voters, [], { type: "ADVANCE", player: "a" });
  const repeated = vote(voters, initial.ballots, { type: "ADVANCE", player: "a" });
  expect(repeated.agreed).toBe(false);
  expect(vote(voters, repeated.ballots, { type: "ADVANCE", player: "b" }).agreed).toBe(true);
});

test("only the two people exchanging intel can consent to the exact card requested by the active player", () => {
  const exchange = (player: string, card = "city:london"): Command => ({
    type: "ACTION", player, action: { a: "share-intel", target: "seat-2", card, direction: "take" },
  });
  expect(vote(seats, [], exchange("b"), "seat-1").ballots).toHaveLength(0);
  const offer = vote(seats, [], exchange("a"), "seat-1");
  expect(offer.agreed).toBe(false);
  expect(vote(seats, offer.ballots, exchange("b", "city:paris"), "seat-1").ballots).toEqual(offer.ballots);
  expect(vote(seats, offer.ballots, exchange("c"), "seat-1").ballots).toEqual(offer.ballots);
  expect(vote(seats, offer.ballots, exchange("b"), "seat-1").agreed).toBe(true);

  const covered = voterSeats(seats, { ...room, assignments: [{ player: "b", by: "a", name: "Anna" }] });
  expect(vote(covered, [], exchange("a"), "seat-1").agreed).toBe(true);
});
