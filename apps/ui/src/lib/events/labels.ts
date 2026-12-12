import { pack, type CityId, type EventChoice, type Play, type PlayerView, type SeatId } from "@repo/game";
import { getCard, playerCard, threatCard } from "#lib/cards/catalog.ts";
import { nameOf } from "#lib/game/orders.ts";

const city = (id: CityId) => pack.cityById[id].name;
const team = (id: string) => id.replace("-", " ").replace(/^./, c => c.toUpperCase());

export function printFor(choice: EventChoice) {
  switch (choice.kind) {
    case "card": return playerCard(choice.card);
    case "threat": return threatCard(choice.card);
    case "restriction": return getCard(pack.operationsArchive[pack.restrictionById[choice.id].opsNumber]!.id);
    default: return null;
  }
}

export function label(view: PlayerView, choice: EventChoice) {
  switch (choice.kind) {
    case "pawn": return nameOf(view, choice.seat);
    case "team": return team(choice.team.id);
    case "token": return city(choice.token.city) + (choice.count > 1 ? ` · ${choice.token.index + 1}` : "");
    case "card": return playerCard(choice.card).title;
    case "threat": return city(choice.card.city) + (choice.card.kind === "infection" ? " · Infection" : "");
    case "restriction": return pack.restrictionById[choice.id].name.replace("Evaluation: ", "");
    case "satellite": return pack.regionNames[choice.region];
  }
}

export function summary(view: PlayerView, play: Play) {
  const game = view.game!;
  const person = (seat: SeatId) => nameOf(view, seat);
  const card = (seat: SeatId, id: string) => playerCard(game.players[seat].hand.find(c => c.id === id)!.card).title;
  const carry = (ids?: string[]) => ids?.length ? " with " + ids.map(team).join(", ") : "";
  switch (play.e) {
    case "a-holdover-from-the-war":
      return `Safehouse · ${play.relocateFrom ? city(play.relocateFrom) : "Supply"} → ${city(play.city)}`;
    case "airlift":
      return (play.target.kind === "team" ? team(play.target.team) : person(play.target.seat)) + carry(play.carryTeams) + " → " + city(play.to);
    case "weekend-rendezvous":
      return play.seats.map(person).join(", ") + carry(play.carryTeams) + " → " + city(play.to);
    case "scramble-teams":
      return play.moves.map(m => `${team(m.team)} → ${city(m.to)}`).join(" · ");
    case "encoded-messages":
      return `${person(play.seatA)} · ${card(play.seatA, play.cardA)} ↔ ${person(play.seatB)} · ${card(play.seatB, play.cardB)}`;
    case "counter-intelligence": {
      const threat = game.threatDiscard.find(t => t.id === play.threatCardId)!;
      return city(threat.city) + (threat.kind === "infection" ? " · Infection" : "") + " → Game end area";
    }
    case "undocumented-actions": return pack.restrictionById[play.restriction].name + " → Reserve";
    case "bureaucratic-entanglements":
    case "trial-vaccine": return "Remove from " + play.targets.map(city).join(", ");
    case "diversion": return play.sources.map(city).join(", ") + " → " + city(play.to);
    case "spectrum-interference": return play.regions.map(r => pack.regionNames[r]).join(", ") + " → Reserve";
    case "forecast": return "Choose the order after playing";
    case "border-security": return "Each operative chooses separately after play";
    case "decryption-book": return "Choose the tokens after playing";
    case "extended-time": return "Two action tokens for " + person(game.active);
    case "cover-of-darkness": return "Applies to " + person(game.active) + " this turn";
    case "one-quiet-night": return "Skip this turn’s Threat draw";
  }
}
