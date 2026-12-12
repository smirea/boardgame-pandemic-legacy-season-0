import { pack } from "./content/pack";
import { canonicalEdge, cityDef, cityDistance, phaseOf, topDecision } from "./helpers";
import type { CardId, CityId, EventId, SeatId, TeamId } from "./ids";
import type { Play } from "./plays";
import type { GameCity, World } from "./state";
import type { PlayerView } from "./view";

type EventSource = World | PlayerView;
type Board = NonNullable<EventSource["game"]>;

function teamOn(game: Board, id: TeamId) {
  return Array.isArray(game.teams) ? game.teams.find(t => t.id === id) : game.teams[id];
}

export function findEventCardInHand(world: EventSource, seat: SeatId, event: EventId) {
  const game = world.game;
  if (!game?.seats.includes(seat)) return null;
  if ("playerCards" in game) {
    return game.players[seat].hand.find(id => {
      const card = game.playerCards[id];
      return card?.kind === "event" && card.event === event;
    });
  }
  return game.players[seat].hand.find(({ card }) => card.kind === "event" && card.event === event)?.id;
}

export function exchangeRefusal(game: Board, payment: CardId, seat: SeatId, id: CardId) {
  const card = "playerCards" in game
    ? game.players[seat].hand.includes(id) && game.playerCards[id]
    : game.players[seat].hand.find(c => c.id === id)?.card;
  if (!card) return "That card is no longer in this hand";
  if (card.kind === "symptom") return "Symptom cards cannot be swapped";
  if (id === payment) return "Cannot swap the Encoded Messages card being played";
  return null;
}

export function checkEventCarryTeams(world: EventSource, movedSeat: SeatId, carryTeams?: TeamId[]): string | null {
  if (!carryTeams || carryTeams.length === 0) return null;
  const game = world.game!;
  if (movedSeat !== game.active) {
    return "Transport Crew only carries teams on your own turn";
  }
  const { passport, activeAlias } = game.players[movedSeat];
  if (!passport || !activeAlias || world.campaign.passports[passport].aliases[activeAlias].specialization !== "transport-crew") {
    return "Only an alias with Transport Crew specialization can carry teams";
  }
  const loc = game.players[movedSeat].location;
  if (new Set(carryTeams).size !== carryTeams.length) return "Duplicate teams in carryTeams";
  for (const tid of carryTeams) {
    if (teamOn(game, tid)?.city !== loc) return `Team ${tid} is not in ${cityDef(loc).name}`;
  }
  return null;
}

function eventWindow(world: EventSource, seat: SeatId, event: EventId): string | null {
  if (!world.game) return "No game in progress";
  const phase = "phase" in world ? world.phase : phaseOf(world);
  if (!phase.startsWith("playing.")) return "Events can only be played during gameplay";
  if (world.game.firstDraw) return "Finish revealing the pair first";
  const topPending = "phase" in world ? world.game.pendingTop : topDecision(world);
  if (topPending) {
    // Two explicit Pandemic timing windows while a decision is pending:
    // 1. Counter-Intelligence between Add Agents and Intensify steps of an Escalation
    const isCounterIntelWindow =
      event === "counter-intelligence" &&
      topPending.t === "escalation" &&
      topPending.step === "intensify";
    // 2. Playing an Event card from hand to satisfy a hand-limit check
    const isHandLimitWindow = topPending.t === "hand-limit" && topPending.seat === seat;
    if (!isCounterIntelWindow && !isHandLimitWindow) {
      return "Resolve the pending choice before playing an Event card";
    }
  }

  if (event === "cover-of-darkness" && phase !== "playing.actions") {
    return "Cover of Darkness may only be played during the Do Actions step";
  }

  return null;
}

export const eventTokens = {
  "trial-vaccine": { field: "diseaseCubes", min: 2, max: 2, name: "Disease cubes", title: "Remove 2 Disease cubes" },
  "bureaucratic-entanglements": { field: "agents", min: 1, max: 2, name: "agents", title: "Remove one or two agents" },
  diversion: { field: "incidents", min: 1, max: 3, name: "Incident tokens", title: "Move up to three Incidents" },
} as const;

function tokenRefusal(locations: Record<CityId, GameCity>, event: keyof typeof eventTokens) {
  const { field, min, name } = eventTokens[event];
  const total = Object.values(locations).reduce((sum, city) => sum + city[field], 0);
  if (!total && min === 1) return `No ${name} on the board`;
  return total < min ? `Requires at least ${min} ${name} on the board` : null;
}

