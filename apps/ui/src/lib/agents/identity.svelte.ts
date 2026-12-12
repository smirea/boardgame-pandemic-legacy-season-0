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

type Layers = ReturnType<typeof resolveAppearanceLayers>;

type Profile = {
  skin: [rim: string, light: string, mid: string, shade: string, deep: string];
  cuff: string;
  eye: number;
  chin: number;
  nape: number;
  jaw: string;
};

// Landmarks below use a 37-unit pupil separation, with the near pupil at (0, 0).
const profiles: Record<Person, Profile> = {
  marcel: {
    skin: ["#ffce88", "#d89058", "#af5f36", "#713722", "#311a14"],
    cuff: "#d19376", eye: 16, chin: 78, nape: -57,
    jaw: "M-56 53 Q-47 53 -38 50 Q-36 69 -20 71 Q4 81 20 82",
  },
  ellis: {
    skin: ["#fdb76b", "#a9643c", "#7b4029", "#47211a", "#1c1112"],
    cuff: "#824c3c", eye: 16, chin: 80, nape: -58,
    jaw: "M-56 53 Q-48 55 -38 51 Q-35 68 -20 71 Q6 84 21 85",
  },
  ken: {
    skin: ["#ffd295", "#e6a168", "#bd6e42", "#803e27", "#401f17"],
    cuff: "#e5ae86", eye: 17, chin: 79, nape: -58,
    jaw: "M-56 49 Q-45 51 -40 47 Q-36 65 -24 68 Q9 81 19 83",
  },
  otto: {
    skin: ["#ffdc9b", "#e4a170", "#c47d50", "#87432b", "#482318"],
    cuff: "#edb791", eye: 18, chin: 80, nape: -59,
    jaw: "M-57 55 Q-48 53 -39 50 Q-38 66 -27 71 Q6 82 17 85",
  },
  simone: {
    skin: ["#ffda90", "#ffb174", "#e07944", "#a43e26", "#591c15"],
    cuff: "#ffc495", eye: 10, chin: 64, nape: -40,
    jaw: "M-33 57 L-29 54 L-24 58 L-8 65 L19 72",
  },
  vera: {
    skin: ["#ffd987", "#ffb577", "#e68245", "#a34221", "#521f15"],
    cuff: "#ffcc9a", eye: 11, chin: 73, nape: -45,
    jaw: "M-43 56 L-31 55 L-25 64 L18 75",
  },
  june: {
    skin: ["#f6a65e", "#b86338", "#894129", "#532219", "#250f10"],
    cuff: "#9d573c", eye: 11, chin: 73, nape: -44,
    jaw: "M-41 53 Q-34 51 -30 51 Q-27 62 -17 65 Q4 73 19 76",
  },
  sylvie: {
    skin: ["#ffdc9d", "#f2ac75", "#d38456", "#8d442a", "#421e17"],
    cuff: "#f5c4a1", eye: 10, chin: 77, nape: -48,
    jaw: "M-44 61 Q-37 55 -31 55 Q-31 68 -18 72 Q3 78 19 81",
  },
};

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

