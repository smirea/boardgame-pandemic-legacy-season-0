import {
  advanceThroughMonth, createMilestoneScenario, pack, type ReadingEntry, type ReadingKind,
} from "@repo/game";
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
