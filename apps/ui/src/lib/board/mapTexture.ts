import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import { CITY_POS, drawGraticule, drawLand, MAP_FRAME, REGION_LABELS, ROUTE_LINES, SHEET_H, SHEET_W } from "./mapData.ts";
import { makeCanvas, medallion, paperGrain, pencilLine, pencilLoop, regionPattern, roundedRect, spaced } from "./paint.ts";
import type { Paint } from "./paint.ts";

export const CITY_TILE = { width: 62, height: 42, radius: 8 };
export const CITY_NAME_SIZE = 22;

const frame = MAP_FRAME;
const frameWidth = frame.right - frame.left;
const frameHeight = frame.bottom - frame.top;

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

function regionNames(paint: Paint, palette: Palette) {
  paint.save();
  paint.font = `800 30px ${palette.font.display}`;
  spaced(paint, 9);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  for (const [id, label] of Object.entries(REGION_LABELS) as [RegionId, (typeof REGION_LABELS)[RegionId]][]) {
    label.lines.forEach((line, index) => {
      const y = label.y + index * 32;
      paint.globalAlpha = 0.5;
      paint.lineWidth = 5;
      paint.strokeStyle = palette.margin;
      paint.strokeText(line, label.x, y);
      paint.globalAlpha = 0.9;
      paint.fillStyle = palette.region[id].color;
      paint.fillText(line, label.x, y);
      paint.globalAlpha = 0.35;
      paint.fillStyle = palette.ink;
      paint.fillText(line, label.x, y);
    });
  }
  paint.restore();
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

function city(paint: Paint, palette: Palette, id: CityId, patterns: Record<RegionId, CanvasPattern>) {
  const def = pack.cities.find((entry) => entry.id === id)!;
  const at = CITY_POS[id];
  const { width, height, radius } = CITY_TILE;
  const left = at.x - width / 2;
  const top = at.y - height / 2;

  paint.save();
  paint.globalAlpha = 0.28;
  paint.fillStyle = palette.ink;
  roundedRect(paint, left + 1.5, top + 2.5, width, height, radius);
  paint.fill();
  paint.restore();

  roundedRect(paint, left, top, width, height, radius);
  paint.fillStyle = patterns[def.region];
  paint.fill();
  paint.lineWidth = 2.6;
  paint.strokeStyle = palette.ink;
  paint.stroke();

  const name = def.name.toUpperCase();
  paint.font = `800 ${CITY_NAME_SIZE}px ${palette.font.display}`;
  spaced(paint, 0.6);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  const plateWidth = Math.max(width - 8, paint.measureText(name).width + 14);
  const plateHeight = CITY_NAME_SIZE + 5;
  const plateTop = top + height - 3;
  roundedRect(paint, at.x - plateWidth / 2, plateTop, plateWidth, plateHeight, 4);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.lineWidth = 1.8;
  paint.stroke();
  paint.fillStyle = palette.ink;
  paint.fillText(name, at.x, plateTop + plateHeight / 2 + 1.5);

  const affiliation = palette.affiliation[def.affiliation];
  medallion(paint, affiliation.icon, left + 4, top + 4, 11, {
    disc: palette.medallion,
    glyph: affiliation.color,
    rim: palette.margin,
  });
}

function header(paint: Paint, palette: Palette) {
  paint.save();
  paint.fillStyle = palette.ink;
  paint.textBaseline = "alphabetic";

  paint.font = `800 44px ${palette.font.display}`;
  spaced(paint, 5);
  paint.textAlign = "left";
  paint.fillText("WORLD THEATRE", 236, 62);
  const titleEnd = 236 + paint.measureText("WORLD THEATRE").width;

  paint.font = `700 19px ${palette.font.typewriter}`;
  spaced(paint, 1);
  paint.fillText("OPERATIONS SHEET 1 OF 1 · SPRING 1962", titleEnd + 30, 44);
  paint.globalAlpha = 0.7;
  paint.fillText("NOT TO LEAVE THIS ROOM", titleEnd + 30, 68);
  paint.globalAlpha = 1;

  paint.lineWidth = 2.4;
  paint.strokeStyle = palette.ink;
  paint.strokeRect(frame.left, frame.top, frameWidth, frameHeight);
  paint.lineWidth = 1;
  paint.strokeRect(frame.left - 5, frame.top - 5, frameWidth + 10, frameHeight + 10);

  paint.translate(1240, 50);
  paint.rotate(-0.07);
  paint.globalAlpha = 0.82;
  paint.strokeStyle = palette.stamp;
  paint.fillStyle = palette.stamp;
  paint.lineWidth = 3.4;
  roundedRect(paint, -112, -24, 224, 48, 5);
  paint.stroke();
  paint.font = `800 34px ${palette.font.display}`;
  spaced(paint, 7);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("EYES ONLY", 3, 2);
  paint.restore();
}

function legend(paint: Paint, palette: Palette) {
  const left = 58;
  const top = 668;
  paint.save();
  roundedRect(paint, left, top, 206, 214, 5);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.lineWidth = 2;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.lineWidth = 1;
  paint.strokeRect(left + 6, top + 6, 194, 202);

  paint.fillStyle = palette.ink;
  paint.textBaseline = "middle";
  paint.textAlign = "left";
  paint.font = `800 24px ${palette.font.display}`;
  spaced(paint, 4);
  paint.fillText("ALLEGIANCE", left + 22, top + 34);

  paint.font = `700 22px ${palette.font.display}`;
  spaced(paint, 2);
  (["allied", "neutral", "soviet"] as const).forEach((id, index) => {
    const affiliation = palette.affiliation[id];
    const y = top + 82 + index * 44;
    medallion(paint, affiliation.icon, left + 40, y, 16, {
      disc: palette.medallion,
      glyph: affiliation.color,
      rim: palette.ink,
    });
    paint.fillStyle = palette.ink;
    paint.fillText(affiliation.label.toUpperCase(), left + 70, y + 1);
  });
  paint.restore();
}

/** What the planners left on the sheet: grease pencil, and a cup that was put down where it should not have been. */
function markings(paint: Paint, palette: Palette) {
  const red = { color: palette.stamp, width: 5.5 };
  const istanbul = CITY_POS.istanbul;
  pencilLoop(paint, istanbul.x, istanbul.y + 10, 58, 44, { ...red, seed: 11 });

  const havana = CITY_POS.havana;
  pencilLine(paint, [[havana.x - 40, havana.y + 50], [havana.x + 42, havana.y + 47]], { ...red, seed: 23 });
  pencilLine(paint, [[havana.x - 36, havana.y + 58], [havana.x + 38, havana.y + 56]], { ...red, seed: 29 });

  const cross = { x: 566, y: 520 };
  pencilLine(paint, [[cross.x - 15, cross.y - 15], [cross.x + 15, cross.y + 15]], { ...red, seed: 31 });
  pencilLine(paint, [[cross.x + 15, cross.y - 15], [cross.x - 15, cross.y + 15]], { ...red, seed: 37 });

  const madrid = CITY_POS.madrid;
  const arc: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const p = i / 14;
    const x = cross.x + 22 + (madrid.x - 46 - cross.x - 22) * p;
    const y = cross.y - 12 + (madrid.y + 46 - cross.y + 12) * p - Math.sin(p * Math.PI) * 26;
    arc.push([x, y]);
  }
  for (let i = 0; i < arc.length - 1; i += 3) {
    pencilLine(paint, arc.slice(i, i + 3), { ...red, width: 4.5, seed: 41 + i });
  }

  const ring = { x: 1186, y: 778, radius: 60 };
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

/** The whole map sheet, drawn by code from the theme tokens and the engine's city list. */
export function paintMap(palette: Palette, resolution: number): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(SHEET_W, SHEET_H, resolution);
  paint.fillStyle = palette.margin;
  paint.fillRect(0, 0, SHEET_W, SHEET_H);

  paint.save();
  paint.beginPath();
  paint.rect(frame.left, frame.top, frameWidth, frameHeight);
  paint.clip();
  paintTerrain(paint, palette, { x: frame.left, y: frame.top, width: frameWidth, height: frameHeight });
  regionNames(paint, palette);
  paintRoutes(paint, palette, 1);
  paint.restore();

  header(paint, palette);
  legend(paint, palette);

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
