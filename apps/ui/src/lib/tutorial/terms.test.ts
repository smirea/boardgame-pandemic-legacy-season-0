import { expect, test } from "bun:test";
import { pack } from "@repo/game";
import { filedDebrief } from "#lib/story/digital.ts";
import { STORY_BEAT_MANIFEST } from "#lib/story/storyManifest.generated.ts";
import { dialogue } from "./dialogue.ts";
import { filePassages, lineKey } from "./terms.ts";

test("Searching a filed debrief preserves every speaker’s rule links without changing the text", () => {
  for (const beat of Object.values(STORY_BEAT_MANIFEST)) {
    if (!beat.ref.startsWith("debrief/")) continue;
    const entry = pack.debriefArchive[Number(beat.ref.slice("debrief/".length))]!;
    const text = filedDebrief({ ref: beat.ref, kind: "debrief", text: entry.fullText, title: "", month: 0, gameIndex: 0, id: entry.number });
    const cues = beat.dialogue.flatMap((_, line) => dialogue[lineKey(beat.ref, line)]!);
    const parts = filePassages(text, [beat.ref], text.slice(0, 5).toLowerCase());
    expect(parts.map(part => part.text).join(""), beat.ref).toBe(text);
    expect(parts.filter(part => part.quoted).flatMap(part => part.annotations?.map(t => t.mention) ?? []), beat.ref).toEqual(cues);
  }
});
