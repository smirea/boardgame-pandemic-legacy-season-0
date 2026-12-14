import {
  activeAliasOf,
  booklet,
  pack,
  createMilestoneScenario,
  endGameNow,
  scratchOneCoverNow,
  stackForPhase,
  handLimit,
  removePlayerDeckCard,
  toSave,
  violations,
  type MilestoneId,
  type Save,
} from "@repo/game";
import type { PlaytestScenario } from "@repo/game/playtest";
import { presentTransition, saveCampaign } from "#lib/session/presentation.ts";

export function tableFixture(
  start: MilestoneId | PlaytestScenario,
  playerCount: 2 | 3 | 4,
  seed: number,
  fullHands: boolean,
): Save {
  if (!Number.isSafeInteger(seed) || seed < 0) throw new Error("Enter a non-negative integer seed.");
  if (typeof start !== "string") {
    const players = Array.from({ length: playerCount }, (_, index) => ({
      id: `p${index + 1}`, name: `Agent ${index + 1}`,
    }));
    return toSave(start.build(seed, players));
  }
  const session = createMilestoneScenario(start, { playerCount, seed });
  const save = toSave(session);
  const { game } = save.world;
  if (fullHands && game) {
    for (const seat of game.seats) {
      const hand = game.players[seat].hand;
      while (hand.length < handLimit(save.world, seat)) {
        const card = game.playerDeck.find((id) => game.playerCards[id]?.kind === "city");
        if (!card || !removePlayerDeckCard(game, card)) throw new Error("Too few city cards to fill these hands");
        hand.push(card);
      }
    }
  }
  const errors = violations(save.world);
  if (errors.length) throw new Error(errors.join("\n"));
  return save;
}

export function coverFixture(save: Save, burn: boolean) {
  const before = structuredClone(save.world);
  const seat = before.game?.active;
  const alias = seat && activeAliasOf(before, seat);
  if (!seat || !alias || alias.burned) throw new Error("Stage a turn with an issued passport to scratch cover.");
  if (burn) {
    const index = alias.coverTrack.indexOf("burned");
    if (index < 0) throw new Error("This alias has no burn mark.");
    alias.coverScratched = index;
  }
  const after = structuredClone(before);
  scratchOneCoverNow(after, seat, "Surveillance");
  const errors = violations(after);
  if (errors.length) throw new Error(errors.join("\n"));
  return saveCampaign(after, presentTransition(before, after));
}

export function endFixture(save: Save, completed: "none" | "some" | "all") {
  const { world } = structuredClone(save);
  const { game } = world;
  if (!game || game.outcome || !game.objectives.length) throw new Error("Choose a turn with active objectives.");
  for (const [i, objective] of game.objectives.entries()) {
    if (completed === "all" || (completed === "some" && i === 0)) objective.status = "completed";
  }
  endGameNow(world, completed === "all" ? "All objectives have been completed or failed" : "Player deck exhausted");
  world.stack = stackForPhase("over");
  const errors = violations(world);
  if (errors.length) throw new Error(errors.join("\n"));
  return toSave({ world, undo: [] });
}

export function undoFixture(playerCount: 2 | 3 | 4) {
  const save = tableFixture("march-medusa", playerCount, 42, false);
  const { campaign, game, table } = save.world;
  const active = table.seats.find(s => s.seat === game?.active);
  if (!game || !active) throw new Error("Undo rehearsal needs an active operative.");
  campaign.rules.push("J");
  campaign.cities["new-york"].contaminated = true;
  game.supplies.symptoms = ["Lack of Coordination", "Memory Loss"];
  return { save, player: active.player };
}

export function doubleAgentFixture(qualified: boolean, split = false) {
  const save = tableFixture("january-play", 3, 42, false);
  const { campaign, game } = save.world;
  const player = game?.players[game.active];
  if (!player?.passport || !player.activeAlias) throw new Error("Expected an issued passport.");
  player.location = "washington";
  const book = booklet(campaign.wardrobe, { color: player.passport, affiliation: player.activeAlias });
  if (split) {
    const second = campaign.seating.find(seat => seat.passport && seat.passport !== player.passport);
    if (!second?.passport) throw new Error("Expected another issued passport.");
    booklet(campaign.wardrobe, { color: second.passport, affiliation: player.activeAlias }).stamps = pack.cities
      .filter(city => city.region === "europe")
      .map(({ id }) => ({ city: id, month: campaign.month, attempt: campaign.attempt }));
  }
  book.stamps = pack.cities.filter(city => (!split || city.region !== "europe") && (qualified || city.id !== "atlanta"))
    .map(({ id }) => ({ city: id, month: campaign.month, attempt: campaign.attempt }));
  return save;
}
