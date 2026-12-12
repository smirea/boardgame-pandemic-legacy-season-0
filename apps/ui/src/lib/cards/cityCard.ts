import { pack } from "@repo/game";
import type { Affiliation, CityId, PassportColor } from "@repo/game";
import { CITY_POS, MAP_FRAME } from "#lib/board/mapData.ts";
import { paintRoutes, paintTerrain } from "#lib/board/mapTexture.ts";
import { makeCanvas, medallion, paperGrain, pencilLine, pencilLoop, regionPattern, roundedRect, spaced } from "#lib/board/paint.ts";
import type { Paint } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

export const CARD = { width: 250, height: 350 };

/** What the city on a card holds right now, typed up and stapled to it. */
export type CityReport = { agents: number; surveillance: number; safehouse: boolean; incident: boolean; team: Affiliation | null };

/**
 * Nothing in the printed game is ever stuck to a Player card, so everything a card can carry here is the state
 * of play: each mark is a thing someone at the desk would do to a card to say the same.
 */
export type CardMarks = {
  /** The holder's pawn stands in this city: a pin in their colour. */
  here: PassportColor | null;
  /** Shown, not spent, as a commercial flight asks. */
  shown: boolean;
  /** Clipped into a set being counted toward an action. */
  counted: { place: number; of: number } | null;
  /** Drawn while its region hides an unknown target, so the target is somewhere else. */
  ruledOut: boolean;
  /** Turned over from under an objective. */
  target: boolean;
  report: CityReport | null;
  /** Not usable for what is being chosen. */
  locked: boolean;
};

export const NO_MARKS: CardMarks = { here: null, shown: false, counted: null, ruledOut: false, target: false, report: null, locked: false };

const SPINE = 18;
const PLATE = 66;
/** Sheet units across the card: wide enough to show the neighbours, close enough that the coast still has a shape. */
const VIEW = 310;
const CITY_AT = { x: 142, y: 206 };
/** Keeps every card crop strictly inside the map's inner ocean/land area, clear of the outer degree neatline. */
const CROP_INSET = 5;
const INNER = {
  left: MAP_FRAME.x + CROP_INSET,
  top: MAP_FRAME.y + CROP_INSET,
  right: MAP_FRAME.x + MAP_FRAME.width - CROP_INSET,
  bottom: MAP_FRAME.y + MAP_FRAME.height - CROP_INSET,
};

function cardFrame(id: CityId) {
  const at = CITY_POS[id];
  const nearLeft = at.x - INNER.left < 62;
  const view = nearLeft ? 255 : VIEW;
  const scale = CARD.width / view;
  const width = view;
  const height = CARD.height / scale;
  const x = Math.max(INNER.left, Math.min(INNER.right - width, at.x - CITY_AT.x / scale));
  // The nameplate hides the top of the crop. Leave the northernmost cities below it.
  const y = Math.max(INNER.top - PLATE / scale, Math.min(INNER.bottom - height, at.y - CITY_AT.y / scale));
  return {
    area: { x, y, width, height },
    scale,
    spot: { x: (at.x - x) * scale, y: (at.y - y) * scale },
  };
}

/**
 * Each territory changes the water and the rule round the map, never the layout, so a hand reads as one deck
 * and still sorts by allegiance at a glance.
 */
const TERRITORY: Record<Affiliation, { tint: number; rule: "double" | "dashed" | "heavy" }> = {
  allied: { tint: 0.5, rule: "double" },
  neutral: { tint: 0.8, rule: "dashed" },
  soviet: { tint: 0.6, rule: "heavy" },
};

function mapCrop(paint: Paint, palette: Palette, mapBase: HTMLImageElement, id: CityId) {
  const city = pack.cities.find((entry) => entry.id === id)!;
  const { area, scale, spot: target } = cardFrame(id);

  paint.save();
  paint.translate(-area.x * scale, -area.y * scale);
  paint.scale(scale, scale);
  paintTerrain(paint, palette, mapBase, area, { color: palette.affiliation[city.affiliation].color, strength: TERRITORY[city.affiliation].tint });
  paintRoutes(paint, palette, 0.55);
  paintRoutes(paint, palette, 1.3, id);

  for (const other of pack.cities) {
    if (other.id === id) continue;
    const spot = CITY_POS[other.id];
    paint.beginPath();
    paint.arc(spot.x, spot.y, 7, 0, Math.PI * 2);
    paint.fillStyle = palette.margin;
    paint.fill();
    paint.lineWidth = 2.6;
    paint.strokeStyle = palette.ink;
    paint.stroke();
  }
  paint.restore();

  const { x, y } = target;
  paint.save();
  paint.beginPath();
  paint.arc(x, y, 17, 0, Math.PI * 2);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.lineWidth = 3.4;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.beginPath();
  paint.arc(x, y, 8.5, 0, Math.PI * 2);
  paint.fillStyle = palette.stamp;
  paint.fill();
  paint.lineWidth = 2.4;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    paint.beginPath();
    paint.moveTo(x + dx * 20, y + dy * 20);
    paint.lineTo(x + dx * 28, y + dy * 28);
    paint.stroke();
  }
  paint.restore();
}

