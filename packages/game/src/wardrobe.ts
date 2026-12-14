import { pack } from "./content/pack";
import {
  AFFILIATIONS,
  REGIONS,
  PASSPORT_COLORS,
  type Affiliation,
  type CityId,
  type PassportColor,
  type OccupationId,
  type PlayerId,
  type RegionId,
  type SeatId,
} from "./ids";
import {
  awardById, byId, destinations, fitsPerson, fittedPiece, gearById, gearSlots, legacyCut, naturalHair, people, peopleIds,
  sectionCities, starterGear, travelAwards, wardrobeCatalog,
  type Booklet, type Gear, type GearSlot, type Person,
} from "./wardrobeCatalog";
export {
  awardById, fitsPerson, fittedPiece, gearById, gearSlots, people, peopleIds, starterGear, travelAwards, wardrobeCatalog,
  type BodyFrame, type Booklet, type Gear, type GearSlot, type Person,
} from "./wardrobeCatalog";
import type { Campaign, Decision } from "./state";

type Signatures = Extract<Decision, { t: "create-aliases" }>["signed"];

export function signatureRefusal(affiliation: Affiliation, name: string, occupation: OccupationId) {
  if (typeof name !== "string" || !name.trim() || name.length > 36) return "Enter an alias name of up to 36 characters";
  if (!pack.occupations.some(o => o.id === occupation && o.affiliation === affiliation)) return "Invalid occupation";
  return null;
}

export function signingStage(seating: Campaign["seating"], signed: Signatures) {
  if (PASSPORT_COLORS.every(color => signed?.[color])) return "ready";
  return seating.some(s => s.passport && !signed?.[s.passport]) ? "personal" : "reserve";
}

export function canPreparePassport(
  seating: Campaign["seating"], signed: Signatures, seat: SeatId, color: PassportColor,
): boolean {
  const wearer = seating.find(s => s.passport === color);
  if (wearer) return wearer.seat === seat;
  return signingStage(seating, signed) === "reserve";
}

export function defaultAliasEntries(
  affiliation: Affiliation,
  signed: Partial<Record<PassportColor, { name: string; occupation: OccupationId }>> = {},
  wardrobe?: Wardrobe,
): Record<PassportColor, { name: string; occupation: OccupationId }> {
  const occs = pack.occupations.filter((o) => o.affiliation === affiliation).map((o) => o.id);
  const codenames: Record<Affiliation, readonly string[]> = {
    allied: ["Dr. Carter", "Dr. Bennett", "Dr. Mercer", "Dr. Hayes"],
    neutral: ["Alex Novak", "Sasha Lind", "Robin Cruz", "Morgan Sato"],
    soviet: ["Viktor Orlov", "Elena Morozova", "Dmitri Volkov", "Nadia Petrova"],
  };
  const names = affiliation === "soviet" && wardrobe
    ? PASSPORT_COLORS.map((color, i) => {
        const frame = people[wardrobe.operatives[color].person].frame;
        return frame === "female"
          ? ["Vera Orlova", "Elena Morozova", "Irina Volkova", "Nadia Petrova"][i]!
          : ["Viktor Orlov", "Anton Morozov", "Dmitri Volkov", "Nikolai Petrov"][i]!;
      })
    : codenames[affiliation];
  for (const [key, entry] of Object.entries(signed)) {
    const index = PASSPORT_COLORS.indexOf(key as PassportColor);
    const other = occs.indexOf(entry.occupation);
    occs[other] = occs[index]!;
    occs[index] = entry.occupation;
  }
  return Object.fromEntries(
    PASSPORT_COLORS.map((color, idx) => [
      color,
      signed[color] ?? { name: names[idx]!, occupation: occs[idx]! },
    ]),
  ) as Record<PassportColor, { name: string; occupation: OccupationId }>;
}

type Disguise = Record<Exclude<GearSlot, "accessory">, string> & { accessory: string[] };
export type AgentAppearance = Disguise & { baseId: Person };
type DateOfEntry = { month: number; attempt: 1 | 2 };
export type EntryStamp = DateOfEntry & { city: CityId };
type Book = { stamps: EntryStamp[]; look: Disguise };
type Operative = { person: Person; fixed: boolean; books: Record<Affiliation, Book> };
type Section = { affiliation: Affiliation; region: RegionId | "world" };
type SharedSection = Section & {
  colors: PassportColor[];
  released: PassportColor[];
  date: DateOfEntry;
};
export type Wardrobe = {
  version: 2;
  operatives: Record<PassportColor, Operative>;
  sharedSections: SharedSection[];
  seen: { viewer: PlayerId; items: string[] }[];
};

