import { assetStacks, BRIEFCASE_BONUS, BRIEFCASE_STICKERS, pack, type BoxId, type DoorId, type PlayerView } from "@repo/game";
import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
import { assetArt } from "#lib/passports/prints.ts";
import { inserts, labelsFor } from "./pocketPrints.ts";
import { boxPiece, type ParcelPiece } from "./parcelPieces.ts";
import type { PackageTask } from "#lib/game/surfaces.ts";
import {
  BOX_METADATA, contentsOf, DOSSIER_FOLIOS, rulePiece, TRAY_BOX_IDS,
  type BoxSlotState, type PackagePiece,
} from "./packageData.ts";

export const entranceArt = getCardArtUrl("story", "09-01-pearl-false-bottom");

export type Opening = Extract<PackageTask, { kind: "box" | "door" }>;
export type Destruction = Extract<PackageTask, { kind: "destroy" }>;
type Campaign = PlayerView["campaign"];

export function slotState(campaign: Campaign, id: BoxId): BoxSlotState {
  if (id === "0005" && campaign.destroyedBox0005) return "destroyed";
  return campaign.openedBoxes.includes(id) ? "opened" : "sealed";
}

export function disclosed(campaign: Campaign, task: Opening) {
  return task.kind === "box" ? slotState(campaign, task.id) === "opened" : campaign.openedDoors.includes(task.id);
}

export function origin(task: Opening) {
  if (task.kind === "box") return `Box ${task.id}`;
  return task.id === "47" ? "Entrance card 47" : `Pocket ${task.id}`;
}

const stickers = {
  "30": "Counter surveillance", "38": "Exposed cities", "42": "Tunnels",
  "43": "Chronic infection", "46": "Exposed cities",
};

function pocket(id: DoorId): ParcelPiece[] {
  const assets = pack.assets.filter((asset) => asset.unlockedBy === id);
  if (assets.length) return assetStacks(assets.map(asset => asset.id)).map(({ id: asset, count }) => ({
    kind: "sticker", label: count > 1 ? `${count} × ${pack.assetById[asset].name}` : pack.assetById[asset].name,
    mark: id, to: "assets", asset, art: assetArt(asset),
  }));
  const liabilities = pack.liabilities.filter((item) => item.unlockedBy === id);
  if (liabilities.length) return liabilities.map(({ name }) => ({
    kind: "sticker", label: name, mark: id, to: "liabilities",
    sample: { kind: "label", text: name },
  }));
  if (id === "44") {
    const sheet = inserts(id);
    if (sheet.length !== 12) throw new Error("Expected six Control Centers and six Bugs in Pocket 44");
    return [{ kind: "sticker", label: "6 Control Centers · 6 Bugs", mark: id, to: "reserve", stickers: sheet }];
  }
  if (id in stickers) {
    const sheet = inserts(id);
    return [{ kind: "sticker", label: `${sheet.length} × ${stickers[id as keyof typeof stickers]}`, mark: id, to: "reserve", stickers: sheet }];
  }
  switch (id) {
    case "A": case "C": case "F": case "G": case "H": case "J": case "L": case "O": case "S": case "T": case "U":
      return [rulePiece(id)];
    case "14":
      return [{ kind: "briefcase", label: "New Zealand briefcase", mark: id, to: "desk", art: "/art/packages/nz-briefcase.webp" }];
    case "19":
      return [{ kind: "briefcase", label: `Cash & opals · +${BRIEFCASE_BONUS} units`, mark: id, to: "budget", art: "/art/packages/nz-opals-cash.webp" }];
    case "24":
      return [
        { kind: "briefcase", label: "Surveillance equipment", mark: id, to: "desk", art: "/art/packages/nz-smoldering-bugs.webp" },
        { kind: "sticker", label: `${BRIEFCASE_STICKERS} counter surveillance stickers`, mark: id, to: "board", stickers: inserts(id) },
      ];
    case "29": case "40":
      return [{ kind: "sticker", label: id === "29" ? "Disease cubes" : "Contamination", mark: id, to: "board", stickers: [{ symbol: id === "29" ? "medusa" : "contaminated" }] }];
    case "41":
      return [{ kind: "sticker", label: "Records Room overlay", mark: id, to: "records" }];
    case "47":
      return [{ kind: "plan", label: "PEARL entrance", mark: id, to: "entrance", art: entranceArt }];
    default:
      throw new Error(`Missing dossier contents for ${id}`);
  }
}

export function contents(task: Opening): ParcelPiece[] {
  const labels = labelsFor(task).map(({ title, copies }): PackagePiece => ({
    kind: "sticker", label: `${copies.length} × ${title}`, mark: task.id, to: "reference",
  }));
  if (task.kind === "door") return labels.length ? labels : pocket(task.id);
  return contentsOf(task.id).map(piece => boxPiece(task.id, piece)).concat(labels);
}

export const boxes: BoxId[] = [...TRAY_BOX_IDS, "0003"];
export const doors: DoorId[] = [...DOSSIER_FOLIOS.flatMap((folio) => folio.doors.filter((id) => id !== null)), "47"];

for (const id of Object.keys(BOX_METADATA) as BoxId[]) {
  if (!boxes.includes(id) || !pack.boxArchive[id]?.length || !contents({ kind: "box", id }).length) throw new Error(`Missing compartment ${id}`);
}
for (const id of Object.keys(pack.doorArchive) as DoorId[]) {
  if (!doors.includes(id) || !contents({ kind: "door", id }).length) throw new Error(`Missing pocket ${id}`);
}
