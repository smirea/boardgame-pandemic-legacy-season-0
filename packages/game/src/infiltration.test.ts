import { expect, test } from "bun:test";
import { createMilestoneScenario, infiltrationReachability, optionsFor, reject, toSave, viewFor, viewOptions } from "./index";

function greenhouse() {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
  const game = world.game!;
  const { active } = game;
  const actor = game.players[active];
  world.campaign.rules.push("P", "Q", "U", "S");
  game.infiltrationSites.pearl = { site: "pearl", tokens: [] };
  actor.location = "novosibirsk";
  actor.activeAlias = "soviet";
  actor.infiltration = { site: "pearl", room: "pearl-greenhouse" };
  world.campaign.pearlOpenedDoors = [1, 13];
  world.campaign.pearlTunnels = ["p-h5"];
  world.campaign.availableTunnels = 4;
  return world;
}

test("An open tunnel can be crossed by revealing any one City card in hand", () => {
  const world = greenhouse();
  const game = world.game!;
  const { active } = game;
  const actor = game.players[active];
  const player = world.table.seats.find((s) => s.seat === active)!.player;
  const passage = infiltrationReachability(world, active).find((r) => r.edgeId === "p-h5")!;
  expect(passage.legal).toBe(true);
  const offered = optionsFor(world, player).flatMap(({ command }) =>
    command.type === "ACTION" && command.action.a === "infiltrate" && command.action.to === passage.toRoom
      ? [command.action.revealCards] : []);
  const cards = actor.hand.filter((id) => game.playerCards[id]?.kind === "city");
  expect(offered).toContainEqual(passage.suggestedCards);
  for (const card of cards) expect(offered).toContainEqual([card]);
  const crossing = (revealCards: string[]) => reject(world, {
    type: "ACTION", player, action: { a: "infiltrate", to: passage.toRoom, revealCards },
  });
  expect(crossing(passage.suggestedCards)).toBeNull();
  expect(crossing([])).toBeTruthy();
  expect(crossing(cards.slice(0, 2))).toBeTruthy();
});

test("Every viewer can follow legal crossings without learning the identity of a closed PEARL room", () => {
  const world = greenhouse();
  const player = world.table.seats.find(s => s.seat === world.game!.active)!.player;
  const crossings = (options: ReturnType<typeof optionsFor>) => options.flatMap(({ command }) =>
    command.type === "ACTION" && command.action.a === "infiltrate" ? [command] : []);
  const legal = crossings(optionsFor(world, player));
  for (const viewer of [...world.table.seats.map(s => s.player), "spectator"]) {
    const projection = JSON.stringify(viewFor(world, viewer));
    expect(projection).not.toContain("pearl-holding-cells");
    expect(projection).not.toContain("pearl-laboratory");
    const view = JSON.parse(projection);
    expect(crossings(viewOptions(view, "active"))).toEqual(legal);
    expect(crossings(viewOptions(view))).toEqual(viewer === player ? legal : []);
  }
  world.campaign.pearlOpenedDoors.push(9);
  const opened = JSON.stringify(viewFor(world, "spectator"));
  expect(opened).toContain("pearl-holding-cells");
  expect(opened).not.toContain("pearl-laboratory");
});
