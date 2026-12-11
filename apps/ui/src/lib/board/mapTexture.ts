import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import {
  CITY_POS,
  CITY_TILES,
  drawLand,
  EDGE_SIGNS,
  REGION_BORDERS,
  REGION_LABELS,
  ROUTE_LINES,
  SHEET_H,
  SHEET_W,
} from "./mapData.ts";
import { makeCanvas, medallion, regionPattern, roundedRect, spaced } from "./paint.ts";
import type { Paint } from "./paint.ts";

/**
 * The printed name plate is a 15-unit band inside the tile, which sets a name about 7 px tall from the seat.
 * Ours starts where the printed one does and runs lower and wider than the tile, so the name can be this size.
 */
export const CITY_NAME_SIZE = 20;
const PLATE_HEIGHT = CITY_NAME_SIZE + 3;

export type Area = { x: number; y: number; width: number; height: number };

export type CityStickerState = {
  permanentSafehouse?: boolean;
  exposedIntensity?: number | null;
  contaminated?: boolean;
  controlCenter?: boolean;
  bugged?: boolean;
  counterSurveillance?: boolean;
  trial?: boolean;
  target?: boolean;
  eliminated?: boolean;
};

export type MapStickerState = Partial<Record<CityId, CityStickerState>>;

/** Stable cache key so DeskScene repaints the 3D map texture only when permanent/live stickers change. */
export function mapStickerKey(stickers?: MapStickerState): string {
  if (!stickers) return "";
  const parts: string[] = [];
  for (const city of pack.cities) {
    const s = stickers[city.id];
    if (!s) continue;
    const flags = `${s.permanentSafehouse ? "S" : ""}${s.exposedIntensity ?? ""}${s.contaminated ? "C" : ""}${s.controlCenter ? "K" : ""}${s.bugged ? "B" : ""}${s.counterSurveillance ? "N" : ""}${s.trial ? "T" : ""}${s.target ? "X" : ""}${s.eliminated ? "E" : ""}`;
    if (flags) parts.push(`${city.id}:${flags}`);
  }
  return parts.join("|");
}

/**
 * Draws the 1962 illustrated cartographic base map over `area` in sheet units. Both the full desk sheet and
 * every city card cut from this same artwork, so a card shows the exact sculpted coast the pawn stands on.
 * When `seaTint` is set (for city cards), the map wraps seamlessly past the inner neatline and shifts ocean
 * color only, leaving engraved continents warm and luminous.
 */
export function paintTerrain(
  paint: Paint,
  palette: Palette,
  mapBase: HTMLImageElement,
  area: Area,
  seaTint?: { color: string; strength: number },
) {
  if (!seaTint) {
    paint.drawImage(mapBase, 0, 0, SHEET_W, SHEET_H);
    return;
  }

  // Draw the inner Gemini-illustrated map artwork (inside the degree neatline), then tint ocean water only via
  // evenodd inverse-land clipping so engraved continents keep their warm buff parchment relief.
  paint.drawImage(mapBase, 0, 0, SHEET_W, SHEET_H);

  paint.save();
  paint.beginPath();
  paint.rect(area.x, area.y, area.width, area.height);
  drawLand(paint);
  paint.clip("evenodd");
  paint.globalCompositeOperation = "color";
  paint.globalAlpha = seaTint.strength;
  paint.fillStyle = seaTint.color;
  paint.fillRect(area.x, area.y, area.width, area.height);
  paint.restore();
}

function regionBorders(paint: Paint, palette: Palette) {
  paint.save();
  paint.lineCap = "round";
  paint.lineJoin = "round";
  paint.setLineDash([16, 9]);
  for (const border of REGION_BORDERS) {
    paint.beginPath();
    border.forEach((point, index) => (index === 0 ? paint.moveTo(point.x, point.y) : paint.lineTo(point.x, point.y)));
    paint.strokeStyle = palette.margin;
    paint.globalAlpha = 0.52;
    paint.lineWidth = 8.5;
    paint.stroke();
    paint.strokeStyle = palette.ink;
    paint.globalAlpha = 0.8;
    paint.lineWidth = 3.6;
    paint.stroke();
  }
  paint.restore();
}

