import {
  fittedPiece, gearById, gearSlots, people, peopleIds, wardrobeCatalog,
  type AgentAppearance, type BodyFrame, type Gear, type GearSlot, type Person,
} from "@repo/game";

export type { AgentAppearance };
const art = import.meta.glob<string>("./riviera/**/*.webp", { eager: true, import: "default" });
function layer(name: string) {
  const src = art[`./riviera/${name}.webp`];
  if (!src) throw new Error(`Missing fitted artwork: ${name}`);
  return { src };
}

type Point = [x: number, y: number];
type Box = [x: number, y: number, width: number, height: number];

// Normalize the bony landmarks, never the hair silhouette. These points are on the 627px plates.
function face(
  bounds: [nearEar: number, farCheek: number, chin: number],
  eyes: [nearX: number, nearY: number, farX: number, farY: number],
  ear: Point,
  lobe: Point,
  lips: [near: number, center: number, far: number, seam: number, tilt: number],
) {
  const [left, right, chin] = bounds;
  const [x, y, far, fy] = eyes;
  const [start, middle, end, seam, tilt] = lips;
  const scale = 116 / (right - left);
  const u = (v: number) => (v - left) * scale - 61;
  const v = (value: number) => (value - y) * scale;
  const point = ([a, b]: Point): Point => [u(a), v(b)];
  return {
    plate: [u(0), v(0), 627 * scale, 627 * scale] as Box,
    eye: u(x), span: (far - x) * scale, angle: Math.atan2(fy - y, far - x),
    ear: point(ear), lobe: point(lobe), chin: v(chin),
    mouth: { x: u(middle), y: v(seam), width: (end - start) * scale, tilt, left: u(start), right: u(end) },
  };
}

export const heads: Record<Person, ReturnType<typeof face>> = {
  marcel: face([87, 533, 544], [343, 235, 486, 251], [121, 249], [155, 372], [368, 438, 488, 397, .09]),
  otto:   face([84, 539, 558], [343, 240, 484, 258], [125, 252], [151, 383], [367, 439, 493, 412, .10]),
  ellis:  face([83, 544, 565], [342, 232, 491, 251], [124, 251], [149, 384], [375, 451, 509, 416, .07]),
  ken:    face([82, 544, 567], [345, 239, 492, 269], [126, 250], [151, 386], [381, 443, 491, 432, .13]),
  grant:  face([97, 546, 550], [350, 241, 491, 266], [135, 258], [164, 379], [379, 450, 503, 404, .10]),
  walter: face([53, 516, 562], [323, 253, 466, 274], [94, 261], [125, 394], [348, 415, 465, 429, .06]),
  frank:  face([96, 559, 548], [364, 220, 506, 258], [134, 228], [164, 363], [367, 449, 498, 394, .19]),
  helen:  face([63, 529, 538], [319, 230, 469, 257], [105, 275], [142, 399], [375, 444, 494, 396, .13]),
  simone: face([109, 553, 542], [338, 261, 501, 275], [153, 307], [177, 421], [379, 448, 501, 404, .07]),
  vera:   face([83, 533, 546], [323, 257, 477, 266], [124, 302], [158, 415], [375, 441, 481, 415, .03]),
  june:   face([97, 564, 568], [337, 252, 508, 274], [141, 300], [174, 424], [395, 474, 526, 430, .08]),
  sylvie: face([73, 526, 558], [308, 256, 467, 274], [117, 305], [150, 432], [375, 444, 492, 429, .07]),
};

type Tailoring = [center: number, rim: number, radius: number, firstPin: Point, ...extra: Point[]];
const totalPins = wardrobeCatalog.filter((g) => g.slot === "accessory").length;

// Trace the inside of the front lip in source pixels. The back of the collar stays behind the neck.
function cut(fit: Tailoring, scale: number, clearance: number, lip: string, skin?: string, open = false) {
  const [cx, cy, half, ...lapel] = fit;
  if (lapel.length > 1 && lapel.length < totalPins) throw new Error(`Missing pin anchors at ${cx},${cy}`);
  return { cx, cy, half, lapel, scale, clearance, lip, skin, open };
}

