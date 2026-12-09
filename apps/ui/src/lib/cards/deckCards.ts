import { pack } from "@repo/game";
import type { CityId, PassportColor, RegionId } from "@repo/game";
import { CITY_POS, MAP_FRAME } from "#lib/board/mapData.ts";
import { paintRoutes, paintTerrain } from "#lib/board/mapTexture.ts";
import {
  affiliationGlyph,
  makeCanvas,
  medallion,
  paperGrain,
  regionPattern,
  roundedRect,
  spaced,
} from "#lib/board/paint.ts";
import type { Paint } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";
import { CARD } from "./cityCard.ts";

export type DeckCardKind =
  | "threat"
  | "infection"
  | "event"
  | "escalation"
  | "satellite"
  | "symptom"
  | "operations"
  | "temp-alias"
  | "reference";

export type DeckArtSet = {
  eventAirlift?: HTMLImageElement;
  escalationAlert?: HTMLImageElement;
  satelliteOrbit?: HTMLImageElement;
  symptomMemory?: HTMLImageElement;
};

/** Draws the canonical Surveillance Eye glyph inline at `(cx, cy)` matching `DESIGN.md` §6 and `player/1803`. */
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

function drawAgentBadge(paint: Paint, palette: Palette, cx: number, cy: number, radius: number) {
  paint.save();
  paint.beginPath();
  paint.arc(cx, cy, radius, 0, Math.PI * 2);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.lineWidth = 2.4;
  paint.strokeStyle = palette.ink;
  paint.stroke();

  // Fedora + sunglasses silhouette matching threat/moscow scan.
  paint.fillStyle = palette.ink;
  paint.beginPath();
  paint.ellipse(cx, cy - 2, radius * 0.64, radius * 0.14, 0, 0, Math.PI * 2);
  paint.fill();
  paint.beginPath();
  paint.moveTo(cx - radius * 0.42, cy - 2);
  paint.lineTo(cx - radius * 0.28, cy - radius * 0.56);
  paint.lineTo(cx, cy - radius * 0.42);
  paint.lineTo(cx + radius * 0.28, cy - radius * 0.56);
  paint.lineTo(cx + radius * 0.42, cy - 2);
  paint.closePath();
  paint.fill();
  paint.fillRect(cx - radius * 0.42, cy + radius * 0.12, radius * 0.34, radius * 0.24);
  paint.fillRect(cx + radius * 0.08, cy + radius * 0.12, radius * 0.34, radius * 0.24);
  paint.fillRect(cx - radius * 0.1, cy + radius * 0.18, radius * 0.2, radius * 0.07);
  paint.restore();
}

/**
 * Threat Deck City Card matching `threat/moscow` scan (`f50a156f5be0-20.webp`):
 * region pattern banner, vertical city tab, Enemy Agent badge, radar reticle map crop, and black INCIDENT bar.
 */
