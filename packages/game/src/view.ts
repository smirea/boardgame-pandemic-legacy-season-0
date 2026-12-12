import { infiltrationReachability, type CorridorReachability } from "./ui";
import type { Action } from "./actions";
import { pack } from "./content/pack";
import { reject, stackSummary } from "./engine";
import { eligibleCitiesForUnknownObjective, escalationIncludesPursuit, reserveCards, surveillanceAtTurnStart } from "./flow";
import {
  cityOfCard,
  effectiveSurveillance,
  handLimit,
  hasRule,
  pendingDecisions,
  phaseOf,
  seatOfPlayer,
  topDecision,
} from "./helpers";
import type {
  Affiliation,
  CityId,
  InfiltrationSiteId,
  PassportColor,
  PlayerId,
  RegionId,
  RoomId,
  SeatId,
  SecuritySymbol,
} from "./ids";
import { PASSPORT_COLORS } from "./ids";
import type { CampaignStats, GameInsights } from "./odds";
import { computeCampaignStats, computeGameInsights } from "./odds";
import type { OptionItem } from "./options";
import { optionsFor } from "./options";
import { decisionOwner } from "./plays";
import type {
  AliasPage,
  Campaign,
  Decision,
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
  kind: string;
  status: "active" | "completed" | "failed";
  targetCities?: CityId[];
  requiredTeamsPerCity?: number;
  unknownRegion?: RegionId;
  unknownAffiliation?: Affiliation;
  unknownControlCentersOnly?: boolean;
  noIdentifyAction?: boolean;
  targetRevealed: boolean;
  revealedTargetCity: CityId | null;
  remainingCandidates?: CityId[];
  trialCities: CityId[];
  trialRequireAll?: boolean;
  trialIntensity?: number;
  pursuitStartCity?: CityId;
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

export type PlayerView = {
  phase: Phase;
  stack: string[];
  viewer: PlayerId;
  viewerSeat: SeatId | null;
  canUndo: boolean;
  undoDepth: number;
  decisionOwner: SeatId | null;
  options: OptionItem[];
  observedActions: OptionItem[];
  unavailableReasons: Partial<Record<CoreActionKind, string>>;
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
        hand: { id: string; card: PlayerCard }[];
      }
    >;
    objectives: ObjectiveView[];
    corridors: CorridorReachability[];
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

function computeUnavailableReasons(
  world: World,
  viewer: PlayerId,
  options: readonly OptionItem[],
  corridors: readonly CorridorReachability[],
  undoDepth: number,
): Partial<Record<CoreActionKind, string>> {
  const g = world.game;
  const seat = seatOfPlayer(world, viewer);
  if (!g || !seat) return {};
  const pl = g.players[seat];
  if (!pl || phaseOf(world) !== "playing.actions" || topDecision(world)) return {};
  const out: Partial<Record<CoreActionKind, string>> = {};
  const hasLegal = (kind: CoreActionKind) =>
    options.some((o) => o.command.type === "ACTION" && o.command.action.a === kind);

  function refusal(action: Action) {
    if (hasLegal(action.a)) return;
    const reason = reject(world, { type: "ACTION", player: viewer, action }, undoDepth);
    if (reason) out[action.a] = reason;
  }
  if (pl.infiltration) {
    refusal({ a: "exit-infiltration" });
    const choices = corridors.filter(c => c.kind === "security" || c.tunnelOpen);
    if (!hasLegal("infiltrate") && choices.length) {
      out.infiltrate = [...new Set(choices.map(c => c.reason).filter(Boolean))].join(" · ");
    }
    const cityCards = pl.hand.filter(id => cityOfCard(g, id));
    const hatch = corridors.find(c => c.kind === "hatchway" && !c.tunnelOpen);
    if (hatch && hasRule(world.campaign, "U")) refusal({ a: "unlock-hatchway", edgeId: hatch.edgeId, cards: cityCards });
    const objective = g.objectives.find(o => o.status === "active" && o.infiltrationRoom === pl.infiltration!.room);
    if (objective) refusal({ a: "complete-infiltration-objective", objective: objective.id, cards: cityCards.slice(0, objective.infiltrationDiscardCount ?? 3) });
    return out;
  }

  if (!hasLegal("neutralize-agent")) {
    const r = reject(world, { type: "ACTION", player: viewer, action: { a: "neutralize-agent" } }, undoDepth);
    if (r) out["neutralize-agent"] = r;
  }
  if (world.campaign.openedBoxes.includes("0001") && !hasLegal("treat")) {
    const r = reject(world, { type: "ACTION", player: viewer, action: { a: "treat" } }, undoDepth);
    if (r) out.treat = r;
  }
  if (!hasLegal("build-safehouse")) {
    const cityCard = pl.hand.find((id) => {
      const c = g.playerCards[id];
      return c?.kind === "city" && c.city === pl.location;
    });
    const probeCard = cityCard ?? `city:${pl.location}`;
    const r = reject(
      world,
      { type: "ACTION", player: viewer, action: { a: "build-safehouse", card: probeCard } },
      undoDepth,
    );
    if (r) out["build-safehouse"] = r;
  }
  if (!hasLegal("assemble-team")) {
    // Filter to City cards of the operative's most populous affiliation so reject() gives the true tactical refusal
    // rather than rejecting a non-City Event card.
    const byAff: Record<Affiliation, string[]> = { allied: [], neutral: [], soviet: [] };
    for (const id of pl.hand) {
      const card = g.playerCards[id];
      if (card?.kind === "city") {
        byAff[pack.cityById[card.city].affiliation].push(id);
      }
    }
    const bestGroup = [byAff.allied, byAff.neutral, byAff.soviet].sort((a, b) => b.length - a.length)[0] ?? [];
    const r = reject(
      world,
      {
        type: "ACTION",
        player: viewer,
        action: { a: "assemble-team", cards: bestGroup.slice(0, 5) },
      },
      undoDepth,
    );
    if (r) out["assemble-team"] = r;
  }
  const missing = (kind: CoreActionKind, reason: string) => {
    if (!hasLegal(kind)) out[kind] = reason;
  };
  const here = pack.cityById[pl.location].name;
  const active = g.objectives.filter((obj) => obj.status === "active");
  const teammate = g.seats.find((id) => id !== seat && g.players[id].location === pl.location);
  missing("commercial-flight", "You need a usable destination card.");
  missing("unrecorded-flight", `Discard the ${here} card to fly from here.`);
  missing("share-intel", teammate ? "No eligible card to exchange here." : "Meet another operative in this city.");
  missing("drive-team", "No team here can move to an adjacent city.");
  missing("identify-target-city", active.some((o) => o.unknownRegion || o.unknownAffiliation)
    ? "Check the objective for matching cards." : "No unidentified target currently allows a search.");
  missing("acquire-targets", "Check the team requirements at the marked locations.");
  const rules = world.campaign;
  if (hasRule(rules, "L") && active.some((o) => o.trialCardIds.length)) missing("disrupt-trial", "Bring teams to the trial sites.");
  if (hasRule(rules, "M")) missing("change-alias", "You need another valid alias here.");
  if (hasRule(rules, "N")) missing("create-checkpoint", "You need a card matching the local affiliation and an open route.");
  if (hasRule(rules, "O")) missing("get-treatment", "Check your symptoms, location and available cards.");
  if (hasRule(rules, "P") && !hasLegal("enter-infiltration")) {
    const sites = Object.values(g.infiltrationSites);
    const local = sites.find(s => pack.sites[s.site].city === pl.location);
    if (local) refusal({ a: "enter-infiltration", site: local.site });
    else if (sites.length) missing("enter-infiltration", `Travel to ${sites.map(s => pack.cityById[pack.sites[s.site].city].name).join(" or ")}.`);
  }
  if (hasRule(rules, "T") && g.satellites.length) {
    const reason = reject(world, { type: "ACTION", player: viewer, action: { a: "disable-satellite" } }, undoDepth);
    if (reason) missing("disable-satellite", reason);
  }
  return out;
}

export function pendingTopFor(world: World, viewer: PlayerId): Decision | null {
  const top = topDecision(world);
  return top?.t === "forecast" && !seatOfPlayer(world, viewer)
    ? { t: "forecast", seat: top.seat, cards: [] }
    : top;
}

function visibleResult<T extends { reason: string }>(result: T): T {
  const reason = result.reason.replace(
    /^Needed to place an (Incident|Outbreak) token in (.+) but Incident\/Outbreak supply is empty$/,
    "No $1 token left for $2",
  );
  return reason === result.reason ? result : { ...result, reason };
}

/** Projects the full World into a player-safe view (hiding unrevealed decks, unrevealed tokens, and unrevealed target cities). */
export function viewFor(
  world: World,
  viewer: PlayerId,
  recentLogLimit = 30,
  undoDepth = 0,
  wardrobeViewer = viewer,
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
  const options = optionsFor(world, viewer, undoDepth);
  const acting = g && phase === "playing.actions" && world.table.seats.find((s) => s.seat === g.active);
  const activePlayer = acting ? acting.player : viewer;
  const observedActions = activePlayer === viewer ? [] :
    optionsFor(world, activePlayer, undoDepth).filter((o) => o.command.type === "ACTION");

  const orders = activePlayer === viewer ? options : observedActions;
  const corridors = g && acting ? infiltrationReachability(world, g.active, undoDepth, orders) : [];
  return {
    phase,
    stack: stackSummary(world),
    viewer,
    viewerSeat,
    canUndo: phase === "playing.actions" && undoDepth > 0 && viewerSeat !== null && g?.active === viewerSeat,
    undoDepth,
    decisionOwner: decisionOwner(world),
    options,
    observedActions,
    unavailableReasons: computeUnavailableReasons(world, activePlayer, orders, corridors, undoDepth),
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
      wardrobe: { ...c.wardrobe, seen: c.wardrobe.seen.filter(s => s.viewer === wardrobeViewer) },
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
      intelFile: c.intelFile,
      personnelFile: c.personnelFile,
      psychAnswers: c.psychAnswers,
      transmissionMethod: c.transmissionMethod,
      deploymentReport: c.deploymentReport,
      results: c.results.map(visibleResult),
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
          active: g.active,
          turn: g.turn,
          actionsLeft: g.actionsLeft,
          surveillanceLoss: surveillanceAtTurnStart(world),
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
                  usedThisTurn: p.usedThisTurn,
                  handLimit: handLimit(world, s),
                  // In Pandemic Legacy, player hands are open information on the table!
                  hand: p.hand.map((id) => ({ id, card: g.playerCards[id]! })),
                },
              ];
            }),
          ) as NonNullable<PlayerView["game"]>["players"],
          objectives: g.objectives.map((o) => {
            const remainingCandidates =
              o.kind === "unknown-city" && !o.targetRevealed
                ? eligibleCitiesForUnknownObjective(world, o).filter(
                    (cid) => !o.eliminatedCities.includes(cid),
                  )
                : undefined;
            return {
              id: o.id,
              cardCode: o.cardCode,
              title: o.title,
              description: o.description,
              kind: o.kind,
              status: o.status,
              targetCities: o.targetCities,
              requiredTeamsPerCity: o.requiredTeamsPerCity,
              unknownRegion: o.unknownRegion,
              unknownAffiliation: o.unknownAffiliation,
              unknownControlCentersOnly: o.unknownControlCentersOnly,
              noIdentifyAction: o.noIdentifyAction,
              targetRevealed: o.targetRevealed,
              revealedTargetCity: o.targetRevealed
                ? (o.revealedTargetCity ?? (o.hiddenCardId ? cityOfCard(g, o.hiddenCardId) : null))
                : null,
              ...(remainingCandidates !== undefined ? { remainingCandidates } : {}),
              trialCities: o.trialCardIds
                .map((id) => cityOfCard(g, id))
                .filter((ct): ct is CityId => ct !== null),
              trialRequireAll: o.trialRequireAll,
              trialIntensity: o.trialIntensity,
              pursuitStartCity: o.pursuitStartCity,
              eliminatedCities: o.eliminatedCities,
              infiltrationSite: o.infiltrationSite,
              infiltrationRoom: o.infiltrationRoom,
              infiltrationDiscardCount: o.infiltrationDiscardCount,
              infiltrationDiscardAffiliation: o.infiltrationDiscardAffiliation,
              region: o.region,
              hint: o.hint,
            };
          }),
          corridors,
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
          recentLog: g.log.slice(-recentLogLimit).map(e => e.t === "end" ? visibleResult(e) : e),
        }
      : null,
  };
}

export function readingForPlayers(entry: ReadingEntry, line?: number): ReadingEntry {
  const { ref, text } = entry;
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
  if (line !== undefined && ref === "legacy/sealed-12-02") {
    const sides = text.split("[BACK]\n");
    if (sides.length !== 2 || !sides[line]) throw new Error("Missing sealed briefing boundary");
    return { ...entry, text: sides[line]!.trim() };
  }
  return entry;
}

export function readingsSince(world: World, afterId: number): ReadingEntry[] {
  return world.campaign.readings
    .filter((r) => r.id > afterId && r.ref !== "debrief/157")
    .map((r) => readingForPlayers(r));
}
