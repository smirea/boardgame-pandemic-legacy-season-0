import {
  activeAliasOf,
  createMilestoneScenario,
  removePlayerDeckCard,
  stagePhase,
  step,
  type Command,
  type World,
} from "@repo/game";

export function send(world: World, command: Command) {
  const result = step({ world, undo: [] }, command);
  if (!result.ok) throw new Error(result.error);
  return result.state.world;
}

export function spreadScenario(kind: "Forecast" | "Tracking" | "Infection" | "Last card") {
  const world = structuredClone(createMilestoneScenario("january-play", { playerCount: 2, seed: 7 }).state.world);
  const game = world.game!;
  if (kind === "Tracking") {
    activeAliasOf(world, game.active)!.assets.push({ id: "tracking-device", city: null, dead: false, boxesChecked: 0 });
    return send(world, { type: "ACTION", player: "p2", action: { a: "tracking-device-peek" } });
  }

  if (kind === "Infection" || kind === "Last card") {
    game.threatDeck = game.threatDeck.slice(0, kind === "Infection" ? 3 : 1);
    if (kind === "Infection") {
      game.threatDeck.splice(1, 0, {
        kind: "infection", id: "infection-1", infectionId: "infection-1",
        city: game.threatDeck[0]!.city, startingIntensity: 2,
      });
    }
    game.threatStrataSizes = [game.threatDeck.length];
  }
  removePlayerDeckCard(game, "event:forecast");
  game.players["seat-1"].hand.push("event:forecast");
  return send(world, { type: "PLAY", player: "p1", play: { e: "forecast" } });
}

export function intensify(world: World) {
  const staged = stagePhase(world, "playing.actions", [{ t: "escalation", step: "intensify", escalationsLeft: 1 }]);
  staged.game!.threatDiscard = staged.game!.threatDiscard.slice(0, 2);
  return send(staged, { type: "DECIDE", player: "p2", answer: { t: "escalation" } });
}

export function draw(world: World) {
  const staged = stagePhase(world, "playing.threat");
  staged.game!.threatsLeft = 2;
  return send(staged, { type: "DRAW_THREAT", player: "p2" });
}
