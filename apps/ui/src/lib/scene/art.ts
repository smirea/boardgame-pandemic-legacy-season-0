import type { Affiliation, PassportColor } from "@repo/game";
import { agentRoster, paintLayeredAppearance, type DisguiseId, type BookSummary } from "#lib/agents/identity.svelte.ts";
import { affiliationGlyph, makeCanvas, paintGuilloche, paperGrain, pencilLine, roundedRect, seeded, spaced } from "#lib/board/paint.ts";
import type { Paint } from "#lib/board/paint.ts";
import type { Palette } from "./palette.ts";

/** The desk top: one long board, grain running left to right, drawn rather than photographed so it takes the theme's colours. */
export function paintWood(palette: Palette): HTMLCanvasElement {
  const width = 4096;
  const height = 2816;
  const { canvas, context: paint } = makeCanvas(width, height, 1);
  const random = seeded(60);
  paint.fillStyle = palette.deskWood;
  paint.fillRect(0, 0, width, height);
  paint.lineCap = "round";
  for (let i = 0; i < 6000; i++) {
    const y = random() * height;
    const x = random() * width - 200;
    const length = 200 + random() * 900;
    const sway = (random() - 0.5) * 10;
    paint.globalAlpha = 0.03 + random() * 0.08;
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
  paperGrain(paint, width,height,17,0.17);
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

export type CoverIdentity = { summary?: BookSummary; surname: string; given: string; trade: string; born: string; marks: string; affiliation: Affiliation; serial: string; visas: readonly [string, string][] };

/** Placeholder cover identities for the trial, one per seat, so the open passport has something real to read. */
export const TRIAL_IDENTITIES: Record<PassportColor, CoverIdentity> = {
  black: {
    surname: "VOSS",
    given: "Anton Emil",
    trade: "Piano tuner",
    born: "Graz, 1921",
    marks: "None he admits to",
    affiliation: "soviet",
    serial: "K 20417",
    visas: [["PRAGUE", "3 FEB 62"], ["KIEV", "19 FEB 62"]],
  },
  green: {
    surname: "HARGREAVE",
    given: "Simone Ruth",
    trade: "Wine importer",
    born: "Leeds, 1928",
    marks: "Scar, left wrist",
    affiliation: "allied",
    serial: "B 77102",
    visas: [["PARIS", "11 JAN 62"], ["ISTANBUL", "2 MAR 62"]],
  },
  pink: {
    surname: "DELACROIX",
    given: "Odette",
    trade: "Travel writer",
    born: "Lyon, 1930",
    marks: "Reads lips",
    affiliation: "neutral",
    serial: "N 31866",
    visas: [["CAIRO", "27 JAN 62"], ["BOMBAY", "8 MAR 62"]],
  },
  white: {
    surname: "LINDQVIST",
    given: "Per Olof",
    trade: "Ski instructor",
    born: "Kiruna, 1925",
    marks: "Limp when it rains",
    affiliation: "allied",
    serial: "B 60955",
    visas: [["LONDON", "30 DEC 61"], ["TORONTO", "21 FEB 62"]],
  },
};

/** The name as a passport office would stamp it on a cover: initials, then the surname. */
export function coverName(identity: CoverIdentity): string {
  const initials = identity.given
    .split(" ").filter(Boolean)
    .map((part) => `${part[0]}.`)
    .join(" ");
  return `${initials} ${identity.surname}`.trim();
}

const NAME_BAND_Y = 44;
const BAND = { x: 13, width: 15 };
const CREST = { x: 120, y: 136, radius: 30 };

function wreath(paint: Paint, cx: number, cy: number, radius: number) {
  for (const side of [-1, 1]) {
    for (let leaf = 0; leaf < 8; leaf++) {
      const angle = Math.PI / 2 + side * (0.35 + leaf * 0.28);
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      paint.save();
      paint.translate(x, y);
      paint.rotate(angle + side * 1.05);
      paint.beginPath();
      paint.ellipse(0, 0, 8, 2.9, 0, 0, Math.PI * 2);
      paint.fill();
      paint.restore();
    }
  }
}

/**
 * Distinct 1962 cover heraldry per affiliation (no repeated circle+wreath formula):
 * - Allied: freestanding compass-star framed by clean geometric corner brackets (no circle, no wreath)
 * - Neutral: meridian globe inside a single fine ring (no wreath)
 * - Soviet: hammer & sickle framed by a subtle laurel wreath only (no ring)
 */
function paintAffiliationHeraldry(paint: Paint, palette: Palette, affiliation: Affiliation, color: string) {
  const look = palette.affiliation[affiliation];
  paint.strokeStyle = color;
  paint.fillStyle = color;

  if (affiliation === "allied") {
    const r = CREST.radius + 11;
    const arm = 13;
    paint.lineWidth = 2.2;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      paint.beginPath();
      paint.moveTo(CREST.x + sx * r, CREST.y + sy * (r - arm));
      paint.lineTo(CREST.x + sx * r, CREST.y + sy * r);
      paint.lineTo(CREST.x + sx * (r - arm), CREST.y + sy * r);
      paint.stroke();
    }
    affiliationGlyph(paint, look.icon, CREST.x, CREST.y, CREST.radius * 0.88, color);
  } else if (affiliation === "neutral") {
    paint.lineWidth = 2.2;
    paint.beginPath();
    paint.arc(CREST.x, CREST.y, CREST.radius + 7, 0, Math.PI * 2);
    paint.stroke();
    affiliationGlyph(paint, look.icon, CREST.x, CREST.y, CREST.radius * 0.78, color);
  } else {
    affiliationGlyph(paint, look.icon, CREST.x, CREST.y, CREST.radius * 0.74, color);
    paint.fillStyle = color;
    wreath(paint, CREST.x, CREST.y, CREST.radius + 12);
  }
}

/** Everything pressed directly into the leather: gold foil for print, white height for relief. */
function coverPressing(paint: Paint, palette: Palette, identity: CoverIdentity, color: string) {
  const look = palette.affiliation[identity.affiliation];
  paint.strokeStyle = color;
  paint.fillStyle = color;
  paint.lineWidth = 2;
  roundedRect(paint, 8, 8, PAGE.width - 16, PAGE.height - 16, 7);
  paint.stroke();

  // Operative name embossed directly into the pebbled leather (no flat tag/box container).
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  const name = coverName(identity);
  let size = 27;
  do {
    size -= 1;
    paint.font = `800 ${size}px ${palette.font.display}`;
    spaced(paint, 2.4);
  } while (paint.measureText(name).width > 142);
  paint.fillText(name, CREST.x + 1.2, NAME_BAND_Y);
  paint.fillRect(CREST.x - 54, NAME_BAND_Y + 20, 108, 1.4);

  paintAffiliationHeraldry(paint, palette, identity.affiliation, color);

  paint.font = `800 31px ${palette.font.display}`;
  spaced(paint, 7);
  paint.fillText("PASSPORT", CREST.x + 3.5, 218);
  paint.fillRect(CREST.x - 46, 238, 92, 1.6);
  paint.font = `700 19px ${palette.font.display}`;
  spaced(paint, 6);
  paint.fillText(look.label.toUpperCase(), CREST.x + 3, 256);
}

/** Refined woven cloth spine ribbon identifying the seat owner without neon glare. */
function seatBand(paint: Paint, palette: Palette, seat: PassportColor) {
  paint.save();
  paint.fillStyle = palette.seat[seat].color;
  paint.fillRect(BAND.x, 0, BAND.width, PAGE.height);
  // Subtle woven linen grain + gentle darkening glaze so spine ribbon harmonizes with pebbled leather.
  paint.globalAlpha = seat === "white" ? 0.14 : 0.24;
  paint.fillStyle = palette.ink;
  paint.fillRect(BAND.x, 0, BAND.width, PAGE.height);
  paint.globalAlpha = 0.2;
  for (let thread = 0; thread < PAGE.height; thread += 3) paint.fillRect(BAND.x, thread, BAND.width, 1);
  paint.globalAlpha = 0.82;
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 1.2;
  paint.setLineDash([4.5, 3.5]);
  for (const edge of [BAND.x + 2, BAND.x + BAND.width - 2]) {
    paint.beginPath();
    paint.moveTo(edge, 0);
    paint.lineTo(edge, PAGE.height);
    paint.stroke();
  }
  paint.restore();
}

export function paintPassportCover(
  palette: Palette,
  seat: PassportColor,
  identity: CoverIdentity,
  options?: { burned?: boolean },
): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(PAGE.width, PAGE.height, 4);
  paint.fillStyle = palette.affiliation[identity.affiliation].cover;
  paint.fillRect(0, 0, PAGE.width, PAGE.height);
  paperGrain(paint, PAGE.width, PAGE.height, 7, 0.46);

  // Subtle debossed leather highlight + cast shadow + pressed gold foil directly on the leather surface.
  for (const [dx, dy, color, alpha] of [
    [1.1, 1.5, palette.ink, 0.68],
    [-0.6, -0.8, palette.margin, 0.34],
    [0, 0, palette.foil, 1],
  ] as const) {
    paint.save();
    paint.translate(dx, dy);
    paint.globalAlpha = alpha;
    coverPressing(paint, palette, identity, color);
    paint.restore();
  }
  seatBand(paint, palette, seat);

  if (options?.burned) {
    paint.save();
    paint.translate(PAGE.width * 0.56, PAGE.height * 0.64);
    paint.rotate(-0.28);
    paint.fillStyle = palette.stamp;
    paint.globalAlpha = 0.88;
    roundedRect(paint, -64, -18, 128, 36, 3);
    paint.fill();
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 1.6;
    roundedRect(paint, -60, -14, 120, 28, 2);
    paint.stroke();
    paint.fillStyle = palette.margin;
    paint.font = `800 18px ${palette.font.display}`;
    spaced(paint, 2.2);
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText("BURNED", 0, 1);
    paint.restore();
  }

  return canvas;
}

