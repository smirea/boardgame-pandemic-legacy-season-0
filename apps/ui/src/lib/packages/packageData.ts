import { BOX_GRANTS, pack } from "@repo/game";
import type { BoxId, DoorId, RuleId } from "@repo/game";
import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
import { makeCanvas, paperGrain } from "#lib/board/paint.ts";
import { SITE_LAYOUTS } from "./blueprints.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type BoxSlotState = "sealed" | "opened" | "destroyed";

export const TRAY_BOX_IDS: readonly BoxId[] = ["0001", "0002", "0004", "0005", "0006", "0007", "0008"];

export const DESTINATIONS = {
  reserve: "Reserve",
  supply: "Supply",
  passports: "Passports",
  manual: "Field manual",
  reference: "Reference cards",
  board: "Board",
  incidents: "Incident tokens",
  playerDeck: "Player deck · setup",
  legacyDeck: "Legacy deck",
  novosibirsk: "Lake Baikal",
  "mexico-city": "Mexico City",
  budget: "Spend Budget",
  desk: "Table",
  assets: "Assets",
  liabilities: "Liabilities",
  records: "Records Room",
  entrance: "Novosibirsk",
} as const;
export type Destination = keyof typeof DESTINATIONS;
export type PackagePiece = {
  kind: "cubes" | "book" | "pass" | "deck" | "chit" | "plan" | "satellite" | "barrier" | "sticker" | "briefcase";
  label: string;
  mark: string;
  to: Destination;
  art?: string;
  stickers?: string[];
};

const supply = pack.supplies;
export const BOX_METADATA = {
  "0001": {
    title: "The trials",
    contents: [
      { kind: "sticker", mark: "+", label: "Treat · Allied aliases", to: "passports" },
      { kind: "sticker", mark: "×", label: `${supply.contaminationStickers} contamination seals`, to: "reserve" },
      { kind: "sticker", mark: "!", label: "Outbreak faces", to: "incidents" },
      { kind: "sticker", mark: "B", label: "Infection discard", to: "board" },
    ],
  },
  "0002": {
    title: "Belly of the beast",
    contents: [
      { kind: "pass", mark: "III", label: "Soviet cover occupations", to: "passports" },
      { kind: "sticker", mark: "III", label: "Deep Cover", to: "passports" },
    ],
  },
  "0003": {
    title: "The compound",
    contents: [
      { kind: "plan", mark: "47", label: "PEARL dossier", to: "novosibirsk", art: getCardArtUrl("story", "09-01-pearl-false-bottom") },
      { kind: "chit", mark: "?", label: `${pack.box0003Tokens.length} security tokens`, to: "supply" },
    ],
  },
  "0004": {
    title: "On the run",
    contents: [
      { kind: "chit", mark: "!", label: `${supply.pursuitTokens} pursuit tokens`, to: "supply" },
      { kind: "barrier", mark: "X", label: `${supply.checkpointTokens} checkpoints`, to: "supply" },
      { kind: "sticker", mark: "X", label: "Pursuit after escalation", to: "board" },
      { kind: "sticker", mark: "X", label: "Checkpoints", to: "board" },
      { kind: "sticker", mark: "N", label: "Create checkpoint", to: "reference" },
    ],
  },
  "0005": {
    title: "Change of allegiance",
    contents: [{ kind: "deck", mark: "Z", label: `${pack.sealedLegacyOrder.length} sealed cards`, to: "legacyDeck" }],
  },
  "0006": {
    title: "Infiltration",
    contents: [
      { kind: "plan", mark: "70", label: "Safehouse · Operations 70–71", to: "mexico-city" },
      { kind: "chit", mark: "?", label: `${pack.box0006Tokens.length} security tokens`, to: "supply" },
      { kind: "sticker", mark: "P", label: "Enter / exit site", to: "reference" },
      { kind: "sticker", mark: "Q", label: "Infiltrate", to: "reference" },
    ],
  },
  "0007": {
    title: "A second alias",
    contents: [
      { kind: "pass", mark: "II", label: "Neutral cover occupations", to: "passports" },
      { kind: "sticker", mark: "II", label: "Transport Crew", to: "passports" },
      { kind: "chit", mark: "+", label: `${supply.actionTokens} action tokens`, to: "supply" },
      { kind: "sticker", mark: "M", label: "Change alias", to: "reference" },
    ],
  },
  "0008": {
    title: "A watchful sky",
    contents: [
      { kind: "satellite", mark: "S", label: `${supply.satellites} satellites`, to: "supply" },
      { kind: "deck", mark: "S", label: `${pack.satellites.length} satellite cards`, to: "playerDeck", art: getCardArtUrl("special", "satellite") },
    ],
  },
} satisfies Record<BoxId, { title: string; contents: PackagePiece[] }>;

