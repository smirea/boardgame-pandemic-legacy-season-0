import { pack, type Affiliation, type OccupationId, type PassportColor } from "@repo/game";
import type { Paint } from "#lib/board/paint.ts";
import { makeCanvas, medallion, roundedRect, spaced } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type DisguiseId = "none" | "glasses" | "fedora" | "ushanka" | "scarf" | "mustache" | "shades";

export type DisguiseSpec = {
  id: DisguiseId;
  label: string;
  eraNote: string;
};

export const DISGUISES: readonly DisguiseSpec[] = [
  { id: "none", label: "Unadorned", eraNote: "Clean passport photograph before field alterations." },
  { id: "glasses", label: "Horn-Rimmed", eraNote: "1962 tortoiseshell academic frames — dulls sharp cheekbones." },
  { id: "shades", label: "Dark Shades", eraNote: "Heavy Continental sunglasses for bright Mediterranean crossings." },
  { id: "fedora", label: "Trilby Fedora", eraNote: "Tilted felt brim casting shadow across the hairline." },
  { id: "ushanka", label: "Fur Ushanka", eraNote: "Siberian winter ear-flap cap for Soviet bloc cover." },
  { id: "scarf", label: "Riviera Beret", eraNote: "Shaded wool beret angled across the temple for Continental crossings." },
  { id: "mustache", label: "Mustache", eraNote: "Trimmed mid-century diplomat mustache applied with spirit gum." },
] as const;

export function disguiseLabel(id: DisguiseId): string {
  return DISGUISES.find((d) => d.id === id)?.label ?? id;
}

export type AliasRecord = {
  surname: string;
  occupationId: OccupationId;
  disguise: DisguiseId;
  serial: string;
};

export type PortraitLandmarks = {
  /** Vertical fraction [0..1] of the portrait image where eye centers sit. */
  eyeY: number;
  /** Vertical fraction [0..1] of the portrait image directly below the nose / above the upper lip. */
  lipY: number;
  /** Vertical fraction [0..1] of the portrait image at the hairline / brow crest. */
  crownY: number;
  /** Horizontal fraction [0..1] of portrait image width spanning cheekbone-to-cheekbone. */
  faceW: number;
};

export type AgentIdentity = {
  seat: PassportColor;
  portraitUrl: string;
  cutoutUrl: string;
  landmarks: PortraitLandmarks;
  disguise: DisguiseId;
  surname: string;
  given: string;
  trade: string;
  born: string;
  marks: string;
  affiliation: Affiliation;
  serial: string;
  visas: readonly [string, string][];
  /** Per-affiliation alias records so forging Neutral/Soviet passports keeps each booklet distinct and live-synced. */
  aliases: Record<Affiliation, AliasRecord>;
};

