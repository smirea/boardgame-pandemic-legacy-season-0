import {
  pack,
  stratifiedDrawOdds,
  type Affiliation,
  type CityId,
  type PlayerView,
  type SeatId,
  type ThreatCard,
} from "@repo/game";
import type { Card } from "./catalog.ts";

type Game = NonNullable<PlayerView["game"]>;
type FaceUp = { id: string; print: Card };

/** The piles as the table currently shows them, which can trail the engine while a card is in flight. */
export type VisibleStock = {
  player: number;
  threat: number;
  first: readonly FaceUp[];
  playerDiscard: readonly FaceUp[];
  threatDiscard: readonly FaceUp[];
  end: readonly FaceUp[];
};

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

export type DeckTally = {
  player: {
    count: number;
    turnsLeft: number;
    setAside: number;
    escalation: { next: number; within: number | null; drawn: number; left: number };
    satellite: { next: number; left: number } | null;
    cities: { affiliation: Affiliation; cities: { id: CityId; name: string }[] }[];
    others: { label: string; count: number }[];
    discard: number;
  };
  threat: {
    count: number;
    track: { level: number; current: boolean; passed: boolean }[];
    draws: number;
    /** Empty for a spectator, who may not count the deck. */
    layers: ThreatLayer[];
    discard: ThreatEntry[];
    end: number;
  };
};

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

function threatEntry(id: string, city: CityId, infection: boolean): ThreatEntry {
  return { key: id, city, name: pack.cityById[city].name, infection };
}

function faceUpThreats(cards: readonly FaceUp[]) {
  return cards.flatMap(({ id, print: { face } }) =>
    face.kind === "threat" || face.kind === "infection" ? [threatEntry(id, face.city, face.kind === "infection")] : []);
}

const entryOf = (card: ThreatCard) => threatEntry(card.id, card.city, card.kind === "infection");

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

export function deckTally(game: Game, stock: VisibleStock): DeckTally {
  const { playerDeck, threat } = game.insights;
  const unseen = pack.cities.filter(city => playerDeck.cityCardLocations[city.id] === "deck");
  const kinds = playerDeck.byKind;
  // Public city locations mix the unrevealed target into the deck so nobody can deduce its identity.
  const setAside = Object.values(kinds).reduce((total, n) => total + n, 0) - playerDeck.count;
  return {
    player: {
      count: stock.player,
      turnsLeft: playerDeck.turnsLeft,
      setAside,
      escalation: {
        next: playerDeck.escalationNextDraw,
        within: playerDeck.escalationWithin,
        drawn: playerDeck.escalationsDrawn,
        left: playerDeck.escalationsLeft,
      },
      satellite: playerDeck.satellitesLeft ? { next: playerDeck.satelliteNextDraw, left: playerDeck.satellitesLeft } : null,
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
      discard: stock.playerDiscard.length,
    },
    threat: {
      count: stock.threat,
      track: pack.threatTrack.map((level, index) => ({
        level, current: index === game.threatLevelIndex, passed: index < game.threatLevelIndex,
      })),
      draws: threat.drawsRemaining,
      layers: threatLayers(game),
      discard: faceUpThreats(stock.threatDiscard).sort(byName),
      end: stock.end.length,
    },
  };
}

export const percent = (odds: number) => odds > 0 && odds < 0.01 ? "<1%" : `${Math.round(odds * 100)}%`;

export const drawWindow = (draws: number) => draws === 1 ? "on the next draw" : `among the next ${draws} draws`;

function ordinal(n: number) {
  const teens = n % 100 > 10 && n % 100 < 14;
  return `${n}${(!teens && ["th", "st", "nd", "rd"][n % 10]) || "th"}`;
}

/** Where each of one city's cards lies, as far as this table can know. A card in flight has no line until it lands. */
export function cityCardFacts(game: Game, stock: VisibleStock, city: CityId, nameOf: (seat: SeatId) => string) {
  const facts: { label: string; text: string }[] = [];
  const place = game.insights.playerDeck.cityCardLocations[city];
  const holder = game.seats.find(seat => game.players[seat].hand.some(({ card }) => card.kind === "city" && card.city === city));
  const faceUp = stock.first.some(({ print: { face } }) => face.kind === "city" && face.city === city);
  const possibleTarget = game.objectives.some(objective => objective.remainingCandidates?.includes(city));
  const card = faceUp ? "Drawn, face up"
    : place === "hand" ? holder && `${nameOf(holder)}’s hand`
      : place === "deck" ? (possibleTarget ? "Player deck or face-down objective" : "Player deck")
        : place === "discard" ? "Player discard"
          : place === "objective" ? "Set aside for an objective" : undefined;
  if (card) facts.push({ label: "City card", text: card });

  const { draws, layers } = deckTally(game, stock).threat;
  for (const infection of [false, true]) {
    const label = infection ? "Infection card" : "Threat card";
    const mine = (entry: ThreatEntry) => entry.city === city && entry.infection === infection;
    for (const layer of layers) {
      const index = layer.entries.findIndex(mine);
      if (index < 0) continue;
      const among = `${percent(layer.odds)} ${drawWindow(draws)}`;
      facts.push({
        label,
        text: layer.ordered ? `Threat deck · ${ordinal(index + 1)} from the top`
          : draws && layer.odds > 0 ? `Threat deck · ${among}` : "Threat deck",
      });
    }
    if (faceUpThreats(stock.threatDiscard).some(mine))
      facts.push({ label, text: "Threat discard · Returns to the top at the next Escalation" });
    if (faceUpThreats(stock.end).some(mine)) facts.push({ label, text: "Game end area" });
  }
  return facts;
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
