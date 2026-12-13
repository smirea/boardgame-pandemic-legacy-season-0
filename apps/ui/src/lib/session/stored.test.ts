import { afterEach, describe, expect, test } from "bun:test";
import {
  createGameSession,
  createMilestoneScenario,
  optionsFor,
  parseUndo,
  removePlayerDeckCard,
  toSave,
  type Command,
} from "@repo/game";
import { LS } from "#lib/storage.ts";
import {
  ballotsContext,
  clearStoredCampaignExtras,
  readActiveSession,
  saveStoredBallots,
  saveStoredDrawings,
  saveStoredUndo,
  storedBallots,
  storedDrawings,
  storedUndo,
  validateStoredBallots,
  writeActiveSession,
} from "./stored.ts";

function resetStorage() {
  LS.set({
    undo: null,
    ballots: null,
    drawings: {},
    introductions: {},
  });
}

afterEach(resetStorage);

describe("undo persistence", () => {
  test("restores a valid in-turn undo stack and lets UNDO revert to the saved pre-action world", () => {
    const staged = createMilestoneScenario("march-medusa", { seed: 42, playerCount: 2 });
    const active = staged.state.world.game!.active;
    const player = staged.state.world.table.seats.find((seat) => seat.seat === active)!.player;
    const beforeCity = staged.state.world.game!.players[active].location;
    const move = optionsFor(staged.state.world, player, 0).find(
      (opt) => opt.command.type === "ACTION" && opt.command.action.a === "drive",
    );
    expect(move).toBeDefined();

    staged.dispatch(move!.command);
    expect(staged.state.undo).toHaveLength(1);
    expect(staged.state.world.game!.players[active].location).not.toBe(beforeCity);

    saveStoredUndo("save-a", staged.state.undo);
    const restoredUndo = storedUndo("save-a", staged.state.world);
    expect(restoredUndo).toHaveLength(1);

    const resumed = createGameSession({ save: toSave(staged), undo: restoredUndo });
    expect(resumed.state.undo).toHaveLength(1);
    resumed.dispatch({ type: "UNDO", player });
    expect(resumed.state.world.game!.players[active].location).toBe(beforeCity);
    expect(resumed.state.undo).toHaveLength(0);
  });

  test("rejects undo entries for a different save, turn, phase, or corrupted payload", () => {
    const staged = createMilestoneScenario("march-medusa", { seed: 42, playerCount: 2 });
    const active = staged.state.world.game!.active;
    const player = staged.state.world.table.seats.find((seat) => seat.seat === active)!.player;
    const move = optionsFor(staged.state.world, player, 0).find(
      (opt) => opt.command.type === "ACTION" && opt.command.action.a === "drive",
    )!;
    staged.dispatch(move.command);
    saveStoredUndo("save-a", staged.state.undo);

    expect(storedUndo("save-b", staged.state.world)).toEqual([]);

    const nextTurn = structuredClone(staged.state.world);
    nextTurn.game!.turn += 1;
    expect(storedUndo("save-a", nextTurn)).toEqual([]);

    const differentPhase = structuredClone(staged.state.world);
    differentPhase.stack[differentPhase.stack.length - 1] = { t: "wait-begin-turn" };
    expect(storedUndo("save-a", differentPhase)).toEqual([]);

    expect(parseUndo("not-an-array")).toEqual([]);
    expect(parseUndo([{ bogus: true }])).toEqual([]);
  });

  test("restores a persisted in-turn undo stack from an Event played outside Do Actions when phase matches", () => {
    const staged = createMilestoneScenario("march-medusa", { seed: 42, playerCount: 2 });
    const world = structuredClone(staged.state.world);
    const active = world.game!.active;
    const other = world.game!.seats.find((s) => s !== active)!;
    const activePlayer = world.table.seats.find((seat) => seat.seat === active)!.player;
    const otherPlayer = world.table.seats.find((seat) => seat.seat === other)!.player;
    removePlayerDeckCard(world.game!, "event:airlift");
    for (const s of world.game!.seats) world.game!.players[s].hand = world.game!.players[s].hand.filter((c) => c !== "event:airlift");
    world.game!.playerDiscard = world.game!.playerDiscard.filter((c) => c !== "event:airlift");
    world.game!.playerCards["event:airlift"] = { id: "event:airlift", kind: "event", event: "airlift" };
    world.game!.players[other].hand.push("event:airlift");
    world.game!.threatsLeft = 2;
    world.stack = [{ t: "finish-turn" }, { t: "wait-draw-threat" }];

    const session = createGameSession({ world });
    const beforeCity = session.state.world.game!.players[active].location;
    const played = session.dispatch({
      type: "PLAY",
      player: otherPlayer,
      play: { e: "airlift", target: { kind: "pawn", seat: active }, to: "paris" },
    });
    expect(played.ok).toBe(true);
    expect(session.state.undo).toHaveLength(1);

    saveStoredUndo("save-threat", session.state.undo);
    const restored = storedUndo("save-threat", session.state.world);
    expect(restored).toHaveLength(1);

    const resumed = createGameSession({ save: toSave(session), undo: restored });
    expect(resumed.dispatch({ type: "UNDO", player: activePlayer }).ok).toBe(true);
    expect(resumed.state.world.game!.players[active].location).toBe(beforeCity);
  });
});

