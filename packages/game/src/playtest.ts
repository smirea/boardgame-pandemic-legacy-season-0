import type {
  ActiveInfiltrationSite,
  ActiveObjective,
  Affiliation,
  AssetId,
  AutoSetupOptions,
  CardId,
  CityId,
  EventId,
  Game,
  InfiltrationSiteId,
  LiabilityId,
  OccupationId,
  PassportColor,
  RegionId,
  RestrictionId,
  SeatId,
  SecuritySymbol,
  SpecializationId,
  TeamId,
  World,
} from "./index";
import {
  advanceThroughMonth,
  ASSET_SLOTS,
  burnActiveAlias,
  createGameSession,
  createMilestoneScenario,
  enterCity,
  handLimit,
  markUnknownElimination,
  optionsFor,
  pack,
  PASSPORT_COLORS,
  phaseOf,
  removePlayerDeckCard,
  SEAT_IDS,
  shiftPlayerDeckCard,
  shuffle,
  topDecision,
  violations,
} from "./index";

type Players = Readonly<NonNullable<AutoSetupOptions["players"]>>;

export type PlaytestScenario = {
  id: string;
  title: string;
  seats?: readonly number[];
  description: string;
  /** Concise curiosity guide shown to agents so they actively explore and test target mechanics. */
  missionBrief: string;
  /** Target coverage IDs this scenario is designed to exercise (displayed as live checklist). */
  focusTargets: string[];
  /** Builds an invariant-clean starting World for the given players and seed. */
  build: (seed: number, players: Players) => World;
};

function createSeatedAtMonth(
  seed: number,
  players: Players,
  targetMonth: number,
  options: { sabikChoice?: "accept" | "decline" } = {},
): World {
  const session = createGameSession({ seed });
  players.forEach((p, idx) => {
    const seat = SEAT_IDS[idx]!;
    const passport = PASSPORT_COLORS[idx]!;
    const r1 = session.dispatch({ type: "JOIN", player: p.id, name: p.name, seat });
    if (!r1.ok) throw new Error(`Scenario JOIN failed: ${r1.error}`);
    const r2 = session.dispatch({ type: "ASSIGN_PASSPORT", player: p.id, seat, passport });
    if (!r2.ok) throw new Error(`Scenario ASSIGN_PASSPORT failed: ${r2.error}`);
  });
  const lead = players[0]!.id;
  if (targetMonth >= 1) {
    const res = session.dispatch({ type: "BEGIN_JANUARY", player: lead });
    if (!res.ok) throw new Error(`Scenario BEGIN_JANUARY failed: ${res.error}`);
  }
  let safety = 0;
  while (
    session.state.world.campaign.month < targetMonth &&
    phaseOf(session.state.world) !== "finished"
  ) {
    if (++safety > 30) throw new Error(`Scenario could not advance to month ${targetMonth}`);
    advanceThroughMonth(session, { sabikChoice: options.sabikChoice ?? "decline" });
  }
  if (session.state.world.campaign.month !== targetMonth) throw new Error(`Failed to reach month ${targetMonth}`);
  const world = structuredClone(session.state.world);
  // Simulated months can burn a required alias. Each exercise stages its own cover loss.
  for (const passport of Object.values(world.campaign.passports)) {
    for (const alias of Object.values(passport.aliases)) {
      if (!alias.created) continue;
      alias.burned = false;
      alias.coverScratched = 0;
    }
  }
  return world;
}

function attachAssetSafe(
  world: World,
  passport: PassportColor,
  affiliation: Affiliation,
  asset: AssetId,
  city: CityId | null = null,
): void {
  const c = world.campaign;
  const al = c.passports[passport].aliases[affiliation];
  if (!c.seating.some(s => s.passport === passport)) return;
  if (!al.created || al.burned || al.assets.length >= ASSET_SLOTS) throw new Error(`Cannot equip ${passport}/${affiliation} with assets`);
  if (al.assets.some((a) => a.id === asset)) return;
  const idx = c.availableAssets.indexOf(asset);
  if (idx !== -1) c.availableAssets.splice(idx, 1);
  al.assets.push({ id: asset, city, dead: false, boxesChecked: 0 });
}

function attachLiabilitySafe(
  world: World,
  passport: PassportColor,
  affiliation: Affiliation,
  liability: LiabilityId,
  region: RegionId | null = null,
): void {
  const c = world.campaign;
  const al = c.passports[passport].aliases[affiliation];
  if (!c.seating.some(s => s.passport === passport)) return;
  if (!al.created || al.burned || al.liabilities.length >= 2) throw new Error(`Cannot equip ${passport}/${affiliation} with liabilities`);
  if (al.liabilities.some((l) => l.id === liability)) return;
  const idx = c.availableLiabilities.indexOf(liability);
  if (idx !== -1) c.availableLiabilities.splice(idx, 1);
  al.liabilities.push({ id: liability, region });
}

function validateStart(id: string, world: World): World {
  const errors = violations(world);
  const g = world.game;
  if (g) {
    let offset = 0;
    for (const pile of g.playerDeckPiles) {
      const cards = g.playerDeck.slice(offset, offset + pile.size).map(key => g.playerCards[key]);
      if (pile.size <= 0 || cards.filter(c => c.kind === "escalation").length !== pile.escalations ||
          cards.filter(c => c.kind === "satellite").length !== pile.satellites) {
        errors.push(`Player deck pile at ${offset} has incorrect contents`);
      }
      offset += pile.size;
    }
    if (offset !== g.playerDeck.length) errors.push("Player deck pile sizes do not match the deck");
    if (g.threatStrataSizes.reduce((n, size) => n + size, 0) !== g.threatDeck.length) {
      errors.push("Threat strata do not match the deck");
    }
    for (const seat of g.seats) {
      if (g.players[seat].hand.length > handLimit(world, seat)) errors.push(`${seat} exceeds the hand limit`);
    }
  }
  if (errors.length) throw new Error(`Scenario '${id}': ${errors.join("; ")}`);
  return world;
}

function unlockEvent(world: World, ev: EventId): void {
  if (!world.campaign.unlockedEvents.includes(ev)) {
    world.campaign.unlockedEvents.push(ev);
  }
}

function addCampaignRestriction(world: World, res: RestrictionId): void {
  if (!world.campaign.restrictions.includes(res)) {
    world.campaign.restrictions.push(res);
  }
}

function advanceToPlayingActions(
  world: World,
  players: Players,
  aliases: Partial<Record<SeatId, Affiliation>> = {},
): World {
  const session = createGameSession({ world });
  const lead = players[0]!.id;
  const rStart = session.dispatch({ type: "START_GAME", player: lead });
  if (!rStart.ok) throw new Error(`Lab START_GAME failed: ${rStart.error}`);

  let guard = 0;
  while (phaseOf(session.state.world) !== "playing.actions") {
    if (++guard > 120) {
      throw new Error(`Lab could not reach playing.actions (stuck at ${phaseOf(session.state.world)})`);
    }
    const w = session.state.world;
    const ph = phaseOf(w);
    const top = topDecision(w);
    if (ph === "setup.threat" && !top && (w.game?.openingThreatsLeft ?? 0) > 0) {
      const r = session.dispatch({ type: "FLIP_OPENING_THREAT", player: lead });
      if (!r.ok) throw new Error(`Lab FLIP_OPENING_THREAT failed: ${r.error}`);
      continue;
    }
    if (ph === "setup.events") {
      const r = session.dispatch({ type: "CONFIRM_EVENTS", player: lead });
      if (!r.ok) throw new Error(`Lab CONFIRM_EVENTS failed: ${r.error}`);
      continue;
    }
    if (ph === "setup.aliases" && w.game) {
      const seat = w.game.seats.find((s) => !w.game!.aliasesChosen.includes(s));
      if (seat) {
        const pSpec = players[SEAT_IDS.indexOf(seat)]!;
        const desired = aliases[seat];
        const opts = optionsFor(w, pSpec.id, 0).filter((o) => o.command.type === "CHOOSE_ALIAS");
        const pick =
          desired ? opts.find((o) => o.command.type === "CHOOSE_ALIAS" && o.command.affiliation === desired) : opts[0];
        if (!pick) throw new Error(`Lab no CHOOSE_ALIAS option for ${seat}`);
        const r = session.dispatch(pick.command);
        if (!r.ok) throw new Error(`Lab CHOOSE_ALIAS failed: ${r.error}`);
        continue;
      }
    }
    if (ph === "playing.surveillance" && w.game) {
      if (w.game.active !== "seat-1") {
        const start = structuredClone(w);
        start.game!.active = "seat-1";
        session.replaceState({ world: start, undo: [] });
      }
      const r = session.dispatch({ type: "BEGIN_TURN", player: lead });
      if (!r.ok) throw new Error(`Lab BEGIN_TURN failed: ${r.error}`);
      continue;
    }
    const choice = players.flatMap(p => optionsFor(w, p.id, 0)).find(o => o.category === "decision");
    if (!choice) throw new Error(`Lab stalled during setup at phase ${ph} (top=${top?.t ?? "none"})`);
    const result = session.dispatch(choice.command);
    if (!result.ok) throw new Error(`Lab ${choice.key} failed: ${result.error}`);
  }
  const game = session.state.world.game!;
  for (const seat of game.seats) {
    if (aliases[seat] && game.players[seat].activeAlias !== aliases[seat]) {
      throw new Error(`Expected ${aliases[seat]} alias for ${seat}`);
    }
  }
  return structuredClone(session.state.world);
}

function takeCard(g: Game, id: CardId): CardId {
  if (removePlayerDeckCard(g, id)) return id;
  for (const pile of [g.playerDiscard, ...g.seats.map(s => g.players[s].hand)]) {
    const index = pile.indexOf(id);
    if (index !== -1) return pile.splice(index, 1)[0]!;
  }
  throw new Error(`Card ${id} is unavailable or reserved by an objective`);
}

function returnCard(g: Game, id: CardId): void {
  const pile = g.playerDeckPiles.at(-1);
  if (!pile) throw new Error("Cannot return a card to an empty player deck");
  g.playerDeck.push(id);
  pile.size++;
}

function releaseObjectiveCards(g: Game): void {
  for (const obj of g.objectives) {
    if (obj.hiddenCardId) returnCard(g, obj.hiddenCardId);
    for (const id of obj.trialCardIds) returnCard(g, id);
  }
  g.objectives = [];
}