function regionNames(paint: Paint, palette: Palette) {
  paint.save();
  paint.textBaseline = "alphabetic";
  paint.font = `800 100px ${palette.font.display}`;
  const capRatio = paint.measureText("H").actualBoundingBoxAscent / 100;
  for (const label of REGION_LABELS) {
    const size = label.capHeight / capRatio;
    paint.font = `800 ${size}px ${palette.font.display}`;
    spaced(paint, size * 0.06);
    const leading = label.lines.length > 1 ? (label.box.height - label.capHeight) / (label.lines.length - 1) : 0;
    label.lines.forEach((line, index) => {
      // The printed labels step each line to the right of the one above it.
      const last = index === label.lines.length - 1 && index > 0;
      paint.textAlign = last ? "right" : "left";
      const x = last ? label.box.x + label.box.width : label.box.x;
      const y = label.box.y + label.capHeight + index * leading;
      paint.globalAlpha = 0.62;
      paint.lineWidth = 5;
      paint.lineJoin = "round";
      paint.strokeStyle = palette.margin;
      paint.strokeText(line, x, y);
      paint.globalAlpha = 0.94;
      paint.fillStyle = palette.region[label.id].color;
      paint.fillText(line, x, y);
      paint.globalAlpha = 0.44;
      paint.fillStyle = palette.ink;
      paint.fillText(line, x, y);
    });
  }
  paint.restore();
}

function edgeSigns(paint: Paint, palette: Palette) {
  paint.save();
  paint.font = `700 12px ${palette.font.display}`;
  spaced(paint, 0.15);
  paint.textBaseline = "middle";
  for (const sign of EDGE_SIGNS) {
    paint.save();
    paint.translate(sign.at.x, sign.at.y);
    paint.rotate((sign.angle * Math.PI) / 180);
    paint.textAlign = sign.align;
    paint.lineWidth = 3.6;
    paint.lineJoin = "round";
    paint.globalAlpha = 0.88;
    paint.strokeStyle = palette.margin;
    paint.strokeText(sign.text, 0, 0);
    paint.globalAlpha = 1;
    paint.fillStyle = palette.ink;
    paint.fillText(sign.text, 0, 0);
    paint.restore();
  }
  paint.restore();
}

function safehouse(paint: Paint, palette: Palette, x: number, y: number) {
  paint.save();
  paint.fillStyle = palette.margin;
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.6;
  paint.fillRect(x, y, 20, 26);
  paint.strokeRect(x, y, 20, 26);
  paint.fillStyle = palette.ink;
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 2; column++) paint.fillRect(x + 4 + column * 7.5, y + 4 + row * 6.5, 4.5, 3.6);
  }
  paint.fillRect(x + 7.5, y + 21, 5, 5);
  paint.restore();
}

