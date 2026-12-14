import { activeContactsList, awardUnlocked, isTeamActive, travelAwards, type Affiliation, type AnimationCue, type PassportColor, type PlayerView, type SeatId } from "@repo/game";
import { passportForSeat } from "#lib/game/seatHelpers.ts";
import { isContact, type ContactLine } from "./contacts.ts";
import type { TeamLine } from "./teams.ts";
import type { OperativeLine, Reaction } from "./operatives.ts";

export type FieldLine = (OperativeLine & { reply?: OperativeLine }) | ContactLine | TeamLine;

export function fieldLine(
  before: PlayerView,
  view: PlayerView,
  cues: readonly AnimationCue[],
  recipient?: SeatId,
): FieldLine | undefined {
  if (view.table.undoVote || cues.some(c => c.cue === "reading-modal" || c.cue === "game-ended")) return;
  const game = view.game;
  const book = (color: PassportColor, affiliation: Affiliation, reaction: Reaction): OperativeLine => ({
    person: view.campaign.wardrobe.operatives[color].person, affiliation, reaction,
  });
  const signature = cues.find(c => c.cue === "passport-signed");
  if (signature) return book(signature.passport, signature.alias, "signed");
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
  const saved = cues.find(c => c.cue === "cover-saved");
  if (saved) return seatLine(saved.seat, "escaped");
  const symptom = cues.find(c => c.cue === "symptom-changed");
  if (symptom) return seatLine(symptom.seat, symptom.action === "gained" ? "sick" : "well");
  const changed = cues.find(c => (c.cue === "alias-changed" && c.to !== null) || c.cue === "temp-alias-picked");
  if (changed?.cue === "temp-alias-picked") return seatLine(changed.seat, "select");
  if (changed?.cue === "alias-changed") return seatLine(changed.seat, "switch");
  if (!view.phase.startsWith("playing.")) return;
  const turn = cues.find(c => c.cue === "turn-changed");
  const previous = view.campaign.results.at(-1);
  if (turn?.turn === 1 && (view.campaign.attempt === 2 ||
    (view.campaign.month === 0 && previous?.month === 0 && previous.evaluation === "FAILING"))) {
    return seatLine(turn.seat, "retry");
  }
  if (cues.some(c => c.cue === "target-revealed")) return seatLine(game.active, "target");
  const gear = cues.find(c => c.cue === "gear-used");
  if (gear) return seatLine(gear.seat, "gadget");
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
  const event = cues.find(c => c.cue === "event-played");
  const seats = [game.active, ...game.seats.filter(s => s !== game.active)];
  if (event) {
    const lifted = arrivals.find(m => m.seat !== event.seat);
    if (lifted) return seatLine(lifted.seat, "ride");
    const helped = seats.find(seat => {
      if (seat === event.seat) return false;
      const city = game.players[seat].location;
      return cues.some(c => {
        switch (c.cue) {
          case "action-tokens-changed": return c.seat === seat && c.to > c.from;
          case "safehouse-changed": return c.city === city && c.present;
          case "agents-changed":
          case "cubes-changed": return c.city === city && c.to < c.from;
          default: return false;
        }
      }) || (seat === game.active && event.event === "cover-of-darkness");
    });
    if (helped) return seatLine(helped, "favor");
  }
  if (recipient) return seatLine(recipient, "thanks");
  if (cues.some(c => c.cue === "safehouse-changed" && c.present)) return seatLine(event?.seat ?? game.active, "safehouse");

  const teamMove = cues.find(c => c.cue === "team-move" && c.by !== "transport-crew" && c.from !== c.to);
  if (teamMove?.cue === "team-move") {
    const van = game.teams.find(t => t.id === teamMove.team);
    if (van) return {
      team: van.affiliation,
      reaction: teamMove.by === "teams-compromised" ? "recall" : teamMove.by === "assemble-team" ? "muster" : "arrive",
    };
  }
  if (cues.some(c => c.cue === "threat-drawn")) {
    const witness = seats.find(seat => cues.some(c =>
      c.cue === "agents-changed" && c.to > c.from && c.city === game.players[seat].location));
    if (witness) return seatLine(witness, "watch");
  }
  if (before.phase === "playing.actions" && view.phase === "playing.draw") {
    const swept = game.teams.find(t => isTeamActive(t) && cues.some(c =>
      c.cue === "agents-changed" && c.city === t.city && c.from > 0 && !c.to));
    if (swept) return { team: swept.affiliation, reaction: "clear" };
  }

  const move = arrivals[0];
  if (move) {
    const city = game.cities[move.to];
    if (city.agents >= 3 || city.diseaseCubes >= 3) return seatLine(move.seat, "danger");
    if (move.by === "coordinator" && move.seat !== game.active) return seatLine(move.seat, "ride");
    const player = game.players[move.seat];
    if (travelAwards.some(a => a.color === player.passport && a.affiliation === player.activeAlias &&
      awardUnlocked(view.campaign.wardrobe, a) && !awardUnlocked(before.campaign.wardrobe, a))) {
      return seatLine(move.seat, "souvenir");
    }
    const waiting = game.seats.find(s => s !== move.seat && game.players[s].location === move.to);
    if (waiting) return { ...seatLine(move.seat, "greet"), reply: seatLine(waiting, "reply") };
    const prior = before.game;
    if (prior.seats.some(s => s !== move.seat && prior.players[s].location === move.from)) return seatLine(move.seat, "leave");
  }
  const here = game.players[game.active].location;
  if (cues.some(c => c.cue === "agents-changed" && c.city === here && c.from > 0 && !c.to)) {
    return seatLine(game.active, "clear");
  }
  if (turn) return seatLine(turn.seat, "turn");
}