const coats: Record<BodyFrame, Record<string, ReturnType<typeof cut>>> = {
  male: {
    cabaret: cut([332, 18, 49, [255, 145]], .78, 4, "M283 12 Q300 54 354 80 Q380 56 381 20",
      "M36 349 L100 118 L174 60 Q220 60 216 149 L202 235 L156 310 L232 451 L204 520 Z M476 86 Q507 177 466 268 L491 413 L480 431 L518 507 L561 333 L544 91Z M282 9 L381 14 L446 370 H309 Q359 146 324 103Z", true),
    bordeaux: cut([334, 17, 50, [237, 137]], .76, 5, "M284 12 Q303 57 357 84 Q384 57 384 19",
      "M62 362 Q139 291 163 341 L229 482 L205 553 L102 471Z M466 369 Q502 336 544 350 L541 523 L469 451Z M283 10 L384 12 L384 47 Q432 125 429 309 L388 379 Q378 339 354 288 Q369 159 311 80 L316 65Z", true),
    base: cut([182, 6, 30, [106, 83]], 1.1, 4, "M152 5 Q154 12 191 30 Q211 19 212 8",
      "M79 355 Q84 340 98 333 L86 370 Z M309 338 Q318 349 309 359Z"),
    flight: cut([162, 10, 33, [92, 100]], 1.08, 4, "M129 8 C133 20 192 30 195 13"),
    wool: cut([194, 12, 31, [115, 104]], 1.04, 4, "M163 9 Q166 21 200 40 Q225 29 225 15"),
    trench: cut([206, 22, 30, [134, 110]], 1.09, 4, "M176 22 Q179 32 220 51 Q233 45 236 28"),
    sailor: cut([234, 9, 38, [147, 103]], 0.97, 6, "M196 3 Q232 21 248 38 Q260 23 272 15",
      "M117 446 Q125 424 145 408 L124 458 Z M367 402 Q392 410 386 438Z"),
    dinner: cut([295, 13, 40, [240, 119]], 0.86, 7, "M255 9 Q258 18 311 37 Q332 23 335 17"),
    parka: cut([241, 17, 43, [321, 109]], 0.84, 4, "M198 13 Q211 21 240 29 L257 74 L273 31 Q287 29 284 20"),
    captain: cut([253, 16, 45, [279, 92], [300, 109], [276, 123], [256, 106], [302, 83], [266, 145], [177, 92]], 0.82, 4, "M208 9 Q214 17 266 31 Q294 26 298 16"),
    country: cut([249, 11, 38, [194, 103]], 0.86, 5, "M211 9 C218 22 282 27 287 12"),
    tweed: cut([268, 16, 43, [177, 121]], 0.85, 7, "M225 10 Q246 27 276 32 Q305 32 311 23"),
    moto: cut([284, 18, 43, [352, 101]], 0.83, 4, "M241 11 C244 22 311 46 327 26"),
    "flight-1": cut([283, 21, 42, [215, 135]], 0.86, 5, "M241 13 C245 29 313 51 325 30"),
    "parka-1": cut([246, 55, 39, [164, 152]], 0.89, 4, "M207 53 C224 68 279 71 285 60"),
    "wool-1": cut([275, 19, 37, [188, 130]], 0.9, 4, "M238 14 C242 28 308 37 312 21"),
    "velvet-1": cut([246, 32, 36, [165, 108]], 0.91, 5, "M210 29 C219 40 278 47 282 34"),
  },
  female: {
    cabaret: cut([315, 28, 42, [265, 221]], .82, 8, "M239 55 Q302 103 386 62",
      "M84 223 L125 49 L271 12 L367 10 L502 53 L476 252 L415 263 Q477 210 454 156 Q409 163 360 255 Q315 161 249 156 Q211 167 205 245 L183 213 L166 236 Q120 210 84 223 Z", true),
    bordeaux: cut([315, 25, 41, [278, 209]], .80, 7, "M274 21 Q285 56 329 69 Q353 55 356 25",
      "M3 281 L162 19 L269 20 Q215 143 218 250 L172 186 L102 274 L181 387 L256 354 L285 344 L304 408 L182 448 L85 387Z M274 15 L354 15 Q446 143 409 205 L361 316 Q345 236 321 180 Q278 97 274 15 Z M359 32 L462 27 L602 276 L491 455 L410 397 L444 351 L473 386 L520 277 L462 216 Q503 162 359 32Z M390 620 L440 485 Q481 539 469 624Z", true),
    base: cut([173, 7, 27, [94, 108]], 1.08, 6, "M146 6 Q146 16 173 38 Q199 16 200 6"),
    flight: cut([156, 11, 29, [99, 104]], 1.05, 5, "M127 9 C134 22 184 28 185 13"),
    wool: cut([208, 18, 31, [143, 100]], 1, 6, "M177 11 Q194 28 218 33 Q242 31 239 22"),
    trench: cut([197, 9, 30, [253, 88]], 1, 7, "M167 7 Q188 18 205 36 Q215 23 227 10"),
    sailor: cut([216, 8, 31, [140, 109]], 1, 7, "M185 7 Q204 23 216 37 L233 35 L247 7",
      "M74 365 Q87 333 109 347 L85 388 Z M306 345 Q327 328 344 362 L335 382 Z"),
    dinner: cut([275, 11, 30, [358, 86]], 0.91, 5, "M245 9 C249 18 302 26 305 13",
      "M103 249 Q131 236 169 213 L152 260 Z M376 249 Q405 205 410 179 L415 238 Q401 248 376 249"),
    parka: cut([225, 22, 39, [306, 113]], 0.8, 5, "M186 18 Q189 22 222 32 L240 82 L253 33 Q267 29 264 22"),
    captain: cut([226, 13, 40, [242, 95], [258, 114], [235, 117], [250, 136], [181, 95], [165, 116], [180, 136]], 0.8, 5, "M186 9 Q192 14 242 25 Q265 23 266 16"),
    country: cut([230, 14, 37, [174, 152]], 0.82, 6, "M193 10 Q205 19 243 23 Q268 21 267 15"),
    tweed: cut([221, 16, 38, [143, 124]], 0.82, 7, "M183 12 Q203 31 243 27 Q257 25 259 17"),
    moto: cut([235, 17, 43, [249, 88]], 0.78, 5, "M192 12 C197 23 272 42 278 23"),
    "flight-1": cut([230, 17, 39, [162, 132]], 0.83, 5, "M191 12 C197 22 264 39 269 21"),
    "parka-1": cut([245, 39, 36, [322, 134]], 0.86, 4, "M209 37 C218 46 273 57 281 45"),
    "wool-1": cut([256, 20, 34, [377, 129]], 0.85, 5, "M222 15 C230 28 284 38 290 23"),
    "velvet-1": cut([322, 38, 38, [420, 137]], 0.84, 5, "M284 35 C290 45 354 58 360 45"),
  },
};

