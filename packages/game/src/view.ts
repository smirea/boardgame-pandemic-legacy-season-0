import { infiltrationReachability, type CorridorReachability } from "./ui";
import { actionCost, actionLimit, cardsByAffiliation, checkpointRequirements, commercialDestinations, identifyRequirements, intelExchanges, intelRestriction, occupationUseRefusal, scientistsProgress, type Action } from "./actions";
import { debriefErrata, pack } from "./content/pack";
import { reject, stackSummary } from "./engine";
import { escalationIncludesPursuit, pursuitSpread, reserveCards, surveillanceAtTurnStart } from "./flow";
import {
  activeAssets,
  aliasStats,
  activeTeamsInCity,
  currentOccupation,
  cityOfCard,
  effectiveSurveillance,
  objectiveCities,
  usesAcquireTargets,
  isRestrictionActive,
  isRoomDiscovered,
  edgesOfRoom,
  otherRoom,
  objectiveTeamCount,
  handLimit,
  hasCheckpoint,
  isSymptomCard,
  hasRule,
  pearlAreaText,
  pendingDecisions,
  phaseOf,
  roomTitle,
  seatOfPlayer,
  surveillanceMarks,
  teamsInCity,
  topDecision,
  seatWithBurn,
  visibleIntelFile,
  visibleResult,
} from "./helpers";
import type {
  Affiliation,
  AssetId,
  CardId,
  CityId,
  InfiltrationSiteId,
  PassportColor,
  PlayerId,
  RegionId,
  RoomId,
  SeatId,
  SecuritySymbol,
  TeamId,
} from "./ids";
import { AFFILIATIONS, PASSPORT_COLORS } from "./ids";
import type { CampaignStats, GameInsights } from "./odds";
import { computeCampaignStats, computeGameInsights } from "./odds";
import type { OptionItem } from "./options";
import { viewOffers } from "./options";
import { decisionOwner } from "./plays";
import type {
  ActiveObjective,
  AliasPage,
  Campaign,
  Decision,
  Game,
  GameCity,
  LogEntry,
  Passport,
  Phase,
  PlayerCard,
  ReadingEntry,
  TeamPiece,
  ThreatCard,
  UpkeepState,
  World,
} from "./state";

export type AliasView = Omit<AliasPage, "coverTrack"> & {
  coverTrackLength: number;
  /** Only already-scratched cover pips are visible; unscratched spaces stay hidden under scratch-off silver. */
  revealedCoverTrack: AliasPage["coverTrack"];
};

export type PassportView = Omit<Passport, "aliases"> & {
  aliases: Record<Affiliation, AliasView>;
};

export type ObjectiveView = {
  id: string;
  cardCode: string;
  title: string;
  description: string;
  kind: ActiveObjective["kind"];
  positions: { city: CityId; active: number; required: number | null }[];
  status: "active" | "completed" | "failed";
  targetCities?: CityId[];
  requiredTeamsPerCity?: number;
  unknownRegion?: RegionId;
  unknownAffiliation?: Affiliation;
  unknownControlCentersOnly?: boolean;
  noIdentifyAction?: boolean;
  identify?: string;
  acquireRule?: string;
  targetRevealed: boolean;
  revealedTargetCity: CityId | null;
  remainingCandidates?: CityId[];
  trialCities: CityId[];
  trialRequireAll?: boolean;
  trialIntensity?: number;
  pursuitStartCity?: CityId;
  pursuit?: { needed: number; soviet: CityId[]; shortfall: number };
  eliminatedCities: CityId[];
  infiltrationSite?: InfiltrationSiteId;
  infiltrationRoom?: RoomId;
  infiltrationDiscardCount?: number;
  infiltrationDiscardAffiliation?: Affiliation;
  region?: RegionId;
  hint?: string;
};

export type PublicTokenView = {
  id: string;
  edgeId: string;
  slotIndex: number;
  revealed: boolean;
  symbol: SecuritySymbol | null;
};

export type CoreActionKind = Action["a"];

type TargetRefusal =
  | { kind: "commercial-flight"; city: CityId; reason: string }
  | { kind: "drive-team"; team: TeamId; reason: string };

