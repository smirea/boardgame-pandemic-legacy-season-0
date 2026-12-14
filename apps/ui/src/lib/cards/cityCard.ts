import { inkOn } from "#lib/design/tokens.ts";
import { pack } from "@repo/game";
import type { Affiliation, CityId, PassportColor, RegionId } from "@repo/game";
import { CITY_POS, MAP_FRAME } from "#lib/board/mapData.ts";
import { badgeShapes, paintCityBadge } from "#lib/board/cityBadge.ts";
import type { Edition } from "./editions.ts";
import { makeCanvas, paintTracedIcon, paperGrain, pencilLine, pencilLoop, roundedRect, spaced } from "#lib/board/paint.ts";
import type { Paint } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

export const CARD = { width: 250, height: 350 };

/** What the city on a card holds right now, typed up and stapled to it. */
export type CityReport = { agents: number; surveillance: number; safehouse: boolean; incident: boolean; team: Affiliation | null };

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

export const THREAT = { width: CARD.height, height: CARD.width };
const SPINE = 66;
const FOOTER = CARD.height - 64;
export const MAP_WINDOW = { left: 58, top: 0, right: THREAT.width, bottom: THREAT.height };

export function cardFrame(id: CityId) {
  const at = CITY_POS[id];
  const scale = Math.max(1.15, 128 / (at.x - MAP_FRAME.x - 5));
  const width = THREAT.width / scale;
  const height = THREAT.height / scale;
  const x = Math.max(MAP_FRAME.x + 5, Math.min(MAP_FRAME.x + MAP_FRAME.width - width - 5, at.x - 198 / scale));
  const y = Math.max(MAP_FRAME.y + 5, Math.min(MAP_FRAME.y + MAP_FRAME.height - height - 5, at.y - 117 / scale));
  return { area: { x, y, width, height }, scale, spot: { x: (at.x - x) * scale, y: (at.y - y) * scale } };
}

export function infectionEdge(paint: Paint, palette: Palette, edition: Edition, id: CityId | null) {
  const covert = edition === "double-agent";
  const green = "#9df560";
  const dark = "#0c412b";
  paint.save();
  paint.fillStyle = covert ? "#087245" : "#8fe95d";
  paint.fillRect(0, 0, 55, id ? 197 : THREAT.height);
  paint.fillStyle = covert ? green : dark;
  paint.fillRect(0, 0, 55, 51);
  paintTracedIcon(paint, "medusa", 27.5, 26, 43, covert ? dark : green);
  if (id) {
    paint.translate(28, 121);
    paint.rotate(-Math.PI / 2);
    paint.fillStyle = covert ? "#fffad9" : dark;
    paint.font = `800 36px ${palette.font.display}`;
    paint.textBaseline = "middle";
    paint.textAlign = "center";
    spaced(paint, 0.8);
    paint.fillText(pack.cityById[id].name.toUpperCase(), 0, 0, 133);
  }
  paint.restore();
}

export function cityEdge(paint: Paint, palette: Palette, id: CityId, edition: Edition, landscape: boolean, small: boolean, infected = false) {
  const city = pack.cityById[id];
  const { color, label } = palette.region[city.region];
  const region = label.toUpperCase();
  const name = city.name.toUpperCase();
  const covert = edition === "double-agent";
  const ink = covert ? inkOn(color, { dark: "#101419", light: "#fffaf0", threshold: 0.2 }) : "#152f42";
  const { width, height } = landscape ? THREAT : CARD;
  const size = landscape ? 59 : 67;
  const cx = size / 2;
  const cy = height - cx;
  const base = height - size;
  const font = `800 ${small ? 47 : landscape ? 36 : 40}px ${palette.font.display}`;
  paint.save();
  paint.textBaseline = "middle";
  paint.font = font;
  spaced(paint, 0.8);
  const length = Math.min(base - (landscape ? 9 : 56), paint.measureText(name).width + 24);
  const top = base - length;
  paint.font = `800 19px ${palette.font.display}`;
  const end = Math.min(width - 4, size + paint.measureText(region).width + 16);
  paint.textAlign = "left";
  if (covert) {
    paint.fillStyle = color;
    paint.fill(new Path2D(`M0 ${top - 5} L${size - 4} ${top + 4} V${cy - 15} H${end} l-7 32 H${size - 4} V${height} H0Z`));
    paint.fillStyle = ink;
  } else {
    const wash = paint.createLinearGradient(0, height - 75, 0, height);
    wash.addColorStop(0, "#05152400");
    wash.addColorStop(0.55, "#071724a8");
    wash.addColorStop(1, "#071524cd");
    paint.fillStyle = wash;
    paint.fillRect(0, height - 75, width, 75);
    const bottom = cy + badgeShapes[city.region].chord * (size - 2) / 56;
    paint.fillStyle = "#fff2d3";
    paint.fillRect(0, top, size - 5, bottom - top);
    paint.fillStyle = color;
    paint.fillRect(0, top, 5, bottom - top);
    paint.fillStyle = "#fff6db";
    paint.shadowColor = "#061a26";
    paint.shadowBlur = 4;
    paint.shadowOffsetY = 1;
  }
  paint.fillText(region, size + 1, cy + 2, end - size - 13);
  paint.restore();

  if (infected) {
    infectionEdge(paint, palette, edition, id);
  } else {
    paint.save();
    paint.translate(small ? cx - 1 : cx - (covert ? 9 : 6), base - length / 2);
    paint.rotate(-Math.PI / 2);
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillStyle = ink;
    paint.font = font;
    spaced(paint, 0.8);
    paint.fillText(name, 0, 0, length - 19);
    if (!small) {
      paint.font = `700 ${landscape ? 12 : 13}px ${palette.font.ui}`;
      spaced(paint, 1.2);
      paint.fillText(city.country.toUpperCase(), 0, landscape ? 21 : 23, length - 20);
    }
    paint.restore();
  }
  paintCityBadge(paint, palette, city.region, city.affiliation, cx - 1, cy, size - 2, covert);
}