/** Height for the cover's bump map: embossed name, heraldry, and title stand proud directly out of the leather grain. */
export function paintPassportRelief(palette: Palette, identity: CoverIdentity): HTMLCanvasElement {
  const { canvas, context: paint } = makeCanvas(PAGE.width, PAGE.height, 3);
  paint.fillStyle = "gray";
  paint.fillRect(0, 0, PAGE.width, PAGE.height);
  paperGrain(paint, PAGE.width, PAGE.height, 7, 0.5);
  paint.globalAlpha = 1;
  paint.filter = "blur(0.5px)";
  coverPressing(paint, palette, identity, "white");
  paint.filter = "none";
  paint.fillStyle = "white";
  paint.globalAlpha = 0.45;
  paint.fillRect(BAND.x, 0, BAND.width, PAGE.height);
  return canvas;
}

function securityPage(palette: Palette, seed: number) {
  const made = makeCanvas(PAGE.width, PAGE.height, 4);
  const paint = made.context;
  paint.fillStyle = palette.securityPaper;
  paint.fillRect(0, 0, PAGE.width, PAGE.height);
  paintGuilloche(paint, PAGE.width, PAGE.height, palette.stampBlue, palette.stamp);
  paperGrain(paint, PAGE.width, PAGE.height, seed, 0.12);
  return made;
}

