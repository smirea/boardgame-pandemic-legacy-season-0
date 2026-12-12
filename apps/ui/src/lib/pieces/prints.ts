import { printedSide, type PrintRecord } from "#lib/archive.ts";

const pieces = Object.values(
  import.meta.glob<PrintRecord>(
    "../../../../../docs/game/records/{pearl,sticker,sticker-sheet}/*.json",
    { eager: true, import: "default" },
  ),
);

function print(entry: PrintRecord) {
  const { url, text } = printedSide(entry, "front");
  return { id: entry.id, url, text, label: entry.provenance.note.split(".")[0]! };
}

export type PiecePrint = ReturnType<typeof print>;
export const printGroups = Object.entries(
  Object.groupBy(pieces, (piece) => piece.id.split("/")[0]!),
).map(([family, items]) => {
  const title = { pearl: "PEARL compound", sticker: "Stickers", "sticker-sheet": "Sticker sheets" }[
    family
  ];
  if (!title || !items) throw new Error(`Unknown printed pieces: ${family}`);
  const prints = items.map(print).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  return { title, prints };
});
