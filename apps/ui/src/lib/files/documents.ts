import { isRestrictionActive, pack, type RestrictionId, type Decision, type PlayerView } from "@repo/game";
import { getCard, infection, playerCard, type Card } from "#lib/cards/catalog.ts";
import type { Stock } from "#lib/scene/cardMoves.ts";
import type { FileAnswer } from "#lib/game/surfaces.ts";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import { filedDebrief, intelligenceClue, legacyMonth, replacementObjectives, retiredCardCopy } from "#lib/story/digital.ts";
import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
import { intelligencePrint } from "#lib/cards/intelligence.ts";

export type FileDecision = Extract<Decision, { t: FileAnswer["t"] }>;
export type Campaign = PlayerView["campaign"];
export type Leaf = {
  id?: string;
  title: string;
  source: string;
  text: string;
  card?: string | Card;
  readingRefs?: string[];
  references?: { card: Card; owner: string }[];
  faceDown?: boolean;
  art?: string;
  mark?: string;
  pencilMarks?: number;
  links?: readonly string[];
  stock?: { name: string; count: number; symbol: AnySymbolId }[];
};

export function pendingFile(view: PlayerView): FileDecision | null {
  const next = view.game?.pendingTop;
  switch (next?.t) {
    case "psych-questions": case "transmission-report": case "deployment-report": case "file-report":
      return next;
    default: return null;
  }
}

export const reports = {
  "transmission-report": {
    airborne: "Airborne", "animal-contact": "Animal Contact", saliva: "Saliva", waterborne: "Waterborne",
  },
  "deployment-report": {
    jellyfish: "Jellyfish", "agent-sabik": "Agent Sabik", pollen: "Pollen", unknown: "We don’t know",
  },
} satisfies {
  "transmission-report": Record<NonNullable<Campaign["transmissionMethod"]>, string>;
  "deployment-report": Record<NonNullable<Campaign["deploymentReport"]>, string>;
};

export function operation(number: number) {
  const item = pack.operationsArchive[number];
  if (!item) throw new Error(`Missing Operations ${number}`);
  return item;
}

export function legacy(id: string) {
  const item = pack.legacyArchive[id];
  if (!item) throw new Error(`Missing Legacy document ${id}`);
  return item;
}

export function disclosedLoss(campaign: Campaign, ref: string) {
  const reading = campaign.readings.find(r => r.ref === ref);
  if (ref === "door/19") {
    if (reading?.kind !== "door") return null;
    return { insert: reading, text: reading.text };
  }
  if (ref.startsWith("operations/")) {
    const item = operation(Number(ref.slice("operations/".length)));
    // These objectives put both halves face up without individual Operations readings.
    const faceUp = campaign.readings.some(r =>
      (r.ref === "legacy/06-04" || r.ref === "legacy/08-03") && r.kind === "legacy" &&
      r.text.includes(legacy(r.ref).front) &&
      legacy(r.ref).edges.some(edge => edge.type === "adds" && edge.targetId === item.id));
    if (!faceUp && (reading?.kind !== "operations" || reading.text !== item.text)) return null;
    if (item.text.startsWith("FIELD REPORT\n")) return { report: item.number, text: item.text };
    return { card: getCard(item.id), reverse: false, text: retiredCardCopy(ref, item.text) };
  }
  if (ref === "legacy/03-07" || ref === "legacy/05-06") {
    const { back } = legacy(ref);
    if (reading?.kind !== "legacy" || !reading.text.includes(back)) return null;
    return { card: getCard(ref), reverse: true, text: retiredCardCopy(ref, back) };
  }
  if (ref === "legacy/09-11") {
    const { back } = legacy("legacy/09-10");
    if (!campaign.readings.some(r => r.ref === "legacy/09-10" && r.kind === "legacy" && r.text.includes(back))) return null;
    const card = getCard("player/relapse");
    return { card, reverse: false, text: card.text };
  }
  throw new Error(`Unexpected destruction of ${ref}`);
}

