import {
  activeAliasOf, assignFreeAsset, canSatisfySecurityTokens, cityOfCard, createdUnburnedAliases, createMilestoneScenario, decisionOwner,
  edgesOfRoom, enterInfiltrationRoom, findInfiltrationEdge, giveActionTokens, openDoor, optionsFor, otherRoom, removePlayerDeckCard, violations,
  isWaitFrame, pack, phaseOf, readDebrief, resolveOneCoverScratch, resolveStack, revealAdjacentSecurityTokens, toSave, viewFor,
  type Game, type InfiltrationEdgeDef, type InfiltrationSiteId, type MilestoneId, type RoomId, type SeatId, type SecuritySymbol, type UndoEntry, type World,
} from "@repo/game";

const milestones: Record<InfiltrationSiteId, MilestoneId> = {
  "sabik-safehouse": "june-infiltration", "sabik-hq": "august-soviet",
  langley: "november-sabik", pearl: "december-cia",
};

const cache = new Map<MilestoneId, World>();

function setup(id: MilestoneId, seed = 42) {
  const previous = seed === 42 && cache.get(id);
  if (previous) return structuredClone(previous);
  const session = createMilestoneScenario(id, { playerCount: 4, seed });
  while (phaseOf(session.state.world) !== "playing.actions") {
    const { world } = session.state;
    const options = world.table.seats.flatMap(s => optionsFor(world, s.player));
    const pick = options.find(o => o.category === "decision")
      ?? options.find(o => o.command.type === "CONFIRM_EVENTS" || o.command.type === "BEGIN_TURN")
      ?? options[0];
    if (!pick) throw new Error(`Stalled during ${id}`);
    const result = session.dispatch(pick.command);
    if (!result.ok) throw new Error(result.error);
  }
  if (seed === 42) cache.set(id, session.state.world);
  return toSave(session).world;
}

export function project(world: World, observer = false, undo: UndoEntry[] = []) {
  const problems = violations(world);
  if (problems.length) throw new Error(problems.join("\n"));
  const game = world.game!;
  const owner = decisionOwner(world) ?? game.active;
  const player = world.table.seats.find(s => (s.seat !== owner) === observer)!.player;
  const view = viewFor(world, player, 30, undo.length, player, Boolean(undo.at(-1)?.reveals));
  return { world, undo, view, corridors: view.game!.corridors };
}

export const examples = ["Rule R", "Computer", "No computer", "Two routes", "Debrief 101", "Debrief 164", "Observe", "Wrong alias"] as const;
export const missions = [
  "september-pearl", "october-play", "november-cia", "november-sabik", "december-cia", "december-sabik",
] as const satisfies readonly MilestoneId[];

export type Scene = "Shortfall" | "Approach" | "Mission" | "Exhausted" | "Burn" | "Entry" | "Deal" | "Open" | "Revisit" | "Crowded" | "Empty hand" | "Spent" | "Visit" | typeof examples[number];

export type Scenario = {
  edge?: InfiltrationEdgeDef;
  mission?: typeof missions[number];
  revisit?: World["campaign"];
  seed?: number;
};

function returnHand(game: Game) {
  const hand = game.players[game.active].hand;
  const pile = game.playerDeckPiles.at(-1);
  if (!pile) throw new Error("Cannot return a hand to an empty Player deck");
  pile.size += hand.length;
  game.playerDeck.push(...hand.splice(0));
}

function stageGatehouse(game: Game) {
  const tokens = game.infiltrationSites.pearl!.tokens;
  const wall = findInfiltrationEdge("pearl", pack.sites.pearl.entrance, "pearl-gatehouse");
  if (wall?.securitySlots !== 2) throw new Error("Expected two Gatehouse locks");
  function place(slot: number, matches: (symbol: SecuritySymbol) => boolean) {
    const target = tokens.find(t => t.edgeId === wall!.id && t.slotIndex === slot);
    const source = tokens.find(t => matches(t.symbol));
    if (!target || !source) throw new Error(`Missing Gatehouse fixture token for slot ${slot}`);
    [target.symbol, source.symbol] = [source.symbol, target.symbol];
  }
  place(0, s => s.kind === "affiliation" && s.affiliation === "neutral");
  place(1, s => s.kind === "keypad" && s.value === 5);
}

