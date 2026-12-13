import {
  appearanceFor,
  createWardrobe,
  defaultAliasEntries,
  pack,
  people,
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

export type BookSummary = { cover: string; cities: number };

export type AliasRecord = {
  summary?: BookSummary;
  given: string;
  visas: readonly [string, string][];
  surname: string;
  occupationId: OccupationId;
  appearance: AgentAppearance;
  serial: string;
};

export type AgentIdentity = {
  summary?: BookSummary;
  seat: PassportColor;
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

const initial = createWardrobe();
function identity(
  seat: PassportColor, affiliation: Affiliation, born: string, marks: string,
  serials: Record<Affiliation, string>,
): AgentIdentity {
  function alias(aff: Affiliation): AliasRecord {
    const { name, occupation } = defaultAliasEntries(aff, {}, initial)[seat];
    const parts = name.split(" ");
    const surname = parts.pop()!.toUpperCase();
    const appearance = appearanceFor(initial, { color: seat, affiliation: aff });
    return {
      surname,
      given: aff === "allied" ? people[appearance.baseId].name : parts.join(" "),
      occupationId: occupation,
      appearance,
      serial: serials[aff],
      visas: [],
    };
  }
  const aliases = { allied: alias("allied"), neutral: alias("neutral"), soviet: alias("soviet") };
  const { occupationId, ...cover } = aliases[affiliation];
  return { seat, affiliation, aliases, born, marks, ...cover, trade: pack.occupationById[occupationId].name };
}

export const DEFAULT_AGENT_IDENTITIES: Record<PassportColor, AgentIdentity> = {
  black: identity("black", "soviet", "Arlington, 1921", "None he admits to", {
    allied: "B 20417", neutral: "N 51904", soviet: "K 20417",
  }),
  green: identity("green", "allied", "Baltimore, 1928", "Scar, left wrist", {
    allied: "B 77102", neutral: "N 44218", soviet: "K 80311",
  }),
  pink: identity("pink", "neutral", "Annapolis, 1930", "Reads lips", {
    allied: "B 31866", neutral: "N 31866", soviet: "K 31866",
  }),
  white: identity("white", "allied", "Boston, 1908", "Limp when it rains", {
    allied: "B 60955", neutral: "N 60955", soviet: "K 60955",
  }),
};

export const agentRoster = $state(structuredClone(DEFAULT_AGENT_IDENTITIES));

export function appearanceLabel(seat: PassportColor, affiliation?: Affiliation): string {
  const entry = agentRoster[seat];
  const app = affiliation ? entry.aliases[affiliation].appearance : entry.appearance;
  return summarizeAppearance(app);
}

const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const loadedImages = new SvelteMap<string, HTMLImageElement>();

export class ImageAssetError extends Error {
  constructor(readonly url: string) {
    super(`Failed to load image asset: ${url}`);
  }

  get recovered() {
    return loadedImages.has(this.url);
  }
}

export function reportWarmupFailure(error: unknown) {
  if (!(error instanceof ImageAssetError)) throw error;
  console.warn(error.message);
}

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
    img.onerror = () => reject(new ImageAssetError(url));
    img.src = url;
  }).catch(error => {
    if (imagePromiseCache.get(url) === promise) imagePromiseCache.delete(url);
    throw error;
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

const shaded = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();

export function garmentImage({ body, tailoring }: Layers, person: Person) {
  const image = stock(body);
  const { skin, open } = tailoring;
  if (!skin) return image;
  const tone = complexions[person];
  const tint = person === "ellis" ? "#a88b85" : person === "june" ? "#b28d84"
    : tone === peach ? "#ff94a834" : tone === honey ? "#f382961e" : "#e3898314";
  const lighten = person !== "ellis" && person !== "june";
  if (lighten && !open) return image;
  const variants = shaded.get(image) ?? new Map<string, HTMLCanvasElement>();
  const cached = variants.get(tint);
  if (cached) return cached;
  const { canvas, context } = makeCanvas(image.width, image.height, 1);
  context.drawImage(image, 0, 0);
  context.globalCompositeOperation = lighten ? "screen" : "multiply";
  context.fillStyle = tint;
  context.filter = "blur(4px)";
  context.fill(new Path2D(skin));
  context.filter = "none";
  context.globalCompositeOperation = "destination-in";
  context.drawImage(image, 0, 0);
  variants.set(tint, canvas);
  shaded.set(image, variants);
  return canvas;
}

let neckline: ReturnType<typeof makeCanvas> | undefined;
function jacket(p: Paint, layers: Layers, person: Person, eyeX: number) {
  const { tailoring, face } = layers;
  const { cx, cy, half, scale, clearance, lip, open } = tailoring;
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
  if (open) {
    neck.quadraticCurveTo(-width - 11, 13, -66, 21);
    neck.lineTo(-66, 40);
    neck.lineTo(66, 40);
    neck.quadraticCurveTo(width - 3, 19, width, 3);
  } else {
    neck.lineTo(-width - 3, 70);
    neck.lineTo(width + 4, 70);
    neck.lineTo(width + 1, 3);
  }
  neck.quadraticCurveTo(width - 2, -15, eyeX + 23, eyeY + 38);
  neck.closePath();
  p.clip(neck);
  if (open) {
    // Fade the wash, grain and shadows together without erasing the painted clavicle below.
    const { canvas, context } = neckline ??= makeCanvas(132, 140, 3);
    context.clearRect(0, 0, 132, 140);
    context.save();
    context.translate(66, 100);
    paintNeck(context, complexions[person], back, width, clearance);
    const fade = context.createLinearGradient(0, 4, 0, 32);
    fade.addColorStop(0, "#000");
    fade.addColorStop(.6, "#0005");
    fade.addColorStop(1, "#0000");
    context.globalCompositeOperation = "destination-in";
    context.fillStyle = fade;
    context.fillRect(-66, -100, 132, 140);
    context.restore();
    p.drawImage(canvas, -66, -100, 132, 140);
  } else {
    paintNeck(p, complexions[person], back, width, clearance);
    p.scale(scale, scale);
    p.translate(-cx, -cy);
    p.strokeStyle = "#35150773";
    p.lineWidth = 3;
    p.stroke(new Path2D(lip));
  }
  p.restore();
}

function paintNeck(p: Paint, [rim, light, mid, shade, deep]: Complexion, back: number, width: number, clearance: number) {
  p.save();
  const wash = p.createLinearGradient(back, -10, width, -10);
  for (const [pos, tone] of [[0, rim], [0.08, light], [0.44, mid], [0.87, shade], [1, mid]] as const) {
    wash.addColorStop(pos, tone);
  }
  p.fillStyle = wash;
  p.fillRect(-66, -100, 132, 170);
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
  const cast = p.createLinearGradient(3, -12, -15, 14);
  cast.addColorStop(0, deep);
  cast.addColorStop(0.44, shade);
  cast.addColorStop(1, shade + "00");
  p.globalAlpha = 0.89;
  p.fillStyle = cast;
  p.fillRect(-66, -96, 132, 164);
  p.globalAlpha = 0.85;
  p.globalCompositeOperation = "multiply";
  p.drawImage(grain(), -50, -70, 100, 155);
  p.restore();
}

type Hat = NonNullable<Layers["cap"]>;
const brims = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function brim(cap: Hat) {
  const plate = stock(cap);
  if (!cap.opening) return plate;
  const cached = brims.get(plate);
  if (cached) return cached;
  const { canvas, context } = makeCanvas(plate.width, plate.height, 1);
  context.scale(plate.width / 100, plate.height / 100);
  context.clip(new Path2D(`${cap.opening} L101 -1 H-1Z`));
  context.drawImage(plate, 0, 0, 100, 100);
  brims.set(plate, canvas);
  return canvas;
}

function hatSpace(p: Paint, cap: Hat) {
  const [x, y, width, height] = cap.box;
  p.translate(x + width / 2, y + height / 2);
  p.rotate(cap.angle);
  p.scale(width / 100, height / 100);
  p.translate(-50, -50);
}

function tuckCrown(p: Paint, cap: Hat, fall?: string) {
  const original = p.getTransform();
  hatSpace(p, cap);
  if (cap.opening) p.drawImage(stock(cap), 0, 0, 100, 100);
  const edge = new Path2D(`${cap.crown} L290 340 H-170Z`);
  // Preserve loose curls in face space even as the hat tilts over them.
  if (fall) edge.addPath(new Path2D(fall), p.getTransform().inverse().multiply(original));
  p.clip(edge);
  p.setTransform(original);
}

function drawHat(p: Paint, cap: Hat) {
  p.save();
  shadow(p, "93", 3.2, 2.1);
  hatSpace(p, cap);
  p.drawImage(brim(cap), 0, 0, 100, 100);
  p.restore();
}

type Hair = NonNullable<Layers["hair"]>;

const hairlines = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function hairPlate(hair: Hair) {
  const image = stock(hair);
  if (!hair.feather) return image;
  const cached = hairlines.get(image);
  if (cached) return cached;
  const { width: w, height: h } = image;
  const { canvas, context } = makeCanvas(w, h, 1);
  const r = hair.feather;
  // The inner hairline on these cuts retains a pale matte. Feather it using
  // the plate's own alpha so stray strands still follow the painted edge.
  context.filter = "blur(" + r * .7 + "px)";
  context.drawImage(image, -r * 2.6, -r * 1.5, w + 4 * r, h + r * 1.5);
  context.filter = "none";
  const start = hair.nape === "short" ? .55 : .23;
  const fade = context.createLinearGradient(0, h * start, 0, h * (start + .2));
  fade.addColorStop(0, "transparent");
  fade.addColorStop(1, "black");
  context.fillStyle = fade;
  context.fillRect(0, 0, w, h);
  context.globalCompositeOperation = "source-in";
  context.drawImage(image, 0, 0);
  hairlines.set(image, canvas);
  return canvas;
}

function hairFit(face: Face, hair: Hair) {
  const [earX, earY] = face.ear;
  const [x, y, temple, lift = 0] = hair.seat;
  const span = temple - x;
  const width = (face.temple - earX) / span;
  const height = 1 + (face.crown - 52) / 175;
  const slope = (lift + y * height - earY - 1) / span;
  return { earX, earY, x, y, width, height, slope };
}

function hairTop(face: Face, hair: Hair) {
  const { earY, x, y, height, slope } = hairFit(face, hair);
  const [left, top, width] = hair.box;
  const highEdge = slope < 0 ? left + width : left;
  return earY + 1 + (top - y) * height + (highEdge - x) * slope;
}

function coiffure(p: Paint, face: Face, hair: Hair, front: boolean) {
  const { earX, earY, x, y, width, height, slope } = hairFit(face, hair);
  p.save();
  if (front) {
    const t = face.temple;
    p.clip(new Path2D(`M-150 -190 H140 V-21 H${t + 13}
      C${t + 7} -21 ${t + 6} -11 ${t + 1} -11
      Q${t - 12} -12 11 -4 L4 180 H-150Z`));
    shadow(p, "73", 1.3, .85);
  }
  function draw(scale: number) {
    p.save();
    p.scale(scale, scale);
    p.translate(earX, earY + 1);
    p.transform(width, slope, 0, height, 0, 0);
    p.translate(-x, -y);
    if (hair.trim) p.clip(new Path2D(hair.trim));
    p.drawImage(front ? hairPlate(hair) : stock(hair), ...hair.box);
    p.restore();
  }
  if (!front) {
    // The hair opening is wider than the skull on swept cuts. Recede the same
    // strands into the shadow under the part and into the notch behind the ear.
    p.save();
    const [lx, ly] = face.lobe;
    const tucked = hair.nape === "tucked";
    const end = ly + (tucked ? 17 : hair.nape === "loose" ? 4 : -8);
    const back = tucked ? -72 : -62;
    p.clip(new Path2D(`M-58 -23 C-49 -81 43 -80 53 -19
      Q56 -10 54 23 L35 28 H-38 L${lx + (tucked ? 4 : 0)} ${ly}
      C${lx - 6} ${end} ${back + 5} ${end + 5} ${back} ${end - 6}
      Q${back - 4} ${ly - 13} ${back - 2} ${earY - 1}Z`));
    p.filter = "brightness(.68)";
    draw(.75);
    draw(.86);
    draw(.94);
    if (hair.nape !== "short" && hair.earVisible) {
      p.clip(new Path2D("M-80 -20 H-27 V62 H-80Z"));
      p.translate(tucked ? 13 : 8, tucked ? 13 : 0);
      draw(1);
    }
    p.restore();
    p.clip(new Path2D("M0 -75 H140 V180 H0Z"));
  } else if (hair.nape === "short") {
    // Turn the actual ends of short curls in behind the ear. A single curved
    // crop across the whole nape leaves a visible notch in every curl.
    const turn = earY + 6;
    const [edge, lobe] = face.lobe;
    p.save();
    p.clip(new Path2D(`M-150 ${turn - 1} H${edge} V120 H-150Z`));
    p.transform(1, 0, .315, .57, -.315 * turn, .43 * turn);
    draw(1);
    p.restore();
    p.clip(new Path2D(`M-150 -190 H140 V180 H0 V${lobe + 3} Q${edge} ${lobe + 3} ${edge} ${turn} H-150Z`));
  }
  draw(1);
  p.restore();
}

function revealEar(p: Paint, face: Face, image: HTMLImageElement) {
  const [x, y] = face.ear;
  const [lx, ly] = face.lobe;
  p.save();
  p.clip(new Path2D(`M-65 ${y + 11}
    Q${x - 8} ${y} ${x} ${y}
    C${x + 6} ${y} ${lx + 5} ${y + 6} ${lx + 6} ${y + 15}
    L${lx + 6} ${ly} Q${lx + 5} ${ly + 6} ${lx - 1} ${ly + 5}
    Q-56 ${ly + 4} -65 ${ly - 12}Z`));
  p.drawImage(image, ...face.plate);
  p.restore();
}

function head(p: Paint, layers: Layers) {
  const { head, face, hair, cap, beard } = layers;
  const [lx, ly] = face.lobe;
  const jaw = face.chin;
  p.save();
  if (cap) tuckCrown(p, cap, hair?.fall);
  if (hair) coiffure(p, face, hair, false);
  p.save();
  const edge = face.jaw?.edge ?? `V${jaw + 1} H33 Q-4 ${jaw - 2} -26 ${jaw - 14}`;
  const neck = lx + (face.jaw?.neck ?? 0);
  p.clip(new Path2D(`M-90 -100 H100 ${edge}
    Q${neck + 10} ${jaw - 18} ${neck + 7} ${ly + 2}
    Q${lx} ${ly + 10} ${lx - 12} ${ly - 2} L-90 ${ly - 16}Z`));
  p.drawImage(stock(head), ...face.plate);
  p.restore();

  if (beard) facialHair(p, face, beard);
  if (hair) coiffure(p, face, hair, true);
  if (hair?.earVisible || (!hair && beard)) revealEar(p, face, stock(head));
  p.restore();
  if (cap) drawHat(p, cap);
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
  droop: [1.22, 1.14, .626, .24],
  chops: "sideburns",
  goatee: "split",
  boxed: { part: .72, lip: .35, jaw: .57 },
  braid: { part: .705, lip: .175, jaw: .44 },
};

type Beard = NonNullable<Layers["beard"]>;

function whiskerJoin(p: Paint, face: Face, beard: Beard) {
  const plate = beard.temple ?? beard;
  const width = beard.temple ? 15 : 23;
  const start = beard.shaved ? (beard.temple ? 12 : 0) : -22;
  p.save();
  if (plate.filter) p.filter = plate.filter;
  const length = face.lobe[1] + 6 - face.ear[1] - start;
  p.translate(face.lobe[0] + 5, face.lobe[1] + 6);
  p.rotate(-.115);
  p.drawImage(stock(plate), 0, -length, width, length);
  p.restore();
}

function facialHair(p: Paint, face: Face, beard: Beard) {
  const { mouth } = face;
  const fit = whiskers[beard.design]!;
  if (beard.temple || fit === "sideburns") whiskerJoin(p, face, beard);
  if (fit === "sideburns") return;
  const plate = stock(beard);
  p.save();
  shadow(p, "73", .9, .8);
  if (beard.filter) p.filter = beard.filter;
  const chin = face.chin - mouth.y;
  p.translate(mouth.x, mouth.y);
  const span = Math.min(mouth.width, 33);
  if (fit === "split") {
    p.rotate(mouth.tilt);
    const w = span * 1.2;
    p.drawImage(plate, 0, 0, plate.width, 112, -.64 * w, -14, w, 13);
    p.drawImage(plate, 0, 112, plate.width, plate.height - 112, -.57 * w, 4, w, chin * .86);
  } else if (!Array.isArray(fit)) {
    // The mouth opening stays on the lip seam while the bulk of the beard follows the jaw.
    const profile = face.jaw?.beard;
    const tilt = profile?.tilt ?? mouth.tilt;
    p.transform(1, tilt, profile?.flare ?? -tilt * .55, 1, 0, 0);
    const width = (mouth.x - face.lobe[0] - (profile?.reach ?? 10)) / .67;
    const height = (chin + (profile?.drop ?? 3)) / fit.jaw;
    p.drawImage(plate, -fit.part * width, -fit.lip * height + (beard.design === "braid" ? 2 : 0), width, height);
  } else {
    const [width, height, part, lip] = fit;
    p.rotate(mouth.tilt);
    p.translate(0, -3.3);
    p.scale(beard.design === "walrus" || beard.design === "droop" ? mouth.width : span, span);
    p.drawImage(plate, -part * width, -lip * height, width, height);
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
  const { face, earrings, glasses, mouth } = layers;
  if (layers.mark) {
    const fullBeard = layers.beard?.design === "boxed" || layers.beard?.design === "braid";
    const chops = layers.beard?.design === "chops";
    const clearance = fullBeard ? 17 : layers.beard ? 15 : 13;
    const cheek = Math.min(face.eye - 12, face.mouth.left - clearance);
    const size = fullBeard ? .55 : layers.beard ? .65 : face.mouth.left < face.eye ? .8 : 1;
    p.save();
    p.translate(chops ? face.eye - 12 : cheek, fullBeard ? 22 : 27);
    p.scale(size, layers.mark.design === "scar" ? size * .75 : size);
    mark(p, layers.mark);
    p.restore();
  }
  if (glasses) spectacles(p, face, glasses);
  if (earrings) prop(p, earrings, ...face.lobe);
  if (mouth) {
    const bubble = mouth.design === "gum";
    const x = bubble ? face.mouth.x : face.mouth.right - face.mouth.width * .26;
    prop(p, mouth, x, face.mouth.y + (x - face.mouth.x) * face.mouth.tilt);
  }
}

type Outline = ReturnType<typeof measureHead>;
const outlines = new Map<string, Outline>();
let mask: CanvasRenderingContext2D | undefined;

// Measure after fitting, tucking and tilting. The plate boxes include empty paper
// and miss the sheared ends of long cuts. Each column gives two circle constraints.
function measureHead(layers: Layers) {
  const half = 180;
  if (!mask) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = half * 2;
    mask = canvas.getContext("2d", { willReadFrequently: true })!;
  }
  mask.reset();
  mask.translate(half, half);
  head(mask, layers);
  accessories(mask, layers);
  const { data, width } = mask.getImageData(0, 0, half * 2, half * 2);
  const edge: { x: number; y: number }[] = [];
  let left = half, right = -half, top = half, bottom = -half;
  for (let x = 0; x < width; x++) {
    let first = width, last = -1;
    for (let y = 0; y < width; y++) {
      if (data[(y * width + x) * 4 + 3]! < 96) continue;
      first = Math.min(first, y);
      last = y;
    }
    if (last < 0) continue;
    left = Math.min(left, x - half);
    right = x + 1 - half;
    top = Math.min(top, first - half);
    bottom = Math.max(bottom, last + 1 - half);
    edge.push({ x: x + .5 - half, y: first - half }, { x: x + .5 - half, y: last + 1 - half });
  }
  if (!edge.length || Math.max(-left, right, -top, bottom) >= half) throw new Error(`Invalid portrait bounds for ${layers.head.src}`);
  return { left, right, top, bottom, edge };
}

function outline(look: AgentAppearance, layers: Layers) {
  const key = [look.baseId, look.hair, look.hat, look.earrings, look.facialHair, look.eyewear, look.mouth, look.mark].join("/");
  let result = outlines.get(key);
  if (!result) {
    result = measureHead(layers);
    if (outlines.size >= 512) outlines.delete(outlines.keys().next().value!);
    outlines.set(key, result);
  }
  return result;
}

function pilotFit(shape: Outline, x: number, y: number, scale: number, radius: number) {
  // Move the eyes just enough to bring the most distant strand inside the rim.
  // Opposite extremes can compete. Only reduce scale for the remaining excess.
  const limit = radius / scale - 4;
  let distance = 0;
  for (let step = 0; step <= 16; step++) {
    let far = shape.edge[0]!;
    let squared = 0;
    for (const point of shape.edge) {
      const d = (point.x + x) ** 2 + (point.y + y) ** 2;
      if (d > squared) {
        squared = d;
        far = point;
      }
    }
    distance = Math.sqrt(squared);
    if (distance <= limit || step === 16) break;
    const shift = (1 - limit / distance) / (step === 0 ? 1 : 2);
    x -= (far.x + x) * shift;
    y -= (far.y + y) * shift;
  }
  return { x, y, scale: scale * Math.min(1, limit / distance) };
}

function pinLayout({ pins, tailoring }: Layers) {
  const { cx, cy, lapel, scale } = tailoring;
  const [px, py] = lapel[0]!;
  const size = lapel.length > 1
    ? pins.length === 1 ? 27 : pins.length < 4 ? 21 : 17
    : pins.length > 4 ? 21 : pins.length > 1 ? 26 : 33;
  return pins.map((pin, i) => {
    const img = stock(pin);
    const ratio = size / Math.max(img.width, img.height);
    const point = lapel[i];
    const x = point ? (point[0] - cx) * scale : (px - cx) * scale + (px < cx ? 1 : -1) * (i % 2) * size * .88;
    const y = point ? (point[1] - cy) * scale : (py - cy) * scale + (Math.floor(i / 2) * 1.15 + i % 2 * .64) * size;
    return { img, x, y, w: img.width * ratio, h: img.height * ratio };
  });
}

export function posterFrame(appearance: AgentAppearance) {
  const { body, tailoring } = resolveAppearanceLayers(appearance);
  const span = stock(body).naturalWidth * tailoring.scale;
  // Leave four units at either edge. The collar can sit well off the plate midpoint.
  const width = Math.ceil(span + 8);
  return { width, height: 658, offset: tailoring.cx * tailoring.scale - span / 2 };
}

type AppearanceOptions = {
  background?: "studio" | "transparent";
  poster?: ReturnType<typeof posterFrame>;
  passport?: boolean;
  standee?: boolean;
  pilotRadius?: number;
  crop?: "face" | "detail" | "cheek";
};

export function paintLayeredAppearance(
  paint: Paint,
  palette: Palette,
  appearance: AgentAppearance,
  width: number,
  height: number,
  options: AppearanceOptions = {},
) {
  paint.save();
  paint.beginPath();
  paint.rect(0, 0, width, height);
  paint.clip();
  paintAppearanceInFrame(paint, palette, appearance, width, height, options);
  paint.restore();
}

function paintAppearanceInFrame(
  paint: Paint,
  palette: Palette,
  appearance: AgentAppearance,
  width: number,
  height: number,
  options: AppearanceOptions,
) {
  const layers = resolveAppearanceLayers(appearance);
  const { face, cap, tailoring } = layers;
  if (!areAppearanceAssetsLoaded(appearance)) {
    void preloadAppearanceAssets(appearance).catch(reportWarmupFailure);
    return;
  }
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
  const hairEnd = layers.hair ? layers.hair.box[1] + layers.hair.box[3] : 0;
  const bottom = Math.max(97, hairEnd + 4, layers.beard?.design === "braid" ? 132 : 0);
  const pins = headOnly ? [] : pinLayout(layers);
  const shape = options.crop === "face" || options.passport || options.standee || options.pilotRadius || pins.length
    ? outline(appearance, layers) : undefined;
  if (shape && pins.length) {
    let drop = 0;
    for (const pin of pins) {
      for (const point of shape.edge) {
        if (Math.abs(point.x + eyeX - pin.x) <= pin.w / 2 + 2)
          drop = Math.max(drop, point.y - eyeY + 3 - pin.y + pin.h / 2);
      }
    }
    for (const pin of pins) pin.y += drop;
  }
  const lapelEnd = Math.max(115, ...pins.map(({ y, h }) => y + h / 2 + 5));
  // Reclaim empty space above uncovered hair before reducing the face to fit a low pin.
  const headroom = layers.hair ? top + hairTop(face, layers.hair) : top;
  const lift = cap || options.poster ? 0 : Math.min(24, Math.max(0, headroom - 6), lapelEnd - 115);
  const collarY = eyeY + top - lift;
  const photoHeight = collarY + lapelEnd;
  let scale = options.crop === "cheek" ? width / 57 : headOnly
    ? Math.min(width / (cap ? 252 : 232), height / (top + bottom))
    : options.poster
      ? height / options.poster.height
      : options.background === "transparent"
        ? Math.min(width / 328, height / Math.max(366, photoHeight))
        : Math.min(width / 240, height / photoHeight);
  let x = width / 2 + (headOnly ? -eyeX : options.poster?.offset ?? 0) * scale;
  let y = scale * collarY;
  if (shape && options.pilotRadius) {
    const r = options.pilotRadius;
    const fit = pilotFit(shape, eyeX - .07 * r / scale, top - lift - .88 * r / scale, scale, r - 1.5);
    scale = fit.scale;
    x = (fit.x - eyeX) * scale;
    y = (fit.y + eyeY) * scale;
  } else if (shape && options.standee) {
    const left = shape.left - 4;
    const right = shape.right + 4;
    const high = shape.top - 4;
    const low = Math.max(shape.bottom + 14, eyeY + 72);
    const headSpan = Math.max(right - left, 194);
    scale = Math.min(width / headSpan, height / (low - high));
    const headCenter = (left + right) / 2;
    x = width / 2 - (headCenter + eyeX) * scale;
    y = height - (low - eyeY) * scale;
  } else if (shape && (options.crop === "face" || options.passport)) {
    const left = Math.min(shape.left, ...pins.map(pin => pin.x - pin.w / 2 - eyeX)) - 4;
    const right = Math.max(shape.right, ...pins.map(pin => pin.x + pin.w / 2 - eyeX)) + 4;
    const high = shape.top - 4;
    const low = options.passport ? eyeY + lapelEnd : shape.bottom + 4;
    scale = Math.min(options.passport ? height / photoHeight : scale, width / (right - left), height / (low - high));
    const center = width / 2 + (headOnly ? 0 : eyeX * scale);
    x = Math.max(-left * scale, Math.min(center, width - right * scale)) - eyeX * scale;
    y = Math.max(-high * scale, Math.min((top - lift) * scale, height - low * scale)) + eyeY * scale;
  }
  paint.translate(x, y);
  paint.scale(scale, scale);
  paint.imageSmoothingQuality = "high";
  if (!headOnly) jacket(paint, layers, appearance.baseId, eyeX);
  paint.save();
  paint.translate(eyeX, -eyeY);
  if (options.crop === "cheek") paint.translate(-face.eye, height / (2 * scale) - top - 25);
  if (options.crop !== "detail") head(paint, layers);
  accessories(paint, layers);
  paint.restore();
  if (pins.length) {
    shadow(paint, "d4", 1.6, 1.7);
    for (const { img, x, y, w, h } of pins) paint.drawImage(img, x - w / 2, y - h / 2, w, h);
  }
}

export function paintStandeeCutout(
  palette: Palette,
  seat: PassportColor,
  options: { hovered?: boolean; selected?: boolean; tapered?: boolean; appearance?: AgentAppearance } = {},
): HTMLCanvasElement {
  const width = 256;
  const height = 320;
  const { canvas, context: paint } = makeCanvas(width, height, 2);
  const appearance = options.appearance ?? agentRoster[seat].appearance;

  const subject = makeCanvas(width, height, 2);
  const sCtx = subject.context;
  const padX = 18;
  const padTop = 18;
  const padBottom = 16;
  const bottom = height - padBottom;
  sCtx.save();
  sCtx.translate(padX, padTop);
  paintLayeredAppearance(sCtx, palette, appearance, width - padX * 2, bottom - padTop, {
    background: "transparent",
    standee: true,
  });
  sCtx.restore();

  const cx = width / 2;
  sCtx.save();
  sCtx.globalCompositeOperation = "destination-in";
  sCtx.beginPath();
  if (options.tapered) {
    // Taper the lower bust into a V wedge so co-located standees converge onto a shared base without shoulder overlap.
    const shoulderY = 196;
    const tipHalf = 15;
    sCtx.moveTo(0, 0);
    sCtx.lineTo(width, 0);
    sCtx.lineTo(width, shoulderY);
    sCtx.lineTo(width - 22, shoulderY + 14);
    sCtx.lineTo(cx + tipHalf, bottom - 6);
    sCtx.quadraticCurveTo(cx, bottom + 2, cx - tipHalf, bottom - 6);
    sCtx.lineTo(22, shoulderY + 14);
    sCtx.lineTo(0, shoulderY);
  } else {
    const cornerY = 262;
    const baseHalf = 86;
    sCtx.moveTo(0, 0);
    sCtx.lineTo(width, 0);
    sCtx.lineTo(width, cornerY);
    sCtx.quadraticCurveTo(width - 14, bottom, cx + baseHalf, bottom);
    sCtx.lineTo(cx - baseHalf, bottom);
    sCtx.quadraticCurveTo(14, bottom, 0, cornerY);
  }
  sCtx.closePath();
  sCtx.fillStyle = "#000";
  sCtx.fill();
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

  const seatSpec = palette.seat[seat];
  const rim = seatSpec.rim ?? palette.margin;
  const seatColor = seatSpec.color;

  if (options.hovered) {
    if (seat === "black") {
      stampOutline(rim, 16.0, 24);
      stampOutline(seatColor, 13.8, 24);
      stampOutline(rim, 4.4, 18);
    } else {
      stampOutline(palette.ink, 15.8, 24);
      stampOutline(seatColor, 11.8, 24);
      stampOutline(palette.margin, 3.0, 16);
    }
  } else if (options.selected) {
    stampOutline(palette.ink, 14.0, 22);
    stampOutline(palette.attention, 11.4, 20);
    stampOutline(seatColor, 8.2, 20);
    if (seat === "black") stampOutline(rim, 3.2, 16);
  } else if (seat === "black") {
    stampOutline(seatColor, 10.6, 20);
    stampOutline(rim, 3.4, 16);
  } else {
    stampOutline(palette.ink, 11.0, 20);
    stampOutline(seatColor, 7.2, 18);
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
  paint.fillStyle = palette.manilaDeep;
  paint.fill();
  paint.translate(cx, cy);
  paintAppearanceInFrame(
    paint,
    palette,
    appearance ?? agentRoster[seat].appearance,
    innerR * 2.3,
    innerR * 2.7,
    {
      pilotRadius: innerR,
      background: "transparent",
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
