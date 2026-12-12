import {
  gearById,
  gearSlots,
  people,
  peopleIds,
  wardrobeCatalog,
  type AgentAppearance,
  type BodyFrame,
  type Gear,
  type Person,
} from "@repo/game";

export type { AgentAppearance };
const art = import.meta.glob<string>("./riviera/*.webp", { eager: true, import: "default" });
function layer(name: string) {
  const src = art[`./riviera/${name}.webp`];
  if (!src) throw new Error(`Missing fitted artwork: ${name}`);
  return { src };
}

// Near pupil, far pupil and upper lip in source pixels. Cuts share the same collar space.
type FaceFit = [number, number, number, number, number, number];
export const heads: Record<Person, FaceFit[]> = {
  marcel: [
    [158, 150, 237, 158, 208, 231],
    [147, 143, 227, 150, 196, 224],
    [162, 155, 241, 164, 215, 236],
  ],
  ellis: [
    [166, 146, 250, 158, 222, 240],
    [157, 140, 242, 150, 217, 234],
    [171, 157, 252, 167, 229, 251],
  ],
  ken: [
    [166, 151, 248, 168, 227, 248],
    [163, 146, 248, 163, 223, 241],
    [175, 162, 259, 178, 234, 258],
  ],
  otto: [
    [167, 159, 252, 172, 223, 256],
    [157, 151, 241, 166, 218, 248],
    [176, 168, 260, 181, 234, 265],
  ],
  simone: [
    [197, 170, 265, 174, 235, 223],
    [207, 166, 272, 170, 247, 221],
    [207, 166, 273, 171, 248, 222],
  ],
  vera: [
    [212, 161, 273, 165, 251, 227],
    [209, 161, 270, 165, 249, 227],
  ],
  june: [
    [231, 219, 345, 234, 324, 325],
    [297, 218, 407, 231, 389, 325],
    [271, 211, 382, 227, 355, 321],
  ],
  sylvie: [
    [264, 251, 375, 263, 355, 367],
    [253, 235, 361, 247, 342, 353],
    [309, 232, 422, 249, 404, 349],
  ],
};

type Tailoring = [center: number, rim: number, radius: number, depth: number, pinX: number, pinY: number];

// Trace the inside of the front lip in source pixels. The back of the collar stays behind the neck.
function cut(fit: Tailoring, scale: number, clearance: number, lip: string, skin?: string) {
  return { fit, scale, clearance, lip, skin };
}