export function paintThreatCard(
  palette: Palette,
  mapBase: HTMLImageElement,
  cityId: CityId,
  incidentTitle: string,
  incidentText: string,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  const city = pack.cities.find((c) => c.id === cityId)!;
  const region = palette.region[city.region];

  // Muted surveillance map crop background.
  const at = CITY_POS[cityId];
  const view = 310;
  const scale = CARD.width / view;
  const areaW = view;
  const areaH = CARD.height / scale;
  const ax = Math.max(MAP_FRAME.x + 4, Math.min(MAP_FRAME.x + MAP_FRAME.width - areaW - 4, at.x - 146 / scale));
  const ay = Math.max(MAP_FRAME.y + 4, Math.min(MAP_FRAME.y + MAP_FRAME.height - areaH - 4, at.y - 165 / scale));

  paint.save();
  paint.translate(-ax * scale, -ay * scale);
  paint.scale(scale, scale);
  paintTerrain(paint, palette, mapBase, { x: ax, y: ay, width: areaW, height: areaH }, { color: palette.inkMuted, strength: 0.72 });
  paintRoutes(paint, palette, 0.45, cityId);
  paint.restore();

  // Surveillance wash to match taupe archival print.
  paint.save();
  paint.fillStyle = palette.inkMuted;
  paint.globalAlpha = 0.56;
  paint.fillRect(0, 0, CARD.width, CARD.height);
  paint.restore();

  // Concentric radar rings centered on the city.
  const cx = 148;
  const cy = 152;
  paint.save();
  paint.strokeStyle = palette.ink;
  paint.globalAlpha = 0.45;
  paint.lineWidth = 1.1;
  for (const r of [16, 32, 50, 70]) {
    paint.beginPath();
    paint.arc(cx, cy, r, 0, Math.PI * 2);
    paint.stroke();
  }
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.85;
  paint.beginPath();
  paint.arc(cx, cy, 4.2, 0, Math.PI * 2);
  paint.fill();
  paint.restore();

  // Top region geometric pattern bar.
  paint.fillStyle = regionPattern(paint, region.pattern, region.color, region.tint);
  paint.fillRect(0, 0, CARD.width, 38);
  paint.fillStyle = palette.ink;
  paint.fillRect(0, 38, CARD.width, 2);

  // Left vertical rounded city plate (auto-fitted so long country names like GERMAN DEMOCRATIC REPUBLIC never clip).
  paint.save();
  roundedRect(paint, 12, -10, 56, 224, 24);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.lineWidth = 2;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.clip();
  paint.translate(42, 16);
  paint.rotate(Math.PI / 2);
  paint.fillStyle = palette.ink;
  const upperCity = city.name.toUpperCase();
  const maxPlateSpan = 172;
  let cityFontSize = 26;
  spaced(paint, 1.2);
  do {
    paint.font = `800 ${cityFontSize}px ${palette.font.display}`;
    if (paint.measureText(upperCity).width <= maxPlateSpan) break;
    cityFontSize -= 1.5;
  } while (cityFontSize > 16);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  paint.fillText(upperCity, 0, -5);

  paint.fillStyle = palette.inkMuted;
  const upperCountry = city.country.toUpperCase();
  let countryFontSize = 11.5;
  spaced(paint, 0.25);
  do {
    paint.font = `700 ${countryFontSize}px ${palette.font.typewriter}`;
    if (paint.measureText(upperCountry).width <= maxPlateSpan) break;
    countryFontSize -= 0.75;
    if (countryFontSize < 9.5) spaced(paint, 0);
  } while (countryFontSize > 7.5);
  paint.fillText(upperCountry, 0, 16);
  paint.restore();

  // Top-right Enemy Agent medallion.
  drawAgentBadge(paint, palette, CARD.width - 42, 42, 29);

  // Bottom dark INCIDENT bar.
  const barY = CARD.height - 98;
  paint.fillStyle = palette.ink;
  paint.fillRect(0, barY, CARD.width, 98);
  paint.fillStyle = palette.stamp;
  paint.fillRect(0, barY, CARD.width, 3);

  // Vertical "INCIDENT" side label.
  paint.save();
  paint.translate(18, barY + 50);
  paint.rotate(-Math.PI / 2);
  paint.fillStyle = palette.manilaDeep;
  paint.font = `800 12px ${palette.font.display}`;
  spaced(paint, 3);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("INCIDENT", 0, 0);
  paint.restore();

  paint.fillStyle = palette.margin;
  const upperInc = incidentTitle.toUpperCase();
  let incTitleSize = 17;
  spaced(paint, 1.0);
  do {
    paint.font = `800 ${incTitleSize}px ${palette.font.display}`;
    if (paint.measureText(upperInc).width <= CARD.width - 44) break;
    incTitleSize -= 1;
  } while (incTitleSize > 12);
  paint.textAlign = "left";
  paint.textBaseline = "top";
  paint.fillText(upperInc, 34, barY + 10);

  paint.fillStyle = palette.manila;
  spaced(paint, 0);
  let incBodySize = 12;
  let incLines: string[] = [];
  do {
    paint.font = `500 ${incBodySize}px ${palette.font.ui}`;
    incLines = wrapLines(paint, incidentText, CARD.width - 46);
    if (incLines.length <= 4 && incLines.length * (incBodySize + 3) <= 64) break;
    incBodySize -= 0.8;
  } while (incBodySize > 9.2);
  const incStep = incBodySize + 3;
  incLines.forEach((line, idx) => {
    paint.fillText(line, 34, barY + 32 + idx * incStep);
  });

  paperGrain(paint, CARD.width, CARD.height, 44, 0.16);
  return canvas;
}

/**
 * MEDUSA Infection Card (Box 0001 / Rules B, Y, Z):
 * chartreuse-olive biohazard archival card with written-in exposed city name, biohazard emblem, and Outbreak rule band.
 */
