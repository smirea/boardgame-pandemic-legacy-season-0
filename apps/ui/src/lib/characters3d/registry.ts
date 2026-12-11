import { codexSolBuilder } from "./builders/codex-sol/index.ts";
import { grokFastBuilder } from "./builders/grok-fast/index.ts";
import { neonXhighBuilder } from "./builders/neon-xhigh/index.ts";
import { opusHighBuilder } from "./builders/opus-high/index.ts";
import { ossMakehumanBuilder } from "./builders/oss-makehuman/index.ts";
import { ossQuaterniusBuilder } from "./builders/oss-quaternius/index.ts";
import type { CharacterBuilderEntry } from "./types.ts";

/**
 * Registry of all 3D character builder candidates in the `/debug/characters-3d` experiment arena.
 */
export const CHARACTER_3D_BUILDERS: readonly CharacterBuilderEntry[] = [
  codexSolBuilder,
  grokFastBuilder,
  opusHighBuilder,
  neonXhighBuilder,
  ossMakehumanBuilder,
  ossQuaterniusBuilder,
];

export function getCharacter3DBuilder(id: string): CharacterBuilderEntry {
  return CHARACTER_3D_BUILDERS.find((entry) => entry.id === id) ?? CHARACTER_3D_BUILDERS[0]!;
}
