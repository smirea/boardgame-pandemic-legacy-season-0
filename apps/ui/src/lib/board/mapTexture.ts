import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import {
  CITY_POS,
  CITY_TILES,
  drawGraticule,
  drawLand,
  EDGE_SIGNS,
  REGION_BORDERS,
  REGION_LABELS,
  ROUTE_LINES,
  SHEET_H,
  SHEET_W,
  SLOT_RADIUS,
} from "./mapData.ts";
import { makeCanvas, medallion, paperGrain, pencilLine, pencilLoop, regionPattern, roundedRect, spaced } from "./paint.ts";
import type { Paint } from "./paint.ts";
import { paintZones } from "./zones.ts";

/**
 * The printed name plate is a 15-unit band inside the tile, which sets a name about 7 px tall from the seat.
 * Ours starts where the printed one does and runs lower and wider than the tile, so the name can be this size.
 */
export const CITY_NAME_SIZE = 20;
const PLATE_HEIGHT = CITY_NAME_SIZE + 3;

export type Area = { x: number; y: number; width: number; height: number };

/**
 * Sea, graticule and land, in sheet units over `area`. The map sheet and every city card are cut from this one
 * drawing, so a card shows the same coast the pawn is standing on. `seaTint` shifts the hue of the water only.
 */
export function paintTerrain(paint: Paint, palette: Palette, area: Area, seaTint?: { color: string; strength: number }) {
  paint.fillStyle = palette.ocean;
  paint.fillRect(area.x, area.y, area.width, area.height);

  const glow = paint.createRadialGradient(SHEET_W / 2, SHEET_H / 2, 80, SHEET_W / 2, SHEET_H / 2, SHEET_W * 0.62);
  glow.addColorStop(0, palette.margin);
  glow.addColorStop(1, palette.ink);
  paint.save();
  paint.globalCompositeOperation = "soft-light";
  paint.globalAlpha = 0.34;
  paint.fillStyle = glow;
  paint.fillRect(area.x, area.y, area.width, area.height);
  paint.restore();

  if (seaTint) {
    paint.save();
    paint.globalCompositeOperation = "color";
    paint.globalAlpha = seaTint.strength;
    paint.fillStyle = seaTint.color;
    paint.fillRect(area.x, area.y, area.width, area.height);
    paint.restore();
  }

  paint.save();
  paint.globalAlpha = 0.2;
  paint.strokeStyle = palette.margin;
  paint.lineWidth = 0.9;
  paint.beginPath();
  drawGraticule(paint);
  paint.stroke();

  paint.lineJoin = "round";
  // Three widening, fading coast lines: the shallow-water banding of a mid-century school atlas.
  for (const [width, alpha] of [
    [16, 0.1],
    [10, 0.14],
    [5, 0.2],
  ] as const) {
    paint.globalAlpha = alpha;
    paint.lineWidth = width;
    paint.beginPath();
    drawLand(paint);
    paint.stroke();
  }
  paint.globalAlpha = 1;
  paint.fillStyle = palette.land;
  paint.beginPath();
  drawLand(paint);
  paint.fill();
  paint.globalAlpha = 0.7;
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.2;
  paint.stroke();
  paint.restore();
}

function regionBorders(paint: Paint, palette: Palette) {
  paint.save();
  paint.lineCap = "round";
  paint.lineJoin = "round";
  paint.strokeStyle = palette.ink;
  paint.globalAlpha = 0.26;
  paint.lineWidth = 6;
  for (const border of REGION_BORDERS) {
    paint.beginPath();
    border.forEach((point, index) => (index === 0 ? paint.moveTo(point.x, point.y) : paint.lineTo(point.x, point.y)));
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
    spaced(paint, size * 0.05);
    const leading = label.lines.length > 1 ? (label.box.height - label.capHeight) / (label.lines.length - 1) : 0;
    label.lines.forEach((line, index) => {
      // The printed labels step each line to the right of the one above it.
      const last = index === label.lines.length - 1 && index > 0;
      paint.textAlign = last ? "right" : "left";
      const x = last ? label.box.x + label.box.width : label.box.x;
      const y = label.box.y + label.capHeight + index * leading;
      paint.globalAlpha = 0.5;
      paint.lineWidth = 4;
      paint.strokeStyle = palette.margin;
      paint.strokeText(line, x, y);
      paint.globalAlpha = 0.9;
      paint.fillStyle = palette.region[label.id].color;
      paint.fillText(line, x, y);
      paint.globalAlpha = 0.42;
      paint.fillStyle = palette.ink;
      paint.fillText(line, x, y);
    });
  }
  paint.restore();
}

