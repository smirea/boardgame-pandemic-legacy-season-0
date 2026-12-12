import { pack } from "./content/pack";
import {
  AFFILIATIONS,
  PASSPORT_COLORS,
  REGIONS,
  type Affiliation,
  type PassportColor,
  type RegionId,
} from "./ids";

export const people = {
  marcel: { name: "Jack", frame: "male", cut: "part" },
  helen: { name: "Helen", frame: "female", cut: "twist" },
  grant: { name: "Grant", frame: "male", cut: "crew" },
  walter: { name: "Walter", frame: "male", cut: "comb" },
  simone: { name: "Simone", frame: "female", cut: "ginger" },
  frank: { name: "Frank", frame: "male", cut: "ducktail" },
  otto: { name: "Otto", frame: "male", cut: "silver" },
  sylvie: { name: "Sylvie", frame: "female", cut: "champagne" },
  ellis: { name: "Ellis", frame: "male", cut: "coils" },
  june: { name: "June", frame: "female", cut: "crop" },
  ken: { name: "Ken", frame: "male", cut: "bare" },
  vera: { name: "Vera", frame: "female", cut: "pixie" },
} as const;

export type Person = keyof typeof people;
export const peopleIds = Object.keys(people) as Person[];
export type BodyFrame = (typeof people)[Person]["frame"];
export const gearSlots = [
  "hair", "wardrobe", "hat", "eyewear", "facialHair", "earrings", "mouth", "mark", "accessory",
] as const;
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

function gear(slot: GearSlot, design: string, label: string, finish = 0, frame?: BodyFrame): Gear {
  return { id: `${slot}-${design}-${finish}`, label, slot, design, finish, ...(frame && { frame }) };
}
const barber = (design: string, name: string) => gear("hair", design, name, 0, "male");
const salon = (design: string, name: string) => gear("hair", design, name, 0, "female");
const beard = (design: string, name: string) => gear("facialHair", design, name, 0, "male");
const jewels = (design: string, name: string) => gear("earrings", design, name, 0, "female");

export const starterGear = [
  barber("part", "Side part"),
  barber("crew", "Crew cut"),
  barber("comb", "Comb-over"),
  barber("ducktail", "Ducktail"),
  barber("coils", "Close coils"),
  barber("silver", "Silver wave"),
  barber("bare", "Shaved"),
  salon("ginger", "Marcel waves"),
  salon("twist", "French twist"),
  salon("crop", "Short curls"),
  salon("champagne", "Champagne bob"),
  salon("pixie", "Pixie"),
  gear("wardrobe", "flight", "Aviator"),
  gear("wardrobe", "wool", "Greatcoat"),
  gear("wardrobe", "trench", "Macintosh"),
  gear("wardrobe", "sailor", "Marinière"),
  gear("hat", "fedora", "Fedora", 0, "male"),
  gear("hat", "flat", "Newsboy", 0, "male"),
  gear("hat", "boater", "Boater", 0, "male"),
  gear("hat", "beret", "Beret", 0, "female"),
  gear("hat", "pillbox", "Pillbox", 0, "female"),
  gear("hat", "picture", "Picture hat", 0, "female"),
  gear("eyewear", "horn", "Horn rims"),
  gear("eyewear", "round", "Wire rims"),
  gear("eyewear", "pilot", "Aviators"),
  gear("eyewear", "cat", "Cat eyes"),
  gear("accessory", "swallow", "Swallow"),
  gear("accessory", "rose", "Rose"),
  gear("accessory", "plane", "Clipper"),
  beard("pencil", "Pencil"),
  beard("chevron", "Chevron"),
  beard("handlebar", "Handlebar"),
  beard("goatee", "Van Dyke"),
  jewels("pearl", "Pearl drops"),
  jewels("hoop", "Gold hoops"),
  gear("mouth", "gum", "Bubblegum"),
];

