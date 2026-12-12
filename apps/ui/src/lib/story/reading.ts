import type { ReadingEntry } from "@repo/game";
import { CAST_ROSTER } from "#lib/characters/cast.ts";
import { voiceManifest } from "#lib/characters/voices.generated.ts";
import { getReadingDisposition, normalizeReadingRef } from "./dispositions.ts";
import { getStoryBeat } from "./storyManifest.generated.ts";

const writtenOnly = new Set([
  "legacy/11-07", "door/14", "door/19", "door/24",
  "box/0001", "box/0002", "box/0003", "box/0004", "box/0006", "box/0007", "box/0008",
]);

export function storyLine(reference: string, index: number) {
  const ref = normalizeReadingRef(reference);
  const disposition = getReadingDisposition(ref);
  if (disposition === "decoy") throw new Error(`Decoy reading ${ref} cannot enter play`);
  if (disposition === "auto-handled" && index === 0) return null;
  const beat = getStoryBeat(ref);
  const line = beat.dialogue[index];
  if (!line) throw new Error(`Missing line ${index} of ${ref}`);
  const actor = CAST_ROSTER.find((member) => member.id === line.speaker);
  if (!actor) throw new Error(`Unknown speaker for ${ref}`);
  const pose = actor.poses?.find((p) => p.id === line.pose);
  if (actor.id !== "narrator" && !pose) throw new Error(`Missing pose for ${ref} (${actor.id})`);
  if (line.voiceUrl) {
    const clip = voiceManifest[line.voiceUrl.replace(/^\/voices\//, "").replace(/\.mp3$/, "")];
    if (clip?.src !== line.voiceUrl || clip.speaker !== actor.id) throw new Error(`Wrong recording for ${ref}`);
  } else if (!writtenOnly.has(ref)) {
    throw new Error(`Missing recording for ${ref}`);
  }
  const memo = ref === "debrief/123" && index === 0;
  const message = ["debrief/119", "debrief/130", "debrief/138", "debrief/179", "debrief/223", "operations/81"].includes(ref);
  const medium = memo ? "Memorandum · 18 June 1961" : ref === "legacy/11-01" ? "Folded note" :
    message ? "Message" : !line.voiceUrl ? "In writing" : null;
  return { beat, line, actor, pose, medium, memo };
}

export function disclosedText(reading: ReadingEntry, index: number) {
  const ref = normalizeReadingRef(reading.ref);
  const text = reading.text;
  if (ref === "debrief/123") {
    const split = text.indexOf("\n\nSabik enters");
    if (split < 0) throw new Error("Missing D123 memo boundary");
    return index === 0 ? text.slice(0, split) : text.slice(split).trim();
  }
  if (ref === "legacy/sealed-12-02") {
    const sides = text.split("[BACK]\n");
    if (sides.length !== 2) throw new Error("Missing sealed briefing boundary");
    return sides[index]!.replace("[FRONT]\n", "").trim();
  }
  if (ref === "box/0003") {
    // The raw box inventory includes every room behind the still-closed dossier doors.
    const inserts = text.split("\n\n---\n\n").filter((part) => /^(THE COMPOUND|RIGHT NOW|RULE R)\n/.test(part));
    if (!inserts.length) throw new Error("Missing box 0003 inserts");
    return inserts.join("\n\n");
  }
  return text.replace(/^\[(FRONT|BACK)\]\n/gm, "").replaceAll("\n\n---\n\n", "\n\n").trim();
}
