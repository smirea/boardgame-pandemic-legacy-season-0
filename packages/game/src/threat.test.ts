import { expect, test } from "bun:test";
import {
  activeAliasOf,
  advanceEscalationStep,
  applyAction,
  buildAnimationCues,
  createGameSession,
  createMilestoneScenario,
  createRecording,
  parseSave,
  popThreatTop,
  recordGameStep,
  reject,
  removePlayerDeckCard,
  removeThreatCardsMatching,
  replayRecording,
  resolveIncidentWave,
  toSave,
  viewFor,
  type World,
} from "./index";

function table() {
  const world = structuredClone(createMilestoneScenario("january-play", { playerCount: 2, seed: 7 }).state.world);
  const game = world.game!;
  activeAliasOf(world, game.active)!.assets.push({ id: "tracking-device", city: null, dead: false, boxesChecked: 0 });
  removePlayerDeckCard(game, "event:forecast");
  game.players["seat-1"].hand.push("event:forecast");
  return world;
}

test("The mission-ending cue discloses only the outcome shown to players and spectators", () => {
  const before = table();
  before.game!.supplies.incidentOutbreakTokens = 0;
  const after = structuredClone(before);
  resolveIncidentWave(after, ["algiers"]);
  const ending = buildAnimationCues(before, after).find(c => c.cue === "game-ended");
  for (const viewer of ["p1", "spectator"]) {
    expect(ending?.reason).toBe(viewFor(after, viewer).game!.outcome!.reason);
  }
});

function known(world: World, viewer = "p1") {
  return viewFor(world, viewer).game!.peekedThreatCards;
}

const track = { type: "ACTION", player: "p2", action: { a: "tracking-device-peek" } } as const;

test("Tracking preserves Undo for known cards and clears it when an Infection removal allows a second look this turn", () => {
  const start = table();
  const deck = start.game!.threatDeck;
  deck[1] = { kind: "infection", city: deck[0]!.city, id: "infection", infectionId: "infection", startingIntensity: 1 };
  const first = createGameSession({ world: start });
  expect(first.dispatch(track).ok).toBe(true);
  expect(first.dispatch({ type: "ACTION", player: "p2", action: { a: "drive", to: "new-york" } }).ok).toBe(true);
  expect(first.dispatch(track).ok).toBe(false);
  expect(first.state.undo.map((e) => e.reveals)).toEqual([true, false]);
  const save = toSave(first);
  const game = save.world.game!;
  expect(game.players[game.active].usedThisTurn).not.toContain("tracking-device");
  game.players[game.active].usedThisTurn = ["tracking-device"];
  removeThreatCardsMatching(game, card => card.kind === "infection");
  const resumed = createGameSession({ save });
  expect(known(resumed.state.world)).toEqual([deck[0]!]);
  expect(resumed.dispatch({ type: "ACTION", player: "p2", action: { a: "drive", to: "washington" } }).ok).toBe(true);
  expect(resumed.state.undo).toHaveLength(1);
  expect(resumed.dispatch(track).ok).toBe(true);
  expect(resumed.state.undo.at(-1)?.reveals).toBe(true);
  expect(known(resumed.state.world)).toEqual([deck[0]!, deck[2]!]);
  expect(known(resumed.state.world, "observer")).toEqual([]);
});

test("A last Threat is already known while historical Tracking commands still replay their turn marker", () => {
  const start = table();
  const game = start.game!;
  game.threatDiscard.push(...game.threatDeck.splice(1));
  game.threatStrataSizes = [1];
  expect(known(start)).toEqual(game.threatDeck);
  expect(reject(start, track)).not.toBeNull();
  const old = toSave(start).world;
  old.game!.players[game.active].usedThisTurn.push("tracking-device");
  applyAction(old, game.active, track.action);
  const recording = createRecording(toSave(start));
  recordGameStep(recording, start, old, track);
  expect(replayRecording(recording).world.game!.players).toEqual(old.game!.players);
  expect(viewFor(old, "p2").game!.players[game.active].usedThisTurn).not.toContain("tracking-device");
});