function city(
  paint: Paint,
  palette: Palette,
  id: CityId,
  patterns: Record<RegionId, CanvasPattern>,
  sticker?: CityStickerState,
) {
  const def = pack.cities.find((entry) => entry.id === id)!;
  const tile = CITY_TILES[id];
  const { x, y, width, height } = tile.box;
  const radius = 7;

  paint.save();
  paint.globalAlpha = 0.34;
  paint.fillStyle = palette.ink;
  roundedRect(paint, x + 1.5, y + 2.5, width, height, radius);
  paint.fill();
  paint.restore();

  roundedRect(paint, x, y, width, height, radius);
  paint.fillStyle = patterns[def.region];
  paint.fill();
  paint.lineWidth = sticker?.contaminated ? 3.4 : sticker?.controlCenter ? 3.2 : 2.4;
  paint.strokeStyle = sticker?.contaminated
    ? palette.medusa
    : sticker?.controlCenter
      ? palette.stampDeep
      : palette.ink;
  paint.stroke();

  if (sticker?.contaminated) {
    paint.save();
    roundedRect(paint, x + 2, y + 2, width - 4, height - 4, radius - 1);
    paint.clip();
    paint.fillStyle = palette.medusa;
    paint.globalAlpha = 0.24;
    paint.fillRect(x, y, width, height);
    paint.globalAlpha = 0.78;
    paint.beginPath();
    paint.moveTo(x + width - 18, y);
    paint.lineTo(x + width, y);
    paint.lineTo(x + width, y + 18);
    paint.closePath();
    paint.fill();
    paint.restore();
  }

  if (sticker?.eliminated) {
    paint.save();
    paint.strokeStyle = palette.ink;
    paint.globalAlpha = 0.48;
    paint.lineWidth = 3;
    paint.beginPath();
    paint.moveTo(x + 6, y + 6);
    paint.lineTo(x + width - 6, y + height - 6);
    paint.moveTo(x + width - 6, y + 6);
    paint.lineTo(x + 6, y + height - 6);
    paint.stroke();
    paint.restore();
  }

  // Clean map tile with no empty surveillance holes — sculptural 3D Surveillance Eye tokens sit directly on active cities.
  const name = def.name.toUpperCase();
  paint.font = `800 ${CITY_NAME_SIZE}px ${palette.font.display}`;
  spaced(paint, 0.5);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  const centre = x + width / 2;
  const plateWidth = Math.max(width + 6, paint.measureText(name).width + 12);
  const plateTop = tile.plateTop;
  roundedRect(paint, centre - plateWidth / 2, plateTop, plateWidth, PLATE_HEIGHT, 4);
  paint.fillStyle = sticker?.target ? palette.stampDeep : palette.margin;
  paint.fill();
  paint.lineWidth = 1.8;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.fillStyle = sticker?.target ? palette.margin : palette.ink;
  paint.fillText(name, centre + 0.25, plateTop + PLATE_HEIGHT / 2 + 1.5);

  const affiliation = palette.affiliation[def.affiliation];
  medallion(paint, affiliation.icon, tile.badge.x, tile.badge.y, 11, {
    disc: palette.medallion,
    glyph: affiliation.color,
    rim: palette.margin,
  });

  if (def.printedSafehouse || sticker?.permanentSafehouse) {
    safehouse(paint, palette, x + width + 5, y + 2);
  }

  if (sticker?.exposedIntensity && sticker.exposedIntensity > 0) {
    const bx = x + width - 22;
    const by = y - 10;
    paint.save();
    roundedRect(paint, bx, by, 26, 15, 3);
    paint.fillStyle = palette.classifiedDeep;
    paint.fill();
    paint.lineWidth = 1.4;
    paint.strokeStyle = palette.margin;
    paint.stroke();
    paint.fillStyle = palette.margin;
    paint.font = `800 10.5px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText(`E${sticker.exposedIntensity}`, bx + 13, by + 8);
    paint.restore();
  }

  if (sticker?.counterSurveillance) {
    const cx = x - 10;
    const cy = y + height - 12;
    paint.save();
    roundedRect(paint, cx, cy, 20, 14, 3);
    paint.fillStyle = palette.sticker;
    paint.fill();
    paint.lineWidth = 1.4;
    paint.strokeStyle = palette.ink;
    paint.stroke();
    paint.fillStyle = palette.stampBlue;
    paint.font = `800 9.5px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText("CS", cx + 10, cy + 7.5);
    paint.restore();
  }

  if (sticker?.controlCenter) {
    // Anchor CC/BUG badge on upper-right corner above the city tile so the lower nameplate stays 100% legible.
    const kx = x + width - 6;
    const ky = y - 2;
    paint.save();
    paint.beginPath();
    paint.arc(kx, ky, 9.5, 0, Math.PI * 2);
    paint.fillStyle = palette.stampDeep;
    paint.fill();
    paint.lineWidth = 1.8;
    paint.strokeStyle = palette.margin;
    paint.stroke();
    paint.fillStyle = sticker.bugged ? palette.foil : palette.margin;
    paint.font = `800 9px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText(sticker.bugged ? "BUG" : "CC", kx, ky + 0.5);
    paint.restore();
  }

  if (sticker?.trial) {
    const tx = x + 12;
    const ty = y - 10;
    paint.save();
    roundedRect(paint, tx - 14, ty, 32, 15, 3);
    paint.fillStyle = palette.attention;
    paint.fill();
    paint.lineWidth = 1.4;
    paint.strokeStyle = palette.ink;
    paint.stroke();
    paint.fillStyle = palette.ink;
    paint.font = `800 9.5px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText("TRIAL", tx + 2, ty + 8);
    paint.restore();
  }
}

