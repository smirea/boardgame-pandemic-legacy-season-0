import type { AnimationCue, CityId, PlayerView, SeatId } from "@repo/game";
import { playerCard, threatCard, type Card } from "#lib/cards/catalog.ts";
import { entryText } from "#lib/game/history.ts";
import { RESERVE, type Game } from "./board.ts";

export const PILES = {
  player: { x: 548, y: 808, turn: -3 },
  playerDiscard: { x: 652, y: 808, turn: 2 },
  first: { x: 754, y: 819, turn: -2 },
  threat: { x: 1101, y: 808, turn: -3 },
  threatDiscard: { x: 1205, y: 808, turn: 2 },
  end: { x: 112, y: 792, turn: 0 },
  reserve: { ...RESERVE, turn: 0 },
};

export const THREAT_READ = { x: 1030, y: 682, width: 156 };
export const THREAT_ROW = { right: 1470, width: 108 };

export type Pile = keyof typeof PILES;
export type InspectablePile = Exclude<Pile, "first" | "reserve" | "end">;
export type DeckPrompt = { pile: "player" | "threat"; label: string };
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
  rowSize?: number;
  drawNumber?: string;
  bottomResult?: string;
  shuffleCount?: number;
  placements?: CityId[];
  deal?: boolean;
  packet?: FaceUp[];
  cue?: AnimationCue;
};
type FaceUp = { id: string; print: Card };
export type Stock = {
  infections?: PlayerView["campaign"]["reserve"]["infections"];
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

export function stockOf(game: Game | null, infections?: Stock["infections"]): Stock {
  return {
    infections,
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

function transferPacket(moves: CardMove[], cards: Game["gameEndArea"], from: Pile, to: Pile) {
  if (!cards.length) return;
  const packet = cards.map(card => ({ id: card.id, print: threatCard(card) }));
  moves.push({ ...packet.at(-1)!, from, to, packet });
}

export function cardMoves(before: PlayerView, after: PlayerView, cues: readonly AnimationCue[]): CardMove[] {
  const moves: CardMove[] = [];
  const prev = before.game!;
  const game = after.game!;
  const deal = !prev.playerDeckCount && game.playerDeckCount > 0;
  const old = locations(before);
  const next = locations(after);
  const draws = new Map(cues.flatMap((cue) => cue.cue === "card-drawn" ? cue.cards.map((id) => [id, cue] as const) : []));
  // A split draw in a saved game or recording has already turned over the first print.
  const order = new Set([...(prev.firstDraw ? [prev.firstDraw.id] : []), ...draws.keys(), ...next.keys(), ...old.keys()]);
  for (const id of order) {
    const prior = old.get(id);
    const current = next.get(id);
    const draw = draws.get(id);
    if (draw && !current) throw new Error("Drawn player card missing from projection: " + id);
    const dealing = deal && !prior && !draw;
    const from = prior?.place ?? (draw || (dealing && current?.print.face.kind !== "symptom") ? "player" : "reserve");
    const to = current?.place ?? "reserve";
    if (from === to || (typeof from === "object" && typeof to === "object" && from.seat === to.seat)) continue;
    const print = current?.print ?? prior!.print;
    const face = print.face;
    if (from === "reserve" && (to === "playerDiscard" || typeof to === "object") && face.kind === "city") {
      const trial = prev.objectives.find(o => o.trialCities.includes(face.city));
      if (trial && to === "playerDiscard") {
        const last = moves.at(-1);
        if (last?.objective?.id === trial.id && last.packet) {
          last.packet.push({ id, print });
          last.id = id;
          last.print = print;
        } else {
          moves.push({ id, print, from, to, objective: { id: trial.id, hidden: false }, packet: [{ id, print }] });
        }
        continue;
      }
      const acquired = game.objectives.find(o => o.kind === "unknown-city" && o.revealedTargetCity === face.city && o.status !== "active");
      const source = trial ?? (acquired && prev.objectives.find(o => o.id === acquired.id && o.status === "active"));
      if (source) {
        moves.push({ id, print, from, to, objective: { id: source.id, hidden: source.kind === "unknown-city" && !source.targetRevealed } });
        continue;
      }
    }
    moves.push({ id, print, from, to, cue: draw, deal: dealing && typeof to === "object" });
  }

  // Relapse resolves after everyone has their starting hand, before any hand-limit choice.
  if (deal) {
    const step = (move: CardMove) => move.from === "reserve" ? 2 : move.deal ? 0 : 1;
    moves.sort((a, b) => step(a) - step(b));
  }
  const discarded = new Set(prev.threatDiscard.map((c) => c.id));
  const setAside = new Set(prev.gameEndArea.map((c) => c.id));
  if (setAside.size && game.totalLogCount < prev.totalLogCount) {
    const remaining = new Set(game.gameEndArea.map((c) => c.id));
    for (const card of game.threatDiscard) {
      if (setAside.has(card.id) && !remaining.has(card.id) && !discarded.has(card.id)) {
        moves.push({ id: card.id, print: threatCard(card), from: "end", to: "threatDiscard" });
      }
    }
  } else if (setAside.size && !game.gameEndArea.length) {
    const returned = game.threatDiscard.filter(card => setAside.has(card.id));
    const retained = cues.some(c => c.cue === "phase-change" && (c.to === "upkeep" || c.to === "finished"))
      ? prev.gameEndArea.filter(card => card.kind === "infection" && !returned.some(c => c.id === card.id)) : [];
    const reserveFirst = retained.length && prev.gameEndArea.at(-1)?.kind === "infection";
    if (reserveFirst) transferPacket(moves, retained, "end", "reserve");
    transferPacket(moves, returned, "end", "threatDiscard");
    if (!reserveFirst) transferPacket(moves, retained, "end", "reserve");
  }
  const opening = prev.openingThreatsLeft && !game.openingThreatsLeft;
  for (const card of game.threatDiscard) {
    if (discarded.has(card.id) || setAside.has(card.id) || (opening && card.kind === "infection")) continue;
    if (game.threatDeckCount >= prev.threatDeckCount) continue;
    const cue = cues.find((c) => c.cue === "threat-drawn" && c.card === card.id);
    const bottom = !cue && cues.some((c) => c.cue === "escalation" && c.step === "add-agents");
    const report = bottom && game.recentLog.findLast(entry => entry.t === "escalation" && entry.step === "add-agents");
    const drawNumber = before.phase === "playing.threat" && cue
      ? `${prev.threatsDrawnThisTurn + 1} of ${prev.threatsDrawnThisTurn + prev.threatsLeft}` : undefined;
    moves.push({
      id: card.id, print: threatCard(card), from: "threat", to: "threatDiscard", city: card.city, bottom,
      rowSize: before.phase === "setup.threat" ? prev.openingThreatsLeft : bottom ? 1 : prev.threatsLeft, drawNumber, cue,
      bottomResult: report ? entryText(after, report) : undefined,
    });
  }
  if (opening) {
    const infections = game.threatDiscard.filter(card => card.kind === "infection" && !discarded.has(card.id));
    transferPacket(moves, infections, "reserve", "threatDiscard");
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
    moves.unshift({ id: top.id, print: threatCard(top), from: "threatDiscard", to: "threat", shuffleCount: prev.threatDiscard.length });
  }
  return incidentOrder(moves, prev, game);
}
