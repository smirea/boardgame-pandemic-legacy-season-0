import { pack } from "./content/pack";
import {
  checkAllObjectivesResolved,
  checkAndCompletePursuitObjective,
  enterInfiltrationRoom,
} from "./flow";
import {
  activeAliasOf,
  activeTeamsInCity,
  areAdjacent,
  canSatisfySecurityTokens,
  checkpointRefusal,
  placeCheckpoint,
  placeSafehouse,
  safehouseRefusal,
  cityDef,
  type cityEntrySymptomEffect,
  cityDistance,
  cityOfCard,
  currentOccupation,
  currentSpecialization,
  discardFromHand,
  ensureHandLimitDecisions,
  enterCity,
  findAsset,
  findInfiltrationEdge,
  formatSecuritySymbol,
  giveActionTokens,
  giveSymptoms,
  hasAsset,
  hasLiability,
  hasPendingWork,
  hasRule,
  isRestrictionActive,
  keepsFlightCard,
  isSymptomCard,
  liabilityRegion,
  log,
  moveTeam,
  objectiveCities,
  objectiveTeamCount,
  trialCoverage,
  unusedTeam,
} from "./helpers";
import type {
  Affiliation,
  AssetId,
  CardId,
  CityId,
  InfiltrationSiteId,
  ObjectiveId,
  RegionId,
  RestrictionId,
  RoomId,
  SeatId,
  TeamId,
} from "./ids";
import { readDebrief } from "./legacy";
import { normalizeThreatStrataSizes, peekThreatTop } from "./odds";
import type { ActiveObjective, Game, PlayerState, World } from "./state";

export const TRACKING_DEVICE_LIMIT = 2;

export type Action =
  // Core 10 actions
  | { a: "drive"; to: CityId; carryTeams?: TeamId[] }
  | { a: "commercial-flight"; card: CardId; extraCard?: CardId; carryTeams?: TeamId[] }
  | { a: "unrecorded-flight"; card: CardId; to: CityId; carryTeams?: TeamId[] }
  | { a: "neutralize-agent"; count?: 1 | 2 }
  | { a: "share-intel"; target: SeatId; card: CardId; direction: "give" | "take"; extraDiscard?: CardId }
  | { a: "build-safehouse"; card?: CardId; extraCard?: CardId; relocateFrom?: CityId }
  | { a: "identify-target-city"; objective: ObjectiveId; cards: CardId[] }
  | { a: "assemble-team"; cards: CardId[]; relocateTeam?: TeamId }
  | { a: "drive-team"; team: TeamId; to: CityId }
  | { a: "acquire-targets"; objective: ObjectiveId; targetCity?: CityId }
  // Unlocked rulebook & specialization actions
  | { a: "treat" }
  | { a: "disrupt-trial"; objective: ObjectiveId }
  | { a: "change-alias"; affiliation: Affiliation }
  | { a: "spend-action-token" }
  | { a: "create-checkpoint"; card: CardId; neighbor: CityId; relocateFrom?: [CityId, CityId] }
  | { a: "get-treatment"; card: CardId }
  | { a: "disable-satellite" }
  | { a: "enter-infiltration"; site: InfiltrationSiteId }
  | { a: "exit-infiltration" }
  | { a: "infiltrate"; to: RoomId; revealCards: CardId[] }
  | { a: "complete-infiltration-objective"; objective: ObjectiveId; cards: CardId[] }
  | { a: "unlock-hatchway"; edgeId: string; cards: CardId[] }
  // Occupation actions
  | { a: "coordinator-move"; target: { kind: "team"; team: TeamId } | { kind: "pawn"; seat: SeatId }; to: CityId }
  | { a: "clinic-planner-flight"; card: CardId; to: CityId }
  | { a: "aluminum-take"; from: SeatId; card: CardId }
  | { a: "cargo-pilot-flight"; to: CityId; carryTeams?: TeamId[] }
  | { a: "first-assistant-draw"; card: CardId }
  // Asset actions & free actions
  | { a: "visa-move"; asset: AssetId; carryTeams?: TeamId[] }
  | { a: "shop-owner-swap"; discardCards: [CardId, CardId]; takeCard: CardId }
  | { a: "crime-boss-remove"; city: CityId }
  | { a: "politician-give"; to: SeatId; card: CardId }
  | { a: "field-medic-treat"; city: CityId }
  | { a: "cobbler-convert"; cards: CardId[]; team: TeamId }
  | { a: "test-pilot-remove-satellite"; region: import("./ids").RegionId }
  | { a: "spy-camera-draw" }
  | { a: "auth-424-remove"; city: CityId }
  | { a: "auth-715-clear"; city: CityId }
  | { a: "auth-405-move-team"; card: CardId; team: TeamId }
  | { a: "black-book-safehouse"; card: CardId; relocateFrom?: CityId }
  | { a: "experimental-medicine-treat" }
  | { a: "unapproved-supplements-treat"; city: CityId }
  | { a: "tracking-device-peek" }
  | { a: "use-help-from-sabik"; restriction: RestrictionId };

export function isFreeAction(action: Action): boolean {
  return (
    action.a === "spend-action-token" ||
    action.a === "tracking-device-peek" ||
    action.a === "use-help-from-sabik"
  );
}

/** Whether executing `action` reveals hidden information (used for undo consensus if needed). */
export function actionReveals(world: World, action: Action): boolean {
  if (
    action.a === "identify-target-city" ||
    action.a === "acquire-targets" ||
    action.a === "enter-infiltration" ||
    action.a === "infiltrate" ||
    action.a === "tracking-device-peek" ||
    (action.a === "use-help-from-sabik" && world.campaign.helpFromSabikBoxesLeft === 1) ||
    action.a === "complete-infiltration-objective" ||
    action.a === "disrupt-trial"
  ) {
    return true;
  }
  return false;
}

function checkCarryTeams(world: World, seat: SeatId, carryTeams?: TeamId[]): string | null {
  if (carryTeams === undefined) return null;
  if (!Array.isArray(carryTeams)) return "Choose teams from your city";
  if (!carryTeams.length) return null;
  if (currentSpecialization(world, seat) !== "transport-crew") {
    return "Only Transport Crew specialization may carry teams when moving";
  }
  const game = world.game!;
  if (new Set(carryTeams).size !== carryTeams.length) return "Duplicate team in carryTeams";
  const here = game.players[seat].location;
  for (const tid of carryTeams) {
    if (!game.teams[tid] || game.teams[tid].city !== here) {
      return `Team ${tid} is not in your current city`;
    }
  }
  return null;
}

function badCity(city: CityId | undefined): string | null {
  if (!city || !(city in pack.cityById)) return `Unknown city '${String(city ?? "")}'`;
  return null;
}

function checkUniqueCityCardsInHand(
  world: World,
  seat: SeatId,
  cards: readonly CardId[],
): string | null {
  const game = world.game!;
  if (!Array.isArray(cards)) return "Choose City cards from your hand";
  if (new Set(cards).size !== cards.length) return "Duplicate cards specified";
  for (const id of cards) {
    if (!game.players[seat].hand.includes(id)) return `Card ${id} is not in your hand`;
    if (game.playerCards[id]?.kind !== "city") return `Card ${id} is not a City card`;
  }
  return null;
}

export function actionCost(world: World, seat: SeatId, action: "identify-target-city" | "assemble-team") {
  const identify = action === "identify-target-city";
  const administrator = !identify && currentOccupation(world, seat) === "hospital-administrator";
  const matching = identify
    ? hasAsset(world, seat, "code-book") ? 2 : 3
    : administrator ? 4 : 5;
  const extra = isRestrictionActive(world.game!, identify ? "evasive" : "arrogant");
  return { matching, administrator, extra, total: matching + Number(extra), reveal: identify && currentOccupation(world, seat) === "electrician" };
}

export function priceText(cost: ReturnType<typeof actionCost>, match: string): string {
  const spend = cost.reveal ? "Reveal" : "Discard";
  const extra = cost.reveal ? " and discard one extra City card" : " plus one extra City card";
  return `${spend} ${cost.matching} ${match[0]!.toUpperCase()}${match.slice(1)} City cards${cost.extra ? extra : ""}`;
}

function affiliationLabel(team: Affiliation) {
  return team[0]!.toUpperCase() + team.slice(1);
}