export function paintKeypad(paint: Paint, palette: Palette, id: CityId) {
  const digit = pack.cityById[id].keypad;
  paint.save();
  paint.translate(31, 30);
  paint.rotate(digit % 2 ? -0.065 : 0.055);
  paint.fillStyle = "#ffefca";
  paint.shadowColor = "#16090084";
  paint.shadowBlur = 3;
  paint.shadowOffsetY = 2;
  roundedRect(paint, -19, -19, 38, 38, 5);
  paint.fill();
  paint.shadowColor = "transparent";
  roundedRect(paint, -16, -16, 32, 32, 3);
  paint.strokeStyle = "#152f42";
  paint.lineWidth = 1.5;
  paint.stroke();
  paint.font = `800 30px ${palette.font.display}`;
  paint.fillStyle = "#101419";
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText(String(digit), 0, 1, 24);
  paint.restore();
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
  paint.translate(CARD.width - 100, 26);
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
  paperClip(paint, palette, CARD.width - 22, 14, 0.08);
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
  paint.translate(SPINE + 9, 66);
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
  paint.rect(SPINE, 0, CARD.width - SPINE, FOOTER);
  paint.clip();
  if (marks.ruledOut) {
    const red = { color: palette.stamp, width: 9 };
    pencilLine(paint, [[SPINE + 22, 26], [CARD.width - 24, CARD.height - 30]], { ...red, seed: 71 });
    pencilLine(paint, [[CARD.width - 26, 30], [SPINE + 26, CARD.height - 34]], { ...red, seed: 79 });
  }
  if (marks.target) {
    pencilLoop(paint, targetSpot.x, targetSpot.y, 40, 34, { color: palette.stamp, width: 6, seed: 17 });
  }
  paint.restore();
  const stampY = FOOTER - 42;
  const paired = marks.target && marks.shown;
  if (marks.target) stamp(paint, palette, "TARGET", palette.stamp, paired ? 109 : 155, stampY, -0.13, paired ? 0.54 : 0.88);
  if (marks.shown) stamp(paint, palette, "SHOWN", palette.stampBlue, paired ? 199 : 156, stampY, 0.09, paired ? 0.54 : 0.88);
  if (marks.report) reportSlip(paint, palette, marks.report);
  if (marks.here) herePin(paint, palette, marks.here, targetSpot);
  if (marks.counted) countedTag(paint, palette, marks.counted);
}

// The original plates have a regional ink baked in. Replace that hue, preserving paper, shadows and secondary inks.
const plateInk = {
  "north-america": { hue: 282, peak: 157 },
  "south-america": { hue: 206, peak: 168 },
  europe: { hue: 44, peak: 226 },
  africa: { hue: 158, peak: 144 },
  asia: { hue: 24, peak: 240 },
  "pacific-rim": { hue: 2, peak: 222 },
} satisfies Record<RegionId, { hue: number; peak: number }>;
const prints = new WeakMap<HTMLImageElement, { color: string; canvas: HTMLCanvasElement }>();

