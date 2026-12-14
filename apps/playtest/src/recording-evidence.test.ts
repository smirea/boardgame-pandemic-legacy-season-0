import { expect, test } from "bun:test";
import {
  createGameSession, createMilestoneScenario, createRecording, pushDecision, recordGameStep, removePlayerDeckCard, toSave,
  type Command,
} from "@repo/game";
import { inspectRecording } from "./recording-evidence";
import { RunCoverage } from "./coverage";

test("A revealed move stays credited until the table approves its undo, even after a withdrawn request", () => {
  const save = toSave(createMilestoneScenario("march-medusa", { playerCount: 2, seed: 42 }));
  const { campaign, game, table } = save.world;
  campaign.rules.push("J");
  campaign.cities["new-york"].contaminated = true;
  game!.supplies.symptoms = ["Lack of Coordination", "Memory Loss"];
  const player = table.seats.find(s => s.seat === game!.active)!.player;
  const peer = table.seats.find(s => s.player !== player)!.player;
  const session = createGameSession({ save });
  const record = createRecording(save, { startedAt: 0 });
  const live = new RunCoverage();
  function send(command: Command) {
    const before = session.state.world;
    const result = session.dispatch(command);
    if (!result.ok) throw new Error(result.error);
    recordGameStep(record, before, result.state.world, command, { at: record.steps.length + 1 });
    live.record(before, command, result.state.world, result.events, result.state.undo.length);
  }

  send({ type: "ACTION", player, action: { a: "drive", to: "new-york" } });
  send({ type: "UNDO", player });
  send({ type: "CANCEL_UNDO_VOTE", player });
  expect(inspectRecording(record).moves[0]?.undoneBy).toBeUndefined();
  expect(live.totals.actions.drive).toBe(1);
  expect(live.totals.systems["campaign:undo"]).toBeUndefined();
  send({ type: "UNDO", player });
  send({ type: "UNDO_VOTE", player, vote: "yes" });
  expect(live.totals.actions.drive).toBe(1);
  send({ type: "UNDO_VOTE", player: peer, vote: "yes" });
  const replay = inspectRecording(record);
  expect(replay.errors).toEqual([]);
  expect(replay.moves[0]?.undoneBy).toBe(5);
  expect(replay.moves[5]?.undoOf).toBe(0);
  expect(live.totals.actions.drive).toBeUndefined();
  expect(live.totals.systems["campaign:undo"]).toBe(1);
});

test("verification recovers missing Intensify data in older recordings but rejects contradictory evidence", () => {
  const save = toSave(createMilestoneScenario("prologue-play", { playerCount: 2 }));
  const { world } = save;
  pushDecision(world, { t: "escalation", step: "intensify", escalationsLeft: 1 });
  const player = world.table.seats.find(s => s.seat === world.game!.active)!.player;
  const command: Command = { type: "DECIDE", player, answer: { t: "escalation" } };
  const game = createGameSession({ save });
  expect(game.dispatch(command).ok).toBe(true);
  const after = toSave(game).world;
  const summary = after.game!.log.find(e => e.t === "escalation" && e.step === "intensify");
  if (summary?.t !== "escalation") throw new Error("Missing Intensify step");
  const verify = () => {
    const record = createRecording(save, { startedAt: 0 });
    recordGameStep(record, world, after, command, { at: 1 });
    return inspectRecording(record).verified;
  };
  delete summary.intensified;
  expect(verify()).toBe(1);
  summary.intensified = [];
  expect(verify()).toBe(0);
});

test("verification tracks undone teammate Events with undoOf and undoneBy links", () => {
  const save = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 }));
  const game = save.world.game!;
  const activeSeat = game.active;
  const otherSeat = game.seats.find((s) => s !== activeSeat)!;
  const activePlayer = save.world.table.seats.find((s) => s.seat === activeSeat)!.player;
  const otherPlayer = save.world.table.seats.find((s) => s.seat === otherSeat)!.player;
  removePlayerDeckCard(game, "event:airlift");
  for (const s of game.seats) game.players[s].hand = game.players[s].hand.filter((c) => c !== "event:airlift");
  game.playerDiscard = game.playerDiscard.filter((c) => c !== "event:airlift");
  game.playerCards["event:airlift"] = { id: "event:airlift", kind: "event", event: "airlift" };
  game.players[otherSeat].hand.push("event:airlift");

  const session = createGameSession({ save });
  const record = createRecording(save, { startedAt: 0 });
  const commands: Command[] = [
    { type: "PLAY", player: otherPlayer, play: { e: "airlift", target: { kind: "pawn", seat: activeSeat }, to: "london" } },
    { type: "UNDO", player: activePlayer },
  ];
  for (const command of commands) {
    const before = session.state.world;
    expect(session.dispatch(command).ok).toBe(true);
    recordGameStep(record, before, session.state.world, command, { at: 1 });
  }
  const inspected = inspectRecording(record);
  expect(inspected.errors).toEqual([]);
  expect(inspected.verified).toBe(2);
  expect(inspected.moves[0]?.undoneBy).toBe(1);
  expect(inspected.moves[1]?.undoOf).toBe(0);
});
