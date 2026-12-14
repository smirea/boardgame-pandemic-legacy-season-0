import { expect, test } from "bun:test";
import { createGameSession, createInitialWorld, markSeen, viewFor, type Command, type TableSeat } from "@repo/game";
import { peerId } from "@stefan.inc/game-networking";
import { requiresAgreement, signingOrder, vote } from "./agreement";
import { heldSeats, permission, reconcileUndoVote, requestSeatChange, storyLeader, storyMoment, voterSeats, type Attendance } from "./attendance";
import { readingMoments, type Moment } from "./presentation";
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

test("Everyone seated may advance plain dialogue, while reveals and handoffs follow the Narration Master through seat cover", () => {
  const intro = readingMoments({ id: 1, kind: "system", ref: "campaign/intro", title: "", text: "", month: 0, gameIndex: 0 });
  const leader = (moments: Moment[], choice = false) => storyLeader(storyMoment({
    moments, index: 0, cues: [], packet: { steps: moments, signals: [], positions: moments.map((_, i) => i) },
  }, choice), "a", room);
  expect(leader(intro)).toBeNull();
  expect(leader(intro.slice(2))).toBe("a");
  expect(leader(intro.slice(-1))).toBeNull();
  expect(leader(intro.slice(-1), true)).toBe("a");
  expect(leader([...intro.slice(-1), { kind: "trials" }])).toBe("a");
  expect(leader([{ kind: "trials" }])).toBe("a");
  const reading = { id: 1, kind: "legacy", ref: "legacy/00-01", title: "", text: "", month: 0, gameIndex: 0 } as const;
  const line = { kind: "reading", reading, line: 0 } as const;
  const covered = { ...room, assignments: [{ player: "c", by: "b", name: "Bruno" }] };
  expect(storyLeader(line, "c", room)).toBe("c");
  expect(storyLeader(line, "c", covered)).toBe("b");
  expect(storyLeader({ ...line, sheet: 1 }, "c", covered)).toBe("b");
  expect(storyLeader({ kind: "ready", destination: "setup" }, "c", covered)).toBeNull();
  expect(storyLeader({ kind: "scratch", color: "green", affiliation: "allied", index: 0 }, "c", covered)).toBeNull();
  expect(storyLeader({ kind: "mark", color: "green", affiliation: "allied", index: 0 }, "c", covered)).toBeNull();
});

test("A person covering a second operative gets one vote and cannot approve for someone else", () => {
  const assigned = { ...room, assignments: [{ player: "c", by: "a", name: "Anna" }] };
  const voters = voterSeats(seats, assigned);
  const initial = vote(voters, [], { type: "ADVANCE", player: "a" });
  const repeated = vote(voters, initial.ballots, { type: "ADVANCE", player: "a" });
  expect(repeated.agreed).toBe(false);
  expect(vote(voters, repeated.ballots, { type: "ADVANCE", player: "b" }).agreed).toBe(true);
});

test("Share Intel and Encoded Messages never require a table vote", () => {
  const world = createInitialWorld();
  for (const direction of ["give", "take"] as const) {
    expect(requiresAgreement(world, {
      type: "ACTION", player: "a", action: { a: "share-intel", target: "seat-2", card: "city:london", direction },
    })).toBe(false);
  }
  expect(requiresAgreement(world, {
    type: "PLAY", player: "a",
    play: { e: "encoded-messages", seatA: "seat-2", cardA: "city:cairo", seatB: "seat-3", cardB: "city:rome" },
  })).toBe(false);
});

test("A seated peer can retract an undo ballot without a second agreement vote or voting for another player", () => {
  const world = createInitialWorld();
  world.table.seats = seats;
  world.table.undoVote = { seat: "seat-1", by: "a", subject: { kind: "play", play: "forecast" }, votes: {} };
  const session = createGameSession({ world });
  for (const answer of ["no", null] as const) {
    const command: Command = { type: "UNDO_VOTE", player: "b", vote: answer };
    expect(permission(seats, room, "d", command)).not.toBeNull();
    expect(permission(seats, room, "b", command)).toBeNull();
    expect(requiresAgreement(session.state.world, command)).toBe(false);
    expect(session.dispatch(command).ok).toBe(true);
    expect(session.state.world.table.undoVote?.votes.b ?? null).toBe(answer);
  }
  const cancel: Command = { type: "CANCEL_UNDO_VOTE", player: "a" };
  expect(requiresAgreement(session.state.world, cancel)).toBe(false);
  expect(session.dispatch(cancel).ok).toBe(true);
  expect(session.state.world.table.undoVote).toBeNull();
});

test("Leaving the lobby removes the proposer's ballot and lets a remaining voter withdraw the request", () => {
  const world = createInitialWorld();
  world.table.seats = seats;
  world.table.undoVote = { seat: "seat-1", by: "a", subject: { kind: "play", play: "forecast" }, votes: { a: "yes", b: "no" } };
  const session = createGameSession({ world });
  expect(session.dispatch({ type: "LEAVE", player: "a" }).ok).toBe(true);
  expect(session.state.world.table.undoVote?.votes).toEqual({ b: "no" });
  expect(session.dispatch({ type: "CANCEL_UNDO_VOTE", player: "b" }).ok).toBe(true);
  expect(session.state.world.table.undoVote).toBeNull();
});

test("Seat handovers during an undo vote prune transferred ballots and keep proposer authority with the human who proposed", () => {
  const open = {
    seat: "seat-3" as const,
    by: "c",
    subject: { kind: "play" as const, play: "forecast" as const },
    votes: { a: "yes" as const, b: "yes" as const, c: "no" as const },
  };
  const spectatorTakesOver: Attendance = { ...room, assignments: [{ player: "c", by: "d", name: "Dara" }] };
  expect(reconcileUndoVote(seats, room, spectatorTakesOver, open)).toEqual({
    ...open,
    by: null,
    votes: { a: "yes", b: "yes" },
  });

  const teammateTakesOver: Attendance = { ...room, assignments: [{ player: "c", by: "a", name: "Anna" }] };
  expect(reconcileUndoVote(seats, room, teammateTakesOver, open)).toEqual({
    ...open,
    by: null,
    votes: { b: "yes" },
  });

  const coveredOpen = {
    seat: "seat-3" as const,
    by: "c",
    subject: { kind: "play" as const, play: "forecast" as const },
    votes: { a: "yes" as const, c: "yes" as const },
  };
  const returning: Attendance = {
    ...room,
    present: [...room.present, { id: "c", name: "Claire" }],
    assignments: [],
  };
  expect(reconcileUndoVote(seats, teammateTakesOver, returning, coveredOpen)).toEqual({
    ...coveredOpen,
    by: "a",
    votes: { a: "yes" },
  });
});
