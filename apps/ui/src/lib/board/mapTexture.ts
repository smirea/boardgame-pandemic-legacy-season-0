import { agentSlots, KREMLIN } from "#lib/scene/supplyShelf.ts";
import { pack } from "@repo/game";
import type { CityId, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import {
  CITY_HEAVY_STROKE,
  CITY_POS,
  CITY_RADIUS,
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
import { makeCanvas, medallion, paintTracedIcon, regionPattern, roundedRect, spaced } from "./paint.ts";
import type { Paint } from "./paint.ts";

export const CITY_NAME_SIZE = 21;

export type Area = { x: number; y: number; width: number; height: number };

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
  pattern: CanvasPattern,
  sticker?: CityStickerState,
  print = cityStickers(id, sticker),
) {
  const def = pack.cityById[id];
  const {x:cx,y:cy} = CITY_POS[id];
  const affiliation = palette.affiliation[def.affiliation];
  const { exposed, center, tags, label, house, counter } = print;
  const tone = tags[0]?.tone;
  const redRim = sticker?.controlCenter || tone === "red";
  const rim = sticker?.contaminated ? palette.medusa : redRim ? palette.stampDeep : palette.ink;
  paint.save();
  paint.beginPath();
  paint.arc(cx, cy, CITY_RADIUS, 0, 2*Math.PI);
  paint.fillStyle = pattern;
  paint.fill();
  paint.lineWidth = sticker?.contaminated || redRim || tone ? CITY_HEAVY_STROKE : 2;
  paint.strokeStyle=rim;
  paint.stroke();
  if (tone === "yellow" && !redRim && !sticker?.contaminated) {
    paint.lineWidth = 2.2;
    paint.strokeStyle = palette.attention;
    paint.stroke();
  }
  medallion(paint,affiliation.icon,cx,cy,17,{disc:palette.medallion,glyph:affiliation.color,rim:palette.margin});
  if(sticker?.eliminated){
    paint.beginPath();
    paint.moveTo(cx-19,cy-19);paint.lineTo(cx+19,cy+19);
    paint.moveTo(cx-19,cy+19);paint.lineTo(cx+19,cy-19);
    paint.lineWidth=CITY_HEAVY_STROKE;
    paint.strokeStyle=palette.stampDeep;
    paint.stroke();
  }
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

const COFFEE_RING = { x: 1130, y: 650 };

function paintKremlin(paint: Paint, palette: Palette) {
  paint.save();
  paint.translate(KREMLIN.x, KREMLIN.y);
  const brick = palette.stampInk.soviet;
  const paper = palette.manila;
  paint.fillStyle = paper;
  paint.globalAlpha = 0.8;
  paint.fillRect(-72, -28, 144, 62);
  paint.globalAlpha = 1;
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2;
  paint.strokeRect(-72, -28, 144, 62);
  paint.strokeStyle = brick;
  paint.lineWidth = 1;
  paint.strokeRect(-69, -25, 138, 56);
  paint.fillStyle = brick;
  paint.globalAlpha = 0.38;
  for (const slot of agentSlots) {
    paint.beginPath();
    paint.arc(slot.x - KREMLIN.x, slot.y - KREMLIN.y, 2, 0, Math.PI * 2);
    paint.fill();
  }
  paint.globalAlpha = 1;
  paint.fillRect(-71, -33, 142, 7);
  for (let x = -68; x < 70; x += 8) paint.fillRect(x, -37, 5, 5);
  for (const x of [-35, 0, 35]) {
    paint.save();
    paint.translate(x, -26);
    if (x) paint.scale(0.58, 0.58);
    paint.fillStyle = brick;
    paint.fillRect(-11, -21, 22, 21);
    paint.beginPath();
    paint.moveTo(-12, -21);
    paint.lineTo(-6, -28);
    paint.lineTo(0, -46);
    paint.lineTo(6, -28);
    paint.lineTo(12, -21);
    paint.closePath();
    paint.fill();
    paint.fillStyle = paper;
    paint.fillRect(-13, -22, 26, 2);
    paint.fillRect(-7, -29, 14, 2);
    paint.beginPath();
    paint.arc(0, -11, 7, 0, Math.PI * 2);
    paint.fill();
    paint.fillStyle = palette.ink;
    paint.fillRect(-1, -16, 2, 6);
    paint.fillRect(0, -12, 5, 2);
    paint.restore();
  }
  paint.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const radius = i % 2 ? 2.6 : 6;
    paint.lineTo(Math.sin(angle) * radius, -74 - Math.cos(angle) * radius);
  }
  paint.fill();
  paint.restore();
}

/** The whole digital map sheet: Gemini-illustrated 1962 cartographic base + crisp token-driven gameplay layers. */
export function paintMap(
  palette: Palette,
  mapBase: HTMLImageElement,
  resolution: number,
  stickers?: MapStickerState,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(SHEET_W, SHEET_H, resolution);
  paintTerrain(paint, palette, mapBase, { x: 0, y: 0, width: SHEET_W, height: SHEET_H });
  paint.save();
  paint.globalCompositeOperation = "overlay";
  paint.fillStyle = "#f4ba78";
  paint.globalAlpha = 0.31;
  paint.fillRect(0,0,SHEET_W,SHEET_H);
  paint.restore();
  paint.save();
  paint.beginPath();
  paint.rect(0,0,SHEET_W,SHEET_H);
  drawLand(paint);
  paint.clip("evenodd");
  paint.globalCompositeOperation = "color";
  paint.fillStyle = "#287b8c";
  paint.globalAlpha = 0.64;
  paint.fillRect(0,0,SHEET_W,SHEET_H);
  paint.globalCompositeOperation = "source-over";
  paint.fillStyle = "#156d7a";
  paint.globalAlpha = 0.36;
  paint.fillRect(0,0,SHEET_W,SHEET_H);
  paint.restore();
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
  const prints = mapPrints(stickers);
  for (const entry of order) paintCityMarker(paint, palette, entry.id, patterns[entry.region], stickers?.[entry.id], prints[entry.id]);
  edgeSigns(paint, palette);

  coffeeStains(paint, palette);
  paintKremlin(paint, palette);
  creases(paint, palette);
  return canvas;
}
