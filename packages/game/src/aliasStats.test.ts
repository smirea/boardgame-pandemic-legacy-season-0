import { expect, test } from "bun:test";
import { createGameSession, createMilestoneScenario, parseSave, toSave, viewFor, type Action, type World } from "./index";

function january() {
  return toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
}

function play(world: World) {
  const session = createGameSession({ world });
  const player = world.table.seats.find(s => s.seat === world.game!.active)!.player;
  return {
    act(action: Action) {
      const result = session.dispatch({ type: "ACTION", player, action });
      if (!result.ok) throw new Error(result.error);
    },
    undo() {
      const result = session.dispatch({ type: "UNDO", player });
      if (!result.ok) throw new Error(result.error);
    },
    aliases: () => session.state.world.campaign.passports.green.aliases,
  };
}

test("An alias earns credit for agents actually removed and Undo restores the previous total", () => {
  const world = january();
  world.game!.locations.washington.agents = 3;
  world.game!.supplies.agents -= 3;
  world.campaign.passports.green.aliases.allied.assets.push({ id: "gunbrella", boxesChecked: 0, city: null, dead: false });
  const { act, aliases, undo } = play(world);
  act({ a: "neutralize-agent" });
  expect(aliases().allied.stats?.neutralized).toBe(2);
  act({ a: "neutralize-agent" });
  expect(aliases().allied.stats?.neutralized).toBe(3);
  undo();
  expect(aliases().allied.stats?.neutralized).toBe(2);
});

test("Driving a team and building a safehouse credit the acting alias independently", () => {
  const world = january();
  const game = world.game!;
  game.teams["allied-1"].city = "washington";
  game.players[game.active].location = "toronto";
  const { act, aliases } = play(world);
  act({ a: "drive-team", team: "allied-1", to: "atlanta" });
  act({ a: "build-safehouse", card: "city:toronto" });
  expect(aliases().allied.stats).toMatchObject({ teamsDriven: 1, safehouses: 1 });
});

test("Returning to an alias counts the mission only once for each identity used", () => {
  const world = january();
  world.campaign.rules.push("M");
  world.campaign.passports.green.aliases.neutral.created = true;
  const { act, aliases } = play(world);
  act({ a: "change-alias", affiliation: "neutral" });
  act({ a: "change-alias", affiliation: "allied" });
  expect(aliases().allied.stats?.missions).toBe(1);
  expect(aliases().neutral.stats?.missions).toBe(1);
});

test("A legacy passport counts matching results and the current mission once across a save and resume", () => {
  const save = toSave(createMilestoneScenario("february-play", { playerCount: 2, seed: 42 }));
  const game = save.world.game!;
  delete game.players[game.active].aliasesUsed;
  delete save.world.campaign.passports.green.aliases.allied.stats;
  save.world.campaign.results[0]!.seats.find(s => s.passport === "green")!.alias = "Another identity";
  const { world } = parseSave(save);
  expect(viewFor(world, "p2").campaign.passports.green.aliases.allied.stats?.missions).toBe(2);
  world.game!.locations.washington.agents = 1;
  world.game!.supplies.agents--;
  const { act, aliases } = play(world);
  act({ a: "neutralize-agent" });
  expect(aliases().allied.stats).toMatchObject({ missions: 2, neutralized: 1 });
});

test("Street Cleaner and Transport Crew credit neutralized agents and carried teams on arrival", () => {
  const streetWorld = january();
  const streetGame = streetWorld.game!;
  streetWorld.campaign.passports.green.aliases.soviet.created = true;
  streetWorld.campaign.passports.green.aliases.soviet.occupation = "street-cleaner";
  streetGame.players[streetGame.active].activeAlias = "soviet";
  streetGame.players[streetGame.active].location = "prague";
  streetGame.locations.warsaw.agents = 2;
  streetGame.supplies.agents -= 2;
  const street = play(streetWorld);
  street.act({ a: "drive", to: "warsaw" });
  expect(street.aliases().soviet.stats?.neutralized).toBe(2);

  const crewWorld = january();
  const crewGame = crewWorld.game!;
  crewWorld.campaign.passports.green.aliases.neutral.created = true;
  crewWorld.campaign.passports.green.aliases.neutral.specialization = "transport-crew";
  crewGame.players[crewGame.active].activeAlias = "neutral";
  crewGame.players[crewGame.active].location = "washington";
  crewGame.teams["allied-1"].city = "washington";
  const crew = play(crewWorld);
  crew.act({ a: "drive", to: "atlanta", carryTeams: ["allied-1"] });
  expect(crew.aliases().neutral.stats?.teamsDriven).toBe(1);
});
