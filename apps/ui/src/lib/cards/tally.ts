import {
  AFFILIATIONS,
  pack,
  stratifiedDrawOdds,
  type Affiliation,
  type CityId,
  type PlayerCard,
  type PlayerView,
  type SeatId,
  type ThreatCard,
} from "@repo/game";
import type { MiniatureId } from "#lib/pieces/inventory.ts";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";

type Campaign = PlayerView["campaign"];
type Game = NonNullable<PlayerView["game"]>;

export type ThreatEntry = { card: ThreatCard; key: string; city: CityId; name: string; infection: boolean };

export type ThreatLayer = {
  key: string;
  title: string;
  /** Cards whose exact order the team has seen. Their entries stay in that order. */
  ordered: boolean;
  /** How many of this layer's cards the next Threat draws will take. */
  taken: number;
  /** Chance that any one card here is among those draws. */
  odds: number;
  entries: ThreatEntry[];
};

type SpecialKind = Exclude<PlayerCard["kind"], "city">;

const specialKinds = [
  { kind: "event", icon: "debrief", label: "Event" },
  { kind: "escalation", icon: "agent", label: "Escalation" },
  { kind: "satellite", icon: "satellite", label: "Satellite" },
  { kind: "relapse", icon: "relapse", label: "Relapse" },
  { kind: "symptom", icon: "medusa", label: "Symptom" },
] as const satisfies readonly { kind: SpecialKind; icon: AnySymbolId; label: string }[];

function specialGroups(counts: Partial<Record<SpecialKind, number>>) {
  return specialKinds.flatMap(({ kind, icon, label }) => {
    const count = counts[kind];
    return count ? [{ kind, icon, label: count === 1 || kind === "relapse" ? label : label + "s", count }] : [];
  });
}

export type DiscardEntry = {
  key: string;
  label: string;
  card: PlayerCard;
  count: number;
  icon: AnySymbolId;
};

export type SupplyItem = (
  | { display: "tracker"; miniature?: never }
  | { display: "slots" | "count"; miniature: MiniatureId }
) & {
  total: number;
  key: string;
  icon: AnySymbolId;
  label: string;
  detail?: string;
  count: number;
  warn: boolean;
};

export type HoverCardFact = {
  key: string;
  text: string;
  icon?: AnySymbolId;
  warn: boolean;
};

export type DeckTally = {
  player: {
    count: number;
    turnsLeft: number;
    setAside: number;
    escalation: {
      next: number;
      within: number | null;
      withinTurns: number | null;
      drawn: number;
      left: number;
      hot: boolean;
    };
    satellite: { next: number; drawn: number; left: number } | null;
    cities: { affiliation: Affiliation; cities: { id: CityId; name: string }[] }[];
    others: ReturnType<typeof specialGroups>;
    discard: number;
    discardEntries: DiscardEntry[];
  };
  threat: {
    count: number;
    track: { level: number; current: boolean; passed: boolean }[];
    draws: number;
    /** Empty for a spectator, who may not count the deck. */
    layers: ThreatLayer[];
    discard: ThreatEntry[];
    end: ThreatEntry[];
  };
};

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

function entryOf(card: ThreatCard): ThreatEntry {
  return { card, key: card.id, city: card.city, name: pack.cityById[card.city].name, infection: card.kind === "infection" };
}

export function threatPrints(entries: readonly ThreatEntry[], ordered: boolean) {
  const prints = new Map<string, { entry: ThreatEntry; count: number }>();
  for (const entry of entries) {
    const { card } = entry;
    const key = ordered ? entry.key : card.kind === "city" ? card.city : `infection:${card.city}:${card.startingIntensity}`;
    const print = prints.get(key);
    if (print) print.count++;
    else prints.set(key, { entry, count: 1 });
  }
  return [...prints.values()];
}