const HEADER = 34;

function pageHeader(paint: Paint, palette: Palette, identity: CoverIdentity, left: string, right: string) {
  const look = palette.affiliation[identity.affiliation];
  paint.fillStyle = look.cover;
  paint.fillRect(0, 0, PAGE.width, HEADER);
  paint.fillStyle = palette.foil;
  paint.fillRect(0, HEADER, PAGE.width, 2);
  paint.textBaseline = "middle";
  paint.font = `800 17px ${palette.font.display}`;
  spaced(paint, 2.4);
  paint.textAlign = "left";
  paint.fillText(left, 14, HEADER / 2 + 1.5);
  paint.textAlign = "right";
  paint.font = `700 14px ${palette.font.typewriter}`;
  spaced(paint, 0);
  paint.fillText(right, PAGE.width - 12, HEADER / 2 + 1.5);
}

/** A stand-in until the portraits are painted: nobody in particular, in a hat. */
function silhouette(paint: Paint, palette: Palette, width: number, height: number) {
  const cx = width / 2;
  const light = paint.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, palette.manila);
  light.addColorStop(1, palette.manilaDeep);
  paint.fillStyle = light;
  paint.fillRect(0, 0, width, height);
  paint.fillStyle = palette.inkMuted;
  paint.beginPath();
  paint.ellipse(cx, height + 22, width * 0.5, height * 0.4, 0, 0, Math.PI * 2);
  paint.fill();
  paint.beginPath();
  paint.arc(cx, height * 0.5, width * 0.19, 0, Math.PI * 2);
  paint.fill();
  paint.fillStyle = palette.ink;
  paint.beginPath();
  paint.ellipse(cx, height * 0.4, width * 0.36, height * 0.05, -0.06, 0, Math.PI * 2);
  paint.fill();
  paint.beginPath();
  paint.moveTo(cx - width * 0.21, height * 0.4);
  paint.quadraticCurveTo(cx - width * 0.2, height * 0.17, cx - width * 0.06, height * 0.19);
  paint.quadraticCurveTo(cx, height * 0.23, cx + width * 0.07, height * 0.18);
  paint.quadraticCurveTo(cx + width * 0.2, height * 0.17, cx + width * 0.21, height * 0.4);
  paint.closePath();
  paint.fill();
  paint.fillStyle = palette.manilaDeep;
  paint.beginPath();
  paint.moveTo(cx, height * 0.78);
  paint.lineTo(cx - 9, height);
  paint.lineTo(cx + 9, height);
  paint.closePath();
  paint.fill();
}

