import { expect, test } from "bun:test";
import {
  activeAliasOf,
  advanceThroughMonth,
  buildAnimationCues,
  cityOfCard,
  createEngineState,
  createGameSession,
  createSeasonEngine,
  createMilestoneScenario,
  createRecording,
  discardFromHand,
  endGameNow,
  exposeCity,
  giveSymptomCard,
  objectiveCities,
  openBox,
  optionsFor,
  pack,
  pushDecision,
  pushReading,
  queueCoverLoss,
  resolveOneCoverScratch,
  readDebrief,
  readLegacyPause,
  recordGameStep,
  replayRecording,
  stackForPhase,
  topDecision,
  toSave,
  viewFor,
} from "@repo/game";
import { parseCampaignSave } from "./backup";
import { disclosedWorld, presentTransition, resumePresentation, saveCampaign } from "./presentation";
import { loadReplay } from "./replay";
import { describeReplay } from "./replays";

test("a guest sees Sabik completed during the debrief even after the host reloads", () => {
  const before = toSave(createMilestoneScenario("prologue-play", { playerCount: 2, seed: 42 })).world;
  before.game!.teams["soviet-1"].city = "novosibirsk";
  const session = createGameSession({ world: before });
  const player = before.table.seats.find(s => s.seat === before.game!.active)!.player;
  session.dispatch({ type: "ACTION", player, action: { a: "acquire-targets", objective: "pro-2" } });
  const after = session.state.world;
  const pending = presentTransition(before, after)!;
  const resumed = resumePresentation(saveCampaign(after, pending))!;
  for (const packet of [pending, resumed]) {
    const guest = viewFor(disclosedWorld(packet), player === "p1" ? "p2" : "p1");
    expect(guest.game!.objectives.find(o => o.id === "pro-2")!.status).toBe("completed");
  }
});

test("hidden-target and trial objectives disclose resolution during their debrief without revealing hidden cards early", () => {
  const jan = toSave(createMilestoneScenario("january-play", { playerCount: 3, seed: 42 })).world;
  const unknown = jan.game!.objectives.find(o => o.kind === "unknown-city")!;
  const hiddenCard = unknown.hiddenCardId!;
  const targetCity = cityOfCard(jan.game!, hiddenCard)!;
  jan.game!.teams[`${pack.cityById[targetCity].affiliation}-1`]!.city = targetCity;
  const janPlayer = jan.table.seats.find(s => s.seat === jan.game!.active)!.player;
  const janSession = createGameSession({ world: jan });
  janSession.dispatch({ type: "ACTION", player: janPlayer, action: { a: "acquire-targets", objective: unknown.id } });
  const janPending = presentTransition(jan, janSession.state.world)!;
  const janDebrief = janPending.moments.findIndex(m => m.kind === "reading" && m.reading.ref === `debrief/${unknown.debriefComplete}`);
  const janVisible = disclosedWorld(janPending, janDebrief).game!.objectives.find(o => o.id === unknown.id)!;
  expect(janVisible.status).toBe("completed");
  expect(janVisible.targetRevealed).toBe(false);
  expect(janVisible.hiddenCardId).toBe(hiddenCard);

  const { before: junBefore, after: junAfter } = failedTrials("june-infiltration");
  const trial = junBefore.game!.objectives.find(o => o.kind === "disrupt-trial")!;
  const junPending = presentTransition(junBefore, junAfter)!;
  const trialDebrief = junPending.moments.findIndex(m => m.kind === "reading" && m.reading.ref === `debrief/${trial.debriefFail}`);
  const trialVisible = disclosedWorld(junPending, trialDebrief).game!.objectives.find(o => o.id === trial.id)!;
  expect(trialVisible.status).toBe("failed");
  expect(trialVisible.trialCardIds).toEqual(trial.trialCardIds);
});

test("saving between quarantine steps preserves the Exposed City sticker until the named Infection card has been destroyed and the sticker removed", () => {
  const before = toSave(createMilestoneScenario("february-play", { playerCount: 3, seed: 42 })).world;
  exposeCity(before, "cairo", 1);
  exposeCity(before, "lagos", 1);
  const after = structuredClone(before);
  readDebrief(after, 175, { targetCity: "cairo" });
  const pending = presentTransition(before, after)!;
  const stateAt = (step: string) => {
    const index = pending.moments.findIndex(m => m.kind === "handling" && m.step === step);
    expect(index).toBeGreaterThan(0);
    const save = parseCampaignSave(saveCampaign(after, { ...pending, index }));
    return disclosedWorld(resumePresentation(save)!);
  };
  const issued = before.campaign.infectionCards.find(c => c.city === "cairo")!;
  expect(stateAt("destroy").campaign.infectionCards).toContainEqual(issued);
  const torn = stateAt("destroyed");
  expect(torn.campaign.infectionCards).not.toContainEqual(issued);
  expect(torn.game!.gameEndArea.some(c => c.id === issued.id)).toBe(false);
  expect(torn.campaign.cities.cairo.exposedIntensity).toBe(1);
  const removed = stateAt("filed");
  expect(removed.campaign.cities.cairo.exposedIntensity).toBeNull();
  expect(removed.campaign.cities.lagos.exposedIntensity).toBe(1);
  expect(removed.campaign.infectionCards).toEqual(after.campaign.infectionCards);
});

test("the shared trial draw stays hidden until its cities are dealt and survives a suspended briefing without opening Threats", () => {
  const session = createMilestoneScenario("january-upkeep", { playerCount: 2, seed: 42 });
  advanceThroughMonth(session);
  if (session.state.world.campaign.month === 1) advanceThroughMonth(session);
  const before = session.state.world;
  session.dispatch({ type: "START_GAME", player: "p1" });
  const after = session.state.world;
  const trial = after.game!.objectives.find(o => o.kind === "disrupt-trial")!;
  const pending = presentTransition(before, after)!;
  const deal = pending.moments.findIndex(m => m.kind === "trials");
  expect(deal).toBeGreaterThan(0);
  expect(disclosedWorld(pending, deal - 1).game?.playerCards[trial.trialCardIds[0]!]).toBeUndefined();
  const resume = resumePresentation(parseCampaignSave(saveCampaign(after, { ...pending, index: deal })))!;
  const publicGame = viewFor(disclosedWorld(resume), "p2").game;
  expect(publicGame?.objectives.find(o => o.id === trial.id)?.trialCities).toEqual(objectiveCities(after, trial));
  expect(publicGame?.threatDeckCount).toBe(0);
  expect(publicGame?.objectives).toHaveLength(1);
});

test("the table can read its accepted assessment before agreeing to reveal the board setup", () => {
  const session = createMilestoneScenario("january-forge", { seed: 42, playerCount: 2 });
  const forge = optionsFor(session.state.world, "p1").find(o => o.command.type === "DECIDE")!;
  session.dispatch(forge.command);
  const before = session.state.world;
  const answers = { 1: "AGREE", 2: "DISAGREE", 3: "DISAGREE" } as const;
  session.dispatch({ type: "DECIDE", player: "p1", answer: { t: "psych-questions", answers } });
  const after = session.state.world;
  const transition = presentTransition(before, after)!;
  const visible = viewFor(disclosedWorld(transition), "p2");
  expect(visible.campaign.psychAnswers).toEqual(answers);
  expect(visible.game!.pendingTop).toBeNull();
  expect(visible.campaign.personnelFile).toEqual(after.campaign.personnelFile);
  expect(visible.game?.threatDeckCount).toBe(viewFor(before, "p2").game?.threatDeckCount);
  expect(before.campaign.personnelFile).toHaveLength(0);
});

test("an interrupted recording ends at the shared reading and hides later cards and consequences", () => {
  const engine = createGameSession({ seed: 8 });
  for (const name of ["Alice", "Ben"]) engine.dispatch({ type: "JOIN", name, player: name });
  const before = engine.state.world;
  const record = createRecording(toSave(before), { startedAt: 10 });
  const start = { type: "START_GAME", player: "Alice" } as const;
  engine.dispatch(start);
  const after = engine.state.world;
  recordGameStep(record, before, after, start, { at: 12 });
  const pending = presentTransition(before, after)!;
  pending.index = pending.moments.findIndex((m) => m.kind === "reading");
  const saved = parseCampaignSave(JSON.parse(JSON.stringify(saveCampaign(after, pending, record))));
  const resumed = resumePresentation(saved)!;
  const replay = loadReplay(saved.record);
  expect(replay.frames.at(-1)?.moment).toEqual(resumed.moments[resumed.index]);
  expect(replay.frames.every((frame) => frame.world.game === null)).toBe(true);
  const complete = loadReplay(saveCampaign(after, null, record).record);
  const notes = complete.frames.findLast(frame => frame.moment?.kind === "reading" && frame.moment.reading.ref === "legacy/00-05")!;
  expect(notes.world.campaign.intelFile).toHaveLength(0);
  const ready = complete.frames.find(frame => frame.moment?.kind === "ready")!;
  expect(ready.world.campaign.intelFile.map(item => item.id)).toContain("legacy/00-05");
  expect(complete.frames.at(-1)?.world.game?.openingThreatsLeft).toBe(9);
});