test("Tracking survives a bottom Incident and resurfaces after the Intensified cards are drawn", () => {
  const session = createGameSession({ world: table() });
  session.dispatch({ type: "ACTION", player: "p2", action: { a: "drive", to: "new-york" } });
  expect(session.state.undo.length).toBeGreaterThan(0);
  const result = session.dispatch({ type: "ACTION", player: "p2", action: { a: "tracking-device-peek" } });
  if (!result.ok) throw new Error(result.error);
  expect(session.state.undo.at(-1)?.reveals).toBe(true);
  const world = structuredClone(session.state.world);
  const game = world.game!;
  const top = game.threatDeck.slice(0, 2);
  expect(known(world)).toEqual(top);
  expect(known(world, "observer")).toEqual([]);
  resolveIncidentWave(world, ["lima"]);
  expect(known(world)).toEqual(top);
  const count = game.threatDiscard.length;
  advanceEscalationStep(world, { t: "escalation", step: "intensify", escalationsLeft: 1 });
  expect(known(world)).toEqual([]);
  for (let i = 0; i < count; i++) popThreatTop(game);
  expect(known(world)).toEqual(top);
});

test("Only the Forecast holder may order the shared cards and spectators cannot distinguish permutations", () => {
  const world = table();
  const deck = world.game!.threatDeck;
  deck[1] = { kind: "infection", city: deck[0]!.city, id: "infection", infectionId: "infection", startingIntensity: 1 };
  const session = createGameSession({ world });
  const result = session.dispatch({ type: "PLAY", player: "p1", play: { e: "forecast" } });
  if (!result.ok) throw new Error(result.error);
  const pending = session.state.world;
  const top = deck.slice(0, 6);
  const reordered = [2, 0, 5, 4, 1, 3].map(i => top[i]!);
  const answer = { t: "forecast" as const, order: reordered.map(card => card.id) };
  expect(known(pending, "p2")).toEqual(top);
  expect(reject(pending, { type: "DECIDE", player: "p2", answer })).not.toBeNull();
  const observer = viewFor(pending, "observer");
  for (const card of top) expect(JSON.stringify([observer, result.cues])).not.toContain(`"${card.id}"`);
  const ordered = session.dispatch({ type: "DECIDE", player: "p1", answer });
  if (!ordered.ok) throw new Error(ordered.error);
  expect(session.state.undo.at(-1)?.reveals).toBe(true);
  const after = parseSave(toSave(session)).world;
  expect(known(after)).toEqual(reordered);
  const spectator = viewFor(after, "observer");
  after.game!.threatDeck.reverse();
  expect(viewFor(after, "observer")).toEqual(spectator);
  after.game!.threatDeck.reverse();
  popThreatTop(after.game!);
  popThreatTop(after.game!);
  expect(known(after)).toEqual(reordered.slice(2));
  removeThreatCardsMatching(after.game!, card => card.kind === "infection");
  expect(known(after)).toEqual(reordered.slice(2).filter(card => card.kind === "city"));
});

test("Legacy saves retain matching peeks without publishing private information from the old action history", () => {
  const world = table();
  const game = world.game!;
  const top = game.threatDeck.slice(0, 2);
  Object.assign(game, { peekedThreatCards: top });
  game.log.push({ seq: 500, t: "action", action: "tracking-device-peek", seat: game.active, cost: 0, detail: "PRIVATE" });
  const loaded = parseSave(toSave(world)).world;
  expect(known(loaded)).toEqual(top);
  expect(JSON.stringify(viewFor(loaded, "observer"))).not.toContain("PRIVATE");
  game.threatDeck.reverse();
  expect(known(parseSave(toSave(world)).world)).toEqual([]);
});

test("Malformed Forecast orders from the wire are refused without consuming the decision", () => {
  const session = createGameSession({ world: table() });
  const result = session.dispatch({ type: "PLAY", player: "p1", play: { e: "forecast" } });
  if (!result.ok) throw new Error(result.error);
  for (const order of [undefined, null, {}, "123456"]) {
    const answer = JSON.parse(JSON.stringify({ t: "forecast", order }));
    expect(session.dispatch({ type: "DECIDE", player: "p1", answer }).ok).toBe(false);
  }
  const order = known(session.state.world).map(card => card.id);
  expect(session.dispatch({ type: "DECIDE", player: "p1", answer: { t: "forecast", order } }).ok).toBe(true);
});
