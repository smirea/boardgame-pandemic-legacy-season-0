import { expect, test } from "bun:test";
import { pack } from "@repo/game";
import { STORY_BEAT_MANIFEST } from "#lib/story/storyManifest.generated.ts";
import { dialogue } from "./dialogue.ts";
import { filePassages, lineKey } from "./terms.ts";

test("Searching a filed debrief preserves every speaker’s rule links without changing the text", () => {
  for (const beat of Object.values(STORY_BEAT_MANIFEST)) {
    if (!beat.ref.startsWith("debrief/")) continue;
    const { flavor } = pack.debriefArchive[Number(beat.ref.slice("debrief/".length))]!;
    const cues = beat.dialogue.flatMap((_, line) => dialogue[lineKey(beat.ref, line)]!);
    const parts = filePassages(flavor, [beat.ref], flavor.slice(0, 5).toLowerCase());
    expect(parts.map(part => part.text).join(""), beat.ref).toBe(flavor);
    expect(parts.flatMap(part => part.annotations?.map(t => t.mention) ?? []), beat.ref).toEqual(cues);
  }
});