test("resuming a retired draw opens the briefing while its recording stays before the reveal", () => {
  const engine = createGameSession({ seed: 8 });
  for (const name of ["Alice", "Ben"]) engine.dispatch({ type: "JOIN", name, player: name });
  // Pre-change v5 saves already carried campaign/intro before the first START_GAME.
  const prior = structuredClone(engine.state.world);
  pushReading(prior, "system", "campaign/intro", "Situation Room Briefing", "Intro");
  engine.replaceState({ world: prior, undo: [] });
  const before = engine.state.world;
  const record = createRecording(toSave(before));
  const start = { type: "START_GAME", player: "Alice" } as const;
  engine.dispatch(start);
  const after = engine.state.world;
  recordGameStep(record, before, after, start);
  const draw = { version: 5, index: 0 } as const;
  record.meta.reading = { step: 1, ...draw };
  const saved = parseCampaignSave({ ...toSave(after), presentation: { before: toSave(before), ...draw }, record });
  const resumed = resumePresentation(saved)!;
  expect(resumed.moments[resumed.index]).toMatchObject({ kind: "reading", reading: { ref: "legacy/00-01" } });
  const replay = loadReplay(saved.record);
  expect(replay.frames.every((frame) => frame.moment === null)).toBe(true);
  expect(replay.frames.at(-1)?.world.campaign.readings).toEqual(before.campaign.readings);
});

test("the opening campaign briefing plays once on the first mission whether starting Prologue or skipping to January", () => {
  const prologue = createGameSession({ seed: 12 });
  for (const name of ["Alice", "Ben"]) prologue.dispatch({ type: "JOIN", name, player: name });
  const beforePrologue = prologue.state.world;
  prologue.dispatch({ type: "START_GAME", player: "Alice" });
  const firstPrologue = presentTransition(beforePrologue, prologue.state.world)!;
  expect(firstPrologue.moments.filter((m) => m.kind === "reading").map((m) => `${m.reading.ref}#${m.line}`)).toEqual([
    "campaign/intro#0",
    "campaign/intro#1",
    "campaign/intro#2",
    "campaign/intro#3",
    "campaign/intro#4",
    "legacy/00-01#0",
    "legacy/00-05#0",
  ]);

  advanceThroughMonth(prologue);
  const beforeReplay = prologue.state.world;
  prologue.dispatch({ type: "START_GAME", player: "Alice" });
  expect(presentTransition(beforeReplay, prologue.state.world)?.moments.some((m) => m.kind === "reading")).toBe(false);

  advanceThroughMonth(prologue);
  prologue.dispatch({ type: "BEGIN_JANUARY", player: "Alice" });
  const beforeJanuaryAfterPrologue = prologue.state.world;
  prologue.dispatch({ type: "START_GAME", player: "Alice" });
  const januaryAfterPrologue = presentTransition(beforeJanuaryAfterPrologue, prologue.state.world)!;
  expect(januaryAfterPrologue.moments.filter((m) => m.kind === "reading").map((m) => `${m.reading.ref}#${m.line}`)).toEqual([
    "legacy/01-01#0",
  ]);

  const skipped = createGameSession({ seed: 12 });
  for (const name of ["Alice", "Ben"]) skipped.dispatch({ type: "JOIN", name, player: name });
  skipped.dispatch({ type: "BEGIN_JANUARY", player: "Alice" });
  const beforeSkippedJan = skipped.state.world;
  skipped.dispatch({ type: "START_GAME", player: "Alice" });
  const skippedJan = presentTransition(beforeSkippedJan, skipped.state.world)!;
  expect(skippedJan.moments.filter((m) => m.kind === "reading").map((m) => `${m.reading.ref}#${m.line}`)).toEqual([
    "campaign/intro#0",
    "campaign/intro#1",
    "campaign/intro#2",
    "campaign/intro#3",
    "campaign/intro#4",
    "legacy/01-01#0",
  ]);
});

test("skipping training releases Coop's notes to the table only after his briefing", () => {
  const session = createGameSession({ seed: 12 });
  for (const name of ["Alice", "Ben"]) session.dispatch({ type: "JOIN", name, player: name });
  const training = session.state.world;
  session.dispatch({ type: "BEGIN_JANUARY", player: "Alice" });
  const lobby = session.state.world;
  session.dispatch({ type: "START_GAME", player: "Alice" });
  const opening = presentTransition(lobby, session.state.world)!;
  const january = opening.moments.findIndex(m => m.kind === "reading" && m.reading.ref === "legacy/01-01");
  const filing = expect.objectContaining({ cue: "intel-filed", id: "legacy/00-05" });
  expect(buildAnimationCues(training, lobby)).not.toContainEqual(filing);
  expect(opening.cues.slice(0, january).flat()).not.toContainEqual(filing);
  expect(opening.cues[january]).toContainEqual(filing);
  for (const viewer of ["Ben", "observer"]) {
    const notes = (world: typeof lobby) => viewFor(world, viewer).campaign.intelFile.filter(item => item.id === "legacy/00-05");
    expect(notes(lobby)).toHaveLength(0);
    for (let i = 0; i < january; i++) expect(notes(disclosedWorld(opening, i))).toHaveLength(0);
    expect(notes(disclosedWorld(opening, january))).toHaveLength(1);
  }
});

test("a shared reading with a delayed reveal never sends the other side before its turn", () => {
  for (const ref of ["legacy/sealed-12-02", "legacy/12-02"]) {
    const before = createGameSession().state.world;
    const after = structuredClone(before);
    const card = pack.legacyArchive[ref]!;
    pushReading(after, "legacy", card.id, "", `[FRONT]\n${card.front}\n\n[BACK]\n${card.back}`);
    const sequence = presentTransition(before, after)!.moments.filter((item) => item.kind === "reading");
    expect(sequence[0]!.reading.text).not.toContain(card.back!);
    expect(sequence[1]!.reading.text).toContain(card.back!);
  }
});

test("older December saves keep the next unread card after the briefing gained a second side", () => {
  const before = createGameSession().state.world;
  const after = structuredClone(before);
  for (const ref of ["legacy/12-02", "legacy/12-06"]) {
    const card = pack.legacyArchive[ref]!;
    pushReading(after, "legacy", card.id, "", `[FRONT]\n${card.front}\n\n[BACK]\n${card.back}`);
  }
  const pending = resumePresentation({ ...toSave(after), presentation: { before: toSave(before), index: 2, version: 7 } })!;
  expect(pending.moments[pending.index]).toMatchObject({ kind: "reading", reading: { ref: "legacy/12-06" }, line: 0 });
  const restored = resumePresentation(saveCampaign(after, pending))!;
  expect(restored.moments[restored.index]).toEqual(pending.moments[pending.index]);
});

test("opening the compound does not disclose unopened rooms in the shared history", () => {
  const world = structuredClone(createGameSession().state.world);
  openBox(world, "0003");
  const entries = viewFor(world, "guest").campaign.readings;
  const box = entries.find((entry) => entry.ref === "box/0003")!;
  const rooms = pack.sites.pearl.rooms;
  for (const room of rooms) expect(box.text).not.toContain(room.name.toUpperCase() + "\n");
});

test("a saved Prologue keeps its recording through the last debrief even after the game closes", () => {
  const before = structuredClone(createMilestoneScenario("prologue-play", { playerCount: 2, seed: 1 }).state.world);
  endGameNow(before, "Player deck empty");
  before.stack = stackForPhase("over");
  const engine = createGameSession({ world: before });
  const command = { type: "CONTINUE", player: before.table.seats[0]!.player } as const;
  engine.dispatch(command);
  const after = engine.state.world;
  const recording = createRecording(toSave(before));
  recordGameStep(recording, before, after, command);
  const pending = presentTransition(before, after)!;
  const tally = pending.moments.findIndex(m => m.kind === "tally");
  expect(pending.cues[tally]?.filter(cue => cue.cue === "game-ended").map(cue => cue.evaluation))
    .toEqual([after.campaign.results.at(-1)!.evaluation]);
  const save = parseCampaignSave(saveCampaign(after, pending, recording));
  expect(save.record).toBeDefined();
  expect(loadReplay(save.record).frames.at(-1)!.moment).toEqual(pending.moments[0]!);

  const complete = parseCampaignSave(saveCampaign(after, null, save.record));
  expect(complete.record).toBeDefined();
  const last = loadReplay(complete.record).frames.at(-1)!;
  expect(last.moment).toBeNull();
  expect(last.world.campaign.results).toEqual(after.campaign.results);
});

test("a recording started during upgrades keeps the completed mission's result when the next attempt opens", () => {
  const engine = createMilestoneScenario("january-upkeep", { playerCount: 2, seed: 42 });
  const initial = engine.state.world;
  const recording = createRecording(toSave(initial));
  for (const { player } of initial.table.seats) {
    const before = engine.state.world;
    const command = { type: "FINISH_UPKEEP", player } as const;
    engine.dispatch(command);
    recordGameStep(recording, before, engine.state.world, command);
  }
  const result = initial.campaign.results.at(-1)!;
  const archive = describeReplay(recording, engine.state.world);
  expect(archive.evaluation).toBe(result.evaluation);
  expect(archive.attempt).toBe(result.attempt);
  expect(archive.turns).toBe(result.turns);
});

test("January waits for the group to sign the first passports before disclosing their objectives", () => {
  const game = createMilestoneScenario("january-forge", { playerCount: 2 });
  const world = game.state.world;
  expect(world.campaign.readings.at(-1)?.ref).toBe("legacy/01-01");
  expect(world.game?.objectives).toEqual([]);
});

