import { AFFILIATIONS, PASSPORT_COLORS } from "./ids";
import { byId, legacyCut, people, travelAwards, type GearSlot, type Person } from "./wardrobeCatalog";
import { bareLook, booklet, booklets, sharedRelease, type Wardrobe } from "./wardrobe";
import type { GameRecording, RecordedStep } from "./record";

// The first wardrobe assigned two destinations to every hat, pin and frame. Receipts
// follow the same booklet and region. Discontinued items leave their old slot empty.
const hats = ["mariner", "bowler", "panama", "fur", "alpine", "leather", "pith", "ski", "trilby", "fedora", "beret", "flat"];
const pins = ["compass", "yacht", "tiger", "butterfly", "sun", "globe", "palm", "wings", "summit", "swallow", "rose", "plane"];
const frames = ["pilot", "cat", "round", "horn", "square", "club"];
const previous = new Map<string, string>();
for (const { color, affiliation, region, item } of travelAwards) {
  const i = AFFILIATIONS.indexOf(affiliation) * PASSPORT_COLORS.length + PASSPORT_COLORS.indexOf(color);
  const lens = `eyewear-${frames[i % frames.length]}`;
  const edition = i < frames.length ? 1 : 3;
  const id = {
    "north-america": `hat-${hats[i]}-1`,
    africa: `hat-${hats[i]}-2`,
    "south-america": `accessory-${pins[i]}-1`,
    asia: `accessory-${pins[i]}-2`,
    europe: `${lens}-${edition}`,
    "pacific-rim": `${lens}-${edition + 1}`,
    world: item.id,
  }[region];
  previous.set(id, item.id);
}
function retained(slot: GearSlot | "baseId", id: string, person?: Person) {
  const frame = byId.get(id)?.frame;
  if (slot === "hat" && frame && person && frame !== people[person].frame) return "none";
  if (previous.has(id) && !byId.has(id) && id.startsWith(slot + "-"))
    return "none";
  return id;
}
function receipt(id: string) {
  return previous.get(id) ?? id;
}

export function upgradeWardrobe(w: Wardrobe) {
  if (w.version !== undefined) return;
  const worn = new Set<string>();
  for (const book of booklets) {
    const person = w.operatives[book.color].person;
    const page = booklet(w, book);
    const old = page.look as unknown as {
      hair: number;
      wardrobe: string;
      hat: string;
      eyewear: string;
      facialHair: string;
      accessory: string;
    };
    const hair = legacyCut(person, String(old.hair));
    if (!Number.isInteger(old.hair) || !hair || typeof old.accessory !== "string")
      throw new Error("Invalid legacy appearance");
    for (const id of [old.hat, old.eyewear, old.accessory]) {
      if (id === "none") continue;
      if (worn.has(id)) throw new Error("Duplicate legacy fitting");
      worn.add(id);
    }
    const pin = retained("accessory", old.accessory);
    page.look = {
      ...bareLook(person), hair, wardrobe: old.wardrobe, facialHair: old.facialHair,
      hat: retained("hat", old.hat, person), eyewear: retained("eyewear", old.eyewear),
      accessory: pin === "none" ? [] : [pin],
    };
  }
  for (const entry of w.seen) entry.items = entry.items.map(receipt);
  w.sharedSections = w.sharedSections.map((section) => {
    const upgraded = sharedRelease(w, section, section.colors);
    if (!upgraded) throw new Error("Invalid shared wardrobe section");
    return upgraded;
  });
  w.version = 2;
}

export function upgradeRecordingSteps({ initial, steps, meta }: GameRecording): RecordedStep[] {
  const w = initial.world.campaign.wardrobe;
  if (!w || w.version !== undefined) return steps;
  const wearers = new Map(PASSPORT_COLORS.map((color) => [color, w.operatives[color].person]));
  const firstCurrent = typeof meta.wardrobeUpgradeAt === "number" ? meta.wardrobeUpgradeAt : steps.length;
  return steps.flatMap((step, index): RecordedStep[] => {
    if (index >= firstCurrent) return [step];
    const cmd = step.command;
    if (cmd?.type === "SEEN_GEAR")
      return [{ ...step, command: { ...cmd, items: cmd.items.map(receipt) } }];
    if (cmd?.type !== "FIT") return [step];
    const person = wearers.get(cmd.color);
    if (cmd.slot === "baseId" && cmd.value !== person) {
      wearers.set(cmd.color, cmd.value as Person);
      return [step, { ...step, command: { ...cmd, slot: "hair", value: "0" } }];
    }
    const value = retained(cmd.slot, cmd.value, person);
    const next = { ...step, command: { ...cmd, value } };
    // Before pins could be worn together a single command replaced the old pin.
    if (cmd.slot === "accessory" && value !== "none")
      return [{ ...step, command: { ...cmd, value: "none" } }, next];
    return [next];
  });
}