function playerDiscardEntries(cards: readonly { id: string; card: PlayerCard }[]): DiscardEntry[] {
  const cities = new Map<string, DiscardEntry>();
  const specials = new Map<string, DiscardEntry>();
  const addTo = (map: Map<string, DiscardEntry>, card: PlayerCard, key: string, label: string, icon: AnySymbolId) => {
    const existing = map.get(key);
    if (existing) existing.count += 1;
    else map.set(key, { key, label, count: 1, icon, card });
  };

  for (const { card } of cards) {
    switch (card.kind) {
      case "city": {
        const def = pack.cityById[card.city];
        addTo(cities, card, `city:${card.city}`, def.name, def.affiliation);
        break;
      }
      case "event":
        addTo(specials, card, `event:${card.event}`, pack.eventById[card.event].name, "debrief");
        break;
      case "escalation":
        addTo(specials, card, "escalation", "Escalation", "agent");
        break;
      case "satellite":
        addTo(specials, card, `satellite:${card.region}`, `Satellite · ${pack.regionNames[card.region]}`, "satellite");
        break;
      case "relapse":
        addTo(specials, card, "relapse", "Relapse", "relapse");
        break;
      case "symptom":
        addTo(specials, card, `symptom:${card.name}`, card.name, "medusa");
        break;
    }
  }

  const cityList = [...cities.values()].sort((a, b) => a.label.localeCompare(b.label));
  const specialList = [...specials.values()].sort((a, b) => a.label.localeCompare(b.label));
  return [...cityList, ...specialList];
}

export function playerDiscardGroups(entries: readonly DiscardEntry[]) {
  const counts: Partial<Record<SpecialKind, number>> = {};
  for (const { card, count } of entries) {
    if (card.kind !== "city") counts[card.kind] = (counts[card.kind] ?? 0) + count;
  }
  return [
    ...pack.affiliations.flatMap(affiliation => {
      const cities = entries.filter(entry => entry.card.kind === "city" && entry.icon === affiliation);
      return cities.length ? [{ kind: affiliation, icon: affiliation, count: cities.reduce((n, entry) => n + entry.count, 0), entries: cities }] : [];
    }),
    ...specialGroups(counts).map(group => ({
      ...group, entries: entries.filter(entry => entry.card.kind === group.kind),
    })),
  ];
}

function threatLayers(game: Game): ThreatLayer[] {
  const { strata, drawsRemaining } = game.insights.threat;
  const known = strata.findIndex(layer => layer.size !== 1);
  const seen = strata.slice(0, known < 0 ? strata.length : known).map(layer => layer.cards[0]!);
  const hidden = strata.slice(seen.length).filter(layer => layer.size > 0);
  const layers: ThreatLayer[] = [];
  let left = drawsRemaining;
  if (seen.length) {
    const taken = Math.min(left, seen.length);
    left -= taken;
    layers.push({ key: "known", title: "Known order", ordered: true, taken, odds: taken / seen.length, entries: seen.map(entryOf) });
  }
  for (const [index, layer] of hidden.entries()) {
    const taken = Math.min(left, layer.size);
    left -= taken;
    const sample = layer.cards[0]!;
    const title = hidden.length === 1 && !seen.length ? "In the deck"
      : index === 0 ? (seen.length ? "Beneath them" : "On top")
        : index === hidden.length - 1 ? "At the bottom" : `Layer ${index + 1}`;
    layers.push({
      key: `layer-${index}`, title, ordered: false, taken,
      odds: stratifiedDrawOdds(strata, drawsRemaining, card => card.id === sample.id),
      entries: layer.cards.map(entryOf).sort(byName),
    });
  }
  return layers;
}

