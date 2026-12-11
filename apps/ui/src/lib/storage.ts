import { createSvelteLocalStorage } from "@stefan.inc/local-storage/svelte";
import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";
import type { AudioMixSettings } from "#lib/audio/contract.ts";
import type { PassportColor } from "@repo/game";

export const {
  LS,
  state: storage,
  ref: storageRef,
} = createSvelteLocalStorage<{
  playerId: string | null;
  name: string;
  checkpoints: { name: string; save: unknown }[];
  drawings: Record<string, Record<string, unknown[]>>;
  appearances: Record<string, Partial<Record<PassportColor, AgentAppearance>>>;
  travelStamps: Record<string, Partial<Record<PassportColor, string[]>>>;
  replay: { speed: number; panel: boolean; bubbles: boolean };
  audio: AudioMixSettings | null;
  finaleSeen: string;
}>({
  namespace: "season0",
  getDefaults: () => ({
    playerId: null,
    name: "",
    checkpoints: [],
    drawings: {},
    appearances: {},
    travelStamps: {},
    replay: { speed: 1, panel: true, bubbles: true },
    audio: null,
    finaleSeen: "",
  }),
});

export const DEBUG_ID = LS.debugId;
