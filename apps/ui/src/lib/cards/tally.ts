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
import type { AnySymbolId } from "#lib/symbols/symbols.ts";

type Campaign = PlayerView["campaign"];
type Game = NonNullable<PlayerView["game"]>;

export type ThreatEntry = { key: string; city: CityId; name: string; infection: boolean };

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

export type DiscardEntry = {
  key: string;
  label: string;
  count: number;
  icon?: AnySymbolId;
};

export type SupplyItem = {
  key: string;
  icon: AnySymbolId;
  label: string;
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
    others: { label: string; count: number }[];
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

function threatEntry(id: string, city: CityId, infection: boolean): ThreatEntry {
  return { key: id, city, name: pack.cityById[city].name, infection };
}

const entryOf = (card: ThreatCard) => threatEntry(card.id, card.city, card.kind === "infection");

function playerDiscardEntries(cards: readonly { id: string; card: PlayerCard }[]): DiscardEntry[] {
  const cities = new Map<string, DiscardEntry>();
  const specials = new Map<string, DiscardEntry>();
  const addTo = (map: Map<string, DiscardEntry>, key: string, label: string, icon?: AnySymbolId) => {
    const existing = map.get(key);
    if (existing) existing.count += 1;
    else map.set(key, { key, label, count: 1, icon });
  };

  for (const { card } of cards) {
    switch (card.kind) {
      case "city": {
        const def = pack.cityById[card.city];
        addTo(cities, `city:${card.city}`, def.name, def.affiliation);
        break;
      }
      case "event":
        addTo(specials, `event:${card.event}`, pack.eventById[card.event].name, "debrief");
        break;
      case "escalation":
        addTo(specials, "escalation", "Escalation", "incident");
        break;
      case "satellite":
        addTo(specials, `satellite:${card.region}`, `Satellite · ${pack.regionNames[card.region]}`, "satellite");
        break;
      case "relapse":
        addTo(specials, "relapse", "Relapse", "relapse");
        break;
      case "symptom":
        addTo(specials, `symptom:${card.name}`, card.name, "medusa");
        break;
    }
  }

  const cityList = [...cities.values()].sort((a, b) => a.label.localeCompare(b.label));
  const specialList = [...specials.values()].sort((a, b) => a.label.localeCompare(b.label));
  return [...cityList, ...specialList];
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
      others: [
        { label: kinds.event === 1 ? "Event" : "Events", count: kinds.event },
        { label: kinds.escalation === 1 ? "Escalation" : "Escalations", count: kinds.escalation },
        { label: kinds.satellite === 1 ? "Satellite" : "Satellites", count: kinds.satellite },
        { label: "Relapse", count: kinds.relapse },
      ].filter(kind => kind.count),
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

/** Unlocked physical pieces remaining in reserve, without naming anything from sealed boxes. */
export function supplyReserve(campaign: Campaign, game: Game): SupplyItem[] {
  const { supplies } = game;
  const outbreak = campaign.rules.includes("Y");
  const cubesUnlocked = outbreak || campaign.diseaseCubeSupplyMax > 0 || supplies.diseaseCubes > 0;
  const items: SupplyItem[] = [
    { key: "agents", icon: "agent", label: "Agents", count: supplies.agents, warn: supplies.agents < 4 },
    {
      key: "incidents",
      icon: "incident",
      label: outbreak ? "Incident / Outbreak" : "Incident tokens",
      count: supplies.incidentOutbreakTokens,
      warn: supplies.incidentOutbreakTokens <= 2,
    },
  ];
  if (cubesUnlocked) {
    items.push({ key: "cubes", icon: "medusa", label: "Cubes", count: supplies.diseaseCubes, warn: supplies.diseaseCubes < 4 });
  }
  items.push({ key: "safehouses", icon: "safehouse", label: "Safehouses", count: supplies.safehouses, warn: false });
  for (const aff of AFFILIATIONS) {
    const count = game.teams.filter(team => team.affiliation === aff && team.city === null).length;
    const name = aff[0]!.toUpperCase() + aff.slice(1);
    items.push({ key: `team-${aff}`, icon: `van-${aff}`, label: `${name} teams`, count, warn: false });
  }
  if (campaign.rules.includes("E") || supplies.actionTokens > 0) {
    items.push({ key: "action-tokens", icon: "action-token", label: "Action tokens", count: supplies.actionTokens, warn: false });
  }
  if (campaign.rules.includes("K") || supplies.pursuitTokens > 0) {
    const pursuitShort = game.objectives.some(o => o.status === "active" && o.pursuit && o.pursuit.shortfall > 0);
    items.push({ key: "pursuit", icon: "pursuit", label: "Pursuit", count: supplies.pursuitTokens, warn: Boolean(pursuitShort) || supplies.pursuitTokens <= 2 });
  }
  if (campaign.rules.includes("N") || supplies.checkpointTokens > 0) {
    items.push({ key: "checkpoints", icon: "checkpoint", label: "Checkpoints", count: supplies.checkpointTokens, warn: false });
  }
  if (campaign.rules.includes("D") || supplies.satellites > 0 || game.satellites.length > 0) {
    items.push({ key: "satellites", icon: "satellite", label: "Satellites", count: supplies.satellites, warn: false });
  }
  if (campaign.rules.includes("H") || supplies.symptoms.length > 0) {
    items.push({ key: "symptoms", icon: "chronic-infection", label: "Symptoms", count: supplies.symptoms.length, warn: false });
  }
  return items;
}

export const percent = (odds: number) => odds > 0 && odds < 0.01 ? "<1%" : `${Math.round(odds * 100)}%`;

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

/** Public card locations from the same settled draw as the odds. */
export function cityCardFacts(game: Game, city: CityId, nameOf: (seat: SeatId) => string) {
  const facts: { label: string; text: string }[] = [];
  const place = game.insights.playerDeck.cityCardLocations[city];
  const holder = game.seats.find(seat => game.players[seat].hand.some(({ card }) => card.kind === "city" && card.city === city));
  const first = game.firstDraw?.card;
  const faceUp = first?.kind === "city" && first.city === city;
  const possibleTarget = game.objectives.some(objective => objective.remainingCandidates?.includes(city));
  const card = faceUp ? "Drawn, face up"
    : place === "hand" ? holder && `${nameOf(holder)}’s hand`
      : place === "deck" ? (possibleTarget ? "Player deck or face-down objective" : "Player deck")
        : place === "discard" ? "Player discard"
          : place === "objective" ? "Set aside for an objective" : undefined;
  if (card) facts.push({ label: "City card", text: card });

  const draws = game.insights.threat.drawsRemaining;
  const layers = threatLayers(game);
  for (const infection of [false, true]) {
    const singular = infection ? "Infection card" : "Threat card";
    const pluralLabel = (count: number) => count > 1 ? `${singular}s (×${count})` : singular;
    const mine = (entry: ThreatEntry) => entry.city === city && entry.infection === infection;
    const totalOdds = (infection ? game.insights.threat.infectionOdds[city] : game.insights.threat.cityOdds[city]) ?? 0;
    const orderedPositions: number[] = [];
    let hiddenCopies = 0;
    for (const layer of layers) {
      if (layer.ordered) {
        layer.entries.forEach((entry, i) => {
          if (mine(entry)) orderedPositions.push(i + 1);
        });
      } else {
        hiddenCopies += layer.entries.filter(mine).length;
      }
    }
    const deckCopies = orderedPositions.length + hiddenCopies;
    if (deckCopies) {
      const positions = orderedPositions.map(n => `${ordinal(n)} from the top`).join(", ");
      const oddsText = draws && totalOdds > 0 ? `${percent(totalOdds)} ${drawWindow(draws)}` : "";
      const text = orderedPositions.length && hiddenCopies
        ? `Threat deck · ${positions} (+${hiddenCopies} deeper${oddsText ? ` · ${oddsText}` : ""})`
        : orderedPositions.length
          ? `Threat deck · ${positions}`
          : oddsText ? `Threat deck · ${oddsText}` : "Threat deck";
      facts.push({ label: pluralLabel(deckCopies), text });
    }
    const filed = (card: ThreatCard) => card.city === city && (card.kind === "infection") === infection;
    const discarded = game.threatDiscard.filter(filed).length;
    if (discarded) {
      facts.push({ label: pluralLabel(discarded), text: "Threat discard · Returns to the top at the next Escalation" });
    }
    const ended = game.gameEndArea.filter(filed).length;
    if (ended) {
      facts.push({ label: pluralLabel(ended), text: "Game end area" });
    }
  }
  return facts;
}

/** Concise card and Threat draw telemetry for the map hover / keyboard aim bar. */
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