export function scientistsProgress(game: Game, objective: ActiveObjective, cities: CityId[]) {
  if (objective.kind !== "known-cities" || objective.id !== "jan-1" || objective.status !== "active"
    || cities.length !== 2 || objectiveTeamCount(objective) !== 1) return;
  const names = cities.map(id => cityDef(id).name);
  const missing = cities.filter(id => !activeTeamsInCity(game, id).length);
  const requirement = `${names.join(" and ")} each need 1 active Neutral team at the same time.`;
  const progress = missing.length === 2 ? "Both cities still need one."
    : missing.length ? `${cityDef(missing[0]!).name} still needs one.` : "Both cities covered.";
  return `${requirement} ${progress}`;
}

export function commercialDestinations(world: World, seat: SeatId): readonly Affiliation[] {
  return hasAsset(world, seat, "forged-papers") ? ["allied", "neutral", "soviet"] : ["allied", "neutral"];
}

export function cardsByAffiliation(game: Game, seat: SeatId) {
  const cards: Record<Affiliation, CardId[]> = { allied: [], neutral: [], soviet: [] };
  for (const id of game.players[seat].hand) {
    const city = cityOfCard(game, id);
    if (city) cards[cityDef(city).affiliation].push(id);
  }
  return cards;
}

export function assemblyRequirements(world: World, seat: SeatId) {
  const cost = actionCost(world, seat, "assemble-team");
  const { affiliation } = cityDef(world.game!.players[seat].location);
  const team = affiliationLabel(affiliation);
  return { cost, team, instruction: priceText(cost, team) };
}

export function checkpointRequirements(world: World, seat: SeatId) {
  const { affiliation } = cityDef(world.game!.players[seat].location);
  const label = affiliationLabel(affiliation);
  return {
    restriction: hasLiability(world, seat, "marginalized") ? "Blocked by Marginalized." : null,
    price: `Discard 1 ${label} City card`,
    missing: `Need 1 ${label} City card.`,
  };
}

export function occupationUseRefusal(player: PlayerState, occupation: "aluminum-salesperson" | "first-assistant") {
  const use = occupation === "aluminum-salesperson" ? "aluminum-take" : occupation;
  if (player.usedThisTurn.includes(use)) return "Already used this turn.";
  return null;
}

export function actionLimit(world: World, seat: SeatId, free = false) {
  const game = world.game!;
  if (game.players[seat].needsTempAlias) return "Alias burned.";
  return !free && game.actionsLeft <= 0 ? "No actions left." : null;
}

type ShareIntel = Extract<Action, { a: "share-intel" }>;
type ContactTransfer = Extract<Action, { a: "politician-give" | "aluminum-take" }>;
export type IntelAction = ShareIntel | ContactTransfer;

export function intelTransfer(active: SeatId, offer: Pick<ShareIntel, "direction" | "target" | "extraDiscard"> | ContactTransfer) {
  if ("to" in offer) return { from: active, to: offer.to, netGain: 1 };
  if ("from" in offer) return { from: offer.from, to: active, netGain: 1 };
  const giving = offer.direction === "give";
  const from = giving ? active : offer.target;
  const to = giving ? offer.target : active;
  return { from, to, netGain: to === active && offer.extraDiscard ? 0 : 1 };
}

export function intelRestriction(world: World, seat: SeatId) {
  const game = world.game!;
  const city = game.players[seat].location;
  if (isRestrictionActive(game, "erratic") && city === "washington") {
    return "Blocked in Washington (Erratic).";
  }
  if (hasLiability(world, seat, "cipher-decoded") && liabilityRegion(world, seat, "cipher-decoded") === cityDef(city).region) {
    return `Blocked in ${pack.regionNames[cityDef(city).region]} (Cipher Decoded).`;
  }
  return null;
}

function canGiveCity(world: World, giver: SeatId, city: CityId) {
  return world.game!.players[giver].location === city || currentOccupation(world, giver) === "research-assistant";
}

export function* intelExchanges(world: World, seat: SeatId) {
  const game = world.game!;
  const loc = game.players[seat].location;
  for (const target of game.seats) {
    if (target === seat || game.players[target].infiltration || game.players[target].location !== loc) continue;
    for (const direction of ["give", "take"] as const) {
      const { from: giver } = intelTransfer(seat, { direction, target });
      for (const card of game.players[giver].hand) {
        const city = cityOfCard(game, card);
        if (city && canGiveCity(world, giver, city)) {
          yield { city, action: { a: "share-intel" as const, target, direction, card } };
        }
      }
    }
  }
}

export function identifyRequirements(world: World, seat: SeatId, region: RegionId) {
  const remote = hasAsset(world, seat, "shortwave-radio");
  const cost = actionCost(world, seat, "identify-target-city");
  const where = remote ? "any safehouse" : `a safehouse in ${pack.regionNames[region]}`;
  return { remote, cost, where, price: priceText(cost, pack.regionNames[region]) };
}

export function neutralizeRestriction(world: World, seat: SeatId, city: CityId, entry?: ReturnType<typeof cityEntrySymptomEffect>) {
  const game = world.game!;
  if (hasLiability(world, seat, "authorities-watching") && game.locations[city].incidents > 0) {
    return `Blocked by Authorities Watching (Incident in ${cityDef(city).name}).`;
  }
  if (hasLiability(world, seat, "careless") && world.campaign.cities[city].controlCenter) {
    return `Blocked by Careless (Control Center in ${cityDef(city).name}).`;
  }
  if (!entry?.clearsSymptoms && hasLiability(world, seat, "symptomatic")) {
    const held = game.players[seat].hand.filter(id => isSymptomCard(game, id)).length;
    if (held + (entry?.symptomsGained ?? 0) >= 2) return "Blocked by Symptomatic (2+ Symptoms in hand).";
  }
}

