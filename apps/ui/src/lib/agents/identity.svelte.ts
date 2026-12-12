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
import { SvelteMap } from "svelte/reactivity";
import type { Paint } from "#lib/board/paint.ts";
import { makeCanvas, paperGrain, medallion, roundedRect, spaced } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";
import {
  appearanceLayerSpecs,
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
  return { ...a, accessory: [...a.accessory] };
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
const loadedImages = new SvelteMap<string, HTMLImageElement>();

export function loadImageAsset(url: string): Promise<HTMLImageElement> {
  const cached = imagePromiseCache.get(url);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (url.startsWith("http")) img.crossOrigin = "anonymous";
    img.onload = () => {
      loadedImages.set(url, img);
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
          await loadImageAsset(resolveAppearanceLayers(agentRoster[seat].appearance).head.src),
        ] as const,
    ),
  );
  return Object.fromEntries(entries) as Record<PassportColor, HTMLImageElement>;
}

export async function loadAgentCutouts(): Promise<Record<PassportColor, HTMLImageElement>> {
  return loadAgentPortraits();
}

type Layers = ReturnType<typeof resolveAppearanceLayers>;

type Face = Layers["face"];
type Complexion = [rim: string, light: string, mid: string, shade: string, deep: string];
const honey: Complexion = ["#ffdb9d", "#e29b61", "#b76d43", "#853f29", "#401e17"];
const peach: Complexion = ["#ffdf9a", "#f3af71", "#d18754", "#a04a2b", "#592313"];
const complexions: Record<Person, Complexion> = {
  marcel: ["#ffce88", "#d89058", "#af5f36", "#713722", "#311a14"],
  ellis: ["#fdb76b", "#a9643c", "#7b4029", "#47211a", "#1c1112"],
  ken: honey, otto: honey, frank: honey, grant: honey, walter: honey,
  simone: peach, vera: peach, sylvie: peach, helen: peach,
  june: ["#f6a65e", "#b86338", "#894129", "#532219", "#250f10"],
};

function stock(layer: { src: string }) {
  const image = loadedImages.get(layer.src);
  if (!image) throw new Error(`Fitted plate was not loaded: ${layer.src}`);
  return image;
}

function shadow(p: Paint, opacity: string, blur: number, y: number) {
  const { a, b } = p.getTransform();
  const scale = Math.hypot(a, b);
  p.shadowColor = "#1e0d08" + opacity;
  p.shadowOffsetY = y * scale;
  p.shadowBlur = blur * scale;
}
let pigment: HTMLCanvasElement | undefined;
function grain() {
  if (!pigment) {
    const { canvas, context } = makeCanvas(200, 310, 1);
    context.fillStyle = "white";
    context.fillRect(0, 0, 200, 310);
    paperGrain(context, 200, 310, 49, 1);
    pigment = canvas;
  }
  return pigment;
}

const shaded = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

export function garmentImage({ body, tailoring }: Layers, person: Person) {
  const image = stock(body);
  const { skin } = tailoring;
  if (!skin || (person !== "ellis" && person !== "june")) return image;
  const cached = shaded.get(image);
  if (cached) return cached;
  const { canvas, context } = makeCanvas(image.width, image.height, 1);
  context.drawImage(image, 0, 0);
  context.globalCompositeOperation = "multiply";
  context.fillStyle = "#b88778";
  context.fill(new Path2D(skin));
  context.globalCompositeOperation = "destination-in";
  context.drawImage(image, 0, 0);
  shaded.set(image, canvas);
  return canvas;
}

