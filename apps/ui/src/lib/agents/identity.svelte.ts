import {
  people,
  appearanceFor,
  createWardrobe,
  wardrobeCatalog,
  type Gear,
  type Person,
  type Affiliation,
  type OccupationId,
  type PassportColor,
} from "@repo/game";
import type { Paint } from "#lib/board/paint.ts";
import { makeCanvas, paperGrain, medallion, roundedRect, spaced } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";
import {
  appearanceLayerSpecs,
  millinery,
  resolveAppearanceLayers,
  summarizeAppearance,
  type AgentAppearance,
} from "./builderCatalog.ts";

export type DisguiseId =
  | "none"
  | "glasses"
  | "fedora"
  | "ushanka"
  | "scarf"
  | "mustache"
  | "shades";

export type DisguiseSpec = {
  id: DisguiseId;
  label: string;
  eraNote: string;
};

export const DISGUISES: readonly DisguiseSpec[] = [
  {
    id: "none",
    label: "Unadorned",
    eraNote: "Clean passport photograph before field alterations.",
  },
  {
    id: "glasses",
    label: "Horn-Rimmed",
    eraNote: "1962 tortoiseshell academic frames — dulls sharp cheekbones.",
  },
  {
    id: "shades",
    label: "Dark Shades",
    eraNote: "Heavy Continental sunglasses for bright Mediterranean crossings.",
  },
  {
    id: "fedora",
    label: "Trilby Fedora",
    eraNote: "Tilted felt brim casting shadow across the hairline.",
  },
  {
    id: "ushanka",
    label: "Fur Ushanka",
    eraNote: "Siberian winter ear-flap cap for Soviet bloc cover.",
  },
  {
    id: "scarf",
    label: "Riviera Beret",
    eraNote: "Shaded wool beret angled across the temple for Continental crossings.",
  },
  {
    id: "mustache",
    label: "Mustache",
    eraNote: "Trimmed mid-century diplomat mustache applied with spirit gum.",
  },
] as const;

export function disguiseLabel(id: DisguiseId): string {
  return DISGUISES.find((d) => d.id === id)?.label ?? id;
}

export type BookSummary = { cover: string; cities: number };