/** Validates whether `seat` may execute `action` right now. Returns null if legal, else reason string. */
export function checkAction(world: World, seat: SeatId, action: Action, legacyTracking = false): string | null {
  const game = world.game;
  if (!game) return "No game in progress";
  if (game.active !== seat) return "Not your turn";
  if (hasPendingWork(world)) return "Resolve the pending choice first";
  const player = game.players[seat];
  const limit = actionLimit(world, seat, isFreeAction(action));
  if (limit) return limit;

  // Rule Q: While at an Infiltration site, you may do only Infiltrate, Enter/Exit, Complete Infiltration Objective, Unlock Hatchway, or free spend-action-token / help-from-sabik
  if (player.infiltration) {
    const allowedInSite = new Set<Action["a"]>([
      "exit-infiltration",
      "infiltrate",
      "complete-infiltration-objective",
      "unlock-hatchway",
      "spend-action-token",
      "tracking-device-peek",
      "use-help-from-sabik",
    ]);
    if (!allowedInSite.has(action.a)) {
      return "While at an Infiltration site, you may only Infiltrate, Exit, Unlock Hatchway, or complete the site objective";
    }
  }

  const loc = player.location;
  const locDef = cityDef(loc);
  const gameLoc = game.locations[loc];
  const occ = currentOccupation(world, seat);
  const spec = currentSpecialization(world, seat);

  switch (action.a) {
    case "spend-action-token":
      if (!hasRule(world.campaign, "E")) return "Action tokens are not unlocked.";
      if (player.actionTokens <= 0) return "No Action tokens.";
      return null;

    case "tracking-device-peek": {
      if (!hasAsset(world, seat, "tracking-device")) return "Requires Tracking Device.";
      if (game.threatDeck.length === 0) return "Threat deck is empty.";
      if (legacyTracking) return player.usedThisTurn.includes("tracking-device") ? "Already used this turn." : null;
      if (normalizeThreatStrataSizes(game).slice(0, TRACKING_DEVICE_LIMIT).every(size => size === 1)) {
        return "Top 2 Threat cards are already known.";
      }
      return null;
    }

    case "use-help-from-sabik":
      if (!(action.restriction in pack.restrictionById)) {
        return `Unknown restriction '${String(action.restriction)}'`;
      }
      if (
        world.campaign.helpFromSabikBoxesLeft === null ||
        world.campaign.helpFromSabikBoxesLeft <= 0
      ) {
        return "No uses left.";
      }
      if (game.ignoredRestrictionsThisTurn.includes(action.restriction)) {
        return "Already ignoring that Restriction this turn.";
      }
      if (!game.activeRestrictions.includes(action.restriction)) {
        return "That Restriction is not active.";
      }
      return null;

    case "drive": {
      const cityErr = badCity(action.to);
      if (cityErr) return cityErr;
      if (!areAdjacent(loc, action.to)) return `${cityDef(action.to).name} is not connected to ${locDef.name}.`;
      return checkCarryTeams(world, seat, action.carryTeams);
    }

    case "commercial-flight": {
      if (!player.hand.includes(action.card)) return "Card is not in your hand.";
      const targetCity = cityOfCard(game, action.card);
      if (!targetCity) return "Must use a City card.";
      if (targetCity === loc) return "Already in that city.";
      const targetDef = cityDef(targetCity);
      if (!commercialDestinations(world, seat).includes(targetDef.affiliation)) {
        return "Cannot fly commercially to Soviet cities.";
      }
      if (hasLiability(world, seat, "watch-list")) {
        if (gameLoc.incidents > 0) {
          return `Blocked by Watch List (Incident in ${locDef.name}).`;
        }
        if (game.locations[targetCity].incidents > 0) {
          return `Blocked by Watch List (Incident in ${targetDef.name}).`;
        }
      }
      // Restriction 56 (Hesitant): must discard an additional City card to Commercial Flight to a neutral city
      if (targetDef.affiliation === "neutral" && isRestrictionActive(game, "hesitant")) {
        if (!action.extraCard) return "Hesitant requires 1 extra City card.";
        if (action.extraCard === action.card) return "Extra card must be distinct.";
        if (!player.hand.includes(action.extraCard) || !cityOfCard(game, action.extraCard)) {
          return "Hesitant requires an extra City card from your hand.";
        }
      } else if (action.extraCard) {
        return "No extra card required for this flight.";
      }
      return checkCarryTeams(world, seat, action.carryTeams);
    }

    case "unrecorded-flight": {
      const cityErr = badCity(action.to);
      if (cityErr) return cityErr;
      if (!player.hand.includes(action.card)) return "Card is not in your hand.";
      if (cityOfCard(game, action.card) !== loc) return `You don't have the ${locDef.name} card.`;
      if (action.to === loc) return "Already in that city.";
      if (
        (locDef.affiliation === "soviet" && hasLiability(world, seat, "airports-alerted-soviet")) ||
        (locDef.affiliation === "neutral" && hasLiability(world, seat, "airports-alerted-neutral")) ||
        (locDef.affiliation === "allied" && hasLiability(world, seat, "airports-alerted-allied"))
      ) {
        return `Blocked from ${affiliationLabel(locDef.affiliation)} cities (Airports Alerted).`;
      }
      return checkCarryTeams(world, seat, action.carryTeams);
    }

    case "neutralize-agent": {
      if (gameLoc.agents <= 0) return `No agents in ${locDef.name}.`;
      const block = neutralizeRestriction(world, seat, loc);
      if (block) return block;
      const want = action.count === undefined ? 1 : action.count;
      if (want !== 1 && want !== 2) return "Choose 1 or 2 agents.";
      if (want === 2 && !hasAsset(world, seat, "gunbrella") && spec !== "deep-cover") {
        return "Need Gunbrella or Deep Cover to remove more than 1 agent.";
      }
      return null;
    }

    case "share-intel": {
      if (action.target === seat || !game.seats.includes(action.target)) return "Pick another player.";
      const other = game.players[action.target];
      if (other.infiltration || other.location !== loc) return `No other player in ${locDef.name}.`;
      const restriction = intelRestriction(world, seat);
      if (restriction) return restriction;
      const { from: giver } = intelTransfer(seat, action);
      const giverHand = game.players[giver].hand;
      if (!giverHand.includes(action.card)) return "Giver does not hold that card.";
      const cardCity = cityOfCard(game, action.card);
      if (!cardCity) return "Must be a City card.";
      if (!canGiveCity(world, giver, cardCity)) {
        return `Card must be ${locDef.name} (unless giver is Research Assistant).`;
      }
      // Restriction 58 (Soft): active player must discard a City card to do Share Intel
      if (isRestrictionActive(game, "soft")) {
        if (!action.extraDiscard) return "Soft requires 1 extra City card to discard.";
        if (!player.hand.includes(action.extraDiscard) || !cityOfCard(game, action.extraDiscard)) {
          return "Soft requires an extra City card from your hand.";
        }
        if (action.direction === "give" && action.extraDiscard === action.card) {
          return "Cannot discard the same card you are giving.";
        }
      } else if (action.extraDiscard) {
        return "No extra discard required.";
      }
      return null;
    }

    case "build-safehouse": {
      const placement = safehouseRefusal(game.locations, game.supplies.safehouses, loc, action.relocateFrom);
      if (placement) return placement;
      const needsOwnCard = occ !== "clinic-planner";
      if (needsOwnCard || action.card !== undefined) {
        if (!action.card || !player.hand.includes(action.card) || cityOfCard(game, action.card) !== loc) {
          return `You don't have the ${locDef.name} card.`;
        }
      }
      if (isRestrictionActive(game, "passive")) {
        if (!action.extraCard || !player.hand.includes(action.extraCard) || !cityOfCard(game, action.extraCard)) {
          return "Passive requires 1 extra City card.";
        }
        if (action.card && action.extraCard === action.card) return "Extra card must be distinct.";
      } else if (action.extraCard) {
        return "No extra card required.";
      }
      return null;
    }

    case "identify-target-city": {
      if (hasLiability(world, seat, "suspected-identify")) {
        return "Blocked by Suspected.";
      }
      const obj = game.objectives.find((o) => o.id === action.objective && o.status === "active");
      if (!obj || obj.kind !== "unknown-city") return "No searchable unknown target.";
      if (obj.targetRevealed) return "Target city is already known.";
      if (obj.noIdentifyAction) return "This target cannot be identified directly.";
      if (!obj.unknownRegion) return "Objective does not specify a region.";
      const { cost, remote, where, price } = identifyRequirements(world, seat, obj.unknownRegion);
      if (!gameLoc.safehouse || (!remote && locDef.region !== obj.unknownRegion)) {
        return `Go to ${where}.`;
      }
      const err = checkUniqueCityCardsInHand(world, seat, action.cards);
      if (err) return err;
      const regionName = pack.regionNames[obj.unknownRegion];
      const heldMatching = player.hand.filter((id) => {
        const city = cityOfCard(game, id);
        return city !== null && cityDef(city).region === obj.unknownRegion;
      }).length;
      if (heldMatching < cost.matching) {
        return `Need ${cost.matching} ${regionName} City cards${cost.extra ? " + 1 extra" : ""} (have ${heldMatching}).`;
      }
      const heldCities = player.hand.filter((id) => cityOfCard(game, id) !== null).length;
      if (heldCities < cost.total) return "Evasive requires 1 extra City card.";
      if (action.cards.length !== cost.total) return `${price}.`;
      const matchingRegionCount = action.cards.filter(
        (id) => cityDef(cityOfCard(game, id)!).region === obj.unknownRegion,
      ).length;
      if (matchingRegionCount < cost.matching) return `${price}.`;
      return null;
    }

    case "assemble-team": {
      const { cost, team, instruction: price } = assemblyRequirements(world, seat);
      const teams = Object.values(game.teams).filter(t => t.affiliation === locDef.affiliation);
      if (teams.every(t => t.city === loc)) return `All ${team} teams are already in ${locDef.name}.`;
      if (isRestrictionActive(game, "too-cautious") && loc === "washington") {
        return "Blocked in Washington (Too Cautious).";
      }
      const qualifying = cardsByAffiliation(game, seat)[locDef.affiliation];
      if (!gameLoc.safehouse) {
        return qualifying.length < cost.matching
          ? `No safehouse in ${locDef.name} (${qualifying.length}/${cost.matching} ${team} cards).`
          : `No safehouse in ${locDef.name}.`;
      }
      const err = checkUniqueCityCardsInHand(world, seat, action.cards);
      if (err) return err;
      if (qualifying.length < cost.matching) {
        return `Need ${cost.matching} ${team} City cards${cost.extra ? " + 1 extra" : ""} (have ${qualifying.length}).`;
      }
      const heldCities = player.hand.filter((id) => cityOfCard(game, id) !== null).length;
      if (heldCities < cost.total) return "Arrogant requires 1 extra City card.";
      if (action.cards.length !== cost.total) return `${price}.`;
      const matchingAff = action.cards.filter(id => qualifying.includes(id)).length;
      if (matchingAff < cost.matching) return `${price}.`;
      const unused = teams.find(t => t.city === null);
      if (!unused) {
        if (
          !action.relocateTeam ||
          game.teams[action.relocateTeam]?.affiliation !== locDef.affiliation ||
          game.teams[action.relocateTeam]?.city === null ||
          game.teams[action.relocateTeam]?.city === loc
        ) {
          return `All ${team} teams are on the board — pick one to move.`;
        }
      } else if (action.relocateTeam) {
        return "An unused team of this affiliation is still in supply.";
      }
      return null;
    }

    case "drive-team": {
      const cityErr = badCity(action.to);
      if (cityErr) return cityErr;
      const team = game.teams[action.team];
      if (!team || !team.city) return "That team is not on the board.";
      if (!areAdjacent(team.city, action.to)) return `${cityDef(action.to).name} is not connected to the team's city.`;
      if (isRestrictionActive(game, "callous") && !gameLoc.safehouse) {
        return "Must be at a safehouse (Callous).";
      }
      if (
        hasLiability(world, seat, "tracked") &&
        liabilityRegion(world, seat, "tracked") === locDef.region
      ) {
        return `Blocked in ${pack.regionNames[locDef.region]} (Tracked).`;
      }
      if (hasLiability(world, seat, "suspected-allied-team") && team.affiliation === "allied") {
        return "Cannot move Allied teams (Suspected).";
      }
      return null;
    }

    case "acquire-targets": {
      if (isRestrictionActive(game, "oversight-required") && loc !== "washington") {
        return "Must be in Washington (Oversight Required).";
      }
      const obj = game.objectives.find((o) => o.id === action.objective && o.status === "active");
      if (!obj) return "Not an active objective.";
      const req = objectiveTeamCount(obj);
      const cities = objectiveCities(world, obj);
      const short = (id: CityId) => activeTeamsInCity(game, id).length < req;
      const needed = (id: CityId) => {
        const { affiliation, name } = cityDef(id);
        const team = affiliationLabel(affiliation);
        return `Need ${req} active ${team} ${req === 1 ? "team" : "teams"} in ${name}.`;
      };
      if (obj.kind === "unknown-city" && !obj.targetRevealed) {
        if (cities.every(short)) return `Need ${req} active ${req === 1 ? "team" : "teams"} in a possible target city.`;
        return null;
      }
      if (obj.kind === "known-cities" || obj.kind === "unknown-city" || obj.kind === "bug-existing-control-center") {
        if (!cities.length) return "No target in this region.";
        const missing = cities.filter(short);
        if (!missing.length) return null;
        if (missing.length > 1 && new Set(missing.map(id => cityDef(id).affiliation)).size === 1) {
          const team = affiliationLabel(cityDef(missing[0]!).affiliation);
          const names = missing.map(id => cityDef(id).name).join(" and ");
          return `Need ${req} active ${team} ${req === 1 ? "team" : "teams"} in ${names}.`;
        }
        return needed(missing[0]!);
      }
      if (obj.kind === "quarantine-exposed") {
        const target = action.targetCity;
        if (!target) {
          const region = obj.region ? pack.regionNames[obj.region] : "the target region";
          if (!cities.length) return `No Exposed city in ${region}.`;
          if (cities.every(short)) {
            const where = cities.length === 1 ? cityDef(cities[0]!).name : `an Exposed city in ${region}`;
            return `Need ${req} active teams in ${where}.`;
          }
          return "Choose an Exposed city to quarantine.";
        }
        const cityErr = badCity(target);
        if (cityErr) return cityErr;
        if (cityDef(target).region !== obj.region) return "Target city is not in the objective region.";
        if (world.campaign.cities[target].exposedIntensity === null) return "That city is not Exposed.";
        if (short(target)) return needed(target);
        return null;
      }
      return "Cannot use Acquire Targets on this objective.";
    }

    case "treat":
      if (spec !== "treat") return "Requires an Allied alias (Treat).";
      if (gameLoc.diseaseCubes <= 0) return `No disease cubes in ${locDef.name}.`;
      return null;

    case "disrupt-trial": {
      if (!hasRule(world.campaign, "L")) return "Disrupt Trial is not unlocked.";
      const obj = game.objectives.find((o) => o.id === action.objective && o.status === "active");
      if (!obj || obj.kind !== "disrupt-trial") return "Not an active Disrupt Trial objective.";
      const { disrupted, remaining } = trialCoverage(world, obj);
      if (obj.trialRequireAll) {
        if (!disrupted.length || remaining.length) {
          return "Need an active team in every remaining trial city.";
        }
      } else if (!disrupted.length) {
        return "Need an active team in at least 1 trial city.";
      }
      return null;
    }

    case "change-alias": {
      if (!hasRule(world.campaign, "M")) return "Change Alias is not unlocked.";
      if (!gameLoc.safehouse) return "Must be at a safehouse.";
      if (!player.passport) return "Temporary aliases cannot switch.";
      if (player.activeAlias === action.affiliation) return "Already using that alias.";
      const targetAlias = world.campaign.passports[player.passport].aliases[action.affiliation];
      if (!targetAlias.created) return "That alias is not created yet.";
      if (targetAlias.burned) return "That alias is burned.";
      return null;
    }

    case "create-checkpoint": {
      if (!hasRule(world.campaign, "N")) return "Create Checkpoint is not unlocked.";
      const { restriction, missing } = checkpointRequirements(world, seat);
      if (restriction) return restriction;
      const cityErr = badCity(action.neighbor);
      if (cityErr) return cityErr;
      if (!player.hand.includes(action.card)) return "Card not in hand.";
      const cardCity = cityOfCard(game, action.card);
      if (!cardCity || cityDef(cardCity).affiliation !== locDef.affiliation) {
        return missing;
      }
      return checkpointRefusal(game, loc, action.neighbor, action.relocateFrom);
    }

    case "get-treatment": {
      if (!hasRule(world.campaign, "O")) return "Get Treatment is not unlocked.";
      if (!gameLoc.safehouse) return "Must be at a safehouse.";
      if (!player.hand.includes(action.card) || !isSymptomCard(game, action.card)) {
        return "No Symptom cards in hand.";
      }
      return null;
    }

    case "disable-satellite": {
      if (!hasRule(world.campaign, "T")) return "Disable Satellite is not unlocked.";
      if (hasLiability(world, seat, "bad-cover-story")) {
        return "Blocked by Bad Cover Story.";
      }
      const cc = world.campaign.cities[loc];
      if (!cc.controlCenter) {
        return `No Control Center in ${locDef.name}.`;
      }
      if (!cc.bugged) {
        return `Control Center in ${locDef.name} is not bugged.`;
      }
      if (!game.satellites.includes(locDef.region)) {
        return `No active Satellite in ${pack.regionNames[locDef.region]}.`;
      }
      return null;
    }

    case "enter-infiltration": {
      if (!hasRule(world.campaign, "P")) return "Enter/Exit Infiltration Site is not unlocked.";
      const activeSite = game.infiltrationSites[action.site];
      if (!activeSite) return "That infiltration site is not in play.";
      const siteDef = pack.sites[action.site];
      if (loc !== siteDef.city) return `Go to ${cityDef(siteDef.city).name}.`;
      const alias = activeAliasOf(world, seat);
      if (!alias || alias.affiliation !== siteDef.requiredAffiliation) {
        return `Need ${siteDef.requiredAffiliation === "allied" ? "an" : "a"} ${affiliationLabel(siteDef.requiredAffiliation)} alias.`;
      }
      return null;
    }

    case "exit-infiltration": {
      if (!player.infiltration) return "Not in an infiltration site.";
      const siteDef = pack.sites[player.infiltration.site];
      if (player.infiltration.room !== siteDef.entrance) {
        return "Must be in the Entrance.";
      }
      return null;
    }

    case "infiltrate": {
      if (!hasRule(world.campaign, "Q")) return "Infiltrate is not unlocked.";
      if (!player.infiltration) return "Must be in an infiltration site.";
      const { site, room } = player.infiltration;
      const edge = findInfiltrationEdge(site, room, action.to);
      if (!edge) return "Room is not connected to your current room.";
      if (edge.hatchway) {
        if (!hasRule(world.campaign, "S") || !world.campaign.pearlTunnels.includes(edge.id)) {
          return "Hatchway needs a Tunnel sticker.";
        }
        if (action.revealCards.length !== 1) return "Need 1 City card.";
        const err = checkUniqueCityCardsInHand(world, seat, action.revealCards);
        if (err) return err;
        return null;
      }
      const tokens = game.infiltrationSites[site]!.tokens.filter((t) => t.edgeId === edge.id);
      if (tokens.some((t) => !t.revealed)) return "Security tokens must be revealed first.";
      const required = tokens.map(t => t.symbol);
      if (canSatisfySecurityTokens(world, seat, required, action.revealCards)) return null;
      const cards = player.hand.filter(id => cityOfCard(game, id));
      const missing = required.filter(symbol => !canSatisfySecurityTokens(world, seat, [symbol], cards));
      if (missing.length) return `Need ${missing.map(formatSecuritySymbol).join(" + ")} in hand.`;
      const symbols = required.map(formatSecuritySymbol).join(" + ");
      if (!canSatisfySecurityTokens(world, seat, required, cards)) {
        return `Need separate City cards for ${symbols}.`;
      }
      return `Show City cards matching ${symbols}.`;
    }

    case "complete-infiltration-objective": {
      if (!player.infiltration) return "Must be in an infiltration site.";
      const obj = game.objectives.find((o) => o.id === action.objective && o.status === "active");
      if (!obj || obj.kind !== "infiltration") return "Not an active site objective.";
      if (
        player.infiltration.site !== obj.infiltrationSite ||
        player.infiltration.room !== obj.infiltrationRoom
      ) {
        return `Must be in ${pack.roomById[obj.infiltrationRoom!].name}.`;
      }
      const err = checkUniqueCityCardsInHand(world, seat, action.cards);
      if (err) return err;
      const need = obj.infiltrationDiscardCount ?? 3;
      const handCities = player.hand.filter((id) => cityOfCard(game, id) !== null);
      const qualifying = obj.infiltrationDiscardAffiliation
        ? handCities.filter((id) => cityDef(cityOfCard(game, id)!).affiliation === obj.infiltrationDiscardAffiliation)
        : handCities;
      const aff = obj.infiltrationDiscardAffiliation ? ` ${affiliationLabel(obj.infiltrationDiscardAffiliation)}` : "";
      if (qualifying.length < need) {
        return `Need ${need}${aff} City cards (have ${qualifying.length}).`;
      }
      if (action.cards.length !== need) return `Must discard ${need} City cards.`;
      if (obj.infiltrationDiscardAffiliation) {
        const allMatch = action.cards.every(
          (id) => cityDef(cityOfCard(game, id)!).affiliation === obj.infiltrationDiscardAffiliation,
        );
        if (!allMatch) {
          return `All ${need} cards must be${aff} City cards.`;
        }
      }
      return null;
    }

    case "unlock-hatchway": {
      if (!hasRule(world.campaign, "U")) return "Unlock Hatchway is not unlocked.";
      if (!player.infiltration || player.infiltration.site !== "pearl") {
        return "Must be in PEARL Compound.";
      }
      if (world.campaign.availableTunnels <= 0) return "No Tunnel stickers left.";
      const edge = pack.sites.pearl.edges.find((e) => e.id === action.edgeId && e.hatchway);
      if (!edge) return "Not a PEARL hatchway.";
      if (edge.a !== player.infiltration.room && edge.b !== player.infiltration.room) {
        return "Hatchway is not in your current room.";
      }
      if (world.campaign.pearlTunnels.includes(edge.id)) return "Hatchway already has a Tunnel.";
      const err = checkUniqueCityCardsInHand(world, seat, action.cards);
      if (err) return err;
      const sum = action.cards.reduce((acc, id) => acc + cityDef(cityOfCard(game, id)!).keypad, 0);
      if (sum < 10) return `Hand keypad total is ${sum} (need 10+).`;
      return null;
    }

    // --- Occupation actions ---
    case "coordinator-move": {
      if (occ !== "medical-conference-coordinator") {
        return "Requires Medical Conference Coordinator occupation";
      }
      const cityErr = badCity(action.to);
      if (cityErr) return cityErr;
      if (action.target.kind === "team") {
        const team = game.teams[action.target.team];
        if (!team || !team.city) return "Team is not on the board";
        const dist = cityDistance(team.city, action.to);
        if (dist < 1 || dist > 3) return "Target city must be 1 to 3 cities away";
        return null;
      }
      if (action.target.seat === seat || !game.seats.includes(action.target.seat)) {
        return "Must move a different player's pawn";
      }
      const other = game.players[action.target.seat];
      if (other.infiltration) return "Cannot move a pawn that is inside an Infiltration site";
      const dist = cityDistance(other.location, action.to);
      if (dist < 1 || dist > 3) return "Target city must be 1 to 3 cities away";
      return null;
    }

    case "clinic-planner-flight": {
      if (occ !== "clinic-planner") return "Requires Clinic Planner occupation";
      const cityErr = badCity(action.to);
      if (cityErr) return cityErr;
      if (!gameLoc.safehouse) return "Must be at a safehouse";
      if (!player.hand.includes(action.card) || !cityOfCard(game, action.card)) {
        return "Must discard a City card from your hand";
      }
      if (action.to === loc) return "Already in that city";
      return null;
    }

    case "aluminum-take": {
      if (occ !== "aluminum-salesperson") return "Requires Aluminum Salesperson occupation";
      const spent = occupationUseRefusal(player, occ);
      if (spent) return spent;
      if (action.from === seat || !game.seats.includes(action.from)) return "Choose another player";
      const other = game.players[action.from];
      if (other.infiltration || other.location !== loc) return "Other player must be in your city";
      if (!other.hand.includes(action.card) || !cityOfCard(game, action.card)) {
        return "Card must be a City card in the other player's hand";
      }
      return null;
    }

    case "cargo-pilot-flight": {
      if (occ !== "cargo-pilot") return "Requires Cargo Pilot occupation";
      const cityErr = badCity(action.to);
      if (cityErr) return cityErr;
      if (action.to === loc) return "Already in that city";
      if (!game.locations[action.to].safehouse) return "Destination must have a safehouse";
      return checkCarryTeams(world, seat, action.carryTeams);
    }

    case "first-assistant-draw": {
      if (occ !== "first-assistant") return "Requires First Assistant to Politburo Minister occupation";
      const spent = occupationUseRefusal(player, occ);
      if (spent) return spent;
      if (!game.playerDiscard.includes(action.card)) return "Card is not in Player discard pile";
      const cId = cityOfCard(game, action.card);
      if (!cId || cityDef(cId).affiliation !== "soviet") return "Must draw a Soviet City card";
      return null;
    }

    // --- Asset actions ---
    case "visa-move": {
      const asset = findAsset(world, seat, action.asset);
      if (!asset || pack.assetById[asset.id].category !== "visa" || !asset.city) {
        return "You do not have that Visa on your active alias.";
      }
      if (asset.city === loc) return `Already in ${cityDef(asset.city).name}.`;
      return checkCarryTeams(world, seat, action.carryTeams);
    }

    case "shop-owner-swap": {
      const contact = findAsset(world, seat, "shop-owner");
      if (!contact || !contact.city) return "Requires Shop Owner contact.";
      if (loc !== contact.city) return `Must be in ${cityDef(contact.city).name}.`;
      if (!Array.isArray(action.discardCards) || action.discardCards.length !== 2) {
        return "Choose 2 City cards to trade.";
      }
      const err = checkUniqueCityCardsInHand(world, seat, action.discardCards);
      if (err) return err;
      if (!game.playerDiscard.includes(action.takeCard) || !cityOfCard(game, action.takeCard)) {
        return "No City cards in discard.";
      }
      return null;
    }

    case "crime-boss-remove": {
      const contact = findAsset(world, seat, "crime-boss");
      if (!contact || !contact.city) return "Requires Crime Boss contact.";
      const cityErr = badCity(action.city);
      if (cityErr) return cityErr;
      if (player.usedThisTurn.includes("crime-boss")) return "Already used this turn.";
      if (action.city !== contact.city && !areAdjacent(contact.city, action.city)) {
        return `Must be ${cityDef(contact.city).name} or an adjacent city.`;
      }
      if (game.locations[action.city].agents <= 0) return `No agents in ${cityDef(action.city).name}.`;
      return null;
    }

    case "politician-give": {
      const contact = findAsset(world, seat, "politician");
      if (!contact || !contact.city) return "Requires Politician contact.";
      if (player.usedThisTurn.includes("politician")) return "Already used this turn.";
      if (loc !== contact.city) return `Must be in ${cityDef(contact.city).name}.`;
      if (action.to === seat || !game.seats.includes(action.to)) return "Choose another player.";
      if (!player.hand.includes(action.card) || !cityOfCard(game, action.card)) {
        return "No City cards in hand.";
      }
      return null;
    }

    case "field-medic-treat": {
      const contact = findAsset(world, seat, "field-medic");
      if (!contact || !contact.city) return "Requires Field Medic contact.";
      const cityErr = badCity(action.city);
      if (cityErr) return cityErr;
      if (action.city !== contact.city && !areAdjacent(contact.city, action.city)) {
        return `Must be ${cityDef(contact.city).name} or an adjacent city.`;
      }
      if (game.locations[action.city].diseaseCubes <= 0) return `No disease cubes in ${cityDef(action.city).name}.`;
      return null;
    }

    case "cobbler-convert": {
      const contact = findAsset(world, seat, "cobbler");
      if (!contact || !contact.city) return "Requires Cobbler contact.";
      const team = game.teams[action.team];
      if (!team || team.city !== contact.city) {
        return `No team in ${cityDef(contact.city).name}.`;
      }
      const err = checkUniqueCityCardsInHand(world, seat, action.cards);
      if (err) return err;
      if (action.cards.length !== 3) return "Need 3 City cards of the same affiliation.";
      const targetAff = cityDef(cityOfCard(game, action.cards[0]!)!).affiliation;
      if (!action.cards.every((id) => cityDef(cityOfCard(game, id)!).affiliation === targetAff)) {
        return "All 3 cards must share the same affiliation.";
      }
      if (team.affiliation === targetAff) return "Team already has that affiliation.";
      const replacement = unusedTeam(game, targetAff);
      if (!replacement) return `No unused ${affiliationLabel(targetAff)} team left.`;
      return null;
    }

    case "test-pilot-remove-satellite": {
      const contact = findAsset(world, seat, "test-pilot");
      if (!contact || !contact.city) return "Requires Test Pilot contact.";
      if (loc !== contact.city) return `Must be in ${cityDef(contact.city).name}.`;
      if (!game.satellites.includes(action.region)) return "No Satellites in play.";
      return null;
    }

    case "spy-camera-draw": {
      if (!hasAsset(world, seat, "spy-camera")) return "Requires Spy Camera.";
      const matching = game.playerDiscard.find((id) => cityOfCard(game, id) === loc);
      if (!matching) return `${locDef.name} is not in discard.`;
      return null;
    }

    case "auth-424-remove": {
      if (!hasAsset(world, seat, "auth-424")) return "Requires Authorization Code 424.";
      const cityErr = badCity(action.city);
      if (cityErr) return cityErr;
      if (player.usedThisTurn.includes("auth-424")) return "Already used this turn.";
      if (!areAdjacent(loc, action.city)) return "Target city must be adjacent.";
      if (game.locations[action.city].agents <= 0) return `No agents in ${cityDef(action.city).name}.`;
      return null;
    }

    case "auth-715-clear": {
      if (!hasAsset(world, seat, "auth-715")) return "Requires Authorization Code 715.";
      const cityErr = badCity(action.city);
      if (cityErr) return cityErr;
      if (activeTeamsInCity(game, action.city).length === 0) {
        return "City needs an active team.";
      }
      if (game.locations[action.city].agents <= 0) return `No agents in ${cityDef(action.city).name}.`;
      return null;
    }

    case "auth-405-move-team": {
      if (!hasAsset(world, seat, "auth-405")) return "Requires Authorization Code 405.";
      const team = game.teams[action.team];
      if (!team || !team.city) return "No teams on the board.";
      if (!player.hand.includes(action.card) || !cityOfCard(game, action.card)) {
        return "No City cards in hand.";
      }
      const target = cityOfCard(game, action.card)!;
      if (team.city === target) return `Team is already in ${cityDef(target).name}.`;
      return null;
    }

    case "black-book-safehouse": {
      if (!hasAsset(world, seat, "black-book")) return "Requires Black Book.";
      if (!player.hand.includes(action.card)) return "Card is not in your hand.";
      const target = cityOfCard(game, action.card);
      if (!target) return "Must discard a City card.";
      return safehouseRefusal(game.locations, game.supplies.safehouses, target, action.relocateFrom);
    }

    case "experimental-medicine-treat":
      if (!hasAsset(world, seat, "experimental-medicine")) return "Requires Experimental Medicine.";
      if (gameLoc.diseaseCubes <= 0) return `No disease cubes in ${locDef.name}.`;
      return null;

    case "unapproved-supplements-treat": {
      if (!hasAsset(world, seat, "unapproved-supplements")) return "Requires Unapproved Supplements.";
      const cityErr = badCity(action.city);
      if (cityErr) return cityErr;
      if (!areAdjacent(loc, action.city)) return "Target city must be adjacent.";
      if (game.locations[action.city].diseaseCubes <= 0) return `No disease cubes in ${cityDef(action.city).name}.`;
      return null;
    }
  }
}