export function checkEvent(world: EventSource, seat: SeatId, play: Play): string | null {
  const blocked = eventWindow(world, seat, play.e);
  if (blocked) return blocked;
  const game = world.game!;
  const cardId = findEventCardInHand(world, seat, play.e);
  if (!cardId) return `You do not hold ${pack.eventById[play.e]?.name ?? "this Event"}`;
  const locations = "cities" in game ? game.cities : game.locations;
  const badCity = (city: CityId | undefined): string | null =>
    !city || !Object.hasOwn(pack.cityById, city) ? `Unknown city '${String(city ?? "")}'` : null;

  switch (play.e) {
    case "a-holdover-from-the-war": {
      const cityErr = badCity(play.city);
      if (cityErr) return cityErr;
      if (play.relocateFrom) {
        const relErr = badCity(play.relocateFrom);
        if (relErr) return relErr;
      }
      if (locations[play.city].safehouse) return `${cityDef(play.city).name} already has a safehouse`;
      if (game.supplies.safehouses <= 0) {
        if (!play.relocateFrom || !locations[play.relocateFrom].safehouse) {
          return "Choose a safehouse to relocate. All 8 are on the board.";
        }
      } else if (play.relocateFrom) {
        return "Safehouses remain in supply";
      }
      return null;
    }

    case "airlift": {
      const cityErr = badCity(play.to);
      if (cityErr) return cityErr;
      if (play.target.kind === "pawn") {
        if (!game.seats.includes(play.target.seat)) return "Invalid seat";
        const p = game.players[play.target.seat];
        if (p.infiltration) return "Cannot Airlift a pawn that is inside an Infiltration site";
        if (p.location === play.to) return "Pawn is already in that city";
        return checkEventCarryTeams(world, play.target.seat, play.carryTeams);
      }
      if (play.carryTeams && play.carryTeams.length > 0) {
        return "Airlift only one team at a time";
      }
      const team = teamOn(game, play.target.team);
      if (!team || !team.city) return "Team is not on the board";
      if (team.city === play.to) return "Team is already in that city";
      return null;
    }

    case "counter-intelligence": {
      const found = game.threatDiscard.find((t) => t.id === play.threatCardId);
      if (!found) return "That card is not in the Threat discard pile";
      return null;
    }

    case "cover-of-darkness":
      if (game.coverOfDarknessActive) return "Cover of Darkness is already active this turn";
      return null;

    case "forecast":
      if (("threatDeckCount" in game ? game.threatDeckCount : game.threatDeck.length) === 0) return "Threat deck is empty";
      return null;

    case "bureaucratic-entanglements":
    case "trial-vaccine":
    case "diversion": {
      if (play.e === "diversion") {
        const error = badCity(play.to);
        if (error) return error;
      }
      const { field, min, max, name, title } = eventTokens[play.e];
      const targets = play.e === "diversion" ? play.sources : play.targets;
      if (targets.length < min || targets.length > max) return tokenRefusal(locations, play.e) ?? title;
      const counts = new Map<CityId, number>();
      for (const city of targets) {
        const error = badCity(city);
        if (error) return error;
        if (play.e === "diversion" && play.to === city) return "Source city must differ from destination city";
        const need = (counts.get(city) ?? 0) + 1;
        if (locations[city][field] < need) return `Not enough ${name} in ${cityDef(city).name}`;
        counts.set(city, need);
      }
      return null;
    }

    case "encoded-messages": {
      if (play.seatA === play.seatB) return "Choose 2 distinct players";
      if (!game.seats.includes(play.seatA) || !game.seats.includes(play.seatB)) return "Invalid seat";
      return exchangeRefusal(game, cardId, play.seatA, play.cardA)
        ?? exchangeRefusal(game, cardId, play.seatB, play.cardB);
    }

    case "weekend-rendezvous": {
      const cityErr = badCity(play.to);
      if (cityErr) return cityErr;
      const hasAnchor = game.seats.some(
        (s) => !game.players[s].infiltration && game.players[s].location === play.to,
      );
      if (!hasAnchor) return `No pawn is currently in ${cityDef(play.to).name}`;
      if (play.seats.length === 0) return "Choose at least 1 pawn to move";
      if (new Set(play.seats).size !== play.seats.length) return "Duplicate seats";
      for (const s of play.seats) {
        if (!game.seats.includes(s)) return "Invalid seat";
        const p = game.players[s];
        if (p.infiltration) return `Cannot move ${s} while inside an Infiltration site`;
        if (p.location === play.to) return `${s} is already in ${cityDef(play.to).name}`;
      }
      if (play.carryTeams && play.carryTeams.length > 0) {
        if (!play.seats.includes(game.active)) {
          return "Transport Crew only carries teams when the active player is moved";
        }
        return checkEventCarryTeams(world, game.active, play.carryTeams);
      }
      return null;
    }

    case "scramble-teams": {
      if (play.moves.length === 0) return "Choose a team to move";
      const seen = new Set<TeamId>();
      for (const m of play.moves) {
        const cityErr = badCity(m.to);
        if (cityErr) return cityErr;
        if (seen.has(m.team)) return "Duplicate team in moves";
        seen.add(m.team);
        const team = teamOn(game, m.team);
        if (!team || !team.city) return `Team ${m.team} is not on the board`;
        const dist = cityDistance(team.city, m.to);
        if (dist < 1 || dist > 3) return `${cityDef(m.to).name} must be 1 to 3 cities from ${cityDef(team.city).name}`;
      }
      return null;
    }

    case "one-quiet-night": {
      if (game.skipThreat) return "One Quiet Night is already active this turn";
      if (("phase" in world ? world.phase : phaseOf(world)) === "playing.threat" && game.threatsDrawnThisTurn > 0) {
        return "Cannot play One Quiet Night after already drawing Threat cards this turn";
      }
      return null;
    }

    case "undocumented-actions": {
      if (!game.activeRestrictions.includes(play.restriction)) {
        return "That Restriction card is not active this game";
      }
      return null;
    }

    case "extended-time": {
      if (!world.campaign.rules.includes("E")) return "Action tokens are not unlocked";
      if (game.supplies.actionTokens < 2) return "Requires at least 2 Action tokens in supply";
      return null;
    }

    case "border-security": {
      if (!world.campaign.rules.includes("N")) return "Checkpoints are not unlocked";
      const anyEligible = game.seats.some((s) => {
        const p = game.players[s];
        if (p.infiltration) return false;
        return cityDef(p.location).connections.some((nb) => {
          const [x, y] = canonicalEdge(p.location, nb);
          return !game.checkpoints.some(([a, b]) => a === x && b === y);
        });
      });
      if (!anyEligible) return "No player has an adjacent connection without a Checkpoint";
      return null;
    }

    case "spectrum-interference": {
      if (play.regions.length < 1 || play.regions.length > 2) return "Choose 1 or 2 Satellite tokens";
      if (new Set(play.regions).size !== play.regions.length) return "Duplicate regions";
      for (const r of play.regions) {
        if (!game.satellites.includes(r)) return `No Satellite token in ${pack.regionNames[r]}`;
      }
      return null;
    }

    case "decryption-book": {
      const pearl = game.infiltrationSites.pearl;
      if (!pearl) return "PEARL Compound is not in play";
      const unrevealed = pearl.tokens.filter((t) => !t.revealed).length;
      if (unrevealed < 4) return "Requires at least 4 unrevealed Security tokens in PEARL Compound";
      return null;
    }
  }
}

