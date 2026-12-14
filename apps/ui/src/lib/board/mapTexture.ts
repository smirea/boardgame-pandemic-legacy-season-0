import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import {
  CITY_HEAVY_STROKE,
  CITY_POS,
  SIGN_FACE,
  drawLand,
  EDGE_SIGNS,
  cityObjectiveMarks,
  type CityStickerState,
  type MapStickerState,
  cityStickers,
  mapPrints,
  REGION_BORDERS,
  REGION_LABELS,
  ROUTE_LINES,
  SHEET_H,
  SHEET_W,
} from "./mapData.ts";
import { badgeShapes, paintCityBadge } from "./cityBadge.ts";
import { makeCanvas, paintTracedIcon, roundedRect, spaced } from "./paint.ts";
import type { Paint } from "./paint.ts";

export const CITY_NAME_SIZE = 21;

export type { CityStickerState, MapStickerState } from "./mapData.ts";

/** Stable cache key so DeskScene repaints the 3D map texture only when permanent/live stickers change. */
export function mapStickerKey(stickers?: MapStickerState): string {
  if (!stickers) return "";
  const parts: string[] = [];
  for (const city of pack.cities) {
    const s = stickers[city.id];
    if (!s) continue;
    const flags = `${s.permanentSafehouse ? "S" : ""}${s.exposedIntensity ?? ""}${s.contaminated ? "C" : ""}${s.controlCenter ? "K" : ""}${s.bugged ? "B" : ""}${s.counterSurveillance ? "N" : ""}${cityObjectiveMarks(s).map(mark => mark.key).join(",")}${s.eliminated ? "E" : ""}`;
    if (flags) parts.push(`${city.id}:${flags}`);
  }
  return parts.join("|");
}

export function paintTerrain(paint: Paint, mapBase: HTMLImageElement) {
  paint.drawImage(mapBase, 0, 0, SHEET_W, SHEET_H);
}

