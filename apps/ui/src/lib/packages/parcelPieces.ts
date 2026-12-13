import { pack, PASSPORT_COLORS, type AssetId, type BoxId, type DoorId } from "@repo/game";
import type { MiniatureId, SecurityBox } from "#lib/pieces/inventory.ts";
import { printGroups } from "#lib/pieces/prints.ts";
import { boxPlan } from "#lib/story/boxPlan.ts";
import type { PackagePiece } from "./packageData.ts";

export type Sample =
  | { kind: "miniature"; id: MiniatureId }
  | { kind: "security"; box: SecurityBox }
  | { kind: "strip" | "disc"; src: string }
  | { kind: "satellite-cards" }
  | { kind: "sealed" };

export type ParcelPiece = PackagePiece & { sample?: Sample; asset?: AssetId };

export function parcelPrint(source: `Box ${BoxId}` | `Door ${DoorId}`, name: string) {
  const title = name.split(" (")[0]!.toUpperCase();
  const print = printGroups.find(group => group.title === source)?.prints.find(piece => piece.label.toUpperCase() === title);
  if (!print) throw new Error(`Missing ${source} print for ${name}`);
  return print.url;
}

export function boxPiece(id: BoxId, piece: PackagePiece): ParcelPiece {
  const miniature = (name: MiniatureId): ParcelPiece => ({ ...piece, sample: { kind: "miniature", id: name } });
  switch (piece.kind) {
    case "satellite": return miniature("satellite");
    case "barrier": return miniature("checkpoint");
    case "cubes": return miniature("cube");
    case "chit":
      if (id === "0003" || id === "0006") return { ...piece, sample: { kind: "security", box: id } };
      if (id === "0004") return miniature("pursuit");
      if (id === "0007") return miniature("action");
      throw new Error(`Unknown token in ${id}`);
    case "deck":
      if (piece.to === "legacyDeck") return { ...piece, sample: { kind: "sealed" } };
      if (piece.to === "playerDeck") return { ...piece, sample: { kind: "satellite-cards" } };
      throw new Error(`Unknown deck in ${id}`);
  }
  if (piece.to === "novosibirsk") return { ...piece, to: "desk" };
  if (piece.to === "incidents") {
    return { ...miniature("outbreak"), label: `${pack.supplies.incidentOutbreakTokens} outbreak faces` };
  }
  if (piece.to === "reserve") {
    return { ...piece, sample: { kind: "disc", src: parcelPrint(`Box ${id}`, "Contamination") } };
  }
  if (piece.to === "passports") {
    const { affiliation } = boxPlan(id);
    const batch = (piece.kind === "pass" ? pack.occupations : pack.specializations).filter(item => item.affiliation === affiliation);
    if (!batch.length) throw new Error(`No passport stickers in ${id}`);
    const count = piece.kind === "pass" ? batch.length : PASSPORT_COLORS.length;
    return { ...piece, label: `${count} × ${piece.label}`, sample: { kind: "strip", src: parcelPrint(`Box ${id}`, batch[0]!.name) } };
  }
  return piece;
}