export function deckTally(game: Game): DeckTally {
  const { playerDeck, threat } = game.insights;
  const unseen = pack.cities.filter(city => playerDeck.cityCardLocations[city.id] === "deck");
  const kinds = playerDeck.byKind;
  // Public city locations mix the unrevealed target into the deck so nobody can deduce its identity.
  const setAside = Object.values(kinds).reduce((total, n) => total + n, 0) - playerDeck.count;
  const satellitesTotal = playerDeck.satellitesDrawn + playerDeck.satellitesLeft;
  return {
    player: {
      count: game.playerDeckCount,
      turnsLeft: playerDeck.turnsLeft,
      setAside,
      escalation: {
        next: playerDeck.escalationNextDraw,
        within: playerDeck.escalationWithin,
        withinTurns: playerDeck.escalationWithinTurns,
        drawn: playerDeck.escalationsDrawn,
        left: playerDeck.escalationsLeft,
        hot: playerDeck.escalationNextDraw >= 0.5,
      },
      satellite: satellitesTotal
        ? { next: playerDeck.satelliteNextDraw, drawn: playerDeck.satellitesDrawn, left: playerDeck.satellitesLeft }
        : null,
      cities: pack.affiliations.map(affiliation => ({
        affiliation,
        cities: unseen.filter(city => city.affiliation === affiliation).map(({ id, name }) => ({ id, name })).sort(byName),
      })).filter(group => group.cities.length),
      others: specialGroups(kinds),
      discard: game.playerDiscard.length,
      discardEntries: playerDiscardEntries(game.playerDiscard),
    },
    threat: {
      count: game.threatDeckCount,
      track: pack.threatTrack.map((level, index) => ({
        level, current: index === game.threatLevelIndex, passed: index < game.threatLevelIndex,
      })),
      draws: threat.drawsRemaining,
      layers: threatLayers(game),
      discard: game.threatDiscard.map(entryOf).sort(byName),
      end: game.gameEndArea.map(entryOf).sort(byName),
    },
  };
}

export const WARN_AGENTS = 8;

/** Unlocked physical pieces remaining in reserve, without naming anything from sealed boxes. */
export function supplyReserve(campaign: Campaign, game: Game): SupplyItem[] {
  const { supplies } = game;
  const outbreak = campaign.rules.includes("Y");
  const cubesUnlocked = outbreak || campaign.diseaseCubeSupplyMax > 0 || supplies.diseaseCubes > 0;
  const permanent = pack.cities.filter(c => game.cities[c.id].permanentSafehouse && game.cities[c.id].safehouse).length;
  const items: SupplyItem[] = [
    {
      key: "agents", icon: "agent", label: "Agents", count: supplies.agents, warn: supplies.agents <= WARN_AGENTS,
      display: "count", miniature: "agent", total: pack.supplies.agents,
    },
    {
      key: "incidents", display: "tracker", total: pack.supplies.incidentOutbreakTokens,
      icon: "incident",
      label: outbreak ? "Incident / Outbreak" : "Incident tokens",
      count: supplies.incidentOutbreakTokens,
      warn: supplies.incidentOutbreakTokens <= 3,
    },
  ];
  if (cubesUnlocked) {
    items.push({
      key: "cubes", icon: "medusa", label: "Cubes", count: supplies.diseaseCubes, warn: supplies.diseaseCubes < 4,
      display: "count", miniature: "cube", total: Math.max(campaign.diseaseCubeSupplyMax, supplies.diseaseCubes),
    });
  }
  items.push({
    key: "safehouses", icon: "safehouse", label: "Temporary safehouses", count: supplies.safehouses, warn: false,
    detail: permanent ? `${permanent} permanent on the map` : undefined,
    display: "slots", miniature: "temporary", total: Math.max(pack.supplies.safehouses - permanent, supplies.safehouses),
  });
  for (const aff of AFFILIATIONS) {
    const count = game.teams.filter(team => team.affiliation === aff && team.city === null).length;
    const name = aff[0]!.toUpperCase() + aff.slice(1);
    items.push({
      display: "slots", miniature: `van-${aff}`, total: pack.supplies.teamsPerAffiliation,
      key: `team-${aff}`, icon: `van-${aff}`, label: `${name} teams`, count, warn: false,
    });
  }
  if (campaign.rules.includes("E") || supplies.actionTokens > 0) {
    items.push({
      key: "action-tokens", icon: "action-token", label: "Action tokens", count: supplies.actionTokens, warn: false,
      display: "count", miniature: "action", total: pack.supplies.actionTokens,
    });
  }
  if (campaign.rules.includes("K") || supplies.pursuitTokens > 0) {
    const pursuitShort = game.objectives.some(o => o.status === "active" && o.pursuit && o.pursuit.shortfall > 0);
    items.push({
      key: "pursuit", icon: "pursuit", label: "Pursuit", count: supplies.pursuitTokens, warn: Boolean(pursuitShort) || supplies.pursuitTokens <= 2,
      display: "count", miniature: "pursuit", total: pack.supplies.pursuitTokens,
    });
  }
  if (campaign.rules.includes("N") || supplies.checkpointTokens > 0) {
    items.push({
      key: "checkpoints", icon: "checkpoint", label: "Checkpoints", count: supplies.checkpointTokens, warn: false,
      display: "count", miniature: "checkpoint", total: pack.supplies.checkpointTokens,
    });
  }
  if (campaign.rules.includes("D") || campaign.rules.includes("W") || supplies.satellites > 0 || game.satellites.length > 0) {
    items.push({
      key: "satellites", icon: "satellite", label: "Satellites", count: supplies.satellites, warn: false,
      display: "slots", miniature: "satellite", total: supplies.satellites + game.satellites.length,
    });
  }
  if (campaign.rules.includes("H") || supplies.symptoms.length > 0) {
    items.push({
      key: "symptoms", icon: "chronic-infection", label: "Symptoms", count: supplies.symptoms.length, warn: false,
      display: "count", miniature: "symptom", total: pack.supplies.symptoms,
    });
  }
  return items;
}

