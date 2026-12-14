import { activeContactsList, type Affiliation, type AnimationCue, type PassportColor, type PlayerView, type SeatId } from "@repo/game";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import { isContact, type ContactLine } from "./contacts.ts";
import type { OperativeLine, Reaction } from "./operatives.ts";

export function fieldLine(
  before: PlayerView,
  view: PlayerView,
  cues: readonly AnimationCue[],
  recipient?: SeatId,
): OperativeLine | ContactLine | undefined {
  if (view.table.undoVote || cues.some(c => c.cue === "reading-modal" || c.cue === "game-ended")) return;
  const game = view.game;
  const book = (color: PassportColor, affiliation: Affiliation, reaction: Reaction): OperativeLine => ({
    person: view.campaign.wardrobe.operatives[color].person, affiliation, reaction,
  });
  const asset = cues.find(c => c.cue === "asset-acquired");
  if (asset && isContact(asset.asset)) return { contact: asset.asset, reaction: "greet" };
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
  const used = cues.find(c => c.cue === "contact-used");
  if (used && isContact(used.asset)) return { contact: used.asset, reaction: "use" };
  const changed = cues.find(c => (c.cue === "alias-changed" && c.to !== null) || c.cue === "temp-alias-picked");
  if (changed?.cue === "temp-alias-picked") return seatLine(changed.seat, "select");
  if (changed?.cue === "alias-changed") return seatLine(changed.seat, "switch");
  if (!view.phase.startsWith("playing.")) return;
  const arrivals = cues.filter(c => c.cue === "pawn-move").filter(c =>
    c.by !== "burned" && c.from !== c.to && game.players[c.seat].location === c.to);
  if (arrivals.length) {
    const contacts = activeContactsList(view.campaign);
    let encounter: ContactLine | undefined;
    for (const { seat, to } of arrivals) {
      const passport = passportForSeat(view, seat);
      for (const { asset, passport: owner, affiliation } of contacts) {
        if (asset.city !== to || !isContact(asset.id)) continue;
        const reaction = owner !== passport ? "visitor" : game.players[seat].activeAlias === affiliation ? "greet" : "disguise";
        if (reaction === "greet") return { contact: asset.id, reaction };
        if (!encounter || (reaction === "disguise" && encounter.reaction === "visitor")) {
          encounter = { contact: asset.id, reaction };
        }
      }
    }
    if (encounter) return encounter;
  }
  if (recipient) return seatLine(recipient, "thanks");

  const move = arrivals[0];
  if (move) {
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
