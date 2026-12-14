import { createSvelteLocalStorage } from "@stefan.inc/local-storage/svelte";
import type { AudioMixSettings } from "#lib/audio/contract.ts";
import { initialEditions, type DeckEditions } from "#lib/cards/editions.ts";

export const {
  LS,
  state: storage,
  ref: storageRef,
} = createSvelteLocalStorage<{
  deckEditions: DeckEditions;
  debugDeckEditions: DeckEditions;
  playerId: string | null;
  name: string;
  undo: { saveId: string; entries: unknown[] } | null;
  ballots: { saveId: string; context: string; entries: unknown[] } | null;
  checkpoints: { name: string; save: unknown }[];
  drawings: Record<string, Record<string, unknown[]>>;
  replay: { speed: number; panel: boolean; bubbles: boolean };
  audio: AudioMixSettings | null;
  tutorials: boolean;
  introductions: Record<string, string[]>;
  finaleSeen: string;
}>({
  namespace: "season0",
  getDefaults: () => ({
    deckEditions: initialEditions,
    debugDeckEditions: initialEditions,
    playerId: null,
    name: "",
    undo: null,
    ballots: null,
    checkpoints: [],
    drawings: {},
    replay: { speed: 1, panel: true, bubbles: true },
    audio: null,
    tutorials: true,
    introductions: {},
    finaleSeen: "",
  }),
});

export const DEBUG_ID = LS.debugId;