function jacket(p: Paint, img: HTMLImageElement, { tailoring }: Layers, profile: Profile) {
  const { fit: [cx, cy, half], scale, skin, clearance, lip } = tailoring;
  const [rim, light, mid, shade, deep] = profile.skin;
  const back = profile.eye + profile.nape;
  const width = half * scale;
  const eyeY = -profile.chin - clearance;
  p.save();
  p.scale(scale, scale);
  p.translate(-cx, -cy);
  p.drawImage(img, 0, 0);
  if (skin) {
    p.save();
    p.globalCompositeOperation = "multiply";
    p.fillStyle = profile.cuff;
    p.fill(new Path2D(skin));
    p.restore();
  }
  p.clip(new Path2D(`${lip} L${cx + half + 35} -140 H${cx - half - 35} Z`));
  p.translate(cx, cy);
  p.scale(1 / scale, 1 / scale);

  const neck = new Path2D();
  neck.moveTo(back, eyeY + 27);
  neck.bezierCurveTo(back - 1, eyeY + 59, back + 8, -13, -width - 1, 1);
  neck.lineTo(-width - 3, 70);
  neck.lineTo(width + 4, 70);
  neck.lineTo(width + 1, 4);
  neck.quadraticCurveTo(width - 2, -15, profile.eye + 29, eyeY + 44);
  neck.closePath();
  p.clip(neck);
  const wash = p.createLinearGradient(back, -10, width, 3);
  for (const [pos, tone] of [[0, rim], [0.08, light], [0.44, mid], [0.87, shade], [1, mid]] as const) {
    wash.addColorStop(pos, tone);
  }
  p.fillStyle = wash;
  p.fillRect(-60, -90, 120, 170);

  const slant = p.createLinearGradient(back + 6, -18, 12, -46);
  slant.addColorStop(0, light);
  slant.addColorStop(1, mid + "00");
  p.fillStyle = slant;
  p.globalAlpha = 0.23;
  p.fill(new Path2D(`M${back + 6} -54 Q-20 -7 16 26 Q-1 -3 ${back + 6} -54`));

  p.translate(0, -clearance);
  const underEar = p.createRadialGradient(back + 8, -37, 2, back + 8, -37, 23);
  underEar.addColorStop(0, deep);
  underEar.addColorStop(1, shade + "00");
  p.globalAlpha = 0.63;
  p.fillStyle = underEar;
  p.fillRect(-60, -90, 120, 110);
  const shadow = p.createLinearGradient(0, -9, -7, 19);
  shadow.addColorStop(0, deep);
  shadow.addColorStop(0.44, shade);
  shadow.addColorStop(1, shade + "00");
  p.globalAlpha = 0.94;
  p.fillStyle = shadow;
  p.fill(new Path2D(`M${back + 9} -42 Q-22 -2 46 36 V-50Z`));
  p.globalAlpha = 0.85;
  p.globalCompositeOperation = "multiply";
  p.drawImage(grain(), -50, -70, 100, 155);
  p.translate(0, clearance);
  p.scale(scale, scale);
  p.translate(-cx, -cy);
  p.strokeStyle = "#35150773";
  p.lineWidth = 3;
  p.stroke(new Path2D(lip));
  p.restore();
}

// The source crops end at different points below the ear. Feather just that edge once per cut.
const trimmed = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function headPlate(head: HTMLImageElement, { face: [x, y] }: Layers, profile: Profile, size: number) {
  const original = trimmed.get(head);
  if (original) return original;
  const { canvas, context: p } = makeCanvas(240, 230, 3);
  p.translate(120, 115);
  p.drawImage(head, -x * size, -y * size, head.width * size, head.height * size);
  p.globalCompositeOperation = "destination-out";
  const mask = new Path2D(`${profile.jaw} L18 120 H${profile.nape - 3} Z`);
  p.save();
  p.filter = "blur(8px)";
  p.fill(mask);
  p.restore();
  const edge = p.createLinearGradient(-36, 0, -9, 0);
  edge.addColorStop(0, "#0000");
  edge.addColorStop(1, "#000");
  p.fillStyle = edge;
  p.fill(mask);
  trimmed.set(head, canvas);
  return canvas;
}

function collarHeight(person: Person, { cap, tailoring }: Layers) {
  if (!cap) return 186;
  const [, h, , bottom] = cap.fit;
  return Math.max(192, profiles[person].chin + tailoring.clearance + h - bottom + 12);
}

function drawHat(p: Paint, img: HTMLImageElement, cap: NonNullable<Layers["cap"]>, front: boolean, fur: boolean) {
  const [w, h, offset, bottom, tilt] = cap.fit;
  p.save();
  p.translate(offset, bottom);
  p.rotate(tilt);
  if (front) {
    const brim = fur
      ? "M-85 -150 H85 V0 H70 Q55 -29 43 -31 L-14 -36 Q-43 -8 -85 -3Z"
      : `M${-w / 2} -150 H${w / 2} V3 L67 3 Q1 ${-2 * (bottom + 24)} -76 3 H${-w / 2}Z`;
    p.clip(new Path2D(brim));
  }
  p.drawImage(img, -w / 2, -h, w, h);
  p.restore();
}