function jacket(p: Paint, layers: Layers, person: Person, eyeX: number) {
  const { tailoring, face } = layers;
  const { fit: [cx, cy, half], scale, clearance, lip, open } = tailoring;
  const [rim, light, mid, shade, deep] = complexions[person];
  const width = half * scale;
  const eyeY = -face.chin - clearance;
  const back = eyeX + face.lobe[0] - 3;
  p.save();
  p.scale(scale, scale);
  p.translate(-cx, -cy);
  p.drawImage(garmentImage(layers, person), 0, 0);
  p.clip(new Path2D(`${lip} L${cx + half + 35} -140 H${cx - half - 35} Z`));
  p.translate(cx, cy);
  p.scale(1 / scale, 1 / scale);
  const neck = new Path2D();
  neck.moveTo(back, eyeY + 25);
  neck.bezierCurveTo(back, eyeY + 54, -width + 4, -12, -width - 1, 1);
  neck.lineTo(-width - 3, 70);
  neck.lineTo(width + 4, 70);
  neck.lineTo(width + 1, 3);
  neck.quadraticCurveTo(width - 2, -15, eyeX + 23, eyeY + 38);
  neck.closePath();
  p.clip(neck);
  const wash = p.createLinearGradient(back, -10, width, -10);
  for (const [pos, tone] of [[0, rim], [0.08, light], [0.44, mid], [0.87, shade], [1, mid]] as const) {
    wash.addColorStop(pos, tone);
  }
  p.fillStyle = wash;
  p.fillRect(-65, -100, 130, open ? 96 : 101);
  if (open) {
    for (let i = -4; i < 24; i++) {
      p.globalAlpha = (24 - i) / 28;
      p.fillRect(-65, i, 130, 1.2);
    }
  } else {
    p.fillRect(-65, 0, 130, 70);
  }
  const slant = p.createLinearGradient(back + 6, -18, 12, -46);
  slant.addColorStop(0, light);
  slant.addColorStop(1, mid + "00");
  p.fillStyle = slant;
  p.globalAlpha = 0.28;
  p.fill(new Path2D(`M${back + 6} -54 Q-20 -7 16 26 Q-1 -3 ${back + 6} -54`));
  p.translate(0, -clearance);
  const underEar = p.createRadialGradient(back + 8, -32, 2, back + 8, -32, 26);
  underEar.addColorStop(0, deep);
  underEar.addColorStop(1, shade + "00");
  p.globalAlpha = 0.66;
  p.fillStyle = underEar;
  p.fillRect(-60, -90, 120, 110);
  const cast = p.createLinearGradient(0, -10, -7, 19);
  cast.addColorStop(0, deep);
  cast.addColorStop(0.44, shade);
  cast.addColorStop(1, shade + "00");
  p.globalAlpha = 0.94;
  p.fillStyle = cast;
  p.fill(new Path2D(`M${back + 9} -39 Q-22 -2 46 36 V-50Z`));
  p.globalAlpha = 0.85;
  p.globalCompositeOperation = "multiply";
  p.drawImage(grain(), -50, -70, 100, 155);
  if (!open) {
    p.translate(0, clearance);
    p.scale(scale, scale);
    p.translate(-cx, -cy);
    p.strokeStyle = "#35150773";
    p.lineWidth = 3;
    p.stroke(new Path2D(lip));
  }
  p.restore();
}

function drawHat(p: Paint, cap: NonNullable<Layers["cap"]>, front: boolean) {
  const [x, y, width, height] = cap.box;
  p.save();
  p.translate(x + width / 2, y + height / 2);
  p.rotate(cap.angle);
  p.translate(-width / 2, -height / 2);
  p.scale(width / 100, height / 100);
  if (front) {
    if (cap.opening) p.clip(new Path2D(`${cap.opening} L101 -1 H-1Z`));
    shadow(p, "87", 3, 3);
  }
  p.drawImage(stock(cap), 0, 0, 100, 100);
  p.restore();
}