// Within each affiliation the editions belong to Black, Green, Pink and White in that order.
const editions = AFFILIATIONS.flatMap((affiliation) =>
  PASSPORT_COLORS.map((color) => ({ color, affiliation })),
);
const rewards: Record<RegionId | "world", Gear[]> = {
  "north-america": [
    gear("hat", "mariner", "Boston skipper", 1, "male"),
    gear("hat", "bowler", "Cascades", 1, "male"),
    gear("hat", "panama", "Key Largo", 1, "female"),
    gear("hat", "fur", "Québec fox", 1, "female"),
    barber("flat", "Flat top"),
    gear("hat", "cocktail", "Emerald veil", 1, "female"),
    barber("pomp", "Rockabilly"),
    gear("hat", "ski", "Aspen", 1, "female"),
    salon("beehive", "Beehive"),
    gear("hat", "fedora", "Santa Fe", 1, "male"),
    salon("pony", "Ponytail"),
    gear("hat", "flat", "Brooklyn", 1, "male"),
  ],
  "south-america": [
    gear("mouth", "cigar", "Cigar"),
    salon("beach", "Ipanema"),
    gear("mark", "kiss", "Lipstick kiss"),
    gear("accessory", "butterfly", "Blue morpho", 1),
    gear("accessory", "sun", "Inca sun", 1),
    barber("curls", "Ringlets"),
    gear("mouth", "rose", "Tango rose"),
    salon("braid", "Ribbon braid"),
    beard("walrus", "Walrus"),
    jewels("target", "Mod discs"),
    barber("shag", "The bohemian"),
    gear("mark", "plaster", "Plaster"),
  ],
  europe: [
    gear("mouth", "holder", "Ivory holder"),
    jewels("chandelier", "Chandeliers"),
    gear("eyewear", "round", "Rose window", 1),
    barber("mop", "Mop top"),
    gear("eyewear", "square", "Bauhaus", 1),
    salon("siren", "Screen siren"),
    beard("chops", "Sideburns"),
    gear("eyewear", "cat", "Cannes", 3),
    barber("court", "Barrister"),
    jewels("onyx", "Black onyx"),
    salon("tiara", "Coronation"),
    beard("boxed", "Boxed beard"),
  ],
  africa: [
    barber("crest", "Paratrooper"),
    salon("scarf", "Silk kerchief"),
    barber("afro", "Afro"),
    jewels("moon", "Crescent"),
    gear("hat", "alpine", "Fez", 2, "male"),
    gear("mouth", "match", "Matchstick"),
    gear("hat", "pith", "Tsavo", 2, "male"),
    gear("hat", "cloche", "Casablanca", 1, "female"),
    jewels("star", "Sapphire sun"),
    salon("crown", "Crown braid"),
    gear("hat", "beret", "Wax print", 2, "female"),
    barber("streak", "Silver fox"),
  ],
  asia: [
    gear("accessory", "compass", "Paper crane", 2),
    jewels("jade", "Jade drops"),
    barber("knot", "Topknot"),
    salon("chignon", "Chignon"),
    beard("droop", "Long whiskers"),
    gear("accessory", "globe", "Pearl dragon", 2),
    jewels("tassel", "Silk tassels"),
    gear("mouth", "wheat", "Wheat straw"),
    salon("bob", "Pageboy"),
    beard("braid", "Braided beard"),
    salon("hime", "Kanzashi"),
    jewels("sakura", "Sakura"),
  ],
  "pacific-rim": [
    barber("surfer", "Surfer"),
    gear("mark", "anchor", "Anchor tattoo"),
    salon("flip", "Bouffant flip"),
    barber("wave", "Forelock"),
    gear("mouth", "pipe", "Briar pipe"),
    salon("hollywood", "Platinum curls"),
    gear("mark", "scar", "Cheek scar"),
    salon("mod", "Five-point cut"),
    gear("mouth", "lolly", "Cherry pop"),
    barber("locs", "Gold-bound locs"),
    salon("rolls", "Victory rolls"),
    gear("mark", "spot", "Beauty spot"),
  ],
  world: [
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
  ],
};

export const destinations = [...REGIONS, "world"] as const;
export const sectionCities = new Map(
  destinations.map((region) => [
    region,
    pack.cities.filter((c) => region === "world" || c.region === region).map((c) => c.id),
  ] as const),
);
for (const region of destinations) {
  if (rewards[region].length !== editions.length || !sectionCities.get(region)!.length)
    throw new Error(`Incomplete passport awards for ${region}`);
}
export const travelAwards = editions.flatMap((book, index) =>
  destinations.map((region) => ({
    ...book, region, item: rewards[region][index]!, cities: sectionCities.get(region)!,
  })),
);
export const wardrobeCatalog = [...starterGear, ...travelAwards.map((a) => a.item)];
export const byId = new Map(wardrobeCatalog.map((item) => [item.id, item]));
export const awardById = new Map(travelAwards.map((award) => [award.item.id, award]));
for (const item of wardrobeCatalog) {
  if ((item.slot === "hair" || item.slot === "hat") && !item.frame)
    throw new Error(`Missing fitted collection for ${item.id}`);
  if ((item.slot === "facialHair" && item.frame !== "male") || (item.slot === "earrings" && item.frame !== "female"))
    throw new Error(`Invalid fitted collection for ${item.id}`);
}
if (byId.size !== wardrobeCatalog.length) throw new Error("Duplicate wardrobe piece");

export function gearById(id: string) {
  const item = byId.get(id);
  if (!item) throw new Error(`Unknown wardrobe piece: ${id}`);
  return item;
}
export function fitsPerson(person: Person, item: Gear) {
  return !item.frame || item.frame === people[person].frame;
}
export function fittedPiece(person: Person, slot: GearSlot, id: string) {
  const item = gearById(id);
  if (item.slot !== slot || !fitsPerson(person, item))
    throw new Error(`Invalid fitting: ${id} in ${slot} on ${person}`);
  return item;
}
export function naturalHair(person: Person) {
  return fittedPiece(person, "hair", `hair-${people[person].cut}-0`).id;
}
for (const id of peopleIds) {
  if (awardById.has(naturalHair(id)))
    throw new Error(`Invalid default haircut for ${id}`);
}

// The old alternate cuts were indexed per face. Only starter styles can be
// substituted here because a saved cut never required a travel award.
const oldAlternates: Partial<Record<Person, readonly string[]>> = {
  marcel: ["crew", "ducktail"],
  simone: ["crop", "champagne"],
  vera: ["crop"],
  ellis: ["crew", "coils"],
  june: ["champagne", "twist"],
  ken: ["crew", "ducktail"],
  sylvie: ["pixie", "ginger"],
  otto: ["crew", "ducktail"],
};
export function legacyCut(person: Person, index: string) {
  if (index === "0") return naturalHair(person);
  if (index !== "1" && index !== "2") return;
  const cut = oldAlternates[person]?.[Number(index) - 1];
  if (cut) return fittedPiece(person, "hair", `hair-${cut}-0`).id;
}