type BeardTone = { filter: string; chops?: string };
const beardTones = {
  silver: { filter: "grayscale(.81) sepia(.18) contrast(.88) brightness(1.42)", chops: "silver" },
  auburn: { filter: "saturate(1.55) brightness(1.25)", chops: "auburn" },
  black: { filter: "saturate(.57) brightness(.78)" },
  fair: { filter: "sepia(.54) saturate(1.22) brightness(1.45)", chops: "fair" },
} satisfies Record<string, BeardTone>;

// Hair is positioned by the ear notch and the far temple. The eye line is y=0.
type FittedCut = { box: Box; art?: string; lift?: number };
type HairFit = {
  box: Box;
  underHat?: FittedCut;
  updo?: { drop: number; pinned?: FittedCut };
  beardTone?: BeardTone;
  temple?: "long" | "short";
  swept?: boolean;
  behindEar?: FittedCut;
};
const cuts: Record<string, HairFit> = {
  ducktail: { box: [-70, -82, 121, 136], beardTone: beardTones.black, temple: "short" },
  crest: { box: [-49, -70, 88, 72], beardTone: beardTones.auburn, underHat: { box: [-49, -94, 88, 77], lift: -.32 } },
  champagne: { box: [-91, -83, 151, 149], beardTone: beardTones.fair, temple: "long", behindEar: { box: [-89, -82, 150, 173], art: "champagne-ear", lift: .27 } },
  siren: { box: [-92, -92, 146, 218], temple: "long", swept: true, behindEar: { box: [-95, -82, 148, 221], art: "siren-ear", lift: .08 } },
  part: { box: [-68, -73, 118, 111] },
  crew: { box: [-68, -67, 116, 100], beardTone: beardTones.fair },
  comb: { box: [-68, -58, 116, 95], beardTone: beardTones.silver },
  flat: { box: [-71, -72, 116, 123], beardTone: beardTones.black },
  pomp: { box: [-72, -84, 121, 145], beardTone: beardTones.auburn },
  streak: { box: [-70, -72, 121, 124], beardTone: beardTones.silver },
  surfer: { box: [-72, -77, 128, 129], beardTone: beardTones.fair },
  mop: { box: [-74, -81, 130, 132] },
  curls: { box: [-76, -83, 129, 132], beardTone: beardTones.auburn, temple: "short" },
  silver: { box: [-73, -73, 121, 120], beardTone: beardTones.silver },
  wave: { box: [-72, -83, 124, 132] },
  coils: { box: [-70, -72, 120, 106], beardTone: beardTones.black },
  locs: { box: [-107, -78, 181, 195], beardTone: beardTones.black, temple: "short" },
  afro: { box: [-87, -96, 154, 153], beardTone: beardTones.black, underHat: { box: [-74, -92, 135, 136] } },
  shag: { box: [-83, -92, 151, 159], beardTone: beardTones.auburn, temple: "long" },
  court: { box: [-87, -82, 154, 165], beardTone: beardTones.silver },
  knot: { box: [-71, -97, 119, 140], underHat: { box: [-89, -69, 149, 148], art: "knot-tucked" }, beardTone: beardTones.black, temple: "short" },
  ginger: { box: [-82, -92, 137, 141], beardTone: beardTones.auburn, behindEar: { box: [-83, -95, 133, 136] } },
  twist: { updo: { drop: 9 }, box: [-82, -96, 128, 139], underHat: { box: [-86, -81, 143, 131] }, temple: "short" },
  crop: { box: [-79, -86, 132, 124] },
  beehive: { updo: { drop: 0 }, temple: "short", box: [-93, -121, 146, 171], underHat: { box: [-94, -92, 152, 159], art: "beehive-tucked", lift: .34 } },
  hollywood: { box: [-98, -92, 164, 158], beardTone: beardTones.silver, temple: "long", behindEar: { box: [-100, -89, 165, 184], lift: .30 } },
  bob: { box: [-98, -86, 172, 155], beardTone: beardTones.black, temple: "long", behindEar: { box: [-90, -86, 164, 180], art: "bob-ear", lift: .10 } },
  pony: { box: [-108, -97, 160, 169], beardTone: beardTones.auburn },
  flip: { box: [-107, -101, 182, 173], temple: "long", underHat: { box: [-105, -88, 180, 183], art: "flip-tucked", lift: .22 }, behindEar: { box: [-106, -86, 179, 184], art: "flip-ear", lift: .226 } },
  crown: { updo: { drop: 14 }, box: [-84, -96, 132, 146], beardTone: beardTones.silver },
  pixie: { box: [-77, -83, 129, 134] },
  rolls: { updo: { drop: 5, pinned: { box: [-82, -73, 132, 122] } }, box: [-82, -95, 132, 144], beardTone: beardTones.auburn, temple: "short", underHat: { box: [-78, -68, 129, 116] } },
  chignon: { updo: { drop: 13 }, box: [-101, -93, 154, 149], temple: "short", swept: true },
  tiara: { temple: "short", box: [-89, -101, 140, 153], underHat: { box: [-93, -90, 149, 167], art: "tiara-tucked", lift: .13 }, beardTone: beardTones.fair },
  braid: { box: [-90, -80, 154, 236], temple: "short" },
  mod: { box: [-79, -89, 142, 134] },
  beach: { box: [-105, -92, 176, 177], beardTone: beardTones.auburn, temple: "long", behindEar: { box: [-108, -90, 177, 185], lift: .13 } },
  scarf: { box: [-86, -92, 143, 148], underHat: { box: [-85, -83, 143, 143], art: "scarf-tucked" } },
  hime: { box: [-103, -92, 171, 179], beardTone: beardTones.black, temple: "long", behindEar: { box: [-106, -91, 171, 177] } },
};

