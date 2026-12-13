import { pack } from "./content/pack";
import { pawnArrivals, pursuitPreview } from "./helpers";
import { checkEvent, checkEventCarryTeams, eventRefusal, eventTokens, exchangeRefusal, heldEvent } from "./eventRules";
import type { CardId, CityId, EventId, RegionId, RestrictionId, SeatId, TeamId } from "./ids";
import type { Play } from "./plays";
import type { PlayerCard, TeamPiece, ThreatCard } from "./state";
import type { PlayerView } from "./view";

type Lift = Extract<Play, { e: "airlift" }>["target"];
type Move = Extract<Play, { e: "scramble-teams" }>["moves"][number];
type Token = { city: CityId; index: number };
type Exchange = { seat: SeatId; id: CardId };

export type EventDraft = {
  to?: CityId;
  relocateFrom?: CityId;
  target?: Lift;
  carryTeams?: TeamId[];
  seats?: SeatId[];
  team?: TeamId;
  moves?: Move[];
  cards?: Exchange[];
  tokens?: Token[];
  regions?: RegionId[];
  threatCardId?: string;
  restriction?: RestrictionId;
};

export type EventChoice = {
  selected: boolean;
  reason?: string | null;
  next: EventDraft;
} & (
  | { kind: "pawn"; seat: SeatId }
  | { kind: "team"; team: TeamPiece; to?: CityId; passenger?: boolean; editing?: boolean }
  | { kind: "token"; piece: "agents" | "incidents" | "diseaseCubes"; token: Token; count: number }
  | { kind: "card"; card: PlayerCard; seat: SeatId }
  | { kind: "threat"; card: ThreatCard }
  | { kind: "restriction"; id: RestrictionId }
  | { kind: "satellite"; region: RegionId }
);

type Group =
  | { title: string; hand?: SeatId; choices: EventChoice[] }
  | { title: string; cities: CityId[]; selected?: CityId; pick: (city: CityId) => EventDraft };

export type EventTargets = {
  event: EventId | null;
  groups: Group[];
  play: Play | null;
  pursuit?: string;
  arrivals?: ReturnType<typeof pawnArrivals>;
  reason: string | null;
};

const cities = pack.cities.map(c => c.id);
function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter(i => i !== item) : [...items, item];
}

function arrivingTeams(play: Play): Move[] {
  if (play.e === "scramble-teams") return play.moves;
  if (play.e === "airlift" && play.target.kind === "team") return [{ team: play.target.team, to: play.to }];
  if (play.e === "airlift" || play.e === "weekend-rendezvous") {
    return (play.carryTeams ?? []).map(team => ({ team, to: play.to }));
  }
  return [];
}

