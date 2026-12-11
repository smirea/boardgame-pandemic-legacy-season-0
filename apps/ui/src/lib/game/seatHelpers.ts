import {
  PASSPORT_COLORS,
  SEAT_IDS,
  type PassportColor,
  type PlayerView,
  type SeatId,
} from "@repo/game";
import { agentRoster, updateSeatAlias } from "#lib/agents/identity.svelte.ts";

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

/** Keeps the shared 3D/HUD `agentRoster` synchronized with each seat's active affiliation, surname, and occupation. */
export function syncRosterFromView(view: PlayerView): void {
  const c = view.campaign;
  const g = view.game;
  for (const color of PASSPORT_COLORS) {
    const passport = c.passports[color];
    const activePlayer = g
      ? Object.values(g.players).find((p) => p.passport === color)
      : undefined;
    const activeAff = activePlayer?.activeAlias ?? "allied";
    const existing = agentRoster[color];
    if (existing.affiliation !== activeAff) {
      updateSeatAlias(color, activeAff, {});
    }
    const alias = passport.aliases[activeAff];
    if (!alias.created) continue;
    const existingAlias = existing.aliases[activeAff];
    const parts = alias.name.trim().split(/\s+/);
    const surname = (parts.length > 1 ? parts[parts.length - 1]! : alias.name).toUpperCase();
    if (
      existingAlias.surname !== surname ||
      (alias.occupation && existingAlias.occupationId !== alias.occupation)
    ) {
      updateSeatAlias(color, activeAff, {
        surname,
        ...(alias.occupation ? { occupationId: alias.occupation } : {}),
      });
    }
  }
}
