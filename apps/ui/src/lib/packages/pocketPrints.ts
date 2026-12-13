import { pack, PASSPORT_COLORS, type DoorId } from "@repo/game";
import { referenceStickers } from "#lib/cards/catalog.ts";
import type { Opening } from "./openings.ts";
import { printedSide, type PrintRecord } from "#lib/archive.ts";

const records = Object.values(import.meta.glob<PrintRecord>(
  "../../../../../docs/game/records/{box,door,tile,pearl}/*.json",
  { eager: true, import: "default" },
));
const byId = new Map(records.map((entry) => [entry.id, entry]));

function record(id: string) {
  const entry = byId.get(id);
  if (!entry) throw new Error(`Missing package print ${id}`);
  return entry;
}

export const entranceCover = printedSide(record("door/47"), "front").url;
export const { url: entranceFace, text: entranceText } = areaPrint(1);

export function areaPrint(number: number) {
  const door = pack.pearlDoors[number];
  if (!door) throw new Error(`Missing PEARL area ${number}`);
  return printedSide(record(door.recordId), "front");
}

export function inserts(id: DoorId) {
  const labels = record(`door/${id}`).edges
    .map(({ targetId }) => printedSide(record(targetId), "front"))
    .filter(({ text }) => !text.includes(`DOOR ${id}`));
  if (!labels.length) throw new Error(`No stickers in pocket ${id}`);
  return labels.map(({ url }) => url);
}

const actionLabels = referenceStickers.map(({ title, text, source }) => {
  const copies = record(`${source.kind}/${source.id}`).edges
    .filter(({ targetId }) => targetId.startsWith("tile/"))
    .map(({ targetId }) => record(targetId))
    .filter(tile => tile.faces.some(face => face.id === "front" &&
      face.transcription.startsWith(title) && !face.transcription.includes("\nRULE ")))
    .map(tile => ({ id: tile.id, src: printedSide(tile, "front").url }));
  if (copies.length !== PASSPORT_COLORS.length || new Set(copies.map(copy => copy.id)).size !== copies.length) {
    throw new Error(`Expected one ${title} sticker per action reference in ${source.id}`);
  }
  return { source, title, text, copies };
});

export function labelsFor(item: Opening) {
  return actionLabels.filter(({ source }) => source.kind === item.kind && source.id === item.id);
}