describe("host ballot persistence", () => {
  test("restores a pending lobby START_GAME vote and drops it once context or legality changes", () => {
    const lobby = createGameSession({ seed: 7 });
    lobby.dispatch({ type: "JOIN", player: "p1", name: "Anna" });
    lobby.dispatch({ type: "JOIN", player: "p2", name: "Bruno" });
    lobby.dispatch({ type: "ASSIGN_PASSPORT", player: "p1", seat: "seat-1", passport: "white" });
    lobby.dispatch({ type: "ASSIGN_PASSPORT", player: "p2", seat: "seat-2", passport: "green" });

    const voteStart: Command = { type: "START_GAME", player: "p1" };
    const ctx = ballotsContext(lobby.state.world, null, []);
    saveStoredBallots("save-lobby", ctx, [voteStart]);

    expect(storedBallots("save-lobby", lobby.state.world, null, [], 0)).toEqual([voteStart]);

    // A full unanimous set would already agree, so restoration rejects it instead of silently executing or stalling.
    expect(
      validateStoredBallots([voteStart, { type: "START_GAME", player: "p2" }], lobby.state.world, null, [], 0),
    ).toEqual([]);

    // Adding a third player changes ballotsContext, invalidating stale votes.
    lobby.dispatch({ type: "JOIN", player: "p3", name: "Claire" });
    expect(storedBallots("save-lobby", lobby.state.world, null, [], 0)).toEqual([]);
  });

  test("restores a pending ready-moment ADVANCE vote and drops it outside a ready moment", () => {
    const lobby = createGameSession({ seed: 11 });
    lobby.dispatch({ type: "JOIN", player: "p1", name: "Anna" });
    lobby.dispatch({ type: "JOIN", player: "p2", name: "Bruno" });
    const readyMoment = {
      kind: "ready" as const,
      destination: "setup" as const,
    };
    const ctx = ballotsContext(lobby.state.world, readyMoment, []);
    saveStoredBallots("save-ready", ctx, [{ type: "ADVANCE", player: "p1" }]);

    expect(storedBallots("save-ready", lobby.state.world, readyMoment, [], 0)).toEqual([
      { type: "ADVANCE", player: "p1" },
    ]);
    expect(storedBallots("save-ready", lobby.state.world, null, [], 0)).toEqual([]);
  });

  test("a saved Share Intel vote is discarded even when the transfer is still legal", () => {
    const staged = createMilestoneScenario("march-medusa", { seed: 42, playerCount: 2 });
    const active = staged.state.world.game!.active;
    const player = staged.state.world.table.seats.find((seat) => seat.seat === active)!.player;
    const share = optionsFor(staged.state.world, player, 0).find(
      (opt) => opt.command.type === "ACTION" && opt.command.action.a === "share-intel",
    );
    expect(share).toBeDefined();

    const ctx = ballotsContext(staged.state.world, null, []);
    saveStoredBallots("save-exchange", ctx, [share!.command]);
    expect(storedBallots("save-exchange", staged.state.world, null, [], 0)).toEqual([]);
  });
});

