import { piledSpecialOdds } from "@stefan.inc/boardgame-engine";
import { pack } from "./content/pack";
import { resolveDiseaseInfection } from "./flow";
import { cityOfCard, phaseOf } from "./helpers";
import type { Affiliation, CardId, CityId, EventId, RegionId } from "./ids";
import { PASSPORT_COLORS } from "./ids";
import type { FinalScoreBreakdown } from "./legacy";
import { computeFinalScoreBreakdown } from "./legacy";
import type { Game, PlayerDeckPile, ThreatCard, World } from "./state";

export type ThreatStratumView = {
  size: number;
  /** Sorted canonically by id so internal deck order never leaks (size 1 implies exact known position). */
  cards: ThreatCard[];
};

export type AtRiskCity = {
  city: CityId;
  kind: "incident" | "outbreak";
  odds: number;
  agents: number;
  cubes: number;
  chainCities: CityId[];
};

export type CityCardLocation = "deck" | "hand" | "discard" | "objective";

export type GameInsights = {
  playerDeck: {
    count: number;
    turnsLeft: number;
    escalationsLeft: number;
    escalationsDrawn: number;
    escalationNextDraw: number;
    escalationWithin: number | null;
    escalationWithinTurns: number | null;
    satellitesLeft: number;
    satellitesDrawn: number;
    satelliteNextDraw: number;
    byKind: {
      city: number;
      event: number;
      escalation: number;
      satellite: number;
      relapse: number;
    };
    byRegion: Record<RegionId, number>;
    byAffiliation: Record<Affiliation, number>;
    cityCardLocations: Partial<Record<CityId, CityCardLocation>>;
    remainingEvents: EventId[];
  };
  threat: {
    count: number;
    level: number;
    nextLevel: number;
    drawsRemaining: number;
    strata: ThreatStratumView[];
    cityOdds: Partial<Record<CityId, number>>;
    infectionOdds: Partial<Record<CityId, number>>;
    atRisk: AtRiskCity[];
  };
};

export type CampaignStats = {
  totalGames: number;
  monthGames: number;
  succeedingCount: number;
  adequateCount: number;
  failingCount: number;
  totalTurns: number;
  totalIncidents: number;
  totalOutbreaks: number;
  totalEscalations: number;
  burnedAliases: number;
  deadContacts: number;
  chronicInfections: number;
  exposedCities: number;
  contaminatedCities: number;
  permanentSafehouses: number;
  controlCenters: number;
  buggedControlCenters: number;
  projectedScore: FinalScoreBreakdown | null;
};

export function normalizePlayerDeckPiles(game: Game): PlayerDeckPile[] {
  const existing = Array.isArray(game.playerDeckPiles) ? game.playerDeckPiles : [];
  const total = existing.reduce((sum, p) => sum + p.size, 0);
  if (total === game.playerDeck.length && existing.every((p) => p.size > 0)) {
    return existing.map((p) => ({ ...p }));
  }
  if (game.playerDeck.length === 0) return [];
  let escalations = 0;
  let satellites = 0;
  for (const id of game.playerDeck) {
    const card = game.playerCards[id];
    if (card?.kind === "escalation") escalations += 1;
    else if (card?.kind === "satellite") satellites += 1;
  }
  return [{ size: game.playerDeck.length, escalations, satellites }];
}

export function normalizeThreatStrataSizes(game: Game): number[] {
  const existing = Array.isArray(game.threatStrataSizes) ? game.threatStrataSizes : [];
  const total = existing.reduce((sum, n) => sum + n, 0);
  if (total === game.threatDeck.length && existing.every((n) => Number.isInteger(n) && n > 0)) {
    return [...existing];
  }
  return game.threatDeck.length > 0 ? [game.threatDeck.length] : [];
}

