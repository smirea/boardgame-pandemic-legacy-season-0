import { pack, type Affiliation, type OccupationId, type PassportColor } from "@repo/game";
import type { Paint } from "#lib/board/paint.ts";
import { makeCanvas, medallion, roundedRect, spaced } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";
import {
  appearanceLayerSpecs,
  BASE_OPERATIVES,
  BASE_PORTRAIT_PROFILES,
  CANONICAL_PORTRAIT_ASPECT,
  getOptionById,
  resolveAppearanceLayers,
  summarizeAppearance,
  type AgentAppearance,
} from "./builderCatalog.ts";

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
  appearance: AgentAppearance;
  serial: string;
};

export type PortraitLandmarks = {
  eyeY: number;
  lipY: number;
  crownY: number;
  faceW: number;
};

export type AgentIdentity = {
  seat: PassportColor;
  portraitUrl: string;
  cutoutUrl: string;
  landmarks: PortraitLandmarks;
  disguise: DisguiseId;
  appearance: AgentAppearance;
  surname: string;
  given: string;
  trade: string;
  born: string;
  marks: string;
  affiliation: Affiliation;
  serial: string;
  visas: readonly [string, string][];
  /** Per-affiliation alias records so forging Allied/Neutral/Soviet passports keeps each booklet distinct and live-synced. */
  aliases: Record<Affiliation, AliasRecord>;
};

function cloneAppearance(a: AgentAppearance): AgentAppearance {
  return { ...a };
}

