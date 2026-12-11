import {
  gearById,
  gearSlots,
  people,
  peopleIds,
  wardrobeCatalog,
  type AgentAppearance,
  type BodyFrame,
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

// Collar centre, rim height, half-width, depth of V, and lapel centre, all in garment pixels.
type Tailoring = [number, number, number, number, number, number];
const coats: Record<BodyFrame, Record<string, Tailoring>> = {
  male: {
    base: [181, 6, 30, 23, 115, 93],
    flight: [162, 7, 33, 11, 86, 105],
    wool: [192, 9, 32, 20, 115, 113],
    dinner: [202, 6, 31, 22, 135, 86],
    trench: [206, 22, 31, 29, 130, 105],
    parka: [225, 32, 33, 25, 288, 128],
    captain: [220, 6, 31, 23, 145, 98],
    country: [216, 8, 29, 20, 277, 112],
    velvet: [218, 8, 34, 14, 154, 109],
    tweed: [236, 8, 36, 24, 151, 115],
    moto: [229, 13, 35, 28, 306, 113],
    sailor: [236, 9, 32, 20, 160, 120],
  },
  female: {
    base: [173, 5, 29, 22, 114, 92],
    flight: [146, 5, 27, 12, 88, 111],
    wool: [206, 10, 31, 14, 130, 106],
    dinner: [190, 6, 28, 11, 125, 100],
    trench: [195, 6, 27, 19, 252, 100],
    parka: [197, 34, 31, 21, 126, 116],
    captain: [199, 9, 30, 59, 130, 98],
    country: [187, 8, 24, 15, 254, 110],
    velvet: [200, 7, 31, 12, 126, 106],
    tweed: [210, 7, 31, 31, 134, 104],
    moto: [201, 10, 32, 35, 267, 113],
    sailor: [220, 8, 30, 18, 140, 104],
  },
};

export const millinery: Record<string, [number, number, number, number]> = {
  fedora: [178, 91, -4, -91],
  beret: [146, 77, -5, -93],
  mariner: [164, 90, 1, -92],
  flat: [162, 74, -3, -91],
  bowler: [169, 95, -5, -92],
  panama: [183, 93, -4, -89],
  fur: [151, 94, -5, -95],
  alpine: [170, 98, -4, -92],
  leather: [164, 90, -2, -91],
  pith: [183, 95, -4, -90],
  ski: [141, 93, -5, -92],
  trilby: [170, 93, -5, -92],
  pillbox: [188, 170, 6, -17],
};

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
  const cut = garment?.design ?? "base";
  const fit = coats[profile.frame][cut];
  if (!fit) throw new Error(`No ${profile.frame} fit for ${cut}`);
  const hat = piece("hat");
  const pin = piece("accessory");
  return {
    face,
    fit,
    frame: profile.frame,
    hair: layer(a.baseId + a.hair),
    body: layer(profile.frame + "-" + cut),
    garment,
    hat,
    cap: hat && layer(hat.design),
    pin,
    brooch: pin && layer("pin-" + pin.design),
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
      .map((g) => g.design),
  ]) {
    layer(frame + "-" + cut);
    if (!coats[frame][cut]) throw new Error(`Missing collar: ${frame} ${cut}`);
  }
}
for (const g of wardrobeCatalog) {
  if (g.slot === "hat") {
    layer(g.design);
    if (!millinery[g.design]) throw new Error(`Missing hat fit: ${g.design}`);
  }
  if (g.slot === "accessory") layer("pin-" + g.design);
}