export function paintInfectionCard(
  palette: Palette,
  mapBase: HTMLImageElement,
  cityId: CityId,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  const city = pack.cities.find((c) => c.id === cityId)!;

  // Muted chartreuse-olive biohazard map wash
  const at = CITY_POS[cityId];
  const view = 310;
  const scale = CARD.width / view;
  const areaW = view;
  const areaH = CARD.height / scale;
  const ax = Math.max(MAP_FRAME.x + 4, Math.min(MAP_FRAME.x + MAP_FRAME.width - areaW - 4, at.x - 125 / scale));
  const ay = Math.max(MAP_FRAME.y + 4, Math.min(MAP_FRAME.y + MAP_FRAME.height - areaH - 4, at.y - 150 / scale));

  paint.save();
  paint.translate(-ax * scale, -ay * scale);
  paint.scale(scale, scale);
  paintTerrain(paint, palette, mapBase, { x: ax, y: ay, width: areaW, height: areaH }, { color: palette.medusa, strength: 0.78 });
  paintRoutes(paint, palette, 0.35, cityId);
  paint.restore();

  paint.save();
  paint.fillStyle = palette.medusa;
  paint.globalAlpha = 0.5;
  paint.fillRect(0, 0, CARD.width, CARD.height);
  paint.restore();

  // Top biohazard header strip
  paint.fillStyle = palette.ink;
  paint.fillRect(0, 0, CARD.width, 46);
  paint.fillStyle = palette.medusa;
  paint.fillRect(0, 44, CARD.width, 4);
  paint.fillStyle = palette.medusa;
  paint.font = `800 18px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  paint.fillText("MEDUSA INFECTION", 16, 23);

  // Biohazard medallion top-right
  const bx = CARD.width - 34;
  const by = 48;
  paint.save();
  paint.fillStyle = palette.medusa;
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2.4;
  paint.beginPath();
  paint.arc(bx, by, 23, 0, Math.PI * 2);
  paint.fill();
  paint.stroke();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 3.2;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
    paint.beginPath();
    paint.arc(bx + Math.cos(a) * 7.5, by + Math.sin(a) * 7.5, 6.8, 0, Math.PI * 2);
    paint.stroke();
  }
  paint.fillStyle = palette.medusa;
  paint.beginPath();
  paint.arc(bx, by, 3.6, 0, Math.PI * 2);
  paint.fill();
  paint.restore();

  // Write-in exposed city plate (authentic Season 0 write-in Infection card band)
  roundedRect(paint, 16, 118, CARD.width - 32, 76, 4);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2;
  paint.stroke();
  paint.fillStyle = palette.inkMuted;
  const subLabel = "EXPOSED CITY · ADD 1 DISEASE CUBE";
  let subSize = 9.5;
  spaced(paint, 0.8);
  do {
    paint.font = `700 ${subSize}px ${palette.font.typewriter}`;
    if (paint.measureText(subLabel).width <= CARD.width - 44) break;
    subSize -= 0.5;
    if (subSize < 8.5) spaced(paint, 0.2);
  } while (subSize > 6.5);
  paint.textAlign = "center";
  paint.textBaseline = "top";
  paint.fillText(subLabel, CARD.width / 2, 128);
  paint.fillStyle = palette.ink;
  paint.font = `800 28px ${palette.font.display}`;
  spaced(paint, 1.5);
  paint.fillText(city.name.toUpperCase(), CARD.width / 2, 145);
  paint.fillStyle = palette.inkMuted;
  paint.font = `700 10.5px ${palette.font.typewriter}`;
  spaced(paint, 0.5);
  paint.fillText(city.country.toUpperCase(), CARD.width / 2, 177);

  // Bottom dark OUTBREAK band (Rules Y & Z)
  const barY = CARD.height - 96;
  paint.fillStyle = palette.ink;
  paint.fillRect(0, barY, CARD.width, 96);
  paint.fillStyle = palette.medusa;
  paint.fillRect(0, barY, CARD.width, 3);
  paint.fillStyle = palette.medusa;
  paint.font = `800 15px ${palette.font.display}`;
  spaced(paint, 1.4);
  paint.textAlign = "left";
  paint.textBaseline = "top";
  paint.fillText("OUTBREAK · RULES Y & Z", 16, barY + 11);
  paint.fillStyle = palette.manila;
  paint.font = `500 11.5px ${palette.font.ui}`;
  spaced(paint, 0);
  const outLines = wrapLines(
    paint,
    "If 3 cubes are present, trigger an Outbreak: add 1 cube to each connected city and place an Outbreak token (max once per card).",
    CARD.width - 32,
  );
  outLines.forEach((line, idx) => {
    paint.fillText(line, 16, barY + 32 + idx * 14.5);
  });

  paperGrain(paint, CARD.width, CARD.height, 87, 0.18);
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

/** Draws a period 1962 2-color offset woodcut emblem on non-Airlift matchbook event cards. */
function drawMatchbookEmblem(paint: Paint, palette: Palette, titleLower: string, cx: number, cy: number) {
  paint.save();
  paint.translate(cx, cy);
  paint.strokeStyle = palette.ink;
  paint.fillStyle = palette.ink;
  paint.lineWidth = 2.4;

  if (titleLower.includes("counter")) {
    // Cipher lens & redacted dossier slip
    paint.fillStyle = palette.manila;
    paint.fillRect(-34, -22, 42, 46);
    paint.strokeRect(-34, -22, 42, 46);
    paint.fillStyle = palette.ink;
    paint.fillRect(-26, -12, 26, 4);
    paint.fillRect(-26, -2, 20, 4);
    paint.fillRect(-26, 8, 24, 4);
    paint.beginPath();
    paint.arc(16, -2, 18, 0, Math.PI * 2);
    paint.stroke();
    paint.lineWidth = 5;
    paint.beginPath();
    paint.moveTo(29, 11);
    paint.lineTo(42, 24);
    paint.stroke();
    paint.lineWidth = 1.6;
    paint.beginPath();
    paint.moveTo(8, -2);
    paint.lineTo(24, -2);
    paint.moveTo(16, -10);
    paint.lineTo(16, 6);
    paint.stroke();
  } else if (titleLower.includes("darkness") || titleLower.includes("quiet")) {
    // Crescent moon + trenchcoat fedora shadow
    paint.beginPath();
    paint.arc(-18, -8, 18, 0.4, Math.PI * 1.75);
    paint.arc(-10, -11, 14, Math.PI * 1.65, 0.55, true);
    paint.closePath();
    paint.fill();
    paint.beginPath();
    paint.ellipse(16, 12, 28, 7, -0.08, 0, Math.PI * 2);
    paint.fill();
    paint.beginPath();
    paint.moveTo(-2, 10);
    paint.lineTo(6, -10);
    paint.lineTo(26, -10);
    paint.lineTo(34, 10);
    paint.closePath();
    paint.fill();
  } else if (titleLower.includes("forecast")) {
    // Fanned 6-card radar arc
    for (let i = -2; i <= 2; i++) {
      paint.save();
      paint.rotate(i * 0.22);
      paint.fillStyle = i === 0 ? palette.manila : palette.classified;
      paint.fillRect(-10, -28, 20, 32);
      paint.strokeRect(-10, -28, 20, 32);
      paint.restore();
    }
    paint.beginPath();
    paint.arc(0, 14, 10, Math.PI, 0);
    paint.stroke();
  } else if (titleLower.includes("holdover") || titleLower.includes("war")) {
    // Vintage safehouse key & iron roof silhouette
    paint.beginPath();
    paint.moveTo(-30, 2);
    paint.lineTo(0, -24);
    paint.lineTo(30, 2);
    paint.closePath();
    paint.fill();
    paint.fillRect(-20, 2, 40, 22);
    paint.fillStyle = palette.manila;
    paint.fillRect(-6, 8, 12, 16);
    paint.beginPath();
    paint.arc(0, -7, 5, 0, Math.PI * 2);
    paint.fill();
  } else if (titleLower.includes("bureaucratic")) {
    // Crossed red-tape dossier & heavy wooden stamp
    paint.fillStyle = palette.manila;
    paint.fillRect(-36, -18, 72, 38);
    paint.strokeRect(-36, -18, 72, 38);
    paint.strokeStyle = palette.stampDeep;
    paint.lineWidth = 4;
    paint.beginPath();
    paint.moveTo(-36, -18);
    paint.lineTo(36, 20);
    paint.moveTo(36, -18);
    paint.lineTo(-36, 20);
    paint.stroke();
    paint.fillStyle = palette.ink;
    paint.beginPath();
    paint.arc(0, 1, 11, 0, Math.PI * 2);
    paint.fill();
  } else {
    // Generic 1962 compass-star dossier seal
    paint.beginPath();
    paint.arc(0, 0, 22, 0, Math.PI * 2);
    paint.stroke();
    affiliationGlyph(paint, palette.affiliation.allied.icon, 0, 0, 16, palette.ink);
  }
  paint.restore();
}

/**
 * Vintage 1962 Matchbook Event Card matching `event/airlift` (`a8716e1c667f-9.webp`):
 * burnt-orange matchbook stock, white starburst, Grok/woodcut illustration, match-head striker bottom.
 */
export function paintEventCard(
  palette: Palette,
  art: HTMLImageElement | undefined,
  title: string,
  body: string,
  timing?: string,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  const resolved = splitEventCopy(body, timing);

  // Warm archival paper backing + burnt-orange matchbook flap.
  paint.fillStyle = palette.manila;
  paint.fillRect(0, 0, CARD.width, CARD.height);

  paint.fillStyle = palette.classifiedDeep;
  paint.fillRect(10, 10, CARD.width - 20, 164);

  // White jagged matchbook starburst cutting up cleanly below the emblem band.
  paint.save();
  paint.fillStyle = palette.manila;
  paint.beginPath();
  paint.moveTo(10, 180);
  const spikes = 13;
  for (let i = 0; i <= spikes; i++) {
    const t = i / spikes;
    const x = 10 + t * (CARD.width - 20);
    const arch = Math.sin(t * Math.PI);
    const yOuter = 166 - arch * 22;
    const yInner = 176 - arch * 12;
    paint.lineTo(x, i % 2 === 0 ? yOuter : yInner);
  }
  paint.lineTo(CARD.width - 10, 180);
  paint.closePath();
  paint.fill();
  paint.restore();

  // Left vertical EVENT arrow ribbon (`x: 18..42`).
  paint.save();
  paint.fillStyle = palette.manila;
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.6;
  paint.beginPath();
  paint.moveTo(18, 16);
  paint.lineTo(42, 16);
  paint.lineTo(42, 84);
  paint.lineTo(30, 98);
  paint.lineTo(18, 84);
  paint.closePath();
  paint.fill();
  paint.stroke();
  paint.translate(30, 52);
  paint.rotate(Math.PI / 2);
  paint.fillStyle = palette.ink;
  paint.font = `800 14px ${palette.font.display}`;
  spaced(paint, 2.5);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("EVENT", 0, 0);
  paint.restore();

  // Headline: wraps up to 2 lines strictly inside the region right of the EVENT ribbon (`x: 48..CARD.width-16`).
  paint.fillStyle = palette.ink;
  const upperTitle = title.toUpperCase();
  const titleLeft = 48;
  const titleMaxW = CARD.width - titleLeft - 16;
  const titleCenterX = titleLeft + titleMaxW / 2;
  let titleSize = 26;
  let titleLines: string[] = [upperTitle];
  spaced(paint, 1.0);
  do {
    paint.font = `800 ${titleSize}px ${palette.font.display}`;
    titleLines = wrapLines(paint, upperTitle, titleMaxW);
    const allFit = titleLines.length <= 2 && titleLines.every((l) => paint.measureText(l).width <= titleMaxW);
    if (allFit) break;
    titleSize -= 1.5;
    if (titleSize < 17) spaced(paint, 0.4);
  } while (titleSize > 12.5);
  paint.textAlign = "center";
  paint.textBaseline = "top";
  const titleTop = titleLines.length === 1 ? 22 : 16;
  const titleStep = titleSize + 2;
  titleLines.forEach((line, i) => {
    paint.fillText(line, titleCenterX, titleTop + i * titleStep);
  });

  // Artwork band (`y: 66..148`): Grok airplane woodcut strictly for Airlift; distinct 1962 offset emblems for others!
  const lowerTitle = title.toLowerCase();
  if (art && lowerTitle.includes("airlift")) {
    paint.save();
    paint.beginPath();
    paint.rect(46, 52, CARD.width - 58, 102);
    paint.clip();
    paint.globalCompositeOperation = "multiply";
    paint.drawImage(art, 46, 48, 184, 114);
    paint.restore();
  } else {
    drawMatchbookEmblem(paint, palette, lowerTitle, titleCenterX, 108);
  }

  // Body rules text centered in the cream field (auto-sized so ZERO sentences ever clip or truncate!).
  paint.fillStyle = palette.ink;
  spaced(paint, 0);
  paint.textAlign = "center";
  paint.textBaseline = "top";
  const bodyMaxW = CARD.width - 34;
  let bodySize = 13.5;
  let bodyLines: string[] = [];
  do {
    paint.font = `600 ${bodySize}px ${palette.font.ui}`;
    bodyLines = wrapLines(paint, resolved.body, bodyMaxW);
    if (bodyLines.length * (bodySize + 3.2) <= 72) break;
    bodySize -= 0.75;
  } while (bodySize > 9.5);
  const bodyStep = bodySize + 3.2;
  const totalH = bodyLines.length * bodyStep;
  const bodyStartY = 170 + Math.max(0, (72 - totalH) / 2);
  bodyLines.forEach((line, i) => {
    paint.fillText(line, CARD.width / 2, bodyStartY + i * bodyStep);
  });

  // Matchbook fold crease & auto-fitted timing strip.
  paint.fillStyle = palette.manilaDeep;
  paint.fillRect(0, 246, CARD.width, 34);
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.24;
  paint.fillRect(0, 246, CARD.width, 2);
  paint.fillRect(0, 279, CARD.width, 2);
  paint.globalAlpha = 1;
  let timingSize = 12.5;
  spaced(paint, 0.5);
  do {
    paint.font = `700 ${timingSize}px ${palette.font.display}`;
    if (paint.measureText(resolved.timing).width <= CARD.width - 24) break;
    timingSize -= 0.75;
  } while (timingSize > 9);
  paint.textBaseline = "middle";
  paint.fillText(resolved.timing, CARD.width / 2, 263);

  // Matchsticks peeking along the bottom edge (iconic matchbook detail).
  const sticks = [18, 36, 54, 72, 90, 198, 216];
  for (const x of sticks) {
    paint.fillStyle = palette.manilaDeep;
    paint.fillRect(x, 294, 14, 56);
    paint.strokeStyle = palette.ink;
    paint.globalAlpha = 0.35;
    paint.lineWidth = 1;
    paint.strokeRect(x, 294, 14, 56);
    paint.globalAlpha = 1;
    roundedRect(paint, x - 1.5, 284, 17, 17, 6);
    paint.fillStyle = palette.stamp;
    paint.fill();
  }

  paperGrain(paint, CARD.width, CARD.height, 73, 0.18);
  return canvas;
}

/**
 * Canonical 3-step 1962 Escalation alert card matching `player/escalation` (`a8716e1c667f-4.webp`):
 * crimson hatched header, dark venetian-blind charcoal field, canonical 3 steps, and Grok halftone spy print.
 */
export function paintEscalationCard(
  palette: Palette,
  art?: HTMLImageElement,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  paint.fillStyle = palette.margin;
  paint.fillRect(0, 0, CARD.width, CARD.height);

  // Inner archival poster frame
  const pad = 8;
  const innerW = CARD.width - pad * 2;
  const innerH = CARD.height - pad * 2;

  // Crimson hatched header matching original scan (`ESCALATION` in heavy black display ink).
  paint.save();
  paint.beginPath();
  paint.rect(pad, pad, innerW, 56);
  paint.clip();
  paint.fillStyle = palette.stamp;
  paint.fillRect(pad, pad, innerW, 56);
  paint.strokeStyle = palette.stampDeep;
  paint.lineWidth = 2;
  paint.globalAlpha = 0.35;
  for (let x = -40; x < CARD.width + 60; x += 8) {
    paint.beginPath();
    paint.moveTo(x, pad + 56);
    paint.lineTo(x + 28, pad);
    paint.stroke();
  }
  paint.restore();

  paint.fillStyle = palette.ink;
  paint.font = `800 36px ${palette.font.display}`;
  spaced(paint, 3);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("ESCALATION", CARD.width / 2 + 1.5, pad + 30);

  // Dark slate venetian-striped lower body
  const bodyY = pad + 58;
  const bodyH = innerH - 58;
  paint.fillStyle = palette.referenceCard;
  paint.fillRect(pad, bodyY, innerW, bodyH);
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.24;
  for (let x = pad + 12; x < CARD.width - pad; x += 26) {
    paint.fillRect(x, bodyY, 12, bodyH);
  }
  paint.globalAlpha = 1;

  // Grok 1962 halftone black-and-crimson spy artwork anchored cleanly in the bottom panel
  if (art) {
    paint.save();
    paint.beginPath();
    paint.rect(pad, CARD.height - pad - 102, innerW, 102);
    paint.clip();
    paint.drawImage(art, pad, CARD.height - pad - 116, innerW, 124);
    // Subtle dark gradient fade along top edge of art so the 3rd step reads crisply
    const fade = paint.createLinearGradient(0, CARD.height - pad - 102, 0, CARD.height - pad - 74);
    fade.addColorStop(0, palette.referenceCard);
    fade.addColorStop(1, "transparent");
    paint.fillStyle = fade;
    paint.fillRect(pad, CARD.height - pad - 102, innerW, 28);
    paint.restore();
  }

  // Canonical 3-step printed Escalation procedure (rulebook + player/escalation scan)
  const steps: [string, string][] = [
    ["1. INCREASE THREAT", "Advance the Threat Level marker 1 space."],
    ["2. ADD AGENTS", "Draw bottom Threat card and add 3 agents to that city. Discard it."],
    ["3. INTENSIFY", "Shuffle Threat discard pile and place on top of Threat deck."],
  ];

  paint.textAlign = "left";
  paint.textBaseline = "top";
  let y = bodyY + 12;
  for (const [head, desc] of steps) {
    paint.fillStyle = palette.manila;
    paint.font = `800 16px ${palette.font.display}`;
    spaced(paint, 1.4);
    paint.fillText(head, pad + 12, y);
    y += 19;

    paint.fillStyle = palette.margin;
    paint.font = `500 11.5px ${palette.font.ui}`;
    spaced(paint, 0);
    const lines = wrapLines(paint, desc, innerW - 24);
    for (const line of lines) {
      paint.fillText(line, pad + 12, y);
      y += 14;
    }
    y += 7;
  }

  paperGrain(paint, CARD.width, CARD.height, 91, 0.22);
  return canvas;
}

/**
 * Regional Satellite Launch card matching `player/1803` (`eab2a5816522-3.webp`, Box 0008):
 * circular metallic porthole framing the orbital woodcut, bold geometric region pattern lower half,
 * and canonical inline `+ 👁` Surveillance symbol.
 */
export function paintSatelliteCard(
  palette: Palette,
  art: HTMLImageElement | undefined,
  regionId: RegionId,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  const region = palette.region[regionId];

  // Aged archival top metal/paper plate
  paint.fillStyle = palette.manilaDeep;
  paint.fillRect(0, 0, CARD.width, CARD.height);

  // Curved lower half carrying the mandatory geometric region pattern (`DESIGN.md` §5 & `player/1803`)
  paint.save();
  paint.beginPath();
  paint.moveTo(0, 206);
  paint.quadraticCurveTo(CARD.width * 0.5, 232, CARD.width, 198);
  paint.lineTo(CARD.width, CARD.height);
  paint.lineTo(0, CARD.height);
  paint.closePath();
  paint.clip();
  paint.fillStyle = regionPattern(paint, region.pattern, region.color, region.tint);
  paint.fillRect(0, 190, CARD.width, CARD.height - 190);
  // Subtle scrim band so black display headline & rule text read effortlessly over every region pattern
  paint.fillStyle = palette.margin;
  paint.globalAlpha = 0.72;
  paint.fillRect(10, 228, CARD.width - 20, CARD.height - 238);
  paint.restore();

  // Curved dark steel seam line separating porthole upper plate from region pattern
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2.4;
  paint.beginPath();
  paint.moveTo(0, 206);
  paint.quadraticCurveTo(CARD.width * 0.5, 232, CARD.width, 198);
  paint.stroke();

  // Archive stamp top-right (`Box 0008`)
  roundedRect(paint, CARD.width - 72, 8, 62, 18, 3);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.fillStyle = palette.inkMuted;
  paint.font = `700 10px ${palette.font.typewriter}`;
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("Box 0008", CARD.width - 41, 17);

  // Circular riveted metallic orbital porthole framing the Grok Sputnik drafting art
  const cx = CARD.width / 2;
  const cy = 118;
  const outerR = 86;
  const innerR = 68;
  paint.beginPath();
  paint.arc(cx, cy, outerR, 0, Math.PI * 2);
  paint.fillStyle = palette.inkMuted;
  paint.fill();
  paint.lineWidth = 2.4;
  paint.strokeStyle = palette.ink;
  paint.stroke();

  paint.beginPath();
  paint.arc(cx, cy, innerR + 3, 0, Math.PI * 2);
  paint.strokeStyle = palette.manila;
  paint.lineWidth = 2;
  paint.stroke();

  paint.save();
  paint.beginPath();
  paint.arc(cx, cy, innerR, 0, Math.PI * 2);
  paint.clip();
  paint.fillStyle = palette.stampBlue;
  paint.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);
  if (art) {
    paint.drawImage(art, cx - innerR - 6, cy - innerR - 4, innerR * 2 + 12, innerR * 2 + 12);
  }
  paint.restore();

  // Headline & rule with canonical inline Surveillance Eye glyph (`+ 👁`)
  paint.fillStyle = palette.ink;
  paint.font = `800 22px ${palette.font.display}`;
  spaced(paint, 1.4);
  paint.textAlign = "center";
  paint.textBaseline = "top";
  paint.fillText("SATELLITE LAUNCH", CARD.width / 2, 234);
  paint.fillText(`OVER ${region.label.toUpperCase()}`, CARD.width / 2, 258);

  paint.font = `600 12px ${palette.font.ui}`;
  spaced(paint, 0);
  paint.fillText(`Add a Satellite token to ${region.label}.`, CARD.width / 2, 288);

  const prefix = `Every city in ${region.label}: +`;
  const textW = paint.measureText(prefix).width;
  const totalW = textW + 22;
  const startX = CARD.width / 2 - totalW / 2;
  paint.textAlign = "left";
  paint.fillText(prefix, startX, 307);
  drawSurveillanceEye(paint, palette, startX + textW + 12, 313, 7.5, palette.stamp);

  paperGrain(paint, CARD.width, CARD.height, 108, 0.22);
  return canvas;
}

/** Distressed 1962 Medical Symptom Card with Grok stippled medical diagram & LOCKED bar. */
export function paintSymptomCard(
  palette: Palette,
  art: HTMLImageElement | undefined,
  name: string,
  effect: string,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  paint.fillStyle = palette.securityPaper;
  paint.fillRect(0, 0, CARD.width, CARD.height);

  // Biohazard olive-green top band.
  paint.fillStyle = palette.medusa;
  paint.fillRect(0, 0, CARD.width, 46);
  paint.fillStyle = palette.ink;
  paint.fillRect(0, 46, CARD.width, 2.5);

  paint.fillStyle = palette.ink;
  paint.font = `800 14px ${palette.font.typewriter}`;
  spaced(paint, 2.4);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("SYMPTOM · MEDUSA", CARD.width / 2, 23);

  paint.font = `800 26px ${palette.font.display}`;
  spaced(paint, 1.4);
  paint.textBaseline = "top";
  paint.fillText(name.toUpperCase(), CARD.width / 2, 56);

  if (art) {
    paint.save();
    roundedRect(paint, 18, 92, CARD.width - 36, 134, 4);
    paint.clip();
    paint.drawImage(art, 18, 86, CARD.width - 36, 146);
    paint.restore();
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 1.6;
    roundedRect(paint, 18, 92, CARD.width - 36, 134, 4);
    paint.stroke();
  }

  paint.fillStyle = palette.ink;
  paint.font = `600 12.5px ${palette.font.ui}`;
  spaced(paint, 0);
  const lines = wrapLines(paint, effect, CARD.width - 36);
  lines.slice(0, 3).forEach((l, i) => paint.fillText(l, CARD.width / 2, 238 + i * 16));

  // Un-discardable lock stamp at bottom.
  paint.fillStyle = palette.stamp;
  paint.fillRect(14, CARD.height - 40, CARD.width - 28, 26);
  paint.fillStyle = palette.margin;
  paint.font = `800 13px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.textBaseline = "middle";
  paint.fillText("LOCKED · CANNOT DISCARD", CARD.width / 2, CARD.height - 27);

  paperGrain(paint, CARD.width, CARD.height, 131, 0.24);
  return canvas;
}