export const DEFAULT_AGENT_IDENTITIES: Record<PassportColor, AgentIdentity> = {
  black: {
    seat: "black",
    portraitUrl: "/art/builder/base-1.webp",
    cutoutUrl: "/art/builder/base-1.webp",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "fedora",
    appearance: {
      baseId: "base-1",
      wardrobe: "wear-tweed",
      hat: "hat-fedora",
      eyewear: "none",
      facialHair: "none",
      accessory: "acc-pipe",
    },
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
      allied: {
        surname: "VOSS",
        occupationId: "hospital-administrator",
        disguise: "fedora",
        appearance: {
          baseId: "base-1",
          wardrobe: "wear-tweed",
          hat: "hat-fedora",
          eyewear: "none",
          facialHair: "none",
          accessory: "acc-pipe",
        },
        serial: "B 20417",
      },
      neutral: {
        surname: "RICHTER",
        occupationId: "electrician",
        disguise: "glasses",
        appearance: {
          baseId: "base-1",
          wardrobe: "wear-trench",
          hat: "none",
          eyewear: "eye-hornrims",
          facialHair: "face-pencil",
          accessory: "none",
        },
        serial: "N 51904",
      },
      soviet: {
        surname: "VOLKOV",
        occupationId: "street-cleaner",
        disguise: "ushanka",
        appearance: {
          baseId: "base-1",
          wardrobe: "wear-greatcoat",
          hat: "hat-ushanka",
          eyewear: "none",
          facialHair: "face-walrus",
          accessory: "acc-pin",
        },
        serial: "K 20417",
      },
    },
  },
  green: {
    seat: "green",
    portraitUrl: "/art/builder/base-2.webp",
    cutoutUrl: "/art/builder/base-2.webp",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "glasses",
    appearance: {
      baseId: "base-2",
      wardrobe: "wear-diplomat",
      hat: "none",
      eyewear: "eye-hornrims",
      facialHair: "none",
      accessory: "none",
    },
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
      allied: {
        surname: "HARGREAVE",
        occupationId: "clinic-planner",
        disguise: "glasses",
        appearance: {
          baseId: "base-2",
          wardrobe: "wear-diplomat",
          hat: "none",
          eyewear: "eye-hornrims",
          facialHair: "none",
          accessory: "none",
        },
        serial: "B 77102",
      },
      neutral: {
        surname: "VERMEER",
        occupationId: "cargo-pilot",
        disguise: "scarf",
        appearance: {
          baseId: "base-2",
          wardrobe: "wear-pearls",
          hat: "hat-beret",
          eyewear: "eye-cateye",
          facialHair: "none",
          accessory: "none",
        },
        serial: "N 44218",
      },
      soviet: {
        surname: "KOVALEVA",
        occupationId: "collective-manager",
        disguise: "ushanka",
        appearance: {
          baseId: "base-2",
          wardrobe: "wear-greatcoat",
          hat: "hat-ushanka",
          eyewear: "none",
          facialHair: "none",
          accessory: "acc-pin",
        },
        serial: "K 80311",
      },
    },
  },
  pink: {
    seat: "pink",
    portraitUrl: "/art/builder/base-3.webp",
    cutoutUrl: "/art/builder/base-3.webp",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "shades",
    appearance: {
      baseId: "base-3",
      wardrobe: "wear-pearls",
      hat: "none",
      eyewear: "eye-shades",
      facialHair: "none",
      accessory: "acc-camera",
    },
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
      allied: {
        surname: "DELACROIX",
        occupationId: "research-assistant",
        disguise: "glasses",
        appearance: {
          baseId: "base-3",
          wardrobe: "wear-diplomat",
          hat: "none",
          eyewear: "eye-wire",
          facialHair: "none",
          accessory: "acc-camera",
        },
        serial: "B 31866",
      },
      neutral: {
        surname: "MARCHAND",
        occupationId: "plastics-technician",
        disguise: "shades",
        appearance: {
          baseId: "base-3",
          wardrobe: "wear-trench",
          hat: "hat-pillbox",
          eyewear: "eye-shades",
          facialHair: "none",
          accessory: "acc-holder",
        },
        serial: "N 31866",
      },
      soviet: {
        surname: "SOKOLOVA",
        occupationId: "first-assistant",
        disguise: "scarf",
        appearance: {
          baseId: "base-3",
          wardrobe: "wear-greatcoat",
          hat: "hat-beret",
          eyewear: "eye-shades",
          facialHair: "none",
          accessory: "none",
        },
        serial: "K 31866",
      },
    },
  },
  white: {
    seat: "white",
    portraitUrl: "/art/builder/base-4.webp",
    cutoutUrl: "/art/builder/base-4.webp",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "mustache",
    appearance: {
      baseId: "base-4",
      wardrobe: "wear-diplomat",
      hat: "hat-homburg",
      eyewear: "none",
      facialHair: "face-handlebar",
      accessory: "none",
    },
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
        appearance: {
          baseId: "base-4",
          wardrobe: "wear-diplomat",
          hat: "hat-homburg",
          eyewear: "none",
          facialHair: "face-handlebar",
          accessory: "none",
        },
        serial: "B 60955",
      },
      neutral: {
        surname: "EKSTRÖM",
        occupationId: "aluminum-salesperson",
        disguise: "glasses",
        appearance: {
          baseId: "base-4",
          wardrobe: "wear-tweed",
          hat: "none",
          eyewear: "eye-wire",
          facialHair: "face-goatee",
          accessory: "none",
        },
        serial: "N 60955",
      },
      soviet: {
        surname: "MOROZOV",
        occupationId: "red-army-doctor",
        disguise: "ushanka",
        appearance: {
          baseId: "base-4",
          wardrobe: "wear-greatcoat",
          hat: "hat-ushanka",
          eyewear: "none",
          facialHair: "face-walrus",
          accessory: "acc-pin",
        },
        serial: "K 60955",
      },
    },
  },
};

function cloneIdentity(src: AgentIdentity): AgentIdentity {
  return {
    ...src,
    appearance: cloneAppearance(src.appearance),
    aliases: {
      allied: { ...src.aliases.allied, appearance: cloneAppearance(src.aliases.allied.appearance) },
      neutral: { ...src.aliases.neutral, appearance: cloneAppearance(src.aliases.neutral.appearance) },
      soviet: { ...src.aliases.soviet, appearance: cloneAppearance(src.aliases.soviet.appearance) },
    },
  };
}