function territoryRule(paint: Paint, palette: Palette, affiliation: Affiliation) {
  const left = SPINE + 7;
  const top = PLATE + 7;
  const width = CARD.width - left - 7;
  const height = CARD.height - top - 7;
  paint.save();
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.78;
  const rule = TERRITORY[affiliation].rule;
  if (rule === "double") {
    paint.lineWidth = 1.2;
    paint.strokeRect(left, top, width, height);
    paint.strokeRect(left + 4, top + 4, width - 8, height - 8);
  } else if (rule === "dashed") {
    paint.lineWidth = 1.8;
    paint.setLineDash([9, 6]);
    paint.strokeRect(left + 1, top + 1, width - 2, height - 2);
  } else {
    paint.lineWidth = 4.5;
    paint.strokeRect(left + 2, top + 2, width - 4, height - 4);
  }
  paint.restore();
}

function furniture(paint: Paint, palette: Palette, id: CityId) {
  const city = pack.cities.find((entry) => entry.id === id)!;
  const region = palette.region[city.region];
  const affiliation = palette.affiliation[city.affiliation];

  paint.fillStyle = regionPattern(paint, region.pattern, region.color, region.tint);
  paint.fillRect(0, 0, SPINE, CARD.height);
  paint.fillStyle = palette.ink;
  paint.fillRect(SPINE - 1, 0, 2, CARD.height);

  paint.fillStyle = palette.margin;
  paint.fillRect(SPINE + 1, 0, CARD.width - SPINE - 1, PLATE);
  paint.fillStyle = affiliation.color;
  paint.fillRect(SPINE + 1, PLATE - 5, CARD.width - SPINE - 1, 5);
  paint.fillStyle = palette.ink;
  paint.fillRect(SPINE + 1, PLATE - 7, CARD.width - SPINE - 1, 2);
  paint.fillRect(SPINE + 1, PLATE, CARD.width - SPINE - 1, 2);

  const key = { x: CARD.width - 46, y: 11, width: 34, height: 38 };
  roundedRect(paint, key.x, key.y, key.width, key.height, 6);
  paint.lineWidth = 2.2;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.font = `800 30px ${palette.font.display}`;
  spaced(paint, 0);
  paint.fillText(String(city.keypad), key.x + key.width / 2, key.y + key.height / 2 + 2);

  const name = city.name.toUpperCase();
  const room = key.x - (SPINE + 12) - 8;
  let size = 40;
  paint.textAlign = "left";
  paint.textBaseline = "alphabetic";
  do {
    size -= 1;
    paint.font = `800 ${size}px ${palette.font.display}`;
    spaced(paint, 1);
  } while (paint.measureText(name).width > room && size > 22);
  paint.fillText(name, SPINE + 12, 36, room);
  let small = 16;
  do {
    small -= 1;
    paint.font = `700 ${small}px ${palette.font.typewriter}`;
    spaced(paint, 0.3);
  } while (paint.measureText(city.country).width > room && small > 11);
  paint.fillStyle = palette.inkMuted;
  paint.fillText(city.country, SPINE + 12, 54, room);

  const tabHeight = 30;
  const tabY = CARD.height - 46;
  const badgeRadius = 18;
  const badgeOuter = badgeRadius * 1.08 + 1.8;
  const badgeX = SPINE + badgeOuter;
  const badgeY = tabY + tabHeight / 2;
  const textX = badgeX + badgeOuter + 7;
  const padRight = 10;
  const maxTextWidth = CARD.width - 10 - textX - padRight;

  const label = region.label.toUpperCase();
  let labelSize = 19;
  let tracking = 3;
  paint.textAlign = "left";
  paint.font = `800 ${labelSize}px ${palette.font.display}`;
  spaced(paint, tracking);
  while (paint.measureText(label).width > maxTextWidth && tracking > 1.2) {
    tracking = Math.max(1.2, tracking - 0.4);
    spaced(paint, tracking);
  }
  while (paint.measureText(label).width > maxTextWidth && labelSize > 15) {
    labelSize -= 1;
    paint.font = `800 ${labelSize}px ${palette.font.display}`;
  }
  const textWidth = paint.measureText(label).width;
  const tab = { x: badgeX, y: tabY, width: textX - badgeX + textWidth + padRight, height: tabHeight };
  paint.fillStyle = palette.margin;
  paint.fillRect(tab.x, tab.y, tab.width, tab.height);
  paint.lineWidth = 2;
  paint.strokeStyle = palette.ink;
  paint.strokeRect(tab.x, tab.y, tab.width, tab.height);
  paint.fillStyle = palette.ink;
  paint.textBaseline = "middle";
  paint.fillText(label, textX, badgeY + 1.5);

  // Outer ink bezel + subtle lift shadow keep the cream medallion rim crisp over both the cream region bar and light map terrain.
  shadowed(paint, palette, () => {
    paint.beginPath();
    paint.arc(badgeX, badgeY, badgeOuter, 0, Math.PI * 2);
    paint.fillStyle = palette.ink;
    paint.fill();
  });
  medallion(paint, affiliation.icon, badgeX, badgeY, badgeRadius, {
    disc: palette.medallion,
    glyph: affiliation.color,
    rim: palette.margin,
  });
}

