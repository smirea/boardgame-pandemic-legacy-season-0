import type { PlayerView } from "@repo/game";
import { getContext, setContext } from "svelte";

export const editions = { riviera: "Riviera Post", "double-agent": "Double Agent" } as const;
export type Edition = keyof typeof editions;
export type DeckEditions = { player: Edition; threat: Edition };
export const initialEditions: DeckEditions = { player: "riviera", threat: "riviera" };

const decks = Symbol("deck editions");
const numbers = Symbol("keypad stickers");

export function provideEditions(read: () => DeckEditions) {
  setContext(decks, read);
}

export function getEditions() {
  return getContext<(() => DeckEditions) | undefined>(decks) ?? (() => initialEditions);
}

export function keypadsIssued(campaign: Pick<PlayerView["campaign"], "openedBoxes">) {
  return campaign.openedBoxes.includes("0006");
}

export function provideKeypads(read: () => boolean) {
  setContext(numbers, read);
}

export function getKeypads() {
  return getContext<(() => boolean) | undefined>(numbers) ?? (() => false);
}