function coiffure(p: Paint, face: Face, hair: NonNullable<Layers["hair"]>, front: boolean) {
  const [earX, earY] = face.ear;
  const [x, y, w, h] = hair.box;
  const plate = stock(hair);
  p.save();
  p.translate((earX + 51) * .5, (earY - 4) * .30);
  if (front) {
    // Keep the far locks behind the cheek, including when the headwear tucks in the crown.
    p.clip(new Path2D(hair.swept
      ? "M-122 -132 H120 V-63 C50 -62 24 -54 17 -47 L8 131 H-122Z"
      : "M-122 -132 H120 V-9 L52 -6 Q37 -14 12 5 L4 131 H-122Z"));
    shadow(p, "72", 1.2, .9);
  } else {
    if (hair.temple) {
      p.save();
      p.clip(new Path2D(hair.temple === "long"
        ? "M-6 -56 Q50 -66 54 -20 Q58 12 44 32 L26 17 Z"
        : "M-6 -56 C50 -64 57 -32 50 -4 Q49 2 40 9 L26 2Z"));
      p.drawImage(plate, .21 * plate.width, .23 * plate.height, .17 * plate.width, .18 * plate.height, -12, -70, 70, 109);
      p.fillStyle = "#37170955";
      p.fillRect(-12, -70, 70, 109);
      p.restore();
    }
    p.clip(new Path2D("M0 -65 H120 V132 H0Z"));
  }
  if (hair.lift) p.transform(1, -hair.lift, 0, 1, 0, earX * hair.lift);
  p.drawImage(plate, x, y, w, h);
  p.restore();
}

function head(p: Paint, layers: Layers) {
  const { head, face, hair, cap } = layers;
  const [lx, ly] = face.lobe;
  const jaw = face.chin;
  if (cap?.opening) drawHat(p, cap, false);
  p.save();
  if (cap) {
    p.clip(new Path2D("M-125 150 V-3 C-91 -12 -89 -28 -66 -39 Q-8 -57 50 -43 C63 -38 75 -12 106 -5 V150Z"));
  }
  if (hair) coiffure(p, face, hair, false);
  p.save();
  p.clip(new Path2D(`M-90 -100 H100 V${jaw + 1} H33 Q-4 ${jaw - 2} -26 ${jaw - 14}
    Q${lx + 10} ${jaw - 18} ${lx + 7} ${ly + 2}
    Q${lx} ${ly + 10} ${lx - 12} ${ly - 2} L-90 ${ly - 16}Z`));
  p.drawImage(stock(head), ...face.plate);
  p.restore();

  if (hair) coiffure(p, face, hair, true);
  p.restore();
  if (cap) drawHat(p, cap, true);
}
type Frame = {
  shape: string;
  rim: string;
  width: number;
  glass: string;
  inlay: string;
  engraving: string;
  brow?: string;
  bridge?: string;
};
function pair(
  shape: string, rim: string, width: number, glass: string, inlay: string,
  engraving: string, brow?: string, bridge?: string,
): Frame {
  return { shape, rim, width, glass, inlay, engraving, brow, bridge };
}

const frames: Record<string, Frame> = {
  "eyewear-horn-0": pair(
    "M-18 -9 Q-8 -14 15 -8 Q18 13 3 12 H-4 Q-16 12 -18 -9Z", "#311910", 2.4, "#ffe5bf18", "#d58c36",
    "M-19 -9l4 1 -1 3z M-10 -12l5 2 -3 1z M4 -11l4 2 -2 1Z",
    "M-21 -10 Q-8 -15 16 -9 V-5 Q-4 -12 -17 -6 L-18 -3 H-21Z"),
  "eyewear-round-0": pair(
    "M-15 0 a15.5 14.5 0 1 0 31 0 a15.5 14.5 0 1 0 -31 0Z", "#684328", 1.1, "#fcdda015", "#ffdb89",
    "M-18 -5 h4 v3 h-4Z"),
  "eyewear-pilot-0": pair(
    "M-18 -2 Q-17 -13 4 -12 Q23 -11 13 6 Q-1 23 -15 12 Q-19 9 -18 -2Z", "#392819", 1.55, "#071d25f2", "#f7d188",
    "M-19 -6 h5 v2 h-5Z", undefined, "M8 -11 Q21 -14 33 -11 M15 -2 Q22 -8 28 -2"),
  "eyewear-cat-0": pair(
    "M-21 -13 Q-8 -17 16 -7 Q16 11 2 11 Q-12 12 -16 -4Z", "#291b16", 2, "#ffdbaf16", "#f9c165",
    "M-20 -14 l3 1 -2 2Z M-16 -14 l2 1 -1 2Z",
    "M-24 -16 Q-9 -17 17 -8 L16 -4 Q-5 -13 -16 -8 L-17 -2Z"),

  "eyewear-round-1": pair(
    "M-16 -6 L-8 -14 H7 L16 -6 V6 L7 14 H-7 L-16 6Z", "#752838", 1.9, "#d648728e", "#efb975",
    "M-21 -4 l4 -4 4 4 -4 4Z M-9 -14 l2 -3 2 3 -2 2Z M5 -14 l2 -3 2 3 -2 2Z"),
  "eyewear-square-1": pair(
    "M-17 -13 H16 V12 H-17Z", "#211f21", 2.7, "#d19c434a", "#ef5633",
    "M-21 -11 h8 v5 h-8Z M10 10 h6 v3 h-6Z", undefined, "M16 -7 H28 V-3 H16Z"),
  "eyewear-cat-3": pair(
    "M-21 -1 C-21 -17 16 -14 16 -2 C16 13 -21 14 -21 -1Z", "#fff3db", 4.4, "#251724f5", "#b97729",
    "M-24 -7 h4 v3 h-4Z M-24 -2 h4 v3 h-4Z"),

};

