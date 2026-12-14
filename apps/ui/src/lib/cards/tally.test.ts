import { describe, expect, test } from "bun:test";
import { createMilestoneScenario, reorderThreatTop, viewFor } from "@repo/game";
import { certainWithinLabel, cityHoverFacts, deckTally, supplyReserve } from "./tally.ts";

describe("deck and city tally rules", () => {
  test("supplyReserve reveals only unlocked campaign pieces and flags scarce reserves", () => {
    const prologue = createMilestoneScenario("prologue-play", { playerCount: 3, seed: 42 }).state.world;
    const pView = viewFor(prologue, "p1");
    const pKeys = supplyReserve(pView.campaign, pView.game!).map(item => item.key);
    expect(pKeys).toEqual(["agents", "incidents", "safehouses", "team-allied", "team-neutral", "team-soviet"]);

    const oct = structuredClone(createMilestoneScenario("october-play", { playerCount: 3, seed: 42 }).state.world);
    oct.game!.supplies.agents = 3;
    oct.game!.supplies.incidentOutbreakTokens = 2;
    oct.game!.supplies.diseaseCubes = 3;
    const oView = viewFor(oct, "p1");
    const items = supplyReserve(oView.campaign, oView.game!);
    const byKey = Object.fromEntries(items.map(item => [item.key, item]));
    expect(byKey.agents?.warn).toBe(true);
    expect(byKey.incidents?.warn).toBe(true);
    expect(byKey.incidents?.label).toBe("Incident / Outbreak");
    expect(byKey.cubes?.warn).toBe(true);
    expect(byKey["action-tokens"]).toBeDefined();
    expect(byKey.pursuit).toBeDefined();
    expect(byKey.checkpoints).toBeDefined();
    expect(byKey.satellites).toBeDefined();
    expect(byKey.symptoms).toBeDefined();
  });

  test("Permanent safehouses leave the deployable pool until destroyed buildings return to reserve", () => {
    const world = structuredClone(createMilestoneScenario("prologue-play", { playerCount: 3, seed: 42 }).state.world);
    const houses = () => {
      const view = viewFor(world, "p1");
      return supplyReserve(view.campaign, view.game!).find(item => item.key === "safehouses");
    };
    expect(houses()).toMatchObject({ total: 7, count: 7 });
    for (const city of ["london", "paris"] as const) {
      world.campaign.cities[city].permanentSafehouse = true;
      world.game!.locations[city].safehouse = true;
      world.game!.supplies.safehouses--;
    }
    expect(houses()).toMatchObject({ total: 5, count: 5 });
    world.game!.locations.london.safehouse = false;
    world.game!.supplies.safehouses++;
    expect(houses()).toMatchObject({ total: 6, count: 6 });
    world.game!.locations.madrid.safehouse = true;
    world.game!.supplies.safehouses--;
    expect(houses()).toMatchObject({ total: 6, count: 5 });
    world.game!.locations.paris.safehouse = false;
    world.game!.supplies.safehouses++;
    expect(houses()).toMatchObject({ total: 7, count: 6 });
  });

  test("Only reusable buildings, teams and satellites have individual slots, and incidents stay on their tracker", () => {
    const world = structuredClone(createMilestoneScenario("prologue-play", { playerCount: 3, seed: 42 }).state.world);
    world.campaign.rules.push("E", "K", "N", "D", "H", "Y");
    world.game!.supplies.satellites = 3;
    world.game!.satellites = ["europe"];
    const view = viewFor(world, "p1");
    const items = supplyReserve(view.campaign, view.game!);
    expect(Object.fromEntries(items.map(item => [item.key, item.display]))).toEqual({
      incidents: "tracker", agents: "count", cubes: "count", pursuit: "count", checkpoints: "count",
      "action-tokens": "count", symptoms: "count", safehouses: "slots", satellites: "slots",
      "team-allied": "slots", "team-neutral": "slots", "team-soviet": "slots",
    });
    expect(items.find(item => item.key === "satellites")).toMatchObject({ count: 3, total: 4 });
  });

  test("deckTally tallies discarded Player cards, Game End area, Escalation turns, and hides strata from spectators", () => {
    const world = structuredClone(createMilestoneScenario("october-play", { playerCount: 3, seed: 42 }).state.world);
    const game = world.game!;
    const moveToDiscard = (kind: "city" | "escalation" | "satellite") => {
      const idx = game.playerDeck.findIndex(id => game.playerCards[id]?.kind === kind);
      if (idx >= 0) {
        const [id] = game.playerDeck.splice(idx, 1);
        game.playerDiscard.push(id!);
      }
    };
    moveToDiscard("city");
    moveToDiscard("escalation");
    moveToDiscard("escalation");
    moveToDiscard("satellite");
    const exiled = game.threatDiscard.pop()!;
    game.gameEndArea.push(exiled);
    game.playerDeckPiles = [{ size: 2, escalations: 1, satellites: 0 }, { size: game.playerDeck.length - 2, escalations: 2, satellites: 4 }];

    const seated = viewFor(world, "p1");
    const tally = deckTally(seated.game!);
    expect(tally.player.escalation.hot).toBe(true);
    expect(tally.player.escalation.within).toBe(2);
    expect(tally.player.escalation.withinTurns).toBe(1);
    expect(certainWithinLabel(2, 1)).toBe("2 cards · next draw");
    expect(certainWithinLabel(12, 6)).toBe("12 cards · ≤6 turns");
    expect(tally.player.satellite?.drawn).toBe(1);
    expect(tally.player.discardEntries.find(e => e.key === "escalation")?.count).toBe(2);
    expect(tally.threat.end.some(e => e.key === exiled.id)).toBe(true);

    const spectator = viewFor(world, "spectator");
    const spectatorTally = deckTally(spectator.game!);
    expect(spectatorTally.threat.layers).toEqual([]);
    expect(spectatorTally.threat.end.length).toBe(1);
  });

  test("The city hover never leaks a hidden objective city and reports primed Threat and Infection odds", () => {
    const world = structuredClone(createMilestoneScenario("january-play", { playerCount: 3, seed: 42 }).state.world);
    const game = world.game!;
    const hiddenObj = game.objectives.find(o => o.hiddenCardId && !o.targetRevealed)!;
    const targetCity = game.playerCards[hiddenObj.hiddenCardId!]!;
    if (targetCity.kind !== "city") throw new Error("Expected hidden city objective");
    const view = viewFor(world, "p1");
    const viewObj = view.game!.objectives.find(o => o.id === hiddenObj.id)!;
    const otherCandidate = viewObj.remainingCandidates!.find(c => c !== targetCity.city)!;
    const nameOf = (seat: string) => seat;
    const realHover = cityHoverFacts(view.game!, targetCity.city, nameOf).find(f => f.key === "city-card");
    const decoyHover = cityHoverFacts(view.game!, otherCandidate, nameOf).find(f => f.key === "city-card");
    expect(realHover?.text).toBe("City card · Deck or objective");
    expect(decoyHover?.text).toBe("City card · Deck or objective");

    // Put a primed 3-agent city at the top of the Threat deck via Forecast ordering.
    const topCard = game.threatDeck[0]!;
    reorderThreatTop(game, [topCard]);
    game.locations[topCard.city].agents = 3;
    const primedView = viewFor(world, "p1");
    const hover = cityHoverFacts(primedView.game!, topCard.city, nameOf);
    expect(hover.some(f => f.warn && f.text.includes("1st from top") && f.text.includes("Incident"))).toBe(true);

    // Verify a city with both a regular Threat card and an Infection card reports both without key collisions.
    const oct = structuredClone(createMilestoneScenario("october-play", { playerCount: 4, seed: 42 }).state.world);
    const infCard = oct.game!.threatDiscard.find(c => c.kind === "infection")!;
    const octView = viewFor(oct, "p1");
    const pairedHover = cityHoverFacts(octView.game!, infCard.city, nameOf);
    expect(pairedHover.some(f => f.text.startsWith("Threat"))).toBe(true);
    expect(pairedHover.some(f => f.text.startsWith("Infection"))).toBe(true);
  });
});