test("a mitigated loss leaves both the next scratch and its cue attributed to the actual loss", () => {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 2 })).world;
  const seat = world.game!.active;
  const player = world.table.seats.find(s => s.seat === seat)!.player;
  activeAliasOf(world, seat)!.assets.push({ id: "suitcase-full-of-money", city: null, dead: false, boxesChecked: 2 });
  const actualLoss = "Surveillance in Havana";
  queueCoverLoss(world, seat, 1, actualLoss);
  resolveOneCoverScratch(world, seat, "Recognized in Madrid", 0);
  const session = createGameSession({ world });
  const before = session.state.world;
  session.dispatch({ type: "DECIDE", player, answer: { t: "cover-mitigation", choice: "suitcase" } });
  const after = session.state.world;
  const transition = presentTransition(before, after)!;
  expect(transition.moments.flatMap(m => m.kind === "scratch" ? [m.cause] : [])).toEqual([actualLoss]);
  expect(buildAnimationCues(before, after).flatMap(c => c.cue === "cover-scratch" ? [c.source] : [])).toEqual([actualLoss]);
});

test("a restored Monitored scratch shows both City cards in hand without revealing the mark", () => {
  const { world } = toSave(createMilestoneScenario("january-play", { playerCount: 2 }));
  world.stack = stackForPhase("playing.draw");
  const { active, playerDeck } = world.game!;
  const player = world.table.seats.find(s => s.seat === active)!.player;
  const alias = activeAliasOf(world, active)!;
  alias.liabilities.push({ id: "monitored-neutral", region: null });
  const neutral = new Set(["city:khartoum", "city:leopoldville"]);
  playerDeck.sort((a, b) => Number(neutral.has(b)) - Number(neutral.has(a)));
  const session = createGameSession({ world });
  session.dispatch({ type: "DRAW_PLAYER_CARDS", player, reveal: 1 });
  const before = session.state.world;
  session.dispatch({ type: "DRAW_PLAYER_CARDS", player });
  const after = session.state.world;
  const transition = presentTransition(before, after)!;
  const saved = parseCampaignSave(saveCampaign(after, transition));
  const visible = disclosedWorld(resumePresentation(saved)!);
  expect(visible.game!.players[active].hand).toEqual(after.game!.players[active].hand);
  expect(activeAliasOf(visible, active)!.coverScratched).toBe(alias.coverScratched);
});

test("the next scratch shows completed cover choices and keeps its own mark secret", () => {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 2 })).world;
  const seat = world.game!.active;
  const player = world.table.seats.find(s => s.seat === seat)!.player;
  const card = world.game!.players[seat].hand[0]!;
  const alias = activeAliasOf(world, seat)!;
  const previous = alias.coverScratched;
  const other = world.game!.seats.find(other => other !== seat)!;
  queueCoverLoss(world, other, 1, "Debrief 192");
  pushDecision(world, { t: "choose-liability", seat, region: "asia" });
  queueCoverLoss(world, seat, 1, "Debrief 192");
  alias.coverScratched = alias.coverTrack.indexOf("empty", previous);
  pushDecision(world, { t: "discard-card", seat, remaining: 1, source: "cover-pip:Debrief 192" });
  const session = createGameSession({ world });
  session.dispatch({ type: "DECIDE", player, answer: { t: "discard-card", card } });
  const discarded = session.state.world;
  const first = disclosedWorld(presentTransition(world, discarded)!);
  expect(first.game!.players[seat].hand).not.toContain(card);
  expect(first.game!.playerDiscard).toContain(card);
  expect(topDecision(first)).toBeNull();
  expect(activeAliasOf(first, seat)!.coverScratched).toBe(alias.coverScratched);
  session.dispatch({ type: "DECIDE", player, answer: { t: "choose-liability", liability: "tracked" } });
  const next = disclosedWorld(presentTransition(discarded, session.state.world)!);
  expect(activeAliasOf(next, seat)!.liabilities).toContainEqual({ id: "tracked", region: "asia" });
  expect(topDecision(next)).toBeNull();
  expect(activeAliasOf(next, other)!.coverScratched).toBe(activeAliasOf(world, other)!.coverScratched);
});

test("a forced discard leaves the hand before the next passport page is scratched", () => {
  const world = toSave(createMilestoneScenario("june-infiltration", { playerCount: 2, seed: 42 })).world;
  world.campaign.attempt = 2;
  const { allied, neutral } = world.campaign.passports.black.aliases;
  allied.coverScratched = allied.coverTrack.indexOf("discard");
  neutral.coverScratched = neutral.coverTrack.indexOf("empty");
  const game = world.game!;
  const hand = game.players["seat-1"].hand;
  while (hand.length > 1) discardFromHand(game, "seat-1", hand[1]!);
  const card = hand[0]!;
  endGameNow(world, "Out of cards");
  world.stack = stackForPhase("over");

  const session = createGameSession({ world });
  session.dispatch({ type: "CONTINUE", player: "p1" });
  const pending = presentTransition(world, session.state.world)!;
  const next = pending.moments.findIndex(m => m.kind === "scratch" && m.color === "black" && m.affiliation === "neutral");
  const visible = disclosedWorld(pending, next);
  expect(visible.game!.players["seat-1"].hand).not.toContain(card);
  expect(visible.game!.playerDiscard).toContain(card);
});

test("after a mitigation choice a burned passport returns once before the next holder scratches", () => {
  const world = toSave(createMilestoneScenario("june-infiltration", { playerCount: 2, seed: 42 })).world;
  world.campaign.attempt = 2;
  world.game!.players["seat-1"].location = "bangkok";
  world.game!.players["seat-1"].activeAlias = "neutral";
  const { allied, neutral } = world.campaign.passports.black.aliases;
  neutral.assets.push({ id: "suitcase-full-of-money", city: null, dead: false, boxesChecked: 0 });
  allied.coverScratched = allied.coverTrack.indexOf("burned");
  neutral.coverScratched = neutral.coverTrack.indexOf("burned");
  endGameNow(world, "Out of cards");
  world.stack = stackForPhase("over");
  const session = createGameSession({ world });
  session.dispatch({ type: "CONTINUE", player: "p1" });
  const decision = session.state.world;
  session.dispatch({ type: "DECIDE", player: "p1", answer: { t: "cover-mitigation", choice: "scratch" } });
  const pending = presentTransition(decision, session.state.world)!;
  const second = pending.moments.findIndex(m => m.kind === "scratch" && m.color === "black" && m.affiliation === "neutral");
  expect(disclosedWorld(pending, second).game!.players["seat-1"].location).toBe("bangkok");
  const next = pending.moments.findIndex(m => m.kind === "scratch" && m.color === "green");
  const resumed = parseCampaignSave(toSave(disclosedWorld(pending, next)));
  expect(resumed.world.game!.players["seat-1"]).toMatchObject({ passport: null, location: "washington", hand: [] });
});

test("the internal inquiry is disclosed before any affected passport and each scratch exposes only one mark", () => {
  const before = structuredClone(createMilestoneScenario("november-offer", { playerCount: 2, seed: 42 }).state.world);
  before.campaign.helpFromSabikBoxesLeft = 2;
  const session = createGameSession(toSave(before));
  session.dispatch({ type: "DECIDE", player: "p1", answer: { t: "sabik-offer", choice: "decline" } });
  const after = session.state.world;
  const pending = presentTransition(before, after)!;
  const firstScratch = pending.moments.findIndex(m => m.kind === "scratch");
  const disclosed = disclosedWorld(pending, firstScratch);
  expect(disclosed.campaign.readings.at(-1)?.ref).toBe("debrief/231");
  const mark = pending.moments[firstScratch]!;
  if (mark.kind !== "scratch") throw new Error("No cover losses for the inquiry");
  const cover = (world: typeof before) => viewFor(world, "p1").campaign.passports[mark.color].aliases[mark.affiliation].revealedCoverTrack;
  expect(cover(disclosed)).toEqual(cover(before));
  expect(cover(disclosedWorld(pending, firstScratch + 1))).toHaveLength(cover(before).length + 1);
});

test("opening box 0005 reveals its instructions before a player destroys the remaining deck", () => {
  const before = createGameSession().state.world;
  const after = structuredClone(before);
  openBox(after, "0005");
  const pending = presentTransition(before, after)!;
  const tear = pending.moments.findIndex(m => m.kind === "handling" && m.task.kind === "destroy");
  expect(disclosedWorld(pending, tear).campaign.readings.at(-1)?.ref).toBe("box/0005");
});

test("the annual score and its Personnel copy become available together after the review", () => {
  const before = toSave(createMilestoneScenario("december-cia", { seed: 42, playerCount: 3 })).world;
  endGameNow(before, "Player deck exhausted");
  before.stack = stackForPhase("over");
  const session = createGameSession({ world: before });
  session.dispatch({ type: "CONTINUE", player: "p1" });
  const after = session.state.world;
  const sequence = presentTransition(before, after)!;
  const review = sequence.moments.findIndex(m => m.kind === "annual");
  const during = viewFor(disclosedWorld(sequence, review), "p1");
  expect(during.campaignStats.projectedScore).toBeNull();
  expect(during.campaign.personnelFile).toEqual(before.campaign.personnelFile);
  const shown = viewFor(disclosedWorld(sequence, review + 1), "p1");
  expect(shown.campaign.personnelFile).toEqual(after.campaign.personnelFile);
  expect(shown.campaignStats.projectedScore!.total).toBe(after.campaign.finalScore!);
});