function debrief(c: Campaign, ref: string) {
  const entry = c.readings.find((r) => r.kind === "debrief" && r.ref === ref);
  if (!entry) return "";
  const edges = pack.debriefArchive[Number(ref.split("/")[1])]!.edges;
  const effects = pack.restrictions.filter(({ opsNumber }) =>
    c.readings.some(r => r.ref === "operations/" + opsNumber) &&
    edges.some(edge => edge.targetId === operation(opsNumber).id)
  ).map(item => `${item.name}\n${item.text}`);
  return [entry.title, filedDebrief(entry), ...effects].join("\n\n");
}

export function intelligence(c: Campaign): Leaf[] {
  const refs = new Map(c.readings.map(r => [r.ref, r.id]));
  const leaves = c.intelFile.map(({ id, title, text }): Leaf & { order: number } => {
    const order = refs.get(id) ?? 0;
    if (id.startsWith("operations/")) {
      const item = operation(Number(id.split("/")[1]));
      const from = c.readings.find(r => r.kind === "debrief" &&
        pack.debriefArchive[Number(r.ref.split("/")[1])]?.edges.some(e => e.targetId === item.id));
      const source = from ? `${title} · ${from.title}` : title;
      if (text.startsWith("FIELD REPORT")) return {
        order, title: text.split("\n")[1]!, source, readingRefs: [id], text: text.split("\n").slice(2).join("\n").trim(),
      };
      const detail = item.number === 79 ? text.slice(text.indexOf("2. DESTINATION")) : intelligenceClue(item.number);
      return { order, title, source: from?.title ?? "Intelligence", card: item.id, readingRefs: from ? [id, from.ref] : [id],
        text: [intelligencePrint(id, detail), from && filedDebrief(from)].filter(Boolean).join("\n\n") };
    }
    const mark = id === "legacy/04-01" && c.transmissionMethod ? reports["transmission-report"][c.transmissionMethod] :
      id === "legacy/08-10" && c.deploymentReport ? reports["deployment-report"][c.deploymentReport] : undefined;
    const card = legacy(id);
    const source = id === "legacy/00-05" && !refs.has(id) ? "Mission briefing" : legacyMonth(id);
    return { order, title, source, readingRefs: [id], text: mark || id === "legacy/00-05" ? card.backFlavor : text, mark };
  });
  for (const r of c.readings) {
    if (!["legacy/05-06", "legacy/06-01", "legacy/12-01", "legacy/sealed-12-01"].includes(r.ref)) continue;
    const card = legacy(r.ref);
    const found = card.edges.find(e => e.type === "reads" && c.readings.some(d => d.ref === e.targetId));
    if (!found) continue;
    const may = c.intelFile.find(item => ["operations/62", "operations/63"].includes(item.id));
    const title = r.ref === "legacy/06-01" ? `May · ${may?.title ?? "No report"}`
      : r.ref === "legacy/05-06" ? "Transmission · Follow-up" : "Deployment · Follow-up";
    leaves.push({ order: r.id, title, source: legacyMonth(r.ref), readingRefs: [found.targetId], text: debrief(c, found.targetId) });
  }
  return leaves.sort((a, b) => a.order - b.order);
}

function assessmentAnswers(text: string) {
  return Array.from(text.matchAll(/^Q(\d+): (.+?) -> (.+)$/gm),
    ([, number, prompt, answer]) => ({ number, prompt, answer }));
}

export function latestAssessment(c: Campaign) {
  const form = c.personnelFile.at(-1);
  return form && form.id === c.readings.at(-1)?.ref ? assessmentAnswers(form.text) : [];
}