export function popThreatTop(game: Game): ThreatCard | undefined {
  const card = game.threatDeck.shift();
  if (!card) return undefined;
  game.threatStrataSizes = normalizeThreatStrataSizes({
    ...game,
    threatDeck: [card, ...game.threatDeck],
  });
  if (game.threatStrataSizes.length > 0) {
    game.threatStrataSizes[0] = game.threatStrataSizes[0]! - 1;
    if (game.threatStrataSizes[0]! <= 0) game.threatStrataSizes.shift();
  }
  return card;
}

export function popThreatBottom(game: Game): ThreatCard | undefined {
  const card = game.threatDeck.pop();
  if (!card) return undefined;
  game.threatStrataSizes = normalizeThreatStrataSizes({
    ...game,
    threatDeck: [...game.threatDeck, card],
  });
  if (game.threatStrataSizes.length > 0) {
    const last = game.threatStrataSizes.length - 1;
    game.threatStrataSizes[last] = game.threatStrataSizes[last]! - 1;
    if (game.threatStrataSizes[last]! <= 0) game.threatStrataSizes.pop();
  }
  return card;
}

export function intensifiedCards(discard: readonly Pick<ThreatCard, "kind" | "city">[]) {
  return discard.map(({ city, kind }) => ({ city, kind }))
    .sort((a, b) => a.city.localeCompare(b.city) || a.kind.localeCompare(b.kind));
}

export function pushThreatTopStratum(game: Game, cards: ThreatCard[]): void {
  if (cards.length === 0) return;
  game.threatStrataSizes = normalizeThreatStrataSizes(game);
  game.threatDeck = [...cards, ...game.threatDeck];
  game.threatStrataSizes.unshift(cards.length);
}

export function peekThreatTop(game: Game, limit: number): ThreatCard[] {
  const cards = game.threatDeck.slice(0, limit);
  markKnownTop(game, cards.length);
  return cards;
}

export function reorderThreatTop(game: Game, reordered: ThreatCard[]): void {
  markKnownTop(game, reordered.length);
  game.threatDeck = [...reordered, ...game.threatDeck.slice(reordered.length)];
}

function markKnownTop(game: Game, count: number): void {
  if (count === 0) return;
  const sizes = normalizeThreatStrataSizes(game);
  let consume = count;
  while (consume > 0 && sizes.length > 0) {
    if (sizes[0]! <= consume) {
      consume -= sizes.shift()!;
    } else {
      sizes[0] = sizes[0]! - consume;
      consume = 0;
    }
  }
  game.threatStrataSizes = [...Array<number>(count).fill(1), ...sizes];
}

export function removeThreatCardsMatching(
  game: Game,
  predicate: (card: ThreatCard) => boolean,
): void {
  const sizes = normalizeThreatStrataSizes(game);
  const nextDeck: ThreatCard[] = [];
  const nextSizes: number[] = [];
  let cursor = 0;
  for (const size of sizes) {
    let kept = 0;
    for (let i = 0; i < size; i++) {
      const card = game.threatDeck[cursor++]!;
      if (!predicate(card)) {
        nextDeck.push(card);
        kept += 1;
      }
    }
    if (kept > 0) nextSizes.push(kept);
  }
  game.threatDeck = nextDeck;
  game.threatStrataSizes = nextSizes;
}

export function shiftPlayerDeckCard(game: Game): CardId | undefined {
  const id = game.playerDeck.shift();
  if (!id) return undefined;
  const piles = normalizePlayerDeckPiles({
    ...game,
    playerDeck: [id, ...game.playerDeck],
  }).map((p) => ({ ...p }));
  const card = game.playerCards[id];
  if (piles.length > 0) {
    piles[0]!.size -= 1;
    if (card?.kind === "escalation" && piles[0]!.escalations > 0) piles[0]!.escalations -= 1;
    if (card?.kind === "satellite" && piles[0]!.satellites > 0) piles[0]!.satellites -= 1;
    if (piles[0]!.size <= 0) piles.shift();
  }
  game.playerDeckPiles = piles;
  return id;
}