type Hat = {
  box: Box;
  snug?: Box;
  perched?: Box;
  angle: number;
  opening?: string;
  art?: string;
};

// The opening runs along the *inside* edge of each brim, in percent of its own picture.
// Paint the underside behind the head and only the portion above this curve in front.
const hats: Record<string, Hat> = {
  "hat-boater-0": { art: "hat-pith-1", box: [-96, -103, 179, 89], angle: .08 },
  "hat-pillbox-0": { art: "atelier/hat-pillbox", box: [-77, -105, 137, 96], perched: [-83, -128, 138, 90], angle: .16, opening: "M0 100 L22 94 Q45 54 90 58 L100 62" },
  "hat-picture-0": { art: "atelier/hat-picture", box: [-108, -119, 215, 147], perched: [-105, -132, 211, 133], angle: .42, opening: "M0 94 Q43 65 76 35 Q88 24 100 26" },
  "hat-cocktail-1": { art: "atelier/hat-cocktail", box: [-85, -126, 157, 157], perched: [-82, -134, 154, 137], angle: .23 },
  "hat-cloche-1": { art: "atelier/hat-cloche", box: [-90, -111, 173, 127], angle: .34, opening: "M0 96 C16 86 36 78 50 68 Q80 49 96 60 L100 66" },
  "hat-fedora-0": { box: [-96, -103, 181, 111], angle: .16, opening: "M0 100 L11 93 C17 62 68 54 84 62 L100 84" },
  "hat-beret-0": { box: [-80, -93, 153, 102], perched: [-85, -123, 154, 93], angle: .22, opening: "M0 100 L16 96 Q57 41 91 49 L100 62" },
  "hat-flat-0": { box: [-80, -91, 155, 96], angle: .15, opening: "M0 100 L14 96 Q27 60 86 52 L100 69" },
  "hat-mariner-1": { box: [-86, -106, 170, 91], angle: .05 },
  "hat-bowler-1": { box: [-90, -121, 178, 104], angle: .12 },
  "hat-panama-1": { box: [-106, -111, 205, 112], perched: [-106, -131, 204, 106], angle: .24, opening: "M0 98 Q55 74 74 53 Q89 42 100 48" },
  "hat-fur-1": { box: [-87, -113, 156, 121], angle: .09, opening: "M0 100 L36 100 L45 59 L92 56 L100 68" },
  "hat-ski-1": { box: [-76, -124, 146, 124], snug: [-66, -115, 126, 116], angle: .13, opening: "M0 100 Q56 75 100 82" },
  "hat-fedora-1": { box: [-105, -113, 201, 98], angle: .04 },
  "hat-flat-1": { box: [-79, -104, 165, 90], snug: [-61, -94, 143, 84], angle: .06 },
  "hat-alpine-2": { box: [-75, -106, 141, 98], angle: .09 },
  "hat-pith-2": { box: [-91, -120, 179, 102], angle: .05 },
  "hat-beret-2": { box: [-83, -101, 151, 96], angle: .15 },
};

