import type { AnimationCue, CityId, PlayerView, SeatId } from "@repo/game";
import { playerCard, threatCard, type Card } from "#lib/cards/catalog.ts";
import { nameOf } from "#lib/game/orders.ts";
import { RESERVE, type Game } from "./board.ts";

export const PILES = {
  player: { x: 1030, y: 699, turn: -5 },
  playerDiscard: { x: 1144, y: 697, turn: 4 },
  first: { x: 1290, y: 753, turn: -2 },
  threat: { x: 89, y: 649, turn: -5 },
  threatDiscard: { x: 196, y: 656, turn: 3 },
  end: { x: 95, y: 806, turn: 5 },
  reserve: { ...RESERVE, turn: 0 },
};

export type Pile = keyof typeof PILES;
export type Hand = { seat: SeatId; label: string; owner: string };
export type Destination = Pile | Hand;
export type CardMove = {
  id: string;
  print: Card;
  from: Destination;
  to: Destination;
  city?: CityId;
  bottom?: boolean;
  cue?: AnimationCue;
};
export type Stock = {
  player: number;
  threat: number;
  playerDiscard: Card[];
  threatDiscard: Card[];
  end: Card[];
  first: Card[];
};

export function stockOf(game: Game | null): Stock {
  return {
    player: game?.playerDeckCount ?? 0,
    threat: game?.threatDeckCount ?? 0,
    first: game?.firstDraw ? [playerCard(game.firstDraw.card)] : [],
    playerDiscard: game?.playerDiscard.map(({ card }) => playerCard(card)) ?? [],
    threatDiscard: game?.threatDiscard.map(threatCard) ?? [],
    end: game?.gameEndArea.map(threatCard) ?? [],
  };
}

function locations(view: PlayerView) {
  const game = view.game!;
  const cards = new Map<string, { place: Destination; print: Card }>();
  for (const { id, card } of game.playerDiscard) cards.set(id, { place: "playerDiscard", print: playerCard(card) });
  if (game.firstDraw) cards.set(game.firstDraw.id, { place: "first", print: playerCard(game.firstDraw.card) });
  for (const seat of game.seats) {
    const owner = nameOf(view, seat);
    for (const { id, card } of game.players[seat].hand) {
      const print = playerCard(card);
      cards.set(id, { place: { seat, owner, label: print.title + " · " + owner }, print });
    }
  }
  return cards;
}

export function cardMoves(before: PlayerView, after: PlayerView, cues: readonly AnimationCue[]): CardMove[] {
  const moves: CardMove[] = [];
  const prev = before.game!;
  const game = after.game!;
  const old = locations(before);
  const next = locations(after);
  const draws = new Map(cues.flatMap((cue) => cue.cue === "card-drawn" ? cue.cards.map((id) => [id, cue] as const) : []));
  // Old recordings reveal two at once. A split draw has already turned over the first print.
  const order = new Set([...(prev.firstDraw ? [prev.firstDraw.id] : []), ...draws.keys(), ...next.keys(), ...old.keys()]);
  for (const id of order) {
    const prior = old.get(id);
    const current = next.get(id);
    const draw = draws.get(id);
    if (draw && !current) throw new Error("Drawn player card missing from projection: " + id);
    const from = prior?.place ?? (draw ? "player" : "reserve");
    const to = current?.place ?? "reserve";
    if (from === to || (typeof from === "object" && typeof to === "object" && from.seat === to.seat)) continue;
    const print = current?.print ?? prior!.print;
    moves.push({ id, print, from, to, cue: draw });
  }

  const shown = new Set([...prev.threatDiscard, ...prev.gameEndArea].map((c) => c.id));
  for (const card of game.threatDiscard) {
    if (shown.has(card.id)) continue;
    const cue = cues.find((c) => c.cue === "threat-drawn" && c.card === card.id);
    const bottom = !cue && cues.some((c) => c.cue === "escalation" && c.step === "add-agents");
    moves.push({ id: card.id, print: threatCard(card), from: "threat", to: "threatDiscard", city: card.city, bottom, cue });
  }
  for (const card of game.gameEndArea) {
    if (shown.has(card.id)) continue;
    const cue = cues.find((c) => c.cue === "incident" && c.bottomCard === card.id);
    moves.push({ id: card.id, print: threatCard(card), from: "threat", to: "end", bottom: true, cue });
  }
  if (prev.threatDiscard.length && !game.threatDiscard.length && cues.some((c) => c.cue === "escalation" && c.step === "intensify")) {
    const top = prev.threatDiscard.at(-1)!;
    moves.push({ id: top.id, print: threatCard(top), from: "threatDiscard", to: "threat" });
  }
  return moves;
}