export function personnel(c: Campaign): Leaf[] {
  return c.personnelFile.map(({ id, title, text }) => {
    const source = legacyMonth(id);
    const questions = assessmentAnswers(text);
    if (questions.length) {
      title = `Assessment · ${questions.map(q => q.number).join(", ")}`;
      text = questions.map(({ number, prompt, answer }) => `${number}. ${prompt}\n✕  ${answer}`).join("\n\n");
    } else {
      const result = text.match(/ -> Debrief (\d+)/);
      if (result) {
        const note = debrief(c, `debrief/${result[1]}`);
        text = text.replace(result[0], "").replace(/, Ops61 bonus=0| \+ Ops65 bonus 0/g, "")
          .replace(/Q12=(\d) = \1/, "Question 12 · $1")
          .replace(/Q(\d+)=/g, "Question $1 · ").replace(/, (?=Question|Ops)/g, "\n")
          .replace(" + Ops65", "\nOps65").replace(/Ops(\d+) bonus[= ](\d)/g, "Operations $1 · +$2")
          .replaceAll(" -> ", "\n").replaceAll("undefined", "—");
        if (note) text += `\n\n${note}`;
      }
    }
    return { title, source, text };
  });
}

function cardLeaf(card: Card, source: string, id = card.id): Leaf {
  return { id, card, title: card.title, text: card.text, source };
}

export function discarded(stock: Stock, section: "player" | "threat" | "end") {
  const pile = section === "player" ? stock.playerDiscard : section === "threat" ? stock.threatDiscard : stock.end;
  return pile.toReversed().map(({ id, print }) =>
    cardLeaf(print, section === "player" ? "Player" : print.face.kind === "infection" ? "Infection" : "Threat", id));
}

function restriction(id: RestrictionId, suspended = false): Leaf {
  const item = pack.restrictionById[id];
  const source = `Operations ${item.opsNumber}`;
  const title = item.name.replace(/^Evaluation: /, "");
  return { title: suspended ? `${title} · Ignored this turn` : title, source, text: item.text, card: operation(item.opsNumber).id };
}

type Operation = Leaf & { number: number; ignored?: boolean; usesLeft?: number };

export function operations({ game, campaign }: PlayerView): Operation[] {
  const cards = game?.activeRestrictions.map<Operation>(id => {
    const ignored = !isRestrictionActive(game, id);
    return { ...restriction(id, ignored), number: pack.restrictionById[id].opsNumber, ignored };
  }) ?? [];
  const left = campaign.helpFromSabikBoxesLeft;
  if (left !== null) {
    const item = operation(81);
    cards.push({
      id: item.id, card: item.id, number: item.number, source: "Operations 81",
      title: `Help from Sabik · ${left} ${left === 1 ? "use" : "uses"} left`,
      text: [item.flavor, retiredCardCopy("operations/81", item.text)].join("\n\n"), readingRefs: ["operations/81"],
      pencilMarks: 3 - left, usesLeft: left,
    });
  }
  return cards;
}