export type PlayerView = {
  phase: Phase;
  stack: string[];
  viewer: PlayerId;
  wardrobeViewer: PlayerId;
  viewerSeat: SeatId | null;
  canUndo: boolean;
  undoDepth: number;
  undoReveals: boolean;
  decisionOwner: SeatId | null;
  options: OptionItem[];
  observedActions: OptionItem[];
  unavailableReasons: Partial<Record<CoreActionKind, string>>;
  targetRefusals?: TargetRefusal[];
  entryRefusals?: Partial<Record<InfiltrationSiteId, string>>;
  campaignStats: CampaignStats;
  campaign: {
    month: number;
    monthName: string;
    attempt: 1 | 2;
    funding: number;
    branch: "cia" | "sabik";
    rules: Campaign["rules"];
    openedBoxes: Campaign["openedBoxes"];
    openedDoors: Campaign["openedDoors"];
    destroyedBox0005: boolean;
    restrictions: Campaign["restrictions"];
    discretionaryBudgetBoxesLeft: number | null;
    helpFromSabikBoxesLeft: number | null;
    door14State: Campaign["door14State"];
    door19BonusPending: boolean;
    door24CounterSurvPending: number;
    surveillanceMarks: number;
    relapseInDeck: boolean;
    diseaseCubeSupplyMax: number;
    destroyedSatellites: RegionId[];
    unlockedEvents: Campaign["unlockedEvents"];
    reserve: ReturnType<typeof reserveCards>;
    availableAssets: Campaign["availableAssets"];
    availableLiabilities: Campaign["availableLiabilities"];
    availablePermanentSafehouses: number;
    availableCounterSurveillance: number;
    availableContaminationStickers: number;
    availableTunnels: number;
    availableChronicInfections: number;
    pearlOpenedDoors: Campaign["pearlOpenedDoors"];
    pearlTunnels: string[];
    pearlDoor41Placed: boolean;
    wardrobe: Campaign["wardrobe"];
    passports: Record<PassportColor, PassportView>;
    seating: Campaign["seating"];
    intelFile: Campaign["intelFile"];
    personnelFile: Campaign["personnelFile"];
    psychAnswers: Campaign["psychAnswers"];
    transmissionMethod: Campaign["transmissionMethod"];
    deploymentReport: Campaign["deploymentReport"];
    results: Campaign["results"];
    finalScore: number | null;
    finalEvaluationDebrief: number | null;
    endingDebriefs: number[];
    readingsCount: number;
    readings: ReadingEntry[];
  };
  table: World["table"];
  game: {
    seats: SeatId[];
    active: SeatId;
    turn: number;
    actionsLeft: number;
    surveillanceLoss: number;
    escalationIncludesPursuit: boolean;
    threatLevel: number;
    threatLevelIndex: number;
    openingThreatsLeft: number;
    threatsLeft: number;
    threatsDrawnThisTurn: number;
    skipThreat: boolean;
    coverOfDarknessActive: boolean;
    ignoredRestrictionsThisTurn: Campaign["restrictions"];
    activeRestrictions: Campaign["restrictions"];
    playerDeckCount: number;
    firstDraw?: { id: string; card: PlayerCard };
    escalationsInPlay?: { id: string; card: PlayerCard }[];
    playerDiscard: { id: string; card: PlayerCard }[];
    threatDeckCount: number;
    threatDiscard: ThreatCard[];
    gameEndArea: ThreatCard[];
    peekedThreatCards: ThreatCard[];
    pickedEvents: Campaign["unlockedEvents"];
    discretionaryCheckedThisGame: number;
    aliasesChosen: SeatId[];
    satellites: RegionId[];
    removedSatellites: number;
    checkpoints: [CityId, CityId][];
    supplies: NonNullable<World["game"]>["supplies"];
    teams: TeamPiece[];
    cities: Record<
      CityId,
      GameCity & {
        surveillance: number;
        effectiveSurveillance: number;
        permanentSafehouse: boolean;
        exposedIntensity: number | null;
        contaminated: boolean;
        controlCenter: boolean;
        bugged: boolean;
      }
    >;
    players: Record<
      SeatId,
      {
        seat: SeatId;
        passport: NonNullable<World["game"]>["players"][SeatId]["passport"];
        activeAlias: Affiliation | null;
        tempAlias: NonNullable<World["game"]>["players"][SeatId]["tempAlias"];
        needsTempAlias: boolean;
        location: CityId;
        infiltration: { site: InfiltrationSiteId; room: RoomId } | null;
        actionTokens: number;
        usedThisTurn: string[];
        handLimit: number;
        commercialDestinations: readonly Affiliation[];
        assembly: { cards: ReturnType<typeof cardsByAffiliation>; matching: number; extra: boolean };
        hand: { id: string; card: PlayerCard }[];
      }
    >;
    objectives: ObjectiveView[];
    corridors: CorridorReachability[];
    crossings?: Crossing[];
    infiltrationSites: Partial<Record<InfiltrationSiteId, { site: InfiltrationSiteId; tokens: PublicTokenView[] }>>;
    pendingTop: Decision | null;
    pendingCount: number;
    stats: NonNullable<World["game"]>["stats"];
    insights: GameInsights;
    outcome: NonNullable<World["game"]>["outcome"];
    upkeep: UpkeepState | null;
    totalLogCount: number;
    recentLog: LogEntry[];
  } | null;
};

const assetOrders: Partial<Record<AssetId, CoreActionKind>> = {
  "spy-camera": "spy-camera-draw",
  "tracking-device": "tracking-device-peek",
  "experimental-medicine": "experimental-medicine-treat",
  "shop-owner": "shop-owner-swap",
  "crime-boss": "crime-boss-remove",
  politician: "politician-give",
  "field-medic": "field-medic-treat",
  cobbler: "cobbler-convert",
  "test-pilot": "test-pilot-remove-satellite",
  "auth-424": "auth-424-remove",
  "auth-715": "auth-715-clear",
  "auth-405": "auth-405-move-team",
  "black-book": "black-book-safehouse",
  "unapproved-supplements": "unapproved-supplements-treat",
};

export function assetForAction(action: CoreActionKind) {
  return pack.assets.find(asset => assetOrders[asset.id] === action);
}

export function assemblyReadiness(assembly: NonNullable<PlayerView["game"]>["players"][SeatId]["assembly"]) {
  const { cards, matching, extra } = assembly;
  const total = AFFILIATIONS.reduce((count, id) => count + cards[id].length, 0);
  return AFFILIATIONS.map(id => {
    const held = cards[id].length;
    const needed = Math.max(0, matching - held);
    return { id, held, needed, needsExtra: extra && total === held && held <= matching };
  });
}