function regionBorders(paint: Paint, palette: Palette) {
  paint.save();
  paint.lineCap = "round";
  paint.lineJoin = "round";
  paint.setLineDash([8, 10]);
  for (const border of REGION_BORDERS) {
    paint.beginPath();
    border.forEach((point, index) => (index === 0 ? paint.moveTo(point.x, point.y) : paint.lineTo(point.x, point.y)));
    paint.strokeStyle = palette.margin;
    paint.globalAlpha = 0.52;
    paint.lineWidth = 4;
    paint.stroke();
    paint.strokeStyle = palette.ink;
    paint.globalAlpha = 0.48;
    paint.lineWidth = 1.7;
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
      const x = label.box.x + (last ? label.box.width : 0) + (label.id === "north-america" ? 48 : 0);
      const y = label.box.y + label.capHeight + index * leading + (label.id === "north-america" ? 9 : 0);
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
  paint.font = `700 ${SIGN_FACE.size}px ${palette.font.display}`;
  spaced(paint, SIGN_FACE.spacing);
  paint.textBaseline = "middle";
  for (const sign of EDGE_SIGNS) {
    paint.save();
    paint.translate(sign.at.x, sign.at.y);
    paint.rotate((sign.angle * Math.PI) / 180);
    paint.textAlign = sign.align;
    paint.lineWidth = SIGN_FACE.stroke;
    paint.lineJoin = "round";
    const startY = -((sign.lines.length - 1) * SIGN_FACE.leading) / 2;
    sign.lines.forEach((line, index) => {
      const y = startY + index * SIGN_FACE.leading;
      paint.globalAlpha = 0.88;
      paint.strokeStyle = palette.margin;
      paint.strokeText(line, 0, y, sign.width);
      paint.globalAlpha = 1;
      paint.fillStyle = palette.ink;
      paint.fillText(line, 0, y, sign.width);
    });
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

export function paintCityMarker(
  paint: Paint,
  palette: Palette,
  id: CityId,
  sticker?: CityStickerState,
  print = cityStickers(id, sticker),
) {
  paint.save();
  paint.translate(CITY_POS[id].x, CITY_POS[id].y);
  paintFace(paint, palette, id, sticker, print);
  paint.restore();
  paintSurround(paint, palette, id, sticker, print);
}

const badgePathCache = new Map<RegionId, Path2D>();
function badgeOutlinePath(region: RegionId): Path2D {
  let path = badgePathCache.get(region);
  if (!path) {
    path = new Path2D(badgeShapes[region].path);
    badgePathCache.set(region, path);
  }
  return path;
}

function paintFace(
  paint: Paint, palette: Palette, id: CityId,
  sticker: CityStickerState | undefined, print: ReturnType<typeof cityStickers>, puck = false,
) {
  const def = pack.cityById[id];
  const tone = print.tags[0]?.tone;
  const redRim = sticker?.controlCenter || tone === "red";
  const rim = sticker?.contaminated ? palette.medusa : redRim ? palette.stampDeep : palette.ink;
  paint.save();
  const outline = badgeOutlinePath(def.region);
  paint.lineJoin = "round";
  paint.shadowColor = puck ? "transparent" : "rgba(24, 14, 8, 0.65)";
  paint.shadowBlur = 4;
  paint.shadowOffsetY = 4;
  paint.fillStyle = palette.ink;
  paint.fill(outline);
  paint.shadowColor = "transparent";
  if (sticker?.contaminated || redRim || tone) {
    paint.lineWidth = CITY_HEAVY_STROKE;
    paint.strokeStyle = rim;
    paint.stroke(outline);
    if (tone === "yellow" && !redRim && !sticker?.contaminated) {
      paint.lineWidth = 2.2;
      paint.strokeStyle = palette.attention;
      paint.stroke(outline);
    }
  }
  paintCityBadge(paint, palette, def.region, def.affiliation, 0, 0, 56);
  // A raised face is clipped by the die, so its status ink must sit inside the bevel.
  if (puck && (sticker?.contaminated || redRim || tone)) {
    paint.lineWidth = 9;
    paint.strokeStyle = tone === "yellow" && !redRim && !sticker?.contaminated ? palette.attention : rim;
    paint.stroke(outline);
  }
  paint.restore();
  if (sticker?.eliminated) {
    paint.beginPath();
    paint.moveTo(-19, -19);
    paint.lineTo(19, 19);
    paint.moveTo(-19, 19);
    paint.lineTo(19, -19);
    paint.lineWidth = CITY_HEAVY_STROKE;
    paint.strokeStyle = palette.stampDeep;
    paint.stroke();
  }
}

function paintSurround(
  paint: Paint, palette: Palette, id: CityId, sticker: CityStickerState | undefined,
  print: ReturnType<typeof cityStickers>,
) {
  const def = pack.cityById[id];
  const { exposed, center, tags, label, house, counter } = print;
  const tone = tags[0]?.tone;
  paint.save();
  const name=def.name.toUpperCase();
  paint.textAlign="center";
  paint.textBaseline="middle";
  paint.font=`800 ${CITY_NAME_SIZE}px ${palette.font.display}`;
  spaced(paint,0.15);
  const { x: lx, y: ly, halfW, halfH } = label;
  if (tone) {
    paint.fillStyle = tone === "red" ? palette.stampDeep : palette.attention;
    paint.fillRect(lx - halfW, ly - halfH, halfW * 2, halfH * 2);
    if (tone === "yellow") {
      paint.lineWidth = 1.5;
      paint.strokeStyle = palette.ink;
      paint.strokeRect(lx - halfW + 0.75, ly - halfH + 0.75, halfW * 2 - 1.5, halfH * 2 - 1.5);
    }
    paint.fillStyle = tone === "red" ? palette.margin : palette.ink;
  }else{
    paint.lineJoin="round";
    paint.lineWidth=6;
    paint.strokeStyle=palette.margin;
    paint.strokeText(name,lx,ly);
    paint.fillStyle=palette.ink;
  }
  if (tone) paint.fillText(name, lx, ly + 2, halfW * 2 - 7);
  else paint.fillText(name, lx, ly);
  paint.restore();

  if (house) {
    safehouse(paint, palette, house.x - 10, house.y - 13);
  }

  if (exposed) {
    const intensity = sticker!.exposedIntensity;
    const bx = exposed.x - exposed.halfW;
    const by = exposed.y - exposed.halfH;
    paint.save();
    roundedRect(paint, bx, by, exposed.halfW * 2, exposed.halfH * 2, exposed.halfH);
    paint.fillStyle = palette.medusa;
    paint.fill();
    paint.lineWidth = 1.75;
    paint.strokeStyle = palette.ink;
    paint.stroke();
    paintTracedIcon(paint, "exposed", bx + 10.5, by + 10.5, 16, palette.ink);
    if (intensity) {
      paint.fillStyle = palette.ink;
      paint.font = `800 15px ${palette.font.display}`;
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillText(String(intensity), bx + 24, by + 11);
    }
    paint.restore();
  }

  if (counter) {
    const sx = counter.x - 10;
    const sy = counter.y - 7;
    paint.save();
    roundedRect(paint, sx, sy, 20, 14, 3);
    paint.fillStyle = palette.sticker;
    paint.fill();
    paint.lineWidth = 1.4;
    paint.strokeStyle = palette.ink;
    paint.stroke();
    paint.fillStyle = palette.stampBlue;
    paint.font = `800 9.5px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText("CS", sx + 10, sy + 7.5);
    paint.restore();
  }

  if (center) {
    const { x: kx, y: ky } = center;
    paint.save();
    paint.beginPath();
    paint.arc(kx, ky, 9.5, 0, Math.PI * 2);
    paint.fillStyle = palette.stampDeep;
    paint.fill();
    paint.lineWidth = 1.8;
    paint.strokeStyle = palette.margin;
    paint.stroke();
    paint.fillStyle = sticker?.bugged ? palette.foil : palette.margin;
    paint.font = `800 9px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText(sticker?.bugged ? "BUG" : "CC", kx, ky + 0.5);
    paint.restore();
  }

  for (const tag of tags) {
    const red = tag.tone === "red";
    paint.save();
    roundedRect(paint, tag.x - tag.halfW + 0.7, tag.y - tag.halfH + 0.7, tag.width - 1.4, tag.halfH * 2 - 1.4, 2.5);
    paint.fillStyle = red ? palette.stampDeep : palette.attention;
    paint.fill();
    paint.lineWidth = 1.4;
    paint.strokeStyle = red ? palette.margin : palette.ink;
    paint.stroke();
    paint.fillStyle = red ? palette.margin : palette.ink;
    paint.font = `800 11px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText(tag.label, tag.x, tag.y + 1);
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
    const from = CITY_POS[route.a];
    const to = CITY_POS[route.b];
    paint.moveTo(from.x, from.y);
    for (const point of route.points) paint.lineTo(point.x, point.y);
    if (!route.edge) paint.lineTo(to.x, to.y);
    else if (route.points.length >= 2) {
      const tip = route.points.at(-1)!;
      const prev = route.points.at(-2)!;
      const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
      const wing = 7.5 * weight;
      const spread = 0.48;
      paint.moveTo(tip.x - wing * Math.cos(angle - spread), tip.y - wing * Math.sin(angle - spread));
      paint.lineTo(tip.x, tip.y);
      paint.lineTo(tip.x - wing * Math.cos(angle + spread), tip.y - wing * Math.sin(angle + spread));
    }
    paint.globalAlpha = 0.72;
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 4 * weight;
    paint.stroke();
    paint.globalAlpha = 0.94;
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 2.1 * weight;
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

const cell = 64;
const columns = 8;
export const puckAtlas = {
  width: columns * cell,
  height: Math.ceil(pack.cities.length / columns) * cell,
  center(index: number) {
    return { x: (index % columns + 0.5) * cell, y: (Math.floor(index / columns) + 0.5) * cell };
  },
};

const staticBaseCache = new WeakMap<Palette, Map<string, HTMLCanvasElement>>();

function getStaticMapBase(palette: Palette, mapBase: HTMLImageElement, resolution: number): HTMLCanvasElement {
  let bucket = staticBaseCache.get(palette);
  if (!bucket) {
    bucket = new Map();
    staticBaseCache.set(palette, bucket);
  }
  const key = `${resolution}:${mapBase.currentSrc || mapBase.src}`;
  const hit = bucket.get(key);
  if (hit) return hit;

  const { canvas, context: paint } = makeCanvas(SHEET_W, SHEET_H, resolution);
  paintTerrain(paint, mapBase);
  paint.save();
  paint.globalCompositeOperation = "overlay";
  paint.fillStyle = "#f4ba78";
  paint.globalAlpha = 0.31;
  paint.fillRect(0, 0, SHEET_W, SHEET_H);
  paint.restore();
  paint.save();
  paint.beginPath();
  paint.rect(0, 0, SHEET_W, SHEET_H);
  drawLand(paint);
  paint.clip("evenodd");
  paint.globalCompositeOperation = "color";
  paint.fillStyle = "#287b8c";
  paint.globalAlpha = 0.64;
  paint.fillRect(0, 0, SHEET_W, SHEET_H);
  paint.globalCompositeOperation = "source-over";
  paint.fillStyle = "#156d7a";
  paint.globalAlpha = 0.36;
  paint.fillRect(0, 0, SHEET_W, SHEET_H);
  paint.restore();
  regionBorders(paint, palette);
  regionNames(paint, palette);
  paintRoutes(paint, palette, 1);

  for (const { id, region } of pack.cities) {
    const at = CITY_POS[id];
    paint.save();
    paint.translate(at.x, at.y);
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.28;
    paint.fill(badgeOutlinePath(region));
    paint.restore();
  }

  if (bucket.size >= 4) {
    const oldest = bucket.keys().next().value;
    if (oldest !== undefined) bucket.delete(oldest);
  }
  bucket.set(key, canvas);
  return canvas;
}

/** The whole digital map sheet: Gemini-illustrated 1962 cartographic base + crisp token-driven gameplay layers. */
export function paintMap(
  palette: Palette,
  mapBase: HTMLImageElement,
  resolution: number,
  stickers?: MapStickerState,
) {
  const { canvas, context: paint } = makeCanvas(SHEET_W, SHEET_H, resolution);
  const { canvas: pucks, context: ink } = makeCanvas(puckAtlas.width, puckAtlas.height, resolution);
  paint.drawImage(getStaticMapBase(palette, mapBase, resolution), 0, 0, SHEET_W, SHEET_H);

  const prints = mapPrints(stickers);
  pack.cities.forEach(({ id }, index) => {
    const center = puckAtlas.center(index);
    ink.save();
    ink.translate(center.x, center.y);
    paintFace(ink, palette, id, stickers?.[id], prints[id], true);
    ink.restore();
  });
  for (const { id } of pack.cities) paintSurround(paint, palette, id, stickers?.[id], prints[id]);
  edgeSigns(paint, palette);
  creases(paint, palette);
  return { sheet: canvas, pucks };
}