function prepareHand(world: World, room: RoomId, edge?: InfiltrationEdgeDef) {
  const game = world.game!;
  const player = game.players[game.active];
  const site = pack.roomById[room].site;
  const objective = game.objectives.find(o => o.infiltrationRoom === room);
  const draw = (match: (id: string) => boolean) => {
    const id = game.playerDeck.find(card => cityOfCard(game, card) && match(card));
    if (!id) throw new Error(`Missing fixture card for ${room}`);
    removePlayerDeckCard(game, id);
    return id;
  };
  if (edge || objective) {
    returnHand(game);
    const tokens = game.infiltrationSites[site]!.tokens.filter(t => t.edgeId === edge?.id);
    // Let the engine match each slot against the available City cards before dealing the rehearsal hand.
    player.hand = game.playerDeck.filter(id => cityOfCard(game, id));
    const matches = tokens.map(({ symbol }) => draw(id => canSatisfySecurityTokens(world, game.active, [symbol], [id])));
    player.hand = matches;
    const affiliation = objective?.infiltrationDiscardAffiliation;
    if (affiliation) {
      for (let i = 0; i < objective.infiltrationDiscardCount!; i++) {
        player.hand.push(draw(id => pack.cityById[cityOfCard(game, id)!].affiliation === affiliation));
      }
    }
  }
  while (player.hand.length < 7) player.hand.push(draw(() => true));
  if (room === "pearl-archives" || room === "pearl-directors-office") {
    while (game.playerDiscard.length < 18) game.playerDiscard.push(draw(() => true));
  }
  if (room === "pearl-control-room") {
    const satellite = game.playerDeck.map(id => game.playerCards[id]).find(card =>
      card?.kind === "satellite" && player.hand.some(id => {
        const city = cityOfCard(game, id);
        return city && pack.cityById[city].region === card.region;
      }));
    if (satellite?.kind !== "satellite") throw new Error("Control Room needs a matching Satellite");
    removePlayerDeckCard(game, satellite.id);
    game.playerDiscard.push(satellite.id);
    game.satellites.push(satellite.region);
    game.supplies.satellites--;
  }
}