test("a save paused on a card the table no longer reads restores as finished with its whole recording", () => {
  const before = toSave(createMilestoneScenario("december-cia", { seed: 42, playerCount: 3 })).world;
  endGameNow(before, "Player deck exhausted");
  before.stack = stackForPhase("over");
  const session = createGameSession({ world: before });
  const command = { type: "CONTINUE", player: "p1" } as const;
  session.dispatch(command);
  const after = session.state.world;
  const record = createRecording(toSave(before));
  recordGameStep(record, before, after, command);
  const pending = presentTransition(before, after)!;
  const raw = JSON.parse(JSON.stringify(saveCampaign(after, { ...pending, index: pending.moments.length - 1 }, record)));
  // Older builds paused on the closing Legacy card, two steps after the last debrief.
  raw.presentation.index += 2;
  raw.record.meta.reading.index += 2;
  const save = parseCampaignSave(raw);
  expect(resumePresentation(save)).toBeNull();
  const last = loadReplay(save.record).frames.at(-1)!;
  expect(last.moment).toBeNull();
  expect(last.world.campaign.readings).toEqual(after.campaign.readings);
  expect(last.world.campaign.finalScore).toBe(after.campaign.finalScore);
});

function disruptFirstSite(month: "february-play" | "april-play" | "june-infiltration") {
  const save = toSave(createMilestoneScenario(month, { seed: 42, playerCount: 3 }));
  const { world } = save;
  const game = world.game!;
  const trial = game.objectives.find(o => o.kind === "disrupt-trial")!;
  const [first, ...left] = objectiveCities(world, trial);
  const affiliation = pack.cityById[first!].affiliation;
  Object.values(game.teams).find(t => t.affiliation === affiliation)!.city = first!;
  if (month === "june-infiltration") giveSymptomCard(world, game.active);
  const player = world.table.seats.find(s => s.seat === game.active)!.player;
  const engine = createGameSession({ save });
  const before = engine.state.world;
  engine.dispatch({ type: "ACTION", player, action: { a: "disrupt-trial", objective: trial.id } });
  return { before, engine, left, player };
}

test("each trial site and its Infection card become public together on pressing its sticker, even after a reload", () => {
  const { before, engine, left } = disruptFirstSite("february-play");
  const after = engine.state.world;
  const sequence = presentTransition(before, after)!;
  const filed = sequence.moments.findIndex(m => m.kind === "handling" && m.task.kind === "expose" && m.step === "filed");
  expect(filed).toBeGreaterThan(0);
  const save = saveCampaign(after, { ...sequence, index: filed });
  const restored = resumePresentation(parseCampaignSave(save))!;
  const prior = viewFor(disclosedWorld(restored, filed - 1), "p2");
  expect(prior.campaign.readings.at(-1)?.ref).toBe("legacy/02-06");
  expect(prior.game!.cities[left[0]!].exposedIntensity).toBeNull();
  const visible = viewFor(disclosedWorld(restored), "p2").game!;
  expect(visible.cities[left[0]!].exposedIntensity).toBe(0);
  expect(visible.cities[left[1]!].exposedIntensity).toBeNull();
  expect(visible.gameEndArea.filter(c => c.kind === "infection").map(c => c.city)).toEqual(left.slice(0, 1));
  const tear = restored.moments.findIndex(m => m.kind === "handling" && m.step === "destroy" &&
    m.task.kind === "destroy" && m.task.item === "blanks" && m.task.count === 1);
  expect(tear).toBeGreaterThan(filed);
  expect(disclosedWorld(restored, tear).campaign.infectionCards).toEqual(after.campaign.infectionCards);
});

test("a new rule can be consulted as soon as the group has filed its sticker and stays sealed until then", () => {
  const { before, engine } = disruptFirstSite("february-play");
  const sequence = presentTransition(before, engine.state.world)!;
  const issued = sequence.moments.findIndex(m => m.kind === "handling" && m.task.kind === "door" && m.task.id === "F" && m.step === "filed");
  const at = (i: number) => viewFor(disclosedWorld(sequence, i), "p2").campaign;
  expect(at(issued - 1).rules).not.toContain("F");
  expect(at(issued).rules).toContain("F");
  expect(at(issued).openedDoors).toContain("F");
});

test("April intelligence stays sealed through the debrief and is filed when trial cleanup begins", () => {
  const { before, engine } = disruptFirstSite("april-play");
  const sequence = presentTransition(before, engine.state.world)!;
  const reading = sequence.moments.findIndex(m => m.kind === "reading" && m.reading.ref === "debrief/224");
  const cleanup = sequence.moments.findIndex(m => m.kind === "handling" && m.task.kind === "expose");
  const hasCard = (i: number) => viewFor(disclosedWorld(sequence, i), "p2").campaign.intelFile.some(c => c.id === "operations/78");
  expect(hasCard(reading)).toBe(false);
  expect(hasCard(cleanup)).toBe(true);
});

test("June waits for the optional Symptom return before issuing the new cards and exposing the remaining sites", () => {
  const { engine, left, player } = disruptFirstSite("june-infiltration");
  const saved = toSave(engine);
  const pending = viewFor(saved.world, "p2");
  expect(pending.game!.pendingTop?.t).toBe("choose-return-symptom");
  expect(left.map(id => pending.game!.cities[id].exposedIntensity)).toEqual([null, null, null]);
  const resumed = createGameSession({ save: saved });
  resumed.dispatch({ type: "DECIDE", player, answer: { t: "choose-return-symptom", skip: true } });
  const after = resumed.state.world;
  expect(left.map(id => after.campaign.cities[id].exposedIntensity)).toEqual([1, 1, 1]);
  const sequence = presentTransition(saved.world, after)!;
  const press = sequence.moments.findIndex(m => m.kind === "handling" && m.task.kind === "expose");
  expect(topDecision(disclosedWorld(sequence))).toBeNull();
  expect(disclosedWorld(sequence, press).campaign.readings.at(-1)?.ref).toBe("legacy/06-09");
});

test("Returning a Symptom in June removes it from the chosen hand before opening the next door", () => {
  const { engine, player } = disruptFirstSite("june-infiltration");
  const before = engine.state.world;
  const seat = before.game!.active;
  const card = before.game!.players[seat].hand.find(id => before.game!.playerCards[id]?.kind === "symptom")!;
  engine.dispatch({ type: "DECIDE", player, answer: { t: "choose-return-symptom", seat, card } });
  const sequence = presentTransition(before, engine.state.world)!;
  const opening = sequence.moments.findIndex(m => m.kind === "handling" && m.task.kind === "door" && m.task.id === "38");
  const visible = disclosedWorld(sequence, opening).game!;
  expect(visible.players[seat].hand).not.toContain(card);
  expect(visible.supplies.symptoms).toHaveLength(before.game!.supplies.symptoms.length + 1);
  expect(visible.playerDiscard).not.toContain(card);
});

function failedTrials(month: "february-play" | "june-infiltration" | "september-pearl" = "february-play", chronic = false) {
  const before = toSave(createMilestoneScenario(month, { seed: 42, playerCount: 3 })).world;
  if (chronic) {
    before.campaign.passports.black.chronicInfections++;
    before.campaign.availableChronicInfections--;
  }
  endGameNow(before, "Player deck empty");
  before.stack = stackForPhase("over");
  const engine = createGameSession({ world: before });
  const command = { type: "CONTINUE", player: "p1" } as const;
  engine.dispatch(command);
  return { before, after: engine.state.world, command };
}

test("the discretionary budget belongs to the reserve from the end of its reading until its card is torn", () => {
  const before = toSave(createMilestoneScenario("march-medusa", { seed: 42, playerCount: 2 })).world;
  const issued = structuredClone(before);
  readLegacyPause(issued, "legacy/03-07");
  readLegacyPause(issued);
  const arrival = presentTransition(before, issued)!;
  const lastLine = arrival.moments.findLastIndex(m => m.kind === "reading" && m.reading.ref === "legacy/03-07");
  expect(disclosedWorld(arrival, lastLine).campaign.discretionaryBudgetBoxesLeft).toBeNull();
  expect(disclosedWorld(arrival, lastLine + 1).campaign.discretionaryBudgetBoxesLeft).toBe(3);

  const spent = structuredClone(issued);
  spent.campaign.discretionaryBudgetBoxesLeft = null;
  const removal = presentTransition(issued, spent)!;
  const tear = removal.moments.findIndex(m => m.kind === "handling" && m.step === "destroy");
  expect(disclosedWorld(removal, tear).campaign.discretionaryBudgetBoxesLeft).toBe(3);
  expect(disclosedWorld(removal, tear + 1).campaign.discretionaryBudgetBoxesLeft).toBeNull();
});

test("the last Loading Dock card stays in the choosing player's hand throughout both debriefs and their saved continuation", () => {
  const before = toSave(createMilestoneScenario("september-pearl", { playerCount: 3, seed: 42 })).world;
  const game = before.game!;
  const trial = game.objectives.find(o => o.kind === "disrupt-trial")!;
  game.playerDiscard.push(...trial.trialCardIds.splice(1));
  const card = trial.trialCardIds[0]!;
  const city = objectiveCities(before, trial)[0]!;
  pushDecision(before, { t: "room-choice", seat: game.active, room: "pearl-loading-dock" });
  const session = createGameSession({ world: before });
  session.dispatch({ type: "DECIDE", player: "p1", answer: {
    t: "room-choice", choice: { room: "pearl-loading-dock", skip: false, trialCity: city },
  } });
  const pending = presentTransition(before, session.state.world)!;
  expect(session.state.world.game!.players[game.active].hand).toContain(card);
  for (const index of [0, pending.moments.length - 1]) {
    const saved = parseCampaignSave(saveCampaign(session.state.world, { ...pending, index }));
    const viewed = disclosedWorld(resumePresentation(saved)!);
    expect(topDecision(viewed)).toBeNull();
    expect(viewed.game!.players[game.active].hand).toContain(card);
    expect(viewed.game!.objectives.find(o => o.id === trial.id)!.trialCardIds).toEqual([]);
    expect(viewed.game!.playerDiscard).not.toContain(card);
  }
});