/** Reactive shared agent roster: editing any alias or disguise layer updates passports, 3D standees, vehicles, cast strip, and voting medallions together. */
export const agentRoster = $state<Record<PassportColor, AgentIdentity>>({
  black: cloneIdentity(DEFAULT_AGENT_IDENTITIES.black),
  green: cloneIdentity(DEFAULT_AGENT_IDENTITIES.green),
  pink: cloneIdentity(DEFAULT_AGENT_IDENTITIES.pink),
  white: cloneIdentity(DEFAULT_AGENT_IDENTITIES.white),
});

function disguiseToAppearancePatch(disguise: DisguiseId): Partial<AgentAppearance> {
  switch (disguise) {
    case "none":
      return { hat: "none", eyewear: "none", facialHair: "none" };
    case "glasses":
      return { eyewear: "eye-hornrims" };
    case "shades":
      return { eyewear: "eye-shades" };
    case "fedora":
      return { hat: "hat-fedora" };
    case "ushanka":
      return { hat: "hat-ushanka" };
    case "scarf":
      return { hat: "hat-beret" };
    case "mustache":
      return { facialHair: "face-handlebar" };
  }
}

/** Updates one affiliation's alias and mirrors active standee/vehicle fields in lockstep. */
export function updateSeatAlias(
  seat: PassportColor,
  affiliation: Affiliation,
  patch: Partial<Pick<AliasRecord, "surname" | "occupationId" | "disguise">> & {
    appearance?: Partial<AgentAppearance>;
  },
) {
  const entry = agentRoster[seat];
  const alias = entry.aliases[affiliation];
  if (patch.surname !== undefined) alias.surname = patch.surname.toUpperCase();
  if (patch.occupationId !== undefined) alias.occupationId = patch.occupationId;
  if (patch.disguise !== undefined) {
    alias.disguise = patch.disguise;
    Object.assign(alias.appearance, disguiseToAppearancePatch(patch.disguise));
  }
  if (patch.appearance) {
    Object.assign(alias.appearance, patch.appearance);
  }
  entry.affiliation = affiliation;
  entry.surname = alias.surname;
  entry.disguise = alias.disguise;
  entry.appearance = cloneAppearance(alias.appearance);
  entry.portraitUrl = `/art/builder/${alias.appearance.baseId}.webp`;
  entry.cutoutUrl = `/art/builder/${alias.appearance.baseId}.webp`;
  entry.trade = pack.occupationById[alias.occupationId]?.name ?? entry.trade;
  entry.serial = alias.serial;
  preloadAppearanceAssets(alias.appearance);
}

/** Quick helper used by PieceStudio disguise chips to update the seat's active modular disguise cleanly. */
export function applyQuickDisguise(seat: PassportColor, disguise: DisguiseId) {
  const entry = agentRoster[seat];
  updateSeatAlias(seat, entry.affiliation, { disguise });
}

export function appearanceLabel(seat: PassportColor, affiliation?: Affiliation): string {
  const entry = agentRoster[seat];
  const app = affiliation ? entry.aliases[affiliation].appearance : entry.appearance;
  return summarizeAppearance(app);
}

const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const loadedImages = new Map<string, HTMLImageElement>();

/** Reactive version counter incremented whenever any modular builder image finishes decoding. */
export const builderImageStore = $state({ version: 0 });