function regionalArt(image: HTMLImageElement, region: RegionId, color: string, edition: Edition) {
  const cached = prints.get(image);
  if (cached?.color === color) return cached.canvas;
  const { naturalWidth: w, naturalHeight: h } = image;
  const { canvas, context } = makeCanvas(w, h, 1);
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, w, h);
  const { data } = pixels;
  const rgb = Number.parseInt(color.slice(1), 16);
  const ink = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  const source = plateInk[region];
  const covert = edition === "double-agent";
  const peak = covert ? source.peak : (source.peak + Math.max(...ink)) / 2;
  const threshold = covert ? 50 : 24;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    const high = Math.max(r, g, b);
    const low = Math.min(r, g, b);
    const chroma = high - low;
    if (chroma < threshold) continue;
    const hue = 60 * (high === r ? (g - b) / chroma : high === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma);
    const distance = Math.abs((hue - source.hue + 540) % 360 - 180);
    // Double Agent uses flat ink throughout. Fade Riviera's sky wash before it reaches faces and street detail.
    const amount = covert
      ? Math.min(1, (chroma - threshold) / 48, (60 - distance) / 20)
      : Math.min(1, (chroma - threshold) / 70, (38 - distance) / 22) * Math.min(1, (0.6 - i / data.length) / 0.35);
    if (amount <= 0) continue;
    const strength = chroma / peak;
    for (let c = 0; c < 3; c++) {
      const value = data[i + c]!;
      data[i + c] = value + amount * (low + strength * ink[c]! - value);
    }
  }
  context.putImageData(pixels, 0, 0);
  prints.set(image, { color, canvas });
  return canvas;
}

export function paintCityCard(
  palette: Palette, artwork: HTMLImageElement, id: CityId, marks: CardMarks = NO_MARKS, resolution = 4,
  edition: Edition = "riviera", issued = false, small = false,
) {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  const { region } = pack.cityById[id];
  paint.drawImage(regionalArt(artwork, region, palette.region[region].color, edition), 0, 0, CARD.width, CARD.height);
  cityEdge(paint, palette, id, edition, false, small);
  paperGrain(paint, CARD.width, CARD.height, 21, 0.1);
  marksOver(paint, palette, marks, { x: 157, y: 175 });
  if (issued) paintKeypad(paint, palette, id);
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

export function paintCardBack(resolution = 3, edition: Edition = "riviera", threat = false) {
  const { width, height } = threat ? THREAT : CARD;
  const { canvas, context: paint } = makeCanvas(width, height, resolution);
  const covert = edition === "double-agent";
  const ink = threat ? "#a42b1d" : "#152f42";
  const paper = "#fff2d3";
  paint.fillStyle = ink;
  paint.fillRect(0, 0, width, height);
  paint.strokeStyle = paper;
  paint.lineWidth = 1.3;
  if (covert) {
    paint.fillStyle = "#101419";
    paint.fill(new Path2D(`M0 ${height * 0.7} L${width} ${height * 0.18} V${height} H0Z`));
  }
  for (let d = 10; d < 32; d += 4) {
    roundedRect(paint, d, d, width - d * 2, height - d * 2, 5);
    paint.stroke();
  }
  paint.translate(width / 2, height / 2);
  paint.fillStyle = paper;
  if (threat) {
    paint.fill(new Path2D("M-97 0 Q0 -101 97 0 Q0 101 -97 0Z"));
    paint.beginPath();
    paint.arc(0, 0, 42, 0, 2 * Math.PI);
    paint.fillStyle = "#101419";
    paint.fill();
    paint.beginPath();
    paint.arc(14, -14, 10, 0, 2 * Math.PI);
    paint.fillStyle = paper;
    paint.fill();
  } else {
    for (const radius of [51, 63, 75]) {
      paint.beginPath();
      paint.arc(0, 0, radius, 0, Math.PI * 2);
      paint.stroke();
    }
    paint.save();
    paint.rotate(-0.63);
    paint.fill(new Path2D("M64 0 Q60 -6 47 -6 L15 -6 -26 -53 -40 -53 -15 -6 -43 -4 -58 -19 -65 -19 -59 0 -65 19 -58 19 -43 4 -15 6 -40 53 -26 53 15 6 47 6 Q60 6 64 0"));
    paint.restore();
  }
  paint.resetTransform();
  paint.scale(resolution, resolution);
  paperGrain(paint, width, height, 4, 0.17);
  return canvas;
}
