import {
  createMilestoneScenario,
  handLimit,
  toSave,
  violations,
  type MilestoneId,
  type Save,
} from "@repo/game";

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
        const index = game.playerDeck.findIndex((id) => game.playerCards[id]?.kind === "city");
        if (index < 0) throw new Error("Too few city cards to fill these hands");
        hand.push(...game.playerDeck.splice(index, 1));
      }
    }
  }
  const errors = violations(save.world);
  if (errors.length) throw new Error(errors.join("\n"));
  return save;
}