test("a successful acquisition gives the agent the target after its debrief and before the next instruction", () => {
  for (const id of ["january-play", "april-play"] as const) {
    const before = toSave(createMilestoneScenario(id, { seed: 42, playerCount: 3 })).world;
    const game = before.game!;
    const goal = game.objectives.find(o => o.kind === "unknown-city")!;
    const card = goal.hiddenCardId!;
    const city = cityOfCard(game, card)!;
    game.teams[`${pack.cityById[city].affiliation}-1`]!.city = city;
    const player = before.table.seats.find(s => s.seat === game.active)!.player;
    const session = createGameSession({ world: before });
    session.dispatch({ type: "ACTION", player, action: { a: "acquire-targets", objective: goal.id } });
    const pending = presentTransition(before, session.state.world)!;
    const last = pending.moments.findLastIndex(m => m.kind === "reading" && m.reading.ref === `debrief/${goal.debriefComplete}`);
    expect(last).toBeGreaterThanOrEqual(0);
    for (const index of [last, last + 1]) {
      const save = parseCampaignSave(saveCampaign(session.state.world, { ...pending, index }));
      const visible = disclosedWorld(resumePresentation(save)!).game!;
      const objective = visible.objectives.find(o => o.id === goal.id)!;
      expect(visible.players[game.active].hand.includes(card)).toBe(index > last);
      expect(objective.targetRevealed).toBe(index > last);
      expect(objective.hiddenCardId).toBe(index > last ? null : card);
    }
  }
});

test("restoring a timed-out mission discards the target only after a debrief that orders it", () => {
  for (const [id, explicit] of [["january-play", true], ["february-play", false]] as const) {
    const before = toSave(createMilestoneScenario(id, { seed: 42, playerCount: 3 })).world;
    const goal = before.game!.objectives.find(o => o.kind === "unknown-city")!;
    endGameNow(before, "Player deck empty");
    before.stack = stackForPhase("over");
    const engine = createGameSession({ world: before });
    engine.dispatch({ type: "CONTINUE", player: "p1" });
    const pending = presentTransition(before, engine.state.world)!;
    const last = pending.moments.findLastIndex(m => m.kind === "reading" && m.reading.ref === `debrief/${goal.debriefFail}`);
    expect(last).toBeGreaterThanOrEqual(0);
    for (const index of [last, last + 1]) {
      const save = parseCampaignSave(saveCampaign(engine.state.world, { ...pending, index }));
      const game = disclosedWorld(resumePresentation(save)!).game!;
      const target = game.objectives.find(o => o.id === goal.id)!;
      const discarded = explicit && index > last;
      expect(game.playerDiscard.includes(goal.hiddenCardId!)).toBe(discarded);
      expect(target.targetRevealed).toBe(discarded);
      expect(target.hiddenCardId).toBe(discarded ? null : goal.hiddenCardId);
    }
  }
});

test("the report publishes the grade with Game End cards still out, and they return before the budget vote", () => {
  const before = toSave(createMilestoneScenario("january-play", { seed: 42, playerCount: 3 })).world;
  const card = before.game!.threatDiscard.pop()!;
  before.game!.gameEndArea.push(card);
  endGameNow(before, "Player deck empty");
  before.stack = stackForPhase("over");
  const engine = createGameSession({ world: before });
  engine.dispatch({ type: "CONTINUE", player: "p1" });
  const pending = presentTransition(before, engine.state.world)!;
  const report = pending.moments.findIndex(m => m.kind === "tally");
  expect(disclosedWorld(pending, report - 1).game!.outcome!.evaluation).toBeNull();
  const during = disclosedWorld(pending, report);
  expect(during.game!.outcome!.evaluation).toBe("FAILING");
  expect(during.game!.gameEndArea).toEqual([card]);
  const ready = disclosedWorld(pending, pending.moments.findIndex(m => m.kind === "ready"));
  expect(ready.game!.gameEndArea).toEqual([]);
  expect(ready.game!.threatDiscard.at(-1)).toEqual(card);
  expect(ready.campaign.results).toEqual(engine.state.world.campaign.results);
});

test("a failed June retires only the missed objectives being replaced, in the order prescribed by the debrief", () => {
  const { before, after } = failedTrials("june-infiltration");
  const sequence = presentTransition(before, after)!;
  const replaced = sequence.moments.flatMap(m => {
    if (m.kind === "handling" && m.step === "destroyed" && m.task.kind === "destroy" && m.task.item === "objectives") {
      return m.task.cards;
    }
    return m.kind === "reading" && m.reading.kind === "operations" ? [m.reading.ref] : [];
  });
  expect(replaced).toEqual(["06-05", "operations/66", "06-03", "operations/89"]);
  expect(after.campaign.replayObjectives?.map(o => o.cardCode)).toEqual(["ops-89", "06-04", "ops-66"]);
});

test("the group receives the evaluation cue on its mission report, after outstanding objectives and before the next packet", () => {
  const { before, after } = failedTrials();
  const pending = presentTransition(before, after)!;
  const tally = pending.moments.findIndex(m => m.kind === "tally");
  const announcements = pending.cues.flatMap((batch, index) =>
    batch.filter(cue => cue.cue === "game-ended").map(() => index),
  );
  expect(announcements).toEqual([tally]);
});

test("the trial City cards stay with the objective through handling and reach Player discard before the next debrief", () => {
  const { before, after } = failedTrials("june-infiltration");
  const trial = before.game!.objectives.find(o => o.kind === "disrupt-trial")!;
  const pending = presentTransition(before, after)!;
  const last = pending.moments.findLastIndex(m => m.kind === "handling" && m.task.kind === "expose");
  const next = pending.moments.findIndex((m, i) => i > last && m.kind === "reading");
  const restored = resumePresentation(parseCampaignSave(saveCampaign(after, { ...pending, index: next })))!;
  const during = disclosedWorld(restored, last).game!;
  const settled = disclosedWorld(restored).game!;
  expect(during.objectives.find(o => o.id === trial.id)!.trialCardIds).toEqual(trial.trialCardIds);
  expect(settled.objectives.find(o => o.id === trial.id)!.trialCardIds).toEqual([]);
  expect(settled.playerDiscard).toEqual([...during.playerDiscard, ...trial.trialCardIds]);
});

test("a failed February trial is settled before evaluation and all three new cards count in the mission report", () => {
  const { before, after } = failedTrials();
  const pending = presentTransition(before, after)!;
  const tally = pending.moments.findIndex(m => m.kind === "tally");
  expect(disclosedWorld(pending, tally).campaign.infectionCards).toHaveLength(3);
  const evaluation = pending.moments[tally]!;
  if (evaluation.kind !== "tally") throw new Error("Missing evaluation");
  expect(evaluation.report.retained).toBe(3);
});

test("saves and recordings interrupted at February’s second debrief before sticker handling still end on that reading", () => {
  const { before, after, command } = failedTrials();
  const record = createRecording(toSave(before));
  recordGameStep(record, before, after, command);
  // An unversioned save at Debrief 149 from f29966e, including the early tally.
  const index = 14;
  record.meta.reading = { step: 1, index };
  const save = parseCampaignSave({ ...toSave(after), presentation: { before: toSave(before), index }, record });
  const pending = resumePresentation(save)!;
  const moment = pending.moments[pending.index]!;
  expect(moment.kind === "reading" && moment.reading.ref).toBe("debrief/149");
  expect(loadReplay(save.record).frames.at(-1)!.moment).toEqual(moment);
});

test("Relapse joins future decks and Player discard only after its own reading, including on resume", () => {
  const { before, after } = failedTrials("september-pearl", true);
  const pending = presentTransition(before, after)!;
  const last = pending.moments.findLastIndex(m => m.kind === "reading" && m.reading.ref === "legacy/09-11");
  const reading = disclosedWorld(pending, last);
  expect(reading.campaign.relapseInDeck).toBe(false);
  expect(reading.game!.playerCards["relapse-09-11"]).toBeUndefined();
  const saved = parseCampaignSave(saveCampaign(after, { ...pending, index: last + 1 }));
  const filed = disclosedWorld(resumePresentation(saved)!);
  expect(filed.campaign.relapseInDeck).toBe(true);
  expect(filed.game!.playerDiscard).toEqual([...reading.game!.playerDiscard, "relapse-09-11"]);
});

test("September saves and recordings from before the Relapse tear resume at the next debrief without repeating the decision", () => {
  const { before, after, command } = failedTrials("september-pearl");
  const record = createRecording(toSave(before));
  recordGameStep(record, before, after, command);
  const cursor = { version: 2, index: 9 };
  record.meta.reading = { step: 1, ...cursor };
  const save = parseCampaignSave({ ...toSave(after), presentation: { before: toSave(before), ...cursor }, record });
  const sequence = resumePresentation(save)!;
  const moment = sequence.moments[sequence.index]!;
  expect(moment.kind === "reading" && moment.reading.ref).toBe("debrief/145");
  expect(loadReplay(save.record).frames.at(-1)?.moment).toEqual(moment);
});