export function rulePiece(mark: RuleId): PackagePiece {
  const { page, title } = pack.ruleByLetter[mark];
  return { kind: "book", mark, label: `${title} · p. ${page}`, to: "manual" };
}

export function contentsOf(id: BoxId): PackagePiece[] {
  const { cubes, rules } = BOX_GRANTS[id];
  const pieces: PackagePiece[] = [...BOX_METADATA[id].contents];
  if (cubes) pieces.push({ kind: "cubes", mark: String(cubes), label: `${cubes} disease cubes`, to: "supply" });
  return pieces.concat(rules.map(rulePiece));
}

export type DossierFolioId = "folio-1" | "folio-2" | "folio-3";

// Authentic 3-column physical Dossier Folio layouts matching printed `dossier/1`, `dossier/2`, `dossier/3`
export const DOSSIER_FOLIOS: readonly { id: DossierFolioId; label: string; doors: readonly (DoorId | null)[] }[] = [
  {
    id: "folio-1",
    label: "Dossier I · 11–20 & A, C, F, G",
    doors: ["15", "20", "G", "14", "19", "F", "13", "18", "C", "12", "17", "A", "11", "16", null],
  },
  {
    id: "folio-2",
    label: "Dossier II · 21–30 & H, L, O, S",
    doors: ["25", "30", "S", "24", "29", "O", "23", "28", "L", "22", "27", "H", "21", "26", null],
  },
  {
    id: "folio-3",
    label: "Dossier III · 35–44, 46 & J, T, U",
    doors: ["39", "44", "46", "38", "43", "J", "37", "42", "U", "36", "41", null, "35", "40", "T"],
  },
];

// Only Door 14 carries a printed trigger cue on the sealed manila dossier face
export const DOOR_PRINTED_CUE: Partial<Record<DoorId, string>> = {
  "14": "OPEN IF FUNDING > 10",
};

/**
 * Paints an authentic weathered olive-khaki Safe Deposit Box matching the archived scan (`ce37bf0c...jpg`):
 * bent brass wire clasp at top center, chalky white inner box frame, mustard-yellow stenciled `0001..0008`,
 * semicircular thumb-notch, and offset crimson `CRUSHED` stamp when destroyed unopened.
 */
export function paintSafeDepositBox(palette: Palette, id: BoxId, state: BoxSlotState): HTMLCanvasElement {
  const w = 160;
  const h = 114;
  const { canvas, context: paint } = makeCanvas(w, h, 2);

  // Weathered olive-khaki metal safe box body
  paint.fillStyle = palette.deskWood;
  paint.fillRect(0, 0, w, h);
  paint.fillStyle = palette.manilaDeep;
  paint.globalAlpha = state === "opened" ? 0.24 : 0.38;
  paint.fillRect(0, 0, w, h);
  paint.fillStyle = palette.ocean;
  paint.globalAlpha = state === "opened" ? 0.14 : 0.22;
  paint.fillRect(0, 0, w, h);
  paint.globalAlpha = 1;
  paperGrain(paint, w, h, Number(id) * 31, 0.26);

  // Top rolled metal lid seam
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2.2;
  paint.strokeRect(2, 2, w - 4, h - 4);
  paint.beginPath();
  paint.moveTo(4, 15);
  paint.lineTo(w - 4, 15);
  paint.stroke();

  // Bent brass wire latch clasp at top center (matching scan `ce37bf0c...jpg`!)
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 2.2;
  paint.beginPath();
  paint.moveTo(w / 2 - 12, 16);
  paint.lineTo(w / 2 + 12, 16);
  paint.moveTo(w / 2 - 5, 16);
  paint.lineTo(w / 2 - 5, 29);
  paint.arc(w / 2, 29, 5, Math.PI, 0, true);
  paint.lineTo(w / 2 + 5, 16);
  paint.stroke();

  // Chalky white stenciled inner rectangle with bottom semicircular thumb-notch
  const rx = 20;
  const ry = 36;
  const rw = w - 40;
  const rh = 52;
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = state === "opened" ? 0.45 : 0.82;
  paint.lineWidth = 1.8;
  paint.beginPath();
  paint.moveTo(rx, ry);
  paint.lineTo(rx + rw, ry);
  paint.lineTo(rx + rw, ry + rh);
  paint.lineTo(w / 2 + 10, ry + rh);
  paint.arc(w / 2, ry + rh, 10, 0, Math.PI, true);
  paint.lineTo(rx, ry + rh);
  paint.closePath();
  paint.stroke();
  paint.globalAlpha = 1;

  // Mustard-yellow stenciled Safe Deposit number (`0001..0008` matching scan!)
  paint.fillStyle = state === "opened" ? palette.manila : palette.attention;
  paint.globalAlpha = state === "opened" ? 0.55 : 0.96;
  paint.textAlign = "center";
  paint.font = `800 34px ${palette.font.display}`;
  paint.fillText(id, w / 2, 74);
  paint.globalAlpha = 1;

  if (state === "sealed") {
    paint.save();
    paint.translate(w - 24, 18);
    paint.rotate(0.45);
    paint.fillStyle = palette.stamp;
    paint.fillRect(-26, -6.5, 52, 13);
    paint.fillStyle = palette.margin;
    paint.font = `700 7.5px ${palette.font.typewriter}`;
    paint.fillText("SEALED", 0, 2.5);
    paint.restore();
  } else if (state === "opened") {
    paint.fillStyle = palette.manila;
    paint.font = `700 8.5px ${palette.font.typewriter}`;
    paint.fillText("UNSEALED · EMPTY", w / 2, 104);
  } else {
    // Diagonal crush creases + cleanly offset lower-right stamp (NEVER overlapping `0005`!)
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 2;
    paint.beginPath();
    paint.moveTo(10, 18);
    paint.lineTo(w - 14, h - 10);
    paint.moveTo(w - 16, 22);
    paint.lineTo(18, h - 12);
    paint.stroke();

    paint.save();
    paint.translate(w - 42, h - 16);
    paint.rotate(-0.12);
    paint.fillStyle = palette.stamp;
    paint.fillRect(-36, -9, 72, 18);
    paint.fillStyle = palette.margin;
    paint.font = `800 10px ${palette.font.display}`;
    paint.fillText("CRUSHED", 0, 3.5);
    paint.restore();
  }

  return canvas;
}

