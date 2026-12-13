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
  scalp: [temple: number, crown: number],
  bounds: [nearEar: number, farCheek: number, chin: number],
  eyes: [nearX: number, nearY: number, farX: number, farY: number],
  ear: Point,
  lobe: Point,
  lips: [near: number, center: number, far: number, seam: number, tilt: number],
  jaw?: { edge?: string; neck?: number; beard?: { tilt: number; flare: number; reach: number; drop: number } },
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
    temple: scalp[0], crown: scalp[1], jaw,
    ear: point(ear), lobe: point(lobe), chin: v(chin),
    mouth: { x: u(middle), y: v(seam), width: (end - start) * scale, tilt, left: u(start), right: u(end) },
  };
}

export const heads: Record<Person, ReturnType<typeof face>> = {
  marcel: face([47, 55], [87, 533, 544], [343, 235, 486, 251], [121, 249], [155, 372], [368, 438, 488, 397, .09]),
  otto:   face([48, 54], [81, 529, 552], [333, 234, 483, 254], [120, 248], [151, 385], [353, 426, 485, 407, .10]),
  ellis:  face([45, 53], [83, 544, 565], [342, 232, 491, 251], [124, 251], [149, 384], [375, 451, 509, 416, .07]),
  ken:    face([44, 53], [82, 544, 567], [345, 239, 492, 269], [126, 250], [151, 386], [381, 443, 491, 432, .13]),
  grant:  face([45, 53], [97, 546, 550], [350, 241, 491, 266], [135, 258], [164, 379], [379, 450, 503, 404, .10]),
  walter: face([45, 55], [53, 516, 562], [323, 253, 466, 274], [94, 261], [125, 394], [348, 415, 465, 429, .06]),
  frank:  face([43, 47], [82, 561, 556], [338, 215, 487, 244], [129, 226], [142, 363], [331, 445, 499, 379, .18],
    { edge: "V40 H56 C55 63 39 84 17 83 Q-12 81 -28 69", beard: { tilt: .105, flare: .035, reach: 6, drop: 7 } }),
  helen:  face([44, 50], [63, 529, 538], [319, 230, 469, 257], [105, 275], [142, 399], [375, 444, 494, 396, .13]),
  simone: face([43, 51], [106, 561, 527], [350, 258, 504, 267], [144, 306], [176, 418], [345, 426, 501, 398, .04]),
  vera:   face([43, 52], [83, 533, 546], [323, 257, 477, 266], [124, 302], [158, 415], [375, 441, 481, 415, .03]),
  june:   face([42, 50], [97, 564, 568], [337, 252, 508, 274], [141, 300], [174, 424], [395, 474, 526, 430, .08]),
  sylvie: face([42, 49], [72, 510, 549], [308, 245, 453, 266], [107, 302], [150, 424], [373, 434, 478, 424, .05],
    { neck: 2.5 }),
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
    flight: cut([162, 10, 33, [101, 103], [124, 110], [86, 122], [109, 128], [133, 134], [80, 100], [132, 154]], 1.08, 4, "M129 8 C133 20 192 30 195 13"),
    wool: cut([194, 12, 31, [110, 98], [130, 112], [103, 121], [120, 135], [101, 145], [118, 158], [103, 172]], 1.04, 4, "M163 9 Q166 21 200 40 Q225 29 225 15"),
    trench: cut([206, 22, 30, [128, 106]], 1.09, 4, "M176 22 Q179 32 220 51 Q233 45 236 28"),
    sailor: cut([234, 9, 38, [147, 103]], 0.97, 6, "M196 3 Q232 21 248 38 Q260 23 272 15",
      "M117 446 Q125 424 145 408 L124 458 Z M367 402 Q392 410 386 438Z"),
    dinner: cut([295, 13, 40, [240, 119]], 0.86, 7, "M255 9 Q258 18 311 37 Q332 23 335 17"),
    parka: cut([241, 17, 43, [321, 109]], 0.84, 4, "M198 13 Q211 21 240 29 L257 74 L273 31 Q287 29 284 20"),
    captain: cut([253, 16, 45, [279, 92], [300, 109], [276, 123], [256, 106], [302, 83], [266, 145], [177, 92]], 0.82, 4, "M208 9 Q214 17 266 31 Q294 26 298 16"),
    country: cut([249, 11, 38, [194, 103]], 0.86, 5, "M211 9 C218 22 282 27 287 12"),
    tweed: cut([268, 16, 43, [177, 121]], 0.85, 7, "M225 10 Q246 27 276 32 Q305 32 311 23"),
    moto: cut([284, 18, 43, [352, 101]], 0.83, 4, "M241 11 C244 22 311 46 327 26"),
    "flight-1": cut([283, 21, 42, [215, 135]], 0.86, 5, "M241 13 C245 29 313 51 325 30"),
    "parka-1": cut([246, 55, 39, [146, 166]], 0.89, 4, "M207 53 C224 68 279 71 285 60"),
    "wool-1": cut([275, 19, 37, [188, 130]], 0.9, 4, "M238 14 C242 28 308 37 312 21"),
    "velvet-1": cut([246, 32, 36, [165, 108]], 0.91, 5, "M210 29 C219 40 278 47 282 34"),
  },
  female: {
    cabaret: cut([315, 28, 42, [261, 191], [290, 208], [251, 224], [276, 237], [302, 250], [259, 260], [284, 277]], .82, 8, "M239 55 Q302 103 386 62",
      "M84 223 L125 49 L271 12 L367 10 L502 53 L476 252 L415 263 Q477 210 454 156 Q409 163 360 255 Q315 161 249 156 Q211 167 205 245 L183 213 L166 236 Q120 210 84 223 Z", true),
    bordeaux: cut([315, 25, 41, [273, 170], [248, 191], [285, 204], [262, 221], [296, 234], [270, 251], [304, 264]], .80, 7, "M274 21 Q285 56 329 69 Q353 55 356 25",
      "M3 281 L162 19 L269 20 Q215 143 218 250 L172 186 L102 274 L181 387 L256 354 L285 344 L304 408 L182 448 L85 387Z M274 15 L354 15 Q446 143 409 205 L361 316 Q345 236 321 180 Q278 97 274 15 Z M359 32 L462 27 L602 276 L491 455 L410 397 L444 351 L473 386 L520 277 L462 216 Q503 162 359 32Z M390 620 L440 485 Q481 539 469 624Z", true),
    base: cut([173, 7, 27, [100, 108]], 1.08, 6, "M146 6 Q146 16 173 38 Q199 16 200 6"),
    flight: cut([156, 11, 29, [97, 103], [121, 114], [88, 127], [111, 138], [126, 155], [84, 148], [104, 163]], 1.05, 5, "M127 9 C134 22 184 28 185 13"),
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
    "flight-1": cut([230, 17, 39, [143, 137]], 0.83, 5, "M191 12 C197 22 264 39 269 21"),
    "parka-1": cut([245, 39, 36, [322, 134]], 0.86, 4, "M209 37 C218 46 273 57 281 45"),
    "wool-1": cut([256, 20, 34, [353, 110], [363, 135], [360, 161], [370, 182], [365, 203], [375, 224], [375, 107]], 0.85, 5, "M222 15 C230 28 284 38 290 23"),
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

// Seat coordinates are the top of the ear opening, the far hairline at brow height
// and the vertical correction at that temple. Alternate plates have their own registration.
type FittedCut = { box: Box; seat: [earX: number, earY: number, temple: number, rise?: number]; trim?: string; art?: string };
type Arrangement = FittedCut & { bun?: boolean; coversEar?: boolean; behindEar?: FittedCut };
type HairFit = Arrangement & {
  underHat?: Arrangement;
  updo?: { drop: number; pinned?: Arrangement };
  feather?: number;
  beardTone?: BeardTone;
  ease?: number;
  drape?: boolean;
  fall?: string;
};
const cuts: Record<string, HairFit> = {
  ducktail: { feather: 4, box: [-70, -82, 121, 136], seat: [-49, 7, 41, -2], underHat: { box: [-70, -82, 121, 136], seat: [-49, 7, 41, -15] }, beardTone: beardTones.black },
  crest: { box: [-44, -72, 84, 62], seat: [-51, 4, 45], beardTone: beardTones.auburn, underHat: { box: [-49, -94, 88, 68], seat: [-51, 4, 45, 26] } },
  champagne: { box: [-91, -83, 151, 149], seat: [-51, 12, 43], beardTone: beardTones.fair, behindEar: { box: [-89, -82, 150, 165], seat: [-48, 5, 41, -27], art: "champagne-ear" }, coversEar: true, drape: true, ease: 4 },
  siren: {
    feather: 11, box: [-92, -92, 146, 218], seat: [-51, 12, 35], coversEar: true, drape: true, ease: 3,
    behindEar: { box: [-95, -82, 148, 221], seat: [-46, 7, 36, -7], art: "siren-ear" },
    underHat: {
      box: [-92, -92, 146, 218], seat: [-51, 12, 35], coversEar: true, art: "siren-tucked",
      behindEar: { box: [-95, -82, 148, 221], seat: [-46, 7, 36, -7], art: "siren-tucked-ear" },
    },
  },
  part: { box: [-68, -73, 118, 111], seat: [-47, 4, 43] },
  crew: { feather: 7, box: [-68, -67, 116, 100], seat: [-50, 2, 42], beardTone: beardTones.fair },
  comb: { box: [-68, -58, 116, 95], seat: [-48, 6, 39], beardTone: beardTones.silver },
  flat: { feather: 7, box: [-71, -72, 116, 123], seat: [-51, 2, 39], beardTone: beardTones.black },
  pomp: { feather: 7, box: [-72, -84, 121, 145], seat: [-49, 5, 40], beardTone: beardTones.auburn },
  streak: { feather: 7, box: [-70, -72, 121, 124], seat: [-48, 4, 41], beardTone: beardTones.silver },
  surfer: { box: [-72, -77, 128, 129], seat: [-49, 3, 42], beardTone: beardTones.fair },
  mop: { box: [-74, -81, 130, 132], seat: [-48, 2, 44, -3], ease: 3 },
  curls: { box: [-76, -83, 129, 132], seat: [-47, 0, 42], beardTone: beardTones.auburn, ease: 2 },
  silver: { feather: 7, box: [-73, -73, 121, 120], seat: [-50, 0, 39], beardTone: beardTones.silver },
  wave: { box: [-72, -83, 124, 132], seat: [-48, 0, 40] },
  coils: { box: [-70, -72, 120, 106], seat: [-49, 2, 41], beardTone: beardTones.black },
  locs: { feather: 4, box: [-107, -78, 181, 195], seat: [-52, -3, 47], beardTone: beardTones.black, drape: true, ease: 4 },
  afro: { fall: "M-104 24 C-104 -12 -91 -42 -50 -45 V90 H-104Z", box: [-87, -96, 154, 153], seat: [-46, 9, 44], beardTone: beardTones.black, underHat: { box: [-74, -92, 135, 136], seat: [-37, 2, 44] }, drape: true, ease: 6 },
  shag: { box: [-83, -92, 151, 159], seat: [-44, -1, 45, 10], beardTone: beardTones.auburn, drape: true, ease: 5 },
  court: { box: [-87, -82, 154, 172], seat: [-51, 4, 44], beardTone: beardTones.silver, coversEar: true, drape: true, ease: 5 },
  knot: { box: [-71, -97, 119, 140], seat: [-51, 3, 38], underHat: { box: [-89, -76, 149, 151], seat: [-48, 2, 44, -4], bun: true, art: "knot-tucked" }, beardTone: beardTones.black },
  ginger: { box: [-82, -92, 137, 141], seat: [-47, 4, 41], beardTone: beardTones.auburn, drape: true, ease: 3 },
  twist: { updo: { drop: 9 }, box: [-82, -96, 128, 139], seat: [-48, 0, 36], underHat: { box: [-86, -81, 143, 131], seat: [-48, 7, 43] } },
  crop: { box: [-79, -86, 132, 124], seat: [-43, 3, 40], ease: 3 },
  beehive: { updo: { drop: 0 }, box: [-93, -121, 146, 171], seat: [-50, 0, 41, -2], underHat: { box: [-94, -90, 152, 149], seat: [-43, 1, 43, -35], bun: true, art: "beehive-tucked" }, ease: 4 },
  hollywood: { fall: "M-111 22 Q-111 -29 -63 -34 V99 H-111Z", box: [-98, -92, 164, 158], seat: [-42, 5, 45, -3], beardTone: beardTones.silver, drape: true, ease: 6 },
  bob: { box: [-98, -86, 172, 155], seat: [-51, 12, 43], beardTone: beardTones.black, behindEar: { box: [-90, -86, 164, 180], seat: [-48, 6, 45, -9], art: "bob-ear" }, coversEar: true, drape: true, ease: 7 },
  pony: {
    fall: "M-132 61 C-132 -25 -108 -31 -58 -33 L-42 -28 V120 H-132Z",
    box: [-108, -97, 160, 169], seat: [-43, -2, 41], beardTone: beardTones.auburn, drape: true, ease: 4,
    underHat: { box: [-108, -97, 160, 169], seat: [-41, -4, 42], art: "pony-tucked", trim: "M-125 -120 H90 V17 H-46 Q-50 21 -46 34 H-42 V85 H-125Z" },
  },
  flip: { box: [-107, -101, 182, 173], seat: [-51, 12, 42], underHat: { box: [-105, -88, 180, 183], seat: [-50, 8, 47, -17], art: "flip-tucked" }, behindEar: { box: [-106, -86, 179, 184], seat: [-52, 4, 45, -17], art: "flip-ear" }, coversEar: true, drape: true, ease: 6 },
  crown: { fall: "M-101 27 Q-101 -20 -58 -32 V92 H-101Z", updo: { drop: 14 }, box: [-84, -96, 132, 146], seat: [-44, -1, 39], beardTone: beardTones.silver },
  pixie: { box: [-77, -83, 129, 134], seat: [-48, -2, 43, -4] },
  rolls: { updo: { drop: 8, pinned: { box: [-82, -73, 132, 122], seat: [-50, -1, 35] } }, box: [-82, -95, 132, 144], seat: [-50, -7, 36], beardTone: beardTones.auburn, underHat: { box: [-78, -68, 129, 116], seat: [-49, -1, 36] }, drape: true, ease: 3 },
  chignon: { updo: { drop: 13 }, box: [-101, -93, 154, 149], seat: [-50, -2, 36], drape: true, ease: 4 },
  tiara: { box: [-89, -101, 140, 153], seat: [-46, 6, 39], underHat: { box: [-93, -84, 149, 154], seat: [-44, 11, 45, -10], bun: true, art: "tiara-tucked" }, beardTone: beardTones.fair },
  braid: { feather: 4, box: [-90, -80, 154, 236], seat: [-50, 4, 41, -3], drape: true, ease: 2 },
  mod: { box: [-79, -89, 142, 134], seat: [-43, 2, 42, -5], ease: 2 },
  beach: { box: [-105, -92, 176, 177], seat: [-46, 2, 41], beardTone: beardTones.auburn, drape: true, ease: 6 },
  scarf: { box: [-86, -92, 143, 148], seat: [-45, 6, 33, -4], underHat: { box: [-85, -83, 143, 143], seat: [-42, 8, 40], art: "scarf-tucked" }, drape: true, ease: 3 },
  hime: {
    box: [-103, -92, 171, 179], seat: [-54, 7, 46, -2], beardTone: beardTones.black, drape: true, ease: 5,
    underHat: { box: [-103, -92, 171, 179], seat: [-57, 7, 46, -2], art: "hime-tucked" },
  },
};

type Hat = {
  box: Box;
  snug?: Box;
  perched?: Box;
  angle: number;
  crown: string;
  opening?: string;
  art?: string;
};

// Each outline uses the hat's own 100 × 100 coordinates. The opening separates
// front from underside. The crown describes where the hair can emerge below it.
const hats: Record<string, Hat> = {
  "hat-boater-0": {
    art: "hat-pith-1", box: [-96, -103, 179, 89], angle: .08,
    crown: "M-32 137 C-1 115 6 88 18 73 Q44 55 78 64 Q87 80 113 122",
  },
  "hat-pillbox-0": {
    art: "atelier/hat-pillbox", box: [-77, -105, 137, 96], perched: [-83, -128, 138, 90], angle: .16, opening: "M0 100 L22 94 Q45 54 90 58 L100 62",
    crown: "M-42 150 C-4 111 2 84 13 70 Q41 34 83 39 C94 53 96 85 134 115",
  },
  "hat-picture-0": {
    art: "atelier/hat-picture", box: [-108, -119, 215, 147], perched: [-105, -132, 211, 133], angle: .42, opening: "M0 94 Q43 65 76 35 Q88 24 100 26",
    crown: "M-26 165 C5 123 14 87 22 73 Q47 28 69 29 C73 31 82 57 115 68",
  },
  "hat-cocktail-1": {
    art: "atelier/hat-cocktail", box: [-85, -126, 157, 157], perched: [-82, -134, 154, 137], angle: .23,
    crown: "M-36 139 C-6 115 9 82 16 68 C28 49 56 38 77 42 C91 45 90 62 130 89",
  },
  "hat-cloche-1": {
    art: "atelier/hat-cloche", box: [-90, -111, 173, 127], angle: .34, opening: "M0 96 C16 86 36 78 50 68 Q80 49 96 60 L100 66",
    crown: "M-31 146 C-2 111 12 88 18 78 Q38 41 71 42 C78 47 85 69 125 98",
  },
  "hat-fedora-0": {
    box: [-96, -103, 181, 111], angle: .16, opening: "M0 100 L11 93 C17 62 68 54 84 62 L100 84",
    crown: "M-34 152 C-5 107 9 90 18 71 Q44 39 78 49 C90 56 88 80 121 105",
  },
  "hat-beret-0": {
    box: [-80, -93, 153, 102], perched: [-85, -123, 154, 93], angle: .22, opening: "M0 100 L16 96 Q57 41 91 49 L100 62",
    crown: "M-40 161 C-4 123 4 97 12 77 Q42 38 80 34 C92 34 90 67 135 106",
  },
  "hat-flat-0": {
    box: [-80, -91, 155, 96], angle: .15, opening: "M0 100 L14 96 Q27 60 86 52 L100 69",
    crown: "M-37 158 C-4 117 5 89 12 74 Q40 32 80 38 C90 41 95 70 138 110",
  },
  "hat-mariner-1": {
    box: [-86, -106, 170, 91], angle: .05,
    crown: "M-26 158 C-4 117 11 93 17 71 Q48 45 80 58 C90 76 88 96 135 121",
  },
  "hat-bowler-1": {
    box: [-90, -121, 178, 104], angle: .12,
    crown: "M-39 153 C-4 126 9 87 21 73 Q40 52 77 61 C86 72 88 90 125 113",
  },
  "hat-panama-1": {
    box: [-106, -111, 205, 112], perched: [-106, -131, 204, 106], angle: .24, opening: "M0 98 Q55 74 74 53 Q89 42 100 48",
    crown: "M-30 169 C-4 127 13 85 23 74 Q46 42 74 39 C82 46 86 71 126 95",
  },
  "hat-fur-1": {
    box: [-87, -113, 156, 121], angle: .09, opening: "M0 100 L36 100 L45 59 L92 56 L100 68",
    crown: "M-35 155 C1 106 7 80 21 60 Q46 28 79 38 C93 42 88 74 143 99",
  },
  "hat-ski-1": {
    box: [-76, -124, 146, 124], angle: .13, opening: "M0 100 Q56 75 100 82",
    crown: "M-47 156 C-5 118 4 93 10 77 Q38 54 85 62 C96 77 98 95 142 116",
  },
  "hat-fedora-1": {
    box: [-105, -113, 201, 98], angle: .04,
    crown: "M-40 146 C-6 116 8 88 20 70 Q44 46 74 54 C88 64 94 97 127 122",
  },
  "hat-flat-1": {
    box: [-69, -100, 155, 90], snug: [-61, -94, 143, 84], angle: .06,
    crown: "M-38 141 C-6 110 6 81 11 66 Q36 43 72 54 C85 59 86 82 127 117",
  },
  "hat-alpine-2": {
    box: [-75, -106, 141, 98], angle: .09,
    crown: "M-49 147 C-3 120 12 96 19 73 Q44 43 87 54 C95 65 95 89 132 121",
  },
  "hat-pith-2": {
    box: [-91, -120, 179, 102], angle: .05,
    crown: "M-40 154 C-7 126 10 96 19 75 Q50 52 81 66 C89 75 90 94 133 120",
  },
  "hat-beret-2": {
    box: [-83, -101, 151, 96], angle: .15,
    crown: "M-39 148 C-4 115 7 89 17 74 Q49 39 82 44 C93 51 94 80 132 104",
  },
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

export function sealOnLeft(appearance: AgentAppearance) {
  if (!appearance.accessory.length) return false;
  const { tailoring } = resolveAppearanceLayers(appearance);
  return tailoring.lapel[0]![0] > tailoring.cx;
}

function styleLayer(cut: Gear, cap: { raised: boolean } | null, earrings: boolean) {
  if (cut.design === "bare") return null;
  const fit = required(cuts, cut.design);
  const shape = (cap?.raised ? fit.updo?.pinned : cap && fit.underHat) ?? fit;
  const tucked = earrings ? shape.behindEar : undefined;
  const { art, box, seat, trim } = tucked ?? shape;
  return {
    ...layer("atelier/hair-" + (art ?? cut.design)),
    beardTone: fit.beardTone,
    earVisible: !shape.coversEar || !!tucked,
    nape: tucked || shape.bun ? "tucked" : fit.drape || art ? "loose" : "short",
    fall: fit.fall,
    feather: fit.feather,
    box, seat, trim,
  };
}
function shavedTemples(hair?: Gear) {
  return hair?.design === "bare" || hair?.design === "crest";
}
function hatArt(item: Gear, hair?: Gear, face?: (typeof heads)[Person]) {
  const fit = required(hats, item.id);
  const plate = layer(fit.art ?? (item.finish ? item.id : item.design));
  const cut = hair && cuts[hair.design];
  const snug = shavedTemples(hair);
  const updo = fit.perched && cut?.updo;
  const raised = !!updo;
  const [x, y, w, h] = (raised && fit.perched) || (snug && fit.snug) || fit.box;
  const drop = updo?.drop ?? 0;
  const ease = raised ? 0 : cut?.ease ?? 0;
  const scale = snug && !fit.snug ? .94 : 1;
  const dx = face ? (face.temple - 45) * .4 : 0;
  const dy = face ? (52 - face.crown) * .35 : 0;
  const box: Box = [
    x * scale + dx - ease,
    y * scale + dy + drop + (snug && !fit.snug ? 2 : 0) - ease * .75,
    w * scale + ease * 1.5, h * scale,
  ];
  const angle = fit.angle - (snug ? fit.snug ? .09 : .045 : 0);
  return { ...plate, ...fit, box, angle, raised };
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
function facialHair({ design }: Gear, tone?: BeardTone, shaved = false) {
  const color = tone?.chops;
  const chops = () => ({
    ...layer("atelier/beard-chops" + (color ? "-" + color : "")),
    filter: color ? undefined : tone?.filter,
  });
  return {
    ...(design === "chops" ? chops() : { ...layer("atelier/beard-" + design), filter: tone?.filter }),
    design, shaved,
    temple: design === "boxed" || design === "braid" ? chops() : null,
  };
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
  const cap = hat && hatArt(hat, hair, heads[a.baseId]);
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
    beard: beard && facialHair(beard, style?.beardTone, shavedTemples(hair)),
    earrings: earrings && detailArt(earrings),
    mouth: mouth && detailArt(mouth),
    mark: piece("mark"),
  };
}

export function appearanceLayerSpecs(a: AgentAppearance) {
  const { head, hair, body, cap, pins, beard, earrings, mouth } = resolveAppearanceLayers(a);
  return [head, hair, body, cap, ...pins, beard, beard?.temple, earrings, mouth].filter((s) => s != null);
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
        for (const cap of [null, { raised: false }, { raised: true }]) {
          styleLayer(item, cap, false);
          if (item.frame === "female") styleLayer(item, cap, true);
        }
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
