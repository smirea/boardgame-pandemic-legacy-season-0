import { pack } from "@repo/game";
import type { CityId, PassportColor } from "@repo/game";
import { CITY_POS, drawLand } from "#lib/board/mapData.ts";
import { paintRoutes, paintTerrain } from "#lib/board/mapTexture.ts";
import {
  affiliationGlyph,
  makeCanvas,
  paintTracedIcon,
  paperGrain,
  roundedRect,
  spaced,
} from "#lib/board/paint.ts";
import type { Paint } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";
import type { Card, ReferenceSticker } from "./catalog.ts";
import type { Edition } from "./editions.ts";
import { CARD, THREAT, cardFrame, cityEdge, paintCardBack } from "./cityCard.ts";

/** Draws the canonical Surveillance Eye glyph inline at `(cx, cy)` matching `player/1803`. */
function drawSurveillanceEye(paint: Paint, palette: Palette, cx: number, cy: number, r: number, color: string) {
  paint.save();
  paint.strokeStyle = color;
  paint.fillStyle = color;
  paint.lineWidth = Math.max(1.4, r * 0.22);
  paint.beginPath();
  paint.moveTo(cx - r * 1.15, cy);
  paint.quadraticCurveTo(cx, cy - r * 0.95, cx + r * 1.15, cy);
  paint.quadraticCurveTo(cx, cy + r * 0.95, cx - r * 1.15, cy);
  paint.closePath();
  paint.stroke();
  paint.beginPath();
  paint.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  paint.fill();
  paint.fillStyle = palette.margin;
  paint.beginPath();
  paint.arc(cx - r * 0.14, cy - r * 0.12, r * 0.14, 0, Math.PI * 2);
  paint.fill();
  paint.restore();
}