const coats: Record<BodyFrame, Record<string, ReturnType<typeof cut>>> = {
  male: {
    base: cut([182, 6, 30, 24, 111, 88], 1.1, 10, "M152 5 Q154 12 191 30 Q211 19 212 8",
      "M79 355 Q84 340 98 333 L86 370 Z M309 338 Q318 349 309 359Z"),
    flight: cut([162, 10, 33, 11, 92, 100], 1.08, 9, "M129 8 C133 20 192 30 195 13"),
    wool: cut([194, 12, 31, 28, 115, 104], 1.04, 11, "M163 9 Q166 21 200 40 Q225 29 225 15"),
    trench: cut([206, 22, 30, 29, 134, 110], 1.09, 9, "M176 22 Q179 32 220 51 Q233 45 236 28"),
    sailor: cut([234, 9, 38, 30, 147, 103], 0.97, 14, "M196 3 Q232 21 248 38 Q260 23 272 15",
      "M117 446 Q125 424 145 408 L124 458 Z M367 402 Q392 410 386 438Z"),
    dinner: cut([295, 13, 40, 25, 211, 121], 0.86, 17, "M255 9 Q258 18 311 37 Q332 23 335 17"),
    parka: cut([241, 17, 43, 56, 321, 109], 0.84, 10, "M198 13 Q211 21 240 29 L257 74 L273 31 Q287 29 284 20"),
    captain: cut([253, 16, 45, 17, 310, 101], 0.82, 10, "M208 9 Q214 17 266 31 Q294 26 298 16"),
    country: cut([249, 11, 38, 10, 163, 109], 0.86, 12, "M211 9 C218 22 282 27 287 12"),
    velvet: cut([299, 19, 40, 21, 221, 124], 0.86, 16, "M259 10 C258 24 295 26 317 40 Q338 28 339 19",
      "M190 455 Q196 430 211 420 L198 467 Z M450 404 Q467 414 461 437 Z"),
    tweed: cut([268, 16, 43, 16, 177, 121], 0.85, 17, "M225 10 Q246 27 276 32 Q305 32 311 23"),
    moto: cut([284, 18, 43, 16, 352, 101], 0.83, 10, "M241 11 C244 22 311 46 327 26"),
    "flight-1": cut([283, 21, 42, 18, 215, 135], 0.86, 12, "M241 13 C245 29 313 51 325 30"),
    "trench-1": cut([242, 14, 40, 11, 180, 115], 0.87, 9, "M202 10 C209 23 279 31 282 18"),
    "parka-1": cut([246, 55, 39, 11, 164, 152], 0.89, 11, "M207 53 C224 68 279 71 285 60"),
    "wool-1": cut([275, 19, 37, 11, 188, 130], 0.9, 9, "M238 14 C242 28 308 37 312 21"),
    "velvet-1": cut([246, 32, 36, 11, 165, 108], 0.91, 12, "M210 29 C219 40 278 47 282 34"),
  },
  female: {
    base: cut([173, 7, 27, 30, 111, 93], 1.08, 15, "M146 6 Q146 16 173 38 Q199 16 200 6"),
    flight: cut([156, 11, 29, 11, 99, 104], 1.05, 13, "M127 9 C134 22 184 28 185 13"),
    wool: cut([208, 18, 31, 16, 143, 100], 1, 14, "M177 11 Q194 28 218 33 Q242 31 239 22"),
    trench: cut([197, 9, 30, 27, 253, 88], 1, 17, "M167 7 Q188 18 205 36 Q215 23 227 10"),
    sailor: cut([216, 8, 31, 30, 140, 109], 1, 17, "M185 7 Q204 23 216 37 L233 35 L247 7",
      "M74 365 Q87 333 109 347 L85 388 Z M306 345 Q327 328 344 362 L335 382 Z"),
    dinner: cut([275, 11, 30, 10, 358, 86], 0.91, 12, "M245 9 C249 18 302 26 305 13",
      "M103 249 Q131 236 169 213 L152 260 Z M376 249 Q405 205 410 179 L415 238 Q401 248 376 249"),
    parka: cut([225, 22, 39, 61, 306, 113], 0.8, 13, "M186 18 Q189 22 222 32 L240 82 L253 33 Q267 29 264 22"),
    captain: cut([226, 13, 40, 14, 287, 87], 0.8, 12, "M186 9 Q192 14 242 25 Q265 23 266 16"),
    country: cut([230, 14, 37, 10, 158, 103], 0.82, 14, "M193 10 Q205 19 243 23 Q268 21 267 15"),
    velvet: cut([301, 16, 37, 26, 223, 122], 0.84, 19, "M264 12 C265 23 296 18 314 42 Q318 30 338 21",
      "M181 451 Q189 425 214 419 L187 478Z M446 416 Q476 424 462 459Z"),
    tweed: cut([221, 16, 38, 12, 143, 124], 0.82, 18, "M183 12 Q203 31 243 27 Q257 25 259 17"),
    moto: cut([235, 17, 43, 14, 311, 104], 0.78, 12, "M192 12 C197 23 272 42 278 23"),
    "flight-1": cut([230, 17, 39, 12, 162, 132], 0.83, 13, "M191 12 C197 22 264 39 269 21"),
    "trench-1": cut([219, 16, 36, 14, 159, 121], 0.85, 12, "M183 11 C188 25 254 36 255 22"),
    "parka-1": cut([245, 39, 36, 12, 322, 134], 0.86, 11, "M209 37 C218 46 273 57 281 45"),
    "wool-1": cut([256, 20, 34, 11, 377, 129], 0.85, 12, "M222 15 C230 28 284 38 290 23"),
    "velvet-1": cut([322, 38, 38, 13, 420, 137], 0.84, 13, "M284 35 C290 45 354 58 360 45"),
  },
};