export function paintPassportBearer(
  palette: Palette,
  seat: PassportColor,
  portrait?: HTMLImageElement | null,
  _disguise: DisguiseId = "none",
  identity: CoverIdentity = TRIAL_IDENTITIES[seat],
  appearance: Parameters<typeof paintLayeredAppearance>[2] = agentRoster[seat].appearance,
): HTMLCanvasElement {
  const { canvas, context: paint } = securityPage(palette, 3);
  pageHeader(paint, palette, identity, `${palette.affiliation[identity.affiliation].label.toUpperCase()} ALIAS`, "");

  const photo = { x: 28, y: 48, width: 150, height: 184 };
  paint.save();
  paint.translate(photo.x + photo.width / 2, photo.y + photo.height / 2);
  paint.rotate(-0.022);
  paint.translate(-photo.width / 2, -photo.height / 2);
  paint.save();
  paint.shadowColor = palette.ink;
  paint.shadowBlur = 7;
  paint.shadowOffsetX = 2;
  paint.shadowOffsetY = 3;
  paint.fillStyle = palette.margin;
  paint.fillRect(-6, -6, photo.width + 12, photo.height + 12);
  paint.restore();
  paint.save();
  paint.beginPath();
  paint.rect(0, 0, photo.width, photo.height);
  paint.clip();
  if (portrait) {
    paintLayeredAppearance(paint, palette, appearance, photo.width, photo.height, {
      background: "studio",
    });
  } else {
    silhouette(paint, palette, photo.width, photo.height);
  }
  paint.restore();
  paint.lineWidth = 1.2;
  paint.strokeStyle = palette.ink;
  paint.strokeRect(0, 0, photo.width, photo.height);
  // Crisp outer photographic album corner mounts (zero eyelets or watermark logos covering the portrait).
  paint.fillStyle = palette.ink;
  const corner = 11;
  for (const [cx0, cy0, dx, dy] of [
    [-6, -6, 1, 1],
    [photo.width + 6, -6, -1, 1],
    [-6, photo.height + 6, 1, -1],
    [photo.width + 6, photo.height + 6, -1, -1],
  ] as const) {
    paint.beginPath();
    paint.moveTo(cx0, cy0);
    paint.lineTo(cx0 + dx * corner, cy0);
    paint.lineTo(cx0, cy0 + dy * corner);
    paint.closePath();
    paint.fill();
  }
  paint.restore();

  // Place seat wedge cleanly inside the top-right header corner so it never clips the portrait album mount.
  paint.fillStyle = palette.seat[seat].color;
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.2;
  paint.beginPath();
  paint.moveTo(PAGE.width, 0);
  paint.lineTo(PAGE.width - 30, 0);
  paint.lineTo(PAGE.width, 30);
  paint.closePath();
  paint.fill();
  paint.stroke();

  const signature: [number, number][] = [];
  const random = seeded(seat.length * 13);
  for (let i = 0; i <= 26; i++) {
    signature.push([44 + i * 4.6, 250 + Math.sin(i * 1.3) * (4 + random() * 7) - i * 0.25]);
  }
  pencilLine(paint, signature, { color: palette.ink, width: 1.8, seed: 5, wobble: 0.8 });
  paint.globalAlpha = 0.5;
  paint.fillStyle = palette.ink;
  paint.fillRect(34, 262, PAGE.width - 68, 0.9);
  paint.globalAlpha = 1;
  paint.font = `700 14px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.textAlign = "center";
  paint.textBaseline = "alphabetic";
  paint.fillStyle = palette.inkMuted;
  paint.fillText("SIGNATURE OF BEARER", PAGE.width / 2 + 1, 280);
  return canvas;
}

function visa(paint: Paint, palette: Palette, shape: "round" | "box", color: string, x: number, y: number, turn: number, lines: readonly [string, string]) {
  paint.save();
  paint.translate(x, y);
  paint.rotate(turn);
  paint.globalAlpha = 0.74;
  paint.strokeStyle = color;
  paint.fillStyle = color;
  paint.lineWidth = 2;
  if (shape === "round") {
    paint.beginPath();
    paint.arc(0, 0, 30, 0, Math.PI * 2);
    paint.stroke();
    paint.lineWidth = 0.9;
    paint.beginPath();
    paint.arc(0, 0, 26, 0, Math.PI * 2);
    paint.stroke();
  } else {
    roundedRect(paint, -38, -21, 76, 42, 4);
    paint.stroke();
  }
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.font = `800 ${shape === "round" ? 14 : 17}px ${palette.font.display}`;
  spaced(paint, 1.5);
  paint.fillText(lines[0], 0.8, -8);
  paint.fillRect(-22, 0.5, 44, 1);
  paint.font = `700 12px ${palette.font.typewriter}`;
  spaced(paint, 0);
  paint.fillText(lines[1], 0, 11);
  paint.restore();
}

export function paintPassportIdentity(
  palette: Palette,
  seat: PassportColor,
  identity: CoverIdentity = TRIAL_IDENTITIES[seat],
): HTMLCanvasElement {
  const { canvas, context: paint } = securityPage(palette, 9);
  pageHeader(paint, palette, identity, "PARTICULARS", identity.serial);

  const fields: [string, string][] = [
    ["SURNAME", identity.surname],
    ["GIVEN NAMES", identity.given],
    ["OCCUPATION", identity.trade],
    identity.summary ? ["COVER", identity.summary.cover] : ["BORN", identity.born],
    identity.summary ? ["CITIES VISITED", String(identity.summary.cities)] : ["DISTINGUISHING MARKS", identity.marks],
  ];
  paint.textAlign = "left";
  paint.textBaseline = "alphabetic";
  fields.forEach(([label, value], index) => {
    const y = HEADER + 21 + index * 35;
    paint.fillStyle = palette.inkMuted;
    paint.font = `700 13px ${palette.font.display}`;
    spaced(paint, 2.2);
    paint.fillText(label, 16, y);
    paint.fillStyle = palette.ink;
    let size = index === 0 ? 23 : 18;
    paint.font = `700 ${size}px ${palette.font.typewriter}`;
    spaced(paint, 0.4);
    while (paint.measureText(value).width > PAGE.width - 34 && size > 12) {
      size -= 1;
      paint.font = `700 ${size}px ${palette.font.typewriter}`;
    }
    paint.fillText(value, 16, y + 20, PAGE.width - 34);
    paint.save();
    paint.globalAlpha = 0.45;
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 0.9;
    paint.setLineDash([1.2, 3]);
    paint.beginPath();
    paint.moveTo(16, y + 25.5);
    paint.lineTo(PAGE.width - 16, y + 25.5);
    paint.stroke();
    paint.restore();
  });

  if (identity.visas[0]) visa(paint, palette, "round", palette.stampBlue, 46, 262, -0.2, identity.visas[0]!);
  if (identity.visas[1]) visa(paint, palette, "box", palette.inkMuted, 122, 266, 0.07, identity.visas[1]!);

  paint.save();
  paint.translate(166, 240);
  paint.rotate(-0.16);
  paint.globalAlpha = 0.84;
  paint.strokeStyle = palette.stamp;
  paint.fillStyle = palette.stamp;
  paint.lineWidth = 2.6;
  roundedRect(paint, -40, -14, 80, 28, 3);
  paint.stroke();
  paint.font = `800 20px ${palette.font.display}`;
  spaced(paint, 5);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText("COVER", 2, 1.5);
  paint.restore();
  return canvas;
}