for (const item of wardrobeCatalog) {
  if (item.slot === "eyewear" && !frames[item.id]) throw new Error(`Missing lens cut: ${item.id}`);
}

function spectacles(p: Paint, face: Face, item: Gear) {
  const { shape, rim, width, glass, brow, engraving, inlay, bridge } = frames[item.id]!;
  const [ear, height] = face.ear;
  p.save();
  p.translate(face.eye, 1);
  p.rotate(face.angle);
  const scale = face.span / 39;
  p.scale(scale, Math.min(1.05, scale));
  p.lineJoin = p.lineCap = "round";
  const arms = new Path2D(bridge ?? "M14 -3 Q22 -9 29 -3");
  const endX = (ear - face.eye) / scale;
  arms.moveTo(-15, -6);
  arms.quadraticCurveTo(-27, -7, endX, (height - 2) / scale - Math.tan(face.angle) * endX);
  p.lineWidth = width + 0.6;
  p.strokeStyle = "#1d1009";
  p.stroke(arms);
  p.lineWidth = width;
  p.strokeStyle = rim;
  p.stroke(arms);
  p.lineWidth = 0.55;
  p.strokeStyle = inlay;
  p.stroke(arms);
  const lens = new Path2D(shape);
  for (const far of [false, true]) {
    p.save();
    if (far) {
      p.translate(39, 0);
      p.scale(-0.79, 0.93);
    }
    const fill = p.createLinearGradient(0, -14, 0, 15);
    fill.addColorStop(0, "#130f1c75");
    fill.addColorStop(0.7, "#42241400");
    fill.addColorStop(1, "#ffd6954d");
    p.fillStyle = glass;
    p.fill(lens);
    p.fillStyle = fill;
    p.fill(lens);
    p.lineWidth = width + 0.85;
    p.strokeStyle = "#261612";
    p.stroke(lens);
    p.strokeStyle = rim;
    p.lineWidth = width;
    p.stroke(lens);
    if (brow) {
      p.fillStyle = rim;
      p.fill(new Path2D(brow));
    }
    p.fillStyle = inlay;
    p.fill(new Path2D(engraving));
    p.clip(lens);
    p.lineWidth = 0.65;
    p.strokeStyle = "#fff3caab";
    p.stroke(new Path2D("M-15 4 Q-13 12 -4 12 M-11 -8 Q-4 -11 5 -9"));
    p.fillStyle = "#fff6dd47";
    p.fill(new Path2D(far ? "M12 -8 L9 -2 L-4 -8Z" : "M-16 -6 Q-10 -11 5 -8 L-15 -2Z M-14 1 L-8 -2 L-14 3Z"));
    p.restore();
  }
  p.restore();
}

// Fit the part and the underside of the moustache to the philtrum and lip seam separately.
type Whiskers =
  | [width: number, height: number, part: number, lip: number]
  | { part: number; lip: number; jaw: number }
  | "sideburns" | "split";