export function applyAction(world: World, seat: SeatId, action: Action, discardUnspecifiedTarget = false): void {
  const game = world.game!;
  const player = game.players[seat];
  const loc = player.location;
  const free = isFreeAction(action);
  if (!free) game.actionsLeft -= 1;

  const cost = free ? 0 : 1;
  const stats = activeAliasOf(world, seat)?.stats;

  switch (action.a) {
    case "spend-action-token":
      player.actionTokens -= 1;
      game.supplies.actionTokens += 1;
      game.actionsLeft += 1;
      log(game, { t: "action", seat, action: action.a, detail: "Spent 1 Action token (+1 action)", cost: 0 });
      break;

    case "tracking-device-peek": {
      peekThreatTop(game, TRACKING_DEVICE_LIMIT);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: "Inspected the Threat deck with Tracking Device",
        cost: 0,
      });
      break;
    }

    case "use-help-from-sabik":
      world.campaign.helpFromSabikBoxesLeft! -= 1;
      game.ignoredRestrictionsThisTurn.push(action.restriction);
      if (world.campaign.helpFromSabikBoxesLeft === 0) {
        world.campaign.helpFromSabikBoxesLeft = null;
      }
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Help from Sabik ignored ${pack.restrictionById[action.restriction].name} for this turn`,
        cost: 0,
      });
      break;

    case "drive":
      log(game, { t: "action", seat, action: action.a, detail: `Drove to ${cityDef(action.to).name}`, cost });
      enterCity(world, seat, action.to, { by: "drive", carryTeams: action.carryTeams });
      checkAndCompletePursuitObjective(world, seat);
      break;

    case "commercial-flight": {
      const dest = cityOfCard(game, action.card)!;
      const keptCard = keepsFlightCard(game, dest);
      if (!keptCard) {
        discardFromHand(game, seat, action.card);
      }
      let extraNote = "";
      if (action.extraCard) {
        const extraCity = cityOfCard(game, action.extraCard);
        const extraCardObj = game.playerCards[action.extraCard];
        const extraName = extraCity
          ? cityDef(extraCity).name
          : extraCardObj?.kind === "event"
            ? pack.eventById[extraCardObj.event].name
            : action.extraCard;
        discardFromHand(game, seat, action.extraCard);
        extraNote = `; Hesitant discarded ${extraName}`;
      }
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Commercial Flight to ${cityDef(dest).name} (${keptCard ? "revealed & kept" : "discarded"} ${cityDef(dest).name}${extraNote})`,
        cost,
      });
      enterCity(world, seat, dest, { by: "commercial-flight", carryTeams: action.carryTeams });
      checkAndCompletePursuitObjective(world, seat);
      break;
    }

    case "unrecorded-flight":
      discardFromHand(game, seat, action.card);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Unrecorded Flight to ${cityDef(action.to).name} (discarded ${cityDef(loc).name})`,
        cost,
      });
      enterCity(world, seat, action.to, { by: "unrecorded-flight", carryTeams: action.carryTeams });
      checkAndCompletePursuitObjective(world, seat);
      break;

    case "neutralize-agent": {
      const gameLoc = game.locations[loc];
      let toRemove: number = action.count ?? 1;
      if (currentSpecialization(world, seat) === "deep-cover") {
        toRemove = gameLoc.agents;
      } else if (hasAsset(world, seat, "gunbrella") && action.count === undefined) {
        toRemove = Math.min(2, gameLoc.agents);
      } else {
        toRemove = Math.min(toRemove, gameLoc.agents);
      }
      gameLoc.agents -= toRemove;
      game.supplies.agents += toRemove;
      if (stats) stats.neutralized += toRemove;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Neutralized ${toRemove} agent(s) in ${cityDef(loc).name}`,
        cost,
      });
      break;
    }

    case "share-intel":
    case "politician-give":
    case "aluminum-take": {
      const { from, to } = intelTransfer(seat, action);
      const fromHand = game.players[from].hand;
      fromHand.splice(fromHand.indexOf(action.card), 1);
      game.players[to].hand.push(action.card);
      const city = cityDef(cityOfCard(game, action.card)!).name;
      let detail: string;
      if (action.a === "aluminum-take") {
        player.usedThisTurn.push("aluminum-take");
        detail = `Aluminum Salesperson took ${city} from ${from}`;
      } else if (action.a === "politician-give") {
        player.usedThisTurn.push("politician");
        detail = `Politician gave ${city} to ${to}`;
      } else {
        detail = action.direction === "give" ? `Gave ${city} to ${to}` : `Took ${city} from ${from}`;
        if (action.extraDiscard) {
          const extra = cityOfCard(game, action.extraDiscard);
          detail += ` (Soft: discarded ${extra ? cityDef(extra).name : action.extraDiscard})`;
          discardFromHand(game, seat, action.extraDiscard);
        }
      }
      log(game, { t: "action", seat, action: action.a, detail, cost });
      ensureHandLimitDecisions(world);
      break;
    }

    case "build-safehouse": {
      if (action.card) discardFromHand(game, seat, action.card);
      if (action.extraCard) discardFromHand(game, seat, action.extraCard);
      const detail = placeSafehouse(game, loc, action.relocateFrom, "action");
      if (stats) stats.safehouses++;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail,
        cost,
      });
      break;
    }

    case "identify-target-city": {
      const obj = game.objectives.find((o) => o.id === action.objective)!;
      const { reveal, extra } = actionCost(world, seat, action.a);
      let cardNote = "";
      if (!reveal) {
        for (const id of action.cards) discardFromHand(game, seat, id);
      } else if (extra) {
        // Electrician replaces discarding the required region cards with revealing them,
        // but Evasive's additional City card must still be discarded.
        const extraCard =
          action.cards.find(
            (id) => !obj.unknownRegion || cityDef(cityOfCard(game, id)!).region !== obj.unknownRegion,
          ) ?? action.cards[action.cards.length - 1]!;
        discardFromHand(game, seat, extraCard);
        const extraCity = cityOfCard(game, extraCard);
        cardNote = ` (Electrician revealed region cards; discarded ${extraCity ? cityDef(extraCity).name : extraCard} for Evasive)`;
      } else {
        cardNote = " (Electrician revealed cards)";
      }
      obj.targetRevealed = true;
      const targetCity = obj.hiddenCardId ? cityOfCard(game, obj.hiddenCardId) : null;
      if (targetCity) obj.revealedTargetCity = targetCity;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Identified target city for ${obj.title}: ${targetCity ? cityDef(targetCity).name : "unknown"}${cardNote}`,
        cost,
      });
      break;
    }

    case "assemble-team": {
      for (const id of action.cards) discardFromHand(game, seat, id);
      const aff = cityDef(loc).affiliation;
      const team = action.relocateTeam
        ? game.teams[action.relocateTeam]!
        : unusedTeam(game, aff)!;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Assembled ${aff} team (${team.id}) in ${cityDef(loc).name}`,
        cost,
      });
      moveTeam(world, team.id, loc, "assemble-team");
      checkAndCompletePursuitObjective(world, seat);
      break;
    }

    case "drive-team":
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Drove team ${action.team} to ${cityDef(action.to).name}`,
        cost,
      });
      moveTeam(world, action.team, action.to, "drive-team");
      if (stats) stats.teamsDriven++;
      checkAndCompletePursuitObjective(world, seat);
      break;

    case "acquire-targets": {
      const obj = game.objectives.find((o) => o.id === action.objective)!;
      if (obj.kind === "unknown-city") {
        const targetCity = obj.hiddenCardId ? cityOfCard(game, obj.hiddenCardId)! : undefined;
        obj.targetRevealed = true;
        if (targetCity) obj.revealedTargetCity = targetCity;
        const ok = targetCity !== undefined && activeTeamsInCity(game, targetCity).length >= objectiveTeamCount(obj);
        obj.status = ok ? "completed" : "failed";
        log(game, {
          t: "action",
          seat,
          action: action.a,
          detail: `Acquire Targets on ${obj.title} (target was ${targetCity ? cityDef(targetCity).name : "?"}): ${ok ? "COMPLETED" : "FAILED"}`,
          cost,
        });
        log(game, {
          t: "objective",
          objective: obj.id,
          status: obj.status,
          detail: `${obj.title} (${targetCity ? cityDef(targetCity).name : "?"})`,
        });
        readDebrief(world, ok ? obj.debriefComplete : obj.debriefFail, {
          seat,
          objective: obj,
          targetCity,
          discardUnspecifiedTarget,
        });
        checkAllObjectivesResolved(world);
        break;
      }

      obj.status = "completed";
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Acquire Targets completed ${obj.title}`,
        cost,
      });
      log(game, {
        t: "objective",
        objective: obj.id,
        status: "completed",
        detail: obj.title,
      });
      readDebrief(world, obj.debriefComplete, {
        seat,
        objective: obj,
        targetCity: action.targetCity,
      });
      checkAllObjectivesResolved(world);
      break;
    }

    case "treat":
      game.locations[loc].diseaseCubes -= 1;
      game.supplies.diseaseCubes += 1;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Treated 1 Disease cube in ${cityDef(loc).name}`,
        cost,
      });
      break;

    case "disrupt-trial": {
      const obj = game.objectives.find((o) => o.id === action.objective)!;
      const { cities, disrupted } = trialCoverage(world, obj);
      obj.status = "completed";
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Disrupted trial in ${disrupted.map((c) => cityDef(c).name).join(", ")}`,
        cost,
      });
      log(game, {
        t: "objective",
        objective: obj.id,
        status: "completed",
        detail: `${obj.title} (disrupted ${disrupted.length}/${cities.length})`,
      });
      if (hasLiability(world, seat, "incautious")) {
        giveSymptoms(world, seat, 2, "Incautious");
        ensureHandLimitDecisions(world);
      }
      readDebrief(world, obj.debriefComplete, {
        seat,
        objective: obj,
        disruptedCities: disrupted,
      });
      checkAllObjectivesResolved(world);
      break;
    }

    case "change-alias":
      player.activeAlias = action.affiliation;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Switched alias to ${action.affiliation}`,
        cost,
      });
      ensureHandLimitDecisions(world);
      break;

    case "create-checkpoint": {
      discardFromHand(game, seat, action.card);
      const detail = placeCheckpoint(game, loc, action.neighbor, action.relocateFrom);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail,
        cost,
      });
      break;
    }

    case "get-treatment":
      discardFromHand(game, seat, action.card);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Returned Symptom card in ${cityDef(loc).name}`,
        cost,
      });
      break;

    case "disable-satellite": {
      const region = cityDef(loc).region;
      game.satellites = game.satellites.filter((r) => r !== region);
      game.supplies.satellites += 1;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Disabled Satellite in ${pack.regionNames[region]}`,
        cost,
      });
      log(game, { t: "satellite", region, action: "disabled" });
      break;
    }

    case "enter-infiltration": {
      const siteDef = pack.sites[action.site];
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Entered ${siteDef.name}`,
        cost,
      });
      enterInfiltrationRoom(world, seat, action.site, siteDef.entrance);
      if (hasAsset(world, seat, "infrared-goggles") && !player.usedThisTurn.includes("infrared-goggles")) {
        player.usedThisTurn.push("infrared-goggles");
        const got = giveActionTokens(game, seat, 2);
        if (got > 0) log(game, { t: "note", text: `Infrared Goggles granted ${got} Action token(s)` });
      }
      break;
    }

    case "exit-infiltration": {
      const siteDef = pack.sites[player.infiltration!.site];
      player.infiltration = null;
      player.location = siteDef.city;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Exited ${siteDef.name} back to ${cityDef(siteDef.city).name}`,
        cost,
      });
      if (hasAsset(world, seat, "infrared-goggles") && !player.usedThisTurn.includes("infrared-goggles")) {
        player.usedThisTurn.push("infrared-goggles");
        const got = giveActionTokens(game, seat, 2);
        if (got > 0) log(game, { t: "note", text: `Infrared Goggles granted ${got} Action token(s)` });
      }
      break;
    }

    case "infiltrate": {
      const { site } = player.infiltration!;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Infiltrated to ${pack.roomById[action.to].name} (revealed ${action.revealCards.length} card(s))`,
        cost,
      });
      enterInfiltrationRoom(world, seat, site, action.to);
      break;
    }

    case "complete-infiltration-objective": {
      const obj = game.objectives.find((o) => o.id === action.objective)!;
      for (const id of action.cards) discardFromHand(game, seat, id);
      obj.status = "completed";
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Completed Infiltration objective: ${obj.title}`,
        cost,
      });
      log(game, {
        t: "objective",
        objective: obj.id,
        status: "completed",
        detail: obj.title,
      });
      readDebrief(world, obj.debriefComplete, { seat, objective: obj });
      checkAllObjectivesResolved(world);
      break;
    }

    case "unlock-hatchway": {
      for (const id of action.cards) discardFromHand(game, seat, id);
      world.campaign.pearlTunnels.push(action.edgeId);
      world.campaign.availableTunnels -= 1;
      const edge = pack.sites.pearl.edges.find((e) => e.id === action.edgeId)!;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Unlocked Hatchway tunnel between ${pack.roomById[edge.a].name} and ${pack.roomById[edge.b].name}`,
        cost,
      });
      break;
    }

    case "coordinator-move": {
      if (action.target.kind === "team") {
        log(game, {
          t: "action",
          seat,
          action: action.a,
          detail: `Medical Conference Coordinator moved team ${action.target.team} to ${cityDef(action.to).name}`,
          cost,
        });
        moveTeam(world, action.target.team, action.to, "coordinator");
        if (stats) stats.teamsDriven++;
        checkAndCompletePursuitObjective(world, seat);
      } else {
        log(game, {
          t: "action",
          seat,
          action: action.a,
          detail: `Medical Conference Coordinator moved ${action.target.seat} to ${cityDef(action.to).name}`,
          cost,
        });
        enterCity(world, action.target.seat, action.to, { by: "coordinator" });
      }
      break;
    }

    case "clinic-planner-flight": {
      const discCity = cityOfCard(game, action.card);
      discardFromHand(game, seat, action.card);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Clinic Planner flew to ${cityDef(action.to).name}${discCity ? ` (discarded ${cityDef(discCity).name})` : ""}`,
        cost,
      });
      enterCity(world, seat, action.to, { by: "clinic-planner" });
      break;
    }

    case "cargo-pilot-flight":
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Cargo Pilot flew to safehouse in ${cityDef(action.to).name}`,
        cost,
      });
      enterCity(world, seat, action.to, { by: "cargo-pilot", carryTeams: action.carryTeams });
      checkAndCompletePursuitObjective(world, seat);
      break;

    case "first-assistant-draw": {
      player.usedThisTurn.push("first-assistant");
      const idx = game.playerDiscard.indexOf(action.card);
      game.playerDiscard.splice(idx, 1);
      player.hand.push(action.card);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `First Assistant drew ${cityDef(cityOfCard(game, action.card)!).name} from discard`,
        cost,
      });
      ensureHandLimitDecisions(world);
      break;
    }

    case "visa-move": {
      const asset = findAsset(world, seat, action.asset)!;
      const to = asset.city!;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Used Visa to move to ${cityDef(to).name}`,
        cost,
      });
      enterCity(world, seat, to, { by: "visa", carryTeams: action.carryTeams });
      checkAndCompletePursuitObjective(world, seat);
      break;
    }

    case "shop-owner-swap": {
      discardFromHand(game, seat, action.discardCards[0]);
      discardFromHand(game, seat, action.discardCards[1]);
      const idx = game.playerDiscard.indexOf(action.takeCard);
      game.playerDiscard.splice(idx, 1);
      player.hand.push(action.takeCard);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Shop Owner swapped 2 cards for ${cityDef(cityOfCard(game, action.takeCard)!).name}`,
        cost,
      });
      ensureHandLimitDecisions(world);
      break;
    }

    case "crime-boss-remove":
      player.usedThisTurn.push("crime-boss");
      game.locations[action.city].agents -= 1;
      game.supplies.agents += 1;
      if (stats) stats.neutralized++;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Crime Boss removed 1 agent from ${cityDef(action.city).name}`,
        cost,
      });
      break;

    case "field-medic-treat":
      game.locations[action.city].diseaseCubes -= 1;
      game.supplies.diseaseCubes += 1;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Field Medic treated 1 Disease cube in ${cityDef(action.city).name}`,
        cost,
      });
      break;

    case "cobbler-convert": {
      for (const id of action.cards) discardFromHand(game, seat, id);
      const targetAff = cityDef(cityOfCard(game, action.cards[0]!)!).affiliation;
      const oldTeam = game.teams[action.team]!;
      const city = oldTeam.city!;
      const newTeam = unusedTeam(game, targetAff)!;
      oldTeam.city = null;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Cobbler converted ${oldTeam.id} into ${newTeam.id} in ${cityDef(city).name}`,
        cost,
      });
      moveTeam(world, newTeam.id, city, "cobbler");
      checkAndCompletePursuitObjective(world, seat);
      break;
    }

    case "test-pilot-remove-satellite":
      game.satellites = game.satellites.filter((r) => r !== action.region);
      game.removedSatellites += 1;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Test Pilot removed Satellite in ${pack.regionNames[action.region]} from the game`,
        cost,
      });
      log(game, { t: "satellite", region: action.region, action: "removed" });
      break;

    case "spy-camera-draw": {
      const idx = game.playerDiscard.findIndex((id) => cityOfCard(game, id) === loc);
      const [cardId] = game.playerDiscard.splice(idx, 1) as [CardId];
      player.hand.push(cardId);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Spy Camera retrieved ${cityDef(loc).name} from discard`,
        cost,
      });
      ensureHandLimitDecisions(world);
      break;
    }

    case "auth-424-remove":
      player.usedThisTurn.push("auth-424");
      game.locations[action.city].agents -= 1;
      game.supplies.agents += 1;
      if (stats) stats.neutralized++;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Authorization Code 424 removed 1 agent from ${cityDef(action.city).name}`,
        cost,
      });
      break;

    case "auth-715-clear": {
      const removed = game.locations[action.city].agents;
      game.locations[action.city].agents = 0;
      game.supplies.agents += removed;
      if (stats) stats.neutralized += removed;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Authorization Code 715 removed all ${removed} agent(s) in ${cityDef(action.city).name}`,
        cost,
      });
      break;
    }

    case "auth-405-move-team": {
      const dest = cityOfCard(game, action.card)!;
      discardFromHand(game, seat, action.card);
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Authorization Code 405 moved team ${action.team} to ${cityDef(dest).name}`,
        cost,
      });
      moveTeam(world, action.team, dest, "auth-405");
      if (stats) stats.teamsDriven++;
      checkAndCompletePursuitObjective(world, seat);
      break;
    }

    case "black-book-safehouse": {
      const target = cityOfCard(game, action.card)!;
      discardFromHand(game, seat, action.card);
      const detail = placeSafehouse(game, target, action.relocateFrom, "black-book");
      if (stats) stats.safehouses++;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail,
        cost,
      });
      break;
    }

    case "experimental-medicine-treat": {
      const removed = game.locations[loc].diseaseCubes;
      game.locations[loc].diseaseCubes = 0;
      game.supplies.diseaseCubes += removed;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Experimental Medicine removed all ${removed} Disease cube(s) in ${cityDef(loc).name}`,
        cost,
      });
      break;
    }

    case "unapproved-supplements-treat":
      game.locations[action.city].diseaseCubes -= 1;
      game.supplies.diseaseCubes += 1;
      log(game, {
        t: "action",
        seat,
        action: action.a,
        detail: `Unapproved Supplements removed 1 Disease cube from ${cityDef(action.city).name}`,
        cost,
      });
      break;
  }
}