export function removePlayerDeckCard(game: Game, cardId: CardId): boolean {
  const idx = game.playerDeck.indexOf(cardId);
  if (idx === -1) return false;
  const piles = normalizePlayerDeckPiles(game).map((p) => ({ ...p }));
  const card = game.playerCards[cardId];
  let cursor = 0;
  for (let i = 0; i < piles.length; i++) {
    const end = cursor + piles[i]!.size;
    if (idx < end) {
      piles[i]!.size -= 1;
      if (card?.kind === "escalation" && piles[i]!.escalations > 0) piles[i]!.escalations -= 1;
      if (card?.kind === "satellite" && piles[i]!.satellites > 0) piles[i]!.satellites -= 1;
      if (piles[i]!.size <= 0) piles.splice(i, 1);
      break;
    }
    cursor = end;
  }
  game.playerDeck.splice(idx, 1);
  game.playerDeckPiles = piles;
  return true;
}

export function threatStrata(game: Game): ThreatStratumView[] {
  const sizes = normalizeThreatStrataSizes(game);
  const out: ThreatStratumView[] = [];
  let cursor = 0;
  for (const size of sizes) {
    const slice = game.threatDeck.slice(cursor, cursor + size);
    cursor += size;
    const sorted = [...slice].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    out.push({ size: sorted.length, cards: sorted });
  }
  return out;
}

/** Exact hypergeometric probability that at least one matching card in `strata` is drawn in `draws` top draws. */
export function stratifiedDrawOdds(
  strata: readonly ThreatStratumView[],
  draws: number,
  matches: (card: ThreatCard) => boolean,
): number {
  if (draws <= 0) return 0;
  let remaining = draws;
  let missProb = 1;
  for (const stratum of strata) {
    if (remaining <= 0) break;
    const n = stratum.cards.length;
    if (n === 0) continue;
    const k = Math.min(remaining, n);
    let m = 0;
    for (const card of stratum.cards) {
      if (matches(card)) m += 1;
    }
    if (m > 0) {
      if (n - m < k) return 1;
      let stratumMiss = 1;
      for (let i = 0; i < k; i++) {
        stratumMiss *= (n - m - i) / (n - i);
      }
      missProb *= stratumMiss;
    }
    remaining -= k;
  }
  return Math.max(0, Math.min(1, 1 - missProb));
}

export function escalationOdds(piles: readonly PlayerDeckPile[], draws: number): number {
  return piledSpecialOdds(
    piles.map((p) => ({ size: p.size, specials: p.escalations })),
    draws,
  );
}

export function satelliteOdds(piles: readonly PlayerDeckPile[], draws: number): number {
  return piledSpecialOdds(
    piles.map((p) => ({ size: p.size, specials: p.satellites })),
    draws,
  );
}

export function drawsUntilEscalationCertain(piles: readonly PlayerDeckPile[]): number | null {
  let draws = 0;
  for (const pile of piles) {
    draws += pile.size;
    if (pile.escalations > 0) return draws - pile.escalations + 1;
  }
  return null;
}

export function outbreakBlastPreview(world: World, startCity: CityId): CityId[] {
  const game = world.game;
  if (!game || game.locations[startCity].diseaseCubes < 3) return [];

  // Isolate the resolver's writes without copying campaign history or predicting later draws.
  const preview: Game = {
    ...game,
    locations: structuredClone(game.locations),
    supplies: { ...game.supplies },
    stats: { ...game.stats },
    log: [],
    outcome: null,
  };
  // The resolver logs only successful placements. One extra token exposes the first
  // unmet demand, but no later city can receive a token in this preview.
  preview.supplies.incidentOutbreakTokens += 1;
  resolveDiseaseInfection({ ...world, game: preview }, startCity);
  return preview.log.filter(entry => entry.t === "outbreak").map(entry => entry.city);
}

