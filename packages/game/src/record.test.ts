import { expect, test } from "bun:test";
import { recordStep } from "@stefan.inc/boardgame-engine";
import {
  advanceThroughMonth,
  booklet,
  booklets,
  createGameSession,
  createMilestoneScenario,
  createRecording,
  createSeatedCampaign,
  createSeasonEngine,
  pack,
  parseGameRecording,
  recordingFrames,
  recordGameStep,
  replayRecording,
  toSave,
  viewFor,
  violations,
  type Command,
} from "./index";

test.each(["current", "previously upgraded"])(
  "A resumed Forecast recording with a %s wardrobe preserves the known order through the next draw",
  (wardrobe) => {
    const lobby = toSave(createSeatedCampaign(2, 3));
    if (wardrobe === "previously upgraded") {
      const old = lobby.world.campaign.wardrobe;
      Reflect.deleteProperty(old, "version");
      for (const book of booklets) Object.assign(booklet(old, book).look, { hair: 0, accessory: "none" });
    }
    const session = createGameSession({ save: lobby });
    const recording = createRecording(lobby, { startedAt: 0 });
    if (wardrobe === "previously upgraded") recording.meta.wardrobeUpgradeAt = 0;
    const player = "p2";
    let raw = lobby;
    const setup: Command[] = [
      { type: "START_GAME", player },
      ...Array.from({ length: 9 }, () => ({ type: "FLIP_OPENING_THREAT" as const, player })),
      { type: "CONFIRM_EVENTS", player },
      { type: "CHOOSE_ALIAS", player: "p1", temporary: "research-assistant" },
      { type: "CHOOSE_ALIAS", player, temporary: "hospital-administrator" },
      { type: "BEGIN_TURN", player },
      { type: "PLAY", player, play: { e: "forecast" } },
    ];
    for (const command of setup) {
      expect(session.dispatch(command).ok).toBe(true);
      const next = toSave(session);
      const game = next.world.game!;
      Object.assign(game, { peekedThreatCards: [], threatStrataSizes: [game.threatDeck.length] });
      recordStep(recording, raw, next, { command, at: 1 });
      raw = next;
    }

    const resumed = createGameSession({ save: raw });
    const record = parseGameRecording(JSON.stringify(recording));
    const order = raw.world.game!.threatDeck.slice(0, 6).reverse().map(card => card.id);
    const commands: Command[] = [
      { type: "DECIDE", player, answer: { t: "forecast", order } },
      { type: "END_ACTIONS", player },
      { type: "DRAW_PLAYER_CARDS", player },
      { type: "DRAW_THREAT", player },
    ];
    const worlds = [resumed.state.world];
    for (const command of commands) {
      const before = resumed.state.world;
      expect(resumed.dispatch(command).ok).toBe(true);
      recordGameStep(record, before, resumed.state.world, command, { at: 2 });
      worlds.push(resumed.state.world);
    }
    expect(recordingFrames(record).slice(setup.length)).toEqual(worlds);
    expect(replayRecording(record).world).toEqual(resumed.state.world);
  },
);

test("Stopping Sabik by force keeps checkpoints while talking him down returns them, and old recordings retain the original board", () => {
  const save = toSave(createMilestoneScenario("december-standoff"));
  const game = save.world.game!;
  game.checkpoints = [["atlanta", "washington"]];
  game.supplies.checkpointTokens--;
  const answer = (choice: "a" | "b"): Command => ({ type: "DECIDE", player: "p1", answer: { t: "december-choice", choice } });
  const force = createGameSession({ save });
  const talk = createGameSession({ save });
  expect(force.dispatch(answer("a")).ok).toBe(true);
  expect(talk.dispatch(answer("b")).ok).toBe(true);
  expect(force.state.world.game!.checkpoints).toEqual(game.checkpoints);
  expect(talk.state.world.game!.checkpoints).toEqual([]);
  expect(talk.state.world.game!.supplies.checkpointTokens).toBe(game.supplies.checkpointTokens + 1);

  const old = toSave(force).world;
  old.game!.checkpoints = [];
  old.game!.supplies.checkpointTokens++;
  for (const world of [old, force.state.world]) {
    const recording = createRecording(save, { startedAt: 0 });
    recordGameStep(recording, save.world, world, answer("a"), { at: 1 });
    expect(replayRecording(recording).world).toEqual(world);
    expect(recordingFrames(recording).at(-1)).toEqual(world);
  }
});

