import { pack } from "./content/pack";
import {
  AFFILIATIONS,
  PASSPORT_COLORS,
  REGIONS,
  type Affiliation,
  type CityId,
  type PassportColor,
  type OccupationId,
  type PlayerId,
  type RegionId,
} from "./ids";
import type { Campaign } from "./state";

export function defaultAliasEntries(
  affiliation: Affiliation,
  signed: Partial<Record<PassportColor, { name: string; occupation: OccupationId }>> = {},
): Record<PassportColor, { name: string; occupation: OccupationId }> {
  const occs = pack.occupations.filter((o) => o.affiliation === affiliation).map((o) => o.id);
  const codenames: Record<Affiliation, readonly string[]> = {
    allied: ["Dr. Carter", "Dr. Bennett", "Dr. Mercer", "Dr. Hayes"],
    neutral: ["Alex Novak", "Sasha Lind", "Robin Cruz", "Morgan Sato"],
    soviet: ["Viktor Orlov", "Elena Morozova", "Dmitri Volkov", "Nadia Petrova"],
  };
  for (const [key, entry] of Object.entries(signed)) {
    const index = PASSPORT_COLORS.indexOf(key as PassportColor);
    const other = occs.indexOf(entry.occupation);
    occs[other] = occs[index]!;
    occs[index] = entry.occupation;
  }
  return Object.fromEntries(
    PASSPORT_COLORS.map((color, idx) => [
      color,
      signed[color] ?? { name: codenames[affiliation][idx]!, occupation: occs[idx]! },
    ]),
  ) as Record<PassportColor, { name: string; occupation: OccupationId }>;
}

export const people = {
  marcel: { frame: "male", cuts: ["Side part", "Crop", "Quiff"] },
  simone: { frame: "female", cuts: ["Marcel waves", "Curls", "Bob"] },
  vera: { frame: "female", cuts: ["Pompadour", "Crop"] },
  ellis: { frame: "male", cuts: ["Waves", "Close crop", "High curl"] },
  june: { frame: "female", cuts: ["Natural", "Hollywood", "Chignon"] },
  ken: { frame: "male", cuts: ["Side part", "Crop", "Quiff"] },
  sylvie: { frame: "female", cuts: ["French twist", "Pixie", "Waves"] },
  otto: { frame: "male", cuts: ["Side part", "Crop", "Quiff"] },
} as const;

export type Person = keyof typeof people;
export const peopleIds = Object.keys(people) as Person[];
export type BodyFrame = (typeof people)[Person]["frame"];
export const gearSlots = ["wardrobe", "hat", "eyewear", "accessory", "facialHair"] as const;
export type GearSlot = (typeof gearSlots)[number];
export type Gear = {
  id: string;
  label: string;
  slot: GearSlot;
  design: string;
  finish: number;
  frame?: BodyFrame;
};
export type Booklet = { color: PassportColor; affiliation: Affiliation };
export type AgentAppearance = Record<GearSlot, string> & { baseId: Person; hair: number };
type Disguise = Omit<AgentAppearance, "baseId">;
export type EntryStamp = { city: CityId; month: number; attempt: 1 | 2 };
type Book = { stamps: EntryStamp[]; look: Disguise };
type Operative = { person: Person; fixed: boolean; books: Record<Affiliation, Book> };
type Section = { affiliation: Affiliation; region: RegionId | "world" };
export type Wardrobe = {
  operatives: Record<PassportColor, Operative>;
  sharedSections: (Section & { colors: PassportColor[] })[];
  seen: { viewer: PlayerId; items: string[] }[];
};

function gear(slot: GearSlot, design: string, label: string, finish = 0, frame?: BodyFrame): Gear {
  return {
    id: `${slot}-${design}-${finish}`,
    label,
    slot,
    design,
    finish,
    ...(frame && { frame }),
  };
}

export const starterGear = [
  gear("wardrobe", "flight", "Aviator"),
  gear("wardrobe", "wool", "Greatcoat"),
  gear("wardrobe", "trench", "Macintosh"),
  gear("wardrobe", "sailor", "Marinière"),
  gear("hat", "fedora", "Fedora"),
  gear("hat", "beret", "Beret"),
  gear("hat", "flat", "Newsboy"),
  gear("hat", "pillbox", "Pillbox", 0, "female"),
  gear("eyewear", "horn", "Horn rims"),
  gear("eyewear", "round", "Wire rims"),
  gear("eyewear", "pilot", "Sun visor"),
  gear("eyewear", "cat", "Cat eyes"),
  gear("accessory", "swallow", "Swallow"),
  gear("accessory", "rose", "Rose"),
  gear("accessory", "plane", "Clipper"),
  gear("facialHair", "pencil", "Pencil", 0, "male"),
  gear("facialHair", "chevron", "Chevron", 0, "male"),
  gear("facialHair", "handlebar", "Handlebar", 0, "male"),
  gear("facialHair", "goatee", "Van Dyke", 0, "male"),
];

