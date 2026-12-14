import { doubleAgentProgress, type PlayerView } from "@repo/game";
import { createContext } from "svelte";
import { storage } from "#lib/storage.ts";
import { initialEditions, provideEditions, type DeckEditions, type Edition } from "./editions.ts";

const [getDeckSettings, setDeckSettings] = createContext<{
  readonly progress: ReturnType<typeof doubleAgentProgress> | undefined;
  readonly selected: DeckEditions;
  choose: (deck: keyof DeckEditions, edition: Edition) => void;
}>();
export { getDeckSettings };

export function provideDeckSettings(read: () => PlayerView | null | undefined, debug: boolean) {
  const key = debug ? "debugDeckEditions" : "deckEditions";
  const campaign = $derived(read()?.campaign);
  const progress = $derived(campaign && doubleAgentProgress(campaign));
  const unlocked = $derived(progress?.unlocked);
  const selected = $derived.by((): DeckEditions => {
    if (!unlocked) return initialEditions;
    const saved = storage[key];
    return {
      player: saved?.player === "double-agent" ? "double-agent" : "riviera",
      threat: saved?.threat === "double-agent" ? "double-agent" : "riviera",
    };
  });

  provideEditions(() => selected);
  return setDeckSettings({
    get progress() { return progress; },
    get selected() { return selected; },
    choose(deck, edition) {
      if (unlocked) storage[key] = { ...selected, [deck]: edition };
    },
  });
}