test("the briefcase award is destroyed only when all players finish spending its budget", () => {
  const start = structuredClone(createMilestoneScenario("january-postgame", { playerCount: 2, seed: 42 }).state.world);
  start.campaign.funding = 9;
  const session = createGameSession({ world: start });
  const [a, b] = start.table.seats.map(s => s.player);
  session.dispatch({ type: "CONTINUE", player: a! });
  session.dispatch({ type: "DECIDE", player: a!, answer: { t: "door14-briefcase", choice: "open" } });
  const budget = session.state.world;
  const loss = { cue: "card-destroyed", ref: "door/19" };
  session.dispatch({ type: "FINISH_UPKEEP", player: a! });
  const waiting = session.state.world;
  expect(buildAnimationCues(budget, waiting)).not.toContainEqual(expect.objectContaining(loss));
  session.dispatch({ type: "FINISH_UPKEEP", player: b! });
  const done = session.state.world;
  expect(buildAnimationCues(waiting, done)).toContainEqual(expect.objectContaining(loss));
  const pending = presentTransition(waiting, done);
  const restored = resumePresentation(parseCampaignSave(saveCampaign(done, pending)));
  expect(restored?.moments[0]).toMatchObject({ kind: "handling", step: "destroy", task: { ref: "door/19" } });
});

test("a placed counter-surveillance sticker stays on the map during the following Legacy reading", () => {
  const start = structuredClone(createMilestoneScenario("january-postgame", { playerCount: 2, seed: 42 }).state.world);
  start.campaign.funding = 9;
  const session = createGameSession({ world: start });
  session.dispatch({ type: "CONTINUE", player: "p1" });
  const decision = structuredClone(session.state.world);
  for (const city of pack.cities) decision.campaign.cities[city.id].surveillance = city.id === "paris" ? 1 : 0;
  const table = createGameSession({ world: decision });
  table.dispatch({ type: "DECIDE", player: "p1", answer: { t: "door14-briefcase", choice: "blow-up" } });
  const before = table.state.world;
  table.dispatch({ type: "DECIDE", player: "p1", answer: { t: "place-counter-surveillance", city: "paris" } });
  const pending = presentTransition(before, table.state.world)!;
  const restored = resumePresentation(parseCampaignSave(saveCampaign(table.state.world, pending)))!;
  expect(disclosedWorld(restored).campaign.cities.paris.surveillance).toBe(0);
  expect(disclosedWorld(restored).campaign.readings).toEqual(before.campaign.readings);
});

test("funding changes when the table finishes the debrief that awards it", () => {
  const before = toSave(createMilestoneScenario("may-morris")).world;
  before.campaign.funding = 6;
  const after = structuredClone(before);
  readDebrief(after, 200);
  openBox(after, "0006");
  const sequence = presentTransition(before, after)!;
  const last = sequence.moments.findLastIndex(m => m.kind === "reading" && m.reading.ref === "debrief/200");
  expect(disclosedWorld(sequence, last).campaign.funding).toBe(6);
  expect(disclosedWorld(sequence, last + 1).campaign.funding).toBe(7);
  expect(sequence.cues[last + 1]).toContainEqual({ cue: "funding-changed", from: 6, to: 7 });
});

test("old November saves and recordings resume on the same card with the destroyed restrictions gone on either path", () => {
  for (const [choice, index, next] of [["decline", 4, "legacy/11-03"], ["accept", 11, "legacy/sealed-11-02"]] as const) {
    const session = createMilestoneScenario("november-offer", { playerCount: 2, seed: 42 });
    const before = session.state.world;
    const command = { type: "DECIDE", player: "p1", answer: { t: "sabik-offer", choice } } as const;
    session.dispatch(command);
    const after = session.state.world;
    const record = createRecording(toSave(before));
    recordGameStep(record, before, after, command);
    const cursor = { version: 3, index };
    record.meta.reading = { step: 1, ...cursor };
    const save = parseCampaignSave({ ...toSave(after), presentation: { before: toSave(before), ...cursor }, record });
    const sequence = resumePresentation(save)!;
    const moment = sequence.moments[sequence.index]!;
    expect(moment.kind === "reading" && moment.reading.ref).toBe(next);
    expect(loadReplay(save.record).frames.at(-1)?.moment).toEqual(moment);
    const world = disclosedWorld(sequence);
    expect(topDecision(world)).toBeNull();
    expect(world.campaign.branch).toBe(choice === "accept" ? "sabik" : "cia");
    expect(world.campaign.restrictions).toEqual([]);
    expect(world.game?.activeRestrictions).toEqual([]);
  }
});

test("a new shared booklet page resumes in place while a v4 cursor still opens the reading after the booklet", () => {
  const before = toSave(createMilestoneScenario("january-play")).world;
  const after = structuredClone(before);
  openBox(after, "0004");
  readDebrief(after, 149);
  const pending = presentTransition(before, after)!;
  const page = pending.moments.findIndex(m => m.kind === "reading" && m.reading.ref === "box/0004") + 1;
  pending.index = page;
  const save = saveCampaign(after, pending);
  const resumed = resumePresentation(parseCampaignSave(save))!;
  expect(resumed.moments[resumed.index]).toMatchObject({ kind: "reading", reading: { ref: "box/0004" }, sheet: 1 });
  expect(disclosedWorld(resumed).campaign.readings).toEqual(before.campaign.readings);
  save.presentation!.version = 4;
  const older = resumePresentation(parseCampaignSave(save))!;
  expect(older.moments[older.index]).toMatchObject({ kind: "reading", reading: { ref: "debrief/149" } });
});

test("a failed Pursuit spread stays on the board until its debrief orders a return", () => {
  for (const attempt of [1, 2] as const) {
    const before = toSave(createMilestoneScenario("october-play", { seed: 42, playerCount: 3 })).world;
    const game = before.game!;
    before.campaign.attempt = attempt;
    for (const location of Object.values(game.locations)) location.pursuit = false;
    game.locations.paris.pursuit = true;
    game.supplies.pursuitTokens = 11;
    pushDecision(before, { t: "escalation", step: "pursuit", escalationsLeft: 1 });
    const engine = createGameSession({ world: before });
    const player = before.table.seats.find(s => s.seat === game.active)!.player;
    engine.dispatch({ type: "DECIDE", player, answer: { t: "escalation" } });
    const after = engine.state.world;
    const sequence = presentTransition(before, after)!;
    const visible = disclosedWorld(sequence);
    expect(visible.game!.locations["east-berlin"].pursuit).toBe(true);
    expect(visible.game!.supplies.pursuitTokens).toBe(6);
    expect(topDecision(visible)).toBeNull();
    expect(after.game!.supplies.pursuitTokens).toBe(attempt === 1 ? 12 : 6);
    expect(after.game!.locations["east-berlin"].pursuit).toBe(attempt === 2);
  }
});

test("the next debrief shows only the Pursuit and Checkpoint returns already ordered, including after a save", () => {
  const before = toSave(createMilestoneScenario("may-morris", { playerCount: 3, seed: 42 })).world;
  before.game!.checkpoints.push(["washington", "atlanta"]);
  before.game!.supplies.checkpointTokens--;
  for (const number of [148, 146, 241]) {
    const after = structuredClone(before);
    readDebrief(after, number);
    readDebrief(after, 159);
    const pending = presentTransition(before, after)!;
    const index = pending.moments.findIndex(m => m.kind === "reading" && m.reading.ref === "debrief/159");
    const saved = parseCampaignSave(saveCampaign(after, { ...pending, index }));
    const resumed = resumePresentation(saved)!;
    const prior = disclosedWorld(resumed, index - 1).game!;
    expect(prior.checkpoints).toHaveLength(1);
    expect(prior.locations.johannesburg.pursuit).toBe(true);
    const game = disclosedWorld(resumed).game!;
    expect(game.checkpoints).toHaveLength(number === 241 ? 1 : 0);
    expect(game.supplies.checkpointTokens).toBe(number === 241 ? 11 : 12);
    expect(game.locations.johannesburg.pursuit).toBe(number !== 148);
    expect(game.supplies.pursuitTokens).toBe(number === 148 ? 12 : 11);
  }
});

test("putting a site in reserve sends its occupants back to the city before the next debrief", () => {
  const before = toSave(createMilestoneScenario("june-infiltration", { playerCount: 3, seed: 42 })).world;
  const seat = before.game!.active;
  const player = before.game!.players[seat];
  player.location = "mexico-city";
  player.infiltration = { site: "sabik-safehouse", room: pack.sites["sabik-safehouse"].entrance };
  const after = structuredClone(before);
  readDebrief(after, 183);
  readDebrief(after, 159);
  const pending = presentTransition(before, after)!;
  const index = pending.moments.findIndex(m => m.kind === "reading" && m.reading.ref === "debrief/159");
  expect(disclosedWorld(pending, index - 1).game!.players[seat].infiltration?.site).toBe("sabik-safehouse");
  const game = disclosedWorld(pending, index).game!;
  expect(game.infiltrationSites["sabik-safehouse"]).toBeUndefined();
  expect(game.players[seat].infiltration).toBeNull();
  expect(game.players[seat].location).toBe("mexico-city");
});

test("a Control Center and its Bug become public only after their respective presses, including after restore", () => {
  const before = toSave(createMilestoneScenario("april-play", { seed: 42 })).world;
  const after = structuredClone(before);
  readDebrief(after, 165, { targetCity: "warsaw" });
  const pending = presentTransition(before, after)!;
  const center = pending.moments.findIndex(m => m.kind === "handling" && m.step === "filed" && m.task.kind === "mark" && m.task.sticker === "control-center");
  const bug = pending.moments.findIndex(m => m.kind === "handling" && m.step === "filed" && m.task.kind === "mark" && m.task.sticker === "bug");
  expect(center).toBeGreaterThan(0);
  expect(bug).toBeGreaterThan(center);
  pending.index = center;
  const restored = resumePresentation(parseCampaignSave(saveCampaign(after, pending)))!;
  for (const index of [center - 1, restored.index, bug - 1, bug]) {
    const city = viewFor(disclosedWorld(restored, index), "p2").game!.cities.warsaw;
    expect(city.controlCenter).toBe(index >= center);
    expect(city.bugged).toBe(index >= bug);
  }
});