export function loadImageAsset(url: string): Promise<HTMLImageElement> {
  const cached = imagePromiseCache.get(url);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (url.startsWith("http")) img.crossOrigin = "anonymous";
    img.onload = () => {
      loadedImages.set(url, img);
      builderImageStore.version += 1;
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image asset: ${url}`));
    img.src = url;
  });
  imagePromiseCache.set(url, promise);
  return promise;
}

export function getCachedImage(url: string): HTMLImageElement | null {
  const ready = loadedImages.get(url);
  if (ready) return ready;
  if (typeof window !== "undefined") {
    void loadImageAsset(url).catch(() => {});
  }
  return null;
}

export function areAppearanceAssetsLoaded(appearance: AgentAppearance): boolean {
  const specs = appearanceLayerSpecs(appearance);
  return specs.every((s) => {
    const img = loadedImages.get(s.src);
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });
}

export function preloadAppearanceAssets(appearance: AgentAppearance): Promise<unknown> {
  const specs = appearanceLayerSpecs(appearance);
  return Promise.all(specs.map((s) => loadImageAsset(s.src).catch(() => null)));
}

/** Preloads every seat's active and per-affiliation alias assets before initial paint so canvases never flash blank. */
export function preloadAllSeatsAppearances(): Promise<unknown> {
  const seats: PassportColor[] = ["black", "green", "pink", "white"];
  const urls = new Set<string>();
  for (const seat of seats) {
    const id = agentRoster[seat];
    for (const s of appearanceLayerSpecs(id.appearance)) urls.add(s.src);
    for (const aff of ["allied", "neutral", "soviet"] as const) {
      for (const s of appearanceLayerSpecs(id.aliases[aff].appearance)) urls.add(s.src);
    }
  }
  return Promise.all([...urls].map((src) => loadImageAsset(src).catch(() => null)));
}

export async function loadAgentPortraits(): Promise<Record<PassportColor, HTMLImageElement>> {
  const seats: PassportColor[] = ["black", "green", "pink", "white"];
  await Promise.all(seats.map((seat) => preloadAppearanceAssets(agentRoster[seat].appearance)));
  const entries = await Promise.all(
    seats.map(async (seat) => [seat, await loadImageAsset(agentRoster[seat].portraitUrl)] as const),
  );
  return Object.fromEntries(entries) as Record<PassportColor, HTMLImageElement>;
}

export async function loadAgentCutouts(): Promise<Record<PassportColor, HTMLImageElement>> {
  return loadAgentPortraits();
}

/**
 * Core single-source-of-truth painter for modular Nano Banana 1962 gouache operatives.
 * Renders base person -> wardrobe -> facial hair -> eyewear -> headwear -> accessories
 * onto either a framed studio backdrop (Passports / Cast / Voting) or pure alpha (3D Cutout Standees).
 */
export function paintLayeredAppearance(
  paint: Paint,
  palette: Palette,
  appearance: AgentAppearance,
  width: number,
  height: number,
  options: { background?: "studio" | "transparent"; fallbackImage?: HTMLImageElement | null } = {},
) {
  paint.save();

  if (options.background !== "transparent") {
    // 1962 dark tungsten studio photographic backdrop (matching the printed portrait sticker sheet) so skin tones & disguises pop cleanly off passport paper.
    const studio = paint.createRadialGradient(
      width * 0.48,
      height * 0.34,
      width * 0.08,
      width * 0.5,
      height * 0.46,
      Math.max(width, height) * 0.72,
    );
    studio.addColorStop(0, palette.photoBackdrop);
    studio.addColorStop(0.72, palette.photoBackdropEdge);
    studio.addColorStop(1, palette.ink);
    paint.fillStyle = studio;
    paint.fillRect(0, 0, width, height);

    paint.save();
    const lampHighlight = paint.createRadialGradient(width * 0.2, height * 0.14, 2, width * 0.22, height * 0.16, width * 0.65);
    lampHighlight.addColorStop(0, palette.lamp);
    lampHighlight.addColorStop(1, "transparent");
    paint.globalAlpha = 0.14;
    paint.fillStyle = lampHighlight;
    paint.fillRect(0, 0, width, height);
    paint.restore();
  }

  const canonicalAspect = CANONICAL_PORTRAIT_ASPECT;
  let frameW = width;
  let frameH = width / canonicalAspect;
  if (options.background === "transparent") {
    if (frameH > height) {
      frameH = height;
      frameW = frameH * canonicalAspect;
    }
  } else if (frameH < height) {
    frameH = height;
    frameW = frameH * canonicalAspect;
  }
  const ox = (width - frameW) / 2;
  // Studio containers wider than 3:4 (e.g. 220x272 passports, 68x82 thumbnails) anchor top at 0 so tall hats never clip;
  // transparent standees use contain-fit and rest flush on their bottom edge.
  const oy = options.background === "transparent" ? height - frameH : Math.max(0, height - frameH);

  const baseProfile = BASE_PORTRAIT_PROFILES[appearance.baseId] ?? BASE_PORTRAIT_PROFILES["base-1"];
  const baseSpec = getOptionById(BASE_OPERATIVES, appearance.baseId);
  const baseImg = (baseSpec?.src ? getCachedImage(baseSpec.src) : null) ?? options.fallbackImage ?? null;

  if (baseImg) {
    if (appearance.wardrobe !== "none") {
      const cut = makeCanvas(width, height, 2);
      const cCtx = cut.context;
      cCtx.drawImage(baseImg, ox, oy, frameW, frameH);
      cCtx.globalCompositeOperation = "destination-out";
      cCtx.fillStyle = palette.ink;
      cCtx.beginPath();
      for (let i = 0; i < baseProfile.shirtMask.length; i++) {
        const [mx, my] = baseProfile.shirtMask[i]!;
        const px = ox + frameW * mx;
        const py = oy + frameH * my;
        if (i === 0) cCtx.moveTo(px, py);
        else cCtx.lineTo(px, py);
      }
      cCtx.closePath();
      cCtx.fill();
      paint.drawImage(cut.canvas, 0, 0, width, height);
    } else {
      paint.drawImage(baseImg, ox, oy, frameW, frameH);
    }
  }

  const overlays = resolveAppearanceLayers(appearance, (src) => {
    const img = getCachedImage(src);
    return img && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : undefined;
  });

  for (const layer of overlays) {
    const img = getCachedImage(layer.src);
    if (!img || !img.naturalWidth || !img.naturalHeight) continue;

    const drawW = frameW * layer.widthFrac;
    const drawH = frameH * layer.heightFrac;
    const tx = ox + frameW * layer.targetX;
    const ty = oy + frameH * layer.targetY;

    paint.save();
    paint.beginPath();
    paint.rect(0, 0, width, height);
    paint.clip();

    if (layer.clipTopY !== undefined) {
      const feather = makeCanvas(width, height, 2);
      const fCtx = feather.context;
      fCtx.save();
      fCtx.translate(tx, ty);
      if (layer.rotationRad) fCtx.rotate(layer.rotationRad);
      if (layer.flipX) fCtx.scale(-1, 1);
      fCtx.drawImage(img, -drawW * layer.pivotX, -drawH * layer.pivotY, drawW, drawH);
      fCtx.restore();

      const cutY = Math.max(0, oy + frameH * layer.clipTopY);
      const fadeH = frameH * 0.045;
      fCtx.globalCompositeOperation = "destination-out";
      fCtx.fillStyle = palette.ink;
      fCtx.fillRect(0, 0, width, cutY);
      const grad = fCtx.createLinearGradient(0, cutY, 0, cutY + fadeH);
      grad.addColorStop(0, palette.ink);
      grad.addColorStop(1, "transparent");
      fCtx.fillStyle = grad;
      fCtx.fillRect(0, cutY, width, fadeH);
      paint.drawImage(feather.canvas, 0, 0, width, height);
    } else {
      paint.translate(tx, ty);
      if (layer.rotationRad) paint.rotate(layer.rotationRad);
      if (layer.flipX) paint.scale(-1, 1);
      paint.drawImage(img, -drawW * layer.pivotX, -drawH * layer.pivotY, drawW, drawH);
    }
    paint.restore();
  }

  paint.restore();
}

/** Paints an agent's live modular passport portrait (passports, polaroids, character builder, voting). */
export function paintAgentPortrait(
  paint: Paint,
  palette: Palette,
  image: HTMLImageElement | null | undefined,
  _disguise: DisguiseId,
  width: number,
  height: number,
  _landmarks?: PortraitLandmarks,
  appearance?: AgentAppearance,
  transparent = false,
) {
  const effective: AgentAppearance = appearance ?? agentRoster.green.appearance;
  paintLayeredAppearance(paint, palette, effective, width, height, {
    background: transparent ? "transparent" : "studio",
    fallbackImage: image ?? null,
  });
}

/**
 * Paints a background-free modular character silhouette cutout texture for 3D board standees.
 * No rectangular photo card or tiny nameplate — when hovered, paints a crisp alpha-dilated
 * silhouette outline in the player's seat color around the operative's exact contour.
 */
export function paintStandeeCutout(
  palette: Palette,
  seat: PassportColor,
  cutout: HTMLImageElement | null | undefined,
  _disguise: DisguiseId,
  options: { hovered?: boolean; selected?: boolean; appearance?: AgentAppearance } = {},
): HTMLCanvasElement {
  const width = 256;
  const height = 320;
  const { canvas, context: paint } = makeCanvas(width, height, 2);
  const appearance = options.appearance ?? agentRoster[seat].appearance;

  const subject = makeCanvas(width, height, 2);
  const sCtx = subject.context;
  const padX = 24;
  const padTop = 32;
  sCtx.save();
  sCtx.translate(padX, padTop);
  paintLayeredAppearance(sCtx, palette, appearance, width - padX * 2, height - padTop, {
    background: "transparent",
    fallbackImage: cutout ?? null,
  });
  sCtx.restore();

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
    stampOutline(palette.ink, 11.5, 24);
    stampOutline(palette.seat[seat].color, 8.5, 24);
  } else if (options.selected) {
    stampOutline(palette.ink, 6.2, 18);
    stampOutline(palette.seat[seat].color, 4.2, 18);
  } else {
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

  paint.save();
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.42;
  roundedRect(paint, 10, 10, width - 20, bodyH - 4, 12);
  paint.fill();
  paint.restore();

  paint.fillStyle = seatColor;
  paint.beginPath();
  paint.moveTo(width / 2 - 14, bodyH - 2);
  paint.lineTo(width / 2 + 14, bodyH - 2);
  paint.lineTo(width / 2, height - 3);
  paint.closePath();
  paint.fill();

  roundedRect(paint, 6, 4, width - 12, bodyH - 4, 12);
  paint.fillStyle = palette.ink;
  paint.fill();
  paint.lineWidth = 5;
  paint.strokeStyle = seatColor;
  paint.stroke();

  roundedRect(paint, 13, 11, width - 26, bodyH - 18, 7);
  paint.lineWidth = 1.4;
  paint.strokeStyle = palette.foil;
  paint.globalAlpha = 0.55;
  paint.stroke();
  paint.globalAlpha = 1;

  medallion(paint, affSpec.icon, 52, bodyH / 2 + 2, 26, {
    disc: palette.medallion,
    glyph: affSpec.color,
    rim: palette.margin,
  });

  paint.fillStyle = palette.margin;
  paint.font = `800 34px ${palette.font.display}`;
  spaced(paint, 2.2);
  paint.textAlign = "left";
  paint.textBaseline = "middle";
  paint.fillText(label.toUpperCase(), 92, bodyH / 2 + 4);

  return canvas;
}

/** Circular framed modular portrait medallion mounted inside a traveling 3D vehicle's cockpit or wheelhouse. */
export function paintPilotMedallion(
  palette: Palette,
  seat: PassportColor,
  image: HTMLImageElement | null | undefined,
  _disguise: DisguiseId,
  appearance?: AgentAppearance,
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
  paint.translate(cx - innerR * 1.15, cy - innerR * 1.1);
  paintLayeredAppearance(paint, palette, appearance ?? agentRoster[seat].appearance, innerR * 2.3, innerR * 2.85, {
    background: "studio",
    fallbackImage: image ?? null,
  });
  paint.restore();

  paint.beginPath();
  paint.arc(cx, cy, innerR, 0, Math.PI * 2);
  paint.lineWidth = 3;
  paint.strokeStyle = palette.margin;
  paint.stroke();

  return canvas;
}
