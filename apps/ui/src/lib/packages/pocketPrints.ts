import { PASSPORT_COLORS, type DoorId } from "@repo/game";
import { referenceStickers } from "#lib/cards/catalog.ts";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import type { Opening } from "./openings.ts";
import type { PrintRecord } from "#lib/archive.ts";

const records = Object.values(import.meta.glob<PrintRecord>(
  "../../../../../docs/game/records/{box,door,tile}/*.json",
  { eager: true, import: "default" },
));
const byId = new Map(records.map((entry) => [entry.id, entry]));

function record(id: string) {
  const entry = byId.get(id);
  if (!entry) throw new Error(`Missing package print ${id}`);
  return entry;
}

export type PocketSticker = { symbol: AnySymbolId; intensity?: number; counter?: boolean };

function sticker(id: DoorId, tile: PrintRecord): PocketSticker {
  switch (id) {
    case "24": case "30": return { symbol: "surveillance", counter: true };
    case "38": {
      const intensity = Number(tile.faces[0]?.transcription);
      if (![1, 2, 3].includes(intensity)) throw new Error(`Unknown Exposure intensity on ${tile.id}`);
      return { symbol: "exposed", intensity };
    }
    case "42": return { symbol: "tunnel" };
    case "43": return { symbol: "chronic-infection" };
    case "44": {
      // This pocket contains two unlabelled stock designs, each repeated six times.
      const design = tile.faces[0]?.image;
      if (design && design === record("tile/e2bb5f").faces[0]?.image) return { symbol: "bug" };
      if (design && design === record("tile/f65d19").faces[0]?.image) return { symbol: "control-center" };
      break;
    }
    case "46": return { symbol: "exposed" };
  }
  throw new Error(`Unclassified sticker ${tile.id} from pocket ${id}`);
}

export function inserts(id: DoorId) {
  const labels = record(`door/${id}`).edges
    .map(({ targetId }) => record(targetId))
    .filter(tile => !tile.faces[0]?.transcription.includes(`DOOR ${id}`))
    .map(tile => sticker(id, tile));
  if (!labels.length) throw new Error(`No stickers in pocket ${id}`);
  return labels;
}

const actionLabels = referenceStickers.map(({ title, text, source }) => {
  const copies = record(`${source.kind}/${source.id}`).edges
    .filter(({ targetId }) => targetId.startsWith("tile/"))
    .map(({ targetId }) => record(targetId))
    .filter(tile => tile.faces.some(face => face.id === "front" &&
      face.transcription.startsWith(title) && !face.transcription.includes("\nRULE ")))
    .map(tile => tile.id);
  if (copies.length !== PASSPORT_COLORS.length || new Set(copies).size !== copies.length) {
    throw new Error(`Expected one ${title} sticker per action reference in ${source.id}`);
  }
  return { source, title, text, copies };
});

export function labelsFor(item: Opening) {
  return actionLabels.filter(({ source }) => source.kind === item.kind && source.id === item.id);
}