test("a backup keeps an earlier unarchived attempt separate from the current recording", () => {
  const earlier = createMilestoneScenario("january-upkeep", { playerCount: 2, seed: 42 });
  const initial = earlier.state.world;
  const first = createRecording(toSave(initial), { id: "first" });
  for (const { player } of initial.table.seats) {
    const before = earlier.state.world;
    const command = { type: "FINISH_UPKEEP", player } as const;
    earlier.dispatch(command);
    recordGameStep(first, before, earlier.state.world, command);
  }
  const current = createMilestoneScenario("march-medusa", { seed: 42, playerCount: 2 }).state.world;
  const next = createRecording(toSave(current), { id: "current" });
  const raw = { ...saveCampaign(current, null, next), pendingReplays: [first] };
  const saved = parseCampaignSave(JSON.parse(JSON.stringify(raw)));
  expect(saved.record?.id).toBe(next.id);
  expect(saved.pendingReplays?.[0]?.id).toBe(first.id);
  expect(loadReplay(saved.pendingReplays![0]).frames.at(-1)!.world.campaign.results).toEqual(initial.campaign.results);
  expect(() => parseCampaignSave({ ...raw, pendingReplays: [next] })).toThrow();
});

test("backups reject unplayable current and archived attempts before they can replace a campaign", () => {
  const initial = createMilestoneScenario("prologue-play", { seed: 42, playerCount: 2 }).state.world;
  const saved = saveCampaign(initial, null);
  const earlier = createRecording(toSave(initial), { id: "previous", startedAt: 1 });
  const game = initial.game!;
  const target = game.objectives.find(o => o.kind === "known-cities")!;
  for (const world of [
    { ...initial, game: null, stack: stackForPhase("upkeep") },
    { ...initial, stack: [...initial.stack, { t: "decide" }] },
    { ...initial, stack: [...initial.stack, { t: "discard-escalations" }] },
    { ...initial, game: { ...game, outcome: {} } },
    { ...initial, game: { ...game, playerDeckPiles: null } },
    { ...initial, game: { ...game, playerDeckPiles: [null] } },
    { ...initial, game: { ...game, playerDeckPiles: [{ size: game.playerDeck.length }] } },
    { ...initial, game: { ...game, playerDeckPiles: [{ size: 1, escalations: 1, satellites: 1 }] } },
    { ...initial, game: { ...game, playerDeckPiles: [{ size: 2, escalations: 0.5, satellites: 0 }] } },
    { ...initial, game: { ...game, threatStrataSizes: [1.5] } },
    { ...initial, game: { ...game, threatStrataSizes: [null] } },
    { ...initial, game: { ...game, removedSatellites: -1 } },
    { ...initial, game: { ...game, threatStrataSizes: [0], peekedThreatCards: game.threatDeck.slice(0, 1) } },
    { ...initial, game: { ...game, threatStrataSizes: null } },
    { ...initial, stack: [...initial.stack, { t: "decide", decision: { t: "forecast", seat: "seat-1", cards: [] } }] },
    { ...initial, stack: [...initial.stack, {
      t: "decide", decision: { t: "create-aliases", affiliation: "allied", signed: { black: null } },
    }] },
    { ...initial, game: { ...game, playerCards: {} } },
    { ...initial, game: { ...game, ignoredRestrictionsThisTurn: null } },
    { ...initial, game: { ...game, upkeep: {} } },
    { ...initial, game: { ...game, objectives: [{ ...target, kind: "missing" }] } },
    { ...initial, game: { ...game, objectives: [{ ...target, targetCities: ["missing"] }] } },
    { ...initial, game: { ...game, players: { ...game.players, "seat-1": { ...game.players["seat-1"], passport: "missing" } } } },
    { ...initial, campaign: { ...initial.campaign, cities: {} } },
    { ...initial, game: { ...initial.game, prologueRestore: {} } },
    { ...initial, game: { ...initial.game, active: "seat-99" } },
  ]) {
    const backup = { ...saved, world };
    const recording = { ...earlier, initial: backup };
    expect(() => parseCampaignSave(backup)).toThrow();
    expect(() => parseCampaignSave({ ...saved, record: recording })).toThrow();
    expect(() => parseCampaignSave({ ...saved, pendingReplays: [recording] })).toThrow();
  }
  const missingCampaign = { version: 2, world: { campaign: { wardrobe: { version: 2 } }, game: null } };
  const missingTable = { index: 0, at: 2, command: { type: "BEGIN_TURN" }, patch: [{ p: ["world", "table"], v: null }] };
  for (const broken of [
    { initial: null }, { id: " " }, { steps: [{}] }, { meta: { reading: { step: 5, index: 0 } } },
    { initial: missingCampaign },
    { steps: [{ ...missingTable, patch: [{ p: ["world", "campaign", "cities"], v: {} }] }] },
    { steps: [{ ...missingTable, patch: [{ p: ["world", "game", "teams"], v: null }] }] },
    { steps: [{ ...missingTable, patch: [{ p: ["world", "stack"], v: [{ t: "decide" }] }] }] },
    { steps: [missingTable] },
    { steps: [missingTable, { ...missingTable, index: 1, patch: [{ p: ["world", "table"], v: initial.table }] }] },
  ]) {
    const record = { ...earlier, ...broken };
    expect(() => parseCampaignSave({ ...saved, record })).toThrow();
    expect(() => parseCampaignSave({ ...saved, pendingReplays: [record] })).toThrow();
  }
});

test("Help from Sabik enters Operations after the shared reading and leaves as soon as it is torn", () => {
  const before = createMilestoneScenario("january-play", { playerCount: 2 }).state.world;
  const issued = structuredClone(before);
  readDebrief(issued, 189);
  const card = pack.legacyArchive["legacy/06-02"]!;
  pushReading(issued, "legacy", card.id, "", card.front);
  const arriving = presentTransition(before, issued)!;
  const read = arriving.moments.findLastIndex(m => m.kind === "reading" && m.reading.ref === "operations/81");
  expect(disclosedWorld(arriving, read).campaign.helpFromSabikBoxesLeft).toBeNull();
  expect(disclosedWorld(arriving, read + 1).campaign.helpFromSabikBoxesLeft).toBe(3);

  issued.campaign.helpFromSabikBoxesLeft = 1;
  const spent = structuredClone(issued);
  spent.campaign.helpFromSabikBoxesLeft = null;
  const leaving = presentTransition(issued, spent)!;
  expect(disclosedWorld(leaving).campaign.helpFromSabikBoxesLeft).toBe(0);
  const torn = leaving.moments.findIndex(m => m.kind === "handling" && m.step === "destroyed");
  expect(disclosedWorld(leaving, torn).campaign.helpFromSabikBoxesLeft).toBeNull();
});

test("an expiring site is torn down one card at a time before the new briefing, while an interrupted older briefing finishes in its original order", () => {
  const before = toSave(createGameSession({ seed: 42 })).world;
  before.campaign.month = 7;
  const after = structuredClone(before);
  after.campaign.destroyedOpsCards.push(70, 71);
  const card = pack.legacyArchive["legacy/07-01"]!;
  pushReading(after, "legacy", card.id, "", card.front);
  const pending = presentTransition(before, after)!;
  const briefing = pending.moments.findIndex(m => m.kind === "reading");
  const torn = pending.moments.flatMap((m, i) => m.kind === "handling" && m.step === "destroyed" ? [i] : []);
  expect(disclosedWorld(pending, torn[0]).campaign.destroyedOpsCards).toEqual([70]);
  expect(disclosedWorld(pending, torn[1]).campaign.destroyedOpsCards).toEqual([70, 71]);
  expect(torn[1]!).toBeLessThan(briefing);

  const old = { ...toSave(after), presentation: { before: toSave(before), index: 1, version: 5 } };
  const restored = resumePresentation(parseCampaignSave(old))!;
  const again = resumePresentation(parseCampaignSave(saveCampaign(after, restored)))!;
  expect(again.moments[again.index]).toMatchObject({ kind: "reading", reading: { ref: card.id } });
  expect(disclosedWorld(again).campaign.destroyedOpsCards).toEqual([]);
  expect(again.moments.slice(again.index).some(m => m.kind === "handling" && m.step === "destroy")).toBe(true);
});

