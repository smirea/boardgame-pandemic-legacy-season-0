import { createStubBuilderEntry } from "./builders/stub.ts";
import type { CharacterBuilderEntry } from "./types.ts";

/**
 * Registry of all 3D character builder candidates in the `/debug/characters-3d` experiment arena.
 * Each delegate owns `apps/ui/src/lib/characters3d/builders/<id>/` and replaces its stub entry here.
 */
export const CHARACTER_3D_BUILDERS: readonly CharacterBuilderEntry[] = [
  createStubBuilderEntry({
    id: "codex-sol",
    shortName: "Codex 6.2 Sol",
    title: "Codex GPT-6.2 Sol (high)",
    meta: {
      authorLabel: "Codex GPT-6.2 Sol",
      category: "ai-delegate",
      providerDetail: "codex · gpt-6.2-sol · reasoningEffort: high",
      buildDurationSec: null,
      approach: "Pending delegate build",
      riggingSummary: "Pending",
      assetSummary: "Pending",
      notes: ["Awaiting delegate completion in isolated worktree."],
    },
  }),
  createStubBuilderEntry({
    id: "grok-fast",
    shortName: "Grok 4.7 Fast",
    title: "Grok 4.7 (xhigh · fast)",
    meta: {
      authorLabel: "Grok 4.7",
      category: "ai-delegate",
      providerDetail: "cursor · grok-4.7 · reasoning_effort: xhigh · fastMode: true",
      buildDurationSec: null,
      approach: "Pending delegate build",
      riggingSummary: "Pending",
      assetSummary: "Pending",
      notes: ["Awaiting delegate completion in isolated worktree."],
    },
  }),
  createStubBuilderEntry({
    id: "opus-high",
    shortName: "Opus 5.5 High",
    title: "Claude Opus 5.5 (high)",
    meta: {
      authorLabel: "Claude Opus 5.5",
      category: "ai-delegate",
      providerDetail: "claudeAgent · claude-opus-5-5 · effort: high",
      buildDurationSec: null,
      approach: "Pending delegate build",
      riggingSummary: "Pending",
      assetSummary: "Pending",
      notes: ["Awaiting delegate completion in isolated worktree."],
    },
  }),
  createStubBuilderEntry({
    id: "neon-xhigh",
    shortName: "Neon 4 XHigh",
    title: "Gemini 4 Neon (xhigh)",
    meta: {
      authorLabel: "Gemini 4 Neon",
      category: "ai-delegate",
      providerDetail: "antigravity · gemini-4-neon · thought_level: xhigh",
      buildDurationSec: null,
      approach: "Pending delegate build",
      riggingSummary: "Pending",
      assetSummary: "Pending",
      notes: ["Awaiting delegate completion in isolated worktree."],
    },
  }),
];

export function getCharacter3DBuilder(id: string): CharacterBuilderEntry {
  return CHARACTER_3D_BUILDERS.find((entry) => entry.id === id) ?? CHARACTER_3D_BUILDERS[0]!;
}
