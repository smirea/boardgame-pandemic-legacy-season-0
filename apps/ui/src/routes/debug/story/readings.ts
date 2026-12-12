import {
  advanceThroughMonth, createMilestoneScenario, pack, type ReadingEntry, type ReadingKind,
} from "@repo/game";
import { CAST_ROSTER } from "#lib/characters/cast.ts";
import { designedVoices, voiceManifest } from "#lib/characters/voices.generated.ts";
import { READING_DISPOSITIONS, getReadingDisposition } from "#lib/story/dispositions.ts";
import { storyLine } from "#lib/story/reading.ts";

function inventory() {
  const entries = new Map<string, ReadingEntry>();
  function add(kind: ReadingKind, ref: string, title: string, text: string) {
    if (entries.has(ref) || !text.trim()) throw new Error(`Invalid story inventory entry ${ref}`);
    entries.set(ref, { id: entries.size + 1, ref, kind, title, text, month: 0, gameIndex: 0 });
  }

  for (const card of Object.values(pack.legacyArchive)) {
    add("legacy", card.id, `Legacy Card ${card.code}`, `[FRONT]\n${card.front}${card.back ? "\n\n[BACK]\n" + card.back : ""}`);
  }
  for (const card of Object.values(pack.operationsArchive)) {
    add("operations", `operations/${card.number}`, `Operations Card ${card.number}`, card.text);
  }
  for (const entry of Object.values(pack.debriefArchive)) {
    add("debrief", `debrief/${entry.number}`, `Debrief ${entry.number}`, entry.fullText);
  }
  for (const [id, texts] of Object.entries(pack.boxArchive)) add("box", `box/${id}`, `Safe Deposit Box ${id}`, texts.join("\n\n---\n\n"));
  for (const [id, texts] of Object.entries(pack.doorArchive)) add("door", `door/${id}`, `Dossier Door ${id}`, texts.join("\n\n---\n\n"));
  for (const [door, rooms] of Object.entries(Object.groupBy(pack.sites.pearl.rooms, (room) => room.pearlDoor!))) {
    add("room", `pearl/door-${door}`, `PEARL Area ${door}`, rooms!.map((room) => `${room.name.toUpperCase()}\n${room.text}`).join("\n\n"));
  }
  const prologue = createMilestoneScenario("prologue-play");
  advanceThroughMonth(prologue, { forceLose: true });
  for (const entry of prologue.state.world.campaign.readings) {
    if ((entry.kind === "system" || entry.kind === "rule") && !entries.has(entry.ref)) add(entry.kind, entry.ref, entry.title, entry.text);
  }
  for (const ref of Object.keys(READING_DISPOSITIONS)) {
    if (!entries.has(ref)) throw new Error(`Missing reference for ${ref}`);
  }
  return [...entries.values()];
}

export const readings = inventory();
export const catalog = Object.groupBy(readings, (reading) => reading.kind);
export const lines = readings.flatMap((reading) => {
  const disposition = getReadingDisposition(reading.ref);
  if (disposition !== "story") return [];
  return storyLine(reading.ref, 0)!.beat.dialogue.map((_, index) => ({
    reading, index, ...storyLine(reading.ref, index)!,
  }));
});

const spoken = new Set(lines.map(({ line }) => line.voiceUrl));
for (const actor of CAST_ROSTER) {
  for (const beat of actor.beats) {
    if (voiceManifest[beat.id]?.speaker !== actor.id) throw new Error(`Missing recording for ${actor.id}/${beat.id}`);
  }
}

export const extras = Object.entries(voiceManifest).flatMap(([key, clip]) => {
  const member = CAST_ROSTER.find((actor) => actor.id === clip.speaker);
  if (!member || designedVoices[member.id]?.voiceId !== clip.voiceId || clip.src !== `/voices/${key}.mp3` || !clip.bytes) {
    throw new Error(`Invalid voice recording for ${key}`);
  }
  if (spoken.has(clip.src)) return [];
  const beat = member.beats.find((item) => item.id === key);
  if (beat) return [{ key, clip, member, text: beat.line }];
  const slip = catalog.operations?.find((item) => item.ref.replace("/", "-") === key);
  if (!slip || getReadingDisposition(slip.ref) !== "auto-handled" || member.id !== "narrator") {
    throw new Error(`Unclassified voice recording for ${key}`);
  }
  return [{ key, clip, member, text: `Automatic · ${slip.text}` }];
});