// Design and finish form the saved ID. Each row pairs the two regional editions of that ID.
const hats = [
  ["mariner", "Boston skipper", "Alexandria"],
  ["bowler", "Cascades", "Malachite fila"],
  ["panama", "Key Largo", "Coral twist"],
  ["fur", "Québec fox", "Indigo kufi"],
  ["alpine", "Smoky Ridge", "Fez"],
  ["leather", "Motor City", "Savanna"],
  ["pith", "Riverboat", "Tsavo"],
  ["ski", "Aspen", "Sand dunes"],
  ["trilby", "Blue Note", "Kente band"],
  ["fedora", "Santa Fe", "Fulani straw"],
  ["beret", "Maple leaf", "Wax print"],
  ["flat", "Brooklyn", "Cowrie"],
] as const;
const pins = [
  ["compass", "Toucan", "Paper crane"],
  ["yacht", "Jangada", "Jade koi"],
  ["tiger", "Jaguar", "Bengal tiger"],
  ["butterfly", "Blue morpho", "Sakura"],
  ["sun", "Inca sun", "Lacquer fan"],
  ["globe", "Tree frog", "Pearl dragon"],
  ["palm", "Flamingo", "Lotus"],
  ["wings", "Condor", "Elephant"],
  ["summit", "Patagonia", "Pagoda"],
  ["swallow", "Hummingbird", "Bamboo"],
  ["rose", "Orchid", "Lantern"],
  ["plane", "Llama", "Porcelain"],
] as const;
const lenses = [
  ["pilot", 1, "Le Mans", "Waikiki"],
  ["cat", 1, "Murano", "Sea fern"],
  ["round", 1, "Rose window", "Pearl diver"],
  ["horn", 1, "Alabaster", "Reef break"],
  ["square", 1, "Bauhaus", "Lava rock"],
  ["club", 1, "Vienna", "Lagoon"],
  ["pilot", 3, "Dolomites", "Coral bay"],
  ["cat", 3, "Cannes", "Frangipani"],
  ["round", 3, "Soho", "Black pearl"],
  ["horn", 3, "Vespa", "Kelp forest"],
  ["square", 3, "Rivoli", "Sunset surf"],
  ["club", 3, "Stockholm", "Outrigger"],
] as const;
const tailoring = [
  gear("wardrobe", "dinner", "Monte Carlo"),
  gear("wardrobe", "parka", "Chamonix"),
  gear("wardrobe", "captain", "Admiralty"),
  gear("wardrobe", "country", "Highlands"),
  gear("wardrobe", "velvet", "Cabaret"),
  gear("wardrobe", "tweed", "Savile Row"),
  gear("wardrobe", "moto", "Speedway"),
  gear("wardrobe", "flight", "Night flight", 1),
  gear("wardrobe", "trench", "Bordeaux", 1),
  gear("wardrobe", "parka", "Glacier", 1),
  gear("wardrobe", "wool", "Baltic", 1),
  gear("wardrobe", "velvet", "Opera", 1),
];

// Edition order is part of the save format. Changing it would move old unlocks to other booklets.
const editions = [
  "black-allied",
  "green-allied",
  "pink-allied",
  "white-allied",
  "black-neutral",
  "green-neutral",
  "pink-neutral",
  "white-neutral",
  "black-soviet",
  "green-soviet",
  "pink-soviet",
  "white-soviet",
];
const destinations = [...REGIONS, "world"] as const;
const sectionCities = new Map(
  destinations.map((region) => [
    region,
    pack.cities.filter((c) => region === "world" || c.region === region).map((c) => c.id),
  ] as const),
);
export const travelAwards = editions.flatMap((edition, index) => {
  const [color, affiliation] = edition.split("-") as [PassportColor, Affiliation];
  const [hat, north, africa] = hats[index]!;
  const [pin, south, asia] = pins[index]!;
  const [lens, finish, europe, pacific] = lenses[index]!;
  const pieces: Record<RegionId | "world", Gear> = {
    "north-america": gear("hat", hat, north, 1),
    "south-america": gear("accessory", pin, south, 1),
    europe: gear("eyewear", lens, europe, finish),
    africa: gear("hat", hat, africa, 2),
    asia: gear("accessory", pin, asia, 2),
    "pacific-rim": gear("eyewear", lens, pacific, finish + 1),
    world: tailoring[index]!,
  };
  return destinations.map((region) => ({
    color,
    affiliation,
    region,
    item: pieces[region],
    cities: sectionCities.get(region)!,
  }));
});
export const wardrobeCatalog = [...starterGear, ...travelAwards.map((a) => a.item)];
const byId = new Map(wardrobeCatalog.map((item) => [item.id, item]));
const awardById = new Map(travelAwards.map((award) => [award.item.id, award]));
export const booklets = PASSPORT_COLORS.flatMap((color) =>
  AFFILIATIONS.map((affiliation) => ({ color, affiliation })),
);
if (
  byId.size !== wardrobeCatalog.length ||
  booklets.some(
    (b) =>
      travelAwards.filter((a) => sameBook(a, b) && a.cities.length).length !== REGIONS.length + 1,
  )
)
  throw new Error("Duplicate gear or incomplete passport awards");