function shadowed(paint: Paint, palette: Palette, draw: () => void) {
  paint.save();
  paint.shadowColor = palette.ink;
  paint.shadowBlur = 5;
  paint.shadowOffsetX = 1.5;
  paint.shadowOffsetY = 2.5;
  draw();
  paint.restore();
}

function paperClip(paint: Paint, palette: Palette, x: number, y: number, turn: number) {
  paint.save();
  paint.translate(x, y);
  paint.rotate(turn);
  paint.lineCap = "round";
  paint.lineJoin = "round";
  const wire = () => {
    paint.beginPath();
    paint.moveTo(0, 34);
    paint.lineTo(0, 7);
    paint.arc(6.5, 7, 6.5, Math.PI, 0);
    paint.lineTo(13, 40);
    paint.arc(8, 40, 5, 0, Math.PI);
    paint.lineTo(3, 12);
    paint.arc(6.5, 12, 3.5, Math.PI, 0);
    paint.lineTo(10, 32);
    paint.stroke();
  };
  paint.strokeStyle = palette.ink;
  paint.globalAlpha = 0.45;
  paint.lineWidth = 3.6;
  paint.translate(1, 1.6);
  wire();
  paint.translate(-1, -1.6);
  paint.globalAlpha = 1;
  paint.strokeStyle = palette.steel;
  paint.lineWidth = 2.4;
  wire();
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.7;
  paint.lineWidth = 0.7;
  wire();
  paint.restore();
}

function stamp(paint: Paint, palette: Palette, text: string, color: string, x: number, y: number, turn: number, scale = 1) {
  paint.save();
  paint.translate(x, y);
  paint.scale(scale, scale);
  paint.rotate(turn);
  paint.globalAlpha = 0.86;
  paint.font = `800 31px ${palette.font.display}`;
  spaced(paint, 6);
  const width = paint.measureText(text).width + 26;
  paint.fillStyle = palette.margin;
  paint.globalAlpha = 0.5;
  roundedRect(paint, -width / 2, -22, width, 44, 5);
  paint.fill();
  paint.globalAlpha = 0.9;
  paint.strokeStyle = color;
  paint.fillStyle = color;
  paint.lineWidth = 3.6;
  paint.stroke();
  paint.lineWidth = 1.2;
  roundedRect(paint, -width / 2 + 5, -17, width - 10, 34, 3);
  paint.stroke();
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText(text, 3, 2);
  paint.restore();
}

function countedTag(paint: Paint, palette: Palette, counted: NonNullable<CardMarks["counted"]>) {
  const text = `${counted.place} OF ${counted.of}`;
  paint.save();
  paint.translate(CARD.width - 100, PLATE + 26);
  paint.rotate(0.05);
  shadowed(paint, palette, () => {
    paint.fillStyle = palette.manila;
    paint.fillRect(0, 0, 84, 30);
  });
  paint.lineWidth = 1.4;
  paint.strokeStyle = palette.ink;
  paint.strokeRect(0, 0, 84, 30);
  paint.fillStyle = palette.ink;
  paint.font = `800 19px ${palette.font.display}`;
  spaced(paint, 2);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  paint.fillText(text, 9, 16.5);
  paint.restore();
  paperClip(paint, palette, CARD.width - 22, PLATE + 14, 0.08);
}

