import type { PocketSticker } from "#lib/packages/pocketPrints.ts";
import { BRIEFCASE_BONUS, assetStacks, pack, purchaseCost, type BoxId, type DoorId, type ReadingEntry, type RuleId } from "@repo/game";
import { referenceStickers } from "#lib/cards/catalog.ts";
import { boxPlan } from "./boxPlan.ts";
import { pages } from "#lib/files/manual.ts";
import { contents } from "#lib/packages/openings.ts";
import { BOX_METADATA, contentsOf } from "#lib/packages/packageData.ts";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import { getCardArtUrl } from "./artManifest.generated.ts";

type Slip = {
  rule?: RuleId;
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
  slips?: Slip[];
  illustration?: string;
  stickers?: PocketSticker[];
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
    return { title: entry.title, text, mark, rule: letter, example: { title, text: example } };
  }
  const text = entry.text
    .replace("Add Disease cubes to cities with a starting intensity.", "Add Disease cubes to cities with a starting intensity (1, 2 or 3).")
    .replace("+1 surveillance", "+1 Surveillance");
  return { title: entry.title, text, icon: symbols[letter], mark, rule: letter };
}

function boxPrint(id: BoxId, text: string, archived: boolean): Insert[] {
  // A sealed or destroyed box has no public deck. Never reconstruct its contents from the reference.
  if (id === "0005") return [{ title: "Safe deposit box 0005", quote: text.replace(/^SAFE DEPOSIT BOX 0005\n/, "") }];

  const parts = text.split("\n\n---\n\n");
  const title = BOX_METADATA[id].title;
  const message = parts.find(part => part.startsWith(title.toUpperCase() + "\n"));
  if (!message) throw new Error(`Missing introduction in box ${id}`);
  const intro = message.split("RIGHT NOW")[0]!.slice(title.length).trim();
  const equipment = contentsOf(id).filter(piece => piece.to === "supply" || piece.to === "playerDeck").map(piece => piece.label);
  const additions: Slip[] = [];
  if (equipment.length) additions.push({ title: "New equipment", text: equipment.join(" · ") });
  if (id === "0001") additions.push({ title: "Contamination", icon: "contaminated", text: "Contamination has no effect yet." });
  if (id === "0003") additions.push({ title: "Security", text: "Infiltration can now require a matching region or affiliation." });
  if (id === "0006") additions.push({ title: "Security", text: "Match the keypad numbers on your City cards to get past security." });
  const leaves: Insert[] = [{ title, slips: additions }];
  if (archived) leaves.unshift({ title, quote: intro });

  const plan = boxPlan(id);
  const { affiliation } = plan;
  if (affiliation) {
    const trait = pack.specializations.find(item => item.affiliation === affiliation);
    if (!trait) throw new Error(`Missing specialization in box ${id}`);
    additions.push({ title: trait.name, text: trait.text, icon: affiliation, mark: `${affiliation} specialization` });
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
  } else if (reminders.length) additions.push(...reminders);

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
    if (!piece.stickers?.length) throw new Error(`Missing reserve insert at door ${id}`);
    return { title: "Reserve", stickers: piece.stickers, slips: [{ title, text: "", cost, each: true }] };
  }
  if (piece.to === "reference") {
    const sticker = referenceStickers.find(item => item.source.kind === "door" && item.source.id === id);
    if (!sticker) throw new Error(`Missing reference sticker at door ${id}`);
    return { title: "Reference cards", slips: [{ title: piece.label, text: sticker.text }] };
  }
  switch (id) {
    case "14": case "19": case "24": {
      const quote = text.split("\n").slice(1, id === "14" ? 2 : 3).join(" ");
      return {
        title: "New Zealand briefcase", illustration: piece.art, quote, stickers: pieces[1]?.stickers,
        slips: id === "19" ? [{ title: "Budget", text: `+${BRIEFCASE_BONUS} budgetary units at the end of this game.` }]
          : id === "24" ? [{ title: pieces[1]!.label, text: "Choose where to use them." }] : undefined,
      };
    }
    case "29": case "40":
      return { title: "Board", slips: [{ title: piece.label, text: text.replace(/^(DISEASE CUBES|CONTAMINATION STICKERS) /, ""),
        icon: id === "29" ? "medusa" : "contaminated" }] };
    case "41": {
      const [effect] = text.split("\n\n---\n\n");
      return { title: piece.label, slips: [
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
