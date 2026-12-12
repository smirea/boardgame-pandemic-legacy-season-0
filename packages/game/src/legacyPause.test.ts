import { expect, test } from "bun:test";
import {
  assignFreeAsset, createGameSession, createMilestoneScenario, endGameNow, openBox, phaseOf, pushDecision, stackForPhase,
  toSave, topDecision, type Command, type GameSession,
} from "./index";

function paused(month: number, ref: string) {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 2 })).world;
  const c = world.campaign;
  c.month = month;
  c.legacyIndex = c.legacyOrder.indexOf(ref);
  c.legacyPause = ref;
  world.game!.objectives = [];
  return world;
}

function send(session: GameSession, command: Command) {
  const result = session.dispatch(command);
  if (!result.ok) throw new Error(result.error);
  return session.state.world;
}

test("Declining Sabik resolves the contact and funding choices before the inquiry can scratch a passport", () => {
  const world = paused(11, "legacy/11-02");
  openBox(world, "0003");
  world.stack = stackForPhase("setup.legacy");
  pushDecision(world, { t: "sabik-offer" });
  const player = world.table.seats[0]!.player;
  world.campaign.helpFromSabikBoxesLeft = 2;
  world.campaign.funding = 9;
  assignFreeAsset(world, "black", "allied", "politician", "london");
  const start = world.campaign.passports.black.aliases.allied.coverScratched;
  const session = createGameSession({ world });
  const offered = send(session, { type: "DECIDE", player, answer: { t: "sabik-offer", choice: "decline" } });
  expect(topDecision(offered)?.t).toBe("kill-contact");
  expect(offered.campaign.funding).toBe(9);
  expect(offered.campaign.passports.black.aliases.allied.coverScratched).toBe(start);
  const crossed = send(session, { type: "DECIDE", player, answer: {
    t: "kill-contact", passport: "black", affiliation: "allied", assetIndex: 0,
  } });
  expect(topDecision(crossed)?.t).toBe("door14-briefcase");
  expect(crossed.campaign.passports.black.aliases.allied.assets[0]!.dead).toBe(true);
  expect(crossed.campaign.openedDoors).not.toContain("39");
  expect(crossed.campaign.passports.black.aliases.allied.coverScratched).toBe(start);
  const resumed = createGameSession({ save: toSave(session) });
  const ready = send(resumed, { type: "DECIDE", player, answer: { t: "door14-briefcase", choice: "ignore" } });
  expect(ready.campaign.openedDoors).toContain("39");
  expect(ready.campaign.passports.black.aliases.allied.coverScratched).toBe(start + 1);
  expect(ready.game!.objectives).toHaveLength(3);
});

test("August cannot open the report's follow-up doors or spend the budget until the team has filed", () => {
  const world = paused(8, "legacy/08-10");
  const player = world.table.seats[0]!.player;
  endGameNow(world, "Out of cards");
  world.stack = stackForPhase("over");
  const session = createGameSession({ world });
  const reporting = send(session, { type: "CONTINUE", player });
  expect(topDecision(reporting)?.t).toBe("deployment-report");
  expect(reporting.campaign.openedDoors).not.toContain("20");
  expect(reporting.game!.upkeep).toBeNull();
  const resumed = createGameSession({ save: toSave(session) });
  const filed = send(resumed, { type: "DECIDE", player, answer: { t: "deployment-report", answer: "unknown" } });
  expect(filed.campaign.openedDoors).toContain("20");
  expect(filed.campaign.openedDoors).toContain("21");
  expect(filed.campaign.openedDoors).toContain("26");
  expect(phaseOf(filed)).toBe("upkeep");
  expect(filed.game!.upkeep).not.toBeNull();
  expect(filed.campaign.results.filter(r => r.month === 8)).toHaveLength(1);
});