/** Draws a miniature action glyph for the landscape Player Reference Card matching `reference/1`. */
function drawReferenceIcon(
  paint: Paint,
  palette: Palette,
  kind: "drive" | "flight" | "unrecorded" | "agent" | "safehouse" | "share" | "team" | "identify" | "assemble" | "acquire",
  cx: number,
  cy: number,
  r: number,
) {
  paint.save();
  paint.strokeStyle = palette.margin;
  paint.fillStyle = palette.margin;
  paint.lineWidth = 1.4;
  if (kind === "drive" || kind === "team") {
    paint.beginPath();
    paint.arc(cx - r * 0.45, cy + r * 0.35, r * 0.24, 0, Math.PI * 2);
    paint.arc(cx + r * 0.45, cy + r * 0.35, r * 0.24, 0, Math.PI * 2);
    paint.fill();
    roundedRect(paint, cx - r * 0.85, cy - r * 0.42, r * 1.7, r * 0.68, 2);
    paint.fillStyle = kind === "team" ? palette.attention : palette.margin;
    paint.fill();
  } else if (kind === "flight" || kind === "unrecorded") {
    paint.fillStyle = kind === "flight" ? palette.affiliation.allied.color : palette.classified;
    paint.beginPath();
    paint.moveTo(cx + r * 0.9, cy);
    paint.lineTo(cx - r * 0.2, cy - r * 0.72);
    paint.lineTo(cx - r * 0.1, cy - r * 0.15);
    paint.lineTo(cx - r * 0.85, cy - r * 0.2);
    paint.lineTo(cx - r * 0.85, cy + r * 0.2);
    paint.lineTo(cx - r * 0.1, cy + r * 0.15);
    paint.lineTo(cx - r * 0.2, cy + r * 0.72);
    paint.closePath();
    paint.fill();
  } else if (kind === "agent") {
    paint.fillStyle = palette.stamp;
    paint.beginPath();
    paint.ellipse(cx, cy - r * 0.05, r * 0.82, r * 0.22, 0, 0, Math.PI * 2);
    paint.fill();
    paint.beginPath();
    paint.moveTo(cx - r * 0.5, cy - r * 0.05);
    paint.lineTo(cx - r * 0.32, cy - r * 0.72);
    paint.lineTo(cx + r * 0.32, cy - r * 0.72);
    paint.lineTo(cx + r * 0.5, cy - r * 0.05);
    paint.closePath();
    paint.fill();
  } else if (kind === "safehouse") {
    paint.fillStyle = palette.margin;
    paint.fillRect(cx - r * 0.68, cy - r * 0.65, r * 1.36, r * 1.3);
    paint.fillStyle = palette.referenceCard;
    for (const gx of [-0.34, 0.08]) {
      for (const gy of [-0.42, -0.02]) {
        paint.fillRect(cx + r * gx, cy + r * gy, r * 0.26, r * 0.24);
      }
    }
  } else if (kind === "share") {
    paint.strokeStyle = palette.attention;
    paint.lineWidth = 1.6;
    paint.beginPath();
    paint.moveTo(cx - r * 0.7, cy - r * 0.25);
    paint.lineTo(cx + r * 0.7, cy - r * 0.25);
    paint.moveTo(cx + r * 0.35, cy - r * 0.58);
    paint.lineTo(cx + r * 0.7, cy - r * 0.25);
    paint.lineTo(cx + r * 0.35, cy + r * 0.08);
    paint.moveTo(cx + r * 0.7, cy + r * 0.32);
    paint.lineTo(cx - r * 0.7, cy + r * 0.32);
    paint.moveTo(cx - r * 0.35, cy - r * 0.02);
    paint.lineTo(cx - r * 0.7, cy + r * 0.32);
    paint.lineTo(cx - r * 0.35, cy + r * 0.64);
    paint.stroke();
  } else if (kind === "assemble") {
    affiliationGlyph(paint, "compass-star", cx, cy, r * 0.85, palette.affiliation.allied.color);
  } else {
    // Target crosshair for identify & acquire
    paint.strokeStyle = kind === "acquire" ? palette.stamp : palette.attention;
    paint.lineWidth = 1.5;
    paint.beginPath();
    paint.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
    paint.moveTo(cx - r * 0.9, cy);
    paint.lineTo(cx + r * 0.9, cy);
    paint.moveTo(cx, cy - r * 0.9);
    paint.lineTo(cx, cy + r * 0.9);
    paint.stroke();
  }
  paint.restore();
}

