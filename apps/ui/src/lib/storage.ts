import { createSvelteLocalStorage } from "@stefan.inc/local-storage/svelte";
import type { AudioMixSettings } from "#lib/audio/contract.ts";

export const {
  LS,
  state: storage,
  ref: storageRef,
} = createSvelteLocalStorage<{
  playerId: string | null;
  name: string;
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
    playerId: null,
    name: "",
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