test("An older Prologue recording and a resumed save restore the same training checkpoint and deck knowledge", () => {
  const save = toSave(createMilestoneScenario("prologue-play", { seed: 42, playerCount: 2 }));
  const game = save.world.game!;
  Reflect.deleteProperty(game.prologueRestore!, "wardrobe");
  for (const key of ["playerDeckPiles", "threatStrataSizes", "ignoredRestrictionsThisTurn"]) {
    Reflect.deleteProperty(game, key);
  }
  const record = createRecording(save, { startedAt: 0 });
  expect(recordingFrames(record)[0]).toEqual(createGameSession({ save }).state.world);
});

test("An older attempt can resume and replay a dealt trial and a placed Pursuit without their setup instructions", () => {
  const save = toSave(createMilestoneScenario("april-play", { seed: 42, playerCount: 2 }));
  const game = save.world.game!;
  const trial = game.objectives.find(o => o.kind === "disrupt-trial")!;
  delete trial.trialRegion;
  const objective = game.objectives.find(o => o.kind === "unknown-city")!;
  game.objectives.push({
    ...objective, id: "pursuit", kind: "pursuit", hiddenCardId: null, targetRevealed: true,
  });
  game.locations.paris.pursuit = true;
  game.supplies.pursuitTokens--;
  const resumed = createGameSession({ save }).state.world;
  expect(resumed.game!.locations.paris.pursuit).toBe(true);
  expect(resumed.game!.objectives.find(o => o.id === trial.id)?.trialCardIds).toEqual(trial.trialCardIds);
  expect(recordingFrames(createRecording(save, { startedAt: 0 }))[0]).toEqual(resumed);
});

function februaryLobby() {
  const session = createMilestoneScenario("january-upkeep", { playerCount: 2 });
  advanceThroughMonth(session);
  if (session.state.world.campaign.month === 1) advanceThroughMonth(session);
  return session;
}

test("Trial cities are public before opening Threats and stay out of the deal after resuming funding", () => {
  const session = februaryLobby();
  const player = "p1";
  expect(session.dispatch({ type: "START_GAME", player }).ok).toBe(true);
  const cities = viewFor(session.state.world, "p2").game!.objectives.find(o => o.kind === "disrupt-trial")!.trialCities;
  expect(new Set(cities).size).toBe(3);
  for (const city of cities) expect(pack.cityById[city].region).toBe("africa");
  for (let i = 0; i < 9; i++) expect(session.dispatch({ type: "FLIP_OPENING_THREAT", player }).ok).toBe(true);
  const resumed = createGameSession({ save: toSave(session) });
  expect(resumed.dispatch({ type: "CONFIRM_EVENTS", player }).ok).toBe(true);
  const world = resumed.state.world;
  expect(viewFor(world, player).game!.objectives.find(o => o.kind === "disrupt-trial")!.trialCities).toEqual(cities);
  expect(violations(world)).toEqual([]);
});

