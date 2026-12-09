import type { Affiliation, PassportColor } from "@repo/game";
import type { Paint } from "#lib/board/paint.ts";
import { makeCanvas, roundedRect } from "#lib/board/paint.ts";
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
};

export const DEFAULT_AGENT_IDENTITIES: Record<PassportColor, AgentIdentity> = {
  black: {
    seat: "black",
    portraitUrl: "/art/agents/agent-black.webp",
    landmarks: { eyeY: 0.34, lipY: 0.455, crownY: 0.165, faceW: 0.44 },
    disguise: "fedora",
    surname: "VOSS",
    given: "Anton Emil",
    trade: "Piano tuner",
    born: "Graz, 1921",
    marks: "None he admits to",
    affiliation: "soviet",
    serial: "K 20417",
    visas: [
      ["PRAGUE", "3 FEB 62"],
      ["KIEV", "19 FEB 62"],
    ],
  },
  green: {
    seat: "green",
    portraitUrl: "/art/agents/agent-green.webp",
    landmarks: { eyeY: 0.37, lipY: 0.48, crownY: 0.175, faceW: 0.41 },
    disguise: "glasses",
    surname: "HARGREAVE",
    given: "Simone Ruth",
    trade: "Wine importer",
    born: "Leeds, 1928",
    marks: "Scar, left wrist",
    affiliation: "allied",
    serial: "B 77102",
    visas: [
      ["PARIS", "11 JAN 62"],
      ["ISTANBUL", "2 MAR 62"],
    ],
  },
  pink: {
    seat: "pink",
    portraitUrl: "/art/agents/agent-pink.webp",
    landmarks: { eyeY: 0.382, lipY: 0.486, crownY: 0.205, faceW: 0.38 },
    disguise: "shades",
    surname: "DELACROIX",
    given: "Odette",
    trade: "Travel writer",
    born: "Lyon, 1930",
    marks: "Reads lips",
    affiliation: "neutral",
    serial: "N 31866",
    visas: [
      ["CAIRO", "27 JAN 62"],
      ["BOMBAY", "8 MAR 62"],
    ],
  },
  white: {
    seat: "white",
    portraitUrl: "/art/agents/agent-white.webp",
    landmarks: { eyeY: 0.285, lipY: 0.392, crownY: 0.12, faceW: 0.42 },
    disguise: "mustache",
    surname: "LINDQVIST",
    given: "Per Olof",
    trade: "Ski instructor",
    born: "Kiruna, 1925",
    marks: "Limp when it rains",
    affiliation: "allied",
    serial: "B 60955",
    visas: [
      ["LONDON", "30 DEC 61"],
      ["TORONTO", "21 FEB 62"],
    ],
  },
};