function reportSlip(paint: Paint, palette: Palette, report: CityReport) {
  const lines: { text: string; alarm: boolean; pips?: number }[] = [];
  lines.push({ text: "AGENTS", alarm: report.agents >= 3, pips: report.agents });
  if (report.surveillance > 0) lines.push({ text: `WATCHED ×${report.surveillance}`, alarm: false });
  if (report.incident) lines.push({ text: "INCIDENT", alarm: true });
  if (report.safehouse) lines.push({ text: "SAFEHOUSE", alarm: false });
  if (report.team) lines.push({ text: `${palette.affiliation[report.team].label.toUpperCase()} TEAM`, alarm: false });

  const pitch = 19;
  const width = 112;
  const height = lines.length * pitch + 14;
  paint.save();
  paint.translate(SPINE + 9, PLATE + 16);
  paint.rotate(-0.035);
  shadowed(paint, palette, () => {
    paint.fillStyle = palette.securityPaper;
    paint.fillRect(0, 0, width, height);
  });
  paint.font = `700 15px ${palette.font.typewriter}`;
  spaced(paint, 0.2);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  lines.forEach((line, index) => {
    const y = 16 + index * pitch;
    paint.fillStyle = line.alarm ? palette.stamp : palette.ink;
    paint.fillText(line.text, 8, y, width - 16);
    if (line.pips === undefined) return;
    for (let pip = 0; pip < 3; pip++) {
      paint.beginPath();
      paint.arc(74 + pip * 13, y - 1, 4.6, 0, Math.PI * 2);
      paint.lineWidth = 1.6;
      paint.strokeStyle = palette.ink;
      paint.stroke();
      if (pip < line.pips) {
        paint.fillStyle = line.alarm ? palette.stamp : palette.ink;
        paint.fill();
      }
    }
  });
  paint.strokeStyle = palette.steel;
  paint.lineWidth = 2.2;
  paint.lineCap = "round";
  paint.beginPath();
  paint.moveTo(width / 2 - 7, 3.5);
  paint.lineTo(width / 2 + 7, 3.5);
  paint.stroke();
  paint.restore();
}

function herePin(paint: Paint, palette: Palette, seat: PassportColor, at: { x: number; y: number }) {
  const color = palette.seat[seat].color;
  const dir = at.x > 165 ? -1 : 1;
  const head = { x: at.x + 13 * dir, y: at.y < 169 ? at.y + 36 : at.y - 33 };
  paint.save();
  paint.lineCap = "round";
  paint.strokeStyle = palette.ink;
  paint.globalAlpha = 0.4;
  paint.lineWidth = 3;
  paint.beginPath();
  paint.moveTo(at.x + 2 * dir, at.y + 2);
  paint.lineTo(at.x + 24 * dir, at.y + 9);
  paint.stroke();
  paint.globalAlpha = 1;
  paint.strokeStyle = palette.steel;
  paint.lineWidth = 2.4;
  paint.beginPath();
  paint.moveTo(at.x, at.y);
  paint.lineTo(head.x, head.y);
  paint.stroke();

  shadowed(paint, palette, () => {
    paint.fillStyle = color;
    paint.beginPath();
    paint.moveTo(head.x, head.y - 11);
    paint.lineTo(head.x + 64 * dir, head.y - 11);
    paint.lineTo(head.x + 55 * dir, head.y);
    paint.lineTo(head.x + 64 * dir, head.y + 11);
    paint.lineTo(head.x, head.y + 11);
    paint.closePath();
    paint.fill();
  });
  paint.lineWidth = 1.6;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.fillStyle = seat === "black" ? palette.margin : palette.ink;
  paint.font = `800 18px ${palette.font.display}`;
  spaced(paint, 2.5);
  paint.textAlign = dir === 1 ? "left" : "right";
  paint.textBaseline = "middle";
  paint.fillText("HERE", head.x + 8 * dir, head.y + 1.5);

  paint.beginPath();
  paint.arc(head.x, head.y - 13, 6.5, 0, Math.PI * 2);
  paint.fillStyle = color;
  paint.fill();
  paint.stroke();
  paint.beginPath();
  paint.arc(head.x - 2, head.y - 15, 1.8, 0, Math.PI * 2);
  paint.fillStyle = palette.margin;
  paint.globalAlpha = 0.8;
  paint.fill();
  paint.restore();
}