type DrawRisk = {
  city: CityId;
  kind: "incident" | "outbreak" | "chance-high" | "chance-mid" | "chance-low";
  pct: number;
};

export function drawRisks(threat: Game["insights"]["threat"]): DrawRisk[] {
  const { cityOdds, infectionOdds, strata, drawsRemaining, atRisk } = threat;
  const spots: DrawRisk[] = atRisk.map(({ city, kind, odds }) => ({ city, kind, pct: odds * 100 }));
  const primed = new Set(atRisk.map(risk => risk.city));
  for (const { id: city } of pack.cities) {
    if (primed.has(city)) continue;
    const cityChance = cityOdds[city] ?? 0;
    const infection = infectionOdds[city] ?? 0;
    // City and Infection draws from the same layer are not independent.
    const odds = cityChance && infection
      ? stratifiedDrawOdds(strata, drawsRemaining, card => card.city === city)
      : cityChance || infection;
    if (!odds) continue;
    const pct = odds * 100;
    const rounded = Math.round(pct);
    spots.push({ city, pct, kind: rounded >= 50 ? "chance-high" : rounded >= 20 ? "chance-mid" : "chance-low" });
  }
  return spots;
}

export const percent = (odds: number) => odds > 0 && odds < 0.01 ? "<1%" : `${Math.round(odds * 100)}%`;

export function riskDetail(risk: Game["insights"]["threat"]["atRisk"][number]) {
  const chain = risk.chainCities.length
    ? ` → ${risk.chainCities.map(id => pack.cityById[id].name).join(", ")}`
    : "";
  return `${percent(risk.odds)} ${risk.kind}${chain}`;
}

export const drawWindow = (draws: number) => draws === 1 ? "on the next draw" : `among the next ${draws} draws`;

export function certainWithinLabel(cardsCount: number, turns: number | null) {
  const cardText = `${cardsCount} ${cardsCount === 1 ? "card" : "cards"}`;
  if (turns === null) return cardText;
  return turns <= 1 ? `${cardText} · next draw` : `${cardText} · ≤${turns} turns`;
}

function ordinal(n: number) {
  const teens = n % 100 > 10 && n % 100 < 14;
  return `${n}${(!teens && ["th", "st", "nd", "rd"][n % 10]) || "th"}`;
}