function wrapLines(paint: Paint, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (paint.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fitCopy(
  paint: Paint, text: string, font: string, x: number, y: number, width: number, height: number, largest: number,
) {
  for (let size = largest; size >= 7; size -= 0.5) {
    paint.font = font.replace("%", String(size));
    const lines = text.split(/\n+/).flatMap(line => wrapLines(paint, line, width));
    if (lines.length * (size + 2) > height) continue;
    lines.forEach((line, index) => paint.fillText(line, x, y + index * (size + 2), width));
    return;
  }
  throw new Error(`Text exceeds the card's print area: ${text}`);
}

export function paintDeckBack(
  palette: Palette, kind: "Threat" | "Temporary alias" | "Legacy", resolution: number, edition: Edition = "riviera",
) {
  if (kind === "Threat") return paintCardBack(palette, resolution, edition, true);
  const { width, height } = CARD;
  const { canvas, context: paint } = makeCanvas(width, height, resolution);
  const ink = kind === "Legacy" ? palette.ink : palette.classifiedDeep;
  paint.fillStyle = ink;
  paint.fillRect(0, 0, width, height);
  paint.strokeStyle = palette.margin;
  paint.lineWidth = 4;
  roundedRect(paint, 10, 10, width - 20, height - 20, 10);
  paint.stroke();
  paint.save();
  paint.clip();
  paint.translate(width / 2, height / 2);
  paint.globalAlpha = 0.48;
  paint.lineWidth = 1.1;
  for (let i = 0; i < 36; i++) {
    paint.rotate(Math.PI / 18);
    paint.beginPath();
    paint.moveTo(0, 90);
    paint.lineTo(14, 225);
    paint.stroke();
  }
  paint.globalAlpha = 1;
  for (const r of [79, 84]) {
    paint.beginPath();
    paint.arc(0, 0, r, 0, Math.PI * 2);
    paint.stroke();
  }
  if (kind === "Temporary alias") drawSurveillanceEye(paint, palette, 0, 0, 52, palette.margin);
  else affiliationGlyph(paint, "compass-star", 0, 0, 60, palette.margin);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.font = `800 24px ${palette.font.display}`;
  spaced(paint, 2.4);
  for (let i = 0; i < 2; i++) {
    paint.rotate(Math.PI);
    paint.fillStyle = ink;
    paint.fillRect(-114, 95, 228, 46);
    paint.fillStyle = palette.margin;
    paint.fillText(kind.toUpperCase(), 0, 118, 204);
  }
  paint.restore();
  paperGrain(paint, width, height, 63, 0.22);
  return canvas;
}

export function paintDocumentCard(
  palette: Palette, title: string, text: string,
  { resolution = 3, landscape = false, withMarks = false }: { resolution?: number; landscape?: boolean; withMarks?: boolean } = {},
) {
  const width = landscape ? CARD.height : CARD.width;
  const height = landscape ? CARD.width : CARD.height;
  const { canvas, context: paint } = makeCanvas(width, height, resolution);
  const ink = title.startsWith("Operations") ? palette.stampInk.allied : palette.ink;
  paint.fillStyle = palette.margin;
  paint.fillRect(0, 0, width, height);
  paint.strokeStyle = ink;
  paint.lineWidth = 1.5;
  paint.strokeRect(9, 9, width - 18, height - 18);
  paint.fillStyle = ink;
  paint.fillRect(9, 9, width - 18, 38);
  paint.font = `800 18px ${palette.font.display}`;
  paint.textBaseline = "middle";
  paint.fillStyle = palette.margin;
  paint.fillText(title.toUpperCase(), 18, 29, width - 36);
  paint.fillStyle = palette.stampInk.soviet;
  paint.fillRect(9, 49, width - 18, 3);
  paint.fillStyle = palette.ink;
  paint.textBaseline = "top";
  fitCopy(paint, text, `600 %px ${palette.font.ui}`, 19, 65, width - 38, height - (withMarks ? 121 : 84), 19);
  paperGrain(paint, width, height, 57, 0.2);
  return canvas;
}

function threatMap(paint: Paint, palette: Palette, map: HTMLImageElement, id: CityId, covert: boolean) {
  const { area, scale, spot } = cardFrame(id);
  const { color } = palette.region[pack.cityById[id].region];
  const paper = "#fff2d3";
  paint.save();
  paint.scale(scale, scale);
  paint.translate(-area.x, -area.y);
  paintTerrain(paint, map);
  paint.save();
  paint.globalCompositeOperation = "color";
  paint.fillStyle = covert ? color : "#27acc2";
  paint.fillRect(area.x, area.y, area.width, area.height);
  paint.beginPath();
  drawLand(paint);
  paint.fillStyle = color;
  paint.fill();
  paint.restore();
  paint.save();
  paint.globalAlpha = covert ? 0.85 : 0.3;
  paint.fillStyle = covert ? "#132634" : "#12667b";
  paint.fillRect(area.x, area.y, area.width, area.height);
  paint.fillStyle = color;
  paint.fill();
  paint.globalAlpha = covert ? 0.07 : 0.23;
  paint.fillStyle = paper;
  paint.fill();
  paint.restore();
  paint.lineWidth = covert ? 1.4 : 2.7;
  paint.strokeStyle = paper;
  paint.stroke();
  paint.lineWidth = 0.65;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.save();
  paint.globalAlpha = 0.22;
  paint.fillStyle = covert ? palette.ink : paper;
  if (covert) {
    for (let x = area.x; x < area.x + area.width; x += 4) {
      for (let y = area.y; y < area.y + area.height; y += 4) paint.fillRect(x, y, 1.5, 1.5);
    }
  } else {
    for (let x = area.x; x < area.x + area.width; x += 36) paint.fillRect(x, area.y, 1, area.height);
    for (let y = area.y; y < area.y + area.height; y += 36) paint.fillRect(area.x, y, area.width, 1);
  }
  paint.restore();
  paint.setLineDash([3, 5]);
  paintRoutes(paint, palette, 0.34);
  paint.setLineDash([]);
  paintRoutes(paint, palette, 0.82, id);
  for (const city of pack.cities) {
    if (city.id === id) continue;
    const { x, y } = CITY_POS[city.id];
    paint.beginPath();
    paint.arc(x, y, 3.4, 0, 2 * Math.PI);
    paint.fillStyle = paper;
    paint.fill();
    paint.lineWidth = 1.5;
    paint.stroke();
  }
  paint.restore();

  paint.save();
  paint.translate(spot.x, spot.y);
  paint.beginPath();
  for (const r of [21, 40, 59]) {
    paint.moveTo(r, 0);
    paint.arc(0, 0, r, 0, Math.PI * 2);
  }
  for (let i = 0; i < 4; i++) {
    paint.rotate(Math.PI / 2);
    paint.moveTo(0, 46);
    paint.lineTo(0, 70);
  }
  paint.lineWidth = 3.5;
  paint.strokeStyle = "#fff5dfce";
  paint.stroke();
  paint.lineWidth = 1.6;
  paint.strokeStyle = covert ? palette.ink : "#a51c12";
  paint.stroke();
  paint.beginPath();
  paint.arc(0, 0, 9, 0, Math.PI * 2);
  paint.fillStyle = palette.stamp;
  paint.fill();
  paint.lineWidth = 3;
  paint.strokeStyle = paper;
  paint.stroke();
  paint.restore();
}

export function paintThreatCard(
  palette: Palette, map: HTMLImageElement | null, id: CityId | null, resolution: number,
  edition: Edition, small: boolean, infection?: number,
) {
  const { width, height } = THREAT;
  const { canvas, context: paint } = makeCanvas(width, height, resolution);
  if (id && map) {
    threatMap(paint, palette, map, id, edition === "double-agent");
    cityEdge(paint, palette, id, edition, true, small, infection !== undefined);
  } else {
    paint.fillStyle = palette.manila;
    paint.fillRect(0, 0, width, height);
    paint.strokeStyle = palette.inkMuted;
    paint.lineWidth = 2;
    paint.beginPath();
    paint.moveTo(25, 165);
    paint.lineTo(325, 165);
    paint.stroke();
    paint.fillStyle = palette.inkMuted;
    paint.font = `700 16px ${palette.font.typewriter}`;
    paint.fillText("CITY NAME", 25, 187);
  }
  if (infection !== undefined) {
    paint.fillStyle = palette.ink;
    paint.fillRect(0, 0, 52, 32);
    paint.fillRect(width - 158, 0, 158, 41);
    paint.fillStyle = palette.medusa;
    paint.font = `800 23px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.fillText("INFECTION", width - 79, 28);
    paintTracedIcon(paint, "medusa", infection ? 14 : 26, 16, 23, palette.medusa);
    if (infection) paint.fillText(String(infection), 37, 24);
  }
  paperGrain(paint, width, height, 87, 0.14);
  return canvas;
}

/** Splits trailing timing instructions ("Play any time..." / "Play during...") out of canonical event card text. */
export function splitEventCopy(rawBody: string, explicitTiming?: string): { body: string; timing: string } {
  const clean = rawBody.replace(/\s+/g, " ").trim();
  const timingMatch = /(Play (?:any time|during [^.]+)\.(?:\s*You may play[^.]+\.)?(?:\s*Not an action\.)?)$/i.exec(clean);
  if (!timingMatch) {
    return { body: clean, timing: explicitTiming?.trim() || "Play any time. Not an action." };
  }
  let bodyPart = clean.slice(0, timingMatch.index).trim();
  let timingPart = timingMatch[1]!.trim();
  // Keep special mid-sentence rules (e.g., Counter-Intelligence escalation window) inside the card body, timing strictly in the crease
  const midWindow = /(You may play[^.]+\.)/i.exec(timingPart);
  if (midWindow) {
    bodyPart = `${bodyPart} ${midWindow[1]!.trim()}`.trim();
    timingPart = timingPart.replace(midWindow[1]!, "").replace(/\s+/g, " ").trim();
  }
  const compactTiming = timingPart.replace("during the Do Actions step of a turn", "during Do Actions");
  return {
    body: bodyPart,
    timing: explicitTiming?.trim() || compactTiming,
  };
}

type PlayerInsert = Extract<Card["face"], { art: string }>;

export function paintPlayerInsert(
  palette: Palette, art: HTMLImageElement, face: PlayerInsert, title: string, text: string,
  edition: Edition, resolution: number,
) {
  const { width, height } = CARD;
  const { canvas, context: paint } = makeCanvas(width, height, resolution);
  const covert = edition === "double-agent";
  const paper = "#fff2d3";
  const ink = "#101419";
  const region = face.kind === "satellite" ? palette.region[face.region] : null;
  const medical = face.kind === "symptom" || face.kind === "relapse";
  const accent = region?.color ?? (medical ? palette.medusa : face.kind === "event" ? "#116677" : palette.stamp);
  const light = medical || (face.kind === "satellite" && (face.region === "europe" || face.region === "asia"));
  const titleInk = covert ? (light ? ink : paper) : ink;
  const edge = 53;
  const artHeight = face.kind === "escalation" ? 154 : 190;
  const scale = Math.max((width - edge) / art.width, artHeight / art.height);
  const w = art.width * scale;
  const h = art.height * scale;
  paint.fillStyle = covert ? ink : paper;
  paint.fillRect(0, 0, width, height);
  paint.save();
  paint.beginPath();
  paint.rect(edge, 0, width - edge, artHeight);
  paint.clip();
  paint.drawImage(art, (width + edge - w) / 2, (artHeight - h) / 2, w, h);
  if (covert) {
    paint.globalCompositeOperation = "color";
    paint.fillStyle = accent;
    paint.fillRect(edge, 0, width - edge, artHeight);
    paint.globalCompositeOperation = "overlay";
    paint.fillStyle = ink;
    paint.globalAlpha = 0.4;
    paint.fillRect(edge, 0, width - edge, artHeight);
  }
  paint.restore();

  paint.fillStyle = accent;
  paint.fillRect(0, 0, covert ? edge : 5, height);
  paint.fillRect(edge, artHeight, width - edge, 5);
  paint.fillRect(0, height - edge, edge, edge);
  paint.fillStyle = light ? ink : paper;
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  if (medical || region) {
    paintTracedIcon(paint, region ? "satellite" : "medusa", edge / 2, height - edge / 2, 37, paint.fillStyle);
  } else {
    paint.font = `800 ${face.kind === "event" ? 17 : 42}px ${palette.font.display}`;
    paint.fillText(face.kind === "event" ? "EVENT" : "↑", edge / 2, height - edge / 2, edge - 7);
  }
  paint.save();
  paint.translate(edge / 2 + 2, height - edge - 11);
  paint.rotate(-Math.PI / 2);
  paint.textAlign = "left";
  paint.fillStyle = titleInk;
  paint.font = `800 36px ${palette.font.display}`;
  spaced(paint, 1);
  paint.fillText(title.toUpperCase(), 0, 0, height - edge - 22);
  paint.restore();

  const left = edge + 11;
  const room = width - left - 11;
  const center = left + room / 2;
  const bodyInk = covert ? paper : ink;
  paint.fillStyle = bodyInk;
  paint.font = `800 19px ${palette.font.display}`;
  spaced(paint, 1);
  const event = face.kind === "event" ? splitEventCopy(text) : null;
  const heading = region ? "SATELLITE LAUNCH" : medical ? (face.kind === "relapse" ? "RELAPSE" : "SYMPTOM") : "EVENT";
  if (face.kind === "escalation") {
    paint.textAlign = "left";
    paint.textBaseline = "top";
    const steps = [
      ["Increase threat", "Advance the Threat Level marker one space."],
      ["Add agents", "Draw the bottom Threat card. Add 3 agents there, then discard it."],
      ["Intensify", "Shuffle the Threat discard pile onto the Threat deck."],
    ] as const;
    for (const [i, [name, rule]] of steps.entries()) {
      const top = artHeight + 13 + i * 60;
      paint.font = `800 16px ${palette.font.display}`;
      spaced(paint, 0.8);
      paint.fillText(`${i + 1}  ${name.toUpperCase()}`, left, top, room);
      spaced(paint, 0);
      fitCopy(paint, rule, `600 %px ${palette.font.ui}`, left, top + 18, room, 38, 12);
    }
  } else {
    if (!event) paint.fillText(heading, center, artHeight + 22, room);
    spaced(paint, 0);
    paint.textBaseline = "top";
    const body = event?.body ?? (region ? `Add a Satellite token to ${region.label}. Every city in this region gains 1 surveillance.` : text);
    const top = artHeight + (event ? 18 : 39);
    fitCopy(paint, body, `600 %px ${palette.font.ui}`, center, top, room, height - top - 40, 15);
    const timing = event?.timing ?? (face.kind === "symptom" ? "Counts toward hand limit" : "Resolve and discard");
    paint.fillStyle = covert ? paper : ink;
    paint.fillRect(edge, height - 33, width - edge, 33);
    paint.fillStyle = covert ? ink : paper;
    paint.font = `800 14px ${palette.font.display}`;
    paint.textBaseline = "middle";
    paint.fillText(timing, center, height - 16, room);
  }
  paperGrain(paint, width, height, 73, 0.16);
  return canvas;
}

export function paintTemporaryAliasCard(
  palette: Palette,
  affiliation: "allied" | "neutral" | "soviet",
  title: string,
  body: string,
  cover: string,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  const aff = palette.affiliation[affiliation];

  paint.fillStyle = palette.securityPaper;
  paint.fillRect(0, 0, CARD.width, CARD.height);

  // Ornamental dashed perimeter frame matching printed Temporary Alias stock
  paint.strokeStyle = palette.inkMuted;
  paint.lineWidth = 1.6;
  paint.setLineDash([3, 3]);
  paint.strokeRect(7, 54, CARD.width - 14, CARD.height - 61);
  paint.setLineDash([]);

  // Charcoal-halftone / affiliation top header
  paint.fillStyle = aff.cover;
  paint.fillRect(0, 0, CARD.width, 48);
  paint.fillStyle = palette.foil;
  paint.fillRect(0, 48, CARD.width, 2.5);

  paint.fillStyle = palette.margin;
  paint.font = `800 22px ${palette.font.display}`;
  spaced(paint, 3);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("TEMPORARY ALIAS", CARD.width / 2 + 1.5, 25);

  // Clipped anonymous bearer silhouette photo card on left + blue official circular seal on right
  paint.save();
  paint.translate(58, 102);
  paint.rotate(-0.04);
  paint.fillStyle = palette.manilaDeep;
  paint.fillRect(-38, -36, 76, 72);
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.6;
  paint.strokeRect(-38, -36, 76, 72);
  paint.fillStyle = palette.ink;
  paint.beginPath();
  paint.arc(0, -10, 14, 0, Math.PI * 2);
  paint.fill();
  paint.beginPath();
  paint.ellipse(0, 26, 26, 18, 0, Math.PI, Math.PI * 2);
  paint.fill();
  // Wire paperclip across top-left corner
  paint.strokeStyle = palette.inkMuted;
  paint.lineWidth = 2.2;
  roundedRect(paint, -44, -28, 22, 10, 5);
  paint.stroke();
  paint.restore();

  // Official circular blue agency seal stamp on right
  paint.save();
  paint.translate(168, 102);
  paint.rotate(0.14);
  paint.globalAlpha = 0.72;
  paint.strokeStyle = palette.stampBlue;
  paint.lineWidth = 2;
  paint.beginPath();
  paint.arc(0, 0, 32, 0, Math.PI * 2);
  paint.stroke();
  paint.lineWidth = 1;
  paint.beginPath();
  paint.arc(0, 0, 26, 0, Math.PI * 2);
  paint.stroke();
  affiliationGlyph(paint, aff.icon, 0, 0, 17, palette.stampBlue);
  paint.restore();

  // Role title & crosshair bullet ability
  paint.fillStyle = palette.ink;
  paint.font = `800 18px ${palette.font.display}`;
  spaced(paint, 0.8);
  paint.textAlign = "left";
  paint.textBaseline = "top";
  paint.fillText(`${title.toUpperCase()}:`, 18, 152, CARD.width - 36);

  // High-contrast ink target crosshair matching `alias/temporary-1`.
  paint.save();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.5;
  paint.beginPath();
  paint.arc(26, 186, 4.6, 0, Math.PI * 2);
  paint.moveTo(19, 186);
  paint.lineTo(33, 186);
  paint.moveTo(26, 179);
  paint.lineTo(26, 193);
  paint.stroke();
  paint.restore();
  paint.fillStyle = palette.ink;
  paint.font = `500 12.5px ${palette.font.ui}`;
  spaced(paint, 0);
  fitCopy(paint, body, `500 %px ${palette.font.ui}`, 40, 177, CARD.width - 54, 64, 13);

  paint.fillStyle = palette.manilaDeep;
  paint.fillRect(14, 244, CARD.width - 28, 82);
  paint.strokeStyle = palette.ink;
  paint.globalAlpha = 0.35;
  paint.strokeRect(14, 244, CARD.width - 28, 82);
  paint.globalAlpha = 1;

  paint.fillStyle = palette.ink;
  paint.font = `800 13px ${palette.font.display}`;
  spaced(paint, 1);
  paint.fillText("COVER", 22, 252);
  paint.font = `italic 500 11.5px ${palette.font.ui}`;
  spaced(paint, 0);
  fitCopy(paint, cover, `italic 500 %px ${palette.font.ui}`, 22, 270, CARD.width - 44, 54, 11.5);

  paperGrain(paint, CARD.width, CARD.height, 163, 0.16);
  return canvas;
}

/**
 * Landscape 2-column 1962 Player Reference Card matching `reference/1` (`cbbe8deb...jpg`):
 * full canonical 10-action list with inline action glyphs and legible rules text.
 */
export function paintReferenceCard(
  palette: Palette,
  seat: PassportColor,
  resolution = 3,
  stickers: readonly ReferenceSticker[] = [],
): HTMLCanvasElement {
  const W = 436;
  const stickerPitch = 63;
  const H = 270 + Math.ceil(stickers.length / 2) * stickerPitch;
  const { canvas, context: paint } = makeCanvas(W, H, resolution);
  paint.fillStyle = palette.referenceCard;
  paint.fillRect(0, 0, W, H);

  // Subtle archival inner border
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.28;
  paint.lineWidth = 1.4;
  roundedRect(paint, 8, 8, W - 16, H - 16, 6);
  paint.stroke();
  paint.globalAlpha = 1;

  paint.fillStyle = palette.margin;
  paint.font = `800 20px ${palette.font.display}`;
  spaced(paint, 2.4);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  paint.fillText("ACTIONS · DO UP TO 4 PER TURN", 18, 26);

  // Seat badge top-right
  paint.beginPath();
  paint.arc(W - 26, 26, 10, 0, Math.PI * 2);
  paint.fillStyle = palette.seat[seat].color;
  paint.fill();
  paint.strokeStyle = palette.margin;
  paint.lineWidth = 2;
  paint.stroke();

  const actions: [
    "drive" | "flight" | "unrecorded" | "agent" | "safehouse" | "share" | "team" | "identify" | "assemble" | "acquire",
    string,
    string,
  ][] = [
    ["drive", "DRIVE / FERRY", "Move to a connected city."],
    ["flight", "COMMERCIAL FLIGHT", "Reveal Allied / discard Neutral."],
    ["unrecorded", "UNRECORDED FLIGHT", "Discard current city; fly anywhere."],
    ["agent", "NEUTRALIZE AGENT", "Remove 1 enemy agent here."],
    ["safehouse", "BUILD SAFEHOUSE", "Discard current city card here."],
    ["share", "SHARE INTEL", "Give/take current city card here."],
    ["team", "DRIVE / FERRY TEAM", "Move a team to an adjacent city."],
    ["identify", "IDENTIFY TARGET", "At safehouse: 3 cards of region."],
    ["assemble", "ASSEMBLE TEAM", "At safehouse: 5 of affiliation."],
    ["acquire", "ACQUIRE TARGETS", "Teams in targets complete op."],
  ];

  const colW = (W - 40) / 2;
  const rowH = 40;
  actions.forEach(([icon, head, sub], idx) => {
    const col = idx < 5 ? 0 : 1;
    const row = idx % 5;
    const x = 16 + col * (colW + 8);
    const y = 46 + row * (rowH + 3);

    roundedRect(paint, x, y, colW, rowH - 2, 4);
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.28;
    paint.fill();
    paint.strokeStyle = palette.margin;
    paint.globalAlpha = 0.24;
    paint.lineWidth = 1;
    paint.stroke();
    paint.globalAlpha = 1;

    drawReferenceIcon(paint, palette, icon, x + 16, y + rowH / 2 - 1, 9);

    paint.textAlign = "left";
    paint.textBaseline = "top";
    paint.fillStyle = palette.margin;
    paint.font = `800 11.5px ${palette.font.display}`;
    spaced(paint, 0.7);
    paint.fillText(head, x + 31, y + 6);

    paint.fillStyle = palette.manila;
    paint.font = `500 10px ${palette.font.ui}`;
    spaced(paint, 0);
    paint.fillText(sub, x + 31, y + 21, colW - 36);
  });

  stickers.forEach((sticker, index) => {
    const x = 16 + (index % 2) * (colW + 8);
    const y = 261 + Math.floor(index / 2) * stickerPitch;
    drawReferenceLabel(paint, palette, sticker, x, y);
  });

  paperGrain(paint, W, H, 191, 0.26);
  return canvas;
}

type Label = Pick<ReferenceSticker, "title" | "text">;

function drawReferenceLabel(paint: Paint, palette: Palette, { title, text }: Label, x: number, y: number) {
  roundedRect(paint, x, y, 198, 58, 3);
  paint.fillStyle = palette.manila;
  paint.fill();
  paint.fillStyle = palette.ink;
  paint.textBaseline = "top";
  paint.font = `800 11.5px ${palette.font.display}`;
  paint.fillText(title, x + 6, y + 4, 186);
  fitCopy(paint, text, `500 %px ${palette.font.ui}`, x + 6, y + 18, 186, 38, 10);
}

export function paintReferenceLabel(palette: Palette, label: Label) {
  const { canvas, context } = makeCanvas(198, 58, 3);
  drawReferenceLabel(context, palette, label, 0, 0);
  paperGrain(context, 198, 58, 191, 0.26);
  return canvas;
}