export const booklets = PASSPORT_COLORS.flatMap((color) =>
  AFFILIATIONS.map((affiliation) => ({ color, affiliation })),
);
export function sameBook(a: Booklet, b: Booklet) {
  return a.color === b.color && a.affiliation === b.affiliation;
}

export function bareLook(person: Person = "marcel"): Disguise {
  return {
    hair: naturalHair(person),
    wardrobe: "none",
    hat: "none",
    eyewear: "none",
    accessory: [],
    facialHair: "none",
    earrings: "none",
    mouth: "none",
    mark: "none",
  };
}
export function createWardrobe(): Wardrobe {
  return {
    version: 2,
    operatives: Object.fromEntries(
      PASSPORT_COLORS.map((color, i) => {
        const person = peopleIds[i]!;
        const book = (): Book => ({ stamps: [], look: bareLook(person) });
        return [color, {
          person, fixed: false,
          books: { allied: book(), neutral: book(), soviet: book() },
        }];
      }),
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

function completion(w: Wardrobe, award: Booklet & Section) {
  const stamps = booklet(w, award).stamps;
  const cities = sectionCities.get(award.region)!;
  if (stamps.length < cities.length) return;
  let count = 0;
  for (const stamp of stamps) {
    if (award.region === "world" || pack.cityById[stamp.city].region === award.region) count++;
    if (count === cities.length) return stamp;
  }
}
export function earned(w: Wardrobe, award: Booklet & Section) {
  return !!completion(w, award);
}
export function doubleAgentProgress({ wardrobe, seating }: Pick<Campaign, "wardrobe" | "seating">) {
  const required = 2 * seating.length;
  let completed = 0;
  for (const book of booklets) {
    for (const region of REGIONS) {
      if (earned(wardrobe, { ...book, region })) completed++;
    }
  }
  return { completed, required, unlocked: required > 0 && completed >= required };
}

function shared(w: Wardrobe, { affiliation, region }: Section) {
  return w.sharedSections.find((s) => s.affiliation === affiliation && s.region === region);
}
export type TravelAward = (typeof travelAwards)[number];
export function awardUnlocked(w: Wardrobe, award: TravelAward) {
  return !!shared(w, award) || earned(w, award);
}

export function unlockedBy(w: Wardrobe, award: TravelAward) {
  const section = shared(w, award);
  if (section?.released.includes(award.color)) {
    const books = section.colors.map((color) => ({ color, affiliation: award.affiliation }));
    return { books, date: section.date };
  }
  const date = completion(w, award);
  if (date) return { books: [{ color: award.color, affiliation: award.affiliation }], date };
}

// The first release remains the source even if a spare booklet later fills its own register.
export function sharedRelease(w: Wardrobe, section: Section, colors: PassportColor[], date?: DateOfEntry) {
  const stamps = colors.map((color) => completion(w, { ...section, color }));
  if (!stamps.length || !stamps.every((s) => s !== undefined)) return;
  const { month, attempt } = date ?? stamps.reduce((a, b) =>
    a.month > b.month || (a.month === b.month && a.attempt > b.attempt) ? a : b,
  );
  return {
    affiliation: section.affiliation, region: section.region, colors,
    released: PASSPORT_COLORS.filter((color) => !earned(w, { ...section, color })),
    date: { month, attempt },
  };
}

export function recordSharedSections(
  campaign: Pick<Campaign, "wardrobe" | "seating"> & Partial<DateOfEntry>,
) {
  const { wardrobe, seating, month, attempt } = campaign;
  if (seating.length !== 2 && seating.length !== 3) return;
  const colors = seating.flatMap((s) => (s.passport ? [s.passport] : []));
  if (new Set(colors).size !== seating.length) return;
  for (const affiliation of AFFILIATIONS) {
    for (const region of destinations) {
      if (shared(wardrobe, { affiliation, region })) continue;
      const section = sharedRelease(wardrobe, { affiliation, region }, colors, month && attempt ? { month, attempt } : undefined);
      if (section) wardrobe.sharedSections.push(section);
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
export function isWearing(look: Disguise, item: Gear) {
  return item.slot === "accessory" ? look.accessory.includes(item.id) : look[item.slot] === item.id;
}
export type FittingAccess = "play" | "preview" | { unclaimed: PassportColor[] };

export function fittingAccess(seating: Campaign["seating"], decision: Decision | null): FittingAccess {
  if (decision?.t !== "create-aliases" || decision.affiliation !== "allied" ||
    signingStage(seating, decision.signed) !== "personal") return "play";
  return { unclaimed: PASSPORT_COLORS.filter(color =>
    !decision.signed?.[color] && !seating.some(s => s.passport === color)) };
}

export function portraitOwner(wardrobe: Wardrobe, person: string, access: FittingAccess = "play") {
  if (access === "preview") return;
  const owner = PASSPORT_COLORS.find(color => wardrobe.operatives[color].person === person);
  if (owner && !wardrobe.operatives[owner].fixed && typeof access === "object" && access.unclaimed.includes(owner)) return;
  return owner;
}

export function wornBy(w: Wardrobe, item: Gear) {
  if (item.slot === "hair" && !awardById.has(item.id)) return;
  return booklets.find((b) => isWearing(booklet(w, b).look, item));
}

export type Fitting = Booklet & { slot: GearSlot | "baseId"; value: string; remove?: boolean };
type Change = Pick<Fitting, "slot" | "value" | "remove">;

export function fittingRefusal(w: Wardrobe, change: Fitting, access: FittingAccess = "play"): string | null {
  const { color, affiliation, slot, value, remove } = change;
  if (
    !PASSPORT_COLORS.includes(color) ||
    !AFFILIATIONS.includes(affiliation) ||
    typeof value !== "string" ||
    (remove !== undefined && (slot !== "accessory" || typeof remove !== "boolean"))
  ) return "Invalid passport fitting";
  const agent = w.operatives[color];
  if (slot === "baseId") {
    if (!peopleIds.includes(value as Person)) return "Unknown operative";
    if (access === "preview") return null;
    if (agent.fixed) return "This operative has signed their identity";
    const holder = portraitOwner(w, value, access);
    if (holder && holder !== color) return "Already assigned";
    return null;
  }
  if (!gearSlots.includes(slot)) return "Invalid wardrobe slot";
  if (value === "none") return slot === "hair" ? "Choose a haircut" : null;
  if (slot === "hair" && legacyCut(agent.person, value)) return null;
  const item = byId.get(value);
  if (!item || item.slot !== slot) return "That piece does not fit this slot";
  if (!fitsPerson(agent.person, item)) return "That piece doesn't fit this operative";
  if (remove && !isWearing(booklet(w, change).look, item)) return "Not worn by this passport";
  if (access === "preview") return null;
  const award = awardById.get(value);
  if (award && !awardUnlocked(w, award)) return "Not yet earned";
  const wearer = wornBy(w, item);
  return wearer && !sameBook(wearer, change) ? "In use by another passport" : null;
}

export function availableGear(w: Wardrobe, book: Booklet, access: FittingAccess = "play") {
  const catalog = access === "preview" ? wardrobeCatalog : unlockedGear(w);
  return catalog.filter((item) =>
    !fittingRefusal(w, { ...book, slot: item.slot, value: item.id }, access),
  );
}

export function fittedLook(look: AgentAppearance, change: Change): AgentAppearance {
  const { slot } = change;
  const value = slot === "hair" ? legacyCut(look.baseId, change.value) ?? change.value : change.value;
  const next = { ...look };
  if (slot === "baseId") {
    const person = value as Person;
    if (!peopleIds.includes(person)) throw new Error(`Unknown operative: ${value}`);
    if (person === look.baseId) return next;
    next.baseId = person;
    if (look.hair === naturalHair(look.baseId)) next.hair = naturalHair(person);
    for (const key of gearSlots) {
      if (key === "accessory" || next[key] === "none") continue;
      if (!fitsPerson(person, gearById(next[key])))
        next[key] = key === "hair" ? naturalHair(person) : "none";
    }
    return next;
  }
  if (!gearSlots.includes(slot)) throw new Error(`Invalid wardrobe slot: ${slot}`);
  if (value !== "none" || slot === "hair") fittedPiece(look.baseId, slot, value);
  if (slot === "accessory") {
    if (value === "none") next.accessory = [];
    else if (change.remove) next.accessory = look.accessory.filter((pin) => pin !== value);
    else if (!look.accessory.includes(value)) next.accessory = [...look.accessory, value];
  } else next[slot] = value;
  return next;
}

export function applyFitting(w: Wardrobe, change: Fitting, mode: "forge" | "wardrobe" | "preview", viewer?: PlayerId) {
  const agent = w.operatives[change.color];
  if (change.slot === "baseId" && mode === "forge") {
    const reserve = portraitOwner(w, change.value);
    if (reserve && reserve !== change.color) {
      fitOperative(w.operatives[reserve], { ...change, value: agent.person });
    }
  }
  fitOperative(agent, change);
  if (change.slot === "baseId" && mode === "wardrobe") agent.fixed = true;
  if (mode !== "preview" && viewer) markWornSeen(w, viewer, change);
}

export function markWornSeen(w: Wardrobe, viewer: PlayerId, change: Fitting) {
  if (!change.remove && awardById.has(change.value) &&
      unseenGear(w, viewer).includes(change.value)) markSeen(w, viewer, [change.value]);
}

function fitOperative(agent: Operative, change: Fitting) {
  const affiliations = change.slot === "baseId" ? AFFILIATIONS : [change.affiliation];
  for (const affiliation of affiliations) {
    const book = agent.books[affiliation];
    const { baseId: _baseId, ...look } = fittedLook({ ...book.look, baseId: agent.person }, change);
    book.look = look;
  }
  if (change.slot === "baseId") agent.person = change.value as Person;
}

export function markSeen(w: Wardrobe, viewer: PlayerId, items: string[]) {
  const seen = w.seen.find((s) => s.viewer === viewer);
  if (seen) seen.items.push(...items);
  else w.seen.push({ viewer, items: [...items] });
}

export function validateWardrobe(w: Wardrobe) {
  const invalid = (detail: string): never => {
    throw new Error(`Invalid saved wardrobe: ${detail}`);
  };
  const validDate = (date: DateOfEntry) => Number.isInteger(date.month) &&
    date.month >= 1 && date.month <= 12 && (date.attempt === 1 || date.attempt === 2);
  const peopleUsed = new Set<Person>();
  if (w.version !== 2 || !Array.isArray(w.sharedSections)) invalid("format");
  for (const color of PASSPORT_COLORS) {
    const op = w.operatives[color];
    if (!op || !peopleIds.includes(op.person) || peopleUsed.has(op.person) || typeof op.fixed !== "boolean")
      invalid(color);
    peopleUsed.add(op.person);
    for (const affiliation of AFFILIATIONS) {
      const { stamps, look } = op.books[affiliation];
      if (
        !Array.isArray(stamps) ||
        new Set(stamps.map((s) => s.city)).size !== stamps.length ||
        stamps.some((s) => typeof s.city !== "string" || !Object.hasOwn(pack.cityById, s.city) || !validDate(s))
      ) invalid("visa stamp");
      if (!Array.isArray(look.accessory) || new Set(look.accessory).size !== look.accessory.length ||
        look.accessory.includes("none") || !byId.has(look.hair)) invalid("fittings");
    }
  }
  const sections = new Set<string>();
  for (const { affiliation, region, colors, date, released } of w.sharedSections) {
    const key = `${affiliation}/${region}`;
    if (
      !AFFILIATIONS.includes(affiliation) || !sectionCities.has(region) || sections.has(key) ||
      !Array.isArray(colors) || (colors.length !== 2 && colors.length !== 3) ||
      new Set(colors).size !== colors.length ||
      colors.some((color) => !PASSPORT_COLORS.includes(color) || !earned(w, { color, affiliation, region })) ||
      !date || !validDate(date) || !Array.isArray(released) || new Set(released).size !== released.length ||
      released.some((color) => !PASSPORT_COLORS.includes(color) || colors.includes(color)) ||
      PASSPORT_COLORS.some((color) => !released.includes(color) && !earned(w, { color, affiliation, region }))
    ) invalid("shared section");
    sections.add(key);
  }
  for (const book of booklets) {
    const { look } = booklet(w, book);
    for (const slot of gearSlots) {
      for (const value of slot === "accessory" ? look.accessory : [look[slot]]) {
        const why = fittingRefusal(w, { ...book, slot, value });
        if (why) invalid(why);
      }
    }
  }
  if (!Array.isArray(w.seen) || new Set(w.seen.map((s) => s.viewer)).size !== w.seen.length)
    invalid("viewers");
  const grants = new Set(travelAwards.filter((a) => awardUnlocked(w, a)).map((a) => a.item.id));
  for (const { viewer, items } of w.seen) {
    if (
      typeof viewer !== "string" || !Array.isArray(items) || new Set(items).size !== items.length ||
      items.some((id) => !grants.has(id))
    ) invalid("receipts");
  }
}
