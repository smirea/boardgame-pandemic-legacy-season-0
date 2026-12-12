import { CAST_ROSTER } from "#lib/characters/cast.ts";
import { voiceManifest } from "#lib/characters/voices.generated.ts";
import { getReadingDisposition, isWrittenReading, normalizeReadingRef } from "./dispositions.ts";
import { getStoryBeat } from "./storyManifest.generated.ts";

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
  if (isWrittenReading(ref)) {
    if (line.voiceUrl) throw new Error(`Unexpected recording for written reading ${ref}`);
  } else if (line.voiceUrl) {
    const clip = voiceManifest[line.voiceUrl.replace(/^\/voices\//, "").replace(/\.mp3$/, "")];
    if (clip?.src !== line.voiceUrl || clip.speaker !== actor.id) throw new Error(`Wrong recording for ${ref}`);
  } else {
    throw new Error(`Missing recording for ${ref}`);
  }
  const memo = ref === "debrief/123" && index === 0;
  const message = ["debrief/119", "debrief/130", "debrief/138", "debrief/179", "debrief/223", "operations/81"].includes(ref);
  const medium = memo ? "Memorandum · 18 June 1961" : ref === "legacy/11-01" ? "Folded note" :
    message ? "Message" : !line.voiceUrl ? "In writing" : null;
  return { beat, line, actor, pose, medium, memo };
}
