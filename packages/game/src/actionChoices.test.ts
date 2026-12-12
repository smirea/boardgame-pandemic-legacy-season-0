import { expect, test } from "bun:test";
import { activeAliasOf, createMilestoneScenario, optionsFor, pack, reject, toSave, viewFor, type Action } from "./index";

function turn() {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
  const game = world.game!;
  const actor = game.players[game.active];
  const alias = activeAliasOf(world, game.active)!;
  const player = world.table.seats.find(s => s.seat === game.active)!.player;
  const refusal = (action: Action) => reject(world, { type: "ACTION", player, action });
  const options = () => optionsFor(world, player);
  const actions = () => options().flatMap(({ command }) => command.type === "ACTION" ? [command.action] : []);
  return { world, player, game, alias, actor, actions, options, refusal };
}

test("The Shop Owner accepts any two distinct City cards and exactly two, even from a remote command", () => {
  const { game, alias, actor, actions, refusal } = turn();
  alias.assets.push({ id: "shop-owner", city: actor.location, boxesChecked: 0, dead: false });
  actor.hand = ["city:atlanta", "city:london", "city:paris"];
  game.playerDiscard = ["city:tokyo"];
  const swap = (discardCards: string[]) =>
    refusal({ a: "shop-owner-swap", takeCard: "city:tokyo", discardCards } as Action);
  expect(swap(["city:paris"])).toBeTruthy();
  expect(swap(["city:london", "city:london"])).toBeTruthy();
  expect(swap(actor.hand)).toBeTruthy();
  for (const omitted of actor.hand) {
    const pair = actor.hand.filter(id => id !== omitted) as [string, string];
    expect(swap(pair)).toBeNull();
    expect(actions()).toContainEqual({ a: "shop-owner-swap", takeCard: "city:tokyo", discardCards: pair });
  }
});

test("Neutralize removes one agent by default and Gunbrella offers a choice of one or two", () => {
  const { game, actor, alias, actions, refusal } = turn();
  game.locations[actor.location].agents = 3;
  expect(refusal({ a: "neutralize-agent", count: 3 } as unknown as Action)).toBeTruthy();
  expect(refusal({ a: "neutralize-agent", count: 2 })).toBeTruthy();
  expect(refusal({ a: "neutralize-agent", count: 1 })).toBeNull();
  alias.assets.push({ id: "gunbrella", city: null, boxesChecked: 0, dead: false });
  for (const count of [1, 2] as const) expect(actions()).toContainEqual({ a: "neutralize-agent", count });
});

test("The Clinic Planner may spend the local card on Passive but cannot pay for a safehouse with an unrelated card", () => {
  const { game, actor, alias, actions, refusal } = turn();
  alias.occupation = "clinic-planner";
  actor.location = "atlanta";
  actor.hand = ["city:atlanta", "city:paris"];
  expect(refusal({ a: "build-safehouse", card: "city:paris" })).toBeTruthy();
  expect(refusal({ a: "build-safehouse" })).toBeNull();
  game.activeRestrictions = ["passive"];
  for (const extraCard of actor.hand) expect(actions()).toContainEqual({ a: "build-safehouse", extraCard });
});

test("Each safehouse relocation and payment has its own command key even when the same city appears in both", () => {
  const { game, actor, alias, options } = turn();
  alias.occupation = "clinic-planner";
  actor.location = "atlanta";
  actor.hand = ["city:paris", "city:london", "city:washington"];
  game.activeRestrictions = ["passive"];
  game.supplies.safehouses = 0;
  game.locations.london.safehouse = true;
  game.locations.paris.safehouse = true;
  const moves = options().filter(({ command }) => command.type === "ACTION" && command.action.a === "build-safehouse");
  expect(moves.length).toBeGreaterThan(0);
  for (const choice of moves) expect(moves.find(move => move.key === choice.key)?.command).toEqual(choice.command);
});

test("Acquiring an unknown target requires a team in a still possible city and never signals if the guess is right", () => {
  const { world, player, game, actions, refusal } = turn();
  const search = viewFor(world, player).game!.objectives.find(o => o.remainingCandidates?.length)!;
  const acquire: Action = { a: "acquire-targets", objective: search.id };
  const eliminated = search.eliminatedCities[0]!;
  const first = game.teams[`${pack.cityById[eliminated].affiliation}-1`]!;
  first.city = eliminated;
  expect(refusal(acquire)).toBeTruthy();
  expect(actions()).not.toContainEqual(acquire);
  first.city = null;
  for (const city of search.remainingCandidates!) {
    const team = game.teams[`${pack.cityById[city].affiliation}-1`]!;
    team.city = city;
    expect(refusal(acquire)).toBeNull();
    expect(actions()).toContainEqual(acquire);
    team.city = null;
  }
});
