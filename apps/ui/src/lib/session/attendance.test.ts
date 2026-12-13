import { expect, test } from "bun:test";
import { createGameSession, createInitialWorld, createMilestoneScenario, markSeen, viewFor, type Command, type TableSeat } from "@repo/game";
import { peerId } from "@stefan.inc/game-networking";
import { continuingSwap, signingOrder, vote } from "./agreement";
import { heldSeats, permission, requestSeatChange, voterSeats, type Attendance } from "./attendance";
import { preserveSoloReceipts, wardrobeViewer } from "./wardrobeViewer";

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

test("After a lobby seat change the host and guest use the occupied seats in order for passport signatures", () => {
  const session = createGameSession({ seed: 20 });
  session.dispatch({ type: "JOIN", player: "a", name: "Anna" });
  session.dispatch({ type: "SEAT", player: "a", seat: "seat-3" });
  session.dispatch({ type: "JOIN", player: "b", name: "Bruno", seat: "seat-1" });
  session.dispatch({ type: "ASSIGN_PASSPORT", player: "b", seat: "seat-1", passport: "white" });
  session.dispatch({ type: "ASSIGN_PASSPORT", player: "a", seat: "seat-3", passport: "green" });
  session.dispatch({ type: "BEGIN_JANUARY", player: "a" });
  session.dispatch({ type: "START_GAME", player: "a" });
  const { world } = session.state;
  expect(signingOrder(world)).toEqual(["white", "green"]);
  expect(signingOrder(viewFor(world, "b"))).toEqual(["white", "green"]);
});

test("One screen keeps the same wardrobe viewer after the first seat leaves and a different browser resumes", () => {
  const world = createInitialWorld();
  world.table.seats = seats;
  const viewer = wardrobeViewer(world, "a", null);
  markSeen(world.campaign.wardrobe, viewer, ["wardrobe-parka-0"]);
  world.table.seats = seats.slice(1);
  expect(wardrobeViewer(world, "d", null)).toBe(viewer);
  expect(() => peerId(viewer)).toThrow();
});

test("Removing the first seat from an older backup keeps only that viewer’s reads, even if they saw nothing", () => {
  for (const items of [[], ["wardrobe-parka-0"]]) {
    const world = createInitialWorld();
    world.table.seats = seats;
    const wardrobe = world.campaign.wardrobe;
    markSeen(wardrobe, "b", ["wardrobe-captain-0"]);
    if (items.length) markSeen(wardrobe, "a", items);
    const after = preserveSoloReceipts(world, "a") ?? world;
    after.table.seats = seats.slice(1);
    const reads = (viewer: string) => after.campaign.wardrobe.seen.find(s => s.viewer === viewer)?.items ?? [];
    expect(reads(wardrobeViewer(after, "b", null))).toEqual(items);
    expect(reads(wardrobeViewer(after, "b", room))).toEqual(["wardrobe-captain-0"]);
    expect(reads(wardrobeViewer(after, "a", room))).toEqual(items);
  }
});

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

test("Encoded Messages needs the holder and both hands to agree on the exact cards, and each recipient can change only their own", () => {
  const offer = (player: string, cardA = "city:cairo", cardB = "city:rome"): Command => ({
    type: "PLAY", player, play: { e: "encoded-messages", seatA: "seat-2", cardA, seatB: "seat-3", cardB },
  });
  const cast = (ballots: Parameters<typeof vote>[1], command: Command) => vote(seats, ballots, command, "seat-1");
  expect(cast([], offer("b")).ballots).toHaveLength(0);
  const proposal = cast([], offer("a"));
  expect(proposal.agreed).toBe(false);
  expect(cast(proposal.ballots, offer("c", "city:paris")).ballots).toEqual(proposal.ballots);
  const counter = cast(proposal.ballots, offer("b", "city:paris"));
  const accepted = cast(counter.ballots, offer("c", "city:paris"));
  expect(accepted.agreed).toBe(false);
  expect(cast(accepted.ballots, offer("a", "city:paris")).agreed).toBe(true);
  const pair = (player: string): Command => ({
    type: "PLAY", player, play: { e: "encoded-messages", seatA: "seat-1", cardA: "city:cairo", seatB: "seat-2", cardB: "city:rome" },
  });
  const selected = cast([], pair("a"));
  expect(cast(selected.ballots, pair("c")).ballots).toEqual(selected.ballots);
  expect(cast(selected.ballots, pair("b")).agreed).toBe(true);
});

test("Encoded Messages consent survives a turn start only while the exact swap and its holder remain valid", () => {
  const before = structuredClone(createMilestoneScenario("march-medusa", { seed: 42, playerCount: 3 }).state.world);
  const players = before.game!.players;
  before.stack[before.stack.length - 1] = { t: "wait-begin-turn" };
  const cardA = players["seat-1"].hand[0]!;
  const cardB = players["seat-2"].hand[0]!;
  const offer: Command = {
    type: "PLAY", player: "p3", play: { e: "encoded-messages", seatA: "seat-1", cardA, seatB: "seat-2", cardB },
  };
  const counter = { ...offer, player: "p1" };
  const after = structuredClone(before);
  after.stack[after.stack.length - 1] = { t: "wait-actions" };
  const ballots = [counter];
  expect(continuingSwap(before, after, ballots)).toEqual(ballots);
  expect(vote(after.table.seats, ballots, { ...offer, player: "p2" }, "seat-3").agreed).toBe(false);
  const changed = structuredClone(after);
  changed.game!.players["seat-1"].hand.shift();
  expect(continuingSwap(before, changed, ballots)).toEqual([]);
  const hands = after.game!.players;
  hands["seat-3"].hand = hands["seat-3"].hand.filter(c => c !== "event:encoded-messages");
  hands["seat-2"].hand.push("event:encoded-messages");
  expect(continuingSwap(before, after, ballots)).toEqual([]);
});