export const DEFAULT_AGENT_IDENTITIES: Record<PassportColor, AgentIdentity> = {
  black: {
    seat: "black",
    portraitUrl: "/art/agents/agent-black.webp",
    cutoutUrl: "/art/agents/agent-black-cutout.webp",
    landmarks: { eyeY: 0.34, lipY: 0.455, crownY: 0.165, faceW: 0.44 },
    disguise: "fedora",
    surname: "VOSS",
    given: "Anton Emil",
    trade: "Hospital Administrator",
    born: "Graz, 1921",
    marks: "None he admits to",
    affiliation: "soviet",
    serial: "K 20417",
    visas: [
      ["PRAGUE", "3 FEB 62"],
      ["KIEV", "19 FEB 62"],
    ],
    aliases: {
      allied: { surname: "VOSS", occupationId: "hospital-administrator", disguise: "fedora", serial: "B 20417" },
      neutral: { surname: "RICHTER", occupationId: "electrician", disguise: "glasses", serial: "N 51904" },
      soviet: { surname: "VOLKOV", occupationId: "street-cleaner", disguise: "ushanka", serial: "K 20417" },
    },
  },
  green: {
    seat: "green",
    portraitUrl: "/art/agents/agent-green.webp",
    cutoutUrl: "/art/agents/agent-green-cutout.webp",
    landmarks: { eyeY: 0.37, lipY: 0.48, crownY: 0.175, faceW: 0.41 },
    disguise: "glasses",
    surname: "HARGREAVE",
    given: "Simone Ruth",
    trade: "Clinic Planner",
    born: "Leeds, 1928",
    marks: "Scar, left wrist",
    affiliation: "allied",
    serial: "B 77102",
    visas: [
      ["PARIS", "11 JAN 62"],
      ["ISTANBUL", "2 MAR 62"],
    ],
    aliases: {
      allied: { surname: "HARGREAVE", occupationId: "clinic-planner", disguise: "glasses", serial: "B 77102" },
      neutral: { surname: "VERMEER", occupationId: "cargo-pilot", disguise: "scarf", serial: "N 44218" },
      soviet: { surname: "KOVALEVA", occupationId: "collective-manager", disguise: "ushanka", serial: "K 80311" },
    },
  },
  pink: {
    seat: "pink",
    portraitUrl: "/art/agents/agent-pink.webp",
    cutoutUrl: "/art/agents/agent-pink-cutout.webp",
    landmarks: { eyeY: 0.382, lipY: 0.486, crownY: 0.205, faceW: 0.38 },
    disguise: "shades",
    surname: "DELACROIX",
    given: "Odette",
    trade: "Research Assistant",
    born: "Lyon, 1930",
    marks: "Reads lips",
    affiliation: "neutral",
    serial: "N 31866",
    visas: [
      ["CAIRO", "27 JAN 62"],
      ["BOMBAY", "8 MAR 62"],
    ],
    aliases: {
      allied: { surname: "DELACROIX", occupationId: "research-assistant", disguise: "shades", serial: "B 31866" },
      neutral: { surname: "MARCHAND", occupationId: "plastics-technician", disguise: "shades", serial: "N 31866" },
      soviet: { surname: "SOKOLOVA", occupationId: "first-assistant", disguise: "scarf", serial: "K 31866" },
    },
  },
  white: {
    seat: "white",
    portraitUrl: "/art/agents/agent-white.webp",
    cutoutUrl: "/art/agents/agent-white-cutout.webp",
    landmarks: { eyeY: 0.285, lipY: 0.392, crownY: 0.12, faceW: 0.42 },
    disguise: "mustache",
    surname: "LINDQVIST",
    given: "Per Olof",
    trade: "Medical Conference Coordinator",
    born: "Kiruna, 1925",
    marks: "Limp when it rains",
    affiliation: "allied",
    serial: "B 60955",
    visas: [
      ["LONDON", "30 DEC 61"],
      ["TORONTO", "21 FEB 62"],
    ],
    aliases: {
      allied: {
        surname: "LINDQVIST",
        occupationId: "medical-conference-coordinator",
        disguise: "mustache",
        serial: "B 60955",
      },
      neutral: { surname: "EKSTRÖM", occupationId: "aluminum-salesperson", disguise: "glasses", serial: "N 60955" },
      soviet: { surname: "MOROZOV", occupationId: "red-army-doctor", disguise: "ushanka", serial: "K 60955" },
    },
  },
};

function cloneIdentity(src: AgentIdentity): AgentIdentity {
  return {
    ...src,
    aliases: {
      allied: { ...src.aliases.allied },
      neutral: { ...src.aliases.neutral },
      soviet: { ...src.aliases.soviet },
    },
  };
}

/** Reactive shared agent roster: editing any alias updates passports, board standees, cast cards, and vehicles together. */
export const agentRoster = $state<Record<PassportColor, AgentIdentity>>({
  black: cloneIdentity(DEFAULT_AGENT_IDENTITIES.black),
  green: cloneIdentity(DEFAULT_AGENT_IDENTITIES.green),
  pink: cloneIdentity(DEFAULT_AGENT_IDENTITIES.pink),
  white: cloneIdentity(DEFAULT_AGENT_IDENTITIES.white),
});

