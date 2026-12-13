import {
  availableGear, fitsPerson, gearSlots, people, peopleIds, portraitOwner, sameBook, unlockedGear, wornBy,
  type Booklet, type Fitting, type FittingAccess, type Gear, type Person, type Wardrobe,
} from "@repo/game";

type Slot = Fitting["slot"];
export type Choice = Pick<Fitting, "slot" | "value"> & { face: Person; label: string; gear?: Gear; wearer?: Booklet };
const labels: Record<Slot, string> = {
  baseId: "Operative", hair: "Hairstyle", wardrobe: "Outfits", hat: "Hats",
  eyewear: "Eyewear", accessory: "Pins", facialHair: "Facial hair",
  earrings: "Earrings", mouth: "Props", mark: "Details",
};

export function assignmentLabel(item: Choice) {
  return item.slot === "baseId" ? "Assigned to" : "Worn by";
}

export function cabinetChoices(wardrobe: Wardrobe, book: Booklet, access: FittingAccess, offered?: ReadonlySet<string>) {
  const workbench = access === "preview";
  const person = wardrobe.operatives[book.color].person;
  const catalog = workbench ? availableGear(wardrobe, book, access) : unlockedGear(wardrobe).filter((item) => fitsPerson(person, item));
  const choices = new Map<Slot, Choice[]>();
  const portraits = workbench || !wardrobe.operatives[book.color].fixed ? peopleIds : [];
  choices.set("baseId", portraits.map(value => {
    const color = portraitOwner(wardrobe, value, access);
    const wearer = color && color !== book.color ? { color, affiliation: book.affiliation } : undefined;
    return { face: value, value, slot: "baseId", label: people[value].name, wearer };
  }));
  for (const slot of gearSlots) {
    const items: Choice[] = catalog.filter((g) => g.slot === slot)
      .map((gear) => {
        const owner = wornBy(wardrobe, gear);
        const wearer = owner && !sameBook(owner, book) ? owner : undefined;
        return { face: person, slot, value: gear.id, label: gear.label, gear, wearer };
      })
      .filter((choice) => workbench || !choice.wearer || offered?.has(choice.value));
    if (slot === "wardrobe") items.unshift({ face: person, slot, value: "none", label: "Day suit" });
    choices.set(slot, items);
  }
  return choices;
}

export function cabinet(wardrobe: Wardrobe, book: Booklet, access: FittingAccess, offered?: ReadonlySet<string>) {
  const choices = cabinetChoices(wardrobe, book, access, offered);

  function tray(slot: Slot) {
    const items = choices.get(slot)!;
    const label = labels[slot];
    const lines = Math.max(1, Math.ceil(items.length / (slot === "hair" ? 11 : 20)));
    return { slot, label, items, lines, cols: Math.ceil(items.length / lines) };
  }
  type Tray = ReturnType<typeof tray>;
  const rows: Tray[][] = [];
  function row(...trays: Tray[]) {
    const visible = trays.filter((section) => section.items.length);
    if (visible.length) rows.push(visible);
  }
  function fits(...slots: Slot[]) {
    return slots.reduce((n, slot) => n + choices.get(slot)!.length, 0) <= 11;
  }

  row(tray("baseId"));
  const grooming = choices.get("earrings")!.length ? "earrings" : "facialHair";
  if (access === "preview") {
    row(tray("hair"));
    row(tray("wardrobe"));
    row(tray("hat"), tray("eyewear"));
    row(tray(grooming), tray("mouth"));
    row(tray("accessory"), tray("mark"));
  } else {
    const short = fits("hair", grooming);
    const paired = fits("hat", "eyewear");
    if (short) row(tray("hair"), tray(grooming));
    else row(tray("hair"));
    row(tray("wardrobe"));
    if (paired) row(tray("hat"), tray("eyewear"));
    else row(tray("hat"));
    if (!paired && !short) row(tray("eyewear"), tray(grooming));
    else if (!paired) row(tray("eyewear"));
    else if (!short) row(tray(grooming));
    if (fits("mouth", "accessory", "mark")) row(tray("mouth"), tray("accessory"), tray("mark"));
    else {
      row(tray("mouth"));
      row(tray("accessory"), tray("mark"));
    }

    for (let i = rows.length - 1; i > 0; i--) {
      const above = rows[i - 1]!;
      const below = rows[i]!;
      if (above[0]!.slot === "baseId") continue;
      if (columns(above) > 2 && columns(below) > 2) continue;
      if (columns(above) + columns(below) <= 11 && above.length + below.length <= 4) {
        above.push(...below);
        rows.splice(i, 1);
      }
    }
  }

  function columns(sections: Tray[]) {
    return sections.reduce((n, section) => n + section.cols, 0);
  }
  return rows.map((sections) => ({
    sections,
    lines: Math.max(...sections.map((s) => s.lines)),
  }));
}