/** Concise card and Threat draw telemetry for the map hover. */
export function cityHoverFacts(game: Game, city: CityId, nameOf: (seat: SeatId) => string): HoverCardFact[] {
  const out: HoverCardFact[] = [];
  const state = game.cities[city];
  const place = game.insights.playerDeck.cityCardLocations[city];
  const holder = game.seats.find(seat => game.players[seat].hand.some(({ card }) => card.kind === "city" && card.city === city));
  const first = game.firstDraw?.card;
  const faceUp = first?.kind === "city" && first.city === city;
  const possibleTarget = game.objectives.some(objective => objective.remainingCandidates?.includes(city));
  const cardPlace = faceUp ? "Face up"
    : place === "hand" ? holder && `${nameOf(holder)}’s hand`
      : place === "deck" ? (possibleTarget ? "Deck or objective" : "In deck")
        : place === "discard" ? "Discarded"
          : place === "objective" ? "Objective" : undefined;
  if (cardPlace) out.push({ key: "city-card", text: `City card · ${cardPlace}`, warn: false });

  const draws = game.insights.threat.drawsRemaining;
  const layers = threatLayers(game);
  for (const infection of [false, true]) {
    const label = infection ? "Infection" : "Threat";
    const icon: AnySymbolId = infection ? "medusa" : "agent";
    const primed = infection ? state.diseaseCubes >= 3 : state.agents >= 3;
    const mine = (entry: ThreatEntry) => entry.city === city && entry.infection === infection;
    const totalOdds = (infection ? game.insights.threat.infectionOdds[city] : game.insights.threat.cityOdds[city]) ?? 0;
    const matchingLayers = layers.filter(layer => layer.entries.some(mine));
    if (matchingLayers.length) {
      const ordered = matchingLayers.find(layer => layer.ordered);
      const totalCopies = matchingLayers.reduce((n, layer) => n + layer.entries.filter(mine).length, 0);
      const suffix = totalCopies > 1 ? ` ×${totalCopies}` : "";
      if (ordered) {
        const index = ordered.entries.findIndex(mine);
        const hitNext = index < ordered.taken || totalOdds > 0;
        const pos = `${ordinal(index + 1)} from top`;
        const warnText = hitNext && primed ? (infection ? " · Outbreak" : " · Incident") : "";
        out.push({ key: `${label}-deck`, text: `${label}${suffix} · ${pos}${warnText}`, icon, warn: primed && hitNext });
      } else {
        const hitNext = draws > 0 && totalOdds > 0;
        const warnText = hitNext && primed ? (infection ? " · Outbreak" : " · Incident") : "";
        const text = hitNext
          ? `${label}${suffix} · ${percent(totalOdds)} next${warnText}`
          : `${label}${suffix} · In deck`;
        out.push({ key: `${label}-deck`, text, icon, warn: primed && hitNext });
      }
    }
    const filed = (card: ThreatCard) => card.city === city && (card.kind === "infection") === infection;
    const discarded = game.threatDiscard.filter(filed).length;
    if (discarded) {
      out.push({ key: `${label}-discard`, text: `${label}${discarded > 1 ? ` ×${discarded}` : ""} · Discard`, icon, warn: false });
    }
    const ended = game.gameEndArea.filter(filed).length;
    if (ended) {
      out.push({ key: `${label}-end`, text: `${label}${ended > 1 ? ` ×${ended}` : ""} · Game end`, icon, warn: false });
    }
  }
  return out;
}

/** Permanent marks the campaign has collected. A mark nobody has earned stays unnamed. */
export function campaignMarks(stats: PlayerView["campaignStats"]) {
  const mark = (count: number, one: string, many: string) => ({ count, label: count === 1 ? one : many });
  return [
    mark(stats.burnedAliases, "alias burned", "aliases burned"),
    mark(stats.deadContacts, "contact lost", "contacts lost"),
    mark(stats.chronicInfections, "chronic infection", "chronic infections"),
    mark(stats.exposedCities, "city exposed", "cities exposed"),
    mark(stats.contaminatedCities, "city contaminated", "cities contaminated"),
    mark(stats.permanentSafehouses, "permanent safehouse", "permanent safehouses"),
    mark(stats.controlCenters, "Control Center", "Control Centers"),
    mark(stats.buggedControlCenters, "Control Center bugged", "Control Centers bugged"),
  ].filter(entry => entry.count);
}