const whiskers: Record<string, Whiskers> = {
  pencil: [1.02, .26, .665, .90],
  chevron: [1.02, .43, .666, .73],
  handlebar: [1.53, .54, .621, .70],
  walrus: [1.48, .82, .65, .53],
  droop: [1.13, 1.14, .594, .24],
  chops: "sideburns",
  goatee: "split",
  boxed: { part: .72, lip: .35, jaw: .57 },
  braid: { part: .705, lip: .175, jaw: .44 },
};

function facialHair(p: Paint, face: Face, beard: NonNullable<Layers["beard"]>, tone?: string) {
  const { mouth } = face;
  const plate = stock(beard);
  p.save();
  if (tone) p.filter = tone;
  shadow(p, "73", .9, .8);
  const fit = whiskers[beard.design]!;
  if (fit === "sideburns") {
    p.translate(face.lobe[0] + 5, face.ear[1] - 9);
    p.rotate(-.07);
    p.drawImage(plate, -3, -3, 24, face.lobe[1] - face.ear[1] + 22);
  } else {
    const chin = face.chin - mouth.y;
    p.translate(mouth.x, mouth.y);
    p.rotate(mouth.tilt);
    if (fit === "split") {
      const w = mouth.width * 1.2;
      p.drawImage(plate, 0, 0, plate.width, 112, -.64 * w, -14, w, 13);
      p.drawImage(plate, 0, 112, plate.width, plate.height - 112, -.57 * w, 4, w, chin * .86);
    } else if (!Array.isArray(fit)) {
      // The mouth opening stays on the lip seam while the bulk of the beard follows the jaw.
      const width = (mouth.x - face.lobe[0] - 12) / .67;
      const height = (chin + 3) / fit.jaw;
      p.drawImage(plate, -fit.part * width, -fit.lip * height, width, height);
    } else {
      const [width, height, part, lip] = fit;
      p.translate(0, -3.3);
      p.scale(mouth.width, mouth.width);
      p.drawImage(plate, -part * width, -lip * height, width, height);
    }
  }
  p.restore();
}

function prop(p: Paint, layer: NonNullable<Layers["mouth"]>, x: number, y: number) {
  const [w, h, u, v, angle] = layer.fit;
  p.save();
  p.translate(x, y);
  p.rotate(angle);
  if (layer.design === "gum") p.clip(new Path2D("M0 -24 H46 V24 H0Z"));
  shadow(p, "87", 1.15, 1.2);
  p.drawImage(stock(layer), -u * w, -v * h, w, h);
  p.restore();
}

const marks = {
  spot: "M-2 0 A2 2 0 1 1 2 0 A2 2 0 1 1 -2 0",
  scar: "M-9 14 L5 -13 L1 -3 L3 -4 Z M-3 4 L-9 2 L-4 5Z",
  kiss: "M-13 -1 Q-5 -8 -1 -5 Q6 -10 13 -1 Q4 -4 0 -2 Q-5 -3 -13 -1 M-13 0 C-9 9 6 9 13 0 Q-1 3 -13 0",
  anchor: "M-2 -7 a2 2 0 1 1 4 0 a2 2 0 1 1 -4 0 M0 -5 V8 M-4 -2 H4 M-8 1 Q-5 8 0 8 Q5 8 8 1 M-9 5 L-8 1 L-4 3 M9 5 L8 1 L4 3",
  plaster: "M-10 -4 H10 Q13 -4 13 -1 V1 Q13 4 10 4 H-10 Q-13 4 -13 1 V-1 Q-13 -4 -10 -4",
};
function mark(p: Paint, item: Gear) {
  p.save();
  const id = item.design as keyof typeof marks;
  const shape = new Path2D(marks[id]);
  p.rotate(-.46);
  p.globalAlpha = .88;
  if (id === "anchor") {
    p.lineJoin = "round";
    p.strokeStyle = "#152933";
    p.lineWidth = 1.6;
    p.stroke(shape);
  } else {
    if (id === "scar") {
      p.rotate(.46);
      p.strokeStyle = "#ffcc8e";
      p.stroke(shape);
    }
    p.fillStyle = { kiss: "#a50920", scar: "#802a22", spot: "#27140e", plaster: "#edbf8f" }[id];
    p.fill(shape);
    if (id === "plaster") {
      p.fillStyle = "#fff1d5";
      p.fillRect(-5, -4, 10, 8);
      p.fillStyle = "#925129";
      for (const x of [-10, -7, 7, 10]) for (const y of [-2, 1]) p.fillRect(x, y, 1, 1);
    }
  }
  p.restore();
}

