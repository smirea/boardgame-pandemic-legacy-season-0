import { pack, type DoorId } from "@repo/game";
import { printedSide, type PrintRecord } from "#lib/archive.ts";

const records = Object.values(import.meta.glob<PrintRecord>(
  "../../../../../docs/game/records/{door,tile,pearl}/*.json",
  { eager: true, import: "default" },
));
const byId = new Map(records.map((entry) => [entry.id, entry]));

function record(id: string) {
  const entry = byId.get(id);
  if (!entry) throw new Error(`Missing package print ${id}`);
  return entry;
}

export const entranceCover = printedSide(record("door/47"), "front").url;
export const entranceFace = printedSide(record(pack.pearlDoors[1]!.recordId), "front").url;

export function inserts(id: DoorId) {
  const labels = record(`door/${id}`).edges
    .map(({ targetId }) => printedSide(record(targetId), "front"))
    .filter(({ text }) => !text.includes(`DOOR ${id}`));
  if (!labels.length) throw new Error(`No stickers in pocket ${id}`);
  return labels.map(({ url }) => url);
}