function required<T>(entries: Record<string, T>, name: string) {
  const value = entries[name];
  if (!value) throw new Error(`Missing fit: ${name}`);
  return value;
}

function garmentStyle(item: Gear) {
  if (item.id === "wardrobe-velvet-0") return "cabaret";
  if (item.id === "wardrobe-trench-1") return "bordeaux";
  return item.finish ? `${item.design}-${item.finish}` : item.design;
}

function clothing(frame: BodyFrame, garment: Gear | null) {
  const style = garment ? garmentStyle(garment) : "base";
  const stock = style === "cabaret" || style === "bordeaux" ? "atelier/" : "";
  return {
    tailoring: required(coats[frame], style),
    body: layer(stock + frame + "-" + style),
  };
}

function styleLayer(cut: Gear, cap: { raised: boolean } | null, earrings: boolean) {
  if (cut.design === "bare") return null;
  const fit = required(cuts, cut.design);
  const pinned = cap?.raised ? fit.updo?.pinned : cap && fit.underHat;
  const tucked = pinned || (earrings ? fit.behindEar : undefined);
  return {
    ...layer("atelier/hair-" + (tucked?.art ?? cut.design)),
    beardTone: fit.beardTone,
    temple: fit.temple,
    box: tucked?.box ?? fit.box,
    lift: tucked?.lift,
    swept: fit.swept && !tucked?.art,
  };
}
function hatArt(item: Gear, hair?: Gear) {
  const fit = required(hats, item.id);
  const plate = layer(fit.art ?? (item.finish ? item.id : item.design));
  const updo = hair && cuts[hair.design]?.updo;
  if (fit.perched && updo) {
    const [x, y, w, h] = fit.perched;
    const box: Box = [x, y + updo.drop, w, h];
    return { ...plate, ...fit, box, raised: true, drop: updo.drop } as const;
  }
  if (hair?.design !== "bare" && hair?.design !== "crest") return { ...plate, ...fit, raised: false } as const;
  // A bare temple brings the back of the band closer to the ear. Keep the front off the brows.
  const [x, y, w, h] = fit.box;
  const box: Box = fit.snug ?? [x * .94, y * .94 + 2, w * .94, h * .94];
  return { ...plate, ...fit, box, raised: false, angle: fit.angle - (fit.snug ? .09 : .045) } as const;
}
function pinArt(pin: Gear) {
  return layer(pin.finish ? pin.id : "pin-" + pin.design);
}

