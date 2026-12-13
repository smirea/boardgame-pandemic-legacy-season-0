import {
  AFFILIATIONS,
  appearanceFor,
  booklet,
  pack,
  PASSPORT_COLORS,
  SEAT_IDS,
  type PassportColor,
  type PlayerView,
  type SeatId,
} from "@repo/game";
import {
  agentRoster,
  DEFAULT_AGENT_IDENTITIES,
  preloadAppearanceAssets,
  reportWarmupFailure,
} from "#lib/agents/identity.svelte.ts";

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
  const { wardrobe, passports } = view.campaign;
  const forge = view.game?.pendingTop;
  for (const color of PASSPORT_COLORS) {
    const seat = seatForPassport(view, color);
    const player = seat && view.game?.players[seat];
    const affiliation = player?.activeAlias ?? "allied";
    const current = agentRoster[color];
    const defaults = DEFAULT_AGENT_IDENTITIES[color];
    for (const aff of AFFILIATIONS) {
      const page = passports[color].aliases[aff];
      const appearance = appearanceFor(wardrobe, { color, affiliation: aff });
      const signed =
        forge?.t === "create-aliases" && forge.affiliation === aff
          ? forge.signed?.[color]
          : undefined;
      const parts = (signed?.name ?? page.name).trim().split(/\s+/);
      const surname =
        page.created || signed ? parts.pop()!.toUpperCase() : defaults.aliases[aff].surname;
      const alias = current.aliases[aff];
      const { stamps } = booklet(wardrobe, { color, affiliation: aff });
      const visas = stamps
        .slice(-2)
        .map(({ city, month, attempt }): [string, string] => [
          pack.cityById[city].name.toUpperCase(),
          pack.monthNames[month]!.slice(0, 3).toUpperCase() + " · " + attempt,
        ]);
      const next = {
        ...defaults.aliases[aff],
        appearance,
        surname,
        visas,
        summary: {
          cover: page.burned
            ? "BURNED"
            : page.created
              ? String(page.coverTrackLength - page.coverScratched)
              : "UNISSUED",
          cities: stamps.length,
        },
        given: page.created || signed ? parts.join(" ") : defaults.aliases[aff].given,
        occupationId: signed?.occupation ?? page.occupation ?? defaults.aliases[aff].occupationId,
      };
      if (JSON.stringify(next) !== JSON.stringify(alias)) {
        current.aliases[aff] = next;
        void preloadAppearanceAssets(appearance).catch(reportWarmupFailure);
      }
    }
    const active = current.aliases[affiliation];
    Object.assign(current, active, {
      affiliation,
      trade: player?.needsTempAlias ? "Cover blown"
        : player && !player.activeAlias && !player.tempAlias ? "Choose an identity"
        : pack.occupationById[player?.tempAlias ?? active.occupationId].name,
    });
  }
}