test("each Incident token is public at its scratch while the next bottom card stays hidden across a save", () => {
  const before = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
  before.stack = stackForPhase("playing.threat");
  const game = before.game!;
  const seat = game.active;
  const player = before.table.seats.find(s => s.seat === seat)!.player;
  game.threatsLeft = 2;
  game.players[seat].location = "lagos";
  game.supplies.agents -= 3 - game.locations.lagos.agents;
  game.locations.lagos.agents = 3;
  const take = (city: string) => game.threatDeck.splice(game.threatDeck.findIndex(c => c.city === city), 1)[0]!;
  game.threatDeck.unshift(take("lagos"));
  game.threatDeck.push(take("santiago"), take("rome"));
  const alias = activeAliasOf(before, seat)!;
  alias.coverTrack[0] = "empty";
  alias.coverTrack[1] = "liability";
  const session = createGameSession({ world: before });
  const result = session.dispatch({ type: "DRAW_THREAT", player });
  if (!result.ok) throw new Error(result.error);
  const after = session.state.world;
  const pending = presentTransition(before, after)!;
  for (const number of [1, 2]) {
    const index = pending.moments.findIndex(m => m.kind === "scratch" && m.index === number - 1);
    const save = parseCampaignSave(saveCampaign(after, { ...pending, index }));
    const shown = disclosedWorld(resumePresentation(save)!);
    expect(shown.game!.locations.lagos.incidents).toBe(number);
    expect(shown.game!.threatDiscard.at(-1)?.city).toBe("lagos");
    expect(shown.game!.gameEndArea.map(c => c.city)).toEqual(number === 1 ? [] : ["rome"]);
    expect(activeAliasOf(shown, seat)!.coverScratched).toBe(number - 1);
  }
});

test("a restored Recognized scratch shows the triggering Incident and the earlier temporary alias payment", () => {
  const before = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
  before.stack = stackForPhase("playing.threat");
  const game = before.game!;
  game.threatsLeft = 2;
  const origin = game.threatDeck[0]!.city;
  game.supplies.agents -= 3 - game.locations[origin].agents;
  game.locations[origin].agents = 3;
  const temporary = game.players["seat-1"];
  temporary.location = origin;
  activeAliasOf(before, temporary.seat)!.burned = true;
  temporary.passport = null;
  temporary.activeAlias = null;
  temporary.tempAlias = "research-assistant";
  game.playerDiscard.push(...temporary.hand.splice(1));
  const second = game.players["seat-2"];
  second.location = "tokyo";
  activeAliasOf(before, second.seat)!.coverTrack[0] = "empty";
  game.threatDeck.push(...game.threatDeck.splice(game.threatDeck.findIndex(c => c.city === "saigon"), 1));
  const session = createGameSession({ world: before });
  const result = session.dispatch({ type: "DRAW_THREAT", player: "p2" });
  if (!result.ok) throw new Error(result.error);
  const after = session.state.world;
  const saved = parseCampaignSave(saveCampaign(after, presentTransition(before, after)!));
  const visible = disclosedWorld(resumePresentation(saved)!);
  expect(visible.game!.gameEndArea.at(-1)?.city).toBe("saigon");
  expect(visible.game!.players[temporary.seat].hand).toEqual([]);
  expect(visible.game!.playerDiscard.at(-1)).toBe(temporary.hand[0]);
  expect(activeAliasOf(visible, second.seat)!.coverScratched).toBe(0);
});

test("a legacy Incident chain that empties the deck still shows the last bottom card before the cover loss", () => {
  const before = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
  before.stack = stackForPhase("playing.threat");
  const game = before.game!;
  game.threatsLeft = 2;
  const top = game.threatDeck[0]!;
  const bottom = game.threatDeck.find(c => c.city === "cairo")!;
  game.threatDiscard.push(...game.threatDeck.filter(c => c !== top && c !== bottom));
  game.threatDeck = [top, bottom];
  game.threatStrataSizes = [2];
  game.locations.london.incidents++;
  game.supplies.incidentOutbreakTokens--;
  for (const id of [top.city, "london"] as const) {
    game.supplies.agents -= 3 - game.locations[id].agents;
    game.locations[id].agents = 3;
  }
  const player = game.players["seat-2"];
  player.location = "london";
  activeAliasOf(before, player.seat)!.coverTrack[0] = "empty";
  const cmd = { type: "DRAW_THREAT", player: "p2" } as const;
  const session = createSeasonEngine(new Map([[cmd, { lateIncidentCover: true }]])).createSession(createEngineState({ world: before }));
  const result = session.dispatch(cmd);
  if (!result.ok) throw new Error(result.error);
  const after = session.state.world;
  const saved = parseCampaignSave(saveCampaign(after, presentTransition(before, after)!));
  const shown = disclosedWorld(resumePresentation(saved)!);
  expect(shown.game!.gameEndArea.at(-1)?.city).toBe("cairo");
  expect(shown.game!.locations.london.incidents).toBe(2);
  expect(activeAliasOf(shown, player.seat)!.coverScratched).toBe(0);
});

function januaryThreat() {
  const before = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
  before.stack = stackForPhase("playing.threat");
  const game = before.game!;
  game.threatsLeft = 2;
  const full = (id: "paris" | "washington") => {
    game.supplies.agents -= 3 - game.locations[id].agents;
    game.locations[id].agents = 3;
  };
  full("paris");
  const bottom = (city: string) => game.threatDeck.push(...game.threatDeck.splice(game.threatDeck.findIndex(c => c.city === city), 1));
  const command = { type: "DRAW_THREAT", player: "p2" } as const;
  return { before, game, bottom, full, command };
}

test("an older backup still opens when the next Incident landed on a burned player after a scratch", () => {
  const { before, game, full, bottom, command } = januaryThreat();
  const first = game.players["seat-1"];
  activeAliasOf(before, first.seat)!.burned = true;
  first.passport = first.activeAlias = null;
  first.needsTempAlias = true;
  game.players["seat-2"].location = "paris";
  full("washington");
  game.locations.washington.safehouse = false;
  game.supplies.safehouses++;
  game.locations.washington.incidents++;
  game.supplies.incidentOutbreakTokens--;
  bottom("buenos-aires");
  bottom("algiers");
  const incidentPlacements = new Map([[game.nextSeq + 4, "washington"]]);
  const session = createSeasonEngine(new Map([[command, { incidentPlacements }]])).createSession(createEngineState({ world: before }));
  const result = session.dispatch(command);
  if (!result.ok) throw new Error(result.error);
  const after = session.state.world;
  const record = createRecording(toSave(before), { id: "before-return" });
  recordGameStep(record, before, after, command);
  const save = parseCampaignSave(saveCampaign(after, null, record));
  const scratches = loadReplay(save.record!).frames.filter(frame => frame.moment?.kind === "scratch");
  expect(scratches.map(frame => frame.world.game!.locations.washington.incidents)).toEqual([1, 2]);
  expect(scratches[1]!.world.game!.gameEndArea.map(card => card.city)).toEqual(["algiers", "buenos-aires"]);
});

test("older recordings preserve a burned holder's pending loss while a teammate chooses a discard", () => {
  const { before, game, bottom, command } = januaryThreat();
  game.players["seat-1"].location = "atlanta";
  game.locations.washington.safehouse = false;
  game.supplies.safehouses++;
  activeAliasOf(before, "seat-1")!.coverTrack[0] = "discard";
  bottom("new-york");
  const session = createGameSession({ world: before });
  const result = session.dispatch(command);
  if (!result.ok) throw new Error(result.error);
  // The original Recognized rule scheduled everyone in the region, even a holder awaiting replacement.
  const initial = toSave(before);
  const after = toSave(session).world;
  for (const world of [initial.world, after]) {
    const second = world.game!.players["seat-2"];
    activeAliasOf(world, second.seat)!.burned = true;
    second.passport = second.activeAlias = null;
    second.needsTempAlias = true;
  }
  const record = createRecording(initial, { id: "pending-replacement" });
  recordGameStep(record, initial.world, after, command);
  expect(replayRecording(record).world).toEqual(after);
});

test("a last Threat with no bottom card still places its Incident before a legacy scratch", () => {
  const { before, game, command } = januaryThreat();
  game.players["seat-2"].location = "paris";
  game.threatDiscard.push(...game.threatDeck.splice(1));
  game.threatStrataSizes = [1];
  const session = createSeasonEngine(new Map([[command, { lateIncidentCover: true }]])).createSession(createEngineState({ world: before }));
  const result = session.dispatch(command);
  if (!result.ok) throw new Error(result.error);
  const after = session.state.world;
  const saved = parseCampaignSave(saveCampaign(after, presentTransition(before, after)!));
  const visible = disclosedWorld(resumePresentation(saved)!).game!;
  expect(visible.threatDeck).toHaveLength(0);
  expect(visible.locations.paris.incidents).toBe(1);
  expect(visible.gameEndArea).toHaveLength(0);
});

test("players see Sleeper Cells before the resulting scratch and Followed only at the end of the turn", () => {
  for (const followed of [true, false]) {
    const { before, game, command, full, bottom } = januaryThreat();
    const city = followed ? "tokyo" : "atlanta";
    const player = game.players["seat-2"];
    game.supplies.agents += game.locations[city].agents;
    game.locations[city].agents = 0;
    if (followed) {
      game.threatsLeft = 1;
      player.location = "tokyo";
      activeAliasOf(before, player.seat)!.liabilities.push({ id: "followed-neutral", region: null });
      bottom("saigon");
    } else {
      full("washington");
      game.locations.washington.safehouse = false;
      game.supplies.safehouses++;
      game.locations.atlanta.incidents++;
      game.locations.washington.incidents++;
      game.supplies.incidentOutbreakTokens -= 2;
      bottom("algiers");
    }
    const session = createGameSession({ world: before });
    const result = session.dispatch(command);
    if (!result.ok) throw new Error(result.error);
    const pending = presentTransition(before, session.state.world)!;
    const scratch = pending.moments.findIndex(m => m.kind === "scratch");
    const at = pending.cues.findIndex(group => group?.some(c => c.cue === "agents-changed" && c.city === city));
    expect(at).toBe(followed ? pending.moments.length : scratch);
    expect(disclosedWorld(pending, scratch).game!.locations[city].agents).toBe(followed ? 0 : 1);
  }
});