export function heldEvent(view: PlayerView, seat: SeatId, cardId: CardId) {
  const card = view.game?.players[seat]?.hand.find(item => item.id === cardId)?.card;
  return card?.kind === "event" ? card.event : null;
}

/** Null means the holder has at least one legal play, independent of who's looking. */
export function eventRefusal(view: PlayerView, seat: SeatId, cardId: CardId): string | null {
  const game = view.game;
  const e = heldEvent(view, seat, cardId);
  if (!game || !e) return "This Event is no longer in that hand";
  const blocked = eventWindow(view, seat, e);
  if (blocked) return blocked;
  switch (e) {
    case "a-holdover-from-the-war": {
      const cities = Object.values(game.cities);
      if (!cities.some(c => !c.safehouse)) return "Every city already has a safehouse";
      return game.supplies.safehouses || cities.some(c => c.safehouse) ? null : "No safehouse available";
    }
    case "airlift":
      if (game.seats.some(s => !game.players[s].infiltration)) return null;
      return game.teams.some(t => t.city) ? null : "No pawn or team on the board";
    case "weekend-rendezvous": {
      const occupied = game.seats.flatMap(s => game.players[s].infiltration ? [] : [game.players[s].location]);
      return new Set(occupied).size >= 2 ? null : "Pawns must be in at least two different cities";
    }
    case "scramble-teams":
      return game.teams.some(t => t.city) ? null : "No teams on the board";
    case "encoded-messages":
      return game.seats.filter(s => game.players[s].hand.some(c => !exchangeRefusal(game, cardId, s, c.id))).length >= 2
        ? null : "Two players must each have a card to exchange";
    case "counter-intelligence":
      return game.threatDiscard.length ? null : "The Threat discard pile is empty";
    case "undocumented-actions":
      return game.activeRestrictions.length ? null : "No active Restriction cards";
    case "spectrum-interference":
      return game.satellites.length ? null : "No Satellites in play";
    case "diversion":
    case "bureaucratic-entanglements":
    case "trial-vaccine":
      return tokenRefusal(game.cities, e);
    default:
      return checkEvent(view, seat, { e });
  }
}