/**
 * Paints the corrugated cardboard false bottom tearing open to reveal the REAL PEARL Compound
 * architectural blueprint derived directly from `SITE_LAYOUTS["pearl-compound"]` (zero colliding lines/labels!).
 */
export function paintCompoundPlan(palette: Palette): HTMLCanvasElement {
  const w = 440;
  const h = 250;
  const { canvas, context: paint } = makeCanvas(w, h, 2);

  // Authentic cyan PEARL Compound architectural blueprint from `blueprintLayout.ts`
  paint.fillStyle = palette.blueprintSurface;
  paint.fillRect(0, 0, w, h);
  paint.strokeStyle = palette.blueprint;
  paint.globalAlpha = 0.22;
  paint.lineWidth = 1;
  for (let x = 14; x < w; x += 22) {
    paint.beginPath();
    paint.moveTo(x, 0);
    paint.lineTo(x, h);
    paint.stroke();
  }
  for (let y = 14; y < h; y += 22) {
    paint.beginPath();
    paint.moveTo(0, y);
    paint.lineTo(w, y);
    paint.stroke();
  }
  paint.globalAlpha = 1;

  // Header band reserved cleanly above all room schematics so ZERO border lines cross text!
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.55;
  paint.fillRect(14, 12, w - 28, 34);
  paint.globalAlpha = 1;
  paint.strokeStyle = palette.margin;
  paint.lineWidth = 1.4;
  paint.strokeRect(14, 12, w - 28, 34);
  paint.fillStyle = palette.margin;
  paint.textAlign = "left";
  paint.font = `800 15px ${palette.font.display}`;
  paint.fillText("PEARL   /   LAKE BAIKAL", 24, 34);
  paint.textAlign = "right";
  paint.font = `700 9.5px ${palette.font.typewriter}`;
  paint.fillText("47", w - 24, 33);

  // Plot real room boxes from `SITE_LAYOUTS.pearl` inside `[22..w-22, 56..h-16]`
  const pearl = SITE_LAYOUTS.pearl;
  const scaleX = (w - 44) / pearl.viewW;
  const scaleY = (h - 74) / pearl.viewH;
  const offX = 22;
  const offY = 56;
  const siteDef = pack.sites.pearl;
  const roomById = Object.fromEntries(siteDef.rooms.map((r) => [r.id, r]));

  for (const box of pearl.rooms) {
    const rx = offX + box.x * scaleX;
    const ry = offY + box.y * scaleY;
    const rw = box.w * scaleX;
    const rh = box.h * scaleY;
    paint.fillStyle = box.objective ? palette.attention : palette.blueprint;
    paint.globalAlpha = box.objective ? 0.24 : 0.14;
    paint.fillRect(rx, ry, rw, rh);
    paint.globalAlpha = 1;
    paint.strokeStyle = box.objective ? palette.attention : palette.margin;
    paint.lineWidth = box.objective ? 1.7 : 1.25;
    paint.strokeRect(rx, ry, rw, rh);
    const label = roomById[box.id]?.name ?? box.id;
    paint.fillStyle = palette.margin;
    paint.textAlign = "center";
    paint.font = `700 6.5px ${palette.font.typewriter}`;
    paint.fillText(label.split(" ")[0]!.toUpperCase(), rx + rw / 2, ry + rh / 2 + 2.5);
  }

  return canvas;
}
