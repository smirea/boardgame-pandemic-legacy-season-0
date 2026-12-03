import { pack } from "@repo/game";
import type { Affiliation, CityId, PassportColor } from "@repo/game";
import { affiliationGlyph, makeCanvas, medallion, paperGrain, pencilLine, regionPattern, roundedRect, seeded, spaced } from "#lib/board/paint.ts";
import type { Palette } from "./palette.ts";

/** The desk top: one long board, grain running left to right, drawn rather than photographed so it takes the theme's colours. */
export function paintWood(palette: Palette): HTMLCanvasElement {
  const width = 2048;
  const height = 1408;
  const { canvas, context: paint } = makeCanvas(width, height, 1);
  const random = seeded(60);
  paint.fillStyle = palette.deskWood;
  paint.fillRect(0, 0, width, height);
  paint.lineCap = "round";
  for (let i = 0; i < 1500; i++) {
    const y = random() * height;
    const x = random() * width - 200;
    const length = 200 + random() * 900;
    const sway = (random() - 0.5) * 10;
    paint.globalAlpha = 0.04 + random() * 0.16;
    paint.strokeStyle = random() < 0.72 ? palette.deskWoodGrain : palette.ashtray;
    paint.lineWidth = 0.6 + random() * 2.4;
    paint.beginPath();
    paint.moveTo(x, y);
    paint.bezierCurveTo(x + length * 0.3, y + sway, x + length * 0.7, y - sway, x + length, y + sway * 0.4);
    paint.stroke();
  }
  paint.globalAlpha = 0.5;
  paint.strokeStyle = palette.deskWoodGrain;
  paint.lineWidth = 3;
  for (let seam = 1; seam < 5; seam++) {
    const y = (seam * height) / 5 + (random() - 0.5) * 30;
    paint.beginPath();
    paint.moveTo(0, y);
    paint.lineTo(width, y);
    paint.stroke();
  }
  return canvas;
}

/** What a spot light is shone through to throw the bars of a window blind across the desk. */
export function paintBlinds(): HTMLCanvasElement {
  const size = 512;
  const slats = 30;
  const pitch = (size - 60) / slats;
  const { canvas, context: paint } = makeCanvas(size, size, 1);
  paint.fillStyle = "black";
  paint.fillRect(0, 0, size, size);
  paint.fillStyle = "white";
  for (let slat = 0; slat < slats; slat++) {
    paint.globalAlpha = 0.5 + 0.5 * Math.sin((slat / (slats - 1)) * Math.PI);
    paint.fillRect(30, 30 + slat * pitch, size - 60, pitch * 0.56);
  }
  return canvas;
}

export const PAGE = { width: 210, height: 296 };

export function paintPassportCover(palette: Palette, affiliation: Affiliation): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(PAGE.width, PAGE.height, 3);
  const look = palette.affiliation[affiliation];
  paint.fillStyle = look.cover;
  paint.fillRect(0, 0, PAGE.width, PAGE.height);
  paperGrain(paint, PAGE.width, PAGE.height, 7, 0.42);

  paint.strokeStyle = palette.foil;
  paint.fillStyle = palette.foil;
  paint.lineWidth = 2;
  roundedRect(paint, 12, 12, PAGE.width - 24, PAGE.height - 24, 6);
  paint.stroke();
  paint.lineWidth = 0.8;
  roundedRect(paint, 17, 17, PAGE.width - 34, PAGE.height - 34, 4);
  paint.stroke();

  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.font = `800 34px ${palette.font.display}`;
  spaced(paint, 7);
  paint.fillText("PASSPORT", PAGE.width / 2 + 3, 64);

  paint.lineWidth = 2.4;
  paint.beginPath();
  paint.arc(PAGE.width / 2, 152, 40, 0, Math.PI * 2);
  paint.stroke();
  paint.lineWidth = 1;
  paint.beginPath();
  paint.arc(PAGE.width / 2, 152, 46, 0, Math.PI * 2);
  paint.stroke();
  affiliationGlyph(paint, look.icon, PAGE.width / 2, 152, 27, palette.foil);

  paint.font = `700 20px ${palette.font.display}`;
  spaced(paint, 6);
  paint.fillText(look.label.toUpperCase(), PAGE.width / 2 + 3, 240);
  return canvas;
}

export type CoverIdentity = { surname: string; given: string; trade: string; born: string; marks: string; affiliation: Affiliation };