type HatFit = [width: number, height: number, x: number, bottom: number, tilt: number];
// Offsets are relative to the near eye. Brims use their own angle, independent of the eye line.
const hatFits: Record<string, HatFit> = {
  fedora: [183, 102, -6, 0, 0.15],
  beret: [151, 91, -11, -3, 0.18],
  flat: [162, 85, -8, -2, 0.14],
  pillbox: [177, 158, -11, 62, 0.12],
  "mariner-1": [162, 93, -4, -17, 0.08],
  "bowler-1": [176, 105, -9, -17, 0.12],
  "panama-1": [205, 112, -6, 7, 0.17],
  "fur-1": [151, 118, -13, 8, 0.11],
  "alpine-1": [184, 112, -6, -11, 0.08],
  "leather-1": [161, 98, -5, -12, 0.11],
  "pith-1": [187, 85, -7, -18, 0.06],
  "ski-1": [142, 115, -10, -6, 0.13],
  "trilby-1": [169, 92, -8, -14, 0.12],
  "fedora-1": [193, 103, -7, -13, 0.09],
  "beret-1": [152, 89, -9, -6, 0.15],
  "flat-1": [166, 93, -3, -13, 0.04],
  "mariner-2": [167, 86, -3, -19, 0.06],
  "bowler-2": [146, 98, -6, -12, 0.08],
  "panama-2": [146, 92, -10, -5, 0.13],
  "fur-2": [144, 85, -10, -13, 0.1],
  "alpine-2": [127, 96, -10, -11, 0.15],
  "leather-2": [177, 89, -4, -15, 0.06],
  "pith-2": [180, 104, -7, -17, 0.14],
  "ski-2": [149, 95, -10, -6, 0.17],
  "trilby-2": [168, 86, -8, -17, 0.09],
  "fedora-2": [193, 109, -6, -15, 0.09],
  "beret-2": [152, 101, -9, 2, 0.16],
  "flat-2": [153, 92, -9, -12, 0.14],
};

function style(item: Gear) {
  return item.finish ? `${item.design}-${item.finish}` : item.design;
}
function hatArt(hat: Gear) {
  const fit = hatFits[style(hat)];
  if (!fit) throw new Error(`Missing hat fit: ${hat.id}`);
  return { ...layer(hat.finish ? hat.id : hat.design), fit };
}
function pinArt(pin: Gear) {
  return layer(pin.finish ? pin.id : "pin-" + pin.design);
}

export function resolveAppearanceLayers(a: AgentAppearance) {
  const profile = people[a.baseId];
  const face = heads[a.baseId][a.hair];
  if (!face) throw new Error(`Missing facial fit for ${a.baseId} / ${a.hair}`);
  function piece(slot: (typeof gearSlots)[number]) {
    if (a[slot] === "none") return null;
    const item = gearById(a[slot]);
    if (slot !== item.slot || (item.frame && item.frame !== profile.frame))
      throw new Error(`Invalid fitting: ${item.id} on ${a.baseId}`);
    return item;
  }
  const garment = piece("wardrobe");
  const cut = garment ? style(garment) : "base";
  const tailoring = coats[profile.frame][cut];
  if (!tailoring) throw new Error(`No ${profile.frame} fit for ${cut}`);
  const hat = piece("hat");
  const pin = piece("accessory");
  return {
    face,
    fit: tailoring.fit,
    tailoring,
    frame: profile.frame,
    hair: layer(a.baseId + a.hair),
    body: layer(profile.frame + "-" + cut),
    garment,
    hat,
    cap: hat && hatArt(hat),
    pin,
    brooch: pin && pinArt(pin),
    glasses: piece("eyewear"),
    beard: piece("facialHair"),
  };
}

export function appearanceLayerSpecs(a: AgentAppearance) {
  const { hair, body, cap, brooch } = resolveAppearanceLayers(a);
  return [hair, body, ...(cap ? [cap] : []), ...(brooch ? [brooch] : [])];
}

export function summarizeAppearance(a: AgentAppearance) {
  return [
    people[a.baseId].cuts[a.hair],
    ...gearSlots.flatMap((s) => (a[s] === "none" ? [] : [gearById(a[s]).label])),
  ].join(" · ");
}

for (const id of peopleIds) {
  if (heads[id].length !== people[id].cuts.length) throw new Error(`Missing cut: ${id}`);
  heads[id].forEach((fit, i) => {
    layer(id + i);
    if (fit[2] <= fit[0] || fit[5] <= fit[1]) throw new Error(`Invalid facial anchors: ${id}`);
  });
}
for (const frame of ["female", "male"] as const) {
  for (const cut of [
    "base",
    ...wardrobeCatalog
      .filter((g) => g.slot === "wardrobe" && (!g.frame || g.frame === frame))
      .map(style),
  ]) {
    layer(frame + "-" + cut);
    if (!coats[frame][cut]) throw new Error(`Missing collar: ${frame} ${cut}`);
  }
}
// The original design-only API measures the first edition from the collar, with the eye at (10, -87) or (10, -82).
export const millinery: Record<string, [number, number, number, number]> = {};
for (const g of wardrobeCatalog) {
  if (g.slot === "hat") {
    const [width, height, x, y] = hatArt(g).fit;
    millinery[g.design] ??= [width, height, x + 10, y - (g.frame === "female" ? 82 : 87)];
  }
  if (g.slot === "accessory") pinArt(g);
}
