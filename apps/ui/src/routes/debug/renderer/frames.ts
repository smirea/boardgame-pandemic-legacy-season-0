import {
  advanceEscalationStep, applyAction, buildAnimationCues, checkAction, drawOneThreatCard, drawTwoPlayerCards,
  flipOpeningThreat, log, pack, pushThreatTopStratum, resolveDiseaseInfection, revealFirstPlayerCard, violations, type CityId, type World,
} from "@repo/game";
import { tableFixture } from "#lib/debug/table.ts";
import type { LoadedReplay } from "#lib/session/replay.ts";

export const cases = [
  "Opening", "Deal", "Split draw", "Combined draw", "Escalation", "Escalation incident", "Relapse",
  "Incident", "Outbreak", "Disease", "End area", "Travel", "East Berlin", "Exchange", "Discard", "Missed draw",
] as const;
export type Case = typeof cases[number];

export function frames(example: Case): LoadedReplay["frames"] {
  const prologue = example === "Opening" || example === "Deal" || example === "East Berlin";
  const { world } = tableFixture(prologue ? "prologue-play" : "december-cia", 4, 42, false);
  const game = world.game!;
  const seat = game.active;
  const other = game.seats.find((s) => s !== seat)!;
  const player = game.players[seat];
  const steps: (() => void)[] = [];
  const draw = () => drawTwoPlayerCards(world);
  function check() {
    const errors = violations(world);
    if (errors.length) throw new Error(errors.join("\n"));
  }
  function top(kind: "escalation" | "satellite") {
    const index = game.playerDeck.findIndex((id) => game.playerCards[id]!.kind === kind);
    if (index < 0) throw new Error("Missing " + kind);
    game.playerDeck.unshift(...game.playerDeck.splice(index, 1));
  }
  function move(who: typeof seat, to: CityId) {
    const from = game.players[who].location;
    game.players[who].location = to;
    log(game, { t: "move", seat: who, from, to, by: "drive" });
  }
  switch (example) {
    case "Opening":
      game.openingThreatsLeft = game.threatDiscard.length;
      game.threatDeck.unshift(...game.threatDiscard.splice(0));
      game.threatStrataSizes = [game.threatDeck.length];
      for (const city of Object.values(game.locations)) {
        game.supplies.agents += city.agents;
        city.agents = 0;
      }
      for (let i = 0; i < game.openingThreatsLeft; i++) steps.push(() => flipOpeningThreat(world));
      break;
    case "Deal": {
      const hands = game.seats.map((id) => ({ id, cards: game.players[id].hand.splice(0) }));
      const deck = game.playerDeck.splice(0);
      steps.push(() => {
        game.playerDeck.push(...deck);
        for (const { id, cards } of hands) game.players[id].hand.push(...cards);
      });
      break;
    }
    case "Missed draw":
      game.threatsLeft = 1;
      steps.push(draw, () => drawOneThreatCard(world));
      break;
    case "Split draw":
      steps.push(() => revealFirstPlayerCard(world), draw);
      break;
    case "Combined draw":
      steps.push(draw);
      break;
    case "Escalation":
    case "Escalation incident":
      if (example === "Escalation incident") {
        const city = game.locations[game.threatDeck.at(-1)!.city];
        game.supplies.agents += city.agents - 1;
        city.agents = 1;
      } else {
        // The next space holds a higher number, which sets off the full alarm. The other case only slides the marker.
        game.threatLevelIndex = pack.threatTrack.findIndex((level, i) => pack.threatTrack[i + 1]! > level);
      }
      top("satellite");
      top("escalation");
      steps.push(draw);
      for (const step of ["increase", "add-agents", "intensify"] as const) {
        steps.push(() => advanceEscalationStep(world, { t: "escalation", step, escalationsLeft: 1 }));
      }
      break;
    case "Relapse":
      game.playerCards.relapse = { id: "relapse", kind: "relapse" };
      game.playerDeck.unshift("relapse");
      world.campaign.passports[player.passport!].chronicInfections = 1;
      steps.push(draw);
      break;
    case "Incident":
      game.threatsLeft = 1;
      game.locations[game.threatDeck[0]!.city].agents = 3;
      steps.push(() => drawOneThreatCard(world));
      break;
    case "Outbreak":
      game.threatsLeft = 1;
      game.threatDeck[0] = { id: "infection-paris", kind: "infection", city: "paris", infectionId: "paris", startingIntensity: 1 };
      game.locations.paris.diseaseCubes = game.locations.london.diseaseCubes = 3;
      steps.push(() => drawOneThreatCard(world));
      break;
    case "Disease": {
      const { locations, supplies } = game;
      player.location = game.players[other].location = "leopoldville";
      locations.johannesburg.safehouse = true;
      supplies.safehouses--;
      game.teams["allied-1"]!.city = "johannesburg";
      supplies.diseaseCubes += locations["los-angeles"].diseaseCubes;
      locations["los-angeles"].diseaseCubes = 0;
      for (const [city, cubes, agents] of [["san-francisco", 1, 2], ["sydney", 2, 1], ["johannesburg", 3, 3]] as const) {
        supplies.agents += locations[city].agents - agents;
        locations[city].agents = agents;
        for (let i = 0; i < cubes; i++) resolveDiseaseInfection(world, city);
      }
      const infection = game.threatDiscard.findIndex((card) => card.kind === "infection" && card.city === "johannesburg");
      if (infection < 0) throw new Error("Missing Johannesburg Infection");
      pushThreatTopStratum(game, game.threatDiscard.splice(infection, 1));
      game.threatsLeft = 1;
      check();
      steps.push(() => {
        drawOneThreatCard(world);
        check();
      }, () => {
        move(seat, "johannesburg");
        move(other, "johannesburg");
        check();
      });
      for (let i = 0; i < 3; i++) steps.push(() => {
        const reason = checkAction(world, seat, { a: "treat" });
        if (reason) throw new Error(reason);
        applyAction(world, seat, { a: "treat" });
        check();
      });
      break;
    }
    case "End area":
      for (let i = 0; i < 4; i++) steps.push(() => game.gameEndArea.push(game.threatDiscard.pop()!));
      steps.push(() => game.threatDiscard.push(...game.gameEndArea.splice(0)));
      break;
    case "East Berlin": {
      player.location = game.players[other].location = "east-berlin";
      game.locations["east-berlin"].safehouse = true;
      game.supplies.safehouses--;
      game.teams["soviet-1"]!.city = "east-berlin";
      game.teams["allied-1"]!.city = "washington";
      game.teams["neutral-1"]!.city = "tokyo";
      check();
      steps.push(() => {
        move(seat, "prague");
        game.teams["soviet-1"]!.city = "prague";
        log(game, { t: "team-move", team: "soviet-1", from: "east-berlin", to: "prague", by: "drive-team" });
        check();
      }, () => {
        move(seat, "east-berlin");
        game.locations.washington.safehouse = false;
        game.supplies.safehouses++;
        check();
      });
      break;
    }
    case "Travel":
      game.teams["allied-1"]!.city = "washington";
      steps.push(() => {
        move(seat, "toronto");
        move(other, "atlanta");
        game.teams["allied-1"]!.city = "atlanta";
        log(game, { t: "team-move", team: "allied-1", from: "washington", to: "atlanta", by: "drive-team" });
      }, () => move(seat, "tokyo"));
      break;
    case "Discard":
      steps.push(() => game.playerDiscard.push(...player.hand.splice(0, 2)));
      break;
    case "Exchange":
      steps.push(() => game.players[other].hand.push(player.hand.pop()!), () => game.playerDiscard.push(game.players[other].hand.pop()!));
      break;
  }
  const result: LoadedReplay["frames"] = [{ world: structuredClone(world), moment: null, step: 0, cues: [] }];
  for (const perform of steps) {
    perform();
    const after: World = structuredClone(world);
    result.push({ world: after, moment: null, step: result.length, cues: buildAnimationCues(result.at(-1)!.world, after) });
  }
  if (example === "Missed draw") result.splice(1, 1);
  return result;
}
