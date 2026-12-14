import type { Affiliation, AnimationCue, PassportColor, PlayerView, SeatId } from "@repo/game";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import type { OperativeLine, Reaction } from "./operatives.ts";

export function fieldLine(
  before: PlayerView,
  view: PlayerView,
  cues: readonly AnimationCue[],
  recipient?: SeatId,
): OperativeLine | undefined {
  if (view.table.undoVote || cues.some(c => c.cue === "reading-modal" || c.cue === "game-ended")) return;
  const game = view.game;
  const book = (color: PassportColor, affiliation: Affiliation, reaction: Reaction): OperativeLine => ({
    person: view.campaign.wardrobe.operatives[color].person, affiliation, reaction,
  });
  const asset = cues.find(c => c.cue === "asset-acquired");
  if (asset) return book(asset.passport, asset.alias, "upgrade");
  if (!game || !before.game) return;

  const seatLine = (seat: SeatId, reaction: Reaction) =>
    book(passportForSeat(view, seat), game.players[seat].activeAlias ?? "allied", reaction);
  const burned = cues.find(c => c.cue === "alias-burned");
  if (burned) return book(burned.passport, burned.alias, "burned");
  const scratch = cues.find(c => c.cue === "cover-scratch");
  if (scratch?.passport && scratch.alias) {
    return book(scratch.passport, scratch.alias, scratch.result === "burned" ? "burned" : "scratch");
  }
  const changed = cues.find(c => (c.cue === "alias-changed" && c.to !== null) || c.cue === "temp-alias-picked");
  if (changed?.cue === "temp-alias-picked") return seatLine(changed.seat, "select");
  if (changed?.cue === "alias-changed") return seatLine(changed.seat, "switch");
  if (!view.phase.startsWith("playing.")) return;
  if (recipient) return seatLine(recipient, "thanks");

  const move = cues.find(c => c.cue === "pawn-move");
  if (move && move.by !== "burned" && move.from !== move.to && game.players[move.seat].location === move.to) {
    const city = game.cities[move.to];
    if (city.agents >= 3 || city.diseaseCubes >= 3) return seatLine(move.seat, "danger");
    const company = (board: NonNullable<PlayerView["game"]>, location: typeof move.to) =>
      board.seats.some(s => s !== move.seat && board.players[s].location === location);
    if (company(game, move.to)) return seatLine(move.seat, "greet");
    if (company(before.game, move.from)) return seatLine(move.seat, "leave");
  }
  const here = game.players[game.active].location;
  if (cues.some(c => c.cue === "agents-changed" && c.city === here && c.from > 0 && !c.to)) {
    return seatLine(game.active, "clear");
  }
  const turn = cues.find(c => c.cue === "turn-changed");
  if (turn) return seatLine(turn.seat, "turn");
}