export type AliasRecord = {
  summary?: BookSummary;
  given: string;
  visas: readonly [string, string][];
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
  summary?: BookSummary;
  seat: PassportColor;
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

const initial = createWardrobe();
export const DEFAULT_AGENT_IDENTITIES: Record<PassportColor, AgentIdentity> = {
  black: {
    seat: "black",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "fedora",
    appearance: appearanceFor(initial, { color: "black", affiliation: "allied" }),
    surname: "VOSS",
    given: "Anton Emil",
    trade: "Hospital Administrator",
    born: "Graz, 1921",
    marks: "None he admits to",
    affiliation: "soviet",
    serial: "K 20417",
    visas: [],
    aliases: {
      allied: {
        surname: "VOSS",
        occupationId: "hospital-administrator",
        disguise: "fedora",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "black", affiliation: "allied" }),
        serial: "B 20417",
      },
      neutral: {
        surname: "RICHTER",
        occupationId: "electrician",
        disguise: "glasses",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "black", affiliation: "neutral" }),
        serial: "N 51904",
      },
      soviet: {
        surname: "VOLKOV",
        occupationId: "street-cleaner",
        disguise: "ushanka",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "black", affiliation: "soviet" }),
        serial: "K 20417",
      },
    },
  },
  green: {
    seat: "green",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "glasses",
    appearance: appearanceFor(initial, { color: "green", affiliation: "allied" }),
    surname: "HARGREAVE",
    given: "Simone Ruth",
    trade: "Clinic Planner",
    born: "Leeds, 1928",
    marks: "Scar, left wrist",
    affiliation: "allied",
    serial: "B 77102",
    visas: [],
    aliases: {
      allied: {
        surname: "HARGREAVE",
        occupationId: "clinic-planner",
        disguise: "glasses",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "green", affiliation: "allied" }),
        serial: "B 77102",
      },
      neutral: {
        surname: "VERMEER",
        occupationId: "cargo-pilot",
        disguise: "scarf",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "green", affiliation: "neutral" }),
        serial: "N 44218",
      },
      soviet: {
        surname: "KOVALEVA",
        occupationId: "collective-manager",
        disguise: "ushanka",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "green", affiliation: "soviet" }),
        serial: "K 80311",
      },
    },
  },
  pink: {
    seat: "pink",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "shades",
    appearance: appearanceFor(initial, { color: "pink", affiliation: "allied" }),
    surname: "DELACROIX",
    given: "Odette",
    trade: "Research Assistant",
    born: "Lyon, 1930",
    marks: "Reads lips",
    affiliation: "neutral",
    serial: "N 31866",
    visas: [],
    aliases: {
      allied: {
        surname: "DELACROIX",
        occupationId: "research-assistant",
        disguise: "glasses",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "pink", affiliation: "allied" }),
        serial: "B 31866",
      },
      neutral: {
        surname: "MARCHAND",
        occupationId: "plastics-technician",
        disguise: "shades",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "pink", affiliation: "neutral" }),
        serial: "N 31866",
      },
      soviet: {
        surname: "SOKOLOVA",
        occupationId: "first-assistant",
        disguise: "scarf",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "pink", affiliation: "soviet" }),
        serial: "K 31866",
      },
    },
  },
  white: {
    seat: "white",
    landmarks: { eyeY: 0.365, lipY: 0.48, crownY: 0.165, faceW: 0.38 },
    disguise: "mustache",
    appearance: appearanceFor(initial, { color: "white", affiliation: "allied" }),
    surname: "LINDQVIST",
    given: "Per Olof",
    trade: "Medical Conference Coordinator",
    born: "Kiruna, 1925",
    marks: "Limp when it rains",
    affiliation: "allied",
    serial: "B 60955",
    visas: [],
    aliases: {
      allied: {
        surname: "LINDQVIST",
        occupationId: "medical-conference-coordinator",
        disguise: "mustache",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "white", affiliation: "allied" }),
        serial: "B 60955",
      },
      neutral: {
        surname: "EKSTRÖM",
        occupationId: "aluminum-salesperson",
        disguise: "glasses",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "white", affiliation: "neutral" }),
        serial: "N 60955",
      },
      soviet: {
        surname: "MOROZOV",
        occupationId: "red-army-doctor",
        disguise: "ushanka",
        given: "",
        visas: [],
        appearance: appearanceFor(initial, { color: "white", affiliation: "soviet" }),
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
      neutral: {
        ...src.aliases.neutral,
        appearance: cloneAppearance(src.aliases.neutral.appearance),
      },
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

export function applyQuickDisguise(seat: PassportColor, disguise: DisguiseId) {
  const entry = agentRoster[seat];
  const look = appearanceFor(initial, { color: seat, affiliation: entry.affiliation });
  if (disguise === "fedora") look.hat = "hat-fedora-0";
  if (disguise === "scarf") look.hat = "hat-beret-0";
  if (disguise === "ushanka") look.hat = "hat-fur-1";
  if (disguise === "glasses") look.eyewear = "eyewear-horn-0";
  if (disguise === "shades") look.eyewear = "eyewear-pilot-0";
  if (disguise === "mustache") {
    if (people[look.baseId].frame !== "male") throw new Error("Select a male operative first");
    look.facialHair = "facialHair-handlebar-0";
  }
  entry.disguise = disguise;
  entry.appearance = look;
  entry.aliases[entry.affiliation].appearance = look;
  void preloadAppearanceAssets(look);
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

export function areAppearanceAssetsLoaded(appearance: AgentAppearance): boolean {
  const specs = appearanceLayerSpecs(appearance);
  return specs.every((s) => {
    const img = loadedImages.get(s.src);
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });
}

export function preloadAppearanceAssets(appearance: AgentAppearance): Promise<unknown> {
  const specs = appearanceLayerSpecs(appearance);
  return Promise.all(specs.map((s) => loadImageAsset(s.src)));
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
  return Promise.all([...urls].map((src) => loadImageAsset(src)));
}

export async function loadAgentPortraits(): Promise<Record<PassportColor, HTMLImageElement>> {
  const seats: PassportColor[] = ["black", "green", "pink", "white"];
  await Promise.all(seats.map((seat) => preloadAppearanceAssets(agentRoster[seat].appearance)));
  const entries = await Promise.all(
    seats.map(
      async (seat) =>
        [
          seat,
          await loadImageAsset(resolveAppearanceLayers(agentRoster[seat].appearance).hair.src),
        ] as const,
    ),
  );
  return Object.fromEntries(entries) as Record<PassportColor, HTMLImageElement>;
}

export async function loadAgentCutouts(): Promise<Record<PassportColor, HTMLImageElement>> {
  return loadAgentPortraits();
}

let pigment: HTMLCanvasElement | undefined;
function collarGrain() {
  if (!pigment) {
    const { canvas, context } = makeCanvas(176, 280, 1);
    context.fillStyle = "white";
    context.fillRect(0, 0, 176, 280);
    paperGrain(context, 176, 280, 49, 1);
    pigment = canvas;
  }
  return pigment;
}

const skin: Record<Person, [string, string, string]> = {
  simone: ["#ffbf79", "#dc7b48", "#8f3825"],
  vera: ["#ffbe7f", "#dc7a43", "#8d3e21"],
  sylvie: ["#ffd69c", "#de8957", "#824429"],
  june: ["#db8044", "#9b482b", "#4b211c"],
  marcel: ["#e49a64", "#aa5934", "#512d22"],
  ellis: ["#ae6135", "#77371f", "#37201c"],
  ken: ["#f2ac74", "#bd653e", "#6b3727"],
  otto: ["#ffc68f", "#c37748", "#723925"],
};

const lensShapes: Record<string, string> = {
  round: "M-15 0a15 14 0 1 0 30 0a15 14 0 1 0 -30 0",
  horn: "M-18 -10 Q-11 -14 15 -9 Q18 11 4 12 L-4 12 Q-15 12 -18 -10Z",
  cat: "M-22 -15 Q-7 -16 15 -7 Q16 10 2 11 Q-11 12 -16 -3Z",
  square: "M-17 -11 Q-4 -13 16 -10 L15 7 Q14 12 8 12 L-9 12 Q-15 12 -16 5Z",
  pilot: "M-17 -3 Q-16 -14 4 -11 Q22 -10 12 6 Q-2 23 -14 12 Q-18 10 -17 -3Z",
  club: "M-17 -8 Q-2 -14 15 -7 Q14 10 2 12 Q-15 13 -17 -8Z",
};
const moustaches: Record<string, string> = {
  pencil: "M-17 3 Q-2 -6 13 1 L12 -2 Q-3 -9 -17 1Z",
  chevron: "M-21 5 Q-11 -9 0 -6 Q13 -9 16 4 Q4 0 -1 -1 Q-12 1 -21 5",
  handlebar:
    "M-28 -3 Q-25 4 -16 -2 Q-9 -9 -1 -6 Q10 -8 15 -2 Q20 3 23 -3 Q23 10 11 4 Q4 1 -1 0 C-11 1 -25 15 -28 -3",
  goatee:
    "M-18 4 Q-10 -9 0 -5 Q11 -7 13 4 Q1 -2 -18 4 M-16 12 Q1 20 16 11 Q16 27 3 32 Q-12 30 -16 12 M-4 9 H7 L3 17 H-1Z",
};
for (const item of wardrobeCatalog) {
  if (
    (item.slot === "eyewear" && !lensShapes[item.design]) ||
    (item.slot === "facialHair" && !moustaches[item.design])
  )
    throw new Error(`Missing drawing: ${item.id}`);
}

function spectacles(ctx: Paint, item: Gear) {
  const rim = ["#2e1913", "#71421d", "#251920", "#103937", "#182d4d"][item.finish]!;
  const glass = ["#efcca2", "#cb711c", "#201b22", "#174636", "#173c65"][item.finish]!;
  const fine = ["pilot", "round", "club"].includes(item.design);
  ctx.strokeStyle = rim;
  ctx.lineWidth = fine ? 1.35 : 2.6;
  ctx.stroke(new Path2D("M-16 -7 L-47 8 M15 -3 Q19 -7 24 -3"));
  if (item.design === "pilot") ctx.stroke(new Path2D("M8 -11 L30 -11"));
  for (const far of [false, true]) {
    ctx.save();
    if (far) {
      ctx.translate(37, 0);
      ctx.scale(-0.78, 0.94);
    }
    const glassPath = new Path2D(lensShapes[item.design]!);
    ctx.fillStyle = !item.finish && item.design === "pilot" ? "#14242b" : glass;
    ctx.globalAlpha =
      item.finish === 0 && item.design !== "pilot" ? 0.09 : item.finish === 1 ? 0.52 : 0.85;
    ctx.fill(glassPath);
    ctx.globalAlpha = 1;
    ctx.stroke(glassPath);
    ctx.clip(glassPath);
    if (item.design === "club" || item.design === "cat" || item.design === "horn") {
      ctx.lineWidth = 5;
      ctx.stroke(new Path2D("M-22 -11 Q-9 -14 16 -8"));
    }
    ctx.fillStyle = "#fff1ce";
    ctx.globalAlpha = 0.34;
    ctx.fill(new Path2D("M-16 -6 Q-9 -11 8 -8 L-16 -1 Z M-14 1 L-5 -2 L-14 3Z"));
    ctx.restore();
  }
}

export function paintLayeredAppearance(
  paint: Paint,
  palette: Palette,
  appearance: AgentAppearance,
  width: number,
  height: number,
  options: { background?: "studio" | "transparent"; poster?: boolean } = {},
) {
  const { body, hair, face, fit, frame, garment, hat, cap, pin, brooch, glasses, beard } =
    resolveAppearanceLayers(appearance);
  if (!areAppearanceAssetsLoaded(appearance)) {
    void preloadAppearanceAssets(appearance);
    return;
  }
  paint.save();
  paint.beginPath();
  paint.rect(0, 0, width, height);
  paint.clip();
  if (options.background !== "transparent") {
    const backdrop = paint.createRadialGradient(
      width * 0.27,
      height * 0.45,
      0,
      width / 2,
      height / 2,
      height * 0.78,
    );
    backdrop.addColorStop(0, palette.manilaDeep);
    backdrop.addColorStop(1, palette.photoBackdropEdge);
    paint.fillStyle = backdrop;
    paint.fillRect(0, 0, width, height);
  }
  const scale = options.poster
    ? height / 658
    : options.background === "transparent"
      ? Math.min(width / 328, height / 366)
      : Math.max(width / 254, height / 324);
  paint.translate(width * 0.49, scale * (hat ? 196 : 177));
  paint.scale(scale, scale);
  const [collar, rim, radius, depth, px, py] = fit;
  const img = loadedImages.get(body.src)!;
  const colors = skin[appearance.baseId];
  const [ex, ey, fx, fy, mx, my] = face;
  const size = 37 / (fx - ex);
  const eyeX = 10;
  const eyeY = frame === "male" ? -87 : -82;
  const angle = Math.atan2(fy - ey, fx - ex);
  paint.save();
  if (garment?.finish) paint.filter = "hue-rotate(150deg) saturate(1.35)";
  paint.drawImage(img, -collar, -rim);
  paint.restore();

  paint.save();
  const neck = paint.createLinearGradient(-radius, 0, radius, 12);
  neck.addColorStop(0, colors[0]);
  neck.addColorStop(0.13, colors[0]);
  neck.addColorStop(0.39, colors[1]);
  neck.addColorStop(0.8, colors[2]);
  neck.addColorStop(1, colors[2]);
  paint.fillStyle = neck;
  paint.beginPath();
  paint.moveTo(-radius - 4, -69);
  paint.lineTo(-radius, 0);
  paint.quadraticCurveTo(-radius * 0.7, depth * 0.6, 3, depth);
  paint.quadraticCurveTo(radius * 0.82, depth * 0.7, radius, 0);
  paint.lineTo(radius + 3, -50);
  paint.fill();
  paint.clip();
  paint.fillStyle = colors[2];
  paint.fill(new Path2D(`M-28 -40 L${radius} -32 L${radius} -3 Q-5 -11 -28 -40`));

  paint.globalAlpha = 0.46;
  paint.fillStyle = colors[0];
  paint.fill(new Path2D(`M-30 -35 L-12 3 L-33 -14 M-18 -18 L${radius * 0.4} ${depth} L1 ${depth}`));
  paint.globalAlpha = 0.68;
  paint.globalCompositeOperation = "multiply";
  paint.drawImage(collarGrain(), -44, -70, 88, 140);
  paint.restore();

  const head = loadedImages.get(hair.src)!;
  paint.save();
  if (hat && hat.design !== "pillbox") {
    paint.beginPath();
    paint.rect(-140, -133, 280, 210);
    paint.clip();
  }
  paint.drawImage(head, eyeX - ex * size, eyeY - ey * size, head.width * size, head.height * size);
  paint.restore();

  if (beard) {
    paint.save();
    paint.translate(eyeX + (mx - ex) * size, eyeY + (my - ey) * size);
    paint.rotate(angle * 0.65);
    paint.fillStyle = appearance.baseId === "otto" ? "#795644" : "#301b16";
    paint.fill(new Path2D(moustaches[beard.design]!));
    paint.strokeStyle = appearance.baseId === "otto" ? "#ddc6a4" : "#80472a";
    paint.lineWidth = 0.65;
    paint.stroke(new Path2D("M-13 -1 Q-5 -6 -1 -4 M1 -4 Q7 -6 11 -2"));
    paint.restore();
  }
  if (glasses) {
    paint.save();
    paint.translate(eyeX + 1, eyeY + 1);
    paint.rotate(angle);
    spectacles(paint, glasses);
    paint.restore();
  }
  if (cap && hat) {
    const [w, h, x, y] = millinery[hat.design]!;
    paint.save();
    paint.translate(x, y);
    paint.rotate(hat.design === "pillbox" ? 0 : 0.125);
    if (hat.design !== "pillbox") {
      paint.beginPath();
      paint.moveTo(-w / 2, -h);
      paint.lineTo(w / 2, -h);
      paint.lineTo(w / 2, 0);
      paint.lineTo(w * 0.29, 0);
      paint.quadraticCurveTo(0, -h * 0.36, -w * 0.31, 0);
      paint.lineTo(-w / 2, 0);
      paint.closePath();
      paint.clip();
    }
    if (hat.finish === 1) paint.filter = "hue-rotate(185deg) saturate(1.65)";
    if (hat.finish === 2)
      paint.filter = "sepia(.68) hue-rotate(328deg) saturate(1.8) brightness(1.18)";
    paint.drawImage(loadedImages.get(cap.src)!, -w / 2, -h, w, h);
    paint.restore();
  }
  if (pin && brooch) {
    const gem = loadedImages.get(brooch.src)!;
    const w = 42;
    const h = (w * gem.height) / gem.width;
    if (pin.finish === 1) paint.filter = "hue-rotate(305deg) saturate(1.25)";
    if (pin.finish === 2) paint.filter = "hue-rotate(165deg)";
    paint.drawImage(gem, px - collar - w / 2, py - rim - h / 2, w, h);
  }
  paint.restore();
}

/** Paints an agent's live modular passport portrait (passports, polaroids, character builder, voting). */
export function paintAgentPortrait(
  paint: Paint,
  palette: Palette,
  _image: HTMLImageElement | null | undefined,
  _disguise: DisguiseId,
  width: number,
  height: number,
  _landmarks?: PortraitLandmarks,
  appearance?: AgentAppearance,
  transparent = false,
) {
  if (!appearance) throw new Error("A fitted portrait requires an operative");
  paintLayeredAppearance(paint, palette, appearance, width, height, {
    background: transparent ? "transparent" : "studio",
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
  _cutout: HTMLImageElement | null | undefined,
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
  _image: HTMLImageElement | null | undefined,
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
  paintLayeredAppearance(
    paint,
    palette,
    appearance ?? agentRoster[seat].appearance,
    innerR * 2.3,
    innerR * 2.85,
    {
      background: "studio",
    },
  );
  paint.restore();

  paint.beginPath();
  paint.arc(cx, cy, innerR, 0, Math.PI * 2);
  paint.lineWidth = 3;
  paint.strokeStyle = palette.margin;
  paint.stroke();

  return canvas;
}