function marksOver(paint: Paint, palette: Palette, marks: CardMarks, targetSpot: { x: number; y: number }) {
  paint.save();
  paint.beginPath();
  paint.rect(SPINE, PLATE, CARD.width - SPINE, CARD.height - PLATE - 55);
  paint.clip();
  if (marks.ruledOut) {
    const red = { color: palette.stamp, width: 9 };
    pencilLine(paint, [[SPINE + 22, PLATE + 26], [CARD.width - 24, CARD.height - 30]], { ...red, seed: 71 });
    pencilLine(paint, [[CARD.width - 26, PLATE + 30], [SPINE + 26, CARD.height - 34]], { ...red, seed: 79 });
  }
  if (marks.target) {
    pencilLoop(paint, targetSpot.x, targetSpot.y, 40, 34, { color: palette.stamp, width: 6, seed: 17 });
  }
  paint.restore();
  const stampY = targetSpot.y > 235 ? 200 : 265;
  const paired = marks.target && marks.shown;
  if (marks.target) stamp(paint, palette, "TARGET", palette.stamp, paired ? 80 : 122, stampY, -0.13, paired ? 0.68 : 1);
  if (marks.shown) stamp(paint, palette, "SHOWN", palette.stampBlue, paired ? 188 : 126, stampY, 0.09, paired ? 0.68 : 1);
  if (marks.report) reportSlip(paint, palette, marks.report);
  if (marks.here) herePin(paint, palette, marks.here, targetSpot);
  if (marks.counted) countedTag(paint, palette, marks.counted);
}

/** A city card: the map itself, cut round the city, with the name on a label and the allegiance medallion beside the region. */
export function paintCityCard(palette: Palette, mapBase: HTMLImageElement, id: CityId, marks: CardMarks = NO_MARKS, resolution = 4): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  const city = pack.cities.find((entry) => entry.id === id)!;
  mapCrop(paint, palette, mapBase, id);
  territoryRule(paint, palette, city.affiliation);
  furniture(paint, palette, id);
  paperGrain(paint, CARD.width, CARD.height, 21, 0.12);
  marksOver(paint, palette, marks, cardFrame(id).spot);
  if (marks.locked) {
    paint.save();
    paint.globalCompositeOperation = "saturation";
    paint.globalAlpha = 0.8;
    paint.fillStyle = palette.ink;
    paint.fillRect(0, 0, CARD.width, CARD.height);
    paint.globalCompositeOperation = "multiply";
    paint.globalAlpha = 0.42;
    paint.fillRect(0, 0, CARD.width, CARD.height);
    paint.restore();
  }
  return canvas;
}

export function paintCardBack(palette: Palette, resolution = 3): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  paint.fillStyle = palette.affiliation.neutral.cover;
  paint.fillRect(0, 0, CARD.width, CARD.height);
  paint.strokeStyle = palette.margin;
  paint.lineWidth = 5;
  roundedRect(paint, 10, 10, CARD.width - 20, CARD.height - 20, 12);
  paint.stroke();
  paint.save();
  paint.beginPath();
  paint.rect(15, 15, 220, 320);
  paint.clip();
  paint.fillStyle=palette.stamp;
  paint.beginPath();
  paint.arc(168,90,47,0,Math.PI*2);
  paint.fill();
  paint.lineWidth=3;
  for(const rx of [37,77,100]) {
    paint.beginPath();
    paint.ellipse(125,300,rx,100,0,0,Math.PI*2);
    paint.stroke();
  }
  for(const y of [219,239,267,300]){
    const dx=Math.sqrt(10000-(300-y)**2);
    paint.beginPath();paint.moveTo(125-dx,y);paint.lineTo(125+dx,y);paint.stroke();
  }
  paint.beginPath();paint.moveTo(125,200);paint.lineTo(125,335);paint.stroke();
  for(const d of [0,9,18]){
    paint.beginPath();paint.moveTo(0,204+d);paint.lineTo(140,109+d);paint.stroke();
  }
  paint.translate(162,96);paint.rotate(-0.63);
  paint.fillStyle=palette.margin;
  paint.fill(new Path2D("M64 0 Q60 -6 47 -6 L15 -6 -26 -53 -40 -53 -15 -6 -43 -4 -58 -19 -65 -19 -59 0 -65 19 -58 19 -43 4 -15 6 -40 53 -26 53 15 6 47 6 Q60 6 64 0"));
  paint.restore();
  paperGrain(paint,CARD.width,CARD.height,4,0.2);
  return canvas;
}