export function gearById(id: string) {
  const item = byId.get(id);
  if (!item) throw new Error(`Unknown wardrobe piece: ${id}`);
  return item;
}

export function sameBook(a: Booklet, b: Booklet) {
  return a.color === b.color && a.affiliation === b.affiliation;
}

export function bareLook(): Disguise {
  return {
    hair: 0,
    wardrobe: "none",
    hat: "none",
    eyewear: "none",
    accessory: "none",
    facialHair: "none",
  };
}
export function createWardrobe(): Wardrobe {
  const book = (): Book => ({ stamps: [], look: bareLook() });
  return {
    operatives: Object.fromEntries(
      PASSPORT_COLORS.map((color, i) => [
        color,
        {
          person: peopleIds[i]!,
          fixed: false,
          books: { allied: book(), neutral: book(), soviet: book() },
        },
      ]),
    ) as Wardrobe["operatives"],
    sharedSections: [],
    seen: [],
  };
}
export function booklet(w: Wardrobe, b: Booklet) {
  return w.operatives[b.color].books[b.affiliation];
}
export function appearanceFor(w: Wardrobe, b: Booklet): AgentAppearance {
  return { ...booklet(w, b).look, baseId: w.operatives[b.color].person };
}
export function earned(w: Wardrobe, award: Booklet & Section) {
  const stamps = booklet(w, award).stamps;
  const cities = sectionCities.get(award.region)!;
  return (
    stamps.length >= cities.length &&
    cities.every((city) => stamps.some((s) => s.city === city))
  );
}
function isShared(w: Wardrobe, { affiliation, region }: Section) {
  return w.sharedSections.some((s) => s.affiliation === affiliation && s.region === region);
}
export function awardUnlocked(w: Wardrobe, award: (typeof travelAwards)[number]) {
  return isShared(w, award) || earned(w, award);
}

// Keep the qualifying roster. A later change of seats must never revoke an outfit or add stamps.
export function recordSharedSections({ wardrobe, seating }: Pick<Campaign, "wardrobe" | "seating">) {
  if (seating.length !== 2 && seating.length !== 3) return;
  const colors = seating.flatMap((s) => (s.passport ? [s.passport] : []));
  if (new Set(colors).size !== seating.length) return;
  for (const affiliation of AFFILIATIONS) {
    for (const region of destinations) {
      if (isShared(wardrobe, { affiliation, region })) continue;
      if (colors.every((color) => earned(wardrobe, { color, affiliation, region }))) {
        wardrobe.sharedSections.push({ affiliation, region, colors });
      }
    }
  }
}

export function unlockedGear(w: Wardrobe) {
  return [...starterGear, ...travelAwards.filter((a) => awardUnlocked(w, a)).map((a) => a.item)];
}
export function unseenGear(w: Wardrobe, viewer: PlayerId) {
  const seen = w.seen.find((s) => s.viewer === viewer)?.items;
  return travelAwards
    .filter((a) => awardUnlocked(w, a) && !seen?.includes(a.item.id))
    .map((a) => a.item.id);
}
export function wornBy(w: Wardrobe, item: Gear) {
  return booklets.find((b) => booklet(w, b).look[item.slot] === item.id);
}