function dress(
  p: Paint,
  person: Person,
  layers: Layers,
  body: HTMLImageElement,
  head: HTMLImageElement,
  hat: HTMLImageElement | null,
) {
  const profile = profiles[person];
  const { face: [x, , far], cap, tailoring } = layers;
  const size = 37 / (far - x);
  jacket(p, body, layers, profile);
  p.translate(profile.eye, -profile.chin - tailoring.clearance);
  const brim = layers.hat?.design !== "pillbox";
  p.save();
  if (hat && cap && brim) {
    drawHat(p, hat, cap, false, false);
    p.clip(new Path2D("M-115 130 V-5 Q-75 -9 -63 -36 Q-10 -72 43 -43 L66 -13 L115 0 V130Z"));
  }
  p.drawImage(headPlate(head, layers, profile, size), -120, -115, 240, 230);
  p.restore();
  if (hat && cap) {
    if (brim) {
      const shadow = p.createLinearGradient(0, -27, -2, -7);
      shadow.addColorStop(0, "#29132091");
      shadow.addColorStop(1, "#29132000");
      p.fillStyle = shadow;
      p.fill(new Path2D("M-48 -31 L41 -31 L47 -4 H-48Z"));
    }
    drawHat(p, hat, cap, brim, layers.hat?.id === "hat-fur-1");
  }
  return size;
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

  "eyewear-pilot-1": pair(
    "M-19 -8 Q-16 -13 11 -11 Q20 -10 14 4 L7 12 Q-10 19 -17 8Z", "#1f1b1c", 1.65, "#b86116be", "#f4c85e",
    "M-22 -9 h7 v2 h-7Z M-20 -5 h4 v1 h-4Z",
    "M-23 -10 L13 -13 L15 -10 L-20 -7Z", "M9 -11 H32 M15 -2 L21 -5 L28 -2"),
  "eyewear-cat-1": pair(
    "M-23 -14 Q-9 -19 15 -6 Q15 12 -1 11 Q-12 10 -18 -4Z", "#165047", 2.5, "#33785877", "#98e9c5",
    "M-21 -13l3 -1 1 3 -3 2Z M-15 -14l4 1 -1 3 -3 -1Z M-9 -13l4 1 -2 2Z",
    "M-25 -16 Q-9 -21 15 -8 L15 -4 Q-9 -15 -19 -7Z"),
  "eyewear-round-1": pair(
    "M-16 -6 L-8 -14 H7 L16 -6 V6 L7 14 H-7 L-16 6Z", "#752838", 1.9, "#d648728e", "#efb975",
    "M-21 -4 l4 -4 4 4 -4 4Z M-9 -14 l2 -3 2 3 -2 2Z M5 -14 l2 -3 2 3 -2 2Z"),
  "eyewear-horn-1": pair(
    "M-18 -6 Q-14 -17 10 -10 Q19 -8 14 6 Q10 14 -5 13 Q-16 13 -18 -6Z", "#f5dfbc", 3.3, "#54333bc9", "#a16734",
    "M-21 -8 l5 -2 -2 3 2 2Z", "M-23 -10 Q-10 -15 14 -10 Q-12 -12 -19 -3Z"),
  "eyewear-square-1": pair(
    "M-17 -13 H16 V12 H-17Z", "#211f21", 2.7, "#d19c434a", "#ef5633",
    "M-21 -11 h8 v5 h-8Z M10 10 h6 v3 h-6Z", undefined, "M16 -7 H28 V-3 H16Z"),
  "eyewear-club-1": pair(
    "M-17 -7 Q0 -16 16 -7 Q16 12 1 12 Q-15 12 -17 -7Z", "#684221", 1.2, "#eac66b41", "#ffe29f",
    "M-19 -7 l7 -3 -4 4Z M-10 -11 l5 -1 -2 2Z",
    "M-22 -9 Q-3 -17 17 -8 L16 -4 Q2 -11 -14 -5 L-18 0Z"),
  "eyewear-pilot-3": pair(
    "M-16 -5 Q-13 -15 6 -13 Q20 -11 15 5 Q11 15 -3 16 Q-19 15 -16 -5Z", "#683321", 2.6, "#363232e6", "#ffd39c",
    "M-22 -6 l2 -1 1 11 -2 1Z M-18 -9 h1 v9 h-1Z",
    "M-16 -11 L-27 -5 L-21 12 L-12 13 Q-19 -3 -12 -10Z", "M11 -11 Q20 -18 30 -11 M15 -1 Q22 -7 29 -1"),
  "eyewear-cat-3": pair(
    "M-20 -10 Q-5 -17 15 -7 Q16 12 1 12 Q-11 12 -20 -10Z", "#fff3db", 3, "#322434dd", "#e59f3f",
    "M-24 -14 l10 2 -5 4Z M-18 -14 l2 -2 2 2 -2 2Z",
    "M-27 -18 Q-12 -10 4 -13 L-13 -7 L-17 1Z"),
  "eyewear-round-3": pair(
    "M-14 1 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0Z", "#141017", 3.4, "#3c343fa8", "#e4d4ab",
    "M-20 -3 h5 v2 h-5Z M-19 0 h4 v1 h-4Z", undefined, "M14 -1 C16 -10 28 -10 30 -1"),
  "eyewear-horn-3": pair(
    "M-19 -8 Q-11 -11 16 -6 L14 7 Q8 13 -8 9 Q-15 8 -19 -8Z", "#267461", 2.8, "#91cab33b", "#ffe4a7",
    "M-21 -9 h12 l-8 2Z M-20 -6 h9 l-6 2Z", "M-23 -10 L15 -9 L16 -5 Q-10 -8 -20 -3Z"),
  "eyewear-square-3": pair(
    "M-18 -7 L-11 -15 L11 -13 L16 -7 L14 10 L7 14 H-9 L-17 9Z", "#a42b4b", 2.5, "#862c47a0", "#fff3e6",
    "M-21 -8 l4 -5 3 4 -3 3Z M-14 -13 l2 -3 2 3 -2 2Z", "M-24 -8 L-9 -17 L-16 -5Z"),
  "eyewear-club-3": pair(
    "M-18 -8 H16 L13 7 Q-1 20 -15 7Z", "#8c9d9b", 1.35, "#60819580", "#fbffff",
    "M-19 -10 h9 v2 h-9Z", "M-20 -12 L16 -10 L16 -6 L-20 -7Z", "M5 -10 H36 M15 -4 H27"),

  "eyewear-pilot-2": pair(
    "M-20 -5 Q-19 -12 -1 -11 C23 -11 18 3 7 10 Q-4 18 -15 13Z", "#5c361e", 1.75, "#036682de", "#fff3ac",
    "M-23 -7 l8 -2 -3 4Z M-19 -4 l6 -1 -4 3Z", undefined, "M5 -11 Q21 -6 35 -11 M16 -2 Q23 -9 28 -2"),
  "eyewear-cat-2": pair(
    "M-20 -12 Q-2 -9 16 -7 C15 14 -13 15 -20 -12Z", "#143e31", 2.5, "#547b1fb5", "#b4e68e",
    "M-22 -14 l6 3 -4 1Z M-16 -15 l4 5 -3 -1Z M-10 -13 l4 4 -4 -1Z",
    "M-26 -17 Q-11 -10 -18 -20 Q-9 -12 -10 -17 Q-4 -11 15 -9 L15 -5 L-16 -6Z"),
  "eyewear-round-2": pair(
    "M-17 -2 C-16 -19 16 -20 16 -2 C16 19 -17 19 -17 -2Z", "#d59b78", 2.3, "#a74756b8", "#fff9ea",
    "M-21 -7 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M-15 -11 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0"),
  "eyewear-horn-2": pair(
    "M-20 -9 Q-12 -5 -3 -10 Q19 -16 15 2 Q14 15 -5 12 Q-16 12 -20 -9Z", "#fff6d9", 2.7, "#1a647dd9", "#2fa3ba",
    "M-21 -8 Q-15 -13 -10 -8 Q-15 -11 -21 -5Z",
    "M-24 -8 Q-20 -17 -11 -12 C-5 -8 -2 -19 14 -10 L13 -7 Q-4 -10 -18 -4Z"),
  "eyewear-square-2": pair(
    "M-20 -5 L-14 -12 L15 -10 L14 9 L8 12 L-12 10Z", "#2a1d24", 3.1, "#773426ee", "#ff883d",
    "M-21 -9 l9 -2 -5 3 6 1 -7 2Z", "M-22 -8 L-14 -16 L4 -11 L-13 -9 L-19 -3Z"),
  "eyewear-club-2": pair(
    "M-19 -5 Q-2 -18 15 -5 Q15 10 0 11 Q-15 9 -19 -5Z", "#805420", 1.6, "#148b8ca8", "#ffe269",
    "M-19 -8 Q-11 -14 -4 -12 L-15 -7Z", "M-22 -7 Q-9 -21 16 -7 L16 -4 Q-4 -13 -18 -2Z"),
  "eyewear-pilot-4": pair(
    "M-19 -9 L12 -9 C21 -8 15 10 2 14 Q-13 18 -17 8Z", "#ec6e56", 2.4, "#612e45c7", "#ffdab0",
    "M-21 -8 h3 l2 5 -4 -2Z M-16 -8 h2 v3 h-2Z", undefined, "M6 -9 H35 M16 0 Q22 -9 29 0"),
  "eyewear-cat-4": pair(
    "M-20 -8 C-11 -16 13 -12 15 -6 C18 15 -13 16 -20 -8Z", "#fff4c3", 3.1, "#583c5bce", "#f3a923",
    "M-20 -12 Q-20 -19 -17 -13 Q-11 -16 -16 -10 Q-14 -5 -19 -9 Q-25 -8 -20 -12Z",
    "M-24 -14 Q-19 -22 -14 -16 L-5 -12 L-19 -5Z"),
  "eyewear-round-4": pair(
    "M-17 -1 A16.5 16 0 1 0 16 -1 A16.5 16 0 1 0 -17 -1Z", "#303040", 1.9, "#191f39f5", "#c392f0",
    "M-17 -10 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0", undefined, "M12 -11 Q21 -5 31 -11 M16 -1 Q22 -5 27 -1"),
  "eyewear-horn-4": pair(
    "M-20 -6 Q-6 -16 16 -6 Q14 10 6 11 L-10 10Z", "#104431", 3.1, "#077363c9", "#d4e086",
    "M-21 -7 l11 -5 -3 3 -7 4Z M-19 -5 l8 -3 -5 4Z",
    "M-23 -6 L-16 -13 Q-4 -9 3 -14 L17 -7 L14 -4 Q-6 -12 -17 -2Z"),
  "eyewear-square-4": pair(
    "M-19 -10 Q-18 -12 15 -11 L14 8 Q-2 17 -17 7Z", "#d84837", 2.5, "#cc521cbd", "#ffda77",
    "M-19 -8 a4 4 0 0 1 8 0Z M-22 -6 h13 v1 h-13Z",
    "M-22 -10 L17 -14 L16 -8 L-22 -6Z", "M9 -11 H34 M15 -6 Q20 -2 28 -6"),
  "eyewear-club-4": pair(
    "M-17 -6 Q-4 -12 16 -6 L13 5 Q-4 18 -17 2Z", "#5b3121", 1.7, "#13749fd6", "#faead2",
    "M-21 -9 l10 -2 -7 4Z M-10 -11 h7 l-6 2Z", "M-24 -11 Q-8 -10 -1 -14 L16 -8 L16 -5 L-18 -5Z"),
};