export function reserve({ campaign: c, game, phase }: PlayerView, infections = c.reserve.infections): Leaf[] {
  const stock: NonNullable<Leaf["stock"]> = [
    { name: "Permanent safehouses", count: c.availablePermanentSafehouses, symbol: "safehouse" },
    { name: "Counter surveillance", count: c.availableCounterSurveillance, symbol: "surveillance" },
  ];
  if (c.rules.includes("BB")) stock.push({ name: "Contamination", count: c.availableContaminationStickers, symbol: "contaminated" });
  if (c.openedDoors.includes("42")) stock.push({ name: "Tunnels", count: c.availableTunnels, symbol: "tunnel" });
  if (c.openedDoors.includes("43")) stock.push({ name: "Chronic infection", count: c.availableChronicInfections, symbol: "chronic-infection" });
  const leaves: Leaf[] = [{ title: "Sticker sheets", source: "Reserve", text: "", stock }];
  if (c.discretionaryBudgetBoxesLeft !== null) {
    const card = "legacy/03-07";
    const pending = phase === "setup.events" ? game!.discretionaryCheckedThisGame : 0;
    const count = 3 - c.discretionaryBudgetBoxesLeft + pending;
    const { backFlavor, back } = legacy(card);
    leaves.push({
      card, title: `Discretionary Budget · ${count} of 3 checked`, source: "Reserve",
      text: [backFlavor, retiredCardCopy(card, back)].join("\n\n"), readingRefs: [card], pencilMarks: count,
    });
  }
  if (c.door14State === "ignored") {
    leaves.push({ title: "New Zealand briefcase", source: "Reserve", text: "Still sealed. Revisit it during upgrades or between missions." });
  }
  if (game) {
    const s = game.supplies;
    const tokens: typeof stock = [
      { name: "Agents", count: s.agents, symbol: "agent" },
      { name: "Safehouses", count: s.safehouses, symbol: "safehouse" },
      { name: c.rules.includes("Y") ? "Incidents & outbreaks" : "Incidents", count: s.incidentOutbreakTokens, symbol: "incident" },
    ];
    if (c.rules.includes("Y")) tokens.push({ name: "Disease cubes", count: s.diseaseCubes, symbol: "medusa" });
    if (c.rules.includes("E")) tokens.push({ name: "Action tokens", count: s.actionTokens, symbol: "action-token" });
    if (c.rules.includes("K")) tokens.push({ name: "Pursuit", count: s.pursuitTokens, symbol: "pursuit" });
    if (c.rules.includes("N")) tokens.push({ name: "Checkpoints", count: s.checkpointTokens, symbol: "checkpoint" });
    if (c.rules.includes("W")) tokens.push({ name: "Satellites", count: s.satellites, symbol: "satellite" });
    leaves.push({ title: "Pieces", source: "Supply", text: "", stock: tokens });
    leaves.push({ title: "Teams", source: "Supply", text: "", stock: pack.affiliations.map(affiliation => ({
      name: affiliation[0]!.toUpperCase() + affiliation.slice(1),
      count: game.teams.filter(t => t.affiliation === affiliation && t.city === null).length,
      symbol: `van-${affiliation}` as const,
    })) });
  }

  if ((phase === "lobby" && c.attempt === 2) || ((phase === "postgame" || phase === "upkeep") && c.attempt === 1)) {
    for (const r of c.readings) {
      const replacement = replacementObjectives.get(r.ref);
      if (!replacement || r.month !== c.month) continue;
      const { card, objective } = replacement;
      leaves.unshift({ title: objective.title, source: "Replacement objective", text: objective.description, card: card.id });
    }
  }
  for (const { city, startingIntensity } of infections) {
    leaves.push(cardLeaf(infection(city, startingIntensity), "Infection"));
  }
  for (const region of c.reserve.satellites) {
    leaves.push(cardLeaf(playerCard({ id: `satellite:${region}`, kind: "satellite", region }), "Satellite"));
  }
  if (c.reserve.sealedSatellite) {
    leaves.push({ title: "Satellite", source: "Face down", text: "", faceDown: true });
  }
  for (const id of c.reserve.events) {
    const { name, text } = pack.eventById[id];
    leaves.push({ title: name, source: "Event", text, card: `event/${id}` });
  }
  for (const id of c.restrictions) {
    if (game?.activeRestrictions.includes(id)) continue;
    leaves.push(restriction(id));
  }
  for (const id of c.availableAssets) {
    const item = pack.assetById[id];
    leaves.push({ id, title: item.name, source: `Asset · ${item.cost} budget`, text: item.text, art: getCardArtUrl("asset", id) });
  }
  for (const id of c.availableLiabilities) {
    const item = pack.liabilityById[id];
    leaves.push({ id, title: item.name, source: "Liability", text: item.text });
  }
  if (c.rules.includes("H")) for (const name of game ? game.supplies.symptoms : pack.symptomNames) {
    const item = Object.values(pack.legacyArchive).find(x => x.front.startsWith(`SYMPTOM\n${name}\n`));
    if (!item) throw new Error(`Missing symptom ${name}`);
    leaves.push({ title: name, source: "Symptom", text: item.front.split("\n").slice(2).join("\n"), card: "symptom/" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-") });
  }
  return leaves;
}
