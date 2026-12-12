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
  const point = kind === "Infection" ? "september-pearl" : "january-play";
  const world = structuredClone(createMilestoneScenario(point, { playerCount: 2, seed: 7 }).state.world);
  const game = world.game!;
  if (kind === "Tracking") {
    activeAliasOf(world, game.active)!.assets.push({ id: "tracking-device", city: null, dead: false, boxesChecked: 0 });
    return send(world, { type: "ACTION", player: "p2", action: { a: "tracking-device-peek" } });
  }

  if (kind === "Infection") {
    const index = game.threatDiscard.findIndex(card => card.kind === "infection" && card.startingIntensity === 2
      && game.threatDeck.some(threat => threat.city === card.city));
    if (index === -1) throw new Error("Missing paired Infection and Threat cards");
    const infection = game.threatDiscard.splice(index, 1)[0]!;
    const city = game.threatDeck.findIndex(threat => threat.city === infection.city);
    game.threatDeck.unshift(...game.threatDeck.splice(city, 1), infection);
    game.threatStrataSizes = [game.threatDeck.length];
  } else if (kind === "Last card") {
    game.threatDiscard.push(...game.threatDeck.splice(1));
    game.threatStrataSizes = [game.threatDeck.length];
  }
  if (!removePlayerDeckCard(game, "event:forecast")) throw new Error("Missing Forecast in rehearsal deck");
  game.players["seat-1"].hand.push("event:forecast");
  return send(world, { type: "PLAY", player: "p1", play: { e: "forecast" } });
}

export function intensify(world: World) {
  const staged = stagePhase(world, "playing.actions", [{ t: "escalation", step: "intensify", escalationsLeft: 1 }]);
  return send(staged, { type: "DECIDE", player: "p2", answer: { t: "escalation" } });
}

export function draw(world: World) {
  const staged = stagePhase(world, "playing.threat");
  staged.game!.threatsLeft = 2;
  return send(staged, { type: "DRAW_THREAT", player: "p2" });
}
