import {
  createMilestoneScenario, enterInfiltrationRoom, infiltrationReachability, optionsFor,
  isWaitFrame, pack, phaseOf, resolveOneCoverScratch, resolveStack, revealAdjacentSecurityTokens, toSave, viewFor,
  type InfiltrationSiteId, type MilestoneId, type RoomId, type World,
} from "@repo/game";

const milestones: Record<InfiltrationSiteId, MilestoneId> = {
  "sabik-safehouse": "june-infiltration", "sabik-hq": "august-soviet",
  langley: "november-sabik", pearl: "december-cia",
};

const cache = new Map<MilestoneId, World>();

function setup(id: MilestoneId) {
  const previous = cache.get(id);
  if (previous) return structuredClone(previous);
  const session = createMilestoneScenario(id, { playerCount: 4, seed: 42 });
  while (phaseOf(session.state.world) !== "playing.actions") {
    const { world } = session.state;
    const options = world.table.seats.flatMap(s => optionsFor(world, s.player));
    const pick = options.find(o => o.category === "decision")
      ?? options.find(o => o.command.type === "CONFIRM_EVENTS" || o.command.type === "BEGIN_TURN")
      ?? options[0];
    if (!pick) throw new Error(`Stalled during ${id}`);
    const result = session.dispatch(pick.command);
    if (!result.ok) throw new Error(result.error);
  }
  cache.set(id, session.state.world);
  return toSave(session).world;
}

export function project(world: World, observer = false) {
  const game = world.game!;
  const player = world.table.seats.find(s => (s.seat !== game.active) === observer)!.player;
  return { world, view: viewFor(world, player), corridors: infiltrationReachability(world, game.active) };
}

export const examples = ["Rule R", "Computer", "Two routes", "Observe", "Wrong alias"] as const;
export type Scene = "Entry" | "Deal" | "Open" | "Revisit" | "Crowded" | "Empty hand" | "Spent" | "Visit" | typeof examples[number];

export function fixture(site: InfiltrationSiteId, scene: Scene, room = pack.sites[site].entrance) {
  const def = pack.sites[site];
  const world = setup(room === "pearl-loading-dock" ? "september-pearl" : milestones[site]);
  const { campaign } = world;
  const game = world.game!;
  const player = game.players[game.active];
  const state = game.infiltrationSites[site]!;
  player.location = def.city;
  if (scene === "Wrong alias") return project(world);
  player.activeAlias = def.requiredAffiliation;
  if (scene === "Deal") return project(world);

  if (scene === "Rule R" || scene === "Computer") {
    const city = scene === "Rule R" ? "city:santiago" : "city:osaka";
    const index = game.playerDeck.indexOf(city);
    if (index < 0) throw new Error(`Missing fixture card ${city}`);
    game.playerDeck.push(...player.hand.splice(0));
    player.hand.push(...game.playerDeck.splice(index, 1));
    if (scene === "Computer") {
      campaign.passports[player.passport!].aliases.soviet.assets.push({
        id: "portable-computing-device", city: null, boxesChecked: 0, dead: false,
      });
    }
  }
  if (scene === "Two routes") {
    room = "pearl-laboratory";
    campaign.pearlOpenedDoors = [1, 6, 11, 12, 13, 14];
    campaign.pearlTunnels = ["p-h4", "p-h5"];
    campaign.availableTunnels -= campaign.pearlTunnels.length;
  }
  if (scene === "Observe") {
    const partner = game.seats.find(s => s !== game.active)!;
    game.players[partner].infiltration = { site, room: "pearl-gatehouse" };
    campaign.pearlOpenedDoors = [1, 2];
    revealAdjacentSecurityTokens(game, site, "pearl-gatehouse");
  }
  if (scene === "Empty hand") game.playerDeck.push(...player.hand.splice(0));
  if (scene === "Open" || scene === "Crowded" || scene === "Spent" || scene === "Revisit" || scene === "Visit") {
    if (site === "pearl") {
      campaign.pearlOpenedDoors = [...new Set(def.rooms.map(r => r.pearlDoor!))];
      campaign.pearlDoor41Placed = scene === "Spent";
      if (scene !== "Visit") {
        campaign.pearlTunnels = def.edges.filter(e => e.hatchway).map(e => e.id);
        campaign.availableTunnels = 0;
      }
    }
    if (scene === "Open" || scene === "Spent" || room === "pearl-access-panel") {
      for (const t of state.tokens) t.revealed = true;
    }
    if (scene === "Spent") {
      for (const o of game.objectives) {
        if (o.infiltrationSite === site) o.status = "completed";
        if (o.cardCode === "12-05") o.targetRevealed = true;
      }
    }
  }
  if (scene === "Crowded") {
    for (const s of game.seats) game.players[s].infiltration = { site, room };
  }
  if (scene === "Visit") {
    while (player.hand.length < 7) {
      const index = game.playerDeck.findIndex(id => game.playerCards[id]?.kind === "city");
      if (index < 0) break;
      player.hand.push(...game.playerDeck.splice(index, 1));
    }
    if (room === "pearl-archives" || room === "pearl-directors-office") {
      game.playerDiscard.push(...player.hand.splice(-2));
    }
    if (room === "pearl-control-room") {
      const card = player.hand.map(id => game.playerCards[id]).find(c => c?.kind === "city");
      if (!card) throw new Error("Control Room needs a City card");
      game.satellites.push(pack.cityById[card.city].region);
      game.supplies.satellites--;
    }
  }
  enterInfiltrationRoom(world, game.active, site, room);
  resolveStack(world, {
    getStack: w => w.stack,
    isWait: isWaitFrame,
    runAuto(w, frame) {
      if (frame.t !== "scratch-cover") throw new Error(`Unexpected staged room effect: ${frame.t}`);
      resolveOneCoverScratch(w, frame.seat, frame.source, frame.more);
    },
  });
  return project(world, scene === "Observe");
}

export function commandFor(view: ReturnType<typeof project>["view"], id: RoomId | undefined) {
  const game = view.game!;
  const here = game.players[game.active].infiltration;
  return view.options.find(({ command }) => {
    if (command.type !== "ACTION" || !id) return false;
    const a = command.action;
    if (a.a === "enter-infiltration") return pack.sites[a.site].entrance === id;
    if (a.a === "exit-infiltration") return here?.room === id;
    if (a.a === "infiltrate") return a.to === id;
    if (a.a === "unlock-hatchway") {
      return pack.sites.pearl.edges.some(e => e.id === a.edgeId && (e.a === id || e.b === id) && here?.room !== id);
    }
    return a.a === "complete-infiltration-objective" && game.objectives.some(o => o.id === a.objective && o.infiltrationRoom === id);
  })?.command;
}