/** Placeholder cover identities for the trial, one per seat, so the open passport has something real to read. */
export const TRIAL_IDENTITIES: Record<PassportColor, CoverIdentity> = {
  black: { surname: "VOSS", given: "Anton Emil", trade: "Piano tuner", born: "Graz, 1921", marks: "None he admits to", affiliation: "soviet" },
  green: { surname: "HARGREAVE", given: "Simone Ruth", trade: "Wine importer", born: "Leeds, 1928", marks: "Scar, left wrist", affiliation: "allied" },
  pink: { surname: "DELACROIX", given: "Odette", trade: "Travel writer", born: "Lyon, 1930", marks: "Reads lips", affiliation: "neutral" },
  white: { surname: "LINDQVIST", given: "Per Olof", trade: "Ski instructor", born: "Kiruna, 1925", marks: "Limp when it rains", affiliation: "allied" },
};

function securityPage(palette: Palette, seed: number) {
  const made = makeCanvas(PAGE.width, PAGE.height, 4);
  const paint = made.context;
  paint.fillStyle = palette.securityPaper;
  paint.fillRect(0, 0, PAGE.width, PAGE.height);
  paint.save();
  paint.globalAlpha = 0.12;
  paint.strokeStyle = palette.inkMuted;
  paint.lineWidth = 0.6;
  // Guilloche: the fine interference rosette printed under anything a forger might want to copy.
  for (let ring = 0; ring < 26; ring++) {
    paint.beginPath();
    for (let step = 0; step <= 120; step++) {
      const angle = (step / 120) * Math.PI * 2;
      const radius = 30 + ring * 5 + Math.sin(angle * 9 + ring * 0.5) * 7;
      const x = PAGE.width / 2 + Math.cos(angle) * radius;
      const y = PAGE.height / 2 + Math.sin(angle) * radius * 1.25;
      if (step === 0) paint.moveTo(x, y);
      else paint.lineTo(x, y);
    }
    paint.stroke();
  }
  paint.restore();
  paperGrain(paint, PAGE.width, PAGE.height, seed, 0.12);
  return made;
}