export function fixture(site: InfiltrationSiteId, scene: Scene, room = pack.sites[site].entrance, scenario: Scenario = {}) {
  const def = pack.sites[site];
  const { edge, mission, revisit, seed } = scenario;
  const world = setup(mission ?? (scene === "Debrief 101" ? "october-play" :
    room === "pearl-loading-dock" && scene !== "Exhausted" ? "september-pearl" : milestones[site]), seed);
  if (scene === "Debrief 101" || scene === "Debrief 164") {
    readDebrief(world, scene === "Debrief 101" ? 101 : 164);
    return project(world);
  }
  const { campaign } = world;
  const game = world.game!;
  const player = game.players[game.active];
  const state = game.infiltrationSites[site]!;
  function atSite(seat: SeatId) {
    const person = game.players[seat];
    const alias = createdUnburnedAliases(campaign, person.passport!).find(affiliation =>
      scene === "Wrong alias" ? affiliation !== def.requiredAffiliation : affiliation === def.requiredAffiliation);
    if (!alias) throw new Error(`Missing alias for ${seat} in ${site} · ${scene}`);
    person.location = def.city;
    person.activeAlias = alias;
    return person;
  }
  atSite(game.active);
  if (scene === "Wrong alias" || scene === "Deal") return project(world);

  if (scene === "Mission") {
    const target = game.objectives.find(o => o.infiltrationSite === site)?.infiltrationRoom;
    if (!target) throw new Error(`No infiltration objective for ${site}`);
    room = target;
  }
  if (scene === "Approach") {
    if (!edge || (edge.a !== room && edge.b !== room)) throw new Error(`Missing corridor to ${room}`);
    const from = edge.a === room ? edge.b : edge.a;
    player.infiltration = { site, room: from };
    if (site === "pearl") campaign.pearlOpenedDoors = [...new Set([1, pack.roomById[from].pearlDoor!] as const)];
    revealAdjacentSecurityTokens(game, site, from);
    prepareHand(world, room, edge);
    return project(world);
  }
  if (scene === "Rule R" || scene === "Computer" || scene === "No computer") {
    stageGatehouse(game);
    const city = scene === "Rule R" ? "city:santiago" : "city:osaka";
    returnHand(game);
    if (!removePlayerDeckCard(game, city)) throw new Error(`Missing fixture card ${city}`);
    player.hand.push(city);
    if (scene === "Computer") {
      const device = "portable-computing-device";
      if (!campaign.availableAssets.includes(device)) throw new Error("Missing Portable Computing Device");
      assignFreeAsset(world, player.passport!, def.requiredAffiliation, device);
    }
  }
  if (scene === "Two routes") {
    room = "pearl-laboratory";
    campaign.pearlOpenedDoors = [1, 6, 11, 12, 13, 14];
    prepareHand(world, room, def.edges.find(e => e.id === "p-e14")!);
    campaign.pearlTunnels = ["p-h4", "p-h5"];
    campaign.availableTunnels -= campaign.pearlTunnels.length;
  }
  if (scene === "Observe") {
    const partner = game.seats.find(s => s !== game.active)!;
    const adjacent = otherRoom(edgesOfRoom(site, def.entrance)[0]!, def.entrance);
    atSite(partner).infiltration = { site, room: adjacent };
    if (site === "pearl") campaign.pearlOpenedDoors = [1, pack.roomById[adjacent].pearlDoor!];
    revealAdjacentSecurityTokens(game, site, adjacent);
  }
  if (scene === "Empty hand") returnHand(game);
  if (["Open", "Crowded", "Spent", "Revisit", "Visit", "Mission", "Burn", "Exhausted", "Shortfall"].includes(scene)) {
    if (site === "pearl") {
      campaign.pearlOpenedDoors = revisit ? [...revisit.pearlOpenedDoors] : [...new Set(def.rooms.map(r => r.pearlDoor!))];
      if (scene === "Spent" || revisit?.pearlDoor41Placed) openDoor(world, "41");
      if (revisit) {
        campaign.pearlTunnels = [...revisit.pearlTunnels];
        campaign.availableTunnels -= campaign.pearlTunnels.length;
      } else if (["Open", "Crowded", "Spent", "Revisit"].includes(scene)) {
        campaign.pearlTunnels = def.edges.filter(e => e.hatchway).map(e => e.id);
        campaign.availableTunnels = 0;
      }
    }
    if (scene === "Open" || scene === "Spent" || (room === "pearl-access-panel" && scene === "Visit") || (room === "pearl-monitoring-room" && scene === "Exhausted")) {
      for (const t of state.tokens) t.revealed = true;
    }
    if (scene === "Spent") {
      for (const o of game.objectives) {
        if (o.infiltrationSite === site) o.status = "completed";
        if (o.cardCode === "12-05") o.targetRevealed = true;
      }
    }
  }
  if (scene === "Crowded") {
    for (const seat of game.seats) {
      if (seat !== game.active) atSite(seat).infiltration = { site, room };
    }
  }
  if (scene === "Shortfall") {
    if (room === "pearl-loading-dock") {
      const trial = game.objectives.find(o => o.kind === "disrupt-trial" && o.trialCardIds.length);
      if (!trial) throw new Error("Loading Dock needs a trial");
      trial.status = "failed";
    } else if (room === "pearl-directors-office") {
      const city = game.playerDeck.find(id => cityOfCard(game, id));
      if (!city) throw new Error("Director’s Office needs a City discard");
      removePlayerDeckCard(game, city);
      game.playerDiscard.push(city);
    }
  }
  if (scene === "Exhausted" || scene === "Shortfall") {
    if (room === "lg-armory") campaign.availableAssets = [];
    if (room === "lg-briefing-room") campaign.unlockedEvents = [];
    if (["hq-office", "pearl-courtyard", "pearl-manufacturing-facility", "pearl-records-room"].includes(room)) {
      const partner = game.seats.find(s => s !== game.active)!;
      giveActionTokens(game, partner, game.supplies.actionTokens - (scene === "Shortfall" ? 1 : 0));
    }
  }
  if (scene === "Burn") {
    const alias = activeAliasOf(world, game.active)!;
    const index = alias.coverTrack.indexOf("burned");
    if (index < 0) throw new Error("Missing burn mark");
    alias.coverScratched = index;
  }
  if (scene === "Visit" || scene === "Mission" || scene === "Burn") prepareHand(world, room);
  enterInfiltrationRoom(world, game.active, site, room);
  resolveStack(world, {
    getStack: w => w.stack,
    isWait: isWaitFrame,
    runAuto(w, frame) {
      if (frame.t !== "scratch-cover") throw new Error(`Unexpected staged room effect: ${frame.t}`);
      resolveOneCoverScratch(w, frame.seat, frame.source, frame.more);
    },
  });
  return project(world, scene === "Observe");
}
