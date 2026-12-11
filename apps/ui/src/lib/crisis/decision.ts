import { pack, type Answer, type Decision, type OptionItem, type PlayerView, type SeatId } from "@repo/game";
import { agentRoster } from "#lib/agents/identity.svelte.ts";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import { cleanOptionLabel } from "#lib/hud/liveActions.ts";
import { describeSecurityToken } from "#lib/infiltration/blueprintLayout.ts";
import type { Palette } from "#lib/scene/palette.ts";
import type { SessionView } from "#lib/session/session.svelte.ts";

export type CrisisProps<T extends Decision["t"]> = {
  view: PlayerView;
  session: SessionView;
  palette: Palette;
  mapBase: HTMLImageElement;
  decision: Extract<Decision, { t: T }>;
  stepAside: () => void;
};

export function choices<T extends Answer["t"]>(view: PlayerView, type: T) {
  return view.options.flatMap(({ command, key, label }) =>
    command.type === "DECIDE" && command.answer.t === type
      ? [{ key, label, command, answer: command.answer as Extract<Answer, { t: T }> }]
      : [],
  );
}

export function surname(view: PlayerView, seat: SeatId) {
  return agentRoster[passportForSeat(view, seat)].surname;
}

export function incidentReport(view: PlayerView, event: { bottomCard: string; detail: string }) {
  const card = view.game!.gameEndArea.find((c) => c.id === event.bottomCard);
  if (!card) throw new Error(`Missing revealed Incident card ${event.bottomCard}`);
  const detail = cleanOptionLabel(view, event.detail)
    .replace(" (affected no cities)", " No cities affected.")
    .replace(" (shifted: none)", " No teams moved.")
    .replace(" (affected: none)", " Nobody was exposed.");
  return { card, detail };
}

export function eventPlays(options: readonly OptionItem[]) {
  return options.flatMap(({ command, key, label }) =>
    command.type === "PLAY" ? [{ key, command, label, play: command.play }] : [],
  );
}

export function pearlToken(view: PlayerView, id: string) {
  const token = view.game!.infiltrationSites.pearl!.tokens.find((t) => t.id === id)!;
  const edge = pack.sites.pearl.edges.find((e) => e.id === token.edgeId)!;
  const rooms = `${pack.roomById[edge.a].name} ↔ ${pack.roomById[edge.b].name}`;
  const slot = edge.securitySlots > 1 ? ` · ${token.slotIndex + 1}` : "";
  return { rooms: rooms + slot, face: token.symbol && describeSecurityToken(token.symbol) };
}