function clearanceRefusal(game: Game) {
  if (!pack.cities.some(city => game.locations[city.id].agents)) return "No agents on the board.";
  const cities = new Set(Object.values(game.teams).flatMap(team => team.city ? [team.city] : []));
  if (!cities.size) return "No teams on the board.";
  return [...cities].some(city => activeTeamsInCity(game, city).length > 0)
    ? "No agents with any active team."
    : "No active teams on the board.";
}

function orderRefusals(
  world: World,
  viewer: PlayerId,
  options: readonly OptionItem[],
  corridors: ReturnType<typeof infiltrationReachability>,
  undoDepth: number,
): Pick<PlayerView, "unavailableReasons" | "targetRefusals" | "entryRefusals"> {
  const out: Partial<Record<CoreActionKind, string>> = {};
  const unavailable: Pick<PlayerView, "unavailableReasons" | "entryRefusals"> = { unavailableReasons: out };
  const g = world.game;
  const seat = seatOfPlayer(world, viewer);
  if (!g || !seat) return unavailable;
  const pl = g.players[seat];
  if (!pl || phaseOf(world) !== "playing.actions" || topDecision(world)) return unavailable;
  const hasLegal = (kind: CoreActionKind) =>
    options.some((o) => o.command.type === "ACTION" && o.command.action.a === kind);

  const limit = actionLimit(world, seat);
  let previewWorld = world;
  let previewRoutes = corridors;
  if (limit && !pl.needsTempAlias) {
    previewWorld = { ...world, game: { ...g, actionsLeft: 1 } };
    const preview = viewOffers(previewWorld, viewer, undoDepth);
    if (pl.infiltration) previewRoutes = infiltrationReachability(previewWorld, seat, undoDepth, preview);
    for (const { command } of preview) {
      if (command.type === "ACTION" && !hasLegal(command.action.a)) out[command.action.a] = limit;
    }
  }

  const rejected = (action: Action) => reject(previewWorld, { type: "ACTION", player: viewer, action }, undoDepth);
  function refusal(action: Action) {
    if (hasLegal(action.a) || out[action.a]) return;
    const reason = rejected(action);
    if (reason) out[action.a] = reason;
  }
  const assets = activeAssets(world, seat);
  if (assets.some(a => a.id === "tracking-device")) refusal({ a: "tracking-device-peek" });
  if (hasRule(world.campaign, "E")) refusal({ a: "spend-action-token" });
  if (world.campaign.helpFromSabikBoxesLeft !== null && !hasLegal("use-help-from-sabik")) {
    out["use-help-from-sabik"] = actionLimit(world, seat, true) ??
      (world.campaign.helpFromSabikBoxesLeft ? "No active Restrictions left this turn." : "No uses left.");
  }
  if (pl.infiltration) {
    refusal({ a: "exit-infiltration" });
    const cityCards = pl.hand.filter(id => cityOfCard(g, id));
    const passages: string[] = [];
    for (const route of corridors) {
      if (route.legal) continue;
      const unlock = route.kind === "hatchway" && !route.tunnelOpen;
      if (unlock && !hasRule(world.campaign, "U")) continue;
      const next = previewRoutes.find(c => c.edgeId === route.edgeId)!;
      const reason = unlock && !next.legal ? reject(previewWorld, {
        type: "ACTION", player: viewer, action: { a: "unlock-hatchway", edgeId: route.edgeId, cards: cityCards },
      }, undoDepth) : next.reason;
      const cards = next.suggestedCards.map(id => pack.cityById[cityOfCard(g, id)!].name);
      const detail = reason ?? `${unlock ? "Discard" : "Show"} ${cards.join(" + ")}.`;
      route.reason = pl.needsTempAlias && limit ? limit : detail;
      if (unlock) {
        if (!hasLegal("unlock-hatchway") && !out["unlock-hatchway"]) out["unlock-hatchway"] = pl.needsTempAlias && limit ? limit : detail;
      } else {
        passages.push(`${roomTitle(world.campaign, route.toRoom)}: ${detail.replace(/\.$/, "")}`);
      }
    }
    if (!hasLegal("infiltrate") && !out.infiltrate && passages.length) {
      out.infiltrate = pl.needsTempAlias && limit ? limit : `${passages.join("; ")}.`;
    }
    const objective = g.objectives.find(o => o.status === "active" && o.infiltrationRoom === pl.infiltration!.room);
    if (objective) refusal({ a: "complete-infiltration-objective", objective: objective.id, cards: cityCards.slice(0, objective.infiltrationDiscardCount ?? 3) });
    return unavailable;
  }

  const here = pack.cityById[pl.location];
  const active = g.objectives.filter(obj => obj.status === "active");
  const hand = pl.hand.filter(id => cityOfCard(g, id) !== null);
  const local = hand.find(id => cityOfCard(g, id) === pl.location);
  const burned = pl.needsTempAlias ? limit : null;
  const missing = (kind: CoreActionKind, reason: string) => {
    if (!hasLegal(kind) && !out[kind]) out[kind] = burned ?? reason;
  };
  const teammates = g.seats.filter(id => id !== seat && !g.players[id].infiltration && g.players[id].location === pl.location);
  const teammate = teammates[0];
  const occupation = currentOccupation(world, seat);
  switch (occupation) {
    case "medical-conference-coordinator":
      missing("coordinator-move", "No teams or other players on the map.");
      break;
    case "clinic-planner":
      missing("clinic-planner-flight", g.locations[pl.location].safehouse
        ? "No City cards in hand."
        : "Must be at a safehouse.");
      break;
    case "aluminum-salesperson":
      missing("aluminum-take", occupationUseRefusal(pl, occupation) ?? (teammate
        ? `No other player in ${here.name} has a City card.`
        : `No other player in ${here.name}.`));
      break;
    case "cargo-pilot":
      missing("cargo-pilot-flight", "No other city has a safehouse.");
      break;
    case "first-assistant":
      missing("first-assistant-draw", occupationUseRefusal(pl, occupation) ?? "No Soviet City cards in discard.");
      break;
  }
  for (const { id, city } of assets) {
    const kind = assetOrders[id];
    if (!kind) {
      if (id === "spy-camera") refusal({ a: "spy-camera-draw" });
      else if (id === "experimental-medicine") refusal({ a: "experimental-medicine-treat" });
      else if (pack.assetById[id].category === "visa") refusal({ a: "visa-move", asset: id });
      continue;
    }
    if (hasLegal(kind) || out[kind]) continue;
    if (burned) {
      out[kind] = burned;
      continue;
    }
    const contact = city && pack.cityById[city].name;
    switch (kind) {
      case "auth-715-clear":
        out[kind] = clearanceRefusal(g);
        break;
      case "auth-424-remove":
        if (pl.usedThisTurn.includes(id)) refusal({ a: kind, city: here.connections[0]! });
        else out[kind] = `No agents in cities next to ${here.name}.`;
        break;
      case "crime-boss-remove":
        if (!contact || pl.usedThisTurn.includes(id)) refusal({ a: kind, city: city ?? here.id });
        else out[kind] = `No agents in or next to ${contact}.`;
        break;
      case "field-medic-treat":
        if (!contact) refusal({ a: kind, city: here.id });
        else out[kind] = `No disease cubes in or next to ${contact}.`;
        break;
      case "unapproved-supplements-treat":
        out[kind] = `No disease cubes in cities next to ${here.name}.`;
        break;
      case "test-pilot-remove-satellite":
        if (city === here.id) out[kind] = "No Satellites in play.";
        else refusal({ a: kind, region: here.region });
        break;
      case "politician-give":
        refusal({ a: kind, to: g.seats.find(other => other !== seat) ?? seat, card: hand[0] ?? "" });
        break;
      case "shop-owner-swap":
        if (city === here.id && hand.length < 2) out[kind] = `Need 2 City cards (have ${hand.length}).`;
        else refusal({ a: kind, discardCards: [hand[0] ?? "", hand[1] ?? ""], takeCard: g.playerDiscard.find(card => cityOfCard(g, card)) ?? "" });
        break;
      case "black-book-safehouse":
        if (!hand.length) out[kind] = "No City cards in hand.";
        else if (hand.every(card => g.locations[cityOfCard(g, card)!].safehouse)) {
          out[kind] = hand.length === 1
            ? `${pack.cityById[cityOfCard(g, hand[0]!)!].name} already has a safehouse.`
            : "All cities in your hand already have safehouses.";
        } else out[kind] = hand.map(card => rejected({ a: kind, card })).filter(Boolean).join(" ");
        break;
      case "auth-405-move-team": {
        const team = Object.values(g.teams).find(t => t.city);
        if (!team) out[kind] = "No teams on the board.";
        else refusal({ a: kind, team: team.id, card: hand[0] ?? "" });
        break;
      }
      case "cobbler-convert": {
        const local = city ? teamsInCity(g, city) : [];
        if (!local.length) {
          refusal({ a: kind, team: Object.values(g.teams)[0]!.id, cards: [] });
          break;
        }
        const cards = cardsByAffiliation(g, seat);
        const reasons = new Set<string>();
        for (const affiliation of AFFILIATIONS) {
          const team = local.find(t => t.affiliation !== affiliation);
          if (!team || cards[affiliation].length < 3) continue;
          const reason = rejected({ a: kind, team: team.id, cards: cards[affiliation].slice(0, 3) });
          if (reason) reasons.add(reason);
        }
        out[kind] = reasons.size ? [...reasons].join(" ") : "Need 3 matching City cards for another affiliation.";
        break;
      }
    }
  }
  refusal({ a: "drive", to: here.connections[0]! });
  refusal({ a: "neutralize-agent" });
  if (world.campaign.openedBoxes.includes("0001")) refusal({ a: "treat" });
  const targetRefusals: TargetRefusal[] = [];
  const flights = new Set<string>();
  const vans = new Set<TeamId>();
  for (const { command } of options) {
    if (command.type !== "ACTION") continue;
    if (command.action.a === "commercial-flight") flights.add(command.action.card);
    if (command.action.a === "drive-team") vans.add(command.action.team);
  }
  const allowedFlights = commercialDestinations(world, seat);
  const flightReasons = new Set<string>();
  const specificFlightReasons = new Set<string>();
  for (const card of hand) {
    const city = cityOfCard(g, card)!;
    if (city === pl.location || flights.has(card)) continue;
    const reason = rejected({ a: "commercial-flight", card });
    if (!reason) continue;
    const eligibleAff = allowedFlights.includes(pack.cityById[city].affiliation);
    if (flights.size) {
      if (eligibleAff) targetRefusals.push({ kind: "commercial-flight", city, reason });
    } else {
      flightReasons.add(reason);
      if (eligibleAff) specificFlightReasons.add(reason);
    }
  }
  const shownFlightReasons = specificFlightReasons.size ? specificFlightReasons : flightReasons;
  if (shownFlightReasons.size) missing("commercial-flight", [...shownFlightReasons].join(" "));
  missing("commercial-flight", allowedFlights.includes("soviet")
    ? "No City cards for another city."
    : "No Allied or Neutral City cards for another city.");
  if (local) refusal({ a: "unrecorded-flight", card: local, to: here.connections[0]! });
  missing("unrecorded-flight", `You don't have the ${here.name} card.`);

  if (!hasLegal("share-intel")) {
    const restriction = intelRestriction(world, seat);
    if (restriction) missing("share-intel", restriction);
    else if (teammate) {
      const offer = intelExchanges(world, seat).next().value;
      if (offer) refusal(offer.action);
    }
  }
  const anyResearchAssistantHere = occupation === "research-assistant" ||
    teammates.some(id => currentOccupation(world, id) === "research-assistant");
  missing("share-intel", teammate
    ? (anyResearchAssistantHere ? `Nobody in ${here.name} has a shareable City card.` : `Nobody in ${here.name} has the ${here.name} card.`)
    : `No other player in ${here.name}.`);
  refusal({ a: "build-safehouse", ...(local && { card: local }), ...(g.supplies.safehouses === 0 && {
    relocateFrom: pack.cities.find(c => g.locations[c.id].safehouse)?.id,
  }) });
  refusal({ a: "assemble-team", cards: [] });
  for (const team of Object.values(g.teams)) {
    if (!team.city || vans.has(team.id)) continue;
    const action = { a: "drive-team", team: team.id, to: pack.cityById[team.city].connections[0]! } as const;
    if (!vans.size) {
      refusal(action);
      break;
    }
    const reason = rejected(action);
    if (reason) targetRefusals.push({ kind: "drive-team", team: team.id, reason });
  }
  missing("drive-team", "No teams on the board.");
  const unknowns = active.filter(o => o.kind === "unknown-city" && o.unknownRegion && !o.targetRevealed && !o.noIdentifyAction);
  const unknown = unknowns.find(o => o.unknownRegion === here.region) ?? unknowns[0];
  if (unknown) refusal({ a: "identify-target-city", objective: unknown.id, cards: [] });
  missing("identify-target-city", "No searchable unknown target.");
  const targets = active.filter(usesAcquireTargets);
  if (!hasLegal("acquire-targets") && !out["acquire-targets"] && targets.length) {
    const reasons = targets.map(o => rejected({ a: "acquire-targets", objective: o.id }));
    missing("acquire-targets", [...new Set(reasons.filter(Boolean))].join(" "));
  }
  missing("acquire-targets", "No active Acquire Targets objective.");
  const rules = world.campaign;
  const trial = active.find(o => o.kind === "disrupt-trial");
  if (hasRule(rules, "L") && trial) refusal({ a: "disrupt-trial", objective: trial.id });
  if (hasRule(rules, "M")) missing("change-alias", !g.locations[pl.location].safehouse
    ? "Must be at a safehouse."
    : !pl.passport ? "Temporary aliases cannot switch." : "No other available alias.");
  if (hasRule(rules, "N")) {
    const { restriction, missing: missingCard } = checkpointRequirements(world, seat);
    const route = here.connections.find(id => !hasCheckpoint(g, pl.location, id));
    missing("create-checkpoint", restriction ?? (route ? missingCard : `All routes from ${here.name} already have checkpoints.`));
  }
  if (hasRule(rules, "O")) refusal({ a: "get-treatment", card: pl.hand.find(id => isSymptomCard(g, id)) ?? "" });
  if (hasRule(rules, "P")) {
    const sites = Object.values(g.infiltrationSites);
    for (const { site } of sites) {
      const reason = rejected({ a: "enter-infiltration", site });
      if (!reason) continue;
      if (sites.length > 1) (unavailable.entryRefusals ??= {})[site] = reason;
      if (pack.sites[site].city === pl.location) missing("enter-infiltration", reason);
    }
    if (sites.length) missing("enter-infiltration", `Go to ${sites.map(s => pack.cityById[pack.sites[s.site].city].name).join(" or ")}.`);
  }
  if (hasRule(rules, "T") && g.satellites.length) refusal({ a: "disable-satellite" });
  return targetRefusals.length ? { ...unavailable, targetRefusals } : unavailable;
}