export function computeGameInsights(world: World, audience: "team" | "spectator" = "team"): GameInsights | null {
  const game = world.game;
  if (!game) return null;

  const piles = normalizePlayerDeckPiles(game);
  const byKind = { city: 0, event: 0, escalation: 0, satellite: 0, relapse: 0 };
  const byRegion: Record<RegionId, number> = {
    "north-america": 0,
    "south-america": 0,
    europe: 0,
    africa: 0,
    asia: 0,
    "pacific-rim": 0,
  };
  const byAffiliation: Record<Affiliation, number> = {
    allied: 0,
    neutral: 0,
    soviet: 0,
  };
  const locations = new Map<CityId, CityCardLocation>();
  const remainingEvents: EventId[] = [];

  for (const id of game.playerDeck) {
    const card = game.playerCards[id];
    if (!card) continue;
    if (card.kind === "city") {
      locations.set(card.city, "deck");
    } else if (card.kind === "event") {
      byKind.event += 1;
      remainingEvents.push(card.event);
    } else if (card.kind === "escalation") {
      byKind.escalation += 1;
    } else if (card.kind === "satellite") {
      byKind.satellite += 1;
    } else if (card.kind === "relapse") {
      byKind.relapse += 1;
    }
  }

  for (const seat of game.seats) {
    for (const id of game.players[seat].hand) {
      const card = game.playerCards[id];
      if (card?.kind === "city") locations.set(card.city, "hand");
    }
  }
  for (const id of game.playerDiscard) {
    const card = game.playerCards[id];
    if (card?.kind === "city") locations.set(card.city, "discard");
  }
  for (const obj of game.objectives) {
    if (obj.hiddenCardId) {
      const city = cityOfCard(game, obj.hiddenCardId);
      if (city && !locations.has(city)) locations.set(city, obj.targetRevealed ? "objective" : "deck");
    }
    for (const tid of obj.trialCardIds) {
      const city = cityOfCard(game, tid);
      if (city) locations.set(city, "objective");
    }
  }

  // Increase counts resolved steps. A drawn Escalation can still be face up or already filed on older deals.
  let escalationsDrawn = game.escalationsInPlay?.length ?? 0;
  if (game.firstDraw && game.playerCards[game.firstDraw]?.kind === "escalation") escalationsDrawn += 1;
  let satellitesDrawn = 0;
  for (const id of game.playerDiscard) {
    const kind = game.playerCards[id]?.kind;
    if (kind === "satellite") satellitesDrawn += 1;
    if (kind === "escalation") escalationsDrawn += 1;
  }

  const level = pack.threatTrack[game.threatLevelIndex]!;
  const nextLevel =
    pack.threatTrack[Math.min(pack.threatTrack.length - 1, game.threatLevelIndex + 1)]!;
  const drawsRemaining =
    phaseOf(world) === "setup.threat" ? game.openingThreatsLeft :
    game.threatsLeft > 0 ? game.threatsLeft : game.skipThreat ? 0 : level;
  const strata = audience === "team" ? threatStrata(game) : [];

  const cityOdds: Partial<Record<CityId, number>> = {};
  const infectionOdds: Partial<Record<CityId, number>> = {};
  const atRisk: AtRiskCity[] = [];

  // JSON preserves insertion order. A deck-ordered index reveals draws and the last unseen objective.
  const cityCardLocations: Partial<Record<CityId, CityCardLocation>> = {};
  for (const ct of pack.cities) {
    const location = locations.get(ct.id);
    if (location) cityCardLocations[ct.id] = location;
    if (location === "deck") {
      byKind.city += 1;
      byRegion[ct.region] += 1;
      byAffiliation[ct.affiliation] += 1;
    }
    const cProb = stratifiedDrawOdds(
      strata,
      drawsRemaining,
      (card) => card.kind === "city" && card.city === ct.id,
    );
    if (cProb > 0) cityOdds[ct.id] = cProb;

    const iProb = stratifiedDrawOdds(
      strata,
      drawsRemaining,
      (card) => card.kind === "infection" && card.city === ct.id,
    );
    if (iProb > 0) infectionOdds[ct.id] = iProb;

    const loc = game.locations[ct.id];
    if (loc.agents >= 3 && cProb > 0) {
      atRisk.push({
        city: ct.id,
        kind: "incident",
        odds: cProb,
        agents: loc.agents,
        cubes: loc.diseaseCubes,
        chainCities: [],
      });
    }
    if (loc.diseaseCubes >= 3 && iProb > 0) {
      atRisk.push({
        city: ct.id,
        kind: "outbreak",
        odds: iProb,
        agents: loc.agents,
        cubes: loc.diseaseCubes,
        chainCities: outbreakBlastPreview(world, ct.id).filter(city => city !== ct.id),
      });
    }
  }

  atRisk.sort((a, b) => b.odds - a.odds || (a.city < b.city ? -1 : 1));

  const escalationWithin = drawsUntilEscalationCertain(piles);

  return {
    playerDeck: {
      count: game.playerDeck.length,
      turnsLeft: Math.floor((game.playerDeck.length + (game.firstDraw ? 1 : 0)) / 2),
      escalationsLeft: byKind.escalation,
      escalationsDrawn,
      escalationNextDraw: escalationOdds(piles, Math.min(game.firstDraw ? 1 : 2, game.playerDeck.length)),
      escalationWithin,
      escalationWithinTurns: escalationWithin === null ? null : Math.ceil((escalationWithin + (game.firstDraw ? 1 : 0)) / 2),
      satellitesLeft: byKind.satellite,
      satellitesDrawn,
      satelliteNextDraw: satelliteOdds(piles, Math.min(game.firstDraw ? 1 : 2, game.playerDeck.length)),
      byKind,
      byRegion,
      byAffiliation,
      cityCardLocations,
      remainingEvents: remainingEvents.sort(),
    },
    threat: {
      count: game.threatDeck.length,
      level,
      nextLevel,
      drawsRemaining,
      strata,
      cityOdds,
      infectionOdds,
      atRisk,
    },
  };
}