/** Manila Operations Objective card with numbered tab and tucked hidden target indicator. */
export function paintOperationsCard(
  palette: Palette,
  code: string,
  title: string,
  body: string,
  resolution = 3,
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, resolution);
  paint.fillStyle = palette.manilaDeep;
  paint.fillRect(0, 0, CARD.width, CARD.height);

  // Header classification bar.
  paint.fillStyle = palette.ink;
  paint.fillRect(0, 0, CARD.width, 40);
  paint.fillStyle = palette.classified;
  paint.fillRect(0, 40, CARD.width, 4);

  paint.fillStyle = palette.margin;
  paint.font = `800 15px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  paint.fillText("OPERATIONS", 14, 21);
  paint.textAlign = "right";
  paint.font = `700 14px ${palette.font.typewriter}`;
  paint.fillStyle = palette.attention;
  paint.fillText(`OPS ${code}`, CARD.width - 14, 21);

  paint.textAlign = "left";
  paint.textBaseline = "top";
  paint.fillStyle = palette.ink;
  paint.font = `800 24px ${palette.font.display}`;
  spaced(paint, 0.8);
  paint.fillText(title.toUpperCase(), 16, 58);

  paint.fillStyle = palette.ink;
  paint.font = `500 13.5px ${palette.font.ui}`;
  spaced(paint, 0);
  const lines = wrapLines(paint, body, CARD.width - 32);
  lines.slice(0, 5).forEach((l, i) => paint.fillText(l, 16, 92 + i * 18));

  // Ruled directive ledger + clearance medallions + archival rubber stamp eliminating mid-card void
  paint.strokeStyle = palette.ink;
  paint.globalAlpha = 0.28;
  paint.lineWidth = 1;
  paint.beginPath();
  paint.moveTo(16, 174);
  paint.lineTo(CARD.width - 16, 174);
  paint.stroke();
  paint.globalAlpha = 1;

  paint.fillStyle = palette.inkMuted;
  paint.font = `700 11px ${palette.font.typewriter}`;
  paint.fillText("REQUIRED TEAMS", 16, 184);
  medallion(paint, palette.affiliation.allied.icon, 32, 214, 13, {
    disc: palette.medallion,
    glyph: palette.affiliation.allied.color,
    rim: palette.margin,
  });
  medallion(paint, palette.affiliation.neutral.icon, 66, 214, 13, {
    disc: palette.medallion,
    glyph: palette.affiliation.neutral.color,
    rim: palette.margin,
  });

  // Angled red SECRET / ACTIVE directive stamp on right side
  paint.save();
  paint.translate(CARD.width - 62, 208);
  paint.rotate(-0.14);
  paint.strokeStyle = palette.stamp;
  paint.fillStyle = palette.stamp;
  paint.globalAlpha = 0.78;
  paint.lineWidth = 2;
  roundedRect(paint, -42, -14, 84, 28, 3);
  paint.stroke();
  paint.font = `800 15px ${palette.font.display}`;
  spaced(paint, 2.5);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("ACTIVE OP", 1, 1);
  paint.restore();

  // Tucked hidden target slot box at bottom.
  roundedRect(paint, 16, CARD.height - 92, CARD.width - 32, 74, 4);
  paint.fillStyle = palette.securityPaper;
  paint.fill();
  paint.setLineDash([5, 4]);
  paint.strokeStyle = palette.stamp;
  paint.lineWidth = 1.6;
  paint.stroke();
  paint.setLineDash([]);
  paint.fillStyle = palette.stampDeep;
  paint.font = `800 13px ${palette.font.typewriter}`;
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("TARGET CARD TUCKED", CARD.width / 2, CARD.height - 62);
  paint.fillStyle = palette.inkMuted;
  paint.font = `700 10.5px ${palette.font.typewriter}`;
  paint.fillText("IDENTIFY AT SAFEHOUSE (3× REGION)", CARD.width / 2, CARD.height - 40);

  paperGrain(paint, CARD.width, CARD.height, 149, 0.2);
  return canvas;
}

/** Temporary Alias card matching `alias/temporary-1` (`1c2d9f958d4e-0.webp`): seal, crosshair ability & Cover rule. */
export function paintTemporaryAliasCard(
  palette: Palette,
  affiliation: "allied" | "neutral" | "soviet",
  title: string,
  body: string,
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
  paint.fillText(`${title.toUpperCase()}:`, 18, 152);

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
  const lines = wrapLines(paint, body, CARD.width - 54);
  lines.slice(0, 3).forEach((l, i) => paint.fillText(l, 40, 178 + i * 16));

  // Canonical printed Cover replacement rule at bottom (matches alias/temporary-1)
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
  const coverLines = wrapLines(
    paint,
    "When playing with a temporary alias, for every cover you would scratch, discard 1 card (if you have any) instead.",
    CARD.width - 44,
  );
  coverLines.slice(0, 3).forEach((l, i) => paint.fillText(l, 22, 270 + i * 15));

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
): HTMLCanvasElement {
  const W = 436;
  const H = 270;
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
    ["team", "DRIVE / FERRY TEAM", "Move an active team 1 city."],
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
    paint.fillText(sub, x + 31, y + 21);
  });

  paperGrain(paint, W, H, 191, 0.26);
  return canvas;
}