function setSeatHand(
  world: World,
  seat: SeatId,
  cities: readonly CityId[],
  events: readonly EventId[] = [],
  symptomCount = 0,
): void {
  const g = world.game!;
  for (const id of g.players[seat].hand) {
    const card = g.playerCards[id];
    if (card?.kind === "symptom") {
      g.supplies.symptoms.push(card.name);
      delete g.playerCards[id];
    } else {
      returnCard(g, id);
    }
  }
  g.players[seat].hand = [];

  for (const city of cities) {
    g.players[seat].hand.push(takeCard(g, `city:${city}`));
  }
  for (const ev of events) {
    const id = `event:${ev}`;
    if (!g.playerCards[id]) g.playerCards[id] = { id, kind: "event", event: ev };
    else takeCard(g, id);
    g.players[seat].hand.push(id);
  }
  for (let i = 0; i < symptomCount; i++) {
    const name = g.supplies.symptoms.shift();
    if (!name) throw new Error("Lab symptom supply empty");
    const id = `symptom-lab-${seat}-${i}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    g.playerCards[id] = { id, kind: "symptom", name };
    g.players[seat].hand.push(id);
  }
}

function moveCityCardsToDiscard(world: World, cities: readonly CityId[]): void {
  const g = world.game!;
  for (const city of cities) {
    g.playerDiscard.push(takeCard(g, `city:${city}`));
  }
}

function stackPlayerDeckTop(world: World, cardIds: readonly CardId[]): void {
  const g = world.game!;
  const cards = cardIds.map(id => takeCard(g, g.playerCards[id] ? id : `city:${id}`));
  g.playerDeck.unshift(...cards);
  g.playerDeckPiles.unshift({
    size: cards.length,
    escalations: cards.filter(id => g.playerCards[id].kind === "escalation").length,
    satellites: cards.filter(id => g.playerCards[id].kind === "satellite").length,
  });
}

function setBoardAgents(world: World, counts: Partial<Record<CityId, number>>): void {
  const g = world.game!;
  for (const ct of pack.cities) g.locations[ct.id].agents = 0;
  let total = 0;
  for (const [city, n] of Object.entries(counts) as [CityId, number][]) {
    g.locations[city].agents = n;
    total += n;
  }
  g.supplies.agents = pack.supplies.agents - total;
}

function setBoardCubes(world: World, counts: Partial<Record<CityId, number>>): void {
  const g = world.game!;
  for (const ct of pack.cities) g.locations[ct.id].diseaseCubes = 0;
  let total = 0;
  for (const [city, n] of Object.entries(counts) as [CityId, number][]) {
    g.locations[city].diseaseCubes = n;
    total += n;
  }
  g.supplies.diseaseCubes = world.campaign.diseaseCubeSupplyMax - total;
}

function setBoardSafehouses(world: World, cities: readonly CityId[]): void {
  const g = world.game!;
  for (const ct of pack.cities) g.locations[ct.id].safehouse = false;
  for (const city of cities) g.locations[city].safehouse = true;
  g.supplies.safehouses = pack.supplies.safehouses - cities.length;
}

function setBoardIncidents(world: World, counts: Partial<Record<CityId, number>>): void {
  const g = world.game!;
  for (const ct of pack.cities) {
    g.locations[ct.id].incidents = 0;
    g.locations[ct.id].outbreaks = 0;
  }
  let total = 0;
  for (const [city, n] of Object.entries(counts) as [CityId, number][]) {
    g.locations[city].incidents = n;
    total += n;
  }
  g.supplies.incidentOutbreakTokens = pack.supplies.incidentOutbreakTokens - total;
}

function setBoardSatellites(world: World, regions: readonly RegionId[]): void {
  const g = world.game!;
  g.satellites = [...regions];
  g.removedSatellites = 0;
  g.supplies.satellites = pack.supplies.satellites - regions.length;
}

function setBoardCheckpoints(world: World, pairs: readonly [CityId, CityId][]): void {
  const g = world.game!;
  g.checkpoints = pairs.map(([a, b]) => (a < b ? [a, b] : [b, a]));
  g.supplies.checkpointTokens = pack.supplies.checkpointTokens - g.checkpoints.length;
}

function setBoardPursuit(world: World, cities: readonly CityId[]): void {
  const g = world.game!;
  for (const ct of pack.cities) g.locations[ct.id].pursuit = false;
  for (const city of cities) g.locations[city].pursuit = true;
  g.supplies.pursuitTokens = pack.supplies.pursuitTokens - cities.length;
}

function setSeatActionTokens(world: World, counts: Partial<Record<SeatId, number>>): void {
  const g = world.game!;
  let total = 0;
  for (const s of g.seats) {
    const n = counts[s] ?? 0;
    g.players[s].actionTokens = n;
    total += n;
  }
  g.supplies.actionTokens = pack.supplies.actionTokens - total;
}

function placeTeam(world: World, teamId: TeamId, city: CityId | null): void {
  world.game!.teams[teamId].city = city;
}

function configureAlias(
  world: World,
  passport: PassportColor,
  affiliation: Affiliation,
  cfg: {
    occupation?: OccupationId;
    specialization?: SpecializationId | null;
    assets?: { id: AssetId; city?: CityId | null }[];
    liabilities?: { id: LiabilityId; region?: RegionId | null }[];
    coverTrack?: World["campaign"]["passports"]["black"]["aliases"]["allied"]["coverTrack"];
    coverScratched?: number;
  },
): void {
  const al = world.campaign.passports[passport].aliases[affiliation];
  al.created = true;
  al.burned = false;
  if (cfg.occupation) {
    if (pack.occupationById[cfg.occupation].affiliation !== affiliation) {
      throw new Error(`Cannot assign ${cfg.occupation} to a ${affiliation} alias`);
    }
    const previous = Object.values(world.campaign.passports)
      .map(p => p.aliases[affiliation]).find(a => a.occupation === cfg.occupation);
    if (previous) previous.occupation = al.occupation;
    al.occupation = cfg.occupation;
  }
  if (cfg.specialization && pack.specializationById[cfg.specialization].affiliation !== affiliation) {
    throw new Error(`Cannot assign ${cfg.specialization} to a ${affiliation} alias`);
  }
  if (cfg.specialization !== undefined) al.specialization = cfg.specialization;
  if (cfg.coverTrack) al.coverTrack = [...cfg.coverTrack];
  al.coverScratched = cfg.coverScratched ?? 0;
  if (cfg.assets) {
    al.assets = cfg.assets.map((a) => {
      const idx = world.campaign.availableAssets.indexOf(a.id);
      if (idx !== -1) world.campaign.availableAssets.splice(idx, 1);
      return {
        id: a.id,
        city: a.city ?? null,
        dead: false,
        boxesChecked: 0,
      };
    });
  }
  if (cfg.liabilities) {
    al.liabilities = cfg.liabilities.map((l) => ({
      id: l.id,
      region: l.region ?? null,
    }));
  }
}

function buildUniformSite(siteId: InfiltrationSiteId, symbol: SecuritySymbol): ActiveInfiltrationSite {
  const def = pack.sites[siteId];
  const tokens: ActiveInfiltrationSite["tokens"] = [];
  for (const edge of def.edges) {
    for (let slot = 0; slot < edge.securitySlots; slot++) {
      tokens.push({
        id: `${siteId}:${edge.id}:${slot}`,
        edgeId: edge.id,
        slotIndex: slot,
        symbol,
        revealed: true,
      });
    }
  }
  return { site: siteId, tokens };
}

function actionExercise(seed: number, players: Players, occupation: OccupationId, restrictions: RestrictionId[]) {
  const affiliation = pack.occupationById[occupation].affiliation;
  const base = createSeatedAtMonth(seed, players, 7);
  base.campaign.restrictions = restrictions;
  const w = advanceToPlayingActions(base, players, { "seat-1": affiliation });
  w.game!.activeRestrictions = [...restrictions];
  configureAlias(w, "black", affiliation, { occupation, assets: [], liabilities: [] });
  return w;
}

function washingtonTarget(id = "lab-win"): ActiveObjective {
  return {
    id, cardCode: "01-05", title: "Acquire the Washington target",
    description: "Acquire the target with an active Allied team in Washington.",
    kind: "known-cities", status: "active", targetCities: ["washington"],
    hiddenCardId: null, targetRevealed: true, trialCardIds: [], eliminatedCities: [],
    debriefComplete: 154, debriefFail: 202,
  };
}

function atlantaTrial(g: Game): ActiveObjective {
  return {
    id: "lab-trial", cardCode: "04-03", title: "Disrupt the Atlanta trial",
    description: "Disrupt the trial with an active team in Atlanta.",
    kind: "disrupt-trial", status: "active", trialRegion: "north-america", targetCities: ["atlanta"],
    hiddenCardId: null, targetRevealed: true, trialCardIds: [takeCard(g, "city:atlanta")],
    eliminatedCities: [], debriefComplete: 154, debriefFail: 202,
  };
}

function europeTarget(g: Game, city: CityId): ActiveObjective {
  return {
    id: "lab-obj-uk", cardCode: "01-06", title: "Find the European target",
    description: "Identify the target city in Europe.",
    kind: "unknown-city", status: "active", unknownRegion: "europe",
    hiddenCardId: takeCard(g, `city:${city}`), targetRevealed: false,
    trialCardIds: [], eliminatedCities: [], debriefComplete: 154, debriefFail: 202,
  };
}

export type ActionSetup = {
  city?: CityId;
  partner?: CityId;
  occupation?: OccupationId;
  assets?: Parameters<typeof configureAlias>[3]["assets"];
  liabilities?: Parameters<typeof configureAlias>[3]["liabilities"];
  hand?: CityId[];
  otherHand?: CityId[];
  discard?: CityId[];
  symptoms?: number;
  agents?: Partial<Record<CityId, number>>;
  cubes?: Partial<Record<CityId, number>>;
  incidents?: Partial<Record<CityId, number>>;
  houses?: CityId[];
  teams?: Partial<Record<TeamId, CityId>>;
  restrictions?: RestrictionId[];
  checkpoints?: [CityId, CityId][];
  tokens?: number;
  satellites?: RegionId[];
  controlCenter?: "bugged" | "unbugged";
  objective?: "trial" | "all-trials" | "europe" | "washington" | "bug" | "quarantine";
  help?: number;
};

let actionBase: World | undefined;

export function stageAction(setup: ActionSetup): World {
  actionBase ??= createMilestoneScenario("december-cia", { playerCount: 2, seed: 42 }).state.world;
  const world = structuredClone(actionBase);
  const game = world.game!;
  const actor = game.players["seat-1"];
  const occupation = setup.occupation ?? "hospital-administrator";
  const affiliation = pack.occupationById[occupation].affiliation;
  actor.location = setup.city ?? "atlanta";
  actor.activeAlias = affiliation;
  actor.aliasesUsed = [affiliation];
  game.players["seat-2"].location = setup.partner ?? "toronto";
  configureAlias(world, "black", affiliation, {
    occupation, assets: setup.assets ?? [], liabilities: setup.liabilities ?? [],
  });
  game.activeRestrictions = setup.restrictions ?? [];
  world.campaign.helpFromSabikBoxesLeft = setup.help ?? null;
  if (setup.controlCenter) {
    const city = world.campaign.cities[actor.location];
    city.controlCenter = true;
    city.bugged = setup.controlCenter === "bugged";
  }

  releaseObjectiveCards(game);
  game.objectives = [washingtonTarget()];
  if (setup.objective === "trial" || setup.objective === "all-trials") {
    const trial = atlantaTrial(game);
    if (setup.objective === "all-trials") {
      trial.title = "Disrupt both trials";
      trial.description = "Disrupt the trials in Atlanta and Mexico City together.";
      trial.trialCardIds.push(takeCard(game, "city:mexico-city"));
      trial.targetCities!.push("mexico-city");
      trial.trialRequireAll = true;
    }
    game.objectives.unshift(trial);
  }
  if (setup.objective === "bug" || setup.objective === "quarantine") {
    const bug = setup.objective === "bug";
    for (const city of pack.cities) {
      if (city.region !== "north-america") continue;
      const state = world.campaign.cities[city.id];
      if (bug) {
        state.controlCenter = city.id === "atlanta";
        state.bugged = false;
      } else {
        state.exposedIntensity = city.id === "atlanta" ? 2 : null;
      }
    }
    game.objectives.unshift({
      ...washingtonTarget("lab-atlanta"), region: "north-america", targetCities: undefined,
      title: bug ? "Bug the Control Center" : "Quarantine Atlanta",
      description: "Acquire with two active Allied teams in Atlanta.",
      kind: bug ? "bug-existing-control-center" : "quarantine-exposed",
    });
  }
  if (setup.objective === "europe" || setup.objective === "washington") game.objectives.push(europeTarget(game, "rome"));
  setSeatHand(world, "seat-1", setup.hand ?? [], [], setup.symptoms);
  setSeatHand(world, "seat-2", setup.otherHand ?? []);
  moveCityCardsToDiscard(world, setup.discard ?? []);
  setSeatActionTokens(world, { "seat-1": setup.tokens ?? 0 });
  setBoardSafehouses(world, setup.houses ?? ["washington"]);
  setBoardAgents(world, setup.agents ?? {});
  setBoardCubes(world, setup.cubes ?? {});
  setBoardIncidents(world, setup.incidents ?? {});
  setBoardPursuit(world, []);
  setBoardSatellites(world, setup.satellites ?? []);
  setBoardCheckpoints(world, setup.checkpoints ?? []);
  for (const team of Object.values(game.teams)) team.city = setup.teams?.[team.id] ?? null;
  return finishScenario("actions", world);
}

function dealCrowdedDecember(world: World, rendezvous: CityId) {
  const g = world.game!;
  const pool = g.seats.flatMap(seat => g.players[seat].hand.splice(0));
  for (const seat of g.seats) {
    enterCity(world, seat, seat === "seat-1" || seat === "seat-2" ? rendezvous : "novosibirsk", { by: "setup" });
  }
  // Four rounds of draws leave enough cards for the team already in play and four full hands.
  const turns = 4 * g.seats.length;
  g.turn += turns;
  for (const entry of g.log) if (entry.t === "turn") entry.turn = g.turn;
  for (let i = 0; i < turns * 2; i++) {
    const id = shiftPlayerDeckCard(g);
    if (!id) throw new Error("December deck exhausted before the rendezvous");
    const card = g.playerCards[id];
    if (card.kind === "city" || card.kind === "event") {
      pool.push(id);
    } else {
      g.playerDiscard.push(id);
      if (card.kind === "satellite") {
        g.satellites.push(card.region);
        g.supplies.satellites--;
      }
      if (card.kind === "escalation") {
        g.stats.escalations++;
        g.threatLevelIndex++;
      }
    }
  }

  // Exchange only ordinary cards. Keep the remaining piles, special positions and sealed target intact.
  const ordinary = (id: CardId) => ["city", "event"].includes(g.playerCards[id].kind);
  const remaining = g.playerDeck.filter(ordinary);
  pool.push(...remaining);
  function draw(match: (id: CardId) => boolean) {
    const index = pool.findIndex(match);
    if (index < 0) throw new Error("Missing card for the December rendezvous");
    return pool.splice(index, 1)[0]!;
  }
  function city(affiliation?: Affiliation) {
    return draw(id => {
      const card = g.playerCards[id];
      return card.kind === "city" && (!affiliation || pack.cityById[card.city].affiliation === affiliation);
    });
  }
  // Leave at least two possible LION'S TOOTH cities after the table rules out visible cards.
  const otherCenter = draw(id => {
    const card = g.playerCards[id];
    return card.kind === "city" && world.campaign.cities[card.city].controlCenter;
  });
  const lead = g.players["seat-1"].hand;
  lead.push(draw(id => id === `city:${rendezvous}`));
  for (let i = 0; i < 5; i++) {
    lead.push(city("allied"));
    g.playerDiscard.push(city("allied"));
  }
  if (lead.length < handLimit(world, "seat-1")) lead.push(city("neutral"));
  for (const seat of g.seats.slice(1)) {
    const hand = g.players[seat].hand;
    hand.push(draw(id => g.playerCards[id].kind === "event"));
    while (hand.length < handLimit(world, seat)) hand.push(city());
  }
  const spent = pool.length + 1 - remaining.length;
  if (spent < 0) throw new Error("Too few December draws to fill every hand");
  g.playerDiscard.push(...pool.splice(0, spent));
  const rest = shuffle(world.campaign.rng, [...pool, otherCenter]);
  g.playerDeck = g.playerDeck.map(id => ordinary(id) ? rest.shift()! : id);
}

function crowdedDecember(seed: number, players: Players, branch: "cia" | "sabik") {
  const names = ["Alexandra Montgomery", "Christopher Villeneuve", "Valentina Konstantinova", "Maximilian de la Croix"];
  const roster = players.map((p, i) => p.name === `Agent ${i + 1}` ? { ...p, name: names[i]! } : p);
  const start = createSeatedAtMonth(seed, roster, 12, { sabikChoice: branch === "cia" ? "decline" : "accept" });
  const c = start.campaign;
  // A Control Center may own the hidden card. Choose the meeting point using only public information.
  const rendezvous = c.cities["los-angeles"].controlCenter ? "toronto" : "los-angeles";
  c.funding = 8;
  c.cities[rendezvous].permanentSafehouse = true;
  c.cities.novosibirsk.permanentSafehouse = true;
  for (const color of PASSPORT_COLORS) c.wardrobe.operatives[color].fixed = true;
  configureAlias(start, "green", "allied", { occupation: "research-assistant" });
  c.passports.black.aliases.neutral.name = "Alexandra Marie van Rensselaer";
  c.passports.green.aliases.allied.name = "Dr. Christopher James Villeneuve";
  c.passports.pink.aliases.soviet.name = "Valentina Aleksandrovna Kuznetsova";
  c.passports.white.aliases.soviet.name = "Maksim Konstantinovich Vorontsov";
  // The automated October award can occupy one of the three slots needed for this kit.
  const kit = c.passports.black.aliases.neutral.assets;
  const goggles = kit.findIndex(a => a.id === "infrared-goggles");
  if (goggles >= 0) c.passports.pink.aliases.soviet.assets.push(...kit.splice(goggles, 1));
  attachAssetSafe(start, "black", "neutral", "visa-1", "novosibirsk");
  attachAssetSafe(start, "black", "neutral", "politician", rendezvous);
  attachAssetSafe(start, "black", "neutral", "spy-camera");
  const world = advanceToPlayingActions(start, roster, {
    "seat-1": "neutral", "seat-2": "allied", "seat-3": "soviet", "seat-4": "soviet",
  });
  setBoardCubes(world, { london: 2, moscow: 3, tokyo: 1 });
  setBoardAgents(world, { [rendezvous]: 2, "san-francisco": 3, atlanta: 2, london: 3, paris: 2,
    istanbul: 3, cairo: 2, moscow: 3, tokyo: 2, peking: 2, "sao-paulo": 3 });
  placeTeam(world, "allied-1", branch === "cia" ? rendezvous : "san-francisco");
  dealCrowdedDecember(world, rendezvous);
  return world;
}

const scenarios: PlaytestScenario[] = [
  {
    id: "clinic-planner",
    title: "Clinic Planner — Relocation and exchange",
    description: "Atlanta has three agents and a Shop Owner. Choose a Gunbrella count, trade two cards or pay Passive to relocate one of eight safehouses.",
    missionBrief: "Compare Shop Owner trades, both Neutralize counts and safehouse relocation costs. Try the Clinic Planner flight after building.",
    focusTargets: ["build-safehouse", "passive", "shop-owner-swap", "gunbrella", "clinic-planner-flight"],
    build: (seed, players) => {
      const w = actionExercise(seed, players, "clinic-planner", ["passive"]);
      w.game!.players["seat-1"].location = "atlanta";
      attachAssetSafe(w, "black", "allied", "shop-owner", "atlanta");
      attachAssetSafe(w, "black", "allied", "gunbrella");
      setBoardAgents(w, { atlanta: 3, toronto: 2 });
      setBoardSafehouses(w, ["washington", "new-york", "mexico-city", "london", "paris", "moscow", "tokyo", "sydney"]);
      setSeatHand(w, "seat-1", ["atlanta", "toronto", "london", "tokyo", "moscow", "mexico-city"]);
      moveCityCardsToDiscard(w, ["paris", "sydney", "washington"]);
      return w;
    },
  },
  {
    id: "cargo-pilot",
    title: "Cargo Pilot — Flights and passengers",
    description: "Take any of three teams from Atlanta. Reach neutral Mexico City by Visa, safehouse, road or flight and compare the Hesitant surcharge.",
    missionBrief: "Try different passenger lists and compare the costs of reaching Mexico City by each route. Compare other safehouse flights.",
    focusTargets: ["commercial-flight", "unrecorded-flight", "visa-move", "cargo-pilot-flight", "transport-crew", "hesitant"],
    build: (seed, players) => {
      const w = actionExercise(seed, players, "cargo-pilot", ["hesitant"]);
      w.game!.players["seat-1"].location = "atlanta";
      configureAlias(w, "black", "neutral", {
        specialization: "transport-crew", assets: [{ id: "visa-1", city: "mexico-city" }],
      });
      setBoardSafehouses(w, ["washington", "mexico-city", "tokyo", "london"]);
      setSeatHand(w, "seat-1", ["atlanta", "mexico-city", "tokyo", "london", "toronto"]);
      for (const team of ["allied-1", "neutral-1", "soviet-1"]) placeTeam(w, team, "atlanta");
      return w;
    },
  },
  {
    id: "hospital-administrator",
    title: "Hospital Administrator — Team and target",
    description: "Seven City cards in Algiers. Relocate an Allied team under Arrogant or identify the African target with Code Book and Evasive. One Incident token remains.",
    missionBrief: "Compare matching and extra card choices for Assemble Team and Identify Target City. Try all three Allied team relocations.",
    focusTargets: ["assemble-team", "arrogant", "identify-target-city", "code-book", "evasive"],
    build: (seed, players) => {
      const w = actionExercise(seed, players, "hospital-administrator", ["arrogant", "evasive"]);
      const g = w.game!;
      const target = g.objectives.find(o => o.kind === "unknown-city" && o.unknownRegion === "africa");
      if (!target?.hiddenCardId) throw new Error("Missing July target in Africa");
      returnCard(g, target.hiddenCardId);
      target.hiddenCardId = takeCard(g, "city:lagos");
      g.players["seat-1"].location = "algiers";
      attachAssetSafe(w, "black", "allied", "code-book");
      setBoardSafehouses(w, ["washington", "algiers"]);
      setSeatHand(w, "seat-1", ["algiers", "johannesburg", "london", "rome", "toronto", "cairo", "khartoum"]);
      placeTeam(w, "allied-1", "washington");
      placeTeam(w, "allied-2", "toronto");
      placeTeam(w, "allied-3", "london");
      placeTeam(w, "neutral-1", "tokyo");
      placeTeam(w, "neutral-2", "mexico-city");
      placeTeam(w, "neutral-3", "sao-paulo");
      placeTeam(w, "soviet-1", "moscow");
      placeTeam(w, "soviet-2", "kiev");
      placeTeam(w, "soviet-3", "peking");
      setBoardIncidents(w, { atlanta: 1, paris: 1, sydney: 1, bombay: 1, havana: 1, bogota: 1 });
      return w;
    },
  },
  {
    id: "prologue-sandbox",
    title: "Prologue — Training Mission & Rollback",
    description: "Month 0 Prologue with temporary aliases, 2 objectives, and non-permanent campaign rollback.",
    missionBrief:
      "CURIOSITY MISSION (Prologue): Play Month 0 cleanly! Try core actions (drive, fly, unrecorded flight, neutralize, share intel, build safehouse, identify target city, assemble team, drive team, acquire targets), test UNDO once during Do Actions, play your Event cards (including Counter-Intelligence during Escalation if held), and finish the Prologue to verify Coop's Notes and clean rollback.",
    focusTargets: [
      "drive",
      "commercial-flight",
      "unrecorded-flight",
      "neutralize-agent",
      "share-intel",
      "build-safehouse",
      "identify-target-city",
      "assemble-team",
      "drive-team",
      "acquire-targets",
      "campaign:undo",
    ],
    build: (seed, players) => createSeatedAtMonth(seed, players, 0),
  },

  {
    id: "january-core",
    title: "January — Core Mechanics, Allied Occupations, Starting Events & Upkeep",
    description: "Full Month 1 campaign start: create Allied aliases, Psych Q1-3, core actions, starting/Jan events, incidents, undo, upkeep & refund.",
    missionBrief:
      "CURIOSITY MISSION (January): Be curious and exercise EVERY core mechanic while playing to win!\n" +
      "- Create Allied aliases covering Medical Conference Coordinator, Hospital Administrator, Clinic Planner, and Research Assistant — USE each active player's occupation ability at least once (Coordinator 3-hop move, Hospital Admin 4-card team, Clinic Planner free safehouse + clinic-fly, Research Assistant give non-matching card)!\n" +
      "- Pick and PLAY the 5 starting Events (Airlift, A Holdover from the War, Counter-Intelligence right before Escalation Intensify, Cover of Darkness + drive to remove agents, Forecast).\n" +
      "- Test UNDO once during Do Actions (before a revealing action).\n" +
      "- During Upkeep (Spend Budget), buy a Permanent Safehouse, Counter-Surveillance, and an Asset, test REFUND once, then finalize your real upgrades!",
    focusTargets: [
      "medical-conference-coordinator",
      "hospital-administrator",
      "clinic-planner",
      "research-assistant",
      "airlift",
      "a-holdover-from-the-war",
      "counter-intelligence",
      "cover-of-darkness",
      "forecast",
      "campaign:undo",
      "campaign:refund",
      "campaign:upkeep-perm-safehouse",
      "campaign:upkeep-counter-surv",
      "campaign:upkeep-asset",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 1);
      // Unlock January events too so players can explore them right away alongside the starting 5 if funding allows
      w.campaign.funding = 6;
      return w;
    },
  },

  {
    id: "april-neutral-disease",
    title: "April — Neutral Aliases, Transport Crew, Disease/Symptoms, Restrictions & Door 14",
    description: "Month 4 with Box 0001+0007, Disease/Outbreaks/Symptoms, Neutral Occupations, Transport Crew carry (actions + events), Discretionary Budget, Restrictions, and Door 14 ready.",
    missionBrief:
      "CURIOSITY MISSION (April — Neutral, Disease & Restrictions):\n" +
      "- In setup.events, spend 1 Discretionary Budget box (`pick-events ... disc=1`) and include `one-quiet-night`, `diversion`, `airlift`, `weekend-rendezvous`, `bureaucratic-entanglements`, `encoded-messages`, `scramble-teams`, `extended-time`, `undocumented-actions`!\n" +
      "- Choose Neutral aliases (Aluminum Salesperson, Cargo Pilot, Electrician, Plastics Technician) and switch aliases (`change-alias`) to Allied to test `treat` + `spend-action-token`!\n" +
      "- Exercise Neutral abilities: Aluminum Salesperson (`aluminum-take`), Cargo Pilot (`cargo-pilot-flight`), Electrician (`identify-target-city` keeps region cards!), Plastics Technician (+1 Action token at start of turn), AND Transport Crew carrying teams on Drive, Commercial Flight, Visa, Airlift (`play:airlift-carry:...`), and Weekend Rendezvous (`play:weekend-rendezvous-carry:...`)!\n" +
      "- Exercise Disease/Symptoms: enter a city with Disease cubes to gain a Symptom, `treat`, `get-treatment`, and `disrupt-trial`!\n" +
      "- Exercise Restrictions (`oversight-required`, `erratic`, `too-cautious`, `passive`, `evasive`): observe/test them, ignore 2 restrictions in ONE turn using `help-from-sabik:...`, and remove one with `undocumented-actions`!\n" +
      "- Note: Funding is 10 — if Door 14 opens, decide as a team (open/blow-up/ignore)!",
    focusTargets: [
      "aluminum-salesperson",
      "cargo-pilot",
      "electrician",
      "plastics-technician",
      "treat",
      "transport-crew",
      "change-alias",
      "spend-action-token",
      "disrupt-trial",
      "get-treatment",
      "use-help-from-sabik",
      "campaign:discretionary-budget",
      "campaign:help-from-sabik-multi",
      "one-quiet-night",
      "diversion",
      "bureaucratic-entanglements",
      "encoded-messages",
      "weekend-rendezvous",
      "scramble-teams",
      "undocumented-actions",
      "extended-time",
      "event:airlift-carry",
      "event:weekend-rendezvous-carry",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 4);
      const c = w.campaign;
      c.funding = 9;
      c.discretionaryBudgetBoxesLeft = 3;
      c.helpFromSabikBoxesLeft = 3;
      for (const ev of [
        "bureaucratic-entanglements",
        "encoded-messages",
        "weekend-rendezvous",
        "scramble-teams",
        "diversion",
        "one-quiet-night",
        "undocumented-actions",
        "extended-time",
      ] as EventId[]) {
        unlockEvent(w, ev);
      }
      addCampaignRestriction(w, "oversight-required");
      addCampaignRestriction(w, "erratic");
      addCampaignRestriction(w, "too-cautious");
      addCampaignRestriction(w, "passive");
      addCampaignRestriction(w, "evasive");
      // Make sure each seated passport's Allied alias has helpful starting gear (Visa + Code Book + Shortwave Radio)
      attachAssetSafe(w, "black", "allied", "visa-1", "sao-paulo");
      attachAssetSafe(w, "green", "allied", "code-book", null);
      attachAssetSafe(w, "pink", "allied", "shortwave-radio", null);
      // Seed 1 exposed city outside South America with intensity 2 so Disease cubes, Symptoms, and Outbreaks appear naturally!
      if (!Object.values(c.cities).some((ct) => ct.exposedIntensity !== null && ct.exposedIntensity >= 2)) {
        c.cities.lagos.exposedIntensity = 2;
        c.infectionCards.push({ id: "inf-lagos-scenario", city: "lagos", startingIntensity: 2 });
      }
      c.cities.cairo.contaminated = true;
      return w;
    },
  },

  {
    id: "june-pursuit-satellites",
    title: "July — Pursuit, Checkpoints, Satellites, Sabik's Safehouse & Gear/Contacts",
    description: "Month 7 with Pursuit, Checkpoints, Satellites, Restrictions batch 2, and 18+ Contacts/Gear equipped across aliases.",
    missionBrief:
      "CURIOSITY MISSION (July — Pursuit, Satellites, Contacts, Gear & Restrictions Batch 2):\n" +
      "- Pick `border-security`, `trial-vaccine`, `spectrum-interference`, `counter-intelligence`, `airlift`, `forecast`, `diversion`, `undocumented-actions` in setup.events!\n" +
      "- Exercise EVERY equipped Contact & Gear across your Allied and Neutral aliases (use `change-alias` to switch between your two equipped aliases!):\n" +
      "  * Black: Allied=[shop-owner@washington, crime-boss@london, politician@paris], Neutral=[spy-camera, auth-424, tracking-device]\n" +
      "  * Green: Allied=[auth-715, auth-405, gunbrella], Neutral=[black-book, forged-papers, experimental-medicine]\n" +
      "  * Pink: Allied=[field-medic@madrid, cobbler@cairo, test-pilot@washington], Neutral=[dr-robert@moscow, army-doctor@east-berlin, visa-2@tokyo]\n" +
      "- Exercise Pursuit & Checkpoints: `create-checkpoint` (and relocate if needed), play `border-security`, block Pursuit spread with a Checkpoint AND an active Team, remove Pursuit tokens with an active Team!\n" +
      "- Exercise Satellites: when Satellites launch, test `disable-satellite`, `spectrum-interference`, and `test-pilot` (`test-pilot-remove-satellite`)!\n" +
      "- Exercise Restrictions batch 2 (`arrogant`, `hesitant`, `unpredictable`, `soft`, `callous`) — pay extra costs / probe blocks / remove with `undocumented-actions`!",
    focusTargets: [
      "create-checkpoint",
      "disable-satellite",
      "border-security",
      "trial-vaccine",
      "spectrum-interference",
      "shop-owner-swap",
      "crime-boss-remove",
      "politician-give",
      "spy-camera-draw",
      "auth-424-remove",
      "tracking-device-peek",
      "auth-715-clear",
      "auth-405-move-team",
      "gunbrella",
      "black-book-safehouse",
      "forged-papers",
      "experimental-medicine-treat",
      "field-medic-treat",
      "cobbler-convert",
      "test-pilot-remove-satellite",
      "dr-robert",
      "army-doctor",
      "visa-move",
      "arrogant",
      "hesitant",
      "unpredictable",
      "soft",
      "callous",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 7);
      const c = w.campaign;
      c.funding = 8;
      for (const ev of ["border-security", "trial-vaccine", "spectrum-interference"] as EventId[]) {
        unlockEvent(w, ev);
      }
      // Clear default restrictions and install batch 2 so agents exercise all 5
      c.restrictions = ["arrogant", "hesitant", "unpredictable", "soft", "callous"];
      c.helpFromSabikBoxesLeft = 3;
      // Ensure permanent safehouses in key cities + control center in Berlin for disable-satellite
      c.cities.london.permanentSafehouse = true;
      c.cities.paris.permanentSafehouse = true;
      c.cities["east-berlin"].controlCenter = true;
      c.cities.cairo.permanentSafehouse = true;
      c.cities.moscow.permanentSafehouse = true;
      // Clear existing random assets on seated passports and equip full distinct test kit (3 per alias!)
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.allied.assets = [];
        c.passports[color].aliases.neutral.assets = [];
      }
      attachAssetSafe(w, "black", "allied", "shop-owner", "washington");
      attachAssetSafe(w, "black", "allied", "crime-boss", "london");
      attachAssetSafe(w, "black", "allied", "politician", "paris");
      attachAssetSafe(w, "black", "neutral", "spy-camera", null);
      attachAssetSafe(w, "black", "neutral", "auth-424", null);
      attachAssetSafe(w, "black", "neutral", "tracking-device", null);

      attachAssetSafe(w, "green", "allied", "auth-715", null);
      attachAssetSafe(w, "green", "allied", "auth-405", null);
      attachAssetSafe(w, "green", "allied", "gunbrella", null);
      attachAssetSafe(w, "green", "neutral", "black-book", null);
      attachAssetSafe(w, "green", "neutral", "forged-papers", null);
      attachAssetSafe(w, "green", "neutral", "experimental-medicine", null);

      attachAssetSafe(w, "pink", "allied", "field-medic", "madrid");
      attachAssetSafe(w, "pink", "allied", "cobbler", "cairo");
      attachAssetSafe(w, "pink", "allied", "test-pilot", "washington");
      attachAssetSafe(w, "pink", "neutral", "dr-robert", "moscow");
      attachAssetSafe(w, "pink", "neutral", "army-doctor", "east-berlin");
      attachAssetSafe(w, "pink", "neutral", "visa-2", "tokyo");

      // Ensure at least 2 exposed cities exist so disease cubes & Trial Vaccine / Field Medic / Experimental Medicine can trigger!
      if (c.cities.madrid.exposedIntensity === null) {
        c.cities.madrid.exposedIntensity = 2;
        c.infectionCards.push({ id: "inf-madrid-scen", city: "madrid", startingIntensity: 2 });
      }
      if (c.cities.london.exposedIntensity === null) {
        c.cities.london.exposedIntensity = 2;
        c.infectionCards.push({ id: "inf-london-scen", city: "london", startingIntensity: 2 });
      }
      return w;
    },
  },

  {
    id: "august-soviet-liabilities",
    title: "August — Soviet Aliases, Sabik's HQ, Cover/Burn/Temp Alias & Liabilities Batch 1",
    description: "Month 8 with Box 0002 Soviet occupations, Deep Cover, Sabik's HQ, Cover Mitigation (Suitcase + Collective Manager), Burned/Temp Alias, Deployment Report, Psych Eval 3, and Liabilities batch 1.",
    missionBrief:
      "CURIOSITY MISSION (August — Soviet Aliases, Sabik's HQ, Cover/Burn & Liabilities Batch 1):\n" +
      "- Create Soviet aliases (Red Army Doctor, First Assistant, Street Cleaner, Collective Manager) and USE ALL 4 abilities:\n" +
      "  * Red Army Doctor: enter a Soviet city while holding a Symptom card to cure it!\n" +
      "  * First Assistant: draw a Soviet City card from Player discard (`first-assistant:...`)!\n" +
      "  * Street Cleaner: enter a Soviet city with agents to wipe them!\n" +
      "  * Collective Manager: mitigate cover loss (`cover:cm:...`) when scratching cover!\n" +
      "  * Deep Cover specialization: `neutralize` in a city with 2+ agents to clear all!\n" +
      "- Infiltrate Sabik's HQ in Leningrad (visit Entrance, Office, Security [cover scratch!], and Secret Annex)!\n" +
      "- Test Suitcase Full of Money (`cover:suitcase`), let one alias scratch through `empty`, `discard`, `liability` (choose a new Liability!), AND `burned` -> evacuate to Washington -> pick a Temporary Alias (`pick-temp-alias`)!\n" +
      "- Test Liabilities on your aliases: end turns in Soviet cities for `followed-soviet` / `hassled-soviet`, trigger `monitored-soviet` / `recognized-region` / `incautious`, and probe blocking liabilities (`authorities-watching`, `cipher-decoded`, `tracked`, `airports-alerted-soviet`, `symptomatic`, `suspected-identify`, `watch-list`)!",
    focusTargets: [
      "red-army-doctor",
      "first-assistant",
      "street-cleaner",
      "collective-manager",
      "deep-cover",
      "suitcase-full-of-money",
      "sabik-hq",
      "hq-entrance",
      "hq-office",
      "hq-security",
      "hq-secret-annex",
      "cover:burned",
      "cover:temp-alias-picked",
      "deployment-report",
      "campaign:psych-3",
      "followed-soviet",
      "hassled-soviet",
      "monitored-soviet",
      "incautious",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 8);
      const c = w.campaign;
      c.funding = 7;
      c.cities.leningrad.surveillance = 2;
      c.cities.moscow.surveillance = 2;
      c.cities.washington.surveillance = 1;
      // Put Suitcase on green/allied & green/neutral so players can test Suitcase mitigation
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.allied.assets = [];
        c.passports[color].aliases.allied.liabilities = [];
        c.passports[color].aliases.neutral.assets = [];
        c.passports[color].aliases.neutral.liabilities = [];
      }
      attachAssetSafe(w, "green", "allied", "suitcase-full-of-money", null);
      attachAssetSafe(w, "green", "neutral", "suitcase-full-of-money", null);
      // Set black/allied cover track so 4 scratches hit empty -> discard -> liability -> burned!
      const bAllied = c.passports.black.aliases.allied;
      bAllied.coverTrack = ["empty", "discard", "liability", "burned", "empty", "empty", "empty", "empty", "empty", "empty"];
      // Attach Liabilities batch 1 onto allied & neutral aliases
      attachLiabilitySafe(w, "black", "allied", "followed-allied", null);
      attachLiabilitySafe(w, "black", "allied", "hassled-allied", null);
      attachLiabilitySafe(w, "black", "neutral", "authorities-watching", null);
      attachLiabilitySafe(w, "black", "neutral", "cipher-decoded", "europe");

      attachLiabilitySafe(w, "green", "allied", "watch-list", null);
      attachLiabilitySafe(w, "green", "allied", "tracked", "europe");
      attachLiabilitySafe(w, "green", "neutral", "followed-neutral", null);
      attachLiabilitySafe(w, "green", "neutral", "hassled-neutral", null);

      attachLiabilitySafe(w, "pink", "allied", "incautious", null);
      attachLiabilitySafe(w, "pink", "allied", "recognized-region", "europe");
      attachLiabilitySafe(w, "pink", "neutral", "suspected-identify", null);
      attachLiabilitySafe(w, "pink", "neutral", "airports-alerted-neutral", null);
      return w;
    },
  },

  {
    id: "september-pearl-relapse",
    title: "September — PEARL Compound Full Exploration, Chronic/Relapse & Liabilities Batch 2",
    description: "Month 9 with Box 0003 PEARL Compound, Decryption Book, Portable Computing Device, Infrared Goggles, Unapproved Supplements, Relapse, and Liabilities batch 2.",
    missionBrief:
      "CURIOSITY MISSION (September — PEARL Compound, Rule R, Relapse & Liabilities Batch 2):\n" +
      "- Pick `decryption-book`, `extended-time`, `airlift`, `one-quiet-night`, `forecast`, `trial-vaccine`, `spectrum-interference`, `weekend-rendezvous`!\n" +
      "- Infiltrate PEARL Compound (Novosibirsk) using Soviet aliases! Open as many PEARL Doors (1–14) & Rooms as possible:\n" +
      "  * Loading Dock (take a trial card -> Debrief 105 + Chronic Infection!)\n" +
      "  * Control Room (discard matching region card to destroy a Satellite permanently!)\n" +
      "  * Courtyard (scratch 1 cover -> +2 Action tokens), Monitoring Room (reveal 2 tokens), Records Room (complete Obj 2!), Archives (draw 1 City card from discard), Holding Cells (remove 2 agents anywhere), Medical Ward (return all Symptoms!), Director's Office (scratch 1 cover -> draw 2 City cards from discard), Access Panel (swap 2 faceup tokens!), Greenhouse (Mop-Up 2 cover + Get Out!).\n" +
      "- Use `decryption-book`, `portable-computing-device` (±1 keypad on infiltrate!), Rule R multi-symbol single-card matching, `infrared-goggles` (enter/exit +2 Action tokens!), and `unapproved-supplements` (remove cube from adjacent city)!\n" +
      "- Note: `relapse-09-11` is armed with Chronic Infection so observe Relapse when drawn!",
    focusTargets: [
      "pearl",
      "decryption-book",
      "portable-computing-device",
      "infrared-goggles",
      "unapproved-supplements-treat",
      "infiltration:rule-r-multi-symbol",
      "infiltration:loading-dock-105",
      "infiltration:mop-up-exit",
      "infiltration:get-out",
      "infiltration:cover-before-reward",
      "disease:chronic-infection",
      "disease:relapse",
      "satellite:destroyed",
      "pearl-loading-dock",
      "pearl-control-room",
      "pearl-courtyard",
      "pearl-monitoring-room",
      "pearl-records-room",
      "pearl-archives",
      "pearl-holding-cells",
      "pearl-medical-ward",
      "pearl-directors-office",
      "pearl-access-panel",
      "pearl-greenhouse",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 9);
      const c = w.campaign;
      c.funding = 8;
      unlockEvent(w, "decryption-book");
      c.cities.novosibirsk.permanentSafehouse = true;
      c.cities.novosibirsk.surveillance = 0;
      c.cities.moscow.exposedIntensity = 2;
      if (!c.infectionCards.some((x) => x.city === "moscow")) {
        c.infectionCards.push({ id: "inf-moscow-scen9", city: "moscow", startingIntensity: 2 });
      }
      // Equip Soviet aliases with PEARL & late-game gear
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.allied.liabilities = [];
        c.passports[color].aliases.soviet.assets = [];
        c.passports[color].aliases.soviet.liabilities = [];
      }
      attachAssetSafe(w, "black", "soviet", "portable-computing-device", null);
      attachAssetSafe(w, "black", "soviet", "infrared-goggles", null);
      attachAssetSafe(w, "black", "soviet", "suitcase-full-of-money", null);

      attachAssetSafe(w, "green", "soviet", "unapproved-supplements", null);
      attachAssetSafe(w, "green", "soviet", "visa-3", "novosibirsk");
      attachAssetSafe(w, "green", "soviet", "prescription-pills", null);

      attachAssetSafe(w, "pink", "soviet", "portable-computing-device", null);
      attachAssetSafe(w, "pink", "soviet", "visa-4", "novosibirsk");

      // Attach Liabilities batch 2 across Soviet & Allied aliases (keeping PEARL exploration playable!)
      attachLiabilitySafe(w, "black", "soviet", "followed-soviet", null);
      attachLiabilitySafe(w, "black", "soviet", "monitored-soviet", null);
      attachLiabilitySafe(w, "green", "soviet", "hassled-soviet", null);
      attachLiabilitySafe(w, "green", "soviet", "bad-cover-story", null);
      attachLiabilitySafe(w, "pink", "soviet", "marginalized", null);
      attachLiabilitySafe(w, "pink", "soviet", "careless", null);

      attachLiabilitySafe(w, "black", "allied", "airports-alerted-allied", null);
      attachLiabilitySafe(w, "black", "allied", "monitored-allied", null);
      attachLiabilitySafe(w, "green", "allied", "symptomatic", null);
      attachLiabilitySafe(w, "green", "allied", "suspected-allied-team", null);
      attachLiabilitySafe(w, "pink", "allied", "airports-alerted-soviet", null);
      attachLiabilitySafe(w, "pink", "allied", "monitored-neutral", null);

      return w;
    },
  },

  {
    id: "november-sabik-langley",
    title: "November (Sabik Branch) — Accept Sabik's Offer, Box 0005, Langley + PEARL Hatchways/Tunnels",
    description: "Month 11 starting at Sabik's Offer -> Accept (Box 0005) -> BOTH PEARL & Langley in play simultaneously, Rule U/S Hatchways & Tunnels, Langley Briefing/Armory/Cold Storage, Prescription Pills, Door 14 ignored->resolve.",
    missionBrief:
      "CURIOSITY MISSION (November Sabik Branch — Box 0005, Langley & PEARL Tunnels):\n" +
      "- IMPORTANT: When prompted for Sabik's Offer (`sabik-offer`), CHOOSE `sabik-offer:accept` to open Safe Deposit Box 0005 and switch to the sealed Sabik Legacy deck!\n" +
      "- Note: Door 14 briefcase is waiting in 'ignored' state in the lobby — resolve it (`resolve-door14:open` or `resolve-door14:blow-up`) before starting or in upkeep!\n" +
      "- Resolve Sabik's November setup bonuses (reveal 4 PEARL tokens + place 1 free Checkpoint)!\n" +
      "- Infiltrate BOTH sites:\n" +
      "  * LANGLEY (Washington, Allied alias): visit Entrance, Briefing Room (scratch 2 cover -> take reserve Event!), Armory (free Asset to Allied alias!), Cold Storage (complete Recover COdA Sample!).\n" +
      "  * PEARL COMPOUND (Novosibirsk, Soviet alias): UNLOCK HATCHWAYS (`unlock-hatchway:...`, keypad sum >= 10), infiltrate THROUGH A TUNNEL (Rule S, 1 City card!), visit Manufacturing Facility & Clinical Trial Room!\n" +
      "- Also test Prescription Pills (hold 8 cards on an alias with `prescription-pills`, then `change-alias` to trigger hand-limit discard down to 7!).",
    focusTargets: [
      "sabik-offer",
      "campaign:branch-sabik",
      "campaign:door14-ignore-resolve",
      "reveal-pearl-tokens",
      "place-free-checkpoint",
      "langley",
      "lg-entrance",
      "lg-briefing-room",
      "lg-armory",
      "lg-cold-storage",
      "unlock-hatchway",
      "pearl-manufacturing-facility",
      "pearl-clinical-trial-room",
      "prescription-pills",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 11);
      const c = w.campaign;
      c.funding = 8;
      // Arm Relapse from prior September Chronic Infection so November can draw & resolve Relapse!
      c.relapseInDeck = true;
      c.passports.black.chronicInfections = 1;
      // Stage Door 14 in 'ignored' state so players can test RESOLVE_DOOR_14!
      c.door14State = "ignored";
      if (!c.openedDoors.includes("14")) c.openedDoors.push("14");
      c.openedDoors = c.openedDoors.filter((d) => d !== "19" && d !== "24");
      // Ensure Rule U + Tunnels are ready (Door 42) so players can unlock hatchways in PEARL!
      if (!c.rules.includes("U")) c.rules.push("U");
      if (!c.rules.includes("S")) c.rules.push("S");
      if (!c.openedDoors.includes("42")) c.openedDoors.push("42");
      c.availableTunnels = Math.max(c.availableTunnels, 5);
      c.passports.black.aliases.allied.assets = [];
      attachAssetSafe(w, "black", "allied", "prescription-pills", null);
      attachAssetSafe(w, "black", "allied", "infrared-goggles", null);
      c.passports.green.aliases.soviet.assets = [];
      attachAssetSafe(w, "green", "soviet", "portable-computing-device", null);
      attachAssetSafe(w, "green", "soviet", "visa-5", "novosibirsk");
      return w;
    },
  },

  {
    id: "december-cia-endgame",
    title: "December (CIA Branch) — Door 41 Override, PEARL Lab, December Choice & Annual Review",
    description: "Month 12 on the CIA branch with Door 41 Records Room override, PEARL Laboratory Steal Genome, Stop LION'S TOOTH, Track Down Sabik -> December Choice (a/b), CIA Ending & Annual Review.",
    missionBrief:
      "CURIOSITY MISSION (December CIA Endgame):\n" +
      "- Play the December finale on the CIA branch!\n" +
      "- Enter PEARL Compound (Novosibirsk) with a Soviet alias: visit Records Room to trigger DOOR 41 OVERRIDE (revealing Stop Operation LION'S TOOTH target!), unlock hatchways/tunnels to reach PEARL Laboratory (`pearl-laboratory`), and steal the MEDUSA Genome!\n" +
      "- Track Down Sabik and complete December's objectives -> resolve the December Choice (`december-choice:a` or `b`), read the CIA Ending debriefs, and verify the itemized Annual Review Final Score!",
    focusTargets: [
      "pearl-laboratory",
      "infiltration:door41-override",
      "december-choice",
      "campaign:branch-cia",
      "campaign:annual-review",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 12, { sabikChoice: "decline" });
      const c = w.campaign;
      c.funding = 8;
      c.cities.novosibirsk.permanentSafehouse = true;
      return w;
    },
  },

  {
    id: "december-sabik-endgame",
    title: "December (Sabik Branch) — Confront Cooper, Sabik Ending & Annual Review",
    description: "Month 12 on the Sabik branch: Steal MEDUSA Genome, Stop LION'S TOOTH, Confront Cooper -> December Choice (a/b), Sabik Ending & Annual Review.",
    missionBrief:
      "CURIOSITY MISSION (December Sabik Endgame):\n" +
      "- Play the December finale on the SABIK branch!\n" +
      "- Complete Steal MEDUSA Genome (PEARL Laboratory), Stop Operation LION'S TOOTH, and Confront Cooper -> resolve the Sabik December Choice (`december-choice:a` or `b`), read the Sabik Ending debriefs, and verify the itemized Annual Review Final Score!",
    focusTargets: [
      "pearl-laboratory",
      "december-choice",
      "campaign:branch-sabik",
      "campaign:annual-review",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 12, { sabikChoice: "accept" });
      const c = w.campaign;
      c.funding = 8;
      c.cities.novosibirsk.permanentSafehouse = true;
      return w;
    },
  },

  {
    id: "december-cia-crowded",
    title: "December · CIA — Pursuit at San Francisco",
    seats: [4],
    description: "Four full hands. Carry the Allied team to the last Pursuit token or fly to PEARL.",
    missionBrief: "Compare driving the team with carrying it to San Francisco. Try exchanging intel with the Research Assistant and check the Visa and Spy Camera before committing.",
    focusTargets: ["drive-team", "share-intel", "visa-move", "politician-give"],
    build: (seed, players) => crowdedDecember(seed, players, "cia"),
  },

  {
    id: "december-sabik-crowded",
    title: "December · Sabik — A second team for Cooper",
    seats: [4],
    description: "Four full hands. Choose five Allied cards for a second team and bring it to San Francisco.",
    missionBrief: "Check why Cooper needs another team. Compare the local card as flight fare, shared intel or payment for assembly, then move the second team and acquire the target.",
    focusTargets: ["assemble-team", "drive-team", "acquire-targets", "unrecorded-flight"],
    build: (seed, players) => crowdedDecember(seed, players, "sabik"),
  },

  {
    id: "june-sabik-safehouse",
    title: "June — Sabik's Safehouse, Psych Eval 2, Quarantine Exposed & Bug Control Center",
    description: "Month 6 with Box 0006 Sabik's Safehouse (all 3 rooms), Psych Q8-9 & Psych Eval 2, Disrupt Trial (Debrief 206 return-symptom), and replacement objectives.",
    missionBrief:
      "CURIOSITY MISSION (June — Sabik's Safehouse & Psych Eval 2):\n" +
      "- Answer Psych Q8-9 to trigger Psych Eval 2!\n" +
      "- Infiltrate Sabik's Safehouse in Mexico City (visit Entrance, Front Room [Mop Up cover scratch!], and Basement -> complete Obj 2 -> Debrief 104 + Ops 79)!\n" +
      "- Disrupt the June trial to trigger Debrief 206 (`choose-return-symptom` — test returning a Symptom card or skipping!) and verify Exposed city creation (intensity 1)!\n" +
      "- Also test Door 14 blow-up (`door14:blow-up` -> Door 24 `place-counter-surveillance`) if Funding hits >10!",
    focusTargets: [
      "sabik-safehouse",
      "ss-entrance",
      "ss-front-room",
      "ss-basement",
      "campaign:psych-2",
      "choose-return-symptom",
      "infiltration:mop-up-exit",
      "infiltration:get-out",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 6);
      const c = w.campaign;
      c.funding = 8;
      c.cities["mexico-city"].permanentSafehouse = true;
      c.cities["mexico-city"].surveillance = 0;
      c.cities.washington.surveillance = 0;
      return w;
    },
  },

  {
    id: "lab-kit-occupations-events",
    seats: [3, 4],
    title: "Lab 1 — All Remaining Actions, Occupations, Assets, Events & Callous",
    description: "Staged in playing.actions with all remaining untested Actions, Occupations, Assets, Events (scramble-teams, border-security, weekend-rendezvous+carry), Callous restriction, and Checkpoint relocation.",
    missionBrief:
      "MECHANICS LAB 1 (Kit, Occupations, Events & Callous — complete EVERY checklist item in 2–3 turns, then acquire `lab-obj-win` in Washington!):\n" +
      "- MAYA (seat-1, Neutral in Washington — Electrician + Transport Crew + Shop Owner@washington + Shortwave Radio + Forged Papers):\n" +
      "  1. Play `play:weekend-rendezvous:atlanta:seat-1:carry=allied-1` (carries `allied-1` during your own turn -> tests `event:weekend-rendezvous-carry`!), OR first use `shop-owner` in Washington! ORDER:\n" +
      "     a) In Washington: run `shop-owner:...` (discard 2 City cards, take 1 City card from discard) — tests `shop-owner-swap`!\n" +
      "     b) In Washington: run `identify:lab-obj-uk` (Washington is North America, target is Europe — tests BOTH `electrician` AND `shortwave-radio`!).\n" +
      "     c) Play `play:scramble-teams:allied-1=atlanta` (tests `scramble-teams`!) and `play:border-security` (all 12 checkpoints are already placed so placing 1 relocates an existing checkpoint -> tests `border-security` event+decision AND `checkpoint:relocated`!).\n" +
      "     d) Play `play:weekend-rendezvous:atlanta:seat-1:carry=neutral-1` (move Maya + `neutral-1` from Washington to Atlanta during your turn -> tests `event:weekend-rendezvous-carry`!).\n" +
      "     e) Fly to Moscow with `fly:moscow` (tests `forged-papers` Commercial Flight to Soviet city!).\n" +
      "- DEVON (seat-2, Neutral in Washington — Plastics Technician + Dr. Robert@moscow + Auth 715 + Test Pilot@washington; Allied alias has Politician@atlanta + Cobbler@atlanta + Unapproved Supplements):\n" +
      "  1. Beginning your turn in Washington AUTOMATICALLY triggers `plastics-technician` (+1 token) and starting a later turn in Moscow triggers `dr-robert` (+2 tokens)!\n" +
      "  2. In Washington (bugged Control Center, NA Satellite active): run `disable-satellite`, `test-pilot:europe` (removes Europe Satellite!), and `auth-715:atlanta` (Atlanta has active team `allied-1` + 2 agents -> clears agents!).\n" +
      "  3. Run `change-alias:allied`, drive to `atlanta`, then run `unapproved-supplements:washington` (Washington has 1 disease cube!), `politician:seat-3:<anyCityCard>`, and `cobbler:allied-1:<3 neutral cards>` (converts `allied-1` in Atlanta into a Neutral team!).\n" +
      "- SORA (seat-3, Soviet in Atlanta — Collective Manager + Gunbrella + Army Doctor@toronto + Auth 405; starts with 1 Symptom card; Restriction `callous` is ACTIVE!):\n" +
      "  1. First, while in Atlanta (NO safehouse, `callous` active!), ATTEMPT `drive-team:neutral-1:washington` (or `drive-team:allied-1:washington`) to prove `callous` rejects non-safehouse team driving, then run `help-from-sabik:callous` to ignore it!\n" +
      "  2. In Atlanta (surv=1, no safehouse): at the START of Sora's turn, choose `cover:collective-manager` on the cover-mitigation prompt!\n" +
      "  3. In Atlanta (has 2+ agents): run `neutralize` (removes 2 agents via `gunbrella` or all with Deep Cover!).\n" +
      "  4. Run `auth-405:<team>:<cityCard>` to move a team to a City card's city!\n" +
      "  5. Drive to `toronto` (`army-doctor@toronto` automatically returns Sora's Symptom card!).\n" +
      "- FINISH: Once EVERY item above has executed, drive/move an Allied team into `washington` (or assemble/acquire) and run `acquire:lab-obj-win` to win cleanly!",
    focusTargets: [
      "disable-satellite",
      "shop-owner-swap",
      "politician-give",
      "cobbler-convert",
      "test-pilot-remove-satellite",
      "auth-715-clear",
      "auth-405-move-team",
      "unapproved-supplements-treat",
      "scramble-teams",
      "border-security",
      "electrician",
      "plastics-technician",
      "collective-manager",
      "shop-owner",
      "politician",
      "auth-715",
      "auth-405",
      "gunbrella",
      "dr-robert",
      "army-doctor",
      "forged-papers",
      "shortwave-radio",
      "cobbler",
      "unapproved-supplements",
      "test-pilot",
      "callous",
      "event:weekend-rendezvous-carry",
      "satellite:removed-test-pilot",
      "checkpoint:relocated",
    ],
    build: (seed, players) => {
      const base = createSeatedAtMonth(seed, players, 11);
      const w = advanceToPlayingActions(base, players, {
        "seat-1": "neutral",
        "seat-2": "neutral",
        "seat-3": "soviet",
      });
      const c = w.campaign;
      const g = w.game!;
      c.helpFromSabikBoxesLeft = 4;
      c.cities.washington.controlCenter = true;
      c.cities.washington.bugged = true;
      c.cities.atlanta.surveillance = 1;
      c.cities.atlanta.permanentSafehouse = false;

      configureAlias(w, "black", "neutral", {
        occupation: "electrician",
        specialization: "transport-crew",
        assets: [
          { id: "shop-owner", city: "washington" },
          { id: "shortwave-radio" },
          { id: "forged-papers" },
        ],
        liabilities: [],
      });
      configureAlias(w, "green", "neutral", {
        occupation: "plastics-technician",
        specialization: "transport-crew",
        assets: [
          { id: "dr-robert", city: "moscow" },
          { id: "auth-715" },
          { id: "test-pilot", city: "washington" },
        ],
        liabilities: [],
      });
      configureAlias(w, "green", "allied", {
        specialization: "treat",
        assets: [
          { id: "politician", city: "atlanta" },
          { id: "cobbler", city: "atlanta" },
          { id: "unapproved-supplements" },
        ],
        liabilities: [],
      });
      configureAlias(w, "pink", "soviet", {
        occupation: "collective-manager",
        specialization: "deep-cover",
        assets: [
          { id: "gunbrella" },
          { id: "army-doctor", city: "toronto" },
          { id: "auth-405" },
        ],
        liabilities: [],
      });

      g.activeRestrictions = ["callous"];
      g.players["seat-1"].location = "washington";
      g.players["seat-2"].location = "washington";
      g.players["seat-3"].location = "atlanta";
      setSeatActionTokens(w, { "seat-1": 3, "seat-2": 3, "seat-3": 3 });
      setBoardSafehouses(w, ["washington"]);
      setBoardAgents(w, { atlanta: 2, toronto: 2 });
      setBoardCubes(w, { washington: 2 });
      setBoardSatellites(w, ["north-america", "europe"]);
      setBoardIncidents(w, {});
      setBoardPursuit(w, []);
      // Fill all 12 checkpoint tokens so Border Security triggers checkpoint:relocated!
      setBoardCheckpoints(w, [
        ["london", "paris"],
        ["paris", "madrid"],
        ["madrid", "algiers"],
        ["algiers", "rome"],
        ["rome", "istanbul"],
        ["istanbul", "cairo"],
        ["cairo", "riyadh"],
        ["riyadh", "karachi"],
        ["karachi", "bombay"],
        ["bombay", "calcutta"],
        ["calcutta", "bangkok"],
        ["bangkok", "jakarta"],
      ]);

      placeTeam(w, "allied-1", "washington");
      placeTeam(w, "allied-2", "washington");
      placeTeam(w, "neutral-1", "washington");
      placeTeam(w, "neutral-2", null);
      placeTeam(w, "soviet-1", null);
      placeTeam(w, "soviet-2", null);

      releaseObjectiveCards(g);
      g.objectives = [europeTarget(g, "paris"), washingtonTarget("lab-obj-win")];

      moveCityCardsToDiscard(w, ["kiev", "prague"]);
      setSeatHand(
        w,
        "seat-1",
        ["london", "madrid", "rome", "moscow"],
        ["scramble-teams", "border-security", "weekend-rendezvous"],
      );
      setSeatHand(w, "seat-2", ["tokyo", "osaka", "manila", "jakarta", "cairo"]);
      setSeatHand(w, "seat-3", ["washington", "new-york", "toronto", "sao-paulo"], [], 1);

      return w;
    },
  },

  {
    id: "lab-rooms-and-cia-endgame",
    seats: [3, 4],
    title: "Lab 2 — All Remaining Infiltration Rooms, PEARL Doors 5/9/10/12/13/14, Tunnels & CIA December Endgame",
    description: "Month 12 CIA branch with all 4 Infiltration sites active, uniform easy tokens, full tunnels, Door 41 override, Control Room satellite destruction, Mop Up scratch, December Choice & Annual Review.",
    missionBrief:
      "MECHANICS LAB 2 (All Remaining Rooms, PEARL Doors 5/9/10/12/13/14, Tunnels p-h1/p-h2/p-h4/p-h5 & CIA December Endgame!):\n" +
      "Every security token on all 4 sites is uniform (matches a single card in your hand!), so you can walk rapidly with Action tokens!\n" +
      "- MAYA (seat-1, Soviet in Novosibirsk, 3 Action tokens + Extended Time):\n" +
      "  1. Enter PEARL (`enter-infiltration:pearl`) -> `pearl-gatehouse` -> **`unlock-hatchway:p-h1:...`** -> `pearl-loading-dock` -> `pearl-barracks` -> **`unlock-hatchway:p-h2:...`** -> `pearl-control-room` (Door 5! Discard a Europe card to DESTROY the Europe Satellite!) -> `pearl-medical-ward` (Door 10!) -> **`unlock-hatchway:p-h4:...`** -> `pearl-laboratory` (Door 14!) -> **`complete-infiltration:dec-1`** (Steal MEDUSA Genome — opens Door 41 and returns you to Novosibirsk!).\n" +
      "- DEVON (seat-2, Soviet in Novosibirsk, 3 Action tokens):\n" +
      "  1. Enter PEARL (`enter-infiltration:pearl`) -> `pearl-gatehouse` -> `pearl-loading-dock` -> `pearl-records-room` (AFTER Maya completes `dec-1`, entering Records Room triggers **DOOR 41 OVERRIDE** revealing LION'S TOOTH!) -> `pearl-monitoring-room` -> `pearl-archives` (via `p-h3` tunnel — pick 1 card from discard!) -> `pearl-clinical-trial-room` (Door 12!) -> `pearl-manufacturing-facility` (+1 Action token!) -> back to `pearl-clinical-trial-room` -> `pearl-greenhouse` (Door 13!) -> **`unlock-hatchway:p-h5:...`** -> `pearl-holding-cells` (Door 9!) -> `pearl-directors-office` (Door 10! Scratch 1 cover to draw 2 cards from discard!) -> back to `pearl-greenhouse` and run **`end-actions`** while inside Greenhouse (triggers **`infiltration:mop-up-exit`** Mop Up 2-cover scratch!).\n" +
      "- SORA (seat-3, starts Allied in Washington -> Neutral Mexico City -> Soviet/Neutral Istanbul, 3 Action tokens):\n" +
      "  1. In Washington (Allied, bugged Control Center with North America Satellite active!): FIRST run **`disable-satellite`** (disables NA Satellite!), THEN `enter-infiltration:langley` -> `lg-armory` (take a free Asset!) -> `lg-entrance` -> `exit-infiltration`.\n" +
      "  2. Run `change-alias:neutral` -> `visa:visa-1` (Mexico City) -> `enter-infiltration:sabik-safehouse` (`ss-entrance`) -> `ss-front-room` -> `ss-basement` -> back to `ss-entrance` -> `exit-infiltration`.\n" +
      "  3. Run `visa:visa-2` (Istanbul) -> `enter-infiltration:sabik-hq` -> `hq-office` -> `hq-entrance` -> `exit-infiltration`.\n" +
      "- ENDGAME: After ALL 14 rooms, Doors 5/9/10/12/13/14, and Tunnels p-h1/p-h2/p-h4/p-h5 are visited, finish December's remaining objectives (`dec-2` Stop LION'S TOOTH by moving the team to its revealed target city & acquiring, and `dec-3` Capture Sabik by removing the 1 Pursuit token in New York with `allied-1` -> triggers `december-choice`!) to complete the CIA Ending & Annual Review!",
    focusTargets: [
      "sabik-safehouse",
      "ss-entrance",
      "ss-front-room",
      "ss-basement",
      "hq-office",
      "lg-armory",
      "pearl-control-room",
      "pearl-archives",
      "pearl-holding-cells",
      "pearl-medical-ward",
      "pearl-directors-office",
      "pearl-manufacturing-facility",
      "pearl-clinical-trial-room",
      "pearl-greenhouse",
      "pearl-laboratory",
      "satellite:destroyed",
      "infiltration:mop-up-exit",
      "infiltration:door41-override",
      "december-choice",
      "campaign:branch-cia",
      "campaign:annual-review",
    ],
    build: (seed, players) => {
      const base = createSeatedAtMonth(seed, players, 12, { sabikChoice: "decline" });
      base.campaign.pearlOpenedDoors = [1, 2, 3, 4, 6, 7, 8, 11];
      base.campaign.pearlTunnels = ["p-h3"];
      base.campaign.availableTunnels = 4;
      base.campaign.pearlDoor41Placed = false;
      base.campaign.cities.novosibirsk.permanentSafehouse = true;
      base.campaign.cities.novosibirsk.surveillance = 0;
      base.campaign.cities.washington.controlCenter = true;
      base.campaign.cities.washington.bugged = true;
      const w = advanceToPlayingActions(base, players, {
        "seat-1": "soviet",
        "seat-2": "soviet",
        "seat-3": "allied",
      });
      const g = w.game!;

      configureAlias(w, "black", "soviet", {
        occupation: "street-cleaner",
        specialization: "deep-cover",
        assets: [{ id: "infrared-goggles" }, { id: "portable-computing-device" }],
        liabilities: [],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "green", "soviet", {
        occupation: "first-assistant",
        specialization: "deep-cover",
        assets: [{ id: "infrared-goggles" }, { id: "portable-computing-device" }],
        liabilities: [],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "pink", "allied", {
        occupation: "medical-conference-coordinator",
        specialization: "treat",
        assets: [{ id: "infrared-goggles" }],
        liabilities: [],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "pink", "neutral", {
        occupation: "cargo-pilot",
        specialization: "transport-crew",
        assets: [
          { id: "visa-1", city: "mexico-city" },
          { id: "visa-2", city: "istanbul" },
        ],
        liabilities: [],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });

      g.players["seat-1"].location = "novosibirsk";
      g.players["seat-2"].location = "novosibirsk";
      g.players["seat-3"].location = "washington";
      setSeatActionTokens(w, { "seat-1": 3, "seat-2": 3, "seat-3": 3 });
      setBoardSafehouses(w, ["washington", "novosibirsk", "mexico-city", "istanbul"]);
      setBoardAgents(w, {});
      setBoardCubes(w, {});
      setBoardSatellites(w, ["north-america", "europe"]);
      setBoardIncidents(w, {});
      setBoardPursuit(w, ["new-york"]);
      placeTeam(w, "allied-1", "washington");
      placeTeam(w, "soviet-1", "novosibirsk");
      placeTeam(w, "neutral-1", "mexico-city");

      // Activate all 4 infiltration sites with uniform easy security tokens
      g.infiltrationSites.pearl = buildUniformSite("pearl", { kind: "affiliation", affiliation: "soviet" });
      g.infiltrationSites.langley = buildUniformSite("langley", { kind: "affiliation", affiliation: "allied" });
      g.infiltrationSites["sabik-safehouse"] = buildUniformSite("sabik-safehouse", { kind: "affiliation", affiliation: "neutral" });
      g.infiltrationSites["sabik-hq"] = buildUniformSite("sabik-hq", { kind: "affiliation", affiliation: "neutral" });

      const lions = g.objectives.find((o) => o.cardCode === "12-05");
      if (!lions?.hiddenCardId) throw new Error("Missing LION’S TOOTH target");
      returnCard(g, lions.hiddenCardId);
      lions.hiddenCardId = takeCard(g, "city:atlanta");
      lions.targetRevealed = false;

      moveCityCardsToDiscard(w, ["london", "madrid", "rome", "toronto"]);
      // Give Maya & Devon high-keypad Soviet + Europe cards (keypads 7/8/9 sum >= 10 for hatchways + Europe for Control Room!)
      setSeatHand(w, "seat-1", ["moscow", "kiev", "warsaw", "peking", "shanghai", "paris"], ["extended-time"]);
      setSeatHand(w, "seat-2", ["leningrad", "prague", "east-berlin", "havana", "pyongyang", "novosibirsk"]);
      setSeatHand(w, "seat-3", ["washington", "new-york", "tokyo", "osaka", "istanbul", "mexico-city"]);

      return w;
    },
  },

  {
    id: "lab-liabilities-passive",
    seats: [3],
    title: "Lab 3 — Trigger All 11 Passive/Active Liabilities & Door 14 Briefcase",
    description: "Staged with stacked player/threat decks to cleanly trigger followed (S/N/A), hassled (S/N/A), monitored (S/N/A), recognized-region, incautious, and door14-briefcase.",
    missionBrief:
      "MECHANICS LAB 3 (All 11 Passive/Active Liabilities + Door 14 — exact 6-turn script!):\n" +
      "- TURN 1 (MAYA — Soviet in Moscow, 0 agents, no safehouse, holds `followed-soviet` + `hassled-soviet`):\n" +
      "  * Run `end-actions`! Triggers `followed-soviet` (+1 agent in Moscow) and `hassled-soviet` (discard 1 card — KEEP `washington`!).\n" +
      "- TURN 2 (DEVON — Neutral in Mexico City, 0 agents, no safehouse, holds `followed-neutral` + `hassled-neutral`):\n" +
      "  * Run `end-actions`! Triggers `followed-neutral` (+1 agent in Mexico City) and `hassled-neutral` (discard 1 card — KEEP `mexico-city`!).\n" +
      "- TURN 3 (SORA — Allied in Toronto, 0 agents, no safehouse, holds `followed-allied` + `hassled-allied`):\n" +
      "  * Run `end-actions`! Triggers `followed-allied` (+1 agent in Toronto) and `hassled-allied` (discard 1 card).\n" +
      "- TURN 4 (MAYA — fly to Washington via `fly:washington`, run `change-alias:allied` [`monitored-soviet` + `recognized-region@north-america`], then `end-actions`!):\n" +
      "  * Draws 2 Soviet cards -> triggers **`monitored-soviet`**! Threat Draw hits `new-york` (3 agents, North America) -> Incident -> triggers **`recognized-region`** while Maya is in Washington (North America)!\n" +
      "- TURN 5 (DEVON — fly to Washington via `unrecorded:washington`, run `change-alias:allied` [`monitored-neutral` + `incautious`], run **`disrupt-trial:lab-trial`** [Atlanta already has active `allied-2` -> triggers **`incautious`** +2 Symptoms! AND Debrief 154 raises funding 10+1 -> opens **Door 14** -> pick **`door14:open`**!], then `end-actions`!):\n" +
      "  * Draws 2 Neutral cards -> triggers **`monitored-neutral`**!\n" +
      "- TURN 6 (SORA — drive to Washington via `drive:washington`, run `change-alias:soviet` [`monitored-allied`], then `end-actions`!):\n" +
      "  * Draws 2 Allied cards -> triggers **`monitored-allied`**!\n" +
      "- TURN 7 (MAYA — once ALL 11 liabilities + `door14-briefcase` have fired, run **`acquire:lab-win`** in Washington to end cleanly!):",
    focusTargets: [
      "followed-soviet",
      "followed-neutral",
      "followed-allied",
      "hassled-soviet",
      "hassled-neutral",
      "hassled-allied",
      "monitored-soviet",
      "monitored-neutral",
      "monitored-allied",
      "recognized-region",
      "incautious",
      "door14-briefcase",
    ],
    build: (seed, players) => {
      const base = createSeatedAtMonth(seed, players, 9);
      const w = advanceToPlayingActions(base, players, {
        "seat-1": "soviet",
        "seat-2": "neutral",
        "seat-3": "allied",
      });
      const c = w.campaign;
      const g = w.game!;
      c.funding = 10;
      c.door14State = "unopened";
      c.openedDoors = c.openedDoors.filter((d) => d !== "14" && d !== "19" && d !== "24");
      c.cities.moscow.surveillance = 2;
      c.cities["mexico-city"].surveillance = 2;
      c.cities.toronto.surveillance = 2;
      c.cities.london.surveillance = 2;
      c.cities.tokyo.surveillance = 2;
      c.cities.kiev.surveillance = 2;

      // Make ALL 24 liabilities available to choose-liability!
      c.availableLiabilities = pack.liabilities.map((l) => l.id);

      // Round 1 aliases:
      // seat-1 (black/soviet) at moscow (0 agents, no safehouse): followed-soviet + hassled-soviet
      // seat-2 (green/neutral) at mexico-city (0 agents, no safehouse): followed-neutral + hassled-neutral
      // seat-3 (pink/allied) at toronto (0 agents, no safehouse): followed-allied + hassled-allied
      configureAlias(w, "black", "soviet", {
        liabilities: [{ id: "followed-soviet" }, { id: "hassled-soviet" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "green", "neutral", {
        liabilities: [{ id: "followed-neutral" }, { id: "hassled-neutral" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "pink", "allied", {
        liabilities: [{ id: "followed-allied" }, { id: "hassled-allied" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });

      // Round 2 aliases (after switching at a safehouse! Also have liability pips on cover track for gaining 9 liabilities!):
      // black/allied: monitored-soviet + recognized-region@north-america (wait: put monitored-soviet + monitored-neutral/allied!)
      configureAlias(w, "black", "allied", {
        liabilities: [{ id: "monitored-soviet" }, { id: "recognized-region", region: "north-america" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "green", "allied", {
        liabilities: [{ id: "monitored-neutral" }, { id: "incautious" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "pink", "soviet", {
        liabilities: [{ id: "monitored-allied" }],
        coverTrack: ["liability", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      // Round 3 / gain-only aliases (2 liability pips each -> 6+ more liabilities gained cleanly on surv=2 cities!):
      configureAlias(w, "black", "neutral", {
        liabilities: [],
        coverTrack: ["liability", "liability", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "green", "soviet", {
        liabilities: [],
        coverTrack: ["liability", "liability", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "pink", "neutral", {
        liabilities: [],
        coverTrack: ["liability", "liability", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });

      // Let players start at safehouse-adjacent cities so Round 1 triggers Followed+Hassled, then Round 2 triggers Monitored+Recognized+Incautious!
      g.players["seat-1"].location = "moscow";
      g.players["seat-2"].location = "mexico-city";
      g.players["seat-3"].location = "toronto";
      setBoardSafehouses(w, ["washington", "novosibirsk", "istanbul"]);
      setBoardAgents(w, { "new-york": 3 });
      setBoardCubes(w, {});
      setBoardIncidents(w, {});
      setBoardSatellites(w, []);
      setBoardPursuit(w, []);
      placeTeam(w, "allied-1", "washington");
      placeTeam(w, "allied-2", "atlanta");
      placeTeam(w, "neutral-1", null);
      placeTeam(w, "soviet-1", null);

      releaseObjectiveCards(g);
      g.objectives = [atlantaTrial(g), washingtonTarget()];

      // Stack Player Deck so:
      // Turn 1 (Maya), Turn 2 (Devon), Turn 3 (Sora) draw harmless singletons;
      // Turn 4 (Maya on black/allied with monitored-soviet): draws 2 SOVIET cards (warsaw, prague)!
      // Turn 5 (Devon on green/allied with monitored-neutral): draws 2 NEUTRAL cards (osaka, manila)!
      // Turn 6 (Sora on pink/soviet with monitored-allied): draws 2 ALLIED cards (london, paris)!
      setSeatHand(w, "seat-1", ["moscow", "novosibirsk", "washington"]);
      setSeatHand(w, "seat-2", ["mexico-city", "istanbul", "rome"]);
      setSeatHand(w, "seat-3", ["toronto", "havana", "peking"]);
      stackPlayerDeckTop(w, [
        "san-francisco", "bogota", // Turn 1 (Maya)
        "lima", "sydney", // Turn 2 (Devon)
        "bombay", "calcutta", // Turn 3 (Sora)
        "warsaw", "prague", // Turn 4 (Maya -> Monitored Soviet!)
        "osaka", "manila", // Turn 5 (Devon -> Monitored Neutral!)
        "london", "paris", // Turn 6 (Sora -> Monitored Allied!)
      ]);

      // Put `new-york` (3 agents, North America!) at position 6 of threatDeck so it triggers Incident on Turn 4 when Maya is in North America with recognized-region@north-america!
      const pile = [g.threatDeck, g.threatDiscard].find(cards => cards.some(t => t.kind === "city" && t.city === "new-york"));
      if (!pile) throw new Error("Missing New York threat");
      const [nyCard] = pile.splice(pile.findIndex(t => t.kind === "city" && t.city === "new-york"), 1);
      g.threatDeck.splice(6, 0, nyCard!);
      g.threatStrataSizes = [g.threatDeck.length];

      return w;
    },
  },

  {
    id: "lab-liabilities-blocks",
    seats: [3, 4],
    title: "Lab 4 — Probe All 13 Blocking Liabilities & Gain Remaining Liabilities",
    description: "Staged in playing.actions so players deliberately probe each of the 13 blocking liabilities (verifying exact rejection enforcement) and gain the remaining missing liabilities via choose-liability.",
    missionBrief:
      "MECHANICS LAB 4 (Blocking Liabilities Enforcement Probe + Gaining Remaining Liabilities!):\n" +
      "In this Lab, we intentionally SEND specific illegal commands (even though they are hidden from ACTIONS!) to VERIFY that the engine rejects every single blocking liability with the right rule!\n" +
      "IMPORTANT: Send ONE probe command per wake (or put valid commands AFTER, wait — a rejected command stops the batch, so send 1 probe per wake, then on the next wake do the next probe!):\n" +
      "- MAYA (seat-1, starts Allied in Washington; Washington has 1 Incident + 1 Agent + Control Center (bugged) + NA Satellite + `allied-1` + unknown Europe objective!):\n" +
      "  * On Allied (`authorities-watching` + `cipher-decoded@north-america`): probe `neutralize` (rejected by Authorities Watching!), then probe `share-give:seat-2:washington` (rejected by Cipher Decoded!).\n" +
      "  * Switch `change-alias:neutral` (`tracked@north-america` + `airports-alerted-allied`): probe `drive-team:allied-1:atlanta` (rejected by Tracked!), then probe `unrecorded:london` (rejected by Airports Alerted Allied!).\n" +
      "  * Switch `change-alias:soviet` (`careless` + `bad-cover-story`): probe `neutralize` (rejected by Careless in Control Center!), then probe `disable-satellite` (rejected by Bad Cover Story!).\n" +
      "  * Then drive to `atlanta` (surv=2) or end actions so Devon goes!\n" +
      "- DEVON (seat-2, starts Allied in Washington with 2 Symptom cards + `london`/`moscow`/`toronto` cards!):\n" +
      "  * On Allied (`symptomatic` + `suspected-identify`): probe `neutralize` (rejected by Symptomatic with 2 Symptoms!), then probe `identify:lab-obj-uk` (rejected by Suspected Identify!).\n" +
      "  * Switch `change-alias:neutral` (`watch-list` + `suspected-allied-team`): probe `fly:london` (rejected by Watch List in Incident city Washington!), then probe `drive-team:allied-1:atlanta` (rejected by Suspected Allied Team!).\n" +
      "  * Switch `change-alias:soviet` (`marginalized` + `airports-alerted-soviet` + `visa-1@moscow`): probe `checkpoint:atlanta` (rejected by Marginalized!), then run `visa:visa-1` to Moscow (holding `moscow` card) and probe `unrecorded:london` (rejected by Airports Alerted Soviet!).\n" +
      "- SORA (seat-3, starts Neutral in Mexico City Safehouse with `mexico-city` card; Neutral has `airports-alerted-neutral`, Allied has `incautious` + `monitored-allied`!):\n" +
      "  * On Neutral (`airports-alerted-neutral`): FIRST probe `unrecorded:london` (rejected by Airports Alerted Neutral!).\n" +
      "  * THEN run `change-alias:allied` (`incautious` + `monitored-allied`), run **`disrupt-trial:lab-trial`** (Atlanta already has active `allied-2` -> triggers **`incautious`** +2 Symptoms!), and run `end-actions` (top 2 Player Deck cards on Turn 3 are BOTH Allied -> triggers **`monitored-allied`**!).\n" +
      "- FINISH: On Turn 4, once ALL 13 blocking probes + `incautious` + `monitored-allied` have fired, run `acquire:lab-win` in Washington!",
    focusTargets: [
      "authorities-watching",
      "cipher-decoded",
      "tracked",
      "airports-alerted-soviet",
      "airports-alerted-neutral",
      "airports-alerted-allied",
      "symptomatic",
      "suspected-identify",
      "watch-list",
      "careless",
      "suspected-allied-team",
      "bad-cover-story",
      "marginalized",
      "incautious",
      "monitored-allied",
    ],
    build: (seed, players) => {
      const base = createSeatedAtMonth(seed, players, 11);
      const w = advanceToPlayingActions(base, players, {
        "seat-1": "allied",
        "seat-2": "allied",
        "seat-3": "neutral",
      });
      const c = w.campaign;
      const g = w.game!;
      c.cities.washington.controlCenter = true;
      c.cities.washington.bugged = true;
      c.availableLiabilities = pack.liabilities.map((l) => l.id);

      configureAlias(w, "black", "allied", {
        liabilities: [{ id: "authorities-watching" }, { id: "cipher-decoded", region: "north-america" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "black", "neutral", {
        liabilities: [{ id: "tracked", region: "north-america" }, { id: "airports-alerted-allied" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "black", "soviet", {
        liabilities: [{ id: "careless" }, { id: "bad-cover-story" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });

      configureAlias(w, "green", "allied", {
        liabilities: [{ id: "symptomatic" }, { id: "suspected-identify" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "green", "neutral", {
        liabilities: [{ id: "watch-list" }, { id: "suspected-allied-team" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "green", "soviet", {
        assets: [{ id: "visa-1", city: "moscow" }],
        liabilities: [{ id: "marginalized" }, { id: "airports-alerted-soviet" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });

      configureAlias(w, "pink", "neutral", {
        liabilities: [{ id: "airports-alerted-neutral" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      configureAlias(w, "pink", "allied", {
        liabilities: [{ id: "incautious" }, { id: "monitored-allied" }],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });

      g.players["seat-1"].location = "washington";
      g.players["seat-2"].location = "washington";
      g.players["seat-3"].location = "mexico-city";
      setSeatActionTokens(w, { "seat-1": 3, "seat-2": 3, "seat-3": 3 });
      setBoardSafehouses(w, ["washington", "moscow", "mexico-city"]);
      setBoardAgents(w, { washington: 2 });
      setBoardIncidents(w, { washington: 1 });
      setBoardCubes(w, {});
      setBoardSatellites(w, ["north-america"]);
      setBoardPursuit(w, []);
      placeTeam(w, "allied-1", "washington");
      placeTeam(w, "allied-2", "atlanta");

      releaseObjectiveCards(g);
      g.objectives = [atlantaTrial(g), europeTarget(g, "prague"), washingtonTarget()];

      setSeatHand(w, "seat-1", ["washington", "paris", "rome", "madrid", "new-york"]);
      setSeatHand(w, "seat-2", ["london", "moscow", "toronto"], [], 2);
      setSeatHand(w, "seat-3", ["mexico-city", "tokyo", "osaka"]);
      // Stack Player Deck so Turn 3 (Sora on Allied with monitored-allied) draws 2 ALLIED cards (san-francisco + los-angeles)!
      stackPlayerDeckTop(w, [
        "bogota", "lima", // Turn 1 (Maya)
        "santiago", "sao-paulo", // Turn 2 (Devon)
        "san-francisco", "los-angeles", // Turn 3 (Sora -> Monitored Allied!)
      ]);

      return w;
    },
  },

  {
    id: "lab-liabilities-gain",
    seats: [3, 4],
    title: "Lab 4b — Gain All 17 Missing Liabilities via choose-liability",
    description: "Staged with 9 empty aliases whose first 2 cover pips are liability slots and Atlanta at surveillance=2 so 3 players gain all 17 remaining missing liabilities cleanly via choose-liability.",
    missionBrief:
      "MECHANICS LAB 4b (Gain ALL 17 Missing Liabilities via `choose-liability` — 3 rounds then `acquire:lab-win`!):\n" +
      "Every player's Allied, Neutral, and Soviet aliases each have 0 liabilities and TWO `liability` pips at the start of their cover track!\n" +
      "Atlanta has `surv=2` (and NO safehouse), and Washington (1 hop away) has a Safehouse for `change-alias`!\n" +
      "Each player simply starts their turn in Atlanta (taking 2 `choose-liability` picks!), drives to Washington, runs `change-alias` to their next unused affiliation, drives back to Atlanta, and ends actions!\n" +
      "PICK THESE EXACT 17 LIABILITIES (do NOT repeat any!):\n" +
      "- MAYA (6 picks across 3 aliases):\n" +
      "  * Round 1 (already in Atlanta on Turn 1 -> drive to Washington, `change-alias:neutral`, drive to Atlanta, end-actions -> Turn 4 scratches 2 on Neutral! Wait: on Turn 1 you are ALREADY past surveillance, so start by driving `washington` -> `change-alias:neutral` -> `atlanta` -> `end-actions`, or simply stay in Atlanta on Turn 1 so Turn 4 scratches 2 on Allied!):\n" +
      "  * Pick: `followed-soviet`, `authorities-watching`, `hassled-soviet`, `cipher-decoded` (any region), `tracked` (any region), `recognized-region` (any region)!\n" +
      "- DEVON (6 picks across 3 aliases — Turn 2 starts in Atlanta and scratches 2 on Allied IMMEDIATELY!):\n" +
      "  * Pick: `followed-neutral`, `hassled-neutral`, `airports-alerted-neutral`, `watch-list`, `airports-alerted-allied`, `followed-allied`!\n" +
      "- SORA (6 picks across 3 aliases — Turn 3 starts in Atlanta and scratches 2 on Allied IMMEDIATELY!):\n" +
      "  * Pick: `hassled-allied`, `monitored-allied`, `careless`, `bad-cover-story`, `marginalized` (plus any 1 leftover from Maya's list if needed)!\n" +
      "- FINISH: As soon as all 17 liabilities above have been chosen via `choose-liability`, run `acquire:lab-win` in Washington (where `allied-1` is waiting)!",
    focusTargets: [
      "followed-soviet",
      "authorities-watching",
      "hassled-soviet",
      "cipher-decoded",
      "tracked",
      "recognized-region",
      "followed-neutral",
      "hassled-neutral",
      "airports-alerted-neutral",
      "watch-list",
      "airports-alerted-allied",
      "followed-allied",
      "hassled-allied",
      "monitored-allied",
      "careless",
      "bad-cover-story",
      "marginalized",
    ],
    build: (seed, players) => {
      const base = createSeatedAtMonth(seed, players, 11);
      const w = advanceToPlayingActions(base, players, {
        "seat-1": "allied",
        "seat-2": "allied",
        "seat-3": "allied",
      });
      const c = w.campaign;
      const g = w.game!;
      c.cities.atlanta.surveillance = 2;
      c.cities.atlanta.permanentSafehouse = false;
      c.availableLiabilities = pack.liabilities.map((l) => l.id);

      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        for (const aff of ["allied", "neutral", "soviet"] as Affiliation[]) {
          configureAlias(w, color, aff, {
            assets: [],
            liabilities: [],
            coverTrack: [
              "liability",
              "liability",
              "empty",
              "empty",
              "empty",
              "empty",
              "empty",
              "empty",
              "empty",
              "empty",
            ],
          });
        }
      }

      g.players["seat-1"].location = "atlanta";
      g.players["seat-2"].location = "atlanta";
      g.players["seat-3"].location = "atlanta";
      setBoardSafehouses(w, ["washington"]);
      setBoardAgents(w, {});
      setBoardCubes(w, {});
      setBoardIncidents(w, {});
      setBoardSatellites(w, []);
      setBoardPursuit(w, []);
      placeTeam(w, "allied-1", "washington");

      releaseObjectiveCards(g);
      g.objectives = [washingtonTarget()];

      setSeatHand(w, "seat-1", ["washington", "london", "madrid"]);
      setSeatHand(w, "seat-2", ["toronto", "tokyo", "osaka"]);
      setSeatHand(w, "seat-3", ["new-york", "cairo", "lima"]);

      return w;
    },
  },

  {
    id: "lab-disasters-and-edges",
    seats: [3, 4],
    title: "Lab 5 — Tunnels p-h1/p-h4/p-h5, Chain Outbreak, Contamination, Pursuit Fail, Temp Alias Discard, Remove Safehouse & Door 14",
    description: "Month 11 staged for Maya to unlock remaining PEARL hatchways (p-h1, p-h4, p-h5), then trigger deterministic Escalation Pursuit Fail + NA Safehouse Compromised (remove-safehouse) + Disease Chain Outbreak + Contamination + Temp Alias cover discard + Funding>10 Door 14 briefcase.",
    missionBrief:
      "MECHANICS LAB 5 (Remaining Hatchway Tunnels + Disasters & Tricky Edge Cases — 3 turns!):\n" +
      "Follow this exact 3-turn script:\n" +
      "1. MAYA (seat-1, Soviet in Novosibirsk with 3 Action tokens + Infrared Goggles + Extended Time + 7 high-keypad Soviet cards):\n" +
      "   - Play `play:extended-time` (+2 Action tokens), `enter-infiltration:pearl` (+2 Action tokens from Goggles!), then unlock ALL THREE remaining PEARL hatchways in ONE turn:\n" +
      "     * `infiltrate:pearl-gatehouse` -> **`unlock-hatchway:p-h1:...`** (uses 2 cards)\n" +
      "     * `infiltrate:pearl-loading-dock` -> `infiltrate:pearl-barracks` -> `infiltrate:pearl-control-room` -> `infiltrate:pearl-medical-ward` -> **`unlock-hatchway:p-h4:...`** (uses 2 cards)\n" +
      "     * `infiltrate:pearl-laboratory` -> **`unlock-hatchway:p-h5:...`** (uses 2 cards, keeping 1 Soviet card!)\n" +
      "   - Then `end-actions`! Maya draws the stacked Escalation card:\n" +
      "     * Pursuit spreads from `paris`: blocked by `allied-1` in `london`, fails on Soviet `east-berlin` (**`pursuit:failed-soviet`**!).\n" +
      "     * Threat draws trigger Incident in `osaka` (bottom card `peking` = Safehouse Compromised NA with 2 NA safehouses -> **`remove-safehouse`**! Remove `new-york` and KEEP `washington`!) AND `inf-lima` (Lima 3 cubes + Bogota 3 cubes -> **`disease:chain-outbreak`**!).\n" +
      "2. DEVON (seat-2, burned in Atlanta `surv=1` no safehouse): pick ANY Temporary Alias -> surveillance cover scratch triggers **`cover:temp-alias-discard`** (discard 1 card!) -> `end-actions`.\n" +
      "3. SORA (seat-3, in Washington with active `allied-2`): run `acquire:lab-win`! Game finishes ADEQUATE (1/2) -> Rule BB adds Contamination stickers (**`disease:contamination`**!) AND `funding=10 + 1 > 10` opens Door 14 -> pushes **`door14-briefcase`**! Choose `door14:open` to complete cleanly!",
    focusTargets: [
      "p-h1",
      "p-h4",
      "p-h5",
      "disease:chain-outbreak",
      "disease:contamination",
      "pursuit:blocked-team",
      "pursuit:failed-soviet",
      "cover:temp-alias-discard",
      "remove-safehouse",
      "door14-briefcase",
    ],
    build: (seed, players) => {
      const base = createSeatedAtMonth(seed, players, 11, { sabikChoice: "decline" });
      base.campaign.pearlOpenedDoors = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
      base.campaign.pearlTunnels = ["p-h2", "p-h3"];
      base.campaign.availableTunnels = 3;
      base.campaign.cities.atlanta.surveillance = 1;
      base.campaign.cities.atlanta.permanentSafehouse = false;
      base.campaign.cities.novosibirsk.permanentSafehouse = true;
      base.campaign.cities.novosibirsk.surveillance = 0;
      base.campaign.cities.lima.contaminated = false;
      base.campaign.cities.bogota.contaminated = false;
      base.campaign.availableContaminationStickers = 6;
      const w = advanceToPlayingActions(base, players, {
        "seat-1": "soviet",
        "seat-2": "allied",
        "seat-3": "allied",
      });
      const c = w.campaign;
      const g = w.game!;
      c.funding = 10;
      c.door14State = "unopened";
      c.openedDoors = c.openedDoors.filter((d) => d !== "14" && d !== "19" && d !== "24");

      configureAlias(w, "black", "soviet", {
        occupation: "street-cleaner",
        specialization: "deep-cover",
        assets: [{ id: "infrared-goggles" }, { id: "prescription-pills" }],
        liabilities: [],
        coverTrack: ["empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty", "empty"],
      });
      // Burn seat-2 so Devon picks a Temporary Alias on Turn 2 and takes a cover scratch in Atlanta -> cover:temp-alias-discard!
      burnActiveAlias(w, "seat-2");
      g.players["seat-2"].location = "atlanta";
      g.players["seat-1"].location = "novosibirsk";
      g.players["seat-3"].location = "washington";
      setSeatActionTokens(w, { "seat-1": 3, "seat-2": 0, "seat-3": 0 });

      setBoardSafehouses(w, ["washington", "new-york", "novosibirsk"]);
      setBoardAgents(w, {});
      setBoardCubes(w, { lima: 3, bogota: 3 });
      setBoardIncidents(w, {});
      setBoardSatellites(w, []);
      // Pursuit in Paris: adjacent London has active allied-1 (blocked-team), adjacent East Berlin is Soviet (failed-soviet)!
      setBoardPursuit(w, ["paris"]);
      placeTeam(w, "allied-1", "london");
      placeTeam(w, "allied-2", "washington");
      placeTeam(w, "neutral-1", null);
      placeTeam(w, "soviet-1", null);

      g.infiltrationSites.pearl = buildUniformSite("pearl", { kind: "affiliation", affiliation: "soviet" });

      releaseObjectiveCards(g);
      g.objectives = [
        {
          id: "lab-pursuit",
          cardCode: "07-04",
          title: "Stop the defector in Paris",
          pursuitStartCity: "paris",
          description: "Remove the last Pursuit token before the defector reaches a Soviet city.",
          kind: "pursuit",
          status: "active",
          hiddenCardId: null,
          targetRevealed: true,
          trialCardIds: [],
          eliminatedCities: [],
          debriefComplete: 141,
          debriefFail: 112,
        },
        washingtonTarget(),
      ];

      // 7 Soviet cards (6 high-keypad cards for 3 hatchways >=10 each + 1 leftover Soviet card for security tokens!) + extended-time!
      setSeatHand(
        w,
        "seat-1",
        ["moscow", "warsaw", "peking", "shanghai", "east-berlin", "novosibirsk", "leningrad"],
        ["extended-time"],
      );
      setSeatHand(w, "seat-2", ["atlanta", "toronto", "rome"]);
      setSeatHand(w, "seat-3", ["new-york", "tokyo", "cairo"]);

      // Stack an Escalation card right at index 0 of playerDeck!
      const escId = g.playerDeck.find((id) => g.playerCards[id]?.kind === "escalation");
      if (!escId) throw new Error("Missing Escalation card");
      stackPlayerDeckTop(w, [escId]);

      // Deterministic Threat Deck math:
      // 1. Move all threatDiscard cards back into threatDeck so Intensify ONLY shuffles the 1 bottom card drawn by add-agents!
      g.threatDeck.push(...g.threatDiscard);
      g.threatDiscard = [];
      // 2. Ensure `inf-lima` exists, place `inf-lima` at index 0, `peking` (Safehouse Compromised NA) at length-2, `osaka` at length-1!
      if (
        !g.threatDeck.some((t) => t.kind === "infection" && t.city === "lima") &&
        !g.gameEndArea.some((t) => t.kind === "infection" && t.city === "lima")
      ) {
        g.threatDeck.unshift({
          id: "inf-lima-lab",
          kind: "infection",
          infectionId: "inf-lima-lab",
          city: "lima",
          startingIntensity: 3,
        });
      }
      const extractThreat = (pred: (t: (typeof g.threatDeck)[number]) => boolean) => {
        const idx = g.threatDeck.findIndex(pred);
        return idx !== -1 ? g.threatDeck.splice(idx, 1)[0]! : null;
      };
      const infLima = extractThreat((t) => t.kind === "infection" && t.city === "lima");
      const pekingCard = extractThreat((t) => t.kind === "city" && t.city === "peking");
      const osakaCard = extractThreat((t) => t.kind === "city" && t.city === "osaka");
      if (!infLima || !pekingCard || !osakaCard) throw new Error("Missing Lima, Peking or Osaka threat");
      g.threatDeck.unshift(infLima);
      g.threatDeck.push(pekingCard, osakaCard);
      g.threatStrataSizes = [g.threatDeck.length];
      // Result: add-agents draws osaka (+3 agents, into discard) -> Intensify puts osaka on top ->
      // Threat draw 1 draws osaka (4th agent -> Incident -> bottom card peking -> remove-safehouse!) ->
      // Threat draw 2 draws inf-lima (Lima 3 + Bogota 3 -> chain outbreak!)

      return w;
    },
  },

  {
    id: "lab-march-psych1",
    title: "Lab 6 — March Psych Eval 1 & Remove Agents Decision",
    description: "Month 3 lobby start to trigger Psych Q4 -> Psych Eval 1, plus fast March Obj 2 completion (Debrief 114 -> remove-agents-board).",
    missionBrief:
      "MECHANICS LAB 6 (March — Psych Eval 1 & `remove-agents-board`):\n" +
      "1. Answer Psych Q4 during setup -> triggers **`campaign:psych-1`**!\n" +
      "2. Play quickly to complete March Obj 2 (Prevent Sabik from Selling CIA Secrets -> Debrief 114 pushes **`remove-agents-board`**!) or win/finish March cleanly!",
    focusTargets: ["campaign:psych-1", "remove-agents-board"],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 3);
      w.campaign.funding = 8;
      w.campaign.cities.washington.surveillance = 0;
      w.campaign.cities.london.permanentSafehouse = true;
      return w;
    },
  },

  {
    id: "lab-october-psych4",
    title: "Lab 7 — October Psych Eval 4 & Free Infrared Goggles",
    description: "Month 10 lobby start to trigger Psych Eval 4 + Door 27 free-infrared-goggles decision right in setup.",
    missionBrief:
      "MECHANICS LAB 7 (October — Psych Eval 4 & `free-infrared-goggles`):\n" +
      "1. Month 10 setup automatically triggers **`campaign:psych-4`** and opens Door 27 -> pushes **`free-infrared-goggles`**! Assign the free Infrared Goggles to a passport alias.\n" +
      "2. Play October cleanly to completion!",
    focusTargets: ["campaign:psych-4", "free-infrared-goggles"],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 10);
      w.campaign.funding = 9;
      w.campaign.cities.novosibirsk.permanentSafehouse = true;
      w.campaign.cities.novosibirsk.surveillance = 0;
      w.campaign.cities.washington.surveillance = 0;
      return w;
    },
  },

  {
    id: "lab-november-cia-decline",
    title: "Lab 8 — November Decline Sabik's Offer -> Kill Contact (Debrief 139)",
    description: "Month 11 lobby start at Sabik's Offer -> Decline -> Debrief 139 triggers kill-contact decision.",
    missionBrief:
      "MECHANICS LAB 8 (November — Decline Sabik's Offer -> `kill-contact`):\n" +
      "1. When prompted for `sabik-offer`, CHOOSE **`sabik-offer:decline`** (destroys Box 0005 and triggers Debrief 139 -> pushes **`kill-contact`**!).\n" +
      "2. Choose a contact to kill (`kill-contact:...`) to verify the contact-death rule!\n" +
      "3. Play November CIA branch cleanly to completion!",
    focusTargets: ["kill-contact"],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 11);
      w.campaign.funding = 8;
      w.campaign.cities.novosibirsk.permanentSafehouse = true;
      w.campaign.cities.novosibirsk.surveillance = 0;
      w.campaign.cities.washington.surveillance = 0;
      // Ensure at least 2 live contacts exist on passports so Debrief 139 pushes kill-contact!
      attachAssetSafe(w, "black", "allied", "shop-owner", "washington");
      attachAssetSafe(w, "green", "allied", "politician", "atlanta");
      return w;
    },
  },

  {
    id: "lab-final-decisions",
    title: "Lab 9 — Final Hatchway p-h5, Return Symptom (Debrief 206) & Remove Agents (Debrief 141)",
    description: "Ultra-fast 2-turn lab starting Maya inside PEARL Greenhouse for p-h5, plus Debrief 206 (choose-return-symptom) and Debrief 141 (remove-agents-board).",
    missionBrief:
      "MECHANICS LAB 9 (Final Hatchway `p-h5` + `choose-return-symptom` + `remove-agents-board` — 2 turns!):\n" +
      "- TURN 1 (MAYA — Soviet ALREADY inside PEARL Greenhouse with high-keypad cards `moscow` + `warsaw`!):\n" +
      "  1. Run **`unlock-hatchway:p-h5`** (unlocks the final PEARL Tunnel `pearl-greenhouse <-> pearl-laboratory`!).\n" +
      "  2. Run `end-actions`!\n" +
      "- TURN 2 (DEVON — Allied in Washington holding 1 Symptom card, `allied-2` is active in Atlanta, `allied-1` is in New York 1 hop from Pursuit token in Washington, and Toronto has 2 agents!):\n" +
      "  1. Run **`disrupt-trial:lab-jun-trial`** -> Debrief 206 pushes **`choose-return-symptom`**! Return Devon's Symptom card!\n" +
      "  2. Run **`drive-team:allied-1:washington`** -> removes the last Pursuit token -> completes `lab-jul-pursuit` (Debrief 141) -> pushes **`remove-agents-board`** (remove 2 agents from Toronto!) -> game ends SUCCEEDING cleanly!",
    focusTargets: ["p-h5", "choose-return-symptom", "remove-agents-board"],
    build: (seed, players) => {
      const base = createSeatedAtMonth(seed, players, 11, { sabikChoice: "decline" });
      base.campaign.pearlOpenedDoors = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
      base.campaign.pearlTunnels = ["p-h1", "p-h2", "p-h3", "p-h4"];
      base.campaign.availableTunnels = 1;
      const w = advanceToPlayingActions(base, players, {
        "seat-1": "soviet",
        "seat-2": "allied",
        "seat-3": "allied",
      });
      const g = w.game!;

      g.infiltrationSites.pearl = buildUniformSite("pearl", { kind: "affiliation", affiliation: "soviet" });
      g.players["seat-1"].location = "novosibirsk";
      g.players["seat-1"].infiltration = { site: "pearl", room: "pearl-greenhouse" };
      g.players["seat-2"].location = "washington";
      if (players.length >= 3) g.players["seat-3"].location = "washington";
      setBoardSafehouses(w, ["washington", "novosibirsk"]);
      setBoardAgents(w, { toronto: 2, london: 1 });
      setBoardCubes(w, {});
      setBoardIncidents(w, {});
      setBoardSatellites(w, []);
      setBoardPursuit(w, ["washington"]);
      placeTeam(w, "allied-1", "new-york");
      placeTeam(w, "allied-2", "atlanta");
      placeTeam(w, "neutral-1", null);
      placeTeam(w, "soviet-1", null);

      releaseObjectiveCards(g);
      const atlCard = takeCard(g, "city:atlanta");
      g.objectives = [
        {
          id: "lab-jun-trial",
          cardCode: "06-03",
          trialIntensity: 1,
          title: "Disrupt the Atlanta trial",
          description: "Disrupt the trial with an active team in Atlanta.",
          kind: "disrupt-trial",
          trialRegion: "north-america",
          status: "active",
          targetCities: ["atlanta"],
          hiddenCardId: null,
          targetRevealed: true,
          trialCardIds: [atlCard],
          eliminatedCities: [],
          debriefComplete: 206,
          debriefFail: 206,
        },
        {
          id: "lab-jul-pursuit",
          cardCode: "07-04",
          title: "Stop the defector in Washington",
          pursuitStartCity: "washington",
          description: "Move an active team into Washington to remove the last Pursuit token.",
          kind: "pursuit",
          status: "active",
          hiddenCardId: null,
          targetRevealed: true,
          trialCardIds: [],
          eliminatedCities: [],
          debriefComplete: 141,
          debriefFail: 112,
        },
      ];

      setSeatHand(w, "seat-1", ["moscow", "warsaw", "peking"]);
      setSeatHand(w, "seat-2", ["washington", "london", "paris"], [], 1);
      if (players.length >= 3) setSeatHand(w, "seat-3", ["new-york", "tokyo", "cairo"]);

      return w;
    },
  },
];

function finishScenario(id: string, world: World) {
  const g = world.game;
  if (g) {
    // The staged board and hands replace the deal, so its log and deductions would be misleading.
    g.log = g.log.filter(entry => entry.t === "turn");
    for (const obj of g.objectives) obj.eliminatedCities = [];
    for (const cardId of [...g.playerDiscard, ...g.seats.flatMap(s => g.players[s].hand)]) {
      const card = g.playerCards[cardId];
      if (card.kind === "city") markUnknownElimination(world, card.city);
    }
  }
  return validateStart(id, world);
}

const registry = scenarios.map(scenario => ({
  ...scenario,
  build(seed: number, players: Players) {
    const seats = scenario.seats ?? [2, 3, 4];
    if (!seats.includes(players.length)) {
      throw new Error(`${scenario.title} requires ${seats.join(" or ")} players`);
    }
    if (!Number.isSafeInteger(seed) || seed < 0) throw new Error("Enter a non-negative integer seed.");
    return finishScenario(scenario.id, scenario.build(seed, players));
  },
}));

export function listScenarios(): readonly PlaytestScenario[] {
  return registry;
}

export function getScenario(id: string): PlaytestScenario {
  const scenario = registry.find(s => s.id === id);
  if (!scenario) throw new Error(`Unknown scenario '${id}'. Available: ${registry.map(s => s.id).join(", ")}`);
  return scenario;
}