// Width, height, horizontal and vertical anchor fractions, and angle around the anchor.
type DetailFit = [number, number, number, number, number];
const detail: Record<string, DetailFit> = {
  pearl: [12, 23, .52, .16, 0],
  hoop: [15, 31, .48, .10, -.04],
  onyx: [11, 19, .5, .14, -.08],
  chandelier: [16, 35, .5, .08, 0],
  sakura: [17, 22, .5, .11, -.08],
  jade: [13, 26, .5, .08, .05],
  tassel: [14, 38, .5, .07, .08],
  target: [18, 27, .5, .13, -.08],
  moon: [17, 26, .49, .10, -.12],
  star: [17, 23, .5, .09, 0],
  pipe: [56, 23, .024, .61, .29],
  cigar: [48, 11, .025, .52, .30],
  holder: [59, 6, .023, .48, -.14],
  match: [31, 4, .032, .50, .48],
  rose: [66, 25, .024, .56, .19],
  wheat: [58, 16, .024, .82, .44],
  gum: [59, 36, .34, .51, 0],
  lolly: [40, 16, .033, .5, .58],
};
function detailArt(item: Gear) {
  const prefix = item.slot === "earrings" ? "ear-" : "mouth-";
  return { ...layer("atelier/" + prefix + item.design), fit: required(detail, item.design), design: item.design };
}
function facialHair(item: Gear, tone?: BeardTone) {
  const color = item.design === "chops" && tone?.chops;
  const art = "atelier/beard-" + item.design + (color ? "-" + color : "");
  return { ...layer(art), design: item.design, filter: color ? undefined : tone?.filter };
}

export function loosePiece(item: Gear) {
  switch (item.slot) {
    case "accessory": return pinArt(item);
    case "facialHair": return facialHair(item);
    case "earrings": return detailArt(item);
    case "hat": return hatArt(item);
    case "hair": {
      const art = styleLayer(item, null, false);
      if (art) return art;
    }
  }
  throw new Error(`Missing loose artwork: ${item.id}`);
}

export function resolveAppearanceLayers(a: AgentAppearance) {
  const frame = people[a.baseId].frame;
  function piece(slot: Exclude<GearSlot, "accessory">) {
    if (a[slot] === "none") return null;
    return fittedPiece(a.baseId, slot, a[slot]);
  }
  const garment = piece("wardrobe");
  const hat = piece("hat");
  const beard = piece("facialHair");
  const earrings = piece("earrings");
  const mouth = piece("mouth");
  const hair = piece("hair");
  if (!hair) throw new Error(`Missing hair for ${a.baseId}`);
  const cap = hat && hatArt(hat, hair);
  const style = styleLayer(hair, cap, !!earrings);
  return {
    ...clothing(frame, garment),
    face: heads[a.baseId],
    head: layer("atelier/face-" + a.baseId),
    frame, garment,
    hair: style,
    cap,
    pins: a.accessory.map((id) => pinArt(fittedPiece(a.baseId, "accessory", id))),
    glasses: piece("eyewear"),
    beard: beard && facialHair(beard, style?.beardTone),
    earrings: earrings && detailArt(earrings),
    mouth: mouth && detailArt(mouth),
    mark: piece("mark"),
  };
}

export function appearanceLayerSpecs(a: AgentAppearance) {
  const { head, hair, body, cap, pins, beard, earrings, mouth } = resolveAppearanceLayers(a);
  return [head, hair, body, cap, ...pins, beard, earrings, mouth].filter((s) => s !== null);
}

export function summarizeAppearance(a: AgentAppearance) {
  return gearSlots.flatMap((s) => s === "accessory" ? a.accessory : a[s] === "none" ? [] : [a[s]])
    .map((id) => gearById(id).label).join(" · ");
}

for (const id of peopleIds) {
  layer("atelier/face-" + id);
  const { eye, span, chin, lobe, mouth } = heads[id];
  if (!(eye < mouth.x && span > 0 && lobe[0] < eye && mouth.y < chin))
    throw new Error(`Invalid facial anchors for ${id}`);
}
for (const frame of ["female", "male"] as const) {
  clothing(frame, null);
  for (const item of wardrobeCatalog) {
    switch (item.slot) {
      case "wardrobe": clothing(frame, item); break;
      case "hair":
        styleLayer(item, null, false);
        styleLayer(item, { raised: false }, false);
        styleLayer(item, { raised: true }, false);
        styleLayer(item, null, true);
        break;
      case "hat": hatArt(item); break;
      case "accessory": pinArt(item); break;
      case "facialHair":
        for (const tone of Object.values(beardTones)) facialHair(item, tone);
        break;
      case "mouth": case "earrings": detailArt(item); break;
    }
  }
}
