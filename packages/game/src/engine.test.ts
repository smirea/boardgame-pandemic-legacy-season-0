import { describe, expect, test } from "bun:test";
import {
  activeAliasOf,
  advanceThroughMonth,
  buildAnimationCues,
  canSatisfySecurityTokens,
  computeFinalScore,
  createGameSession,
  createMilestoneScenario,
  createRecording,
  createSeatedCampaign,
  decisionOwner,
  drawTwoPlayerCards,
  endGameNow,
  ensureHandLimitDecisions,
  enterInfiltrationRoom,
  evaluatePsych1,
  evaluatePsych4,
  eventTargets,
  giveSymptomCard,
  markUnknownElimination,
  optionsFor,
  pack,
  parseSave,
  pendingDecisions,
  phaseOf,
  pushDecision,
  readDebrief,
  recordGameStep,
  recordingFrames,
  reject,
  removePlayerDeckCard,
  replayRecording,
  resolveDiseaseInfection,
  resolveIncidentWave,
  seatsOverHandLimit,
  siteSelection,
  stackForPhase,
  stagePhase,
  topDecision,
  toSave,
  viewFor,
  violations,
} from "./index";
import type { GameSession } from "./engine";
import { prepareThreatAndBoardSetup, setupPlayerDeck } from "./flow";
import { burnActiveAlias, scratchAliasCoverDirect } from "./helpers";
import type { SecuritySymbol } from "./ids";
import { exposeCity, openBox, readLegacyPause } from "./legacy";

function send(session: GameSession, cmd: Parameters<GameSession["dispatch"]>[0]) {
  const res = session.dispatch(cmd);
  if (!res.ok) throw new Error(`Command ${cmd.type} failed: ${res.error}`);
  return res;
}

function startPlayingGame(seed = 10, playerCount: 2 | 3 | 4 = 3): GameSession {
  const session = createSeatedCampaign(playerCount, seed);
  send(session, { type: "START_GAME", player: "p1" });
  while (phaseOf(session.state.world) === "setup.threat") {
    send(session, { type: "FLIP_OPENING_THREAT", player: "p1" });
  }
  send(session, { type: "CONFIRM_EVENTS", player: "p1" });
  for (const { player } of session.state.world.table.seats) {
    const choice = optionsFor(session.state.world, player, 0).find(o => o.command.type === "CHOOSE_ALIAS")!;
    send(session, choice.command);
  }
  return session;
}