/** Project only the next choices. A draft never leaves the holder's client. */
export function eventTargets(view: PlayerView, seat: SeatId, cardId: CardId, draft: EventDraft = {}): EventTargets {
  const game = view.game;
  const e = heldEvent(view, seat, cardId);
  const blocked = eventRefusal(view, seat, cardId);
  const groups: Group[] = [];
  if (!game || !e || blocked) return { event: e, groups, play: null, reason: blocked };
  const teams = game.teams.filter(t => t.city);
  const { to, target, carryTeams = [], seats = [], moves = [], cards = [], tokens = [], regions = [] } = draft;
  const check = (play: Play) => checkEvent(view, seat, play);
  const destination = (title: string, candidate: (to: CityId) => Play) => {
    groups.push({
      title, cities: cities.filter(city => !check(candidate(city))), selected: to,
      pick: city => ({ ...draft, to: city }),
    });
  };
  const passengers = (mover: SeatId) => {
    const eligible = teams.filter(t => !checkEventCarryTeams(view, mover, [t.id]));
    if (eligible.length) groups.push({
      title: "Transport Crew · take teams along",
      choices: eligible.map(team => ({
        kind: "team", team, passenger: true, selected: carryTeams.includes(team.id),
        next: { ...draft, carryTeams: toggle(carryTeams, team.id) },
      })),
    });
  };
  let play: Play | null = null;
  let prompt: string | null = null;
  switch (e) {
    case "a-holdover-from-the-war": {
      const { relocateFrom } = draft;
      if (!game.supplies.safehouses) {
        groups.push({
          title: "All safehouses in use · move one from", selected: relocateFrom,
          cities: cities.filter(city => game.cities[city].safehouse),
          pick: city => ({ ...draft, relocateFrom: city }),
        });
        if (!relocateFrom) {
          prompt = "Choose a safehouse to relocate";
          break;
        }
      }
      const place = (city: CityId): Play => ({ e, city, relocateFrom });
      destination("Place a safehouse in", place);
      if (to) play = place(to);
      break;
    }
    case "airlift": {
      const choices: EventChoice[] = game.seats.map(s => ({
        kind: "pawn", seat: s, selected: target?.kind === "pawn" && target.seat === s,
        reason: game.players[s].infiltration ? "Inside an Infiltration site" : null,
        next: { target: { kind: "pawn", seat: s } },
      }));
      for (const team of teams) choices.push({
        kind: "team", team, selected: target?.kind === "team" && target.team === team.id,
        next: { target: { kind: "team", team: team.id } },
      });
      groups.push({ title: "Move a pawn or a team", choices });
      if (!target) break;
      if (target.kind === "pawn") passengers(target.seat);
      const lift = (city: CityId): Play => ({ e, target, to: city, carryTeams });
      destination("Fly to", lift);
      if (to) play = lift(to);
      break;
    }
    case "weekend-rendezvous": {
      const occupied = game.seats.flatMap(s => game.players[s].infiltration ? [] : [game.players[s].location]);
      groups.push({
        title: "Meet in", cities: [...new Set(occupied)], selected: to, pick: city => ({ to: city }),
      });
      if (!to) break;
      groups.push({
        title: "Bring these operatives",
        choices: game.seats.map(s => {
          const next = toggle(seats, s);
          return {
            kind: "pawn", seat: s, selected: seats.includes(s),
            reason: check({ e, to, seats: [s] }),
            next: { to, seats: next, carryTeams: next.includes(game.active) ? carryTeams : [] },
          };
        }),
      });
      if (seats.includes(game.active)) passengers(game.active);
      play = { e, to, seats, carryTeams };
      break;
    }
    case "scramble-teams": {
      const selected = draft.team;
      groups.push({
        title: "Choose a team · select it again to clear its route",
        choices: teams.map(team => {
          const to = moves.find(m => m.team === team.id)?.to;
          const editing = selected === team.id;
          return {
            kind: "team", team, to, editing, selected: editing || !!to,
            next: editing ? { moves: moves.filter(m => m.team !== team.id) } : { moves, team: team.id },
          };
        }),
      });
      if (selected) {
        const route = (city: CityId) => ({ team: selected, to: city });
        const current = moves.find(m => m.team === selected);
        groups.push({
          title: "Move up to three cities", selected: current?.to,
          cities: cities.filter(city => !check({ e, moves: [route(city)] })),
          pick: city => ({ team: selected, moves: [...moves.filter(m => m.team !== selected), route(city)] }),
        });
        if (!current) {
          prompt = "Choose a destination or deselect the team";
          break;
        }
      }
      play = { e, moves };
      break;
    }
    case "encoded-messages": {
      for (const s of game.seats) {
        const other = cards.filter(c => c.seat !== s);
        groups.push({
          title: "Exchange one card", hand: s,
          choices: game.players[s].hand.map(({ card, id }) => {
            const selected = cards.some(c => c.seat === s && c.id === id);
            return {
              kind: "card", card, seat: s, selected,
              reason: exchangeRefusal(game, cardId, s, id) ?? (other.length >= 2 ? "Deselect one card first" : null),
              next: { cards: selected ? other : [...other, { seat: s, id }] },
            };
          }),
        });
      }
      const [a, b] = cards;
      if (a && b) play = { e, seatA: a.seat, cardA: a.id, seatB: b.seat, cardB: b.id };
      else prompt = "Choose one card each from two hands";
      break;
    }
    case "bureaucratic-entanglements":
    case "trial-vaccine":
    case "diversion": {
      const { field, title, max } = eventTokens[e];
      const choices: EventChoice[] = [];
      for (const city of cities) {
        const count = game.cities[city][field];
        for (let index = 0; index < count; index++) {
          const token = { city, index };
          const match = tokens.find(t => t.city === city && t.index === index);
          const next = match ? tokens.filter(t => t !== match) : [...tokens, token];
          choices.push({
            kind: "token", piece: field, token, count, selected: !!match,
            reason: next.length > max ? "Deselect a token first" : null,
            next: { tokens: next, to: next.some(t => t.city === to) ? undefined : to },
          });
        }
      }
      groups.push({ title, choices });
      const targets = tokens.map(t => t.city);
      if (e === "diversion") {
        const divert = (city: CityId): Play => ({ e, sources: targets, to: city });
        if (targets.length) destination("Gather in", divert);
        if (to && targets.length) play = divert(to);
      } else play = { e, targets };
      break;
    }
    case "spectrum-interference":
      groups.push({
        title: "Return one or two Satellites",
        choices: game.satellites.map(region => {
          const next = toggle(regions, region);
          return {
            kind: "satellite", region, selected: regions.includes(region),
            reason: next.length ? check({ e, regions: next }) : null, next: { regions: next },
          };
        }),
      });
      play = { e, regions };
      break;
    case "counter-intelligence":
      groups.push({
        title: "Move a discarded Threat to the game end area",
        choices: game.threatDiscard.map(card => ({
          kind: "threat", card, selected: draft.threatCardId === card.id, next: { threatCardId: card.id },
        })),
      });
      if (draft.threatCardId) play = { e, threatCardId: draft.threatCardId };
      break;
    case "undocumented-actions":
      groups.push({
        title: "Return a Restriction to the reserve",
        choices: game.activeRestrictions.map(id => ({
          kind: "restriction", id, selected: draft.restriction === id, next: { restriction: id },
        })),
      });
      if (draft.restriction) play = { e, restriction: draft.restriction };
      break;
    default:
      play = { e };
  }
  const reason = play ? check(play) : prompt ?? groups.at(-1)!.title;
  const pursuit = play && !reason ? pursuitPreview(view, arrivingTeams(play))?.text : undefined;
  const arrivals = reason ? undefined
    : play?.e === "weekend-rendezvous" ? pawnArrivals(view, play.to, play.seats)
    : play?.e === "airlift" && play.target.kind === "pawn" ? pawnArrivals(view, play.to, [play.target.seat])
    : undefined;
  return { event: e, groups, play: reason ? null : play, reason, ...(pursuit && { pursuit }), ...(arrivals && { arrivals }) };
}