export function paintPassportBearer(palette: Palette, seat: PassportColor): HTMLCanvasElement {
  const { canvas, context: paint } = securityPage(palette, 3);
  paint.fillStyle = palette.ink;
  paint.textAlign = "left";
  paint.textBaseline = "alphabetic";
  paint.font = `800 17px ${palette.font.display}`;
  spaced(paint, 3);
  paint.fillText("BEARER", 22, 36);

  const photo = { x: 38, y: 50, width: 134, height: 166 };
  paint.fillStyle = palette.manilaDeep;
  paint.fillRect(photo.x, photo.y, photo.width, photo.height);
  paint.save();
  paint.beginPath();
  paint.rect(photo.x, photo.y, photo.width, photo.height);
  paint.clip();
  paint.fillStyle = palette.inkMuted;
  paint.beginPath();
  paint.arc(photo.x + photo.width / 2, photo.y + 68, 30, 0, Math.PI * 2);
  paint.fill();
  paint.beginPath();
  paint.ellipse(photo.x + photo.width / 2, photo.y + 172, 58, 62, 0, 0, Math.PI * 2);
  paint.fill();
  paint.restore();
  paint.lineWidth = 1.6;
  paint.strokeStyle = palette.ink;
  paint.strokeRect(photo.x, photo.y, photo.width, photo.height);

  paint.fillStyle = palette.seat[seat].color;
  paint.beginPath();
  paint.moveTo(photo.x + photo.width + 8, photo.y - 8);
  paint.lineTo(photo.x + photo.width - 30, photo.y - 8);
  paint.lineTo(photo.x + photo.width + 8, photo.y + 30);
  paint.closePath();
  paint.fill();
  paint.stroke();

  const signature: [number, number][] = [];
  const random = seeded(seat.length * 13);
  for (let i = 0; i <= 26; i++) {
    signature.push([44 + i * 4.6, 250 + Math.sin(i * 1.3) * (4 + random() * 7) - i * 0.25]);
  }
  pencilLine(paint, signature, { color: palette.ink, width: 1.8, seed: 5, wobble: 0.8 });
  paint.font = `700 14px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.fillStyle = palette.inkMuted;
  paint.fillText("SIGNATURE OF BEARER", 38, 278);
  return canvas;
}

export function paintPassportIdentity(palette: Palette, seat: PassportColor): HTMLCanvasElement {
  const { canvas, context: paint } = securityPage(palette, 9);
  const identity = TRIAL_IDENTITIES[seat];
  const fields: [string, string][] = [
    ["SURNAME", identity.surname],
    ["GIVEN NAMES", identity.given],
    ["OCCUPATION", identity.trade],
    ["BORN", identity.born],
    ["DISTINGUISHING MARKS", identity.marks],
  ];
  paint.textAlign = "left";
  paint.textBaseline = "alphabetic";
  fields.forEach(([label, value], index) => {
    const y = 38 + index * 43;
    paint.fillStyle = palette.inkMuted;
    paint.font = `700 14px ${palette.font.display}`;
    spaced(paint, 2.2);
    paint.fillText(label, 20, y);
    paint.fillStyle = palette.ink;
    paint.font = `700 ${index === 0 ? 24 : 19}px ${palette.font.typewriter}`;
    spaced(paint, 0.4);
    paint.fillText(value, 20, y + 23);
    paint.globalAlpha = 0.3;
    paint.fillRect(20, y + 29, PAGE.width - 40, 0.8);
    paint.globalAlpha = 1;
  });

  paint.save();
  paint.translate(146, 266);
  paint.rotate(-0.12);
  paint.globalAlpha = 0.8;
  paint.strokeStyle = palette.stamp;
  paint.fillStyle = palette.stamp;
  paint.lineWidth = 2.4;
  roundedRect(paint, -50, -15, 100, 30, 3);
  paint.stroke();
  paint.font = `800 21px ${palette.font.display}`;
  spaced(paint, 5);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("COVER", 2, 1.5);
  paint.restore();
  return canvas;
}

export const CARD = { width: 250, height: 350 };

export function paintCityCard(palette: Palette, id: CityId): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, 4);
  const city = pack.cities.find((entry) => entry.id === id)!;
  const region = palette.region[city.region];
  const affiliation = palette.affiliation[city.affiliation];

  paint.fillStyle = palette.margin;
  paint.fillRect(0, 0, CARD.width, CARD.height);
  roundedRect(paint, 12, 12, CARD.width - 24, 150, 8);
  paint.fillStyle = regionPattern(paint, region.pattern, region.color, region.tint);
  paint.fill();
  paint.lineWidth = 3;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  medallion(paint, affiliation.icon, CARD.width / 2, 87, 44, { disc: palette.medallion, glyph: affiliation.color, rim: palette.margin });

  paint.fillStyle = palette.ink;
  paint.textAlign = "center";
  paint.textBaseline = "alphabetic";
  const name = city.name.toUpperCase();
  let size = 50;
  do {
    paint.font = `800 ${size}px ${palette.font.display}`;
    spaced(paint, 2);
    size -= 2;
  } while (paint.measureText(name).width > CARD.width - 36);
  paint.fillText(name, CARD.width / 2 + 1, 222);

  paint.font = `700 19px ${palette.font.typewriter}`;
  spaced(paint, 0.5);
  paint.fillStyle = palette.inkMuted;
  paint.fillText(city.country, CARD.width / 2, 250);

  paint.fillStyle = palette.ink;
  paint.fillRect(24, 272, CARD.width - 48, 2);
  paint.font = `800 22px ${palette.font.display}`;
  spaced(paint, 4);
  paint.fillText(region.label.toUpperCase(), CARD.width / 2 + 2, 304);
  paint.font = `700 16px ${palette.font.display}`;
  spaced(paint, 3);
  paint.fillStyle = palette.inkMuted;
  paint.fillText(`${affiliation.label.toUpperCase()} TERRITORY`, CARD.width / 2 + 1, 328);
  paperGrain(paint, CARD.width, CARD.height, 21, 0.1);
  return canvas;
}

export function paintCardBack(palette: Palette): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(CARD.width, CARD.height, 3);
  paint.fillStyle = palette.affiliation.neutral.cover;
  paint.fillRect(0, 0, CARD.width, CARD.height);
  paint.save();
  paint.globalAlpha = 0.22;
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 1;
  for (let line = -CARD.height; line < CARD.width + CARD.height; line += 14) {
    paint.beginPath();
    paint.moveTo(line, 0);
    paint.lineTo(line + CARD.height, CARD.height);
    paint.moveTo(line + CARD.height, 0);
    paint.lineTo(line, CARD.height);
    paint.stroke();
  }
  paint.restore();
  paint.strokeStyle = palette.foil;
  paint.fillStyle = palette.foil;
  paint.lineWidth = 3;
  roundedRect(paint, 14, 14, CARD.width - 28, CARD.height - 28, 8);
  paint.stroke();
  paint.beginPath();
  paint.arc(CARD.width / 2, CARD.height / 2, 52, 0, Math.PI * 2);
  paint.fillStyle = palette.affiliation.neutral.cover;
  paint.fill();
  paint.stroke();
  affiliationGlyph(paint, "globe", CARD.width / 2, CARD.height / 2, 34, palette.foil);
  paperGrain(paint, CARD.width, CARD.height, 4, 0.3);
  return canvas;
}
