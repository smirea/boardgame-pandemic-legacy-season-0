import { advanceThroughMonth, createGameSession, createMilestoneScenario, pack, step, viewFor, type CityId, type Command, type World } from "@repo/game";

export type FundingCase = { label: string; funding: number; targets?: CityId[] };
export const fundingCases: FundingCase[] = [
  { label: "8 + 2 · Exactly 10", funding: 8 },
  { label: "9 + 2 · Over 10", funding: 9 },
  { label: "Two targets", funding: 9, targets: ["havana", "paris"] },
  { label: "No targets", funding: 9, targets: [] },
];

export function apply(world: World, command: Command) {
  const result = step({ world, undo: [] }, command);
  if (!result.ok) throw new Error(result.error);
  return result.state.world;
}

export function debrief({ funding, targets }: FundingCase) {
  const world = structuredClone(createMilestoneScenario("january-postgame", { seed: 42 }).state.world);
  world.campaign.funding = funding;
  const next = structuredClone(apply(world, { type: "CONTINUE", player: "p1" }));
  if (targets !== undefined) {
    for (const city of pack.cities) next.campaign.cities[city.id].surveillance = targets.includes(city.id) ? 1 : 0;
  }
  return next;
}

export function nextBudget(world: World) {
  const session = createGameSession({ world });
  let budget: World | undefined;
  session.subscribe(({ command, before }) => {
    if (command.type === "FINISH_UPKEEP") budget ??= before.world;
  });
  advanceThroughMonth(session);
  if (!budget) throw new Error("Next attempt did not reach Spend Budget");
  return budget;
}

export function finishBudget(world: World) {
  for (const { player } of world.table.seats) {
    const finish = viewFor(world, player).options.find(o => o.command.type === "FINISH_UPKEEP");
    if (!finish) throw new Error("Missing upkeep confirmation for " + player);
    world = apply(world, finish.command);
  }
  return world;
}