export function pendingTopFor(world: World, viewer: PlayerId): Decision | null {
  const top = topDecision(world);
  return top?.t === "forecast" && !seatOfPlayer(world, viewer)
    ? { t: "forecast", seat: top.seat, cards: [] }
    : top;
}

function publicEntry(campaign: Campaign, entry: LogEntry): LogEntry {
  if (entry.t === "end") return visibleResult(entry);
  if (entry.t !== "action" || entry.action !== "unlock-hatchway") return entry;

  // The original names stay in the host's command history for exact replay of older saves.
  let detail = entry.detail;
  for (const room of pack.sites.pearl.rooms) {
    if (detail.includes(room.name)) detail = detail.replaceAll(room.name, roomTitle(campaign, room.id));
  }
  return { ...entry, detail };
}

type Crossing = {
  index: number;
  edgeId: string;
  player: PlayerId;
  revealCards: CardId[];
  key: string;
  label: string;
};

export function passageRoom(view: PlayerView, edgeId: string) {
  const game = view.game;
  const here = game?.players[game.active].infiltration;
  const edge = here && edgesOfRoom(here.site, here.room).find(e => e.id === edgeId);
  if (!here || !edge) throw new Error(`Missing passage ${edgeId} at the active room`);
  return otherRoom(edge, here.room);
}