/** `only` narrows the drawing to the routes of one city, for a card that wants those heavier than the rest. */
export function paintRoutes(paint: Paint, palette: Palette, weight: number, only?: CityId) {
  paint.save();
  paint.lineCap = "round";
  paint.lineJoin = "round";
  for (const route of ROUTE_LINES) {
    if (only && route.a !== only && route.b !== only) continue;
    paint.beginPath();
    route.points.forEach((point, index) => (index === 0 ? paint.moveTo(point.x, point.y) : paint.lineTo(point.x, point.y)));
    paint.globalAlpha = 0.72;
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 6 * weight;
    paint.stroke();
    paint.globalAlpha = 0.94;
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 2.6 * weight;
    paint.stroke();
  }
  paint.restore();
}

/** Subtle lived-in flavor: the odd faint coffee cup ring left on open water where nobody should have set a mug. */
function coffeeStains(paint: Paint, palette: Palette) {
  paint.save();
  paint.strokeStyle = palette.coffee;
  paint.lineCap = "round";
  const ring = { x: COFFEE_RING.x, y: COFFEE_RING.y, radius: 54 };
  for (const [from, to, width, alpha] of [
    [0.2, 5.4, 4.8, 0.2],
    [0.9, 4.1, 8.5, 0.08],
    [5.6, 6.1, 2.8, 0.14],
  ] as const) {
    paint.globalAlpha = alpha;
    paint.lineWidth = width;
    paint.beginPath();
    paint.arc(ring.x, ring.y, ring.radius, from, to);
    paint.stroke();
  }
  paint.restore();
}

/** Gentle crease reinforcement aligned to the 3D mesh's quarter-folds and center-fold over the base artwork. */
function creases(paint: Paint, palette: Palette) {
  const fold = (x0: number, y0: number, x1: number, y1: number) => {
    const vertical = x0 === x1;
    const spread = 20;
    const shade = vertical
      ? paint.createLinearGradient(x0 - spread, 0, x0 + spread, 0)
      : paint.createLinearGradient(0, y0 - spread, 0, y0 + spread);
    shade.addColorStop(0, "transparent");
    shade.addColorStop(0.5, palette.ink);
    shade.addColorStop(1, "transparent");
    paint.save();
    paint.globalAlpha = 0.08;
    paint.fillStyle = shade;
    if (vertical) paint.fillRect(x0 - spread, y0, spread * 2, y1 - y0);
    else paint.fillRect(x0, y0 - spread, x1 - x0, spread * 2);
    paint.globalAlpha = 0.28;
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 1.4;
    paint.beginPath();
    paint.moveTo(x0, y0);
    paint.lineTo(x1, y1);
    paint.stroke();
    paint.restore();
  };
  for (const quarter of [0.25, 0.5, 0.75]) fold(SHEET_W * quarter, 0, SHEET_W * quarter, SHEET_H);
  fold(0, SHEET_H / 2, SHEET_W, SHEET_H / 2);
}

/** Open Indian Ocean south of India, clear of every city and of the casual Player Deck at the bottom-right edge. */
const COFFEE_RING = { x: 1015, y: 690 };

/** The whole digital map sheet: Gemini-illustrated 1962 cartographic base + crisp token-driven gameplay layers. */
export function paintMap(
  palette: Palette,
  mapBase: HTMLImageElement,
  resolution: number,
  stickers?: MapStickerState,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(SHEET_W, SHEET_H, resolution);
  paintTerrain(paint, palette, mapBase, { x: 0, y: 0, width: SHEET_W, height: SHEET_H });
  regionBorders(paint, palette);
  regionNames(paint, palette);
  paintRoutes(paint, palette, 1);

  const patterns = Object.fromEntries(
    (Object.keys(palette.region) as RegionId[]).map((id) => {
      const region = palette.region[id];
      return [id, regionPattern(paint, region.pattern, region.color, region.tint)];
    }),
  ) as Record<RegionId, CanvasPattern>;
  // Far cities first, so a name plate is never painted over by the tile of the city in front of it.
  const order = [...pack.cities].sort((a, b) => CITY_POS[a.id].y - CITY_POS[b.id].y);
  for (const entry of order) city(paint, palette, entry.id, patterns, stickers?.[entry.id]);
  edgeSigns(paint, palette);

  coffeeStains(paint, palette);
  creases(paint, palette);
  return canvas;
}
