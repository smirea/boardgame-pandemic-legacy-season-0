import {
  activeAliasOf,
  createMilestoneScenario,
  removePlayerDeckCard,
  reorderThreatTop,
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

function activePlayer(world: World) {
  const active = world.game!.active;
  const seat = world.table.seats.find(entry => entry.seat === active);
  if (!seat) throw new Error(`Missing player for active seat ${active}`);
  return seat.player;
}

export function intensify(world: World) {
  const staged = stagePhase(world, "playing.actions", [{ t: "escalation", step: "intensify", escalationsLeft: 1 }]);
  return send(staged, { type: "DECIDE", player: activePlayer(staged), answer: { t: "escalation" } });
}

export function draw(world: World) {
  const staged = stagePhase(world, "playing.threat");
  staged.game!.threatsLeft = 2;
  return send(staged, { type: "DRAW_THREAT", player: activePlayer(staged) });
}

export type TallyScenarioKind = "Prologue" | "Intensified" | "Forecast" | "Low supplies" | "Hidden objective";

export function tallyScenario(kind: TallyScenarioKind): World {
  if (kind === "Prologue") {
    return structuredClone(createMilestoneScenario("prologue-play", { playerCount: 3, seed: 42 }).state.world);
  }
  if (kind === "Hidden objective") {
    return structuredClone(createMilestoneScenario("january-play", { playerCount: 3, seed: 42 }).state.world);
  }
  const world = structuredClone(createMilestoneScenario("october-play", { playerCount: 3, seed: 42 }).state.world);
  const game = world.game!;
  if (kind === "Forecast") {
    reorderThreatTop(game, game.threatDeck.slice(0, 6));
    return world;
  }
  const discardKind = (target: "city" | "event" | "escalation" | "satellite", count: number) => {
    for (let n = 0; n < count; n++) {
      const idx = game.playerDeck.findIndex(id => game.playerCards[id]?.kind === target);
      if (idx < 0) break;
      const [id] = game.playerDeck.splice(idx, 1);
      if (id) {
        game.playerDiscard.push(id);
        if (game.playerDeckPiles.length) {
          const pile = game.playerDeckPiles.find(p => p.size > 0);
          if (pile) {
            pile.size -= 1;
            if (target === "escalation" && pile.escalations > 0) pile.escalations -= 1;
            if (target === "satellite" && pile.satellites > 0) pile.satellites -= 1;
          }
          game.playerDeckPiles = game.playerDeckPiles.filter(p => p.size > 0);
        }
      }
    }
  };
  discardKind("city", 6);
  discardKind("event", 2);
  discardKind("escalation", 2);
  discardKind("satellite", 1);

  if (kind === "Low supplies") {
    const escIdx = game.playerDeck.findIndex(id => game.playerCards[id]?.kind === "escalation");
    const escId = escIdx >= 0 ? game.playerDeck.splice(escIdx, 1)[0]! : undefined;
    const cityId = game.playerDeck.find(id => game.playerCards[id]?.kind === "city");
    game.playerDeck = escId ? [escId] : cityId ? [cityId] : [];
    game.playerDeckPiles = game.playerDeck.length
      ? [{ size: game.playerDeck.length, escalations: escId ? 1 : 0, satellites: 0 }]
      : [];
    game.supplies.agents = 3;
    game.supplies.incidentOutbreakTokens = 2;
    game.supplies.diseaseCubes = 3;
    return intensify(world);
  }

  // Intensified: exile 2 cards to Game End area, intensify remaining discards onto top, and prime Incident/Outbreak risks.
  game.gameEndArea.push(...game.threatDiscard.splice(0, 2));
  const intensified = structuredClone(intensify(world));
  const g = intensified.game!;
  const topLayer = g.threatDeck.slice(0, g.threatStrataSizes[0] ?? 0);
  const primedAgents = topLayer.filter(c => c.kind === "city").slice(0, 3);
  for (const card of primedAgents) g.locations[card.city].agents = 3;
  const primedCubes = topLayer.filter(c => c.kind === "infection").slice(0, 2);
  for (const card of primedCubes) g.locations[card.city].diseaseCubes = 3;
  return intensified;
}