test("Resuming an older funding vote preserves its blind recording and replays the revealed cities and box spend once", () => {
  const lobby = toSave(februaryLobby());
  lobby.world.campaign.discretionaryBudgetBoxesLeft = 2;
  lobby.world.campaign.funding = 1;
  const player = "p1";
  const start: Command = { type: "START_GAME", player };
  const old = createSeasonEngine(new Map([[start, { lateTrials: true }]])).createSession({ world: lobby.world, undo: [] });
  const record = createRecording(lobby, { startedAt: 0 });
  old.subscribe(({ before, after, command }) => recordGameStep(record, before.world, after.world, command, { at: 1 }));
  expect(old.dispatch(start).ok).toBe(true);
  for (let i = 0; i < 9; i++) expect(old.dispatch({ type: "FLIP_OPENING_THREAT", player }).ok).toBe(true);
  const events = old.state.world.campaign.unlockedEvents.slice(0, 2);
  expect(old.dispatch({ type: "PICK_EVENTS", player, events, discretionaryBoxes: 1 }).ok).toBe(true);
  const saved = toSave(old);
  const resumed = createGameSession({ save: saved });
  const before = resumed.state.world;
  const cities = before.game!.objectives.find(o => o.kind === "disrupt-trial")!.trialCardIds;
  expect(cities).toHaveLength(3);
  expect(replayRecording(record).world).toEqual(saved.world);
  const deal: Command = { type: "CONFIRM_EVENTS", player };
  expect(resumed.dispatch(deal).ok).toBe(true);
  const after = resumed.state.world;
  const continued = parseGameRecording(JSON.parse(JSON.stringify(record)));
  recordGameStep(continued, before, after, deal, { at: 2 });
  expect(after.campaign.discretionaryBudgetBoxesLeft).toBe(1);
  expect(after.game!.objectives.find(o => o.kind === "disrupt-trial")!.trialCardIds).toEqual(cities);
  expect(recordingFrames(continued).slice(-2)).toEqual([saved.world, after]);
  expect(replayRecording(continued).world).toEqual(after);
});

test("Replay preserves both historical and current city entries with an empty Symptom supply", () => {
  const save = toSave(createMilestoneScenario("january-play", { seed: 7, playerCount: 2 }));
  save.world.campaign.rules.push("J");
  const drive: Command = { type: "ACTION", player: "p2", action: { a: "drive", to: "new-york" } };
  const original = createGameSession({ save });
  expect(original.dispatch(drive).ok).toBe(true);
  const old = toSave(original);
  // Before shortfalls were reported, entering with an empty supply was identical to an ordinary move.
  save.world.campaign.cities["new-york"].contaminated = true;
  old.world.campaign.cities["new-york"].contaminated = true;
  const recording = createRecording(save, { startedAt: 0 });
  recordGameStep(recording, save.world, old.world, drive, { at: 1 });
  const resumed = createGameSession({ save: old });
  for (const command of [
    { type: "ACTION", player: "p2", action: { a: "drive", to: "washington" } },
    structuredClone(drive),
  ] as const) {
    const before = resumed.state.world;
    expect(resumed.dispatch(command).ok).toBe(true);
    recordGameStep(recording, before, resumed.state.world, command, { at: 2 });
  }
  expect(replayRecording(recording).world).toEqual(resumed.state.world);
});

test("An archived Sabik offer and a checkpoint recorded after reopening replay to the same world as their patches", () => {
  const initial = toSave(createMilestoneScenario("november-offer", { seed: 42 }));
  const session = createGameSession({ save: initial });
  const offer: Command = { type: "DECIDE", player: "p1", answer: { t: "sabik-offer", choice: "accept" } };
  expect(session.dispatch(offer).ok).toBe(true);
  const archived = toSave(session);
  const frame = archived.world.stack.at(-1);
  if (frame?.t !== "decide" || frame.decision.t !== "reveal-pearl-tokens") throw new Error("Expected PEARL choice");
  frame.decision.source = "Legacy sealed-11-03 (Sabik's PEARL Intel)";
  const record = createRecording(initial, { startedAt: 0 });
  recordStep(record, initial, archived, { command: offer, at: 1 });
  const resumed = createGameSession({ save: archived });
  for (const token of archived.world.game!.infiltrationSites.pearl!.tokens.slice(0, 4)) {
    const before = resumed.state.world;
    const command: Command = { type: "DECIDE", player: "p1", answer: { t: "reveal-pearl-tokens", tokenId: token.id } };
    expect(resumed.dispatch(command).ok).toBe(true);
    recordGameStep(record, before, resumed.state.world, command, { at: 2 });
  }
  expect(replayRecording(record).world).toEqual(recordingFrames(record).at(-1)!);
});
