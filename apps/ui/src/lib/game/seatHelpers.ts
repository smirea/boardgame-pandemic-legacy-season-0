import { PASSPORT_COLORS, SEAT_IDS, type PassportColor, type PlayerView, type SeatId } from "@repo/game";

/** Resolves the visual passport color assigned to a seat (live player, lobby seating, or canonical seat fallback). */
export function passportForSeat(view: PlayerView | null, seat: SeatId): PassportColor {
  const fromGame = view?.game?.players[seat]?.passport;
  if (fromGame) return fromGame;
  const fromLobby = view?.campaign.seating.find((s) => s.seat === seat)?.passport;
  if (fromLobby) return fromLobby;
  const idx = SEAT_IDS.indexOf(seat);
  return PASSPORT_COLORS[idx >= 0 ? idx : 0] ?? "green";
}

/** Returns the seat currently claiming `passport`, if any. */
export function seatForPassport(view: PlayerView | null, passport: PassportColor): SeatId | null {
  if (!view) return null;
  for (const s of view.table.seats) {
    if (passportForSeat(view, s.seat) === passport) return s.seat;
  }
  return null;
}