describe("active session and drawing cleanup", () => {
  test("round-trips solo, host, join, and replay active sessions while ignoring malformed entries", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevSessionStorage = (globalThis as Record<string, unknown>).sessionStorage;
    Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true, writable: true });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
      configurable: true,
      writable: true,
    });
    try {
      writeActiveSession({ mode: "solo", saveId: "s1", title: "Alpha" });
      expect(readActiveSession()).toEqual({ mode: "solo", saveId: "s1", title: "Alpha" });

      writeActiveSession({ mode: "host", room: "ABCD", saveId: "s1", title: "Alpha", password: "secret" });
      expect(readActiveSession()).toEqual({
        mode: "host",
        room: "ABCD",
        saveId: "s1",
        title: "Alpha",
        password: "secret",
      });

      writeActiveSession({ mode: "replay", replayId: "r1", frame: 12 });
      expect(readActiveSession()).toEqual({ mode: "replay", replayId: "r1", frame: 12 });

      store.set("season0-active-session", JSON.stringify({ mode: "replay", replayId: "r1", frame: -3 }));
      expect(readActiveSession()).toEqual({ mode: "replay", replayId: "r1" });

      store.set("season0-active-session", "{broken-json");
      expect(readActiveSession()).toBeNull();

      writeActiveSession(null);
      expect(readActiveSession()).toBeNull();
    } finally {
      if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else Object.defineProperty(globalThis, "window", { value: prevWindow, configurable: true, writable: true });
      if (prevSessionStorage === undefined) delete (globalThis as Record<string, unknown>).sessionStorage;
      else {
        Object.defineProperty(globalThis, "sessionStorage", {
          value: prevSessionStorage,
          configurable: true,
          writable: true,
        });
      }
    }
  });

  test("validates stored drawings, prunes empty saves, and clears extras per saveId only", () => {
    const validStroke = {
      id: "st-1",
      color: "#d94f3d",
      width: 3,
      points: [
        { x: 0.1, y: 0.2 },
        { x: 0.3, y: 0.4 },
      ],
    };
    LS.set({
      drawings: {
        "save-1": {
          p1: [validStroke],
          bad: [{ nope: true }],
        },
        "save-2": {
          p1: [validStroke],
        },
      },
      introductions: {
        "save/save-1": ["intro-1"],
        "save/save-2": ["intro-2"],
      },
    });

    expect(Object.keys(storedDrawings("save-1"))).toEqual(["p1"]);
    saveStoredDrawings("save-1", { p1: [] });
    expect("save-1" in LS.get("drawings", {})).toBe(false);
    expect("save-2" in LS.get("drawings", {})).toBe(true);

    LS.set({
      drawings: {
        "save-1": { p1: [validStroke] },
        "save-2": { p1: [validStroke] },
      },
      undo: { saveId: "save-1", entries: [] },
      ballots: { saveId: "save-1", context: "ctx", entries: [] },
    });
    clearStoredCampaignExtras("save-1");
    expect(LS.get("drawings", {})).toEqual({ "save-2": { p1: [validStroke] } });
    expect(LS.get("undo", null)).toBeNull();
    expect(LS.get("ballots", null)).toBeNull();
    expect(LS.get("introductions", {})).toEqual({ "save/save-2": ["intro-2"] });
  });
});