export type Fitting = Booklet & { slot: GearSlot | "hair" | "baseId"; value: string };
export function fittingRefusal(w: Wardrobe, change: Fitting): string | null {
  const { color, affiliation, slot, value } = change;
  if (
    !PASSPORT_COLORS.includes(color) ||
    !AFFILIATIONS.includes(affiliation) ||
    typeof value !== "string"
  ) {
    return "Invalid passport fitting";
  }
  const agent = w.operatives[color];
  const profile = people[agent.person];
  if (slot === "baseId") {
    if (!peopleIds.includes(value as Person)) return "Unknown operative";
    if (agent.fixed) return "This operative has signed their identity";
    if (PASSPORT_COLORS.some((c) => c !== color && w.operatives[c].person === value))
      return "Already assigned";
    const next = people[value as Person];
    for (const book of Object.values(agent.books)) {
      for (const category of gearSlots) {
        const id = book.look[category];
        if (id === "none") continue;
        const item = gearById(id);
        if (item.frame && item.frame !== next.frame) return `Return ${item.label} first`;
      }
    }
    return null;
  }
  if (slot === "hair")
    return profile.cuts.some((_, i) => String(i) === value) ? null : "Unavailable haircut";
  if (!gearSlots.includes(slot)) return "Invalid wardrobe slot";
  if (value === "none") return null;
  const item = byId.get(value);
  if (!item || item.slot !== slot) return "That piece does not fit this slot";
  if (item.frame && profile.frame !== item.frame) return "Incompatible frame";
  const award = awardById.get(value);
  if (award && !awardUnlocked(w, award)) return "Not yet earned";
  const wearer = wornBy(w, item);
  return wearer && !sameBook(wearer, change) ? "In use by another passport" : null;
}

export function applyFitting(w: Wardrobe, change: Fitting, mode: "forge" | "wardrobe") {
  const { slot, value } = change;
  const agent = w.operatives[change.color];
  const look = booklet(w, change).look;
  if (slot === "baseId") {
    if (agent.person !== value) {
      agent.person = value as Person;
      for (const b of Object.values(agent.books)) b.look.hair = 0;
    }
    if (mode === "wardrobe") agent.fixed = true;
  } else if (slot === "hair") look.hair = Number(value);
  else look[slot] = value;
}

export function markSeen(w: Wardrobe, viewer: PlayerId, items: string[]) {
  const seen = w.seen.find((s) => s.viewer === viewer);
  if (seen) seen.items.push(...items);
  else w.seen.push({ viewer, items: [...items] });
}

export function validateWardrobe(w: Wardrobe) {
  const invalid = (detail: string) => {
    throw new Error(`Invalid saved wardrobe: ${detail}`);
  };
  const peopleUsed = new Set<Person>();
  if (!Array.isArray(w.sharedSections)) invalid("shared sections");
  for (const color of PASSPORT_COLORS) {
    const op = w.operatives[color];
    if (
      !op ||
      !peopleIds.includes(op.person) ||
      peopleUsed.has(op.person) ||
      typeof op.fixed !== "boolean"
    )
      invalid(color);
    peopleUsed.add(op.person);
    for (const affiliation of AFFILIATIONS) {
      const { stamps, look } = op.books[affiliation];
      if (
        !Array.isArray(stamps) ||
        new Set(stamps.map((s) => s.city)).size !== stamps.length ||
        stamps.some(
          (s) =>
            !Object.hasOwn(pack.cityById, s.city) ||
            typeof s.city !== "string" ||
            !Number.isInteger(s.month) ||
            s.month < 1 ||
            s.month > 12 ||
            (s.attempt !== 1 && s.attempt !== 2),
        )
      )
        invalid("visa stamp");
      if (!Number.isInteger(look.hair) || !people[op.person].cuts[look.hair]) invalid("hair");
    }
  }
  const sections = new Set<string>();
  for (const { affiliation, region, colors } of w.sharedSections) {
    const key = `${affiliation}/${region}`;
    if (
      !AFFILIATIONS.includes(affiliation) ||
      !sectionCities.has(region) ||
      sections.has(key) ||
      !Array.isArray(colors) ||
      (colors.length !== 2 && colors.length !== 3) ||
      new Set(colors).size !== colors.length ||
      colors.some(
        (color) => !PASSPORT_COLORS.includes(color) || !earned(w, { color, affiliation, region }),
      )
    )
      invalid("shared section");
    sections.add(key);
  }
  for (const book of booklets) {
    const { look } = booklet(w, book);
    for (const slot of gearSlots) {
      const why = fittingRefusal(w, { ...book, slot, value: look[slot] });
      if (why) invalid(why);
    }
  }
  if (!Array.isArray(w.seen) || new Set(w.seen.map((s) => s.viewer)).size !== w.seen.length)
    invalid("viewers");
  const grants = new Set(travelAwards.filter((a) => awardUnlocked(w, a)).map((a) => a.item.id));
  for (const { viewer, items } of w.seen) {
    if (
      typeof viewer !== "string" ||
      !Array.isArray(items) ||
      new Set(items).size !== items.length ||
      items.some((id) => !grants.has(id))
    )
      invalid("receipts");
  }
}