/** Updates one affiliation's alias and mirrors active standee/vehicle fields in lockstep. */
export function updateSeatAlias(
  seat: PassportColor,
  affiliation: Affiliation,
  patch: Partial<Pick<AliasRecord, "surname" | "occupationId" | "disguise">>,
) {
  const entry = agentRoster[seat];
  const alias = entry.aliases[affiliation];
  if (patch.surname !== undefined) alias.surname = patch.surname.toUpperCase();
  if (patch.occupationId !== undefined) alias.occupationId = patch.occupationId;
  if (patch.disguise !== undefined) alias.disguise = patch.disguise;
  entry.affiliation = affiliation;
  entry.surname = alias.surname;
  entry.disguise = alias.disguise;
  entry.trade = pack.occupationById[alias.occupationId]?.name ?? entry.trade;
  entry.serial = alias.serial;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImageAsset(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image asset: ${url}`));
    img.src = url;
  });
  imageCache.set(url, promise);
  return promise;
}

export async function loadAgentPortraits(): Promise<Record<PassportColor, HTMLImageElement>> {
  const seats: PassportColor[] = ["black", "green", "pink", "white"];
  const entries = await Promise.all(
    seats.map(async (seat) => [seat, await loadImageAsset(agentRoster[seat].portraitUrl)] as const),
  );
  return Object.fromEntries(entries) as Record<PassportColor, HTMLImageElement>;
}

export async function loadAgentCutouts(): Promise<Record<PassportColor, HTMLImageElement>> {
  const seats: PassportColor[] = ["black", "green", "pink", "white"];
  const entries = await Promise.all(
    seats.map(async (seat) => [seat, await loadImageAsset(agentRoster[seat].cutoutUrl)] as const),
  );
  return Object.fromEntries(entries) as Record<PassportColor, HTMLImageElement>;
}

const DEFAULT_LANDMARKS: PortraitLandmarks = { eyeY: 0.35, lipY: 0.46, crownY: 0.17, faceW: 0.42 };

/** Paints calibrated 1962 painterly disguise overlays anchored to exact mapped portrait facial landmarks. */
export function paintDisguiseOverlay(
  paint: Paint,
  palette: Palette,
  disguise: DisguiseId,
  width: number,
  height: number,
  mapped?: { eyeY: number; lipY: number; crownY: number; faceW: number },
) {
  if (disguise === "none") return;
  const cx = width * 0.5;
  const eyeY = mapped?.eyeY ?? height * DEFAULT_LANDMARKS.eyeY;
  const lipY = mapped?.lipY ?? height * DEFAULT_LANDMARKS.lipY;
  const crownY = mapped?.crownY ?? height * DEFAULT_LANDMARKS.crownY;
  const faceW = mapped?.faceW ?? width * DEFAULT_LANDMARKS.faceW;
  paint.save();

  if (disguise === "glasses" || disguise === "shades") {
    const lensW = faceW * (disguise === "shades" ? 0.42 : 0.39);
    const lensH = faceW * (disguise === "shades" ? 0.24 : 0.21);
    const gap = faceW * 0.065;
    paint.lineWidth = Math.max(1.8, faceW * 0.048);
    paint.strokeStyle = disguise === "shades" ? palette.ink : palette.deskWood;
    paint.fillStyle = disguise === "shades" ? palette.ink : palette.lamp;
    for (const side of [-1, 1]) {
      const lx = side === -1 ? cx - gap - lensW : cx + gap;
      // Subtle cast shadow under frame rim (stroke only for clear glasses so lens glass stays optically transparent)
      paint.save();
      paint.strokeStyle = palette.ink;
      paint.fillStyle = palette.ink;
      paint.globalAlpha = 0.22;
      roundedRect(paint, lx + 1, eyeY - lensH / 2 + 2, lensW, lensH, lensH * 0.36);
      if (disguise === "shades") {
        paint.fill();
      } else {
        paint.stroke();
      }
      paint.restore();

      roundedRect(paint, lx, eyeY - lensH / 2, lensW, lensH, lensH * 0.36);
      if (disguise === "shades") {
        paint.save();
        paint.globalAlpha = 0.9;
        paint.fill();
        paint.restore();
      }
      paint.stroke();
      if (disguise === "shades") {
        paint.save();
        paint.strokeStyle = palette.margin;
        paint.globalAlpha = 0.38;
        paint.lineWidth = Math.max(1, faceW * 0.02);
        paint.beginPath();
        paint.moveTo(lx + lensW * 0.18, eyeY - lensH * 0.22);
        paint.lineTo(lx + lensW * 0.46, eyeY + lensH * 0.14);
        paint.stroke();
        paint.restore();
      }
    }
    paint.beginPath();
    paint.moveTo(cx - gap, eyeY - lensH * 0.08);
    paint.quadraticCurveTo(cx, eyeY - lensH * 0.28, cx + gap, eyeY - lensH * 0.08);
    paint.stroke();
    paint.lineWidth = Math.max(1.3, faceW * 0.028);
    paint.beginPath();
    paint.moveTo(cx - gap - lensW, eyeY - lensH * 0.1);
    paint.lineTo(cx - gap - lensW - faceW * 0.035, eyeY - lensH * 0.14);
    paint.moveTo(cx + gap + lensW, eyeY - lensH * 0.1);
    paint.lineTo(cx + gap + lensW + faceW * 0.035, eyeY - lensH * 0.14);
    paint.stroke();
  }

  if (disguise === "mustache") {
    const mw = faceW * 0.44;
    const mh = faceW * 0.12;
    // Soft shadow beneath mustache hairs
    paint.save();
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.34;
    paint.beginPath();
    paint.ellipse(cx, lipY + mh * 0.42, mw * 0.94, mh * 0.58, 0, 0, Math.PI * 2);
    paint.fill();
    paint.restore();

    paint.fillStyle = palette.deskWoodGrain;
    paint.beginPath();
    paint.moveTo(cx, lipY - mh * 0.4);
    paint.quadraticCurveTo(cx - mw * 0.54, lipY - mh * 0.85, cx - mw, lipY + mh * 0.48);
    paint.quadraticCurveTo(cx - mw * 0.45, lipY + mh * 0.72, cx, lipY + mh * 0.2);
    paint.quadraticCurveTo(cx + mw * 0.45, lipY + mh * 0.72, cx + mw, lipY + mh * 0.48);
    paint.quadraticCurveTo(cx + mw * 0.54, lipY - mh * 0.85, cx, lipY - mh * 0.4);
    paint.closePath();
    paint.fill();
    // Subtle silver-grey hair grain strokes so it blends into painterly portraits
    paint.strokeStyle = palette.manilaDeep;
    paint.globalAlpha = 0.38;
    paint.lineWidth = Math.max(0.9, faceW * 0.015);
    for (let s = -4; s <= 4; s++) {
      paint.beginPath();
      paint.moveTo(cx + s * mw * 0.17, lipY - mh * 0.25);
      paint.lineTo(cx + s * mw * 0.21, lipY + mh * 0.38);
      paint.stroke();
    }
  }

  if (disguise === "fedora") {
    const brimY = crownY + faceW * 0.14;
    const hatW = faceW * 0.66;
    const crownH = faceW * 0.48;
    paint.save();
    paint.translate(cx, brimY);
    paint.rotate(-0.06);
    // Cast brow shadow under fedora brim
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.34;
    paint.beginPath();
    paint.ellipse(0, faceW * 0.07, hatW * 1.12, faceW * 0.11, 0, 0, Math.PI * 2);
    paint.fill();
    paint.globalAlpha = 1;
    // Crown
    const crownGrad = paint.createLinearGradient(-hatW, -crownH, hatW, 0);
    crownGrad.addColorStop(0, palette.inkMuted);
    crownGrad.addColorStop(0.55, palette.deskWood);
    crownGrad.addColorStop(1, palette.ink);
    paint.fillStyle = crownGrad;
    paint.beginPath();
    paint.moveTo(-hatW, 0);
    paint.quadraticCurveTo(-hatW * 0.9, -crownH, -hatW * 0.24, -crownH * 0.94);
    paint.quadraticCurveTo(0, -crownH * 0.78, hatW * 0.28, -crownH * 0.96);
    paint.quadraticCurveTo(hatW * 0.92, -crownH, hatW, 0);
    paint.closePath();
    paint.fill();
    // Ribbon band
    paint.fillStyle = palette.stampDeep;
    paint.fillRect(-hatW * 0.98, -crownH * 0.19, hatW * 1.96, crownH * 0.19);
    // Wide tilted brim
    paint.fillStyle = palette.ink;
    paint.beginPath();
    paint.ellipse(0, 0, hatW * 1.54, faceW * 0.11, 0, 0, Math.PI * 2);
    paint.fill();
    paint.strokeStyle = palette.margin;
    paint.globalAlpha = 0.24;
    paint.lineWidth = 1.1;
    paint.stroke();
    paint.restore();
  }

  if (disguise === "ushanka") {
    // Contoured 1962 Siberian fur ushanka sitting snugly down to the brow with curved fur crown & ear flaps.
    const browY = crownY + faceW * 0.28;
    const uw = faceW * 0.66;
    const uh = faceW * 0.48;
    // Soft brow shadow cast by fur front flap
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.28;
    paint.beginPath();
    paint.ellipse(cx, browY + faceW * 0.04, uw * 1.05, faceW * 0.09, 0, 0, Math.PI * 2);
    paint.fill();
    paint.globalAlpha = 1;
    // Quilted domed crown behind the fur visor
    const domeGrad = paint.createRadialGradient(cx - uw * 0.2, browY - uh * 0.6, uw * 0.1, cx, browY - uh * 0.3, uw * 1.1);
    domeGrad.addColorStop(0, palette.inkMuted);
    domeGrad.addColorStop(1, palette.deskWoodGrain);
    paint.fillStyle = domeGrad;
    paint.beginPath();
    paint.ellipse(cx, browY - uh * 0.36, uw * 0.94, uh * 0.68, 0, Math.PI, Math.PI * 2);
    paint.lineTo(cx + uw * 0.94, browY);
    paint.lineTo(cx - uw * 0.94, browY);
    paint.closePath();
    paint.fill();
    // Tapered ear flaps hugging the temples
    paint.fillStyle = palette.deskWoodGrain;
    for (const side of [-1, 1]) {
      paint.beginPath();
      paint.moveTo(cx + side * uw * 0.72, browY - uh * 0.26);
      paint.quadraticCurveTo(cx + side * uw * 1.12, browY + uh * 0.15, cx + side * uw * 0.94, browY + uh * 0.72);
      paint.quadraticCurveTo(cx + side * uw * 0.74, browY + uh * 0.78, cx + side * uw * 0.68, browY + uh * 0.3);
      paint.closePath();
      paint.fill();
    }
    // Curved plush front fur cuff with fine fur bristles
    const cuffGrad = paint.createLinearGradient(cx, browY - uh * 0.62, cx, browY + faceW * 0.04);
    cuffGrad.addColorStop(0, palette.inkMuted);
    cuffGrad.addColorStop(0.5, palette.deskWood);
    cuffGrad.addColorStop(1, palette.deskWoodGrain);
    paint.fillStyle = cuffGrad;
    paint.beginPath();
    paint.moveTo(cx - uw * 0.96, browY);
    paint.quadraticCurveTo(cx - uw * 0.92, browY - uh * 0.66, cx, browY - uh * 0.72);
    paint.quadraticCurveTo(cx + uw * 0.92, browY - uh * 0.66, cx + uw * 0.96, browY);
    paint.quadraticCurveTo(cx, browY - faceW * 0.08, cx - uw * 0.96, browY);
    paint.closePath();
    paint.fill();
    // Subtle crimson/gold enamel badge centered on the front fur cuff
    paint.beginPath();
    paint.arc(cx, browY - uh * 0.34, faceW * 0.095, 0, Math.PI * 2);
    paint.fillStyle = palette.stamp;
    paint.fill();
    paint.strokeStyle = palette.foil;
    paint.lineWidth = 1.4;
    paint.stroke();
  }

  if (disguise === "scarf") {
    // Painterly shaded 1962 Riviera wool beret & draped collar kerchief matching gouache portrait lighting.
    const bx = cx - faceW * 0.08;
    const by = crownY + faceW * 0.04;
    paint.save();
    paint.translate(bx, by);
    paint.rotate(-0.14);
    // Cast shadow across forehead
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.32;
    paint.beginPath();
    paint.ellipse(faceW * 0.08, faceW * 0.1, faceW * 0.62, faceW * 0.14, 0, 0, Math.PI * 2);
    paint.fill();
    paint.globalAlpha = 1;
    // Shaded crimson-plum Riviera beret crown
    const beretGrad = paint.createRadialGradient(-faceW * 0.24, -faceW * 0.18, faceW * 0.08, 0, 0, faceW * 0.84);
    beretGrad.addColorStop(0, palette.stamp);
    beretGrad.addColorStop(0.65, palette.stampDeep);
    beretGrad.addColorStop(1, palette.ink);
    paint.fillStyle = beretGrad;
    paint.beginPath();
    paint.moveTo(-faceW * 0.72, faceW * 0.08);
    paint.bezierCurveTo(-faceW * 0.88, -faceW * 0.28, -faceW * 0.18, -faceW * 0.44, faceW * 0.52, -faceW * 0.26);
    paint.bezierCurveTo(faceW * 0.76, -faceW * 0.18, faceW * 0.72, faceW * 0.08, faceW * 0.46, faceW * 0.12);
    paint.quadraticCurveTo(0, faceW * 0.02, -faceW * 0.72, faceW * 0.08);
    paint.closePath();
    paint.fill();
    // Subtle beret stem & stitched leather headband rim
    paint.strokeStyle = palette.ink;
    paint.lineWidth = Math.max(1.5, faceW * 0.032);
    paint.beginPath();
    paint.moveTo(-faceW * 0.08, -faceW * 0.33);
    paint.quadraticCurveTo(-faceW * 0.04, -faceW * 0.44, faceW * 0.06, -faceW * 0.42);
    paint.stroke();
    paint.strokeStyle = palette.manila;
    paint.globalAlpha = 0.22;
    paint.lineWidth = Math.max(1, faceW * 0.02);
    paint.beginPath();
    paint.moveTo(-faceW * 0.42, -faceW * 0.18);
    paint.quadraticCurveTo(0, -faceW * 0.3, faceW * 0.34, -faceW * 0.16);
    paint.stroke();
    paint.restore();
  }

  paint.restore();
}

/** Paints an agent's live passport portrait + active disguise into any canvas rect (passports, standees, vehicles). */
export function paintAgentPortrait(
  paint: Paint,
  palette: Palette,
  image: HTMLImageElement | null | undefined,
  disguise: DisguiseId,
  width: number,
  height: number,
  landmarks: PortraitLandmarks = DEFAULT_LANDMARKS,
) {
  paint.save();
  paint.fillStyle = palette.manilaDeep;
  paint.fillRect(0, 0, width, height);
  let mapped: { eyeY: number; lipY: number; crownY: number; faceW: number } | undefined;
  if (image) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const drawW = image.naturalWidth * scale;
    const drawH = image.naturalHeight * scale;
    const ox = (width - drawW) / 2;
    const oy = (height - drawH) * 0.2;
    paint.drawImage(image, ox, oy, drawW, drawH);
    mapped = {
      eyeY: oy + drawH * landmarks.eyeY,
      lipY: oy + drawH * landmarks.lipY,
      crownY: oy + drawH * landmarks.crownY,
      faceW: drawW * landmarks.faceW,
    };
  }
  paintDisguiseOverlay(paint, palette, disguise, width, height, mapped);
  paint.restore();
}

/**
 * Paints a background-free character silhouette cutout texture for 3D board standees.
 * No rectangular photo card or tiny nameplate — when hovered, paints a crisp alpha-dilated
 * silhouette outline in the player's seat color around the operative's exact contour.
 */
export function paintStandeeCutout(
  palette: Palette,
  seat: PassportColor,
  cutout: HTMLImageElement | null | undefined,
  disguise: DisguiseId,
  options: { hovered?: boolean; selected?: boolean } = {},
): HTMLCanvasElement {
  const width = 256;
  const height = 310;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  // Render the transparent character + disguise into an un-outlined subject buffer first.
  const subject = makeCanvas(width, height, 2);
  const sCtx = subject.context;
  const padX = 24;
  const padTop = 30;
  const drawBoxW = width - padX * 2;
  const drawBoxH = height - padTop;
  const landmarks = agentRoster[seat].landmarks;

  let mapped: { eyeY: number; lipY: number; crownY: number; faceW: number } | undefined;
  if (cutout) {
    const scale = Math.min(drawBoxW / cutout.naturalWidth, drawBoxH / cutout.naturalHeight);
    const drawW = cutout.naturalWidth * scale;
    const drawH = cutout.naturalHeight * scale;
    const ox = (width - drawW) / 2;
    const oy = height - drawH;
    sCtx.drawImage(cutout, ox, oy, drawW, drawH);
    mapped = {
      eyeY: oy + drawH * landmarks.eyeY,
      lipY: oy + drawH * landmarks.lipY,
      crownY: oy + drawH * landmarks.crownY,
      faceW: drawW * landmarks.faceW,
    };
  }
  paintDisguiseOverlay(sCtx, palette, disguise, width, height, mapped);

  // Build tinted alpha masks for clean pixel-accurate silhouette outlines.
  const stampOutline = (color: string, radius: number, steps = 20) => {
    const tint = makeCanvas(width, height, 2);
    const tCtx = tint.context;
    tCtx.drawImage(subject.canvas, 0, 0, width, height);
    tCtx.globalCompositeOperation = "source-in";
    tCtx.fillStyle = color;
    tCtx.fillRect(0, 0, width, height);
    tCtx.globalCompositeOperation = "source-over";

    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      paint.drawImage(tint.canvas, Math.cos(a) * radius, Math.sin(a) * radius, width, height);
    }
  };

  if (options.hovered) {
    // Dark outer contrast hairline so pale seat colors (white) remain unmistakable over light regions.
    stampOutline(palette.ink, 11.5, 24);
    stampOutline(palette.seat[seat].color, 8.5, 24);
  } else if (options.selected) {
    stampOutline(palette.ink, 6.2, 18);
    stampOutline(palette.seat[seat].color, 4.2, 18);
  } else {
    // Subtle dark silhouette edge so light hair/collars separate cleanly from bright map tiles and teammates.
    stampOutline(palette.ink, 2.8, 14);
  }

  paint.drawImage(subject.canvas, 0, 0, width, height);
  return canvas;
}

/**
 * Paints a crisp floating hover callout plate placed above a hovered 3D standee:
 * affiliation/passport emblem medallion + large legible alias surname framed in player seat color.
 */
export function paintHoverCallout(
  palette: Palette,
  seat: PassportColor,
  label: string,
  affiliation: Affiliation,
): HTMLCanvasElement {
  const width = 360;
  const height = 104;
  const { canvas, context: paint } = makeCanvas(width, height, 2);
  const bodyH = 84;
  const seatColor = palette.seat[seat].color;
  const affSpec = palette.affiliation[affiliation];

  // Drop shadow behind plaque
  paint.save();
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.42;
  roundedRect(paint, 10, 10, width - 20, bodyH - 4, 12);
  paint.fill();
  paint.restore();

  // Pointer triangle anchored at bottom center
  paint.fillStyle = seatColor;
  paint.beginPath();
  paint.moveTo(width / 2 - 14, bodyH - 2);
  paint.lineTo(width / 2 + 14, bodyH - 2);
  paint.lineTo(width / 2, height - 3);
  paint.closePath();
  paint.fill();

  // Deep espresso-charcoal plaque framed in the operative's seat color
  roundedRect(paint, 6, 4, width - 12, bodyH - 4, 12);
  paint.fillStyle = palette.ink;
  paint.fill();
  paint.lineWidth = 5;
  paint.strokeStyle = seatColor;
  paint.stroke();

  // Inner brass hairline accent
  roundedRect(paint, 13, 11, width - 26, bodyH - 18, 7);
  paint.lineWidth = 1.4;
  paint.strokeStyle = palette.foil;
  paint.globalAlpha = 0.55;
  paint.stroke();
  paint.globalAlpha = 1;

  // Affiliation / passport emblem medallion on the left
  medallion(paint, affSpec.icon, 52, bodyH / 2 + 2, 26, {
    disc: affSpec.cover,
    glyph: palette.foil,
    rim: palette.foil,
  });

  // Alias surname in large crisp uppercase display lettering
  paint.fillStyle = palette.margin;
  paint.font = `800 34px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  paint.fillText(label.toUpperCase(), 92, bodyH / 2 + 4);

  return canvas;
}

/** Circular framed portrait-disguise medallion mounted inside a traveling 3D vehicle's cockpit or wheelhouse. */
export function paintPilotMedallion(
  palette: Palette,
  seat: PassportColor,
  image: HTMLImageElement | null | undefined,
  disguise: DisguiseId,
): HTMLCanvasElement {
  const size = 160;
  const { canvas, context: paint } = makeCanvas(size, size, 2);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.48;
  const innerR = size * 0.41;

  paint.beginPath();
  paint.arc(cx, cy, outerR, 0, Math.PI * 2);
  paint.fillStyle = palette.seat[seat].color;
  paint.fill();
  paint.lineWidth = 4;
  paint.strokeStyle = palette.ink;
  paint.stroke();

  paint.save();
  paint.beginPath();
  paint.arc(cx, cy, innerR, 0, Math.PI * 2);
  paint.clip();
  // Zoom slightly toward head & shoulders so disguise reads unmistakably inside the vehicle cockpit.
  paint.translate(cx - innerR * 1.08, cy - innerR * 0.96);
  paintAgentPortrait(paint, palette, image, disguise, innerR * 2.16, innerR * 2.48, agentRoster[seat].landmarks);
  paint.restore();

  paint.beginPath();
  paint.arc(cx, cy, innerR, 0, Math.PI * 2);
  paint.lineWidth = 3;
  paint.strokeStyle = palette.margin;
  paint.stroke();

  return canvas;
}
