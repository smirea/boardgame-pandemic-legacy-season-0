import { assetStacks, pack, purchaseCost, type BoxId, type DoorId, type ReadingEntry, type RuleId } from "@repo/game";
import { referenceStickers } from "#lib/cards/catalog.ts";
import { boxPlan } from "./boxPlan.ts";
import { pages } from "#lib/files/manual.ts";
import { contents } from "#lib/packages/openings.ts";
import { BOX_METADATA } from "#lib/packages/packageData.ts";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import { getCardArtUrl } from "./artManifest.generated.ts";

type Slip = {
  title: string;
  text: string;
  mark?: string;
  icon?: AnySymbolId;
  art?: string;
  cost?: number;
  city?: boolean;
  boxes?: number;
  each?: boolean;
  example?: { title: string; text: string };
};

export type Insert = {
  title: string;
  quote?: string;
  steps?: string[];
  slips?: Slip[];
  illustration?: string;
  stickers?: string[];
};

const symbols: Partial<Record<RuleId, AnySymbolId>> = {
  C: "exposed", D: "satellite", E: "action-token", F: "exposed", G: "exposed", H: "medusa",
  J: "contaminated", K: "pursuit", N: "checkpoint", O: "safehouse", S: "tunnel", T: "satellite",
  U: "tunnel", W: "satellite", X: "pursuit", Y: "medusa", Z: "outbreak", AA: "outbreak", BB: "contaminated",
};

function rule(letter: RuleId): Slip {
  const entry = pages.find(page => page.rule === letter);
  if (!entry) throw new Error(`Missing rule insert ${letter}`);
  const mark = `Rule ${letter} · p. ${pack.ruleByLetter[letter].page}`;
  if (letter === "A") {
    const [text, title, example] = entry.text.split(/\n\nThe sticker shows a sample Restriction card, (.+?)\. The card reads: /);
    if (!text || !title || !example) throw new Error("Missing sample restriction in rule A");
    return { title: entry.title, text, mark, example: { title, text: example } };
  }
  const text = entry.text
    .replace("Add Disease cubes to cities with a starting intensity.", "Add Disease cubes to cities with a starting intensity (1, 2 or 3).")
    .replace("+1 surveillance", "+1 Surveillance");
  return { title: entry.title, text, icon: symbols[letter], mark };
}

export function printedFields(ref: string, reverse: boolean, body: string) {
  if ((ref === "legacy/03-07" && reverse) || (ref === "operations/81" && !reverse)) {
    const count = body.match(/all (\d+) boxes are checked/)?.[1];
    const boundary = body.indexOf(ref === "legacy/03-07" ? "\nKeep this card" : "\nWhen all");
    if (!count || boundary < 0) throw new Error(`Missing printed boxes on ${ref}`);
    return { intro: body.slice(0, boundary), boxes: Number(count), footer: body.slice(boundary + 1) };
  }
  if (reverse && (ref === "legacy/04-01" || ref === "legacy/08-10")) {
    const boundary = body.lastIndexOf(":\n");
    const choices = body.slice(boundary + 2).split("\n");
    if (boundary < 0 || choices.length !== 4) throw new Error(`Missing report choices on ${ref}`);
    return { intro: body.slice(0, boundary + 1), choices };
  }
}

function boxPrint(id: BoxId, text: string, archived: boolean): Insert[] {
  // A sealed or destroyed box has no public deck. Never reconstruct its contents from the reference.
  if (id === "0005") return [{ title: "Safe deposit box 0005", quote: text.replace(/^SAFE DEPOSIT BOX 0005\n/, "") }];

  const parts = text.split("\n\n---\n\n");
  const title = BOX_METADATA[id].title;
  const message = parts.find(part => part.startsWith(title.toUpperCase() + "\n"));
  const instructions = parts.find(part => part.includes("RIGHT NOW\n"))?.split("RIGHT NOW\n")[1];
  if (!message || !instructions) throw new Error(`Missing introduction or instructions in box ${id}`);
  const intro = message.split("RIGHT NOW")[0]!.slice(title.length).trim();
  const steps = instructions.trim().split("\n").map((step, index) => {
    if (!step.startsWith(`${index + 1} `)) throw new Error(`Missing step ${index + 1} in box ${id}`);
    return step.slice(2)
      .replace("the one with the 🌐", "the one with the neutral medallion")
      .replace("Add the Contamination stickers", `Add the ${pack.supplies.contaminationStickers} Contamination stickers`);
  });
  const first: Insert = id === "0003" && !archived ? {
    title,
    slips: [
      { title: "Security tokens", mark: `+${pack.box0003Tokens.length} in supply`, text: "When you infiltrate, you may now have to match a region or an affiliation." },
      { title: "Door 47", mark: "PEARL dossier", text: "Open this door next." },
    ],
  } : { title, steps };
  const leaves: Insert[] = [first];
  if (archived) leaves.unshift({ title, quote: intro });

  const plan = boxPlan(id);
  const { affiliation } = plan;
  if (affiliation) {
    const trait = pack.specializations.find(item => item.affiliation === affiliation);
    if (!trait) throw new Error(`Missing specialization in box ${id}`);
    first.slips = [{ title: trait.name, text: trait.text, icon: affiliation, mark: `${affiliation} specialization` }];
    if (plan.occupations) {
      leaves.push({
        title: "Cover occupations",
        slips: pack.occupations.filter(item => item.affiliation === affiliation)
          .map(item => ({ title: item.name, text: item.text, icon: affiliation })),
      });
    }
  }

  const reminders: Slip[] = referenceStickers
    .filter(item => item.source.kind === "box" && item.source.id === id)
    .map(item => ({ title: item.title, text: item.text, mark: "Reference cards" }));
  if (plan.reminders) {
    for (const part of parts) {
      if (!/^(CHECKPOINTS|AFTER RESOLVING EACH ESCALATION CARD)\n/.test(part)) continue;
      const [heading, body] = part.split("\n");
      reminders.push({ title: heading!, text: body!, mark: "Board" });
    }
    leaves.push({ title: "Action reminders", slips: reminders });
  } else if (reminders.length) first.slips = [...(first.slips ?? []), ...reminders];

  for (const group of plan.manual) {
    const slips = group.map(letter => {
      if (!parts.some(part => part.split("\n").includes(`RULE ${letter}`))) throw new Error(`Missing rule ${letter} in box ${id}`);
      return rule(letter);
    });
    leaves.push({ title: "Field manual", slips });
  }
  return leaves;
}