function edgeSigns(paint: Paint, palette: Palette) {
  paint.save();
  paint.font = `700 13px ${palette.font.display}`;
  spaced(paint, 1);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  for (const sign of EDGE_SIGNS) {
    paint.save();
    paint.translate(sign.at.x, sign.at.y);
    paint.rotate((sign.angle * Math.PI) / 180);
    paint.lineWidth = 3;
    paint.globalAlpha = 0.6;
    paint.strokeStyle = palette.margin;
    paint.strokeText(sign.text, 0, 0);
    paint.globalAlpha = 1;
    paint.fillStyle = palette.ink;
    paint.fillText(sign.text, 0, 0);
    paint.restore();
  }
  paint.restore();
}

function eye(paint: Paint, palette: Palette, x: number, y: number, radius: number) {
  paint.save();
  paint.strokeStyle = palette.stamp;
  paint.fillStyle = palette.stamp;
  paint.lineWidth = 1.8;
  paint.beginPath();
  paint.arc(x, y, radius - 0.9, 0, Math.PI * 2);
  paint.stroke();
  paint.lineWidth = 1.5;
  paint.beginPath();
  paint.moveTo(x - radius * 0.66, y);
  paint.quadraticCurveTo(x, y - radius * 0.72, x + radius * 0.66, y);
  paint.quadraticCurveTo(x, y + radius * 0.72, x - radius * 0.66, y);
  paint.stroke();
  paint.beginPath();
  paint.arc(x, y, radius * 0.24, 0, Math.PI * 2);
  paint.fill();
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

function city(paint: Paint, palette: Palette, id: CityId, patterns: Record<RegionId, CanvasPattern>) {
  const def = pack.cities.find((entry) => entry.id === id)!;
  const tile = CITY_TILES[id];
  const { x, y, width, height } = tile.box;
  const radius = 7;

  paint.save();
  paint.globalAlpha = 0.3;
  paint.fillStyle = palette.ink;
  roundedRect(paint, x + 1.5, y + 2.5, width, height, radius);
  paint.fill();
  paint.restore();

  roundedRect(paint, x, y, width, height, radius);
  paint.fillStyle = patterns[def.region];
  paint.fill();
  paint.lineWidth = 2.4;
  paint.strokeStyle = palette.ink;
  paint.stroke();

  tile.slots.forEach((at, index) => {
    paint.beginPath();
    paint.arc(at.x, at.y, SLOT_RADIUS, 0, Math.PI * 2);
    paint.fillStyle = palette.margin;
    paint.globalAlpha = 0.94;
    paint.fill();
    paint.globalAlpha = 0.5;
    paint.lineWidth = 1;
    paint.stroke();
    paint.globalAlpha = 1;
    if (index < def.startingSurveillance) eye(paint, palette, at.x, at.y, SLOT_RADIUS);
  });

  const name = def.name.toUpperCase();
  paint.font = `800 ${CITY_NAME_SIZE}px ${palette.font.display}`;
  spaced(paint, 0.5);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  const centre = x + width / 2;
  const plateWidth = Math.max(width + 6, paint.measureText(name).width + 12);
  const plateTop = tile.plateTop;
  roundedRect(paint, centre - plateWidth / 2, plateTop, plateWidth, PLATE_HEIGHT, 4);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.lineWidth = 1.8;
  paint.stroke();
  paint.fillStyle = palette.ink;
  paint.fillText(name, centre + 0.25, plateTop + PLATE_HEIGHT / 2 + 1.5);

  const affiliation = palette.affiliation[def.affiliation];
  medallion(paint, affiliation.icon, tile.badge.x, tile.badge.y, 11, {
    disc: palette.medallion,
    glyph: affiliation.color,
    rim: palette.margin,
  });
  if (def.printedSafehouse) safehouse(paint, palette, x + width + 5, y + 2);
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
    paint.globalAlpha = 0.55;
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 6 * weight;
    paint.stroke();
    paint.globalAlpha = 0.92;
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 2.6 * weight;
    paint.stroke();
  }
  paint.restore();
}

