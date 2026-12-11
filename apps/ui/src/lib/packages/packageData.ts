import { pack } from "@repo/game";
import type { BoxId, DoorId } from "@repo/game";
import { makeCanvas, paperGrain } from "#lib/board/paint.ts";
import { SITE_LAYOUTS } from "#lib/infiltration/blueprintLayout.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type BoxSlotState = "sealed" | "opened" | "destroyed";

export type SafeDepositBoxMeta = {
  id: BoxId;
  month: string;
  title: string;
  inFalseBottom?: boolean;
  summary: string;
  emergeItems: readonly { label: string; destination: string }[];
};

export const TRAY_BOX_IDS: readonly BoxId[] = ["0001", "0002", "0004", "0005", "0006", "0007", "0008"];

export const BOX_METADATA: Record<BoxId, SafeDepositBoxMeta> = {
  "0001": {
    id: "0001",
    month: "MARCH 1962",
    title: "Project MEDUSA · Biohazard Supply",
    summary: "Opens the plague chapter: 6 translucent Disease cubes, Treat specializations, Contamination stickers, and Rules Y–BB.",
    emergeItems: [
      { label: "6 MEDUSA Disease Cubes", destination: "Board Reserve Pool" },
      { label: "Allied Specializations (Treat)", destination: "Allied Passport Spread" },
      { label: "Rule Stickers Y, Z, AA, BB", destination: "Field Manual N4245.3" },
    ],
  },
  "0002": {
    id: "0002",
    month: "AUGUST 1962",
    title: "Soviet Diplomatic Passports",
    summary: "Drops a crimson gold-foiled Soviet Passport onto every seat's stack so agents can operate deep behind the Iron Curtain.",
    emergeItems: [
      { label: "4 Soviet Leather Passports", destination: "Desk Edge Passport Stack" },
      { label: "Soviet Cover Occupations", destination: "Passport Forge Workbench" },
      { label: "Soviet Alias Track & Visas", destination: "Safehouse Change Alias" },
    ],
  },
  "0003": {
    id: "0003",
    month: "SEPTEMBER · FALSE BOTTOM",
    title: "PEARL Compound · Lake Baikal",
    inFalseBottom: true,
    summary: "Hidden beneath the tray insert since January: lift the tray and pry the loose seam to unfold the 17-room PEARL facility blueprint.",
    emergeItems: [
      { label: "PEARL Facility Architectural Blueprint", destination: "Lake Baikal · Novosibirsk" },
      { label: "18 Classified Security Tokens", destination: "Compound Security Corridors" },
      { label: "Field Directive R (Multi-Symbol)", destination: "Field Manual No. N4245.3" },
    ],
  },
  "0004": {
    id: "0004",
    month: "MAY 1962",
    title: "Pursuit & Border Checkpoints",
    summary: "Issued by Dr. Helen Morris after Cooper's disappearance: Soviet Pursuit trails and physical Checkpoint roadblocks.",
    emergeItems: [
      { label: "Pursuit Tokens & Trails", destination: "Escalation Track (Rule X)" },
      { label: "Border Checkpoint Tiles", destination: "Soviet Corridor Cities" },
      { label: "Dr. Morris Operations Directives", destination: "Operations Rail" },
    ],
  },
  "0005": {
    id: "0005",
    month: "NOVEMBER · GREAT SCHISM",
    title: "Sabik's Sealed Alternate Legacy Deck",
    summary: "Opened only if the table accepts Sabik's offer (Ops 76). On the CIA branch, players crush Box 0005 unopened.",
    emergeItems: [
      { label: "16-Card Alternate Legacy Deck", destination: "Replaces CIA Legacy Deck" },
      { label: "Langley HQ Blueprint (Ops 74–75)", destination: "Washington Infiltration" },
      { label: "Unopened Crush Seal (CIA Branch)", destination: "Permanently Destroyed" },
    ],
  },
  "0006": {
    id: "0006",
    month: "JUNE 1962",
    title: "Covert Infiltration Sites",
    summary: "Unlocks cyan architectural blueprints, facedown Security tokens, and Sabik's compact Safehouse in Mexico City.",
    emergeItems: [
      { label: "Sabik's Safehouse (Ops 70–71)", destination: "Mexico City Blueprint" },
      { label: "16 Facedown Security Tokens", destination: "Infiltration Wall Pool" },
      { label: "Infiltration Rule Stickers", destination: "Field Manual Slots L–P" },
    ],
  },
  "0007": {
    id: "0007",
    month: "APRIL 1962 · SHOWSTOPPER",
    title: "Neutral Passports & Action Tokens",
    summary: "Shatters the single-character assumption: drops a slate-blue Neutral Passport beside each agent's worn Allied booklet.",
    emergeItems: [
      { label: "4 Neutral Leather Passports", destination: "Desk Edge Passport Stack" },
      { label: "Brass Action Tokens", destination: "Tabletop Supply Pool" },
      { label: "Change Alias Safehouse Action", destination: "Safehouse Actions" },
    ],
  },
  "0008": {
    id: "0008",
    month: "JULY 1962",
    title: "Soviet Reconnaissance Satellites",
    summary: "Launches orbital Soviet Satellites casting region-wide +1 Surveillance across entire continents.",
    emergeItems: [
      { label: "6 Orbital Satellite Miniatures", destination: "Regional Orbit Reserve" },
      { label: "6 Satellite Launch Cards", destination: "Shuffled into Player Deck" },
      { label: "Rule Sticker W (Resolve First)", destination: "Field Manual Slot W" },
    ],
  },
};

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
export function paintFalseBottomReveal(palette: Palette, tearProgress: number): HTMLCanvasElement {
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
  paint.fillText("BOX 0003 · PEARL COMPOUND (LAKE BAIKAL)", 24, 34);
  paint.textAlign = "right";
  paint.font = `700 9.5px ${palette.font.typewriter}`;
  paint.fillText("14 DOORS · 17 ROOMS", w - 24, 33);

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

  // Torn corrugated cardboard flaps peeling apart horizontally as user drags across the seam
  const gap = tearProgress * (w * 0.52);
  const drawFlap = (side: -1 | 1) => {
    paint.save();
    const edgeX = side === -1 ? w / 2 - gap : w / 2 + gap;
    paint.beginPath();
    if (side === -1) {
      paint.moveTo(0, 0);
      paint.lineTo(edgeX, 0);
      for (let y = 0; y <= h; y += 14) {
        paint.lineTo(edgeX + Math.sin(y * 0.43) * 8 - (tearProgress > 0.04 ? 4 : 0), y);
      }
      paint.lineTo(edgeX + Math.sin(h * 0.43) * 8 - (tearProgress > 0.04 ? 4 : 0), h);
      paint.lineTo(0, h);
    } else {
      paint.moveTo(w, 0);
      paint.lineTo(edgeX, 0);
      for (let y = 0; y <= h; y += 14) {
        paint.lineTo(edgeX + Math.sin(y * 0.43) * 8 + (tearProgress > 0.04 ? 4 : 0), y);
      }
      paint.lineTo(edgeX + Math.sin(h * 0.43) * 8 + (tearProgress > 0.04 ? 4 : 0), h);
      paint.lineTo(w, h);
    }
    paint.closePath();
    paint.fillStyle = palette.deskWood;
    paint.fill();
    paint.fillStyle = palette.manilaDeep;
    paint.globalAlpha = 0.32;
    paint.fill();
    paint.globalAlpha = 1;
    paint.save();
    paint.clip();
    paperGrain(paint, w, h, side === -1 ? 103 : 207, 0.2);
    paint.restore();
    paint.strokeStyle = palette.manila;
    paint.lineWidth = 2.2;
    paint.stroke();
    paint.restore();
  };

  if (tearProgress < 0.96) {
    drawFlap(-1);
    drawFlap(1);
    if (tearProgress < 0.14) {
      paint.fillStyle = palette.ink;
      paint.globalAlpha = 0.72;
      paint.fillRect(62, h / 2 - 16, w - 124, 32);
      paint.globalAlpha = 1;
      paint.strokeStyle = palette.attention;
      paint.lineWidth = 1.4;
      paint.strokeRect(62, h / 2 - 16, w - 124, 32);
      paint.fillStyle = palette.attention;
      paint.textAlign = "center";
      paint.font = `700 11px ${palette.font.typewriter}`;
      paint.fillText("DRAG ACROSS LOOSE CARDBOARD SEAM TO PRY OPEN", w / 2, h / 2 + 4);
    }
  }

  return canvas;
}