/** Only the active seat's list carries crossings. Other viewers can inspect those orders separately. */
export function viewOptions(view: PlayerView, source: "viewer" | "active" = "viewer"): OptionItem[] {
  const game = view.game;
  if (source === "viewer" && game?.active !== view.viewerSeat) return view.options;
  const options = game?.active === view.viewerSeat ? view.options : view.observedActions;
  if (!game?.crossings) return options;
  const result = options.slice();
  for (const { index, edgeId, player, revealCards, key, label } of game.crossings) {
    result.splice(index, 0, {
      key, label, category: "action",
      command: { type: "ACTION", player, action: { a: "infiltrate", to: passageRoom(view, edgeId), revealCards } },
    });
  }
  return result;
}

/** Projects the full World into a player-safe view (hiding unrevealed decks, unrevealed tokens, and unrevealed target cities). */
export function viewFor(
  world: World,
  viewer: PlayerId,
  recentLogLimit = 30,
  undoDepth = 0,
  wardrobeViewer = viewer,
  undoReveals = false,
): PlayerView {
  const c = world.campaign;
  const g = world.game;
  const viewerSeat = seatOfPlayer(world, viewer);
  const pending = pendingDecisions(world);
  const insights = computeGameInsights(world, viewerSeat ? "team" : "spectator");
  const peekedThreatCards: ThreatCard[] = [];
  for (const layer of insights?.threat.strata ?? []) {
    if (layer.size !== 1) break;
    peekedThreatCards.push(layer.cards[0]!);
  }
  const phase = phaseOf(world);
  const readings = readingsSince(world, 0);
  const options = viewOffers(world, viewer, undoDepth);
  const activeSeat = g && phase.startsWith("playing.") ? world.table.seats.find((s) => s.seat === g.active) : undefined;
  const acting = phase === "playing.actions" ? activeSeat : undefined;
  const activePlayer = acting ? acting.player : viewer;
  const observedActions = acting && acting.player !== viewer
    ? viewOffers(world, acting.player, undoDepth).filter((o) => o.command.type === "ACTION" || o.command.type === "UNDO")
    : activeSeat && activeSeat.player !== viewer && undoDepth > 0
      ? viewOffers(world, activeSeat.player, undoDepth).filter((o) => o.command.type === "UNDO")
      : [];

  const orders = acting ? (acting.player === viewer ? options : observedActions) : options;
  const routes = g && acting ? infiltrationReachability(world, g.active, undoDepth, orders) : [];
  const refusals = orderRefusals(world, activePlayer, orders, routes, undoDepth);
  const closed = new Map<RoomId, string>();
  const corridors = routes.map(({ toRoom, ...route }) => {
    if (isRoomDiscovered(c, pack.roomById[toRoom].site, toRoom)) return { ...route, toRoom };
    closed.set(toRoom, route.edgeId);
    return route;
  });
  const crossings: Crossing[] = [];
  const publicOrders = closed.size ? orders.filter(({ command, key, label }, index) => {
    if (command.type !== "ACTION" || command.action.a !== "infiltrate") return true;
    const edgeId = closed.get(command.action.to);
    if (!edgeId) return true;
    crossings.push({ index, edgeId, player: command.player, revealCards: command.action.revealCards, key, label });
    return false;
  }) : orders;
  return {
    phase,
    stack: stackSummary(world),
    viewer,
    wardrobeViewer,
    viewerSeat,
    canUndo: phase.startsWith("playing.") && undoDepth > 0 && !world.table.undoVote && viewerSeat !== null && g?.active === viewerSeat,
    undoDepth,
    undoReveals: undoDepth > 0 && undoReveals,
    decisionOwner: decisionOwner(world),
    options: acting && acting.player === viewer ? publicOrders : options,
    observedActions: acting && acting.player !== viewer ? publicOrders : observedActions,
    ...refusals,
    campaignStats: computeCampaignStats(world),
    campaign: {
      month: c.month,
      monthName: pack.monthNames[c.month] ?? `Month ${c.month}`,
      attempt: c.attempt,
      funding: c.funding,
      branch: c.branch,
      rules: c.rules,
      openedBoxes: c.openedBoxes,
      openedDoors: c.openedDoors,
      destroyedBox0005: c.destroyedBox0005,
      restrictions: c.restrictions,
      discretionaryBudgetBoxesLeft: c.discretionaryBudgetBoxesLeft,
      helpFromSabikBoxesLeft: c.helpFromSabikBoxesLeft,
      door14State: c.door14State,
      door19BonusPending: c.door19BonusPending,
      door24CounterSurvPending: c.door24CounterSurvPending ?? 0,
      surveillanceMarks: surveillanceMarks(c),
      relapseInDeck: c.relapseInDeck,
      diseaseCubeSupplyMax: c.diseaseCubeSupplyMax,
      destroyedSatellites: c.destroyedSatellites,
      unlockedEvents: c.unlockedEvents,
      reserve: reserveCards(world),
      availableAssets: c.availableAssets,
      availableLiabilities: c.availableLiabilities,
      availablePermanentSafehouses: c.availablePermanentSafehouses,
      availableCounterSurveillance: c.availableCounterSurveillance,
      availableContaminationStickers: c.availableContaminationStickers,
      availableTunnels: c.availableTunnels,
      availableChronicInfections: c.availableChronicInfections,
      pearlOpenedDoors: c.pearlOpenedDoors,
      pearlTunnels: c.pearlTunnels,
      pearlDoor41Placed: c.pearlDoor41Placed,
      wardrobe: { ...c.wardrobe, seen: viewerSeat ? c.wardrobe.seen.filter(s => s.viewer === wardrobeViewer) : [] },
      passports: Object.fromEntries(
        PASSPORT_COLORS.map((color) => {
          const p = c.passports[color];
          const aliases = Object.fromEntries(
            pack.affiliations.map((aff) => {
              const { coverTrack, ...rest } = p.aliases[aff];
              return [
                aff,
                {
                  ...rest,
                  stats: aliasStats(world, color, aff),
                  coverTrackLength: coverTrack.length,
                  revealedCoverTrack: coverTrack.slice(0, rest.coverScratched),
                },
              ];
            }),
          ) as Record<Affiliation, AliasView>;
          return [color, { ...p, aliases }];
        }),
      ) as Record<PassportColor, PassportView>,
      seating: c.seating,
      // Skipping training files Coop's notes before his introductory briefing is read.
      intelFile: visibleIntelFile(c),
      personnelFile: c.personnelFile,
      psychAnswers: c.psychAnswers,
      transmissionMethod: c.transmissionMethod,
      deploymentReport: c.deploymentReport,
      results: c.results.map(result => {
        const visible = visibleResult(result);
        if (!g?.outcome || result !== c.results.at(-1) || result.month !== c.month || result.attempt !== c.attempt) return visible;
        return { ...visible, seats: result.seats.map(holder => seatWithBurn(c, g, holder)) };
      }),
      finalScore: c.finalScore,
      finalEvaluationDebrief: c.finalEvaluationDebrief,
      endingDebriefs: c.endingDebriefs,
      readingsCount: readings.length,
      readings,
    },
    table: world.table,
    game: g
      ? {
          seats: g.seats,
          active: phase === "setup.aliases" ? g.seats[0]! : g.active,
          turn: g.turn,
          actionsLeft: g.actionsLeft,
          surveillanceLoss: phase === "playing.surveillance" ? surveillanceAtTurnStart(world) : 0,
          escalationIncludesPursuit: escalationIncludesPursuit(world),
          threatLevel: pack.threatTrack[g.threatLevelIndex]!,
          threatLevelIndex: g.threatLevelIndex,
          openingThreatsLeft: g.openingThreatsLeft,
          threatsLeft: g.threatsLeft,
          threatsDrawnThisTurn: g.threatsDrawnThisTurn,
          skipThreat: g.skipThreat,
          coverOfDarknessActive: g.coverOfDarknessActive,
          ignoredRestrictionsThisTurn: g.ignoredRestrictionsThisTurn,
          activeRestrictions: g.activeRestrictions,
          playerDeckCount: g.playerDeck.length,
          ...(g.firstDraw ? { firstDraw: { id: g.firstDraw, card: g.playerCards[g.firstDraw]! } } : {}),
          ...(g.escalationsInPlay && { escalationsInPlay: g.escalationsInPlay.map((id) => ({ id, card: g.playerCards[id]! })) }),
          playerDiscard: g.playerDiscard.map((id) => ({ id, card: g.playerCards[id]! })),
          threatDeckCount: g.threatDeck.length,
          threatDiscard: g.threatDiscard,
          gameEndArea: g.gameEndArea,
          peekedThreatCards,
          pickedEvents: g.pickedEvents,
          discretionaryCheckedThisGame: g.discretionaryCheckedThisGame,
          aliasesChosen: g.aliasesChosen,
          satellites: g.satellites,
          removedSatellites: g.removedSatellites,
          checkpoints: g.checkpoints,
          supplies: g.supplies,
          teams: Object.values(g.teams),
          cities: Object.fromEntries(
            pack.cities.map((ct) => [
              ct.id,
              {
                ...g.locations[ct.id],
                surveillance: c.cities[ct.id].surveillance,
                effectiveSurveillance: effectiveSurveillance(world, ct.id),
                permanentSafehouse: c.cities[ct.id].permanentSafehouse,
                exposedIntensity: c.cities[ct.id].exposedIntensity,
                contaminated: c.cities[ct.id].contaminated,
                controlCenter: c.cities[ct.id].controlCenter,
                bugged: c.cities[ct.id].bugged,
              },
            ]),
          ) as NonNullable<PlayerView["game"]>["cities"],
          players: Object.fromEntries(
            g.seats.map((s) => {
              const p = g.players[s];
              const { matching, extra } = actionCost(world, s, "assemble-team");
              return [
                s,
                {
                  seat: s,
                  passport: p.passport,
                  activeAlias: p.activeAlias,
                  tempAlias: p.tempAlias,
                  needsTempAlias: p.needsTempAlias,
                  location: p.location,
                  infiltration: p.infiltration,
                  actionTokens: p.actionTokens,
                  usedThisTurn: p.usedThisTurn.filter(id => id !== "tracking-device"),
                  handLimit: handLimit(world, s),
                  commercialDestinations: commercialDestinations(world, s),
                  assembly: { cards: cardsByAffiliation(g, s), matching, extra },
                  // In Pandemic Legacy, player hands are open information on the table!
                  hand: p.hand.map((id) => ({ id, card: g.playerCards[id]! })),
                },
              ];
            }),
          ) as NonNullable<PlayerView["game"]>["players"],
          objectives: g.objectives.map((o) => {
            const cities = objectiveCities(world, o);
            const scientists = scientistsProgress(g, o, cities);
            const oversight = o.status === "active" && usesAcquireTargets(o) && g.activeRestrictions.includes("oversight-required")
              ? pack.restrictionById["oversight-required"] : undefined;
            const required = o.kind === "infiltration" || o.kind === "pursuit" ? null : objectiveTeamCount(o);
            const spread = o.kind === "pursuit" && o.status === "active" && cities.length > 0 && hasRule(c, "K") && hasRule(c, "X")
              ? pursuitSpread(g) : undefined;
            const search = phase !== "setup.aliases" && o.status === "active" && o.kind === "unknown-city" && !o.targetRevealed && !o.noIdentifyAction && o.unknownRegion
              ? identifyRequirements(world, g.active, o.unknownRegion) : undefined;
            return {
              id: o.id,
              ...(oversight && { acquireRule: `Ops ${oversight.opsNumber} · ${oversight.text}${isRestrictionActive(g, oversight.id) ? "" : " Ignored this turn."}` }),
              ...(search && { identify: `${search.price} at ${search.where}.` }),
              positions: cities.map(city => ({ city, active: activeTeamsInCity(g, city).length, required })),
              cardCode: o.cardCode,
              title: o.title,
              description: scientists
                ? `Use one Acquire Targets action. ${scientists} A Threat card in Game End leaves its city in play.`
                : o.description,
              kind: o.kind,
              status: o.status,
              targetCities: o.targetCities,
              requiredTeamsPerCity: o.requiredTeamsPerCity,
              unknownRegion: o.unknownRegion,
              unknownAffiliation: o.unknownAffiliation,
              unknownControlCentersOnly: o.unknownControlCentersOnly,
              noIdentifyAction: o.noIdentifyAction,
              targetRevealed: o.targetRevealed,
              revealedTargetCity: o.kind === "unknown-city" && o.targetRevealed ? cities[0] ?? null : null,
              ...(o.kind === "unknown-city" && !o.targetRevealed ? { remainingCandidates: cities } : {}),
              trialCities: o.kind === "disrupt-trial" ? cities : [],
              trialRequireAll: o.trialRequireAll,
              trialIntensity: o.trialIntensity,
              pursuitStartCity: o.pursuitStartCity,
              ...(spread && { pursuit: { needed: spread.placed.length + spread.shortfall, soviet: spread.soviet, shortfall: spread.shortfall } }),
              eliminatedCities: o.eliminatedCities,
              infiltrationSite: o.infiltrationSite,
              infiltrationRoom: o.infiltrationRoom && isRoomDiscovered(c, pack.roomById[o.infiltrationRoom].site, o.infiltrationRoom)
                ? o.infiltrationRoom : undefined,
              infiltrationDiscardCount: o.infiltrationDiscardCount,
              infiltrationDiscardAffiliation: o.infiltrationDiscardAffiliation,
              region: o.region,
              hint: o.hint,
            };
          }),
          corridors,
          ...(crossings.length && { crossings }),
          infiltrationSites: Object.fromEntries(
            Object.entries(g.infiltrationSites).map(([siteId, site]) => [
              siteId,
              {
                site: site.site,
                tokens: site.tokens.map((t) => ({
                  id: t.id,
                  edgeId: t.edgeId,
                  slotIndex: t.slotIndex,
                  revealed: t.revealed,
                  symbol: t.revealed ? t.symbol : null,
                })),
              },
            ]),
          ),
          pendingTop: pendingTopFor(world, viewer),
          pendingCount: pending.length,
          stats: g.stats,
          insights: insights!,
          outcome: g.outcome && visibleResult(g.outcome),
          upkeep: g.upkeep,
          totalLogCount: g.log.length,
          recentLog: g.log.slice(-recentLogLimit).map(e => publicEntry(c, e)),
        }
      : null,
  };
}