for (const item of wardrobeCatalog) {
  if (item.slot === "eyewear" && !frames[item.id]) throw new Error(`Missing lens cut: ${item.id}`);
}

const temples: Record<Person, [number, number]> = {
  marcel: [-54, 6], ellis: [-55, 8], ken: [-57, 3], otto: [-56, 8],
  simone: [-44, 13], vera: [-53, 15], june: [-46, 12], sylvie: [-52, 16],
};

function spectacles(p: Paint, person: Person, item: Gear, angle: number) {
  const { shape, rim, width, glass, brow, engraving, inlay, bridge } = frames[item.id]!;
  const [ear, height] = temples[person];
  p.save();
  p.translate(0, 1);
  p.rotate(angle * 0.72);
  p.lineJoin = p.lineCap = "round";
  const arms = new Path2D(bridge ?? "M14 -3 Q22 -9 29 -3");
  arms.moveTo(-13, -6);
  arms.quadraticCurveTo(-27, -5, ear, height - angle * ear * 0.72);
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
      p.translate(40, 1);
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

const moustaches: Record<string, string> = {
  pencil: "M-17 3 Q-2 -6 13 1 L12 -2 Q-3 -9 -17 1Z",
  chevron: "M-21 5 Q-11 -9 0 -6 Q13 -9 16 4 Q4 0 -1 -1 Q-12 1 -21 5",
  handlebar:
    "M-28 -3 Q-25 4 -16 -2 Q-9 -9 -1 -6 Q10 -8 15 -2 Q20 3 23 -3 Q23 10 11 4 Q4 1 -1 0 C-11 1 -25 15 -28 -3",
  goatee:
    "M-18 4 Q-10 -9 0 -5 Q11 -7 13 4 Q1 -2 -18 4 M-18 13 Q-9 20 -4 17 L-6 13 Q-2 14 2 13 L0 17 Q7 16 11 12 Q10 26 -6 30 Q-16 27 -18 13",
};
for (const item of wardrobeCatalog) {
  if (item.slot === "facialHair" && !moustaches[item.design])
    throw new Error(`Missing drawing: ${item.id}`);
}

export function paintLayeredAppearance(
  paint: Paint,
  palette: Palette,
  appearance: AgentAppearance,
  width: number,
  height: number,
  options: { background?: "studio" | "transparent"; poster?: boolean } = {},
) {
  const layers = resolveAppearanceLayers(appearance);
  const { body, hair, face, fit, tailoring, cap, brooch, glasses, beard } = layers;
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
  const collarY = collarHeight(appearance.baseId, layers);
  const scale = options.poster
    ? height / 658
    : options.background === "transparent"
      ? Math.min(width / 328, height / 366)
      : Math.min(width / 240, height / (collarY + 128));
  paint.translate(width * 0.48, scale * collarY);
  paint.scale(scale, scale);
  paint.imageSmoothingQuality = "medium";
  const [collar, rim, , , px, py] = fit;
  const [ex, ey, fx, fy, mx, my] = face;
  const angle = Math.atan2(fy - ey, fx - ex);
  paint.save();
  const size = dress(
    paint,
    appearance.baseId,
    layers,
    loadedImages.get(body.src)!,
    loadedImages.get(hair.src)!,
    cap && loadedImages.get(cap.src)!,
  );
  if (beard) {
    paint.save();
    paint.translate((mx - ex) * size, (my - ey) * size);
    paint.rotate(angle * 0.65);
    const dark = appearance.baseId === "otto" ? "#523025" : "#201317";
    const light = appearance.baseId === "otto" ? "#e5bd88" : "#9d623e";
    const ink = paint.createLinearGradient(-18, -8, -3, 12);
    ink.addColorStop(0, light);
    ink.addColorStop(0.6, dark);
    ink.addColorStop(1, appearance.baseId === "otto" ? "#89624d" : "#40271e");
    const whiskers = new Path2D(moustaches[beard.design]!);
    paint.fillStyle = ink;
    paint.fill(whiskers);
    paint.clip(whiskers);
    paint.strokeStyle = light;
    paint.lineWidth = 0.58;
    paint.globalAlpha = 0.56;
    for (let i = -18; i <= 16; i += 2) {
      paint.beginPath();
      paint.moveTo(i * 0.75, -7);
      paint.quadraticCurveTo(i, -4, i * 1.7, 4);
      paint.moveTo(i, 14);
      paint.quadraticCurveTo(i - 1, 22, i * 0.55 - 5, 31);
      paint.stroke();
    }
    paint.restore();
  }
  if (glasses) spectacles(paint, appearance.baseId, glasses, angle);
  paint.restore();
  if (brooch) {
    const gem = loadedImages.get(brooch.src)!;
    const ratio = 38 / Math.max(gem.width, gem.height);
    const w = gem.width * ratio;
    const h = gem.height * ratio;
    paint.translate((px - collar) * tailoring.scale, (py - rim) * tailoring.scale);
    paint.shadowColor = "#180f0ac9";
    paint.shadowOffsetY = 1.7 * paint.getTransform().d;
    paint.shadowBlur = 2.5 * paint.getTransform().d;
    paint.drawImage(gem, -w / 2, -h / 2, w, h);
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
