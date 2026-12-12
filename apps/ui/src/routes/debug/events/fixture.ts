import {
  activeAliasOf, createMilestoneScenario, giveSymptomCard, handLimit, pack, REGIONS, removePlayerDeckCard,
  stagePhase, step, violations, type Command, type EventId, type SeatId, type World,
} from "@repo/game";

export const windows = [
  "Actions", "Surveillance", "Draw pair", "Between draws", "Hand limit", "Other hand over limit",
  "Add Agents", "Before Intensify", "Before Threats", "Threat drawn",
] as const;

export type Window = typeof windows[number];

export function send(world: World, command: Command) {
  const result = step({ world, undo: [] }, command);
  if (!result.ok) throw new Error(result.error);
  const issues = violations(result.state.world);
  if (issues.length) throw new Error(issues.join("\n"));
  return result.state.world;
}

export function deal(base: World, event: EventId, seat: SeatId, timing: Window, crowded: boolean) {
  const world = structuredClone(base);
  const game = world.game!;
  const id = "event:" + event;
  removePlayerDeckCard(game, id);
  game.playerDiscard = game.playerDiscard.filter(c => c !== id);
  for (const s of game.seats) game.players[s].hand = game.players[s].hand.filter(c => c !== id);
  game.playerCards[id] = { id, kind: "event", event };
  game.players[seat].hand.push(id);
  const other = game.seats.find(s => s !== seat)!;
  giveSymptomCard(world, other);
  const home = game.players[game.active].location;
  game.players["seat-1"].location = "london";
  game.players["seat-3"].location = "tokyo";
  game.players["seat-4"].location = "atlanta";
  activeAliasOf(world, game.active)!.specialization = "transport-crew";
  game.teams["allied-1"]!.city = home;
  game.teams["neutral-2"]!.city = home;
  game.teams["soviet-1"]!.city = "paris";
  game.teams["neutral-1"]!.city = "lima";
  if (crowded) {
    if (event === "counter-intelligence") {
      game.threatDiscard.push(...game.threatDeck.splice(0));
      game.threatStrataSizes = [];
    }
    if (event === "encoded-messages") {
      const longCard = "event:bureaucratic-entanglements";
      if (!removePlayerDeckCard(game, longCard)) throw new Error("Missing Bureaucratic Entanglements");
      game.players[seat].hand.push(longCard);
      activeAliasOf(world, seat)!.assets.push({ id: "prescription-pills", city: null, dead: false, boxesChecked: 0 });
    }
    if (event === "bureaucratic-entanglements") {
      for (const city of pack.cities) {
        const here = game.locations[city.id];
        const add = Math.min(3 - here.agents, game.supplies.agents);
        here.agents += add;
        game.supplies.agents -= add;
      }
    }
    for (const team of Object.values(game.teams)) team.city ??= home;
    for (const city of pack.cities) {
      if (!game.supplies.safehouses) break;
      if (game.locations[city.id].safehouse) continue;
      game.locations[city.id].safehouse = true;
      game.supplies.safehouses--;
    }
    game.players["seat-4"].infiltration = { site: "pearl", room: "pearl-loading-dock" };
  }
  game.locations.london.incidents += 2;
  game.locations.lima.incidents++;
  game.locations.paris.incidents++;
  game.supplies.incidentOutbreakTokens -= 4;
  game.activeRestrictions = pack.restrictions.map(r => r.id);
  game.satellites = REGIONS.slice(0, game.supplies.satellites);
  game.supplies.satellites -= game.satellites.length;

  switch (timing) {
    case "Actions": return world;
    case "Surveillance": return stagePhase(world, "playing.surveillance");
    case "Draw pair": return stagePhase(world, "playing.draw");
    case "Between draws":
      return send(stagePhase(world, "playing.draw"), {
        type: "DRAW_PLAYER_CARDS", player: world.table.seats.find(s => s.seat === game.active)!.player, reveal: 1,
      });
    case "Hand limit":
    case "Other hand over limit": {
      const target = timing === "Hand limit" ? seat : other;
      const hand = game.players[target].hand;
      while (hand.length <= handLimit(world, target)) {
        const next = game.playerDeck.find(c => game.playerCards[c]?.kind === "city")!;
        if (!removePlayerDeckCard(game, next)) throw new Error("Missing City card");
        hand.push(next);
      }
      return stagePhase(world, "playing.draw", [{ t: "hand-limit", seat: target }]);
    }
    case "Add Agents":
    case "Before Intensify":
      return stagePhase(world, "playing.draw", [{
        t: "escalation", step: timing === "Add Agents" ? "add-agents" : "intensify", escalationsLeft: 1,
      }]);
    case "Before Threats":
    case "Threat drawn":
      game.threatsLeft = 2;
      game.threatsDrawnThisTurn = timing === "Before Threats" ? 0 : 1;
      return stagePhase(world, "playing.threat");
  }
}

export function table() {
  return createMilestoneScenario("october-play", { playerCount: 4, seed: 42 }).state.world;
}