export function readingForPlayers(entry: ReadingEntry, line?: number, door41Placed = false): ReadingEntry {
  const { ref, text } = entry;
  const corrected = debriefErrata(ref, text);
  if (corrected !== text) return { ...entry, text: corrected };
  if (door41Placed && ref === "pearl/door-8") return { ...entry, text: pearlAreaText(8, true) };
  if (ref === "box/0003") {
    // Only the loose inserts are visible when the box opens. Room text arrives via individual doors.
    const divider = "\n\n---\n\n";
    const inserts = text.split(divider).filter((part) => /^(THE COMPOUND|RIGHT NOW|RULE R)\n/.test(part));
    if (!inserts.length) throw new Error("Missing box 0003 inserts");
    return { ...entry, text: inserts.join(divider) };
  }
  if (line !== undefined && ref === "debrief/123") {
    const split = text.indexOf("\n\nSabik enters");
    if (split < 0) throw new Error("Missing D123 memo boundary");
    return { ...entry, text: line === 0 ? text.slice(0, split) : text.slice(split).trim() };
  }
  if (line !== undefined && (ref === "legacy/12-02" || ref === "legacy/sealed-12-02")) {
    const sides = text.split("[BACK]\n");
    if (sides.length !== 2 || !sides[line]) throw new Error("Missing December briefing boundary");
    return { ...entry, text: sides[line]!.trim() };
  }
  return entry;
}

export function readingsSince(world: World, afterId: number): ReadingEntry[] {
  return world.campaign.readings
    .filter((r) => r.id > afterId && r.ref !== "debrief/157")
    .map((r) => readingForPlayers(r, undefined, world.campaign.pearlDoor41Placed));
}