for (const item of wardrobeCatalog) {
  if (item.slot === "facialHair" && !whiskers[item.design])
    throw new Error(`Missing facial hair fit: ${item.id}`);
  if (item.slot === "mark" && !Object.hasOwn(marks, item.design))
    throw new Error(`Missing cheek detail: ${item.id}`);
}

function accessories(p: Paint, layers: Layers) {
  const { face, earrings, beard, glasses, mouth } = layers;
  if (layers.mark) {
    p.save();
    p.translate(face.eye - 9, 28);
    mark(p, layers.mark);
    p.restore();
  }
  if (beard) facialHair(p, face, beard, layers.hair?.beardTone);
  if (glasses) spectacles(p, face, glasses);
  if (earrings) prop(p, earrings, ...face.lobe);
  if (mouth) {
    const bubble = mouth.design === "gum";
    const x = bubble ? face.mouth.x : face.mouth.right - face.mouth.width * .26;
    prop(p, mouth, x, face.mouth.y + (x - face.mouth.x) * face.mouth.tilt);
  }
}

function brooches(p: Paint, { pins, tailoring }: Layers) {
  const { fit: [cx, rim, , , px, py], scale } = tailoring;
  const size = pins.length > 4 ? 21 : pins.length > 1 ? 26 : 33;
  p.save();
  p.translate((px - cx) * scale, (py - rim) * scale);
  shadow(p, "d4", 1.6, 1.7);
  for (const [i, pin] of pins.entries()) {
    const img = stock(pin);
    const ratio = size / Math.max(img.width, img.height);
    const w = img.width * ratio;
    const h = img.height * ratio;
    const x = (px < cx ? 1 : -1) * (i % 2) * size * .88;
    const y = (Math.floor(i / 2) * 1.15 + i % 2 * .64) * size;
    p.drawImage(img, x - w / 2, y - h / 2, w, h);
  }
  p.restore();
}

export function paintLayeredAppearance(
  paint: Paint,
  palette: Palette,
  appearance: AgentAppearance,
  width: number,
  height: number,
  options: { background?: "studio" | "transparent"; poster?: boolean; crop?: "face" | "detail" | "cheek" } = {},
) {
  const layers = resolveAppearanceLayers(appearance);
  const { face, cap, tailoring } = layers;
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
      width * 0.27, height * 0.45, 0, width / 2, height / 2, height * 0.78,
    );
    backdrop.addColorStop(0, palette.manilaDeep);
    backdrop.addColorStop(1, palette.photoBackdropEdge);
    paint.fillStyle = backdrop;
    paint.fillRect(0, 0, width, height);
  }
  const headOnly = !!options.crop;
  const eyeX = layers.frame === "male" ? 14 : 10;
  const eyeY = face.chin + tailoring.clearance;
  const top = headOnly ? (cap ? 138 : Math.max(88, -(layers.hair?.box[1] ?? 0) + 4)) : 134;
  const collarY = eyeY + top;
  const scale = options.crop === "cheek" ? width / 57 : headOnly
    ? Math.min(width / 232, height / (top + 97))
    : options.poster
      ? height / 658
      : options.background === "transparent"
        ? Math.min(width / 328, height / 366)
        : Math.min(width / 240, height / (collarY + 115));
  paint.translate(width * .5 - (headOnly ? eyeX * scale : 0), scale * collarY);
  paint.scale(scale, scale);
  paint.imageSmoothingQuality = "high";
  if (!headOnly) jacket(paint, layers, appearance.baseId, eyeX);
  paint.save();
  paint.translate(eyeX, -eyeY);
  if (options.crop === "cheek") paint.translate(-face.eye, height / (2 * scale) - top - 25);
  if (options.crop !== "detail") head(paint, layers);
  accessories(paint, layers);
  paint.restore();
  if (!headOnly) brooches(paint, layers);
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