function doorPrint(id: DoorId, text: string): Insert {
  const pieces = contents({ kind: "door", id });
  const piece = pieces[0]!;
  const assets = pack.assets.filter(item => item.unlockedBy === id);
  if (assets.length) {
    const slips = assetStacks(assets.map(item => item.id)).map(({ id, count }) => {
      const asset = pack.assetById[id];
      return {
        title: asset.name, text: asset.text, cost: asset.cost, city: asset.needsCity, boxes: asset.maxBoxes,
        art: getCardArtUrl("asset", id), mark: count > 1 ? `${count} copies` : undefined, each: count > 1,
      };
    });
    return { title: "Assets", slips };
  }
  if (piece.to === "liabilities") {
    return { title: "Liabilities", slips: pack.liabilities.filter(item => item.unlockedBy === id)
      .map(item => ({ title: item.name, text: item.text })) };
  }
  if (piece.to === "manual") return { title: "Field manual", slips: [rule(id as RuleId)] };
  if (piece.to === "reserve") {
    const cost = id === "30" ? purchaseCost({ t: "counter-surveillance" }) : undefined;
    const title = piece.label;
    const instruction = text.match(/Keep these stickers in the reserve\./)?.[0];
    if (!instruction || !piece.stickers?.length) throw new Error(`Missing reserve insert at door ${id}`);
    return { title: "Reserve", stickers: piece.stickers, slips: [{ title, text: instruction, cost, each: true }] };
  }
  if (piece.to === "reference") {
    const sticker = referenceStickers.find(item => item.source.kind === "door" && item.source.id === id);
    if (!sticker) throw new Error(`Missing reference sticker at door ${id}`);
    return { title: "Reference cards", slips: [{ title: piece.label, text: sticker.text }] };
  }
  switch (id) {
    case "14": case "19": case "24": {
      const lines = text.split("\n").slice(1);
      const quote = lines.splice(0, id === "14" ? 1 : 2).join(" ");
      const slips = id === "14"
        ? lines.slice(1).map(line => {
          const [title, body] = line.split(": ");
          return { title: title!, text: body! };
        })
        : [{ title: id === "19" ? "Spend budget" : pieces[1]!.label, text: lines.join(" ") }];
      return {
        title: id === "14" ? lines[0]! : "New Zealand briefcase", illustration: piece.art,
        stickers: pieces[1]?.stickers, quote, slips,
      };
    }
    case "29": case "40":
      return { title: "Board", slips: [{ title: piece.label, text: text.replace(/^(DISEASE CUBES|CONTAMINATION STICKERS) /, ""),
        icon: id === "29" ? "medusa" : "contaminated" }] };
    case "41": {
      const [effect, placement] = text.split("\n\n---\n\n");
      return { title: piece.label, quote: placement!.replace(/^DOOR 41 /, ""), slips: [
        { title: "Records Room", text: effect!.replace(/^RECORDS ROOM /, "") },
      ] };
    }
    case "47":
      return { title: "PEARL Compound", illustration: piece.art, slips: [
        { title: "Entrance · Novosibirsk", text: pack.roomById["pearl-entrance"]!.text },
      ] };
    default: throw new Error(`Missing insert for door ${id}`);
  }
}

export function packagePrint(reading: ReadingEntry, archived: boolean): Insert[] | undefined {
  if (reading.kind === "box") return boxPrint(reading.ref.slice(4) as BoxId, reading.text, archived);
  if (reading.kind === "door") return [doorPrint(reading.ref.slice(5) as DoorId, reading.text)];
}