/** Reactive shared agent roster: editing a disguise or portrait updates passports, board standees, and vehicles together. */
export const agentRoster = $state<Record<PassportColor, AgentIdentity>>({
  black: { ...DEFAULT_AGENT_IDENTITIES.black },
  green: { ...DEFAULT_AGENT_IDENTITIES.green },
  pink: { ...DEFAULT_AGENT_IDENTITIES.pink },
  white: { ...DEFAULT_AGENT_IDENTITIES.white },
});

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
    const lensW = faceW * 0.46;
    const lensH = faceW * (disguise === "shades" ? 0.25 : 0.22);
    const gap = faceW * 0.08;
    paint.lineWidth = Math.max(1.8, faceW * 0.048);
    paint.strokeStyle = disguise === "shades" ? palette.ink : palette.deskWood;
    paint.fillStyle = disguise === "shades" ? palette.ink : palette.lamp;
    for (const side of [-1, 1]) {
      const lx = side === -1 ? cx - gap - lensW : cx + gap;
      // Subtle cast shadow under frame rim
      paint.save();
      paint.fillStyle = palette.ink;
      paint.globalAlpha = 0.2;
      roundedRect(paint, lx + 1, eyeY - lensH / 2 + 2, lensW, lensH, lensH * 0.36);
      paint.fill();
      paint.restore();

      roundedRect(paint, lx, eyeY - lensH / 2, lensW, lensH, lensH * 0.36);
      paint.save();
      paint.globalAlpha = disguise === "shades" ? 0.9 : 0.16;
      paint.fill();
      paint.restore();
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
    paint.lineWidth = Math.max(1.4, faceW * 0.032);
    paint.beginPath();
    paint.moveTo(cx - gap - lensW, eyeY - lensH * 0.14);
    paint.lineTo(cx - gap - lensW - faceW * 0.16, eyeY - lensH * 0.28);
    paint.moveTo(cx + gap + lensW, eyeY - lensH * 0.14);
    paint.lineTo(cx + gap + lensW + faceW * 0.16, eyeY - lensH * 0.28);
    paint.stroke();
  }

  if (disguise === "mustache") {
    const mw = faceW * 0.36;
    const mh = faceW * 0.085;
    // Soft shadow beneath mustache hairs
    paint.save();
    paint.fillStyle = palette.ink;
    paint.globalAlpha = 0.3;
    paint.beginPath();
    paint.ellipse(cx, lipY + mh * 0.4, mw * 0.92, mh * 0.55, 0, 0, Math.PI * 2);
    paint.fill();
    paint.restore();

    paint.fillStyle = palette.deskWoodGrain;
    paint.beginPath();
    paint.moveTo(cx, lipY - mh * 0.35);
    paint.quadraticCurveTo(cx - mw * 0.52, lipY - mh * 0.72, cx - mw, lipY + mh * 0.45);
    paint.quadraticCurveTo(cx - mw * 0.44, lipY + mh * 0.62, cx, lipY + mh * 0.18);
    paint.quadraticCurveTo(cx + mw * 0.44, lipY + mh * 0.62, cx + mw, lipY + mh * 0.45);
    paint.quadraticCurveTo(cx + mw * 0.52, lipY - mh * 0.72, cx, lipY - mh * 0.35);
    paint.closePath();
    paint.fill();
    // Subtle silver-grey hair grain strokes so it blends into painterly portraits
    paint.strokeStyle = palette.manilaDeep;
    paint.globalAlpha = 0.35;
    paint.lineWidth = Math.max(0.8, faceW * 0.012);
    for (let s = -4; s <= 4; s++) {
      paint.beginPath();
      paint.moveTo(cx + s * mw * 0.17, lipY - mh * 0.22);
      paint.lineTo(cx + s * mw * 0.21, lipY + mh * 0.34);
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
    const topY = crownY + faceW * 0.14;
    const uw = faceW * 0.72;
    const uh = faceW * 0.44;
    paint.fillStyle = palette.deskWoodGrain;
    roundedRect(paint, cx - uw, topY - uh, uw * 2, uh * 1.05, uw * 0.34);
    paint.fill();
    paint.fillStyle = palette.inkMuted;
    roundedRect(paint, cx - uw * 1.06, topY - uh * 0.62, uw * 2.12, uh * 0.64, uw * 0.18);
    paint.fill();
    paint.fillStyle = palette.deskWoodGrain;
    roundedRect(paint, cx - uw * 1.16, topY - uh * 0.24, uw * 0.36, uh * 1.32, uw * 0.14);
    paint.fill();
    roundedRect(paint, cx + uw * 0.8, topY - uh * 0.24, uw * 0.36, uh * 1.32, uw * 0.14);
    paint.fill();
    paint.beginPath();
    paint.arc(cx, topY - uh * 0.3, faceW * 0.11, 0, Math.PI * 2);
    paint.fillStyle = palette.stamp;
    paint.fill();
    paint.strokeStyle = palette.foil;
    paint.lineWidth = 1.5;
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

/** Paints a crisp laminated portrait card texture for 3D board standees and vehicle pilot windows. */
export function paintStandeeFace(
  palette: Palette,
  seat: PassportColor,
  image: HTMLImageElement | null | undefined,
  disguise: DisguiseId,
  label: string,
): HTMLCanvasElement {
  const width = 180;
  const height = 224;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  // Cream archival photo card mat with seat-colored bottom name tab.
  paint.fillStyle = palette.margin;
  paint.fillRect(0, 0, width, height);

  const pad = 10;
  const photoW = width - pad * 2;
  const photoH = height - 46;
  paint.save();
  paint.beginPath();
  paint.rect(pad, pad, photoW, photoH);
  paint.clip();
  paint.translate(pad, pad);
  paintAgentPortrait(paint, palette, image, disguise, photoW, photoH, agentRoster[seat].landmarks);
  paint.restore();

  paint.strokeStyle = palette.ink;
  paint.lineWidth = 2.4;
  paint.strokeRect(pad, pad, photoW, photoH);

  // Seat-colored identification strip at bottom of the standee card.
  paint.fillStyle = palette.seat[seat].color;
  paint.fillRect(0, height - 30, width, 30);
  paint.fillStyle = palette.ink;
  paint.fillRect(0, height - 32, width, 2);

  paint.fillStyle = seat === "black" ? palette.margin : palette.ink;
  paint.font = `800 18px ${palette.font.display}`;
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText(label.toUpperCase(), width / 2, height - 14.5);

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
