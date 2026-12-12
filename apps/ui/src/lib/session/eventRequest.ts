import { pack, type PlayerView, type SeatId } from "@repo/game";
import { controller, heldSeats, isPresent } from "./attendance.ts";
import type { ChatEntry, EventRequest } from "./protocol.ts";
import type { SessionView } from "./session.svelte.ts";

function mission(view: PlayerView) {
  return `${view.campaign.month}/${view.campaign.attempt}`;
}

export function askForEvent(session: SessionView, from: string, holder: SeatId, card: string) {
  const { view, attendance } = session;
  if (session.readOnly || !attendance || !view?.game || !view.phase.startsWith("playing.") || session.moment) return;
  const seats = view.table.seats;
  const target = seats.find(s => s.seat === holder);
  if (!target || !isPresent(attendance, target.player) || controller(attendance, target.player) === from ||
    !heldSeats(seats, attendance, from).length) return;
  const face = view.game.players[holder]?.hand.find(c => c.id === card)?.card;
  if (face?.kind !== "event") return;
  const request = { holder, card, mission: mission(view), turn: view.game.turn };
  const sent = session.chat.some(e => e.from === from && e.request?.card === card && e.request.holder === holder &&
    e.request.mission === request.mission && e.request.turn === request.turn);
  return { request, sent, text: `${target.name}, could you play ${pack.eventById[face.event].name}?` };
}

export function requestMessage(session: SessionView, from: string, input: EventRequest) {
  const offer = askForEvent(session, from, input.holder, input.card);
  if (!offer || offer.sent || input.turn !== offer.request.turn || input.mission !== offer.request.mission) return;
  return { request: offer.request, text: offer.text };
}

export function requestsInHand(session: SessionView, reviewed: readonly string[]) {
  const { view } = session;
  const result = new Map<string, ChatEntry>();
  if (session.readOnly || !view?.game || !view.phase.startsWith("playing.")) return result;
  const seats = heldSeats(view.table.seats, session.attendance, session.player);
  const game = view.game;
  for (const entry of session.chat) {
    const r = entry.request;
    if (!r || r.mission !== mission(view) || r.turn > game.turn || game.turn - r.turn > 1 ||
      !seats.some(s => s.seat === r.holder) || !game.players[r.holder]?.hand.some(c => c.id === r.card && c.card.kind === "event")) continue;
    if (reviewed.includes(entry.id)) result.delete(r.card);
    else result.set(r.card, entry);
  }
  return result;
}
