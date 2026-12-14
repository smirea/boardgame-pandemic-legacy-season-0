import { expect, test } from "bun:test";
import { pack } from "@repo/game";
import { orders } from "#lib/game/orders.ts";
import { filedDebrief } from "#lib/story/digital.ts";
import { STORY_BEAT_MANIFEST } from "#lib/story/storyManifest.generated.ts";
import { dialogue } from "./dialogue.ts";
import { mechanicIndex, referencedMechanics } from "./mechanics.ts";
import { filePassages, lineKey, ruleTerms } from "./terms.ts";
import { notes } from "./topics.ts";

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

test("Action orders, tutorial topics, and mechanic slips share canonical symbols without false-positive cover/agent matches", () => {
  for (const item of mechanicIndex) {
    expect(item.symbol, item.id).toBe(notes[item.topic].symbol);
  }
  const actionTopics = [
    ["drive", "drive"],
    ["commercial-flight", "flights"],
    ["unrecorded-flight", "unrecorded"],
    ["share-intel", "share"],
    ["neutralize-agent", "agents"],
    ["build-safehouse", "safehouse"],
    ["identify-target-city", "identify"],
    ["assemble-team", "teams"],
    ["drive-team", "teamMove"],
    ["acquire-targets", "objectives"],
    ["treat", "treat"],
    ["disrupt-trial", "trial"],
    ["change-alias", "change"],
    ["spend-action-token", "actionTokens"],
    ["create-checkpoint", "checkpoint"],
    ["get-treatment", "treatment"],
    ["disable-satellite", "disable"],
    ["enter-infiltration", "infiltration"],
    ["infiltrate", "security"],
    ["unlock-hatchway", "unlock"],
  ] as const;
  for (const [action, topic] of actionTopics) {
    expect(orders[action][1], action).toBe(notes[topic].symbol);
  }
  expect(ruleTerms("Choose a Cover Occupation and Deep Cover for Agent Sabik.").map(t => t.topic)).toEqual(["deepCover"]);
  expect(referencedMechanics("Discard your Cover Occupation card at Sabik's safehouse.").map(m => m.id)).toEqual([]);
});