describe("Pandemic Legacy: Season 0 rules", () => {
  test("training waits for every player to claim a distinct temporary alias after the deal", () => {
    const session = createSeatedCampaign(2, 42);
    send(session, { type: "START_GAME", player: "p1" });
    while (phaseOf(session.state.world) === "setup.threat") send(session, { type: "FLIP_OPENING_THREAT", player: "p1" });
    send(session, { type: "CONFIRM_EVENTS", player: "p1" });
    expect(phaseOf(session.state.world)).toBe("setup.aliases");
    const claim = { type: "CHOOSE_ALIAS", player: "p2", temporary: "research-assistant" } as const;
    send(session, claim);
    expect(session.dispatch({ ...claim, player: "p1" }).ok).toBe(false);
    send(session, { ...claim, temporary: null });
    send(session, { ...claim, player: "p1" });
    expect(phaseOf(session.state.world)).toBe("setup.aliases");
    send(session, { ...claim, temporary: "clinic-planner" });
    const view = viewFor(session.state.world, "p1");
    expect(view.phase).toBe("playing.surveillance");
    expect(view.game!.players["seat-1"].tempAlias).toBe("research-assistant");
    expect(view.game!.players["seat-2"].tempAlias).toBe("clinic-planner");
  });

  test("an assessment accepts exactly one valid answer for each pending question and no other fields", () => {
    const session = createMilestoneScenario("january-forge", { playerCount: 2 });
    send(session, optionsFor(session.state.world, "p1").find(o => o.command.type === "DECIDE")!.command);
    const answers = { 1: "AGREE", 2: "DISAGREE", 3: "AGREE" } as const;
    const command = { type: "DECIDE", player: "p2", answer: { t: "psych-questions", answers } } as const;
    const world = session.state.world;
    for (const invalid of [
      null, undefined, [null, "AGREE", "DISAGREE", "AGREE"], { ...answers, 4: "AGREE" },
      { 1: "AGREE", 2: "DISAGREE" }, { ...answers, 3: 1 },
    ]) {
      expect(reject(world, { ...command, answer: { ...command.answer, answers: invalid as typeof answers } })).not.toBeNull();
    }
    const extra = { ...command.answer, other: true };
    expect(reject(world, { ...command, answer: extra })).not.toBeNull();
    send(session, command);
    expect(session.state.world.campaign.psychAnswers).toEqual(answers);
  });

  test("a campaign draws its first player only after the last starting alias, even across a save", () => {
    const session = createMilestoneScenario("january-forge", { playerCount: 2 });
    for (const type of ["create-aliases", "psych-questions"]) {
      const answer = optionsFor(session.state.world, "p1").find(o => o.command.type === "DECIDE" && o.command.answer.t === type)!;
      send(session, answer.command);
    }
    while (phaseOf(session.state.world) === "setup.threat") send(session, { type: "FLIP_OPENING_THREAT", player: "p1" });
    const world = toSave(session).world;
    world.campaign.passports.black.aliases.allied.burned = true;
    world.campaign.passports.green.aliases.allied.burned = true;
    const deal = createGameSession({ world });
    send(deal, { type: "CONFIRM_EVENTS", player: "p1" });
    const before = deal.state.world.campaign.rng;
    send(deal, { type: "CHOOSE_ALIAS", player: "p2", temporary: "clinic-planner" });
    expect(deal.state.world.campaign.rng).toEqual(before);
    const invalid = toSave(deal);
    invalid.world.game!.aliasesChosen = [...invalid.world.game!.seats];
    expect(() => parseSave(invalid)).toThrow();
    const resume = createGameSession({ world: parseSave(toSave(deal)).world });
    send(resume, { type: "CHOOSE_ALIAS", player: "p1", temporary: "research-assistant" });
    expect(phaseOf(resume.state.world)).toBe("playing.surveillance");
    expect(resume.state.world.campaign.rng).not.toEqual(before);
  });

  test("a saved first player stays private until the last alias is chosen", () => {
    const save = toSave(createMilestoneScenario("april-play", { playerCount: 3, seed: 42 }));
    const game = save.world.game!;
    save.world.stack = stackForPhase("setup.aliases");
    game.aliasesChosen = ["seat-1", "seat-2"];
    save.world.campaign.passports.green.aliases.allied.assets.push({
      id: "shortwave-radio", city: null, boxesChecked: 0, dead: false,
    });

    const visible = () => viewFor(parseSave(save).world, "p3").game!;
    game.active = "seat-1";
    const projected = visible();
    game.active = "seat-2";
    expect(visible().objectives).toEqual(projected.objectives);
    expect(visible().active).toBe(projected.active);
  });

  test("one seat cannot permanently skip training before the table can start", () => {
    const session = createGameSession({ seed: 42 });
    const begin = { type: "BEGIN_JANUARY", player: "p1" } as const;
    send(session, { type: "JOIN", player: "p1", name: "Jo" });
    expect(session.dispatch(begin).ok).toBe(false);
    send(session, { type: "JOIN", player: "p2", name: "Kit" });
    send(session, begin);
    expect(session.state.world.campaign.month).toBe(1);
  });

  test("a failed Acquire flips the training target but leaves it under the objective", () => {
    const before = toSave(createMilestoneScenario("prologue-play", { seed: 42, playerCount: 3 })).world;
    const game = before.game!;
    const target = game.objectives.find(o => o.kind === "unknown-city")!;
    game.teams["soviet-1"]!.city = "east-berlin";
    const session = createGameSession({ world: before });
    send(session, { type: "ACTION", player: "p1", action: { a: "acquire-targets", objective: target.id } });
    const view = viewFor(session.state.world, "p2").game!;
    expect(view.objectives.find(o => o.id === target.id)).toMatchObject({ status: "failed", targetRevealed: true });
    expect(view.playerDiscard.map(card => card.id)).not.toContain(target.hiddenCardId);
  });

  test("both Escalations stay out of the Player discard until the second one resolves", () => {
    const initial = stagePhase(startPlayingGame().state.world, "playing.draw");
    const game = initial.game!;
    const player = initial.table.seats.find((s) => s.seat === game.active)!.player;
    const pair = game.playerDeck.filter((id) => game.playerCards[id]!.kind === "escalation").slice(0, 2);
    game.playerDeck = [...pair, ...game.playerDeck.filter((id) => !pair.includes(id))];
    const session = createGameSession({ world: initial });
    send(session, { type: "DRAW_PLAYER_CARDS", player });
    const discarded = () => viewFor(session.state.world, player).game!.playerDiscard
      .filter(({ id }) => pair.includes(id)).map(({ id }) => id);
    for (let step = 0; step < 6; step++) {
      expect(discarded()).toEqual([]);
      send(session, { type: "DECIDE", player, answer: { t: "escalation" } });
    }
    expect(discarded()).toEqual(pair);
  });

  test("after a save and seat change, the second reveal resolves the pair in the same order as a single draw", () => {
    const initial = stagePhase(startPlayingGame().state.world, "playing.draw");
    const game = initial.game!;
    const escalation = game.playerDeck.find((id) => game.playerCards[id]!.kind === "escalation")!;
    game.playerDeck.splice(game.playerDeck.indexOf(escalation), 1);
    game.playerDeck.unshift(escalation);
    const split = createGameSession({ world: initial });
    const player = initial.table.seats.find((s) => s.seat === game.active)!.player;
    const first = { type: "DRAW_PLAYER_CARDS", player, reveal: 1 } as const;
    send(split, first);
    const mid = split.state.world;
    expect(viewFor(mid, "p2").game?.firstDraw?.id).toBe(escalation);
    expect(phaseOf(mid)).toBe("playing.draw");
    expect(topDecision(mid)).toBeNull();
    expect(reject(mid, first)).not.toBeNull();
    expect(violations(mid)).toEqual([]);
    const resumed = createGameSession({ world: parseSave(JSON.parse(JSON.stringify(toSave(split)))).world });
    send(resumed, { type: "TAKE_SEAT", player: "relief", seat: game.active, name: "Relief" });
    send(resumed, { ...first, player: "relief", reveal: 2 });
    const together = createGameSession({ world: initial });
    send(together, { type: "DRAW_PLAYER_CARDS", player });
    const result = resumed.state.world;
    expect(result.stack).toEqual(together.state.world.stack);
    expect(result.game?.players).toEqual(together.state.world.game?.players);
    expect(result.game?.playerDeck).toEqual(together.state.world.game?.playerDeck);
    expect(result.game?.playerDiscard).toEqual(together.state.world.game?.playerDiscard);
    expect(result.game?.firstDraw).toBeUndefined();
    expect(violations(result)).toEqual([]);
  });

  test("a multi-city incident wave draws only one bottom threat card and uses the shared token supply", () => {
    const session = startPlayingGame(11);
    const world = structuredClone(session.state.world);
    const game = world.game!;
    const tokensBefore = game.supplies.incidentOutbreakTokens;
    const deckBefore = game.threatDeck.length;

    resolveIncidentWave(world, ["paris", "london"]);

    expect(game.locations.paris.incidents).toBe(1);
    expect(game.locations.london.incidents).toBe(1);
    expect(game.supplies.incidentOutbreakTokens).toBe(tokensBefore - 2);
    expect(game.threatDeck.length).toBe(deckBefore - 1);
    expect(game.gameEndArea.length).toBe(1);
    expect(violations(world)).toEqual([]);
  });

  test("an Incident costs cover before its bottom card, even when a later wave ends the mission", () => {
    const world = stagePhase(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 }).state.world, "playing.threat");
    const game = world.game!;
    const seat = game.active;
    const player = world.table.seats.find(s => s.seat === seat)!.player;
    game.threatsLeft = 2;
    game.players[seat].location = "lagos";
    game.supplies.agents -= 3 - game.locations.lagos.agents;
    game.locations.lagos.agents = 3;
    game.locations.sydney.incidents = 5;
    game.supplies.incidentOutbreakTokens -= 5;
    const take = (city: string) => game.threatDeck.splice(game.threatDeck.findIndex(c => c.city === city), 1)[0]!;
    game.threatDeck.unshift(take("lagos"));
    game.threatDeck.push(take("santiago"), take("rome"));
    const alias = activeAliasOf(world, seat)!;
    alias.coverTrack[0] = "empty";
    alias.coverTrack[1] = "liability";
    const session = createGameSession({ world });
    send(session, { type: "DRAW_THREAT", player });
    const pending = session.state.world;
    expect(activeAliasOf(pending, seat)!.coverScratched).toBe(2);
    expect(pending.game!.locations.lagos.incidents).toBe(2);
    expect(pending.game!.threatDeck.at(-1)?.city).toBe("santiago");
    expect(pending.game!.outcome).toBeNull();
    expect(topDecision(pending)).toMatchObject({ t: "choose-liability", seat, region: "africa" });

    const resumed = createGameSession({ world: parseSave(toSave(pending)).world });
    const choice = optionsFor(resumed.state.world, player, 0).find(o => o.category === "decision")!.command;
    send(resumed, choice);
    const final = resumed.state.world;
    expect(final.game!.outcome?.ended).toBe(true);
    expect(final.game!.locations.lagos.incidents).toBe(2);
    expect(activeAliasOf(final, seat)!.coverScratched).toBe(2);
    expect(activeAliasOf(final, seat)!.liabilities).toHaveLength(1);
    expect(violations(final)).toEqual([]);
  });

  test("an opening save must have enough City threats to finish all nine flips", () => {
    const session = createSeatedCampaign(3, 42);
    send(session, { type: "START_GAME", player: "p1" });
    send(session, { type: "FLIP_OPENING_THREAT", player: "p1" });
    const save = toSave(session);
    expect(parseSave(save).world.game!.openingThreatsLeft).toBe(8);
    const game = save.world.game!;
    const short = structuredClone(save);
    short.world.game!.threatDeck.length = 7;
    short.world.game!.threatStrataSizes = [7];
    expect(() => parseSave(short)).toThrow();
    game.threatDeck[0] = { id: "inf-bogota", kind: "infection", infectionId: "inf-bogota", city: "bogota", startingIntensity: 0 };
    expect(() => parseSave(save)).toThrow();
  });

  test("a save can resume one Incident wave only while its cover decision is still pending", () => {
    const world = stagePhase(createMilestoneScenario("prologue-play", { playerCount: 2, seed: 42 }).state.world, "playing.threat");
    const game = world.game!;
    game.threatsLeft = 2;
    const city = game.threatDeck[0]!.city;
    game.supplies.agents -= 3 - game.locations[city].agents;
    game.locations[city].agents = 3;
    for (const seat of game.seats) game.players[seat].location = city;
    const session = createGameSession({ world });
    send(session, { type: "DRAW_THREAT", player: "p1" });
    const resumed = createGameSession(parseSave(toSave(session)));
    send(resumed, { type: "DECIDE", player: "p1", answer: { t: "discard-card", card: game.players["seat-1"].hand[0]! } });
    const pending = toSave(resumed);
    const wave = pending.world.stack.find(f => f.t === "incident-wave")!;
    const bare = structuredClone(pending);
    bare.world.stack.pop();
    const duplicate = structuredClone(pending);
    duplicate.world.stack.splice(-1, 0, wave);
    const stranded = structuredClone(pending);
    stranded.world.stack.splice(-3, 2, wave, pending.world.stack.at(-3)!);
    for (const invalid of [bare, duplicate, stranded]) expect(() => parseSave(invalid)).toThrow();

    const empty = structuredClone(pending);
    const last = empty.world.game!;
    last.threatDiscard.push(...last.threatDeck.splice(0));
    last.threatStrataSizes = [];
    for (const save of [pending, empty]) {
      const table = createGameSession({ save });
      send(table, { type: "DECIDE", player: "p2", answer: { t: "discard-card", card: game.players["seat-2"].hand[0]! } });
      const stale = toSave(table);
      stale.world.stack = save.world.stack;
      expect(() => parseSave(stale)).toThrow();
    }
  });

  test("chain-reaction outbreaks do not cause a city to outbreak twice from one infection card", () => {
    const session = startPlayingGame(12);
    const world = structuredClone(session.state.world);
    world.campaign.diseaseCubeSupplyMax = 16;
    const game = world.game!;
    game.supplies.diseaseCubes = 10;
    game.locations.paris.diseaseCubes = 3;
    game.locations.london.diseaseCubes = 3;

    resolveDiseaseInfection(world, "paris");

    expect(game.locations.paris.outbreaks).toBe(1);
    expect(game.locations.london.outbreaks).toBe(1);
    expect(game.supplies.incidentOutbreakTokens).toBe(5);
    expect(violations(world)).toEqual([]);
  });

  test("Rule R lets one card satisfy keypad, region, and affiliation symbols while Portable Computing Device allows +-1 keypads", () => {
    const session = startPlayingGame(13);
    const world = structuredClone(session.state.world);
    const game = world.game!;
    const moscowId = "city:moscow";
    const moscowKeypad = pack.cityById.moscow.keypad;
    game.players["seat-1"].hand = [moscowId];

    const symbols: SecuritySymbol[] = [
      { kind: "region", region: "europe" },
      { kind: "affiliation", affiliation: "soviet" },
    ];
    expect(canSatisfySecurityTokens(world, "seat-1", symbols, [moscowId])).toBe(false);

    world.campaign.rules.push("R");
    expect(canSatisfySecurityTokens(world, "seat-1", symbols, [moscowId])).toBe(true);

    const nearKeypad: SecuritySymbol[] = [{ kind: "keypad", value: moscowKeypad - 1 }];
    expect(canSatisfySecurityTokens(world, "seat-1", nearKeypad, [moscowId])).toBe(false);

    world.campaign.passports.black.aliases.allied.created = true;
    world.campaign.passports.black.aliases.allied.assets.push({
      id: "portable-computing-device",
      city: null,
      dead: false,
      boxesChecked: 0,
    });
    game.players["seat-1"].passport = "black";
    game.players["seat-1"].activeAlias = "allied";
    game.players["seat-1"].tempAlias = null;
    expect(canSatisfySecurityTokens(world, "seat-1", nearKeypad, [moscowId])).toBe(true);
  });

  test("Symptom cards count toward hand limit, cannot be discarded, and never soft-lock a player holding only Symptoms", () => {
    const session = startPlayingGame(14);
    const world = stagePhase(session.state.world, "playing.actions");
    world.campaign.rules.push("H");
    const game = world.game!;
    game.supplies.symptoms = [
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
      "L",
    ];
    game.players["seat-1"].hand = ["city:paris"];
    for (let i = 0; i < 7; i++) giveSymptomCard(world, "seat-1");
    expect(game.players["seat-1"].hand.length).toBe(8);
    expect(seatsOverHandLimit(world)).toEqual(["seat-1"]);

    ensureHandLimitDecisions(world);
    const symptomId = game.players["seat-1"].hand.find((id) => id.startsWith("symptom-"))!;
    expect(
      reject(world, {
        type: "DECIDE",
        player: "p1",
        answer: { t: "hand-limit", card: symptomId },
      }),
    ).not.toBeNull();

    // If holding 8 Symptoms and 0 other cards, seatsOverHandLimit does not soft-lock
    game.players["seat-1"].hand = game.players["seat-1"].hand.filter((id) => id !== "city:paris");
    giveSymptomCard(world, "seat-1");
    expect(game.players["seat-1"].hand.length).toBe(8);
    expect(seatsOverHandLimit(world)).toEqual([]);
  });

  test("Escalation pauses at Intensify so Counter-Intelligence can move a card to the Game End area before reshuffling", () => {
    const session = startPlayingGame(15);
    const staged = stagePhase(session.state.world, "playing.draw");
    const g = staged.game!;
    g.active = "seat-1";
    const ciId = "event:counter-intelligence";
    g.playerCards[ciId] = { id: ciId, kind: "event", event: "counter-intelligence" };
    g.playerDeck = g.playerDeck.filter((id) => id !== ciId);
    g.playerDiscard = g.playerDiscard.filter((id) => id !== ciId);
    for (const s of g.seats) {
      g.players[s].hand = g.players[s].hand.filter((id) => id !== ciId);
    }
    g.players["seat-2"].hand.push(ciId);
    const escId = g.playerDeck.find((id) => g.playerCards[id]?.kind === "escalation")!;
    g.playerDeck = [escId, ...g.playerDeck.filter((id) => id !== escId)];

    const resumed = createGameSession({ world: staged });
    send(resumed, { type: "DRAW_PLAYER_CARDS", player: "p1" });
    expect(topDecision(resumed.state.world)).toMatchObject({
      t: "escalation",
      step: "increase",
    });

    send(resumed, { type: "DECIDE", player: "p1", answer: { t: "escalation" } });
    expect(topDecision(resumed.state.world)).toMatchObject({
      t: "escalation",
      step: "add-agents",
    });

    send(resumed, { type: "DECIDE", player: "p1", answer: { t: "escalation" } });
    const atIntensify = resumed.state.world.game!;
    expect(topDecision(resumed.state.world)).toMatchObject({ t: "escalation", step: "intensify" });
    const targetCard = atIntensify.threatDiscard[atIntensify.threatDiscard.length - 1]!;

    send(resumed, {
      type: "PLAY",
      player: "p2",
      play: { e: "counter-intelligence", threatCardId: targetCard.id },
    });

    const afterCI = resumed.state.world.game!;
    expect(afterCI.gameEndArea.some((t) => t.id === targetCard.id)).toBe(true);
    expect(afterCI.threatDiscard.some((t) => t.id === targetCard.id)).toBe(false);
    expect(violations(resumed.state.world)).toEqual([]);
  });

  test("full campaign runs cleanly from Prologue through December on both CIA and Sabik branches across 2, 3, and 4 players", () => {
    const configs: { players: 2 | 3 | 4; branch: "decline" | "accept"; seed: number }[] = [
      { players: 2, branch: "decline", seed: 101 },
      { players: 3, branch: "accept", seed: 202 },
      { players: 4, branch: "decline", seed: 303 },
    ];

    for (const cfg of configs) {
      const session = createSeatedCampaign(cfg.players, cfg.seed);
      const afterPrologue = advanceThroughMonth(session, { sabikChoice: cfg.branch });
      expect(afterPrologue).toBe("lobby");
      expect(violations(session.state.world)).toEqual([]);

      send(session, { type: "BEGIN_JANUARY", player: "p1" });
      expect(session.state.world.campaign.month).toBe(1);

      let gamesPlayed = 0;
      while (phaseOf(session.state.world) !== "finished") {
        advanceThroughMonth(session, { sabikChoice: cfg.branch });
        gamesPlayed += 1;
        const w = session.state.world;
        expect(violations(w)).toEqual([]);
        if (gamesPlayed > 25) throw new Error("Campaign failed to terminate within 25 games");
      }

      const finalWorld = session.state.world;
      expect(finalWorld.campaign.branch).toBe(cfg.branch === "accept" ? "sabik" : "cia");
      expect(finalWorld.campaign.finalScore).not.toBeNull();
      expect(finalWorld.campaign.endingDebriefs.length).toBeGreaterThan(0);
      expect(finalWorld.campaign.readings.length).toBeGreaterThan(60);
      expect(violations(finalWorld)).toEqual([]);
    }
  });

  test("recorded commands replay deterministically and patch frames reconstruct the exact world state", () => {
    const session = createSeatedCampaign(3, 555);
    const rec = createRecording(toSave(session));
    const commands = [
      { type: "START_GAME" as const, player: "p1" },
      ...Array.from({ length: 9 }, () => ({ type: "FLIP_OPENING_THREAT" as const, player: "p1" })),
      { type: "CONFIRM_EVENTS" as const, player: "p1" },
    ];
    for (const command of commands) {
      const worldBefore = session.state.world;
      send(session, command);
      recordGameStep(rec, worldBefore, session.state.world, command);
    }

    const frames = recordingFrames(rec);
    expect(frames).toHaveLength(commands.length + 1);
    expect(frames.at(-1)).toEqual(session.state.world);

    const replayed = replayRecording(rec);
    expect(replayed.phase).toBe(phaseOf(session.state.world));
    expect(replayed.world).toEqual(session.state.world);
  });

  test("parseSave migrates legacy v1 saves cleanly onto the Effect Stack", () => {
    const session = startPlayingGame(556);
    const w = structuredClone(session.state.world);
    const legacyRaw = {
      version: 1,
      phase: "playing.actions",
      world: {
        campaign: w.campaign,
        table: { ...w.table, ready: {} },
        game: {
          ...w.game!,
          surveillanceChecked: true,
          cardsDrawn: false,
          queuedEscalations: 0,
          hassledChecked: false,
          coverQueue: [],
          pending: [{ t: "hand-limit", seat: "seat-1" }],
          endedVotes: [],
          postgameResolved: false,
        },
      },
    };
    const migrated = parseSave(legacyRaw);
    expect(migrated.version).toBe(2);
    expect(phaseOf(migrated.world)).toBe("playing.actions");
    expect(topDecision(migrated.world)).toEqual({ t: "hand-limit", seat: "seat-1" });
    expect("pending" in (migrated.world.game as Record<string, unknown>)).toBe(false);
  });

  test("drawTwoPlayerCards resolves Satellite cards before Escalation cards (Rule W)", () => {
    const session = startPlayingGame(16);
    const world = structuredClone(session.state.world);
    world.campaign.rules.push("D", "W");
    const game = world.game!;
    game.supplies.satellites = 5;
    game.playerCards["satellite:europe"] = { id: "satellite:europe", kind: "satellite", region: "europe" };
    const escId = game.playerDeck.find((id) => game.playerCards[id]?.kind === "escalation")!;
    game.playerDeck = [escId, "satellite:europe", ...game.playerDeck.filter((id) => id !== escId)];

    drawTwoPlayerCards(world);

    expect(game.satellites).toContain("europe");
    expect(game.supplies.satellites).toBe(4);
    expect(topDecision(world)).toMatchObject({ t: "escalation", step: "increase" });
    expect(violations(world)).toEqual([]);
  });

  test("completing the final objective preserves its debrief pending decision before ending the game", () => {
    const session = createSeatedCampaign(3, 17);
    send(session, { type: "BEGIN_JANUARY", player: "p1" });
    send(session, { type: "START_GAME", player: "p1" });
    expect(topDecision(session.state.world)?.t).toBe("create-aliases");
    send(session, {
      type: "DECIDE",
      player: "p1",
      answer: {
        t: "create-aliases",
        entries: {
          black: { name: "A", occupation: "research-assistant" },
          green: { name: "B", occupation: "medical-conference-coordinator" },
          pink: { name: "C", occupation: "hospital-administrator" },
          white: { name: "D", occupation: "clinic-planner" },
        },
      },
    });
    expect(topDecision(session.state.world)?.t).toBe("psych-questions");
    send(session, {
      type: "DECIDE",
      player: "p1",
      answer: { t: "psych-questions", answers: { 1: "AGREE", 2: "AGREE", 3: "DISAGREE" } },
    });
    while (phaseOf(session.state.world) === "setup.threat") {
      send(session, { type: "FLIP_OPENING_THREAT", player: "p1" });
    }
    send(session, { type: "CONFIRM_EVENTS", player: "p1" });

    // Stage January with Obj 1 already completed and an active team in Obj 2's hidden Asia city
    const staged = stagePhase(session.state.world, "playing.actions");
    const g = staged.game!;
    g.active = "seat-1";
    g.objectives[0]!.status = "completed";
    const obj2 = g.objectives[1]!;
    obj2.targetRevealed = true;
    const targetCity = (g.playerCards[obj2.hiddenCardId!] as { kind: "city"; city: keyof typeof pack.cityById }).city;
    const aff = pack.cityById[targetCity].affiliation;
    g.teams[`${aff}-1`]!.city = targetCity;

    const resumed = createGameSession({ world: staged });
    send(resumed, {
      type: "ACTION",
      player: "p1",
      action: { a: "acquire-targets", objective: obj2.id },
    });

    // Must still be in playing.actions with file-report [60, 61] pending — NOT prematurely ended!
    expect(phaseOf(resumed.state.world)).toBe("playing.actions");
    expect(topDecision(resumed.state.world)).toMatchObject({
      t: "file-report",
      options: [60, 61],
    });

    send(resumed, { type: "DECIDE", player: "p1", answer: { t: "file-report", chosen: 60 } });
    expect(phaseOf(resumed.state.world)).toBe("over");
    expect(resumed.state.world.campaign.intelFile.some((x) => x.id === "operations/60")).toBe(true);
    expect(violations(resumed.state.world)).toEqual([]);
  });

  test("a mission records whose passport burned even after a temporary takes over", () => {
    const world = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
    const game = world.game!;
    world.campaign.passports.black.aliases.allied.name = "Lynn";
    world.campaign.passports.green.aliases.allied.name = "Alex";
    burnActiveAlias(world, "seat-1");
    burnActiveAlias(world, "seat-2");
    game.players["seat-1"].tempAlias = "clinic-planner";
    game.players["seat-1"].needsTempAlias = false;
    endGameNow(world, "Player deck exhausted");
    const session = createGameSession({ world: stagePhase(world, "over") });
    send(session, { type: "CONTINUE", player: "p1" });

    const save = toSave(session);
    const seats = save.world.campaign.results.at(-1)!.seats;
    expect(seats).toMatchObject([
      { alias: pack.occupationById["clinic-planner"].name, burned: { passport: "black", alias: "Lynn" } },
      { burned: { passport: "green", alias: "Alex" } },
    ]);
    const original = structuredClone(seats);
    for (const seat of seats) delete seat.burned;
    const restored = parseSave(save).world;
    expect(viewFor(restored, "p1").campaign.results.at(-1)!.seats).toEqual(original);
    expect(restored.campaign.results.at(-1)!.seats).toEqual(seats);
    const resumed = createGameSession({ world: restored });
    send(resumed, { type: "FINISH_UPKEEP", player: "p1" });
    send(resumed, { type: "FINISH_UPKEEP", player: "p2" });
    expect(toSave(resumed).world.campaign.results.at(-1)!.seats).toEqual(original);
  });

  test("December holds failed objectives through the briefcase and closes its unspent award", () => {
    const world = toSave(createMilestoneScenario("december-cia", { playerCount: 2, seed: 42 })).world;
    const c = world.campaign;
    c.funding = 9;
    c.openedDoors = c.openedDoors.filter(id => id !== "14" && id !== "19");
    c.readings = c.readings.filter(r => r.ref !== "door/14" && r.ref !== "door/19");
    c.door14State = "unopened";
    endGameNow(world, "Player deck exhausted");
    const session = createGameSession({ world: stagePhase(world, "over") });
    const before = session.state.world;
    send(session, { type: "CONTINUE", player: "p1" });
    const paused = session.state.world;
    expect(buildAnimationCues(before, paused).some(cue => cue.cue === "card-destroyed" && cue.objectives)).toBe(false);

    const resumed = createGameSession({ save: toSave(session) });
    send(resumed, { type: "DECIDE", player: "p1", answer: { t: "door14-briefcase", choice: "open" } });
    const finished = resumed.state.world;
    const cues = buildAnimationCues(paused, finished);
    const closing = cues.findIndex(cue => cue.cue === "reading-modal" && cue.ref === "legacy/12-06");
    const tear = cues.findIndex(cue => cue.cue === "card-destroyed" && cue.objectives);
    const next = cues.findIndex(cue => cue.cue === "reading-modal" && cue.ref === "legacy/12-07");
    expect(closing).toBeGreaterThanOrEqual(0);
    expect(tear).toBeGreaterThan(closing);
    expect(tear).toBeLessThan(next);
    expect(phaseOf(finished)).toBe("finished");
    expect(finished.campaign.funding).toBe(10);
    expect(finished.campaign.openedDoors).toContain("19");
    expect(finished.campaign.door14State).toBe("opened-19");
    expect(finished.game!.upkeep).toBeNull();
    expect(finished.campaign.door19BonusPending).toBe(false);

    const premature = structuredClone(toSave(before));
    premature.world.game!.objectiveRetirement = "legacy";
    expect(() => parseSave(premature)).toThrow();
  });

  test("Resolving a reserved briefcase during upkeep requires everyone to confirm again", () => {
    const save = toSave(createMilestoneScenario("january-postgame", { playerCount: 2, seed: 42 }));
    save.world.campaign.funding = 9;
    const session = createGameSession({ save });
    send(session, { type: "CONTINUE", player: "p1" });
    send(session, { type: "DECIDE", player: "p1", answer: { t: "door14-briefcase", choice: "ignore" } });
    send(session, { type: "FINISH_UPKEEP", player: "p1" });
    for (const choice of ["open", "blow-up"] as const) {
      const resumed = createGameSession({ save: toSave(session) });
      send(resumed, { type: "RESOLVE_DOOR_14", player: "p2", choice });
      expect(resumed.state.world.game!.upkeep!.done).toEqual([]);
      if (choice === "open") {
        send(resumed, { type: "FINISH_UPKEEP", player: "p2" });
        expect(phaseOf(resumed.state.world)).toBe("upkeep");
        send(resumed, { type: "FINISH_UPKEEP", player: "p1" });
        expect(phaseOf(resumed.state.world)).toBe("lobby");
      }
    }
  });

  test("Door 14 triggers when Funding would exceed 10, supporting open (Door 19 +6 budget), blow-up (Door 24), and deferred ignore", () => {
    const session = createSeatedCampaign(3, 18);
    send(session, { type: "BEGIN_JANUARY", player: "p1" });
    const baseSave = toSave(session);
    baseSave.world.campaign.funding = 10;
    const s1 = createGameSession({ save: baseSave });
    send(s1, { type: "START_GAME", player: "p1" });
    send(s1, {
      type: "DECIDE",
      player: "p1",
      answer: {
        t: "create-aliases",
        entries: {
          black: { name: "A", occupation: "research-assistant" },
          green: { name: "B", occupation: "medical-conference-coordinator" },
          pink: { name: "C", occupation: "hospital-administrator" },
          white: { name: "D", occupation: "clinic-planner" },
        },
      },
    });
    send(s1, {
      type: "DECIDE",
      player: "p1",
      answer: { t: "psych-questions", answers: { 1: "AGREE", 2: "AGREE", 3: "DISAGREE" } },
    });
    while (phaseOf(s1.state.world) === "setup.threat") {
      send(s1, { type: "FLIP_OPENING_THREAT", player: "p1" });
    }
    send(s1, { type: "CONFIRM_EVENTS", player: "p1" });

    // Force loss so funding tries to rise from 10 -> 12 -> opens Door 14
    const lostWorld = stagePhase(s1.state.world, "over");
    lostWorld.game!.outcome = { ended: true, reason: "test loss", evaluation: null };
    const overSession = createGameSession({ world: lostWorld });
    send(overSession, { type: "CONTINUE", player: "p1" });
    expect(phaseOf(overSession.state.world)).toBe("postgame");
    expect(overSession.state.world.campaign.openedDoors).toContain("14");
    expect(topDecision(overSession.state.world)?.t).toBe("door14-briefcase");

    // Branch A: ignore now -> resolve later in upkeep via blow-up (Door 24)
    const ignoreSession = createGameSession({ save: toSave(overSession) });
    send(ignoreSession, {
      type: "DECIDE",
      player: "p1",
      answer: { t: "door14-briefcase", choice: "ignore" },
    });
    expect(phaseOf(ignoreSession.state.world)).toBe("upkeep");
    expect(ignoreSession.state.world.campaign.door14State).toBe("ignored");
    send(ignoreSession, { type: "RESOLVE_DOOR_14", player: "p1", choice: "blow-up" });
    expect(ignoreSession.state.world.campaign.openedDoors).toContain("24");
    expect(topDecision(ignoreSession.state.world)).toMatchObject({
      t: "place-counter-surveillance",
      remaining: 6,
    });

    // Branch B: open now -> Door 19 immediately adds +6 budgetary units to THIS game's Spend Budget
    send(overSession, {
      type: "DECIDE",
      player: "p1",
      answer: { t: "door14-briefcase", choice: "open" },
    });
    expect(overSession.state.world.campaign.openedDoors).toContain("19");
    expect(phaseOf(overSession.state.world)).toBe("upkeep");
    expect(overSession.state.world.game!.upkeep!.budget).toBe(9);
    expect(overSession.state.world.campaign.door19BonusPending).toBe(false);
    expect(violations(overSession.state.world)).toEqual([]);
  });

  test("A hatchway accepts every hand selection totaling at least ten, even after an exact payment is ready", () => {
    const world = stagePhase(startPlayingGame().state.world, "playing.actions");
    world.campaign.rules.push("U");
    world.campaign.availableTunnels = 1;
    const game = world.game!;
    game.active = "seat-1";
    game.actionsLeft = 1;
    game.infiltrationSites.pearl = { site: "pearl", tokens: [] };
    const player = game.players[game.active];
    player.infiltration = { site: "pearl", room: "pearl-gatehouse" };
    player.hand = ["city:novosibirsk", "city:buenos-aires", "city:delhi", "city:shanghai"];

    const offer = viewFor(world, "p1").options.find(({ command }) =>
      command.type === "ACTION" && command.action.a === "unlock-hatchway")!;
    const exact = siteSelection(offer, ["city:buenos-aires", "city:novosibirsk"]);
    expect(exact.available).toContain("city:delhi");
    for (let mask = 0; mask < 2 ** player.hand.length; mask++) {
      const cards = player.hand.filter((_, i) => mask & (1 << i));
      const command = { type: "ACTION", player: "p1", action: { a: "unlock-hatchway", edgeId: "p-h1", cards } } as const;
      expect(siteSelection(offer, cards.toReversed()).item?.command).toEqual(reject(world, command) ? undefined : command);
    }
  });

  test("PEARL Compound infiltration opens doors, triggers Loading Dock (Debrief 105), unlocks hatchways (sum>=10), and shifts pawn out on Mop Up", () => {
    const session = createSeatedCampaign(3, 19);
    send(session, { type: "BEGIN_JANUARY", player: "p1" });
    const c = structuredClone(session.state.world.campaign);
    c.month = 11;
    c.rules.push("E", "H", "J", "L", "M", "P", "Q", "R", "S", "U", "V");
    c.openedBoxes.push("0001", "0002", "0003", "0006", "0007");
    c.openedDoors.push("42", "47");
    c.availableTunnels = 5;
    c.pearlOpenedDoors = [1];
    c.passports.black.aliases.soviet.created = true;
    c.passports.black.aliases.soviet.name = "Orlov";
    c.passports.black.aliases.soviet.occupation = "street-cleaner";
    c.passports.black.aliases.soviet.specialization = "deep-cover";

    const base = startPlayingGame(20);
    const staged = stagePhase(base.state.world, "playing.actions");
    staged.campaign = c;
    const g = staged.game!;
    g.active = "seat-1";
    g.actionsLeft = 4;
    g.supplies.actionTokens = 12;
    g.supplies.symptoms = [...pack.symptomNames];
    g.players["seat-1"].passport = "black";
    g.players["seat-1"].activeAlias = "soviet";
    g.players["seat-1"].tempAlias = null;
    g.players["seat-1"].location = "novosibirsk";

    const highCards = pack.cities.filter((ct) => ct.keypad >= 6).slice(0, 3);
    const handIds = highCards.map((ct) => `city:${ct.id}`);
    for (const id of handIds) {
      g.playerDeck = g.playerDeck.filter((x) => x !== id);
      g.playerDiscard = g.playerDiscard.filter((x) => x !== id);
      for (const s of g.seats) g.players[s].hand = g.players[s].hand.filter((x) => x !== id);
    }
    g.players["seat-1"].hand = [...handIds];
    g.infiltrationSites.pearl = {
      site: "pearl",
      tokens: pack.sites.pearl.edges.flatMap((e) =>
        Array.from({ length: e.securitySlots }, (_, slotIndex) => ({
          id: `pearl:${e.id}:${slotIndex}`,
          edgeId: e.id,
          slotIndex,
          symbol: { kind: "affiliation" as const, affiliation: highCards[0]!.affiliation },
          revealed: false,
        })),
      ),
    };

    const pearlSession = createGameSession({ world: staged });
    send(pearlSession, {
      type: "ACTION",
      player: "p1",
      action: { a: "enter-infiltration", site: "pearl" },
    });
    expect(pearlSession.state.world.game!.players["seat-1"].infiltration).toEqual({
      site: "pearl",
      room: "pearl-entrance",
    });

    // Infiltrate Entrance -> Gatehouse (opens Door 2!)
    send(pearlSession, {
      type: "ACTION",
      player: "p1",
      action: { a: "infiltrate", to: "pearl-gatehouse", revealCards: [handIds[0]!, handIds[1]!] },
    });
    expect(pearlSession.state.world.campaign.pearlOpenedDoors).toContain(2);

    // Unlock hatchway p-h1 (Gatehouse <-> Monitoring Room) using cards with keypad sum >= 10
    send(pearlSession, {
      type: "ACTION",
      player: "p1",
      action: { a: "unlock-hatchway", edgeId: "p-h1", cards: [handIds[0]!, handIds[1]!] },
    });
    expect(pearlSession.state.world.campaign.pearlTunnels).toContain("p-h1");
    expect(pearlSession.state.world.campaign.availableTunnels).toBe(4);
    const hidden = pack.roomById["pearl-monitoring-room"];
    for (const viewer of ["p1", "p2", "spectator"]) {
      const wire = JSON.stringify(viewFor(pearlSession.state.world, viewer));
      expect(wire).not.toContain(hidden.name);
      expect(wire).not.toContain(hidden.text);
    }

    // Infiltrate through tunnel p-h1 revealing 1 City card
    send(pearlSession, {
      type: "ACTION",
      player: "p1",
      action: { a: "infiltrate", to: "pearl-monitoring-room", revealCards: [handIds[2]!] },
    });
    expect(pearlSession.state.world.game!.players["seat-1"].infiltration?.room).toBe(
      "pearl-monitoring-room",
    );
    expect(topDecision(pearlSession.state.world)?.t).toBe("reveal-pearl-tokens");
    for (let k = 0; k < 2; k++) {
      const tok = pearlSession.state.world.game!.infiltrationSites.pearl!.tokens.find(
        (t) => !t.revealed,
      )!;
      send(pearlSession, {
        type: "DECIDE",
        player: "p1",
        answer: { t: "reveal-pearl-tokens", tokenId: tok.id },
      });
    }

    // End actions -> Mop Up shifts pawn out of PEARL back to Novosibirsk (Rule V)!
    send(pearlSession, { type: "END_ACTIONS", player: "p1" });
    expect(pearlSession.state.world.game!.players["seat-1"].infiltration).toBeNull();
    expect(pearlSession.state.world.game!.players["seat-1"].location).toBe("novosibirsk");
    expect(violations(pearlSession.state.world)).toEqual([]);
  });

  test("The group can decline the free Infrared Goggles even with room for the asset", () => {
    const world = toSave(createMilestoneScenario("january-play")).world;
    pushDecision(world, { t: "free-infrared-goggles" });
    const offers = optionsFor(world, "p1").flatMap(({ command }) =>
      command.type === "DECIDE" && command.answer.t === "free-infrared-goggles" ? [command] : []);
    expect(offers.some(c => c.answer.t === "free-infrared-goggles" && !c.answer.skip)).toBe(true);
    const decline = offers.find(c => c.answer.t === "free-infrared-goggles" && c.answer.skip);
    expect(decline).toBeDefined();
    const session = createGameSession({ world });
    send(session, decline!);
    expect(topDecision(session.state.world)).toBeNull();
    expect(session.state.world.campaign.passports).toEqual(world.campaign.passports);
  });

  test("The November setup checkpoint is mandatory even though the October reward can be declined", () => {
    const world = toSave(startPlayingGame()).world;
    pushDecision(world, { t: "place-free-checkpoint", seat: world.game!.seats[0]!, source: "Legacy sealed-11-04 (Sabik's Australian Contact)" });
    const skip = { type: "DECIDE", player: "p1", answer: { t: "place-free-checkpoint", skip: true } } as const;
    expect(optionsFor(world, "p1").some(o => o.command.type === "DECIDE" && o.command.answer.t === "place-free-checkpoint" && o.command.answer.skip)).toBe(false);
    expect(reject(world, skip)).not.toBeNull();
  });

  test("The completing player may decline the March removal or October checkpoint, but must remove agents in July", () => {
    for (const number of [114, 180, 141]) {
      const world = toSave(createMilestoneScenario(number === 180 ? "october-play" : "march-medusa", { playerCount: 3, seed: 42 })).world;
      readDebrief(world, number);
      const answer = number === 180
        ? { t: "place-free-checkpoint", skip: true } as const
        : { t: "remove-agents-board", skip: true } as const;
      const player = world.table.seats.find(s => s.seat === world.game!.active)!.player;
      const decline = { type: "DECIDE", player, answer } as const;
      const offered = optionsFor(world, player).some(({ command }) => command.type === "DECIDE"
        && command.answer.t === answer.t && "skip" in command.answer && command.answer.skip);
      expect(offered).toBe(number !== 141);
      const session = createGameSession({ world });
      expect(session.dispatch(decline).ok).toBe(number !== 141);
      expect(topDecision(session.state.world) !== null).toBe(number === 141);
      expect(session.state.world.game!.checkpoints).toEqual(world.game!.checkpoints);
      expect(session.state.world.game!.supplies).toEqual(world.game!.supplies);
    }
  });

  test("A debrief allows zero or partial PEARL reveals while the Monitoring Room requires both", () => {
    const stop = { t: "reveal-pearl-tokens", tokenId: null } as const;
    const december = toSave(createMilestoneScenario("december-cia")).world;
    for (const number of [101, 164]) {
      const world = number === 101 ? toSave(createMilestoneScenario("october-play")).world : structuredClone(december);
      const game = world.game!;
      const player = world.table.seats.find(s => s.seat === game.active)!.player;
      readDebrief(world, number);
      const session = createGameSession({ world });
      const done = { type: "DECIDE", player, answer: stop } as const;
      expect(optionsFor(world, player).some(({ command }) => command.type === "DECIDE" &&
        command.answer.t === stop.t && command.answer.tokenId === null)).toBe(true);
      const token = game.infiltrationSites.pearl!.tokens.find(t => !t.revealed)!;
      send(session, { type: "DECIDE", player, answer: { t: "reveal-pearl-tokens", tokenId: token.id } });
      send(session, done);
      expect(topDecision(session.state.world)).toBeNull();
      expect(session.state.world.game!.infiltrationSites.pearl!.tokens.filter(t => t.revealed).map(t => t.id)).toEqual([token.id]);
    }
    const active = december.game!.active;
    enterInfiltrationRoom(december, active, "pearl", "pearl-monitoring-room");
    const player = december.table.seats.find(s => s.seat === active)!.player;
    expect(reject(december, { type: "DECIDE", player, answer: stop })).not.toBeNull();
  });

  test("Restrictions block actions until ignored with Help from Sabik or removed with Undocumented Actions", () => {
    const base = startPlayingGame(21);
    const staged = stagePhase(base.state.world, "playing.actions");
    const g = staged.game!;
    g.active = "seat-1";
    g.activeRestrictions = ["erratic"];
    staged.campaign.helpFromSabikBoxesLeft = 3;
    const uaId = "event:undocumented-actions";
    g.playerCards[uaId] = { id: uaId, kind: "event", event: "undocumented-actions" };
    g.players["seat-1"].hand = ["city:paris", uaId];

    const s = createGameSession({ world: staged });
    const shareCmd = {
      type: "ACTION" as const,
      player: "p1",
      action: {
        a: "share-intel" as const,
        target: "seat-2" as const,
        card: "city:paris",
        direction: "give" as const,
      },
    };
    expect(s.check(shareCmd)).toContain("Erratic");

    send(s, { type: "ACTION", player: "p1", action: { a: "use-help-from-sabik", restriction: "erratic" } });
    expect(s.state.world.campaign.helpFromSabikBoxesLeft).toBe(2);
    expect(s.check(shareCmd)).toBeNull();

    send(s, { type: "PLAY", player: "p1", play: { e: "undocumented-actions", restriction: "erratic" } });
    expect(s.state.world.game!.activeRestrictions).toEqual([]);
    expect(violations(s.state.world)).toEqual([]);
  });

  test("The new seat holder can undo consecutive moves without returning control to the previous player", () => {
    const session = createMilestoneScenario("january-play", { playerCount: 2, seed: 42 });
    const { seat, player } = session.state.world.table.seats.find(s => s.seat === session.state.world.game!.active)!;
    for (const to of ["new-york", "toronto"] as const) {
      send(session, { type: "ACTION", player, action: { a: "drive", to } });
    }
    const replacement = { seat, player: "relief", name: "Relief" };
    send(session, { type: "TAKE_SEAT", ...replacement });
    for (const city of ["new-york", "washington"] as const) {
      expect(session.dispatch({ type: "UNDO", player }).ok).toBe(false);
      send(session, { type: "UNDO", player: replacement.player });
      expect(session.state.world.game!.players[seat].location).toBe(city);
      expect(session.state.world.table.seats).toContainEqual(replacement);
    }
  });

  test("Help from Sabik undoes immediately until its final use destroys the card and requires a table undo vote", () => {
    const world = stagePhase(startPlayingGame(21).state.world, "playing.actions");
    world.campaign.helpFromSabikBoxesLeft = 2;
    world.game!.activeRestrictions = ["erratic", "evasive"];
    const player = world.table.seats.find((s) => s.seat === world.game!.active)!.player;
    const others = world.table.seats.filter((s) => s.player !== player).map((s) => s.player);
    const session = createGameSession({ world });
    const first = { type: "ACTION", player, action: { a: "use-help-from-sabik", restriction: "erratic" } } as const;
    send(session, first);
    send(session, { type: "UNDO", player });
    expect(session.state.world.campaign.helpFromSabikBoxesLeft).toBe(2);

    send(session, first);
    send(session, { type: "ACTION", player, action: { a: "use-help-from-sabik", restriction: "evasive" } });
    expect(session.state.undo.at(-1)?.reveals).toBe(true);
    send(session, { type: "UNDO", player });
    expect(session.state.world.table.undoVote).not.toBeNull();
    expect(session.state.world.campaign.helpFromSabikBoxesLeft).toBeNull();
    // Refusing keeps the card destroyed; unanimous yes rewinds it.
    send(session, { type: "UNDO_VOTE", player, vote: "yes" });
    for (const [idx, peer] of others.entries()) {
      send(session, { type: "UNDO_VOTE", player: peer, vote: idx === 0 ? "no" : "yes" });
    }
    expect(session.state.world.table.undoVote).toBeNull();
    expect(session.state.world.campaign.helpFromSabikBoxesLeft).toBeNull();

    send(session, { type: "UNDO", player });
    send(session, { type: "UNDO_VOTE", player, vote: "yes" });
    for (const peer of others) {
      send(session, { type: "UNDO_VOTE", player: peer, vote: "yes" });
    }
    expect(session.state.world.table.undoVote).toBeNull();
    expect(session.state.world.campaign.helpFromSabikBoxesLeft).toBe(1);
  });

  test("Active player can undo a teammate's Airlift and chain consecutive undos with their own actions", () => {
    const world = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
    const game = world.game!;
    const activeSeat = game.active;
    const otherSeat = game.seats.find((s) => s !== activeSeat)!;
    const activePlayer = world.table.seats.find((s) => s.seat === activeSeat)!.player;
    const otherPlayer = world.table.seats.find((s) => s.seat === otherSeat)!.player;
    const airliftId = "event:airlift";
    removePlayerDeckCard(game, airliftId);
    for (const s of game.seats) game.players[s].hand = game.players[s].hand.filter((c) => c !== airliftId);
    game.playerDiscard = game.playerDiscard.filter((c) => c !== airliftId);
    game.playerCards[airliftId] = { id: airliftId, kind: "event", event: "airlift" };
    game.players[otherSeat].hand.push(airliftId);

    const session = createGameSession({ world });
    send(session, { type: "ACTION", player: activePlayer, action: { a: "drive", to: "new-york" } });
    expect(session.state.undo).toHaveLength(1);

    send(session, {
      type: "PLAY",
      player: otherPlayer,
      play: { e: "airlift", target: { kind: "pawn", seat: activeSeat }, to: "london" },
    });
    expect(session.state.world.game!.players[activeSeat].location).toBe("london");
    expect(session.state.world.game!.players[otherSeat].hand).not.toContain(airliftId);
    expect(session.state.undo).toHaveLength(2);
    expect(viewFor(session.state.world, activePlayer, 30, session.state.undo.length).canUndo).toBe(true);
    expect(session.dispatch({ type: "UNDO", player: otherPlayer }).ok).toBe(false);

    send(session, { type: "UNDO", player: activePlayer });
    expect(session.state.world.game!.players[activeSeat].location).toBe("new-york");
    expect(session.state.world.game!.players[otherSeat].hand).toContain(airliftId);
    expect(session.state.undo).toHaveLength(1);

    send(session, { type: "UNDO", player: activePlayer });
    expect(session.state.world.game!.players[activeSeat].location).toBe("washington");
    expect(session.state.world.game!.actionsLeft).toBe(4);
    expect(session.state.undo).toHaveLength(0);
    expect(violations(session.state.world)).toEqual([]);
  });

  test("Revealing teammate Events require unanimous undo vote while Decryption Book stays free to undo until a token flips", () => {
    const base = toSave(createMilestoneScenario("march-medusa", { playerCount: 2, seed: 42 })).world;
    const giveEvent = (w: typeof base, seat: NonNullable<typeof base.game>["seats"][number], event: "airlift" | "forecast" | "decryption-book") => {
      const g = w.game!;
      const id = `event:${event}`;
      removePlayerDeckCard(g, id);
      for (const s of g.seats) g.players[s].hand = g.players[s].hand.filter((c) => c !== id);
      g.playerDiscard = g.playerDiscard.filter((c) => c !== id);
      g.playerCards[id] = { id, kind: "event", event };
      g.players[seat].hand.push(id);
    };
    const activeSeat = base.game!.active;
    const otherSeat = base.game!.seats.find((s) => s !== activeSeat)!;
    const activePlayer = base.table.seats.find((s) => s.seat === activeSeat)!.player;
    const otherPlayer = base.table.seats.find((s) => s.seat === otherSeat)!.player;

    // Airlift into a contaminated city draws a hidden Symptom and marks undo as revealing (requires tribunal).
    const contaminated = structuredClone(base);
    contaminated.campaign.rules.push("J");
    contaminated.campaign.cities.london.contaminated = true;
    contaminated.game!.supplies.symptoms = ["Lack of Coordination", "Memory Loss"];
    giveEvent(contaminated, otherSeat, "airlift");
    const symptomSession = createGameSession({ world: contaminated });
    send(symptomSession, { type: "ACTION", player: activePlayer, action: { a: "drive", to: "new-york" } });
    send(symptomSession, {
      type: "PLAY",
      player: otherPlayer,
      play: { e: "airlift", target: { kind: "pawn", seat: activeSeat }, to: "london" },
    });
    expect(symptomSession.state.undo.at(-1)?.reveals).toBe(true);
    send(symptomSession, { type: "UNDO", player: activePlayer });
    expect(symptomSession.state.world.table.undoVote).not.toBeNull();
    expect(symptomSession.state.world.game!.players[activeSeat].location).toBe("london");
    // Only the proposer can withdraw; withdrawing closes the vote without undoing.
    expect(symptomSession.dispatch({ type: "CANCEL_UNDO_VOTE", player: otherPlayer }).ok).toBe(false);
    send(symptomSession, { type: "CANCEL_UNDO_VOTE", player: activePlayer });
    expect(symptomSession.state.world.table.undoVote).toBeNull();
    expect(symptomSession.state.world.game!.players[activeSeat].location).toBe("london");

    // Forecast peeks at the Threat deck and requires unanimous tribunal approval to undo.
    const forecastWorld = structuredClone(base);
    giveEvent(forecastWorld, otherSeat, "forecast");
    const forecastSession = createGameSession({ world: forecastWorld });
    send(forecastSession, { type: "ACTION", player: activePlayer, action: { a: "drive", to: "new-york" } });
    send(forecastSession, { type: "PLAY", player: otherPlayer, play: { e: "forecast" } });
    expect(forecastSession.state.undo.at(-1)?.reveals).toBe(true);

    // Decryption Book undoes freely before any token is flipped, then requires tribunal on the first reveal.
    const pearl = toSave(createMilestoneScenario("october-play", { playerCount: 2, seed: 42 })).world;
    const pActiveSeat = pearl.game!.active;
    const pOtherSeat = pearl.game!.seats.find((s) => s !== pActiveSeat)!;
    const pActive = pearl.table.seats.find((s) => s.seat === pActiveSeat)!.player;
    const pOther = pearl.table.seats.find((s) => s.seat === pOtherSeat)!.player;
    giveEvent(pearl, pOtherSeat, "decryption-book");
    const pearlSession = createGameSession({ world: pearl });
    send(pearlSession, { type: "PLAY", player: pOther, play: { e: "decryption-book" } });
    expect(pearlSession.state.undo).toHaveLength(1);
    expect(pearlSession.state.undo.at(-1)?.reveals).toBe(false);
    send(pearlSession, { type: "UNDO", player: pActive });
    expect(pearlSession.state.world.game!.players[pOtherSeat].hand).toContain("event:decryption-book");

    send(pearlSession, { type: "PLAY", player: pOther, play: { e: "decryption-book" } });
    const token = pearlSession.state.world.game!.infiltrationSites.pearl!.tokens.find((t) => !t.revealed)!;
    send(pearlSession, { type: "DECIDE", player: pOther, answer: { t: "reveal-pearl-tokens", tokenId: token.id } });
    expect(pearlSession.state.undo.at(-1)?.reveals).toBe(true);
  });

  test("The active player can undo ending actions until the first Player card is drawn", () => {
    const world = toSave(createMilestoneScenario("prologue-play", { playerCount: 2, seed: 42 })).world;
    const session = createGameSession({ world });
    const player = world.table.seats.find(s => s.seat === world.game!.active)!.player;
    send(session, { type: "END_ACTIONS", player });
    send(session, { type: "UNDO", player });
    expect(phaseOf(session.state.world)).toBe("playing.actions");
    expect(session.state.world.game!.actionsLeft).toBe(world.game!.actionsLeft);
    send(session, { type: "END_ACTIONS", player });
    send(session, { type: "DRAW_PLAYER_CARDS", player, reveal: 1 });
    expect(session.dispatch({ type: "UNDO", player }).ok).toBe(false);
  });

  test("Active player can undo teammate hand-limit discards and Border Security placements on their turn", () => {
    const world = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
    const game = world.game!;
    const activeSeat = game.active;
    const otherSeat = game.seats.find((s) => s !== activeSeat)!;
    const activePlayer = world.table.seats.find((s) => s.seat === activeSeat)!.player;
    const otherPlayer = world.table.seats.find((s) => s.seat === otherSeat)!.player;

    const shareCard = "city:washington";
    removePlayerDeckCard(game, shareCard);
    game.playerDiscard = game.playerDiscard.filter((c) => c !== shareCard);
    game.players[otherSeat].hand = game.players[otherSeat].hand.filter((c) => c !== shareCard);
    if (!game.players[activeSeat].hand.includes(shareCard)) game.players[activeSeat].hand.push(shareCard);
    const filler = game.playerDeck.filter((id) => game.playerCards[id]?.kind === "city");
    while (game.players[otherSeat].hand.length < 7) {
      const id = filler.pop()!;
      removePlayerDeckCard(game, id);
      game.players[otherSeat].hand.push(id);
    }
    world.campaign.rules.push("N");
    game.supplies.checkpointTokens = 12;
    removePlayerDeckCard(game, "event:border-security");
    for (const s of game.seats) game.players[s].hand = game.players[s].hand.filter((c) => c !== "event:border-security");
    game.playerDiscard = game.playerDiscard.filter((c) => c !== "event:border-security");
    game.playerCards["event:border-security"] = { id: "event:border-security", kind: "event", event: "border-security" };
    game.playerDiscard.push(game.players[otherSeat].hand[0]!);
    game.players[otherSeat].hand[0] = "event:border-security";

    const session = createGameSession({ world });
    send(session, {
      type: "ACTION",
      player: activePlayer,
      action: { a: "share-intel", target: otherSeat, card: shareCard, direction: "give" },
    });
    expect(topDecision(session.state.world)?.t).toBe("hand-limit");
    const discarded = session.state.world.game!.players[otherSeat].hand.find((id) => id !== "event:border-security")!;
    send(session, { type: "DECIDE", player: otherPlayer, answer: { t: "hand-limit", card: discarded } });
    expect(topDecision(session.state.world)).toBeNull();
    expect(session.state.undo).toHaveLength(2);

    // Undo teammate's discard, then undo Share Intel itself.
    send(session, { type: "UNDO", player: activePlayer });
    expect(topDecision(session.state.world)?.t).toBe("hand-limit");
    expect(session.state.world.game!.players[otherSeat].hand).toContain(discarded);
    send(session, { type: "UNDO", player: activePlayer });
    expect(topDecision(session.state.world)).toBeNull();
    expect(session.state.world.game!.players[activeSeat].hand).toContain(shareCard);

    // Teammate plays Border Security; both seats' checkpoint choices and the Event itself unwind cleanly.
    send(session, { type: "PLAY", player: otherPlayer, play: { e: "border-security" } });
    const firstOwner = decisionOwner(session.state.world)!;
    const secondOwner = game.seats.find((s) => s !== firstOwner)!;
    const firstPlayer = world.table.seats.find((s) => s.seat === firstOwner)!.player;
    const secondPlayer = world.table.seats.find((s) => s.seat === secondOwner)!.player;
    send(session, { type: "DECIDE", player: firstPlayer, answer: { t: "border-security", neighbor: "new-york" } });
    send(session, { type: "DECIDE", player: firstPlayer, answer: { t: "border-security", done: true } });
    send(session, { type: "DECIDE", player: secondPlayer, answer: { t: "border-security", neighbor: "atlanta" } });
    send(session, { type: "DECIDE", player: secondPlayer, answer: { t: "border-security", done: true } });
    expect(topDecision(session.state.world)).toBeNull();
    expect(session.state.world.game!.checkpoints).toHaveLength(2);
    expect(session.state.undo).toHaveLength(5);

    while (session.state.undo.length > 0) send(session, { type: "UNDO", player: activePlayer });
    expect(session.state.world.game!.checkpoints).toHaveLength(0);
    expect(session.state.world.game!.players[otherSeat].hand).toContain("event:border-security");
    expect(violations(session.state.world)).toEqual([]);
  });

  test("Active player can undo teammate Events in Surveillance, Draw (Escalation), and Threat phases", () => {
    const base = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
    const activeSeat = base.game!.active;
    const otherSeat = base.game!.seats.find((s) => s !== activeSeat)!;
    const activePlayer = base.table.seats.find((s) => s.seat === activeSeat)!.player;
    const otherPlayer = base.table.seats.find((s) => s.seat === otherSeat)!.player;

    // Surveillance: Airlift is undoable until BEGIN_TURN crosses into playing.actions.
    const surv = stagePhase(base, "playing.surveillance");
    surv.game!.playerCards["event:airlift"] = { id: "event:airlift", kind: "event", event: "airlift" };
    surv.game!.players[otherSeat].hand.push("event:airlift");
    const survSession = createGameSession({ world: surv });
    send(survSession, {
      type: "PLAY",
      player: otherPlayer,
      play: { e: "airlift", target: { kind: "pawn", seat: activeSeat }, to: "london" },
    });
    expect(viewFor(survSession.state.world, activePlayer, 30, survSession.state.undo.length).canUndo).toBe(true);
    expect(viewFor(survSession.state.world, otherPlayer, 30, survSession.state.undo.length).observedActions.some((o) => o.command.type === "UNDO")).toBe(true);
    send(survSession, { type: "UNDO", player: activePlayer });
    expect(survSession.state.world.game!.players[activeSeat].location).toBe("washington");
    send(survSession, {
      type: "PLAY",
      player: otherPlayer,
      play: { e: "airlift", target: { kind: "pawn", seat: activeSeat }, to: "london" },
    });
    send(survSession, { type: "BEGIN_TURN", player: activePlayer });
    expect(survSession.state.undo).toHaveLength(0);

    // Draw (Escalation Intensify): Counter-Intelligence is undoable before Intensify resolves.
    const draw = stagePhase(base, "playing.draw", [{ t: "escalation", step: "intensify", escalationsLeft: 1 }]);
    const threatId = draw.game!.threatDiscard[0]!.id;
    draw.game!.playerCards["event:counter-intelligence"] = { id: "event:counter-intelligence", kind: "event", event: "counter-intelligence" };
    draw.game!.players[otherSeat].hand.push("event:counter-intelligence");
    const drawSession = createGameSession({ world: draw });
    send(drawSession, {
      type: "PLAY",
      player: otherPlayer,
      play: { e: "counter-intelligence", threatCardId: threatId },
    });
    expect(drawSession.state.world.game!.gameEndArea.some((c) => c.id === threatId)).toBe(true);
    expect(drawSession.state.undo).toHaveLength(1);
    send(drawSession, { type: "UNDO", player: activePlayer });
    expect(drawSession.state.world.game!.threatDiscard.some((c) => c.id === threatId)).toBe(true);
    expect(drawSession.state.world.game!.players[otherSeat].hand).toContain("event:counter-intelligence");

    // Threat: Airlift is undoable; One Quiet Night advances the turn and clears undo.
    const threat = stagePhase(base, "playing.threat");
    threat.game!.threatsLeft = 2;
    threat.game!.playerCards["event:airlift"] = { id: "event:airlift", kind: "event", event: "airlift" };
    threat.game!.playerCards["event:one-quiet-night"] = { id: "event:one-quiet-night", kind: "event", event: "one-quiet-night" };
    threat.game!.players[otherSeat].hand.push("event:airlift", "event:one-quiet-night");
    const threatSession = createGameSession({ world: threat });
    send(threatSession, {
      type: "PLAY",
      player: otherPlayer,
      play: { e: "airlift", target: { kind: "pawn", seat: otherSeat }, to: "paris" },
    });
    expect(threatSession.state.undo).toHaveLength(1);
    send(threatSession, { type: "UNDO", player: activePlayer });
    expect(threatSession.state.world.game!.players[otherSeat].location).toBe("washington");
    send(threatSession, { type: "PLAY", player: otherPlayer, play: { e: "one-quiet-night" } });
    expect(threatSession.state.world.game!.active).toBe(otherSeat);
    expect(threatSession.state.undo).toHaveLength(0);
  });

  test("a pre-deal burn leaves the surviving identity available and the mission records its later surrender", () => {
    const world = toSave(createMilestoneScenario("november-offer", { playerCount: 3, seed: 42 })).world;
    world.campaign.helpFromSabikBoxesLeft = 2;
    for (const passport of Object.values(world.campaign.passports)) {
      for (const page of Object.values(passport.aliases)) page.coverScratched = page.coverTrack.indexOf("empty");
    }
    const { allied } = world.campaign.passports.black.aliases;
    allied.coverScratched = allied.coverTrack.indexOf("burned");
    const session = createGameSession({ world });
    send(session, { type: "DECIDE", player: "p1", answer: { t: "sabik-offer", choice: "decline" } });
    const after = session.state.world;
    expect(after.campaign.passports.black.aliases.allied.burned).toBe(true);
    expect(after.game!.players["seat-1"]).toMatchObject({ passport: "black", needsTempAlias: false });

    while (phaseOf(session.state.world) === "setup.threat") {
      send(session, { type: "FLIP_OPENING_THREAT", player: "p1" });
    }
    send(session, { type: "CONFIRM_EVENTS", player: "p1" });
    for (const { player } of after.table.seats) {
      const choice = optionsFor(session.state.world, player, 0).find(o => o.command.type === "CHOOSE_ALIAS");
      if (choice) send(session, choice.command);
    }
    const starter = after.table.seats.find(s => s.seat === session.state.world.game!.active)!;
    send(session, { type: "BEGIN_TURN", player: starter.player });
    const mission = toSave(session).world;
    const active = mission.game!.players["seat-1"].activeAlias!;
    const name = mission.campaign.passports.black.aliases[active].name;
    burnActiveAlias(mission, "seat-1");
    endGameNow(mission, "Player deck exhausted");
    const ended = createGameSession({ world: stagePhase(mission, "over") });
    send(ended, { type: "CONTINUE", player: "p1" });
    expect(ended.state.world.campaign.results.at(-1)!.seats[0]!.burned).toEqual({ passport: "black", alias: name });
  });

  function juneLoss() {
    const world = toSave(createMilestoneScenario("june-infiltration", { playerCount: 3, seed: 42 })).world;
    world.campaign.attempt = 2;
    for (const passport of Object.values(world.campaign.passports)) {
      for (const alias of Object.values(passport.aliases)) alias.coverScratched = alias.coverTrack.indexOf("empty");
    }
    const holder = world.game!.players["seat-2"];
    holder.activeAlias = "neutral";
    holder.location = "bangkok";
    const { allied } = world.campaign.passports.green.aliases;
    allied.coverScratched = allied.coverTrack.indexOf("burned");
    endGameNow(world, "Out of cards");
    world.stack = stackForPhase("over");
    return world;
  }

  test("the June penalty preserves protection and the holder's region until the last page resolves", () => {
    const world = juneLoss();
    const { neutral } = world.campaign.passports.green.aliases;
    neutral.coverScratched = neutral.coverTrack.indexOf("liability");
    neutral.assets.push({ id: "suitcase-full-of-money", city: null, dead: false, boxesChecked: 0 });
    const session = createGameSession({ world });
    send(session, { type: "CONTINUE", player: "p1" });
    expect(topDecision(session.state.world)).toMatchObject({ t: "cover-mitigation", seat: "seat-2" });
    const resumed = createGameSession({ save: toSave(session) });
    send(resumed, { type: "DECIDE", player: "p2", answer: { t: "cover-mitigation", choice: "scratch" } });
    expect(topDecision(resumed.state.world)).toMatchObject({ t: "choose-liability", seat: "seat-2", region: "asia" });
    send(resumed, { type: "DECIDE", player: "p2", answer: { t: "choose-liability", liability: "tracked" } });
    const after = resumed.state.world;
    expect(after.campaign.passports.green.aliases.neutral.liabilities).toContainEqual({ id: "tracked", region: "asia" });
    expect(after.game!.players["seat-2"]).toMatchObject({ passport: null, location: "washington", hand: [] });
  });

  test("each burned page gets its own reveal but a three-page passport returns only once", () => {
    const world = juneLoss();
    const { neutral, soviet } = world.campaign.passports.green.aliases;
    soviet.created = true;
    neutral.coverScratched = neutral.coverTrack.indexOf("burned");
    const session = createGameSession({ world });
    send(session, { type: "CONTINUE", player: "p1" });
    const cues = buildAnimationCues(world, session.state.world);
    expect(cues.flatMap(cue => cue.cue === "alias-burned" ? [cue.alias] : [])).toEqual(["allied", "neutral"]);
    expect(cues.filter(cue => cue.cue === "pawn-move" && cue.by === "burned")).toHaveLength(1);
    expect(session.state.world.campaign.results.at(-1)!.seats[1]!.burned).toEqual({
      passport: "green", alias: world.campaign.passports.green.aliases.allied.name,
    });
  });

  test("burning an alias discards the hand, returns pawn to Washington, and prompts for an unused Temporary Alias next turn", () => {
    const base = startPlayingGame(22);
    const staged = stagePhase(base.state.world, "playing.surveillance");
    const c = staged.campaign;
    const g = staged.game!;
    c.passports.black.aliases.allied.created = true;
    c.passports.black.aliases.allied.name = "Dr. Vance";
    c.passports.black.aliases.allied.occupation = "research-assistant";
    c.passports.black.aliases.allied.coverScratched =
      c.passports.black.aliases.allied.coverTrack.length - 1;

    g.active = "seat-1";
    g.players["seat-1"].passport = "black";
    g.players["seat-1"].activeAlias = "allied";
    g.players["seat-1"].tempAlias = null;
    g.players["seat-1"].location = "moscow";

    const s = createGameSession({ world: staged });
    send(s, { type: "BEGIN_TURN", player: "p1" });

    const w = s.state.world;
    expect(w.campaign.passports.black.aliases.allied.burned).toBe(true);
    expect(w.game!.players["seat-1"].location).toBe("washington");
    expect(w.game!.players["seat-1"].hand).toEqual([]);
    expect(w.game!.players["seat-1"].needsTempAlias).toBe(true);
    expect(w.game!.actionsLeft).toBe(0);
    expect(phaseOf(w)).toBe("playing.actions");
    expect(
      reject(w, {
        type: "ACTION",
        player: "p1",
        action: { a: "drive", to: "new-york" },
      }),
    ).toContain("burned");
    expect(violations(w)).toEqual([]);
  });

  test("burning a booklet permanently closes it to further outfit changes", () => {
    const w = toSave(createMilestoneScenario("january-play", { playerCount: 2 })).world;
    const fit = {
      type: "FIT", player: "p1", color: "black", affiliation: "allied", slot: "baseId", value: "otto",
    } as const;
    expect(reject(w, fit)).toBeNull();
    burnActiveAlias(w, "seat-1");
    expect(reject(w, fit)).not.toBeNull();
  });

  test("Pursuit spread (Rule X) respects Checkpoints and active teams, fails on Soviet city, and completes when last token is removed", () => {
    const base = startPlayingGame(23);
    const staged = stagePhase(base.state.world, "playing.draw", [
      { t: "escalation", step: "pursuit", escalationsLeft: 1 },
    ]);
    // Simulate wait-draw-cards already consumed before Escalation
    staged.stack = staged.stack.filter((f) => f.t !== "wait-draw-cards");
    staged.campaign.rules.push("K", "N", "X");
    const g = staged.game!;
    g.active = "seat-1";
    g.supplies.pursuitTokens = 11;
    g.supplies.checkpointTokens = 10;
    g.locations.paris.pursuit = true;
    g.checkpoints.push(["east-berlin", "paris"], ["paris", "prague"]);
    g.teams["allied-1"]!.city = "london";
    g.objectives = [
      {
        id: "oct-3",
        cardCode: "10-04",
        title: "Hunt Down the Soviet Exporter",
        description: "Remove the last Pursuit token.",
        kind: "pursuit",
        status: "active",
        pursuitStartCity: "paris",
        debriefComplete: 101,
        debriefFail: 172,
        hiddenCardId: null,
        targetRevealed: false,
        trialCardIds: [],
        eliminatedCities: [],
      },
    ];

    const s1 = createGameSession({ world: staged });
    send(s1, { type: "DECIDE", player: "p1", answer: { t: "escalation" } });
    const afterSpread = s1.state.world.game!;
    expect(afterSpread.locations.london.pursuit).toBe(false);
    expect(afterSpread.locations["east-berlin"].pursuit).toBe(false);
    expect(afterSpread.locations.madrid.pursuit).toBe(true);
    expect(afterSpread.locations.rome.pursuit).toBe(true);
    expect(afterSpread.objectives[0]!.status).toBe("active");
    expect(violations(s1.state.world)).toEqual([]);

    // Remove the checkpoints on Paris's Soviet neighbours and run another pursuit spread -> fails & clears tokens (Debrief 172)!
    const failStaged = stagePhase(s1.state.world, "playing.draw", [
      { t: "escalation", step: "pursuit", escalationsLeft: 1 },
    ]);
    failStaged.stack = failStaged.stack.filter((f) => f.t !== "wait-draw-cards");
    failStaged.game!.checkpoints = [];
    failStaged.game!.supplies.checkpointTokens = 12;
    const s2 = createGameSession({ world: failStaged });
    send(s2, { type: "DECIDE", player: "p1", answer: { t: "escalation" } });
    const afterFail = s2.state.world.game!;
    expect(afterFail.objectives[0]!.status).toBe("failed");
    expect(afterFail.supplies.pursuitTokens).toBe(12);
    expect(violations(s2.state.world)).toEqual([]);
  });

  test("world city connections and infiltration site graphs are symmetric and fit within Security token supplies", () => {
    expect(pack.cities.length).toBe(48);
    for (const city of pack.cities) {
      for (const nb of city.connections) {
        expect(pack.cityById[nb].connections).toContain(city.id);
      }
    }

    const slots = (site: keyof typeof pack.sites) =>
      pack.sites[site].edges.reduce((acc, e) => acc + e.securitySlots, 0);
    expect(slots("sabik-safehouse")).toBeLessThanOrEqual(pack.box0006Tokens.length);
    expect(slots("sabik-hq")).toBeLessThanOrEqual(pack.box0006Tokens.length);
    expect(slots("pearl") + slots("langley")).toBeLessThanOrEqual(
      pack.box0006Tokens.length + pack.box0003Tokens.length,
    );
    for (const site of Object.values(pack.sites)) {
      const roomIds = new Set(site.rooms.map((r) => r.id));
      for (const edge of site.edges) {
        expect(roomIds.has(edge.a)).toBe(true);
        expect(roomIds.has(edge.b)).toBe(true);
      }
    }
  });

  test("Occupations and Specializations apply their exact printed rules (Electrician reveal, Street Cleaner entry, Collective Manager mitigation, Transport Crew carry)", () => {
    const base = startPlayingGame(24);
    const staged = stagePhase(base.state.world, "playing.actions");
    const c = staged.campaign;
    const g = staged.game!;
    c.rules.push("M");
    g.active = "seat-1";
    g.actionsLeft = 4;

    c.passports.black.aliases.neutral.created = true;
    c.passports.black.aliases.neutral.name = "Alex";
    c.passports.black.aliases.neutral.occupation = "electrician";
    c.passports.black.aliases.neutral.specialization = "transport-crew";
    g.players["seat-1"].passport = "black";
    g.players["seat-1"].activeAlias = "neutral";
    g.players["seat-1"].tempAlias = null;
    g.players["seat-1"].location = "london";
    g.locations.london.safehouse = true;
    g.supplies.safehouses -= 1;

    const euroIds = ["city:london", "city:paris", "city:madrid"];
    for (const id of euroIds) {
      g.playerDeck = g.playerDeck.filter((x) => x !== id);
      g.playerDiscard = g.playerDiscard.filter((x) => x !== id);
      for (const s of g.seats) g.players[s].hand = g.players[s].hand.filter((x) => x !== id);
      if (g.objectives[0]?.hiddenCardId === id) {
        g.objectives[0].hiddenCardId = "city:rome";
        g.playerDeck = g.playerDeck.filter((x) => x !== "city:rome");
        for (const s of g.seats) g.players[s].hand = g.players[s].hand.filter((x) => x !== "city:rome");
      }
    }
    g.players["seat-1"].hand = [...euroIds];
    g.teams["allied-1"]!.city = "london";

    const s1 = createGameSession({ world: staged });
    send(s1, {
      type: "ACTION",
      player: "p1",
      action: { a: "identify-target-city", objective: g.objectives[0]!.id, cards: euroIds },
    });
    expect(s1.state.world.game!.objectives[0]!.targetRevealed).toBe(true);
    expect(s1.state.world.game!.players["seat-1"].hand).toEqual(euroIds);

    send(s1, {
      type: "ACTION",
      player: "p1",
      action: { a: "drive", to: "paris", carryTeams: ["allied-1"] },
    });
    expect(s1.state.world.game!.teams["allied-1"]!.city).toBe("paris");

    const w2 = structuredClone(s1.state.world);
    w2.campaign.passports.black.aliases.soviet.created = true;
    w2.campaign.passports.black.aliases.soviet.name = "Orlov";
    w2.campaign.passports.black.aliases.soviet.occupation = "street-cleaner";
    w2.game!.players["seat-1"].activeAlias = "soviet";
    const ebBefore = w2.game!.locations["east-berlin"];
    const addAmt = 2 - ebBefore.agents;
    if (addAmt > 0) {
      w2.game!.locations["east-berlin"].agents += addAmt;
      w2.game!.supplies.agents -= addAmt;
    }
    const s2 = createGameSession({ world: w2 });
    send(s2, { type: "ACTION", player: "p1", action: { a: "drive", to: "east-berlin" } });
    expect(s2.state.world.game!.locations["east-berlin"].agents).toBe(0);
    expect(violations(s2.state.world)).toEqual([]);
  });

  test("Prescription Pills increases hand limit to 8 and switching away via Change Alias triggers hand-limit discard", () => {
    const base = startPlayingGame(25);
    const staged = stagePhase(base.state.world, "playing.actions");
    const c = staged.campaign;
    const g = staged.game!;
    c.rules.push("M");
    c.passports.black.aliases.allied.created = true;
    c.passports.black.aliases.allied.name = "Carter";
    c.passports.black.aliases.allied.occupation = "research-assistant";
    c.passports.black.aliases.allied.assets.push({
      id: "prescription-pills",
      city: null,
      dead: false,
      boxesChecked: 0,
    });
    c.passports.black.aliases.neutral.created = true;
    c.passports.black.aliases.neutral.name = "Novak";
    c.passports.black.aliases.neutral.occupation = "cargo-pilot";

    g.active = "seat-1";
    g.players["seat-1"].passport = "black";
    g.players["seat-1"].activeAlias = "allied";
    g.players["seat-1"].tempAlias = null;
    g.players["seat-1"].location = "washington";

    const extra = g.playerDeck
      .filter((id) => g.playerCards[id]?.kind === "city")
      .slice(0, 8 - g.players["seat-1"].hand.length);
    g.playerDeck = g.playerDeck.filter((id) => !extra.includes(id));
    g.players["seat-1"].hand.push(...extra);
    expect(g.players["seat-1"].hand.length).toBe(8);
    expect(seatsOverHandLimit(staged)).toEqual([]);

    const s = createGameSession({ world: staged });
    send(s, { type: "ACTION", player: "p1", action: { a: "change-alias", affiliation: "neutral" } });
    expect(topDecision(s.state.world)).toEqual({ t: "hand-limit", seat: "seat-1" });
    expect(violations(s.state.world)).toEqual([]);
  });

  test("Event cards enforce timing and full-effect rules (Cover of Darkness actions-only, One Quiet Night before Threat draws, Diversion preserves token conservation)", () => {
    const base = startPlayingGame(26);
    const staged = stagePhase(base.state.world, "playing.actions");
    const g = staged.game!;
    g.active = "seat-1";

    const addEventToHand = (ev: "cover-of-darkness" | "one-quiet-night" | "diversion") => {
      const id = `event:${ev}`;
      g.playerCards[id] = { id, kind: "event", event: ev };
      g.playerDeck = g.playerDeck.filter((x) => x !== id);
      g.playerDiscard = g.playerDiscard.filter((x) => x !== id);
      for (const s of g.seats) g.players[s].hand = g.players[s].hand.filter((x) => x !== id);
      g.players["seat-1"].hand.push(id);
    };
    addEventToHand("cover-of-darkness");
    addEventToHand("one-quiet-night");
    addEventToHand("diversion");

    // Cover of Darkness rejected outside playing.actions
    const drawStaged = stagePhase(staged, "playing.draw");
    expect(
      reject(drawStaged, {
        type: "PLAY",
        player: "p1",
        play: { e: "cover-of-darkness" },
      }),
    ).toContain("Do Actions");

    // Diversion moves existing incidents without changing incident token supply
    g.locations.paris.incidents = 2;
    g.supplies.incidentOutbreakTokens -= 2;
    const s1 = createGameSession({ world: staged });
    send(s1, {
      type: "PLAY",
      player: "p1",
      play: { e: "diversion", sources: ["paris", "paris"], to: "moscow" },
    });
    expect(s1.state.world.game!.locations.paris.incidents).toBe(0);
    expect(s1.state.world.game!.locations.moscow.incidents).toBe(2);
    expect(violations(s1.state.world)).toEqual([]);

    // One Quiet Night playable at start of playing.threat (threatsDrawnThisTurn === 0), skips directly to next turn!
    const threatStaged = stagePhase(s1.state.world, "playing.threat");
    threatStaged.game!.threatsLeft = 2;
    threatStaged.game!.threatsDrawnThisTurn = 0;
    const s2 = createGameSession({ world: threatStaged });
    send(s2, { type: "PLAY", player: "p1", play: { e: "one-quiet-night" } });
    expect(phaseOf(s2.state.world)).toBe("playing.surveillance");
    expect(s2.state.world.game!.active).toBe("seat-2");
    expect(violations(s2.state.world)).toEqual([]);
  });

  test("Psych Evaluations incorporate Ops 61 / Ops 65 Intel bonuses, and computeFinalScore matches the Annual Review rubric", () => {
    const session = startPlayingGame(27);
    const world = structuredClone(session.state.world);
    world.campaign.psychAnswers = { 1: "AGREE", 2: "AGREE", 3: "AGREE", 4: "AGREE", 12: 3 };
    world.campaign.intelFile.push({ id: "operations/61", title: "Ops 61", text: "" });
    evaluatePsych1(world);
    expect(world.campaign.restrictions).toContain("erratic");

    world.campaign.intelFile.push({ id: "operations/65", title: "Ops 65", text: "" });
    evaluatePsych4(world);
    expect(world.campaign.restrictions).toContain("callous");

    world.campaign.results = [
      { month: 1, attempt: 1, evaluation: "SUCCEEDING", completedObjectives: 2, failedObjectives: 0, fundingBefore: 5, fundingAfter: 4, reason: "", turns: 10, incidents: 0, outbreaks: 0, escalations: 2, seats: [] },
      { month: 2, attempt: 1, evaluation: "FAILING", completedObjectives: 0, failedObjectives: 2, fundingBefore: 4, fundingAfter: 6, reason: "", turns: 10, incidents: 0, outbreaks: 0, escalations: 2, seats: [] },
      { month: 2, attempt: 2, evaluation: "ADEQUATE", completedObjectives: 1, failedObjectives: 1, fundingBefore: 6, fundingAfter: 7, reason: "", turns: 10, incidents: 0, outbreaks: 0, escalations: 2, seats: [] },
    ];
    world.campaign.cities.paris.exposedIntensity = 1;
    world.campaign.cities.paris.contaminated = true;
    expect(computeFinalScore(world)).toBe(80);
  });

  test("buildAnimationCues and session.dispatch emit ordered UI cues for phase changes, pawn moves, and agent deltas", () => {
    const session = startPlayingGame(28);
    const before = session.state.world;
    const activePlayer = before.table.seats.find((s) => s.seat === before.game!.active)!.player;
    const r1 = send(session, { type: "BEGIN_TURN", player: activePlayer });
    const mid = session.state.world;

    expect(
      r1.cues.some((c) => c.cue === "phase-change" && c.from === "playing.surveillance" && c.to === "playing.actions"),
    ).toBe(true);
    expect(buildAnimationCues(before, mid)).toEqual(r1.cues);

    const r2 = send(session, { type: "ACTION", player: activePlayer, action: { a: "drive", to: "new-york" } });
    expect(r2.cues.some((c) => c.cue === "pawn-move" && c.from === "washington" && c.to === "new-york")).toBe(true);
  });

  test("Prologue end emits Step 1 evaluation reading without permanent changes, and revealed targets & 3-hop coordinator moves remain visible", () => {
    const session = startPlayingGame(29);
    const staged = stagePhase(session.state.world, "playing.actions");
    const g = staged.game!;
    g.active = "seat-2";
    g.players["seat-1"].location = "washington";
    g.players["seat-2"].location = "washington";
    g.players["seat-1"].hand = ["city:cairo"];
    g.players["seat-2"].hand = [];
    const pro1 = g.objectives[0]!;
    pro1.hiddenCardId = "city:kiev";
    pro1.targetRevealed = true;
    g.teams["soviet-1"]!.city = "kiev";
    g.teams["soviet-2"]!.city = "novosibirsk";
    const s = createGameSession({ world: staged });

    const opts = optionsFor(s.state.world, "p2");
    expect(opts.some((o) => o.key === "coord-pawn:seat-1:paris")).toBe(true);

    send(s, {
      type: "ACTION",
      player: "p2",
      action: { a: "share-intel", target: "seat-1", card: "city:cairo", direction: "take" },
    });
    const shareLog = s.state.world.game!.log.at(-1);
    expect(shareLog?.t === "action" && shareLog.detail.startsWith("Took Cairo from seat-1")).toBe(true);

    send(s, { type: "ACTION", player: "p2", action: { a: "acquire-targets", objective: pro1.id } });
    const v = viewFor(s.state.world, "p2");
    expect(v.game!.objectives[0]!.revealedTargetCity).toBe("kiev");

    send(s, { type: "ACTION", player: "p2", action: { a: "acquire-targets", objective: g.objectives[1]!.id } });
    expect(phaseOf(s.state.world)).toBe("over");
    send(s, { type: "CONTINUE", player: "p1" });
    expect(phaseOf(s.state.world)).toBe("lobby");
    const c = s.state.world.campaign;
    expect(c.funding).toBe(5);
    expect(c.results).toHaveLength(1);
    expect(c.results[0]!.month).toBe(0);
    expect(viewFor(s.state.world, "p1").campaignStats).toMatchObject({ totalGames: 0, totalTurns: 0, totalIncidents: 0 });
    expect(c.results[0]!.evaluation).toBe("SUCCEEDING");
    expect(c.readings.some((r) => r.ref === "prologue-end" && r.text.includes("SUCCEEDING"))).toBe(true);
  });

  test("PlayerView hides unscratched scratch-off cover pips, and unrecorded / clinic flights expose all 47 other cities", () => {
    const session = startPlayingGame(30);
    const staged = stagePhase(session.state.world, "playing.actions");
    const c = staged.campaign;
    const g = staged.game!;
    c.passports.pink.aliases.allied.created = true;
    c.passports.pink.aliases.allied.name = "Naomi Chen";
    c.passports.pink.aliases.allied.occupation = "clinic-planner";
    c.passports.pink.aliases.allied.coverScratched = 2;
    g.active = "seat-3";
    g.players["seat-3"].passport = "pink";
    g.players["seat-3"].activeAlias = "allied";
    g.players["seat-3"].tempAlias = null;
    g.players["seat-3"].location = "washington";
    g.players["seat-3"].hand = ["city:washington", "city:paris"];
    const s1 = createGameSession({ world: staged });

    const v = viewFor(s1.state.world, "p3");
    const pinkAllied = v.campaign.passports.pink.aliases.allied;
    expect(pinkAllied.revealedCoverTrack).toHaveLength(2);
    expect(pinkAllied.coverTrackLength).toBe(10);
    expect("coverTrack" in pinkAllied).toBe(false);

    const opts = optionsFor(s1.state.world, "p3");
    expect(opts.filter((o) => o.key.startsWith("unrecorded:")).length).toBe(47);
    expect(opts.filter((o) => o.key.startsWith("clinic-fly:washington:")).length).toBe(47);
    expect(opts.filter((o) => o.key.startsWith("clinic-fly:paris:")).length).toBe(47);

    send(s1, {
      type: "ACTION",
      player: "p3",
      action: { a: "clinic-planner-flight", card: "city:paris", to: "bangkok" },
    });
    const flyLog = s1.state.world.game!.log.filter((e) => e.t === "action").at(-1);
    expect(flyLog?.t === "action" && flyLog.detail.includes("discarded Paris")).toBe(true);

    // Empty agent supply on Threat draw logs FAILED instead of "+1 agent"
    const wThreat = stagePhase(s1.state.world, "playing.threat");
    wThreat.game!.supplies.agents = 0;
    wThreat.game!.threatsLeft = 1;
    wThreat.game!.threatDeck = [{ id: "threat:bogota", kind: "city", city: "bogota" }];
    const s2 = createGameSession({ world: wThreat });
    send(s2, { type: "DRAW_THREAT", player: "p3" });
    expect(phaseOf(s2.state.world)).toBe("over");
    const threatLog = s2.state.world.game!.log.filter((e) => e.t === "threat").at(-1);
    expect(threatLog?.t === "threat" && threatLog.effect).toBe("FAILED (agent supply empty)");

    // markUnknownElimination ANDs filters and checks campaign controlCenter state
    const w3 = structuredClone(s2.state.world);
    w3.campaign.cities.paris.controlCenter = true;
    w3.campaign.cities.london.controlCenter = false;
    w3.game!.objectives = [
      {
        id: "cc-test",
        cardCode: "test",
        title: "CC Test",
        description: "",
        kind: "unknown-city",
        status: "active",
        unknownRegion: "europe",
        unknownControlCentersOnly: true,
        debriefComplete: 100,
        debriefFail: 100,
        hiddenCardId: null,
        targetRevealed: false,
        trialCardIds: [],
        eliminatedCities: [],
      },
    ];
    markUnknownElimination(w3, "london");
    markUnknownElimination(w3, "paris");
    markUnknownElimination(w3, "new-york");
    expect(w3.game!.objectives[0]!.eliminatedCities).toEqual(["paris"]);

    // Transport Crew carry variants appear for visa, commercial flight, unrecorded flight, and cargo pilot
    const w4 = stagePhase(s1.state.world, "playing.actions");
    w4.campaign.passports.pink.aliases.neutral = {
      affiliation: "neutral",
      created: true,
      name: "Carrier",
      occupation: "cargo-pilot",
      specialization: "transport-crew",
      coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      coverScratched: 0,
      burned: false,
      assets: [{ id: "visa-4", city: "rome", boxesChecked: 0, dead: false }],
      liabilities: [],
    };
    w4.game!.active = "seat-3";
    w4.game!.actionsLeft = 4;
    w4.game!.players["seat-3"].passport = "pink";
    w4.game!.players["seat-3"].activeAlias = "neutral";
    w4.game!.players["seat-3"].location = "washington";
    w4.game!.players["seat-3"].hand = ["city:washington", "city:london"];
    w4.game!.locations.bangkok.safehouse = true;
    w4.game!.teams["allied-1"].city = "washington";
    const carryOpts = optionsFor(w4, "p3", 0).map((o) => o.key);
    expect(carryOpts).toContain("visa-carry:visa-4");
    expect(carryOpts).toContain("fly-carry:london");
    expect(carryOpts).toContain("unrecorded-carry:rome");
    expect(carryOpts).toContain("cargo-fly-carry:bangkok");

    // Infection outbreak on empty Incident/Outbreak supply logs FAILED (Incident/Outbreak supply empty), not Disease cube supply
    const wInf = stagePhase(s2.state.world, "playing.threat");
    wInf.game!.outcome = null;
    wInf.game!.supplies.diseaseCubes = 9;
    wInf.game!.supplies.incidentOutbreakTokens = 0;
    wInf.game!.locations.bogota.diseaseCubes = 3;
    wInf.game!.threatsLeft = 1;
    wInf.game!.threatDeck = [
      { id: "inf-bogota", kind: "infection", infectionId: "inf-bogota", city: "bogota", startingIntensity: 0 },
    ];
    const s3 = createGameSession({ world: wInf });
    send(s3, { type: "DRAW_THREAT", player: "p3" });
    expect(phaseOf(s3.state.world)).toBe("over");
    const infThreatLog = s3.state.world.game!.log.filter((e) => e.t === "threat").at(-1);
    expect(infThreatLog?.t === "threat" && infThreatLog.effect).toBe("FAILED (Incident/Outbreak supply empty)");

    // Electrician reveals region cards on Identify Target City, but still discards the extra City card for Evasive
    const wElec = stagePhase(s1.state.world, "playing.actions");
    wElec.campaign.passports.pink.aliases.neutral = {
      affiliation: "neutral",
      created: true,
      name: "Elec",
      occupation: "electrician",
      specialization: "transport-crew",
      coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      coverScratched: 0,
      burned: false,
      assets: [{ id: "code-book", city: null, boxesChecked: 0, dead: false }],
      liabilities: [],
    };
    wElec.game!.active = "seat-3";
    wElec.game!.actionsLeft = 4;
    wElec.game!.activeRestrictions = ["evasive"];
    wElec.game!.players["seat-3"].passport = "pink";
    wElec.game!.players["seat-3"].activeAlias = "neutral";
    wElec.game!.players["seat-3"].location = "bangkok";
    wElec.game!.locations.bangkok.safehouse = true;
    wElec.game!.players["seat-3"].hand = ["city:delhi", "city:novosibirsk", "city:algiers"];
    wElec.game!.playerCards["city:delhi"] = { id: "city:delhi", kind: "city", city: "delhi" };
    wElec.game!.playerCards["city:novosibirsk"] = { id: "city:novosibirsk", kind: "city", city: "novosibirsk" };
    wElec.game!.playerCards["city:algiers"] = { id: "city:algiers", kind: "city", city: "algiers" };
    wElec.game!.playerCards["city:pyongyang"] = { id: "city:pyongyang", kind: "city", city: "pyongyang" };
    wElec.game!.objectives = [
      {
        id: "jun-3",
        cardCode: "06-05",
        title: "Bug Control Center",
        description: "",
        kind: "unknown-city",
        status: "active",
        unknownRegion: "asia",
        debriefComplete: 110,
        debriefFail: 111,
        hiddenCardId: "city:pyongyang",
        targetRevealed: false,
        trialCardIds: [],
        eliminatedCities: [],
      },
    ];
    const sElec = createGameSession({ world: wElec });
    send(sElec, {
      type: "ACTION",
      player: "p3",
      action: {
        a: "identify-target-city",
        objective: "jun-3",
        cards: ["city:delhi", "city:novosibirsk", "city:algiers"],
      },
    });
    const handAfter = sElec.state.world.game!.players["seat-3"].hand;
    expect(handAfter).toEqual(["city:delhi", "city:novosibirsk"]);
    expect(sElec.state.world.game!.playerDiscard).toContain("city:algiers");

    // Opening Box 0008 during setup immediately populates satellite & disease cube supplies with 0 invariant violations
    const wBox8 = stagePhase(startPlayingGame(99, 3).state.world, "playing.actions");
    openBox(wBox8, "0008");
    expect(wBox8.game!.supplies.satellites).toBe(5);
    expect(violations(wBox8)).toEqual([]);

    // Malformed city IDs reject cleanly instead of throwing
    const activePlayer = wBox8.table.seats.find((s) => s.seat === wBox8.game!.active)!.player;
    expect(
      reject(wBox8, {
        type: "ACTION",
        player: activePlayer,
        action: { a: "drive", to: "not-a-city" as never },
      }),
    ).toContain("Unknown city");
  });

  test("resolves Escalation cards before hand-limit discards when drawing at full hand (rulebook p. 15)", () => {
    const session = startPlayingGame(105, 3);
    const w = stagePhase(session.state.world, "playing.draw");
    const g = w.game!;
    const activeSeat = g.active;
    const activePlayer = w.table.seats.find((s) => s.seat === activeSeat)!.player;
    const hand = g.players[activeSeat].hand;
    while (hand.length < 7) {
      const nextCity = g.playerDeck.findIndex((id) => g.playerCards[id]?.kind === "city");
      hand.push(g.playerDeck.splice(nextCity, 1)[0]!);
    }
    const escIdx = g.playerDeck.findIndex((id) => g.playerCards[id]?.kind === "escalation");
    const cityIdx = g.playerDeck.findIndex((id) => g.playerCards[id]?.kind === "city");
    const escId = g.playerDeck.splice(escIdx, 1)[0]!;
    const cityId = g.playerDeck.splice(cityIdx > escIdx ? cityIdx - 1 : cityIdx, 1)[0]!;
    g.playerDeck.unshift(escId, cityId);

    const s2 = createGameSession({ world: w });
    send(s2, { type: "DRAW_PLAYER_CARDS", player: activePlayer });
    expect(s2.state.world.game!.players[activeSeat].hand.length).toBe(8);
    expect(topDecision(s2.state.world)?.t).toBe("escalation");
    expect(pendingDecisions(s2.state.world).some((d) => d.t === "hand-limit")).toBe(false);

    // Finish the 3 Escalation steps; hand-limit appears immediately after Intensify
    send(s2, { type: "DECIDE", player: activePlayer, answer: { t: "escalation" } });
    send(s2, { type: "DECIDE", player: activePlayer, answer: { t: "escalation" } });
    send(s2, { type: "DECIDE", player: activePlayer, answer: { t: "escalation" } });
    expect(topDecision(s2.state.world)).toEqual({ t: "hand-limit", seat: activeSeat });
  });

  test("Weekend Rendezvous forecasts the shared Symptom supply in travel order including a doctor's returns", () => {
    const w = stagePhase(startPlayingGame(42, 4).state.world, "playing.actions");
    const game = w.game!;
    w.campaign.rules.push("H", "J");
    const id = "event:weekend-rendezvous";
    game.playerCards[id] = { id, kind: "event", event: "weekend-rendezvous" };
    game.players["seat-3"].hand.push(id);
    game.players["seat-3"].location = "moscow";
    game.locations.moscow.diseaseCubes = 1;
    w.campaign.cities.moscow.contaminated = true;
    game.players["seat-2"].tempAlias = "red-army-doctor";
    game.supplies.symptoms = pack.symptomNames.slice(0, 3);
    giveSymptomCard(w, "seat-2");
    giveSymptomCard(w, "seat-2");
    const seats = ["seat-4", "seat-2", "seat-1"] as const;
    const aim = eventTargets(viewFor(w, "p3"), "seat-3", id, { to: "moscow", seats: [...seats] });
    expect(aim.arrivals?.map(a => [a.seat, a.requested, a.symptomsGained, a.symptomsReturned])).toEqual([
      ["seat-4", 2, 1, 0], ["seat-2", 0, 0, 2], ["seat-1", 2, 2, 0],
    ]);
    const session = createGameSession({ world: w });
    send(session, { type: "PLAY", player: "p3", play: aim.play! });
    const after = session.state.world.game!;
    for (const a of aim.arrivals!) {
      expect(after.players[a.seat].hand.length - game.players[a.seat].hand.length).toBe(a.symptomsGained - a.symptomsReturned);
    }
  });

  test("an arrival can only cause a Symptomatic restriction if enough Symptom cards remain", () => {
    const w = toSave(createMilestoneScenario("october-play", { playerCount: 4, seed: 42 })).world;
    const game = w.game!;
    const seat = game.active;
    const player = w.table.seats.find(s => s.seat === seat)!.player;
    game.players[seat].location = "washington";
    game.locations["new-york"].diseaseCubes = 2;
    game.locations["new-york"].agents = 2;
    w.campaign.cities["new-york"].contaminated = true;
    activeAliasOf(w, seat)!.liabilities.push({ id: "symptomatic", region: null });

    for (const available of [2, 1, 0]) {
      game.supplies.symptoms = pack.symptomNames.slice(0, available);
      const drive = optionsFor(w, player).find(({ command }) =>
        command.type === "ACTION" && command.action.a === "drive" && command.action.to === "new-york")!;
      expect(drive.symptomsOnArrival).toBe(available);
      expect(!!drive.blockedOnArrival).toBe(available === 2);
    }
  });

  test("marks undo entry as revealing and requires table vote when an action draws a hidden Symptom card", () => {
    const session = startPlayingGame(106, 3);
    const w = stagePhase(session.state.world, "playing.actions");
    const g = w.game!;
    const seat = g.active;
    const player = w.table.seats.find((s) => s.seat === seat)!.player;
    w.campaign.rules.push("H");
    g.supplies.symptoms = ["Lack of Coordination", "Memory Loss"];
    g.players[seat].location = "washington";
    g.locations["new-york"].diseaseCubes = 2;

    const s2 = createGameSession({ world: w });
    send(s2, { type: "ACTION", player, action: { a: "drive", to: "new-york" } });
    expect(s2.state.world.game!.supplies.symptoms.length).toBe(1);
    expect(s2.state.undo.at(-1)?.reveals).toBe(true);
    send(s2, { type: "UNDO", player });
    expect(s2.state.world.table.undoVote).not.toBeNull();
    expect(s2.state.world.game!.supplies.symptoms.length).toBe(1);
  });

  test("exiting an infiltration site returns to the host city without firing city-entry occupation triggers", () => {
    const session = startPlayingGame(107, 3);
    const w = stagePhase(session.state.world, "playing.actions");
    const g = w.game!;
    const seat = g.active;
    const player = w.table.seats.find((s) => s.seat === seat)!.player;
    w.campaign.rules.push("P", "Q");
    g.supplies.symptoms = ["Mild Paralysis", "Difficulty Breathing"];
    const passport = "pink";
    g.players[seat].passport = passport;
    g.players[seat].tempAlias = null;
    w.campaign.passports[passport].aliases.soviet = {
      affiliation: "soviet",
      created: true,
      name: "Pavel",
      occupation: "red-army-doctor",
      specialization: "deep-cover",
      coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      coverScratched: 0,
      burned: false,
      assets: [],
      liabilities: [],
    };
    g.players[seat].activeAlias = "soviet";
    g.players[seat].location = "novosibirsk";
    g.players[seat].infiltration = { site: "pearl", room: "pearl-entrance" };
    giveSymptomCard(w, seat);
    const symBefore = g.players[seat].hand.filter((id) => g.playerCards[id]?.kind === "symptom").length;
    expect(symBefore).toBe(1);

    const s2 = createGameSession({ world: w });
    send(s2, { type: "ACTION", player, action: { a: "exit-infiltration" } });
    const after = s2.state.world.game!;
    expect(after.players[seat].infiltration).toBeNull();
    expect(after.players[seat].location).toBe("novosibirsk");
    expect(after.players[seat].hand.filter((id) => after.playerCards[id]?.kind === "symptom").length).toBe(1);

    // Street Cleaner also must not clear agents when exiting an infiltration site
    const w2 = structuredClone(w);
    w2.campaign.passports[passport].aliases.soviet.occupation = "street-cleaner";
    w2.game!.locations.novosibirsk.agents = 2;
    const s3 = createGameSession({ world: w2 });
    send(s3, { type: "ACTION", player, action: { a: "exit-infiltration" } });
    expect(s3.state.world.game!.locations.novosibirsk.agents).toBe(2);
  });

  test("Test Pilot removes a Satellite from the game rather than returning it to reserve while conserving total satellites", () => {
    const w = stagePhase(startPlayingGame(108, 3).state.world, "playing.actions");
    openBox(w, "0008");
    const g = w.game!;
    const seat = g.active;
    const player = w.table.seats.find((s) => s.seat === seat)!.player;
    g.players[seat].tempAlias = null;
    g.players[seat].passport = "black";
    g.players[seat].location = "washington";
    w.campaign.passports.black.aliases.allied.created = true;
    w.campaign.passports.black.aliases.allied.assets = [
      { id: "test-pilot", city: "washington", dead: false, boxesChecked: 0 },
    ];
    g.players[seat].activeAlias = "allied";
    g.satellites = ["asia"];
    g.supplies.satellites = 4;

    const s = createGameSession({ world: w });
    send(s, { type: "ACTION", player, action: { a: "test-pilot-remove-satellite", region: "asia" } });
    expect(s.state.world.game!.satellites).toEqual([]);
    expect(s.state.world.game!.supplies.satellites).toBe(4);
    expect(s.state.world.game!.removedSatellites).toBe(1);
    expect(violations(s.state.world)).toEqual([]);
  });

  test("Transport Crew can carry teams on Airlift and Weekend Rendezvous during their own turn, and cannot carry off-turn", () => {
    const w = stagePhase(startPlayingGame(109, 3).state.world, "playing.actions");
    const g = w.game!;
    const seat = g.active;
    const otherSeat = g.seats.find((s) => s !== seat)!;
    const player = w.table.seats.find((s) => s.seat === seat)!.player;
    const otherPlayer = w.table.seats.find((s) => s.seat === otherSeat)!.player;

    g.players[seat].tempAlias = null;
    g.players[seat].passport = "black";
    w.campaign.passports.black.aliases.neutral.created = true;
    w.campaign.passports.black.aliases.neutral.specialization = "transport-crew";
    g.players[seat].activeAlias = "neutral";
    g.players[seat].location = "washington";
    g.players[otherSeat].location = "london";
    g.teams["allied-1"]!.city = "washington";
    g.playerCards["event:airlift"] = { id: "event:airlift", kind: "event", event: "airlift" };
    g.playerCards["event:weekend-rendezvous"] = {
      id: "event:weekend-rendezvous",
      kind: "event",
      event: "weekend-rendezvous",
    };
    g.players[seat].hand.push("event:airlift");
    g.players[otherSeat].hand.push("event:weekend-rendezvous");

    // Off-turn seat cannot carry via Airlift even if given Transport Crew
    g.players[otherSeat].tempAlias = null;
    g.players[otherSeat].passport = "green";
    w.campaign.passports.green.aliases.neutral.created = true;
    w.campaign.passports.green.aliases.neutral.specialization = "transport-crew";
    g.players[otherSeat].activeAlias = "neutral";
    g.teams["neutral-1"]!.city = "london";
    expect(
      reject(w, {
        type: "PLAY",
        player,
        play: {
          e: "airlift",
          target: { kind: "pawn", seat: otherSeat },
          to: "paris",
          carryTeams: ["neutral-1"],
        },
      }),
    ).toContain("own turn");

    // Active Transport Crew carries allied-1 via Airlift
    const s = createGameSession({ world: w });
    send(s, {
      type: "PLAY",
      player,
      play: {
        e: "airlift",
        target: { kind: "pawn", seat },
        to: "madrid",
        carryTeams: ["allied-1"],
      },
    });
    expect(s.state.world.game!.players[seat].location).toBe("madrid");
    expect(s.state.world.game!.teams["allied-1"]!.city).toBe("madrid");

    // Active Transport Crew carries allied-1 via Weekend Rendezvous played by teammate
    send(s, {
      type: "PLAY",
      player: otherPlayer,
      play: {
        e: "weekend-rendezvous",
        to: "london",
        seats: [seat],
        carryTeams: ["allied-1"],
      },
    });
    expect(s.state.world.game!.players[seat].location).toBe("london");
    expect(s.state.world.game!.teams["allied-1"]!.city).toBe("london");
  });

  test("voluntary cover-scratch rooms resolve cover loss before granting rewards and forfeit rewards if burned", () => {
    const w = stagePhase(startPlayingGame(110, 3).state.world, "playing.actions", [
      { t: "room-choice", seat: "seat-1", room: "pearl-directors-office" },
    ]);
    const g = w.game!;
    g.active = "seat-1";
    const player = w.table.seats.find((s) => s.seat === "seat-1")!.player;
    g.players["seat-1"].tempAlias = null;
    g.players["seat-1"].passport = "black";
    w.campaign.passports.black.aliases.soviet.created = true;
    w.campaign.passports.black.aliases.soviet.coverTrack = ["burned", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"];
    w.campaign.passports.black.aliases.soviet.coverScratched = 0;
    g.players["seat-1"].activeAlias = "soviet";
    g.players["seat-1"].location = "novosibirsk";
    g.players["seat-1"].infiltration = { site: "pearl", room: "pearl-directors-office" };
    g.playerCards["city:london"] = { id: "city:london", kind: "city", city: "london" };
    g.playerCards["city:paris"] = { id: "city:paris", kind: "city", city: "paris" };
    g.playerDiscard.push("city:london", "city:paris");

    const sBurn = createGameSession({ world: w });
    send(sBurn, {
      type: "DECIDE",
      player,
      answer: {
        t: "room-choice",
        choice: { room: "pearl-directors-office", skip: false, cards: ["city:london", "city:paris"] },
      },
    });
    expect(sBurn.state.world.campaign.passports.black.aliases.soviet.burned).toBe(true);
    expect(sBurn.state.world.game!.players["seat-1"].hand).toEqual([]);
    expect(sBurn.state.world.game!.playerDiscard).toContain("city:london");
    expect(sBurn.state.world.game!.playerDiscard).toContain("city:paris");

    // With non-burning cover, the reward is granted AFTER cover scratch completes
    const wOk = structuredClone(w);
    wOk.campaign.passports.black.aliases.soviet.coverTrack[0] = "empty";
    const sOk = createGameSession({ world: wOk });
    send(sOk, {
      type: "DECIDE",
      player,
      answer: {
        t: "room-choice",
        choice: { room: "pearl-directors-office", skip: false, cards: ["city:london", "city:paris"] },
      },
    });
    expect(sOk.state.world.campaign.passports.black.aliases.soviet.coverScratched).toBe(1);
    expect(sOk.state.world.game!.players["seat-1"].hand).toContain("city:london");
    expect(sOk.state.world.game!.players["seat-1"].hand).toContain("city:paris");
  });

  test("voluntary card and room effects enforce full-effect requirements (rulebook p. 15) and CONFIRM_EVENTS requires exact funded count", () => {
    const w = stagePhase(startPlayingGame(111, 3).state.world, "playing.actions");
    const g = w.game!;
    const seat = g.active;
    const player = w.table.seats.find((s) => s.seat === seat)!.player;
    w.campaign.rules.push("E");
    g.playerCards["event:extended-time"] = { id: "event:extended-time", kind: "event", event: "extended-time" };
    g.playerCards["event:trial-vaccine"] = { id: "event:trial-vaccine", kind: "event", event: "trial-vaccine" };
    g.players[seat].hand.push("event:extended-time", "event:trial-vaccine");

    g.supplies.actionTokens = 1;
    expect(reject(w, { type: "PLAY", player, play: { e: "extended-time" } })).toContain("2 Action tokens");

    g.locations.london.diseaseCubes = 1;
    expect(reject(w, { type: "PLAY", player, play: { e: "trial-vaccine", targets: ["london"] } })).toContain("2 Disease cubes");

    // CONFIRM_EVENTS rejects fewer than funded event count
    const wEv = stagePhase(w, "setup.events");
    wEv.campaign.funding = 5;
    wEv.game!.pickedEvents = ["airlift"];
    wEv.game!.discretionaryCheckedThisGame = 0;
    expect(reject(wEv, { type: "CONFIRM_EVENTS", player })).toContain("exactly 5");
  });

  test("Temporary Alias selection runs Check Surveillance when Washington has lost its safehouse and carries surveillance", () => {
    const w = stagePhase(startPlayingGame(112, 3).state.world, "playing.surveillance");
    const g = w.game!;
    const seat = g.active;
    const player = w.table.seats.find((s) => s.seat === seat)!.player;
    g.players[seat].needsTempAlias = true;
    g.players[seat].activeAlias = null;
    g.players[seat].location = "washington";
    g.locations.washington.safehouse = false;
    w.campaign.cities.washington.surveillance = 1;
    g.players[seat].hand = ["city:london", "city:paris"];
    g.playerCards["city:london"] = { id: "city:london", kind: "city", city: "london" };
    g.playerCards["city:paris"] = { id: "city:paris", kind: "city", city: "paris" };

    const s = createGameSession({ world: w });
    send(s, { type: "BEGIN_TURN", player });
    expect(topDecision(s.state.world)?.t).toBe("pick-temp-alias");
    send(s, {
      type: "DECIDE",
      player,
      answer: { t: "pick-temp-alias", occupation: "clinic-planner" },
    });
    expect(topDecision(s.state.world)).toEqual({
      t: "discard-card",
      seat,
      remaining: 1,
      source: "Surveillance in Washington",
    });
  });

  test("named Infection cards and starting intensity enter play only after the ninth opening Threat", () => {
    const setup = toSave(createMilestoneScenario("july-satellites", { seed: 42, playerCount: 3 })).world;
    const cards = setup.campaign.infectionCards;
    const intensity = cards.reduce((total, card) => total + card.startingIntensity, 0);
    expect(intensity).toBeGreaterThan(0);
    setup.campaign.attempt = 2;
    setup.campaign.replayObjectives = setup.game!.objectives;
    const session = createGameSession({ world: stagePhase({ ...setup, game: null }, "lobby") });
    send(session, { type: "START_GAME", player: "p1" });
    for (let draw = 0; draw < 9; draw++) {
      const game = session.state.world.game!;
      expect(game.threatDiscard).toHaveLength(draw);
      expect(game.supplies.diseaseCubes).toBe(setup.campaign.diseaseCubeSupplyMax);
      send(session, { type: "FLIP_OPENING_THREAT", player: "p1" });
    }
    const game = session.state.world.game!;
    expect(game.threatDiscard.slice(0, 9).every(card => card.kind === "city")).toBe(true);
    expect(game.threatDiscard.slice(9).map(card => card.id)).toEqual(cards.map(card => card.id));
    expect(game.supplies.diseaseCubes).toBe(setup.campaign.diseaseCubeSupplyMax - intensity);
  });

  test("Sabik gives the team four PEARL reveals and a Checkpoint before disclosing Langley", () => {
    const session = createMilestoneScenario("november-offer", { playerCount: 3, seed: 42 });
    send(session, { type: "DECIDE", player: "p1", answer: { t: "sabik-offer", choice: "accept" } });
    const start = session.state.world;
    expect(start.campaign.readings.at(-1)?.ref).toBe("legacy/sealed-11-03");
    expect(start.game!.infiltrationSites.langley).toBeUndefined();
    const chosen = start.game!.infiltrationSites.pearl!.tokens.slice(0, 4);
    for (const token of chosen) {
      send(session, { type: "DECIDE", player: "p1", answer: { t: "reveal-pearl-tokens", tokenId: token.id } });
    }
    const checkpoint = session.state.world;
    expect(checkpoint.campaign.readings.at(-1)?.ref).toBe("legacy/sealed-11-04");
    expect(checkpoint.game!.locations.sydney.pursuit).toBe(true);
    expect(checkpoint.game!.infiltrationSites.langley).toBeUndefined();
    const resumed = createGameSession(parseSave(JSON.parse(JSON.stringify(toSave(checkpoint)))));
    send(resumed, { type: "DECIDE", player: "p1", answer: { t: "place-free-checkpoint", a: "los-angeles", b: "sydney" } });
    const game = resumed.state.world.game!;
    expect(game.checkpoints).toHaveLength(1);
    expect(game.infiltrationSites.langley).toBeDefined();
    expect(game.infiltrationSites.pearl!.tokens.filter(token => token.revealed))
      .toEqual(chosen.map(token => ({ ...token, revealed: true })));
  });

  test("the holder discards and chooses local liabilities for the other pages of their passport", () => {
    const saved = createMilestoneScenario("june-infiltration", { seed: 42, playerCount: 3 });
    const w = stagePhase(saved.state.world, "over");
    const game = w.game!;
    w.campaign.attempt = 2;
    game.outcome = { ended: true, reason: "No agents", evaluation: null };
    game.objectives[0]!.status = "completed";
    for (const color of ["black", "green", "pink"] as const) {
      const { allied, neutral } = w.campaign.passports[color].aliases;
      allied.coverTrack[allied.coverScratched] = "empty";
      neutral.coverTrack[neutral.coverScratched] = color === "green" ? "discard" : color === "pink" ? "liability" : "empty";
    }
    game.players["seat-3"].location = "bangkok";
    const hand = game.players["seat-2"].hand;
    const session = createGameSession({ world: w });
    send(session, { type: "CONTINUE", player: "p1" });
    expect(topDecision(session.state.world)).toMatchObject({ t: "discard-card", seat: "seat-2" });
    const discard = { t: "discard-card", card: hand[0]! } as const;
    expect(reject(session.state.world, { type: "DECIDE", player: "p1", answer: discard })).not.toBeNull();
    send(session, { type: "DECIDE", player: "p2", answer: discard });
    expect(session.state.world.game!.players["seat-2"].hand).toEqual(hand.slice(1));
    const sticker = { t: "choose-liability", liability: "cipher-decoded" } as const;
    expect(reject(session.state.world, { type: "DECIDE", player: "p1", answer: sticker })).not.toBeNull();
    send(session, { type: "DECIDE", player: "p3", answer: sticker });
    const { neutral, allied } = session.state.world.campaign.passports.pink.aliases;
    expect(neutral.liabilities).toContainEqual({ id: "cipher-decoded", region: "asia" });
    expect(allied.liabilities).toEqual(w.campaign.passports.pink.aliases.allied.liabilities);
  });

  test("Help from Sabik can ignore multiple distinct restrictions in one turn, and direct cover scratches prompt for inactive alias liabilities", () => {
    const w = stagePhase(startPlayingGame(113, 3).state.world, "playing.actions");
    const g = w.game!;
    const seat = g.active;
    const player = w.table.seats.find((s) => s.seat === seat)!.player;
    w.campaign.helpFromSabikBoxesLeft = 3;
    g.activeRestrictions = ["oversight-required", "erratic"];

    const s = createGameSession({ world: w });
    send(s, { type: "ACTION", player, action: { a: "use-help-from-sabik", restriction: "oversight-required" } });
    send(s, { type: "ACTION", player, action: { a: "use-help-from-sabik", restriction: "erratic" } });
    expect(s.state.world.game!.ignoredRestrictionsThisTurn).toEqual(["oversight-required", "erratic"]);
    expect(s.state.world.campaign.helpFromSabikBoxesLeft).toBe(1);

    // Direct cover scratch hitting a liability on an inactive alias queues choose-liability for that exact alias
    const wLib = stagePhase(s.state.world, "playing.actions");
    wLib.campaign.passports.white.aliases.neutral.created = true;
    wLib.campaign.passports.white.aliases.neutral.coverTrack = ["liability", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"];
    wLib.campaign.passports.white.aliases.neutral.coverScratched = 0;
    scratchAliasCoverDirect(wLib, "white", "neutral", "Debrief 231");
    expect(topDecision(wLib)).toMatchObject({
      t: "choose-liability",
      targetAlias: { passport: "white", affiliation: "neutral" },
    });
    const chosenLib = wLib.campaign.availableLiabilities[0]!;
    const sLib = createGameSession({ world: wLib });
    send(sLib, {
      type: "DECIDE",
      player: wLib.table.seats.find((ts) => ts.seat === wLib.game!.seats[0])!.player,
      answer: { t: "choose-liability", liability: chosenLib },
    });
    expect(sLib.state.world.campaign.passports.white.aliases.neutral.liabilities.map((l) => l.id)).toContain(chosenLib);
  });

  test("Relapse dealt during setup triggers immediately and deals a replacement card, while Attempt 2 keeps Sabik setup bonuses and skips completed infiltration sites", () => {
    let triggeredRelapse = false;
    for (let seed = 1; seed <= 40 && !triggeredRelapse; seed++) {
      const w = structuredClone(startPlayingGame(seed, 3).state.world);
      w.campaign.relapseInDeck = true;
      w.campaign.rules.push("H");
      w.campaign.passports.black.chronicInfections = 1;
      w.game!.supplies.symptoms = ["Mild Paralysis", "Difficulty Breathing"];
      w.game!.players["seat-1"].passport = "black";
      w.game!.players["seat-1"].hand = [];
      w.game!.players["seat-2"].hand = [];
      w.game!.players["seat-3"].hand = [];
      w.game!.pickedEvents = [];
      w.game!.objectives = [];
      w.game!.playerDiscard = [];
      setupPlayerDeck(w);
      if (w.game!.playerDiscard.includes("relapse-09-11")) {
        triggeredRelapse = true;
        const totalCityDealt = w.game!.seats.reduce(
          (sum, seat) =>
            sum +
            w.game!.players[seat].hand.filter((id) => w.game!.playerCards[id]?.kind === "city").length,
          0,
        );
        expect(totalCityDealt).toBe(9);
        expect(w.game!.supplies.symptoms.length).toBe(0);
        for (const seat of w.game!.seats) {
          expect(w.game!.players[seat].hand.includes("relapse-09-11")).toBe(false);
        }
      }
    }
    expect(triggeredRelapse).toBe(true);

    // Attempt 2 keeps Sabik setup bonuses for still-active objectives and omits completed temporary sites
    const wSabik = structuredClone(startPlayingGame(115, 3).state.world);
    wSabik.campaign.month = 11;
    wSabik.campaign.attempt = 2;
    wSabik.campaign.branch = "sabik";
    openBox(wSabik, "0006");
    openBox(wSabik, "0003");
    wSabik.campaign.rules.push("N");
    wSabik.game!.supplies.checkpointTokens = 12;
    wSabik.game!.objectives = [
      {
        id: "nov-s1",
        cardCode: "sealed-11-03",
        title: "Sabotage Manufacturing Facility",
        description: "",
        kind: "infiltration",
        status: "active",
        infiltrationSite: "pearl",
        infiltrationRoom: "pearl-manufacturing-facility",
        debriefComplete: 102,
        debriefFail: 235,
        hiddenCardId: null,
        targetRevealed: false,
        trialCardIds: [],
        eliminatedCities: [],
      },
      {
        id: "nov-s3",
        cardCode: "sealed-11-05",
        title: "Recover COdA Sample",
        description: "",
        kind: "infiltration",
        status: "completed",
        infiltrationSite: "langley",
        infiltrationRoom: "lg-cold-storage",
        debriefComplete: 226,
        debriefFail: 130,
        hiddenCardId: null,
        targetRevealed: false,
        trialCardIds: [],
        eliminatedCities: [],
      },
    ];
    wSabik.stack = [];
    prepareThreatAndBoardSetup(wSabik);
    expect(wSabik.game!.infiltrationSites.langley).toBeUndefined();
    expect(wSabik.game!.infiltrationSites.pearl).toBeDefined();
    expect(pendingDecisions(wSabik).some((d) => d.t === "reveal-pearl-tokens" && d.remaining === 4)).toBe(true);
  });

  test("exposeCity never downgrades an already-exposed city intensity or creates a duplicate Infection card", () => {
    const w = structuredClone(startPlayingGame(116, 3).state.world);
    exposeCity(w, "lima", 2);
    expect(w.campaign.cities.lima.exposedIntensity).toBe(2);
    expect(w.campaign.infectionCards.filter((c) => c.city === "lima").length).toBe(1);

    exposeCity(w, "lima", 0);
    expect(w.campaign.cities.lima.exposedIntensity).toBe(2);
    expect(w.campaign.infectionCards.filter((c) => c.city === "lima").length).toBe(1);

    exposeCity(w, "lima", 3);
    expect(w.campaign.cities.lima.exposedIntensity).toBe(3);
    expect(w.campaign.infectionCards.filter((c) => c.city === "lima").length).toBe(1);
    expect(w.campaign.infectionCards.find((c) => c.city === "lima")?.startingIntensity).toBe(3);
  });

  test("legacy/09-10 does not duplicate relapse-09-11 when Relapse is already in the Player deck", () => {
    const w = structuredClone(startPlayingGame(117, 3).state.world);
    const g = w.game!;
    w.campaign.passports.black.chronicInfections = 1;
    w.campaign.relapseInDeck = true;
    g.playerCards["relapse-09-11"] = { id: "relapse-09-11", kind: "relapse" };
    g.playerDeck.push("relapse-09-11");
    const idx = w.campaign.legacyOrder.indexOf("legacy/09-10");
    w.campaign.legacyIndex = idx;
    w.campaign.legacyPause = "legacy/09-10";

    readLegacyPause(w, "legacy/09-10");

    expect(g.playerDeck.includes("relapse-09-11")).toBe(true);
    expect(g.playerDiscard.includes("relapse-09-11")).toBe(false);
    expect(violations(w)).toEqual([]);
  });

  test("Restriction Hesitant requires an additional City card and rejects Event cards", () => {
    const session = startPlayingGame(118, 2);
    const activePlayer = session.state.world.table.seats.find(
      (s) => s.seat === session.state.world.game!.active,
    )!.player!;
    send(session, { type: "BEGIN_TURN", player: activePlayer });
    const w = structuredClone(session.state.world);
    const g = w.game!;
    const active = g.active;
    const player = activePlayer;
    g.activeRestrictions = ["hesitant"];
    const tokyoId = Object.keys(g.playerCards).find((id) => {
      const card = g.playerCards[id];
      return card?.kind === "city" && card.city === "tokyo";
    })!;
    const parisId = Object.keys(g.playerCards).find((id) => {
      const card = g.playerCards[id];
      return card?.kind === "city" && card.city === "paris";
    })!;
    const evId = "event:airlift";
    g.playerCards[evId] = { id: evId, kind: "event", event: "airlift" };
    for (const id of [tokyoId, parisId, evId]) {
      const di = g.playerDeck.indexOf(id);
      if (di !== -1) g.playerDeck.splice(di, 1);
      for (const s of g.seats) {
        const hi = g.players[s].hand.indexOf(id);
        if (hi !== -1) g.players[s].hand.splice(hi, 1);
      }
    }
    g.players[active].hand.push(tokyoId, parisId, evId);

    expect(
      reject(w, {
        type: "ACTION",
        player,
        action: { a: "commercial-flight", card: tokyoId, extraCard: evId },
      }),
    ).toContain("City card");

    expect(
      reject(w, {
        type: "ACTION",
        player,
        action: { a: "commercial-flight", card: tokyoId, extraCard: parisId },
      }),
    ).toBeNull();
  });

  test("Red Army Doctor entering a Soviet city with Disease cubes and Contamination takes no Symptom cards and preserves undo", () => {
    const session = startPlayingGame(119, 2);
    const w = stagePhase(session.state.world, "playing.actions");
    const g = w.game!;
    const seat = g.active;
    const player = w.table.seats.find((s) => s.seat === seat)!.player!;
    w.campaign.rules.push("H", "J");
    g.supplies.symptoms = ["Mild Paralysis", "Difficulty Breathing", "Blurred Vision", "Fever"];
    const passport = "pink";
    g.players[seat].passport = passport;
    g.players[seat].tempAlias = null;
    w.campaign.passports[passport].aliases.soviet = {
      affiliation: "soviet",
      created: true,
      name: "Pavel",
      occupation: "red-army-doctor",
      specialization: "deep-cover",
      coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      coverScratched: 0,
      burned: false,
      assets: [],
      liabilities: [],
    };
    g.players[seat].activeAlias = "soviet";
    g.players[seat].location = "kiev";
    g.locations.moscow.diseaseCubes = 2;
    g.supplies.diseaseCubes = Math.max(0, w.campaign.diseaseCubeSupplyMax - 2);
    w.campaign.cities.moscow.contaminated = true;
    // Give 1 pre-existing Symptom card ("Mild Paralysis") to verify it is returned while remaining supply is untouched
    giveSymptomCard(w, seat);
    const remainingSupplyBefore = [...g.supplies.symptoms];

    const s2 = createGameSession({ world: w });
    send(s2, { type: "ACTION", player, action: { a: "drive", to: "moscow" } });

    const gAfter = s2.state.world.game!;
    expect(gAfter.players[seat].location).toBe("moscow");
    expect(gAfter.players[seat].hand.some((id) => gAfter.playerCards[id]?.kind === "symptom")).toBe(false);
    expect(gAfter.supplies.symptoms).toEqual([...remainingSupplyBefore, "Mild Paralysis"]);
    expect(s2.state.undo.length).toBe(1);
  });

  test("createMilestoneScenario produces rule-valid states and PlayerView exposes readings without leaking hidden cover", () => {
    const janForge = createMilestoneScenario("january-forge", { playerCount: 3, seed: 7 });
    expect(topDecision(janForge.state.world)).toEqual({
      t: "create-aliases",
      affiliation: "allied",
    });
    expect(violations(janForge.state.world)).toEqual([]);

    const pearl = createMilestoneScenario("september-pearl", { playerCount: 3, seed: 7 });
    expect(pearl.state.world.campaign.month).toBe(9);
    expect(pearl.state.world.campaign.openedBoxes).toContain("0003");
    expect(phaseOf(pearl.state.world)).toBe("playing.actions");
    expect(violations(pearl.state.world)).toEqual([]);

    const view = viewFor(pearl.state.world, "p1");
    expect(view.campaign.readings.length).toBe(view.campaign.readingsCount);
    expect(view.campaign.readings.length).toBeGreaterThan(0);
    expect(view.campaign.passports.black.aliases.allied.revealedCoverTrack.length).toBe(
      view.campaign.passports.black.aliases.allied.coverScratched,
    );

    const novOffer = createMilestoneScenario("november-offer", { playerCount: 3, seed: 7 });
    expect(topDecision(novOffer.state.world)).toEqual({ t: "sabik-offer" });
    expect(violations(novOffer.state.world)).toEqual([]);
  });

  test("ASSIGN_PASSPORT atomically swaps passport colors between seated operatives and exposes legal options in PlayerView", () => {
    const session = createGameSession({ seed: 11 });
    send(session, { type: "JOIN", player: "p1", name: "Alice" });
    send(session, { type: "JOIN", player: "p2", name: "Bob" });

    const viewBefore = viewFor(session.state.world, "p1");
    expect(
      viewBefore.options.some(
        (o) =>
          o.command.type === "ASSIGN_PASSPORT" &&
          o.command.seat === "seat-1" &&
          o.command.passport === "green",
      ),
    ).toBe(true);

    send(session, { type: "ASSIGN_PASSPORT", player: "p1", seat: "seat-1", passport: "green" });
    const viewAfter = viewFor(session.state.world, "p1");
    expect(viewAfter.campaign.seating.find((s) => s.seat === "seat-1")?.passport).toBe("green");
    expect(viewAfter.campaign.seating.find((s) => s.seat === "seat-2")?.passport).toBe("black");
    expect(violations(session.state.world)).toEqual([]);
  });
});
