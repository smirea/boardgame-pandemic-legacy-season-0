import {
  activeAliasOf,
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
import { presentTransition, saveCampaign } from "#lib/session/presentation.ts";

export function tableFixture(
  milestone: MilestoneId,
  playerCount: 2 | 3 | 4,
  seed: number,
  fullHands: boolean,
): Save {
  const session = createMilestoneScenario(milestone, { playerCount, seed });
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
