import { describe, expect, test } from "bun:test";
import { createGameSession, parseSave, toSave } from "./engine";
import {
  computeGameInsights,
  drawsUntilEscalationCertain,
  escalationOdds,
  outbreakBlastPreview,
  reorderThreatTop,
  stratifiedDrawOdds,
  threatStrata,
} from "./odds";
import { exposeCity } from "./legacy";
import { advanceEscalationStep, drawTwoPlayerCards, revealFirstPlayerCard } from "./flow";
import { createMilestoneScenario, createSeatedCampaign } from "./scenarios";
import { viewFor } from "./view";

describe("game telemetry and probability rules", () => {
  test("Escalation intensifies discarded Threat cards into a distinct top stratum without leaking draw order", () => {
    const session = createMilestoneScenario("prologue-play", { playerCount: 2, seed: 7 });
    const world = session.state.world;
    const game = world.game!;
    const initialStrata = threatStrata(game);
    expect(initialStrata.length).toBe(1);
    expect(initialStrata[0]!.size).toBe(game.threatDeck.length);

    const view = viewFor(world, "p1");
    expect(view.game?.insights.threat.strata.length).toBe(1);
    expect(view.game?.insights.playerDeck.escalationsLeft).toBe(5);
    expect(view.game?.insights.playerDeck.escalationNextDraw).toBeGreaterThan(0);
    expect(view.game?.insights.playerDeck.escalationNextDraw).toBeLessThan(1);
    expect(view.game?.insights.playerDeck.escalationWithin).toBe(game.playerDeckPiles[0]!.size);
    expect(view.game?.insights.playerDeck.escalationWithinTurns).toBe(
      Math.ceil(game.playerDeckPiles[0]!.size / 2),
    );
  });

  test("Forecast turns reordered top Threat cards into exact single-card strata with 100% draw odds", () => {
    const session = createMilestoneScenario("prologue-play", { playerCount: 2, seed: 11 });
    const world = structuredClone(session.state.world);
    const game = world.game!;
    const top6 = game.threatDeck.slice(0, 6);
    const reversed = [...top6].reverse();
    reorderThreatTop(game, reversed);

    const strata = threatStrata(game);
    expect(strata.slice(0, 6).map((s) => s.size)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(strata[0]!.cards[0]!.id).toBe(reversed[0]!.id);
    expect(
      stratifiedDrawOdds(strata, 2, (c) => c.id === reversed[0]!.id),
    ).toBe(1);
    expect(
      stratifiedDrawOdds(strata, 2, (c) => c.id === reversed[2]!.id),
    ).toBe(0);
  });

  test("Opening Threat odds cover exactly the flips left before the deal", () => {
    const session = createSeatedCampaign(3, 42);
    session.dispatch({ type: "START_GAME", player: "p1" });
    for (let left = 9; left > 0; left--) {
      const world = session.state.world;
      const threat = viewFor(world, "p1").game!.insights.threat;
      expect(threat.drawsRemaining).toBe(left);
      expect(threat.cityOdds[world.game!.threatDeck[0]!.city]).toBeCloseTo(left / threat.count);
      session.dispatch({ type: "FLIP_OPENING_THREAT", player: "p1" });
    }
    const after = viewFor(session.state.world, "p1").game!.insights.threat;
    expect(after.drawsRemaining).toBe(after.level);
  });

  test("Each revealed Escalation counts once through both increases and legacy early discard", () => {
    for (const earlyDiscard of [false, true]) {
      const world = toSave(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 })).world;
      const game = world.game!;
      game.playerDeckPiles = [];
      game.playerDeck.sort((a, b) => Number(game.playerCards[b]!.kind === "escalation") - Number(game.playerCards[a]!.kind === "escalation"));
      const tally = () => viewFor(world, "p1").game!.insights.playerDeck;
      revealFirstPlayerCard(world);
      expect(tally()).toMatchObject({ escalationsDrawn: 1, escalationsLeft: 4 });
      drawTwoPlayerCards(world, earlyDiscard);
      expect(tally()).toMatchObject({ escalationsDrawn: 2, escalationsLeft: 3 });
      for (const escalationsLeft of [2, 1]) {
        advanceEscalationStep(world, { t: "escalation", step: "increase", escalationsLeft });
        expect(tally().escalationsDrawn).toBe(2);
      }
    }
  });

  test("An Escalation is certain after the last possible non-Escalation in the first pile containing one", () => {
    expect(drawsUntilEscalationCertain([{ size: 48, escalations: 5, satellites: 0 }])).toBe(44);
    const piles = [
      { size: 4, escalations: 0, satellites: 0 },
      { size: 6, escalations: 1, satellites: 1 },
      { size: 6, escalations: 1, satellites: 0 },
    ];
    expect(escalationOdds(piles, 2)).toBe(0);
    expect(drawsUntilEscalationCertain(piles)).toBe(10);
    expect(escalationOdds(piles, 10)).toBe(1);
  });

  test("One Infection previews each Outbreak once, including the first city that needs an unavailable token", () => {
    const world = toSave(createMilestoneScenario("prologue-play", { playerCount: 2, seed: 3 })).world;
    const game = world.game!;
    for (const location of Object.values(game.locations)) location.diseaseCubes = 0;
    game.locations.madrid.diseaseCubes = 3;
    game.locations.paris.diseaseCubes = 3;
    game.locations.london.diseaseCubes = 2;
    game.supplies.diseaseCubes = 8;

    const before = structuredClone(game);
    expect(outbreakBlastPreview(world, "madrid")).toEqual(["madrid", "paris", "london"]);
    expect(game).toEqual(before);

    game.supplies.incidentOutbreakTokens = 2;
    expect(outbreakBlastPreview(world, "madrid")).toEqual(["madrid", "paris", "london"]);
    game.supplies.incidentOutbreakTokens = 1;
    expect(outbreakBlastPreview(world, "madrid")).toEqual(["madrid", "paris"]);
    game.supplies.incidentOutbreakTokens = 0;
    expect(outbreakBlastPreview(world, "madrid")).toEqual(["madrid"]);
    game.supplies.incidentOutbreakTokens = 3;
    game.supplies.diseaseCubes = 6;
    expect(outbreakBlastPreview(world, "madrid")).toEqual(["madrid", "paris"]);
    game.supplies.diseaseCubes = 0;
    expect(outbreakBlastPreview(world, "madrid")).toEqual(["madrid"]);
  });

  test("An outbreak risk lists only the other cities that would break out in the chain", () => {
    const world = toSave(createMilestoneScenario("march-medusa", { playerCount: 2, seed: 42 })).world;
    const game = world.game!;
    exposeCity(world, "paris", 0);
    game.threatDeck.unshift(game.gameEndArea.pop()!);
    game.threatStrataSizes = [game.threatDeck.length];
    const chain = () => computeGameInsights(world)!.threat.atRisk
      .find(risk => risk.city === "paris" && risk.kind === "outbreak")?.chainCities;
    game.locations.paris.diseaseCubes = 3;
    expect(chain()).toEqual([]);
    game.locations.london.diseaseCubes = 3;
    expect(chain()).toEqual(["london"]);
    game.outcome = { ended: true, evaluation: null, reason: "All objectives resolved" };
    expect(chain()).toEqual(["london"]);
  });

  test("Lobby saves round-trip cleanly before any game exists, and played saves expose insights", () => {
    const session = createGameSession({ seed: 9 });
    const save = toSave(session);
    const parsed = parseSave(save);
    expect(parsed.world.campaign.readings).toEqual([]);

    const played = createMilestoneScenario("january-upkeep", { playerCount: 2, seed: 5 });
    const view = viewFor(played.state.world, "p1");
    expect(view.phase).toBe("upkeep");
    expect(view.campaign.readings.length).toBeGreaterThan(0);
    expect(view.campaignStats.monthGames).toBe(1);
    expect(computeGameInsights(played.state.world)).not.toBeNull();
  });

  test("The public view conceals the draw order and which unseen city is the secret objective", () => {
    const world = structuredClone(createMilestoneScenario("january-play", { playerCount: 2, seed: 42 }).state.world);
    const game = world.game!;
    const objective = game.objectives.find(o => o.kind === "unknown-city")!;
    const publicWire = () => ["p1", "p2", "spectator"].map(id => JSON.stringify(viewFor(world, id)));
    const before = publicWire();
    const index = game.playerDeck.indexOf("city:calcutta");
    [game.playerDeck[index], objective.hiddenCardId] = [objective.hiddenCardId!, game.playerDeck[index]!];
    const cities = game.playerDeck.filter(id => game.playerCards[id]?.kind === "city");
    game.playerDeck = game.playerDeck.map(id => game.playerCards[id]?.kind === "city" ? cities.pop()! : id);
    expect(publicWire().every((wire, i) => wire === before[i])).toBe(true);
  });

  test("unrevealed unknown-city objectives never leak their target city, region, or affiliation through GameInsights", () => {
    const pro = createMilestoneScenario("prologue-play", { playerCount: 2, seed: 19 });
    const world = pro.state.world;
    const obj = world.game!.objectives.find((o) => o.kind === "unknown-city" && o.hiddenCardId && !o.targetRevealed)!;
    const secretCard = world.game!.playerCards[obj.hiddenCardId!]!;
    expect(secretCard.kind).toBe("city");
    const secretCity = secretCard.kind === "city" ? secretCard.city : null;
    expect(secretCity).not.toBeNull();

    const insights = computeGameInsights(world)!;
    // Every single one of the 48 cities must have a public location; the unrevealed target blends into "deck".
    expect(Object.keys(insights.playerDeck.cityCardLocations).length).toBe(48);
    expect(insights.playerDeck.cityCardLocations[secretCity!]).toBe("deck");
  });
});
