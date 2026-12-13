import type { AnimationCue, CityId, PlayerView, SeatId } from "@repo/game";
import { playerCard, threatCard, type Card } from "#lib/cards/catalog.ts";
import { RESERVE, type Game } from "./board.ts";

export const PILES = {
  player: { x: 1030, y: 699, turn: -5 },
  playerDiscard: { x: 1144, y: 697, turn: 4 },
  first: { x: 1290, y: 753, turn: -2 },
  threat: { x: 112, y: 649, turn: -5 },
  threatDiscard: { x: 216, y: 656, turn: 3 },
  end: { x: 116, y: 790, turn: 5 },
  reserve: { ...RESERVE, turn: 0 },
};

export type Pile = keyof typeof PILES;
export type Hand = { seat: SeatId };
export type Destination = Pile | Hand;
export type CardMove = {
  id: string;
  print: Card;
  from: Destination;
  to: Destination;
  city?: CityId;
  objective?: { id: string; hidden: boolean };
  bottom?: boolean;
  placements?: CityId[];
  deal?: boolean;
  infections?: number;
  cue?: AnimationCue;
};
type FaceUp = { id: string; print: Card };
export type Stock = {
  player: number;
  threat: number;
  playerDiscard: FaceUp[];
  threatDiscard: FaceUp[];
  end: FaceUp[];
  first: FaceUp[];
};

function faceupDraws(game: Game | null) {
  return game?.firstDraw ? [game.firstDraw] : game?.escalationsInPlay ?? [];
}

export function stockOf(game: Game | null): Stock {
  return {
    player: game?.playerDeckCount ?? 0,
    threat: game?.threatDeckCount ?? 0,
    first: faceupDraws(game).map(({ id, card }) => ({ id, print: playerCard(card) })),
    playerDiscard: game?.playerDiscard.map(({ id, card }) => ({ id, print: playerCard(card) })) ?? [],
    threatDiscard: game?.threatDiscard.map((card) => ({ id: card.id, print: threatCard(card) })) ?? [],
    end: game?.gameEndArea.map((card) => ({ id: card.id, print: threatCard(card) })) ?? [],
  };
}

function locations(view: PlayerView) {
  const game = view.game!;
  const cards = new Map<string, { place: Destination; print: Card }>();
  for (const { id, card } of game.playerDiscard) cards.set(id, { place: "playerDiscard", print: playerCard(card) });
  for (const { id, card } of faceupDraws(game)) cards.set(id, { place: "first", print: playerCard(card) });
  for (const seat of game.seats) {
    for (const { id, card } of game.players[seat].hand) {
      const print = playerCard(card);
      cards.set(id, { place: { seat }, print });
    }
  }
  return cards;
}

// A temporary alias can pay automatically between two draws. Keep that card in its slot
// until the Incident which took it, even if both draws arrived in one transition.
function incidentOrder(moves: CardMove[], prev: Game, game: Game) {
  const count = game.totalLogCount - prev.totalLogCount;
  if (count <= 0) return moves;
  const changes = game.recentLog.slice(-count);
  if (!changes.some(e => e.t === "incident" || e.t === "incident-cover" || (e.t === "cover" && e.result === "temp-discard"))) return moves;
  const ordered = new Set<CardMove>();
  let placements: CityId[] = [];
  function take(move: CardMove | undefined) {
    if (!move) return;
    move.placements = placements;
    placements = [];
    ordered.add(move);
  }
  for (const entry of changes) {
    if (entry.t === "incident-cover") placements.push(entry.city);
    if (entry.t === "incident") {
      placements.push(...(entry.cities ?? [entry.city]).slice(entry.alreadyPlaced ?? 0));
      take(moves.find(move => move.id === entry.bottomCard && move.to === "end"));
    }
    if (entry.t === "cover" && entry.result === "temp-discard") {
      const payment = game.playerDiscard.findLast(card => prev.players[entry.seat].hand.some(held => held.id === card.id));
      take(moves.find(move => move.id === payment?.id && move.to === "playerDiscard"));
    }
  }
  return [...moves.filter(move => !ordered.has(move)), ...ordered];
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
    const dealing = !prior && !draw && current?.print.face.kind !== "symptom" && !prev.playerDeckCount && game.playerDeckCount > 0;
    const from = prior?.place ?? (draw || dealing ? "player" : "reserve");
    const to = current?.place ?? "reserve";
    if (from === to || (typeof from === "object" && typeof to === "object" && from.seat === to.seat)) continue;
    const print = current?.print ?? prior!.print;
    const face = print.face;
    const target = from === "reserve" && to === "playerDiscard" && face.kind === "city"
      ? game.objectives.find(o => o.kind === "unknown-city" && o.revealedTargetCity === face.city)
      : undefined;
    const source = target && prev.objectives.find(o => o.id === target.id);
    const objective = source && { id: source.id, hidden: !source.targetRevealed };
    moves.push({ id, print, from, to, cue: draw, objective, deal: dealing && typeof to === "object" });
  }

  const discarded = new Set(prev.threatDiscard.map((c) => c.id));
  const setAside = new Set(prev.gameEndArea.map((c) => c.id));
  const infections = prev.openingThreatsLeft && !game.openingThreatsLeft
    ? game.threatDiscard.filter(card => card.kind === "infection" && !discarded.has(card.id))
    : [];
  for (const card of game.threatDiscard) {
    if (discarded.has(card.id)) continue;
    if (setAside.has(card.id)) {
      moves.push({ id: card.id, print: threatCard(card), from: "end", to: "threatDiscard" });
      continue;
    }
    if (infections.length && card.kind === "infection") {
      if (card === infections.at(-1)) {
        moves.push({ id: card.id, print: threatCard(card), from: "reserve", to: "threatDiscard", infections: infections.length });
      }
      continue;
    }
    if (game.threatDeckCount >= prev.threatDeckCount) continue;
    const cue = cues.find((c) => c.cue === "threat-drawn" && c.card === card.id);
    const bottom = !cue && cues.some((c) => c.cue === "escalation" && c.step === "add-agents");
    moves.push({ id: card.id, print: threatCard(card), from: "threat", to: "threatDiscard", city: card.city, bottom, cue });
  }
  if (setAside.size && !game.gameEndArea.length && cues.some(c => c.cue === "phase-change" && (c.to === "upkeep" || c.to === "finished"))) {
    const retained = prev.gameEndArea.filter(card => card.kind === "infection");
    const top = retained.at(-1);
    if (top) moves.push({ id: top.id, print: threatCard(top), from: "end", to: "reserve", infections: retained.length });
  }
  for (const card of game.gameEndArea) {
    if (setAside.has(card.id)) continue;
    if (discarded.has(card.id)) {
      moves.push({ id: card.id, print: threatCard(card), from: "threatDiscard", to: "end" });
      continue;
    }
    const cue = cues.find((c) => c.cue === "incident" && c.bottomCard === card.id);
    if (cue) moves.push({ id: card.id, print: threatCard(card), from: "threat", to: "end", bottom: true, cue });
  }
  if (prev.threatDiscard.length && !game.threatDiscard.length && cues.some((c) => c.cue === "escalation" && c.step === "intensify")) {
    const top = prev.threatDiscard.at(-1)!;
    moves.unshift({ id: top.id, print: threatCard(top), from: "threatDiscard", to: "threat" });
  }
  return incidentOrder(moves, prev, game);
}
