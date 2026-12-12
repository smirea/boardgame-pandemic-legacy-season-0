import { CAST_ROSTER, characterPoseFor } from "#lib/characters/cast.ts";
import { voiceManifest } from "#lib/characters/voices.generated.ts";
import { getReadingDisposition, isWrittenReading, normalizeReadingRef } from "./dispositions.ts";
import { getStoryBeat } from "./storyManifest.generated.ts";

export function intelligencePrint(ref: string, text: string) {
  switch (ref) {
    case "operations/77":
      return text + "\n\nFolded weather map of the central and eastern United States. White rings surround the Midwest. Black fronts marked with triangles and semicircles curve through the plains and along the Gulf and Atlantic coasts. A three-row key sits at lower right.";
    case "operations/78":
      return text + "\n\nHand-drawn sketch. From an X outside a corner, one arrow points right to a ladder shape, another down beside a boxed eye. A box with a question mark sits to the right of the eye. Above it are three short bars on a rectangle. Below the eye, three loops with wavy lines cross an edge.";
    case "operations/79":
      return text.replace("4. BOAT NO.\n", "4. BOAT NO.\nBlank\n").replace("\nRECEIVED\n", "\nRound stamp · RECEIVED\n");
    case "operations/80":
      return text + "\n\nFloor plan. A red circle with a diagonal slash marks the upper end of a U-shaped outline, open at the bottom. Two ridged roofs run across the top, one directly above the mark. To the right, a cross marks the bend of an L-shaped building. Five vehicles line up beside a long building at upper left.";
    case "operations/82":
      return text + "\n\nTorn blueprint. Corridors link two rows of rooms. A hole is burned through the middle of three red rooms in the top row. A white cross marks an L above the rightmost one. Below, four red rooms sit beside a green one with a ring stain. The first red room has two rows of four circles.";
    default:
      return text;
  }
}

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
  const pose = characterPoseFor(actor, line.pose, ref);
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
