import { pack, PASSPORT_COLORS, type AssetId, type BoxId } from "@repo/game";
import type { MiniatureId, SecurityBox } from "#lib/pieces/inventory.ts";
import { boxPlan } from "#lib/story/boxPlan.ts";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import type { PackagePiece } from "./packageData.ts";

export type Sample =
  | { kind: "miniature"; id: MiniatureId }
  | { kind: "security"; box: SecurityBox }
  | { kind: "seal"; symbol: AnySymbolId }
  | { kind: "label"; text: string; symbol?: AnySymbolId }
  | { kind: "satellite-cards" }
  | { kind: "sealed" };

export type ParcelPiece = PackagePiece & { sample?: Sample; asset?: AssetId };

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
  if (piece.to === "reserve") return { ...piece, sample: { kind: "seal", symbol: "contaminated" } };
  if (piece.to === "passports") {
    const { affiliation } = boxPlan(id);
    const batch = (piece.kind === "pass" ? pack.occupations : pack.specializations).filter(item => item.affiliation === affiliation);
    if (!affiliation || !batch.length) throw new Error(`No passport stickers in ${id}`);
    const count = piece.kind === "pass" ? batch.length : PASSPORT_COLORS.length;
    return { ...piece, label: `${count} × ${piece.label}`, sample: { kind: "label", text: batch[0]!.name, symbol: affiliation } };
  }
  return piece;
}