/** What the planners left on the sheet: grease pencil, and a cup that was put down where it should not have been. */
function markings(paint: Paint, palette: Palette) {
  const red = { color: palette.stamp, width: 5.5 };
  const istanbul = CITY_POS.istanbul;
  pencilLoop(paint, istanbul.x, istanbul.y + 2, 54, 46, { ...red, seed: 11 });

  const havana = CITY_POS.havana;
  pencilLine(paint, [[havana.x - 40, havana.y + 40], [havana.x + 42, havana.y + 37]], { ...red, seed: 23 });
  pencilLine(paint, [[havana.x - 36, havana.y + 48], [havana.x + 38, havana.y + 46]], { ...red, seed: 29 });

  const madrid = CITY_POS.madrid;
  const cross = { x: madrid.x - 74, y: madrid.y + 128 };
  pencilLine(paint, [[cross.x - 15, cross.y - 15], [cross.x + 15, cross.y + 15]], { ...red, seed: 31 });
  pencilLine(paint, [[cross.x + 15, cross.y - 15], [cross.x - 15, cross.y + 15]], { ...red, seed: 37 });

  const arc: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const p = i / 14;
    const x = cross.x + 22 + (madrid.x - 46 - cross.x - 22) * p;
    const y = cross.y - 12 + (madrid.y + 40 - cross.y + 12) * p - Math.sin(p * Math.PI) * 26;
    arc.push([x, y]);
  }
  for (let i = 0; i < arc.length - 1; i += 3) {
    pencilLine(paint, arc.slice(i, i + 3), { ...red, width: 4.5, seed: 41 + i });
  }

  const ring = { x: COFFEE_RING.x, y: COFFEE_RING.y, radius: 60 };
  paint.save();
  paint.strokeStyle = palette.coffee;
  paint.lineCap = "round";
  for (const [from, to, width, alpha] of [
    [0.2, 5.4, 5, 0.2],
    [0.9, 4.1, 9, 0.08],
    [5.6, 6.1, 3, 0.14],
  ] as const) {
    paint.globalAlpha = alpha;
    paint.lineWidth = width;
    paint.beginPath();
    paint.arc(ring.x, ring.y, ring.radius, from, to);
    paint.stroke();
  }
  paint.restore();
}

/** The folds wore the ink off along their length and left the paper darker either side. */
function creases(paint: Paint, palette: Palette) {
  const fold = (x0: number, y0: number, x1: number, y1: number) => {
    const vertical = x0 === x1;
    const spread = 26;
    const shade = vertical
      ? paint.createLinearGradient(x0 - spread, 0, x0 + spread, 0)
      : paint.createLinearGradient(0, y0 - spread, 0, y0 + spread);
    shade.addColorStop(0, "transparent");
    shade.addColorStop(0.5, palette.ink);
    shade.addColorStop(1, "transparent");
    paint.save();
    paint.globalAlpha = 0.13;
    paint.fillStyle = shade;
    if (vertical) paint.fillRect(x0 - spread, y0, spread * 2, y1 - y0);
    else paint.fillRect(x0, y0 - spread, x1 - x0, spread * 2);
    paint.globalAlpha = 0.5;
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 1.6;
    paint.beginPath();
    paint.moveTo(x0, y0);
    paint.lineTo(x1, y1);
    paint.stroke();
    paint.restore();
  };
  for (const quarter of [0.25, 0.5, 0.75]) fold(SHEET_W * quarter, 0, SHEET_W * quarter, SHEET_H);
  fold(0, SHEET_H / 2, SHEET_W, SHEET_H / 2);
}

/** Where a cup was put down on the open water south of India, clear of every city and panel. */
const COFFEE_RING = { x: 1090, y: 800 };

/** The whole map sheet, drawn by code from the theme tokens, the engine's city list and the measured board. */
export function paintMap(palette: Palette, resolution: number): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(SHEET_W, SHEET_H, resolution);
  paintTerrain(paint, palette, { x: 0, y: 0, width: SHEET_W, height: SHEET_H });
  regionBorders(paint, palette);
  regionNames(paint, palette);
  paintRoutes(paint, palette, 1);
  edgeSigns(paint, palette);
  paintZones(paint, palette);

  const patterns = Object.fromEntries(
    (Object.keys(palette.region) as RegionId[]).map((id) => {
      const region = palette.region[id];
      return [id, regionPattern(paint, region.pattern, region.color, region.tint)];
    }),
  ) as Record<RegionId, CanvasPattern>;
  // Far cities first, so a name plate is never painted over by the tile of the city in front of it.
  const order = [...pack.cities].sort((a, b) => CITY_POS[a.id].y - CITY_POS[b.id].y);
  for (const entry of order) city(paint, palette, entry.id, patterns);

  markings(paint, palette);
  creases(paint, palette);
  paperGrain(paint, SHEET_W, SHEET_H, 1962, 0.16);
  return canvas;
}