export function computeCampaignStats(world: World): CampaignStats {
  const c = world.campaign;
  let monthGames = 0;
  let succeedingCount = 0;
  let adequateCount = 0;
  let failingCount = 0;
  let totalTurns = 0;
  let totalIncidents = 0;
  let totalOutbreaks = 0;
  let totalEscalations = 0;

  for (const res of c.results) {
    if (res.month === 0) continue;
    totalTurns += res.turns;
    totalIncidents += res.incidents;
    totalOutbreaks += res.outbreaks;
    totalEscalations += res.escalations;
    monthGames += 1;
    if (res.evaluation === "SUCCEEDING") succeedingCount += 1;
    else if (res.evaluation === "ADEQUATE") adequateCount += 1;
    else failingCount += 1;
  }

  let burnedAliases = 0;
  let deadContacts = 0;
  let chronicInfections = 0;
  for (const color of PASSPORT_COLORS) {
    const p = c.passports[color];
    chronicInfections += p.chronicInfections;
    for (const aff of pack.affiliations) {
      const a = p.aliases[aff];
      if (a.burned) burnedAliases += 1;
      for (const asset of a.assets) {
        if (asset.dead) deadContacts += 1;
      }
    }
  }

  let exposedCities = 0;
  let contaminatedCities = 0;
  let permanentSafehouses = 0;
  let controlCenters = 0;
  let buggedControlCenters = 0;
  for (const city of Object.values(c.cities)) {
    if (city.exposedIntensity !== null) exposedCities += 1;
    if (city.contaminated) contaminatedCities += 1;
    if (city.permanentSafehouse) permanentSafehouses += 1;
    if (city.controlCenter) controlCenters += 1;
    if (city.bugged) buggedControlCenters += 1;
  }

  return {
    totalGames: monthGames,
    monthGames,
    succeedingCount,
    adequateCount,
    failingCount,
    totalTurns,
    totalIncidents,
    totalOutbreaks,
    totalEscalations,
    burnedAliases,
    deadContacts,
    chronicInfections,
    exposedCities,
    contaminatedCities,
    permanentSafehouses,
    controlCenters,
    buggedControlCenters,
    projectedScore: c.finalScore === null ? null : computeFinalScoreBreakdown(world),
  };
}
