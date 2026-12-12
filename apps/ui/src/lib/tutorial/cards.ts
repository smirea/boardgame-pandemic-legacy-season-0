import { pack, type Affiliation } from "@repo/game";
import type { Card } from "#lib/cards/catalog.ts";
import { passagesFor, ruleTerms } from "./terms.ts";
import type { Topic } from "./topics.ts";

const cityNotes: Record<Affiliation, readonly Topic[]> = {
  allied: ["city", "flights", "share"],
  neutral: ["map", "city", "share"],
  soviet: ["unrecorded", "city", "share"],
};

const operations = new Map(Object.values(pack.operationsArchive).map(op => [op.id, op.number]));

function first(...topics: Topic[]) {
  return [...new Set(topics)].slice(0, 3);
}

function printed(text: string, ref: string, reverse: boolean): Topic[] {
  return passagesFor(text, ref, reverse).flatMap(passage =>
    passage.quoted ? [] : ruleTerms(passage.text).map(term => term.topic));
}

function operationNotes(card: Card): readonly Topic[] {
  const number = operations.get(card.id);
  if (number === undefined) {
    if (card.id === "operations/i41" || card.id === "operations/i00") return [];
    throw new Error(`Unknown Operations print ${card.id}`);
  }
  const terms = printed(card.text, `operations/${number}`, false);
  if (pack.restrictionByOps[number]) {
    const actions = terms.filter(t => t !== "city" && t !== "map");
    return first("restrictions", ...actions);
  }
  if (number >= 70 && number <= 75) return first("infiltration", ...terms);
  if (terms.includes("objectives")) {
    return first("objectives", "teams", ...terms.filter(t => t === "quarantine" || t === "satellite"));
  }
  return first(...terms);
}

const symptoms = ["symptoms", "hand", "treatment"] as const;
const escalation = ["escalation", "threats", "incident"] as const;
const relapse = ["relapse", "chronic", "symptoms"] as const;

function eventNotes(terms: Topic[]): readonly Topic[] {
  if (terms.includes("escalation")) return ["events", "escalation", "threats"];
  return first("events", ...terms);
}

function legacyNotes(ref: string, text: string, reverse: boolean): readonly Topic[] {
  if (ref === "legacy/03-07" && reverse) return ["discretionary", "events"];
  if (text.startsWith("Decide as a group")) return ["assessment"];
  if (!text || /^(?:PART 2\s+)?(?:STOP|PAUSE)\b/.test(text)) return [];
  if (text.startsWith("SYMPTOM\n")) return symptoms;
  if (/^(?:INFECTION|STARTING INTENSITY)\b/.test(text)) {
    return text.includes("STARTING INTENSITY") ? ["intensity", "exposure", "infection"] : ["exposure", "infection"];
  }

  if (text.startsWith("RELAPSE\n")) return relapse;

  const terms = printed(text, ref, reverse);
  if (text.startsWith("EVENT\n")) return eventNotes(terms);
  if (terms.includes("exposure") && terms.includes("infection")) return ["exposure", "infection"];
  if (terms.includes("pursuit")) return ["pursuit", "checkpoint", "teams"];
  if (terms.includes("infiltration")) {
    return first("infiltration", "security", ...terms.filter(t => t === "pearl" || t === "city" || t === "map"));
  }
  if (terms.includes("trial") && terms.includes("mission")) return ["trial", "teams", "mission"];
  if (terms.includes("identify")) return ["identify", "objectives", "teams"];
  if (terms.includes("objectives")) return ["objectives", "teams", "mission"];
  if (text.startsWith("This objective has")) return first("mission", ...terms.filter(t => t !== "hand" && t !== "city"));
  if (terms.includes("events")) return ["events", "funding"];
  if (terms.includes("relapse")) return ["chronic", "relapse"];
  if (terms.includes("restrictions")) return first("restrictions", ...terms);
  return first(...terms);
}

export function cardTopics(card: Card, reverse: boolean): readonly Topic[] {
  const face = card.face;
  if (reverse) {
    if (!card.back || card.back === "player") return [];
    if (face.kind === "legacy" || face.kind === "symptom") return legacyNotes(card.source, card.back.text, true);
    return [];
  }

  switch (face.kind) {
    case "city": return cityNotes[pack.cityById[face.city].affiliation];
    case "event": return eventNotes(printed(card.text, card.source, false));
    case "escalation": return escalation;
    case "satellite": return ["satellite", "surveillance", "disable"];
    case "relapse": return relapse;
    case "threat": return first("threats", "incident", ...printed(card.text, card.source, false));
    case "infection": return face.intensity ? ["infection", "intensity", "outbreak"] : ["infection", "outbreak"];
    case "symptom": return symptoms;
    case "alias": return first("temporary", ...printed(face.ability, card.source, false));
    case "reference": {
      const additions = face.stickers.map(({ title }) => {
        const action = ruleTerms(title)[0];
        if (!action) throw new Error(`Missing reference action: ${title}`);
        return action.topic;
      });
      return first(...additions.reverse(), "turn", "teams", "identify");
    }
    case "legacy": return legacyNotes(card.source, card.text, false);
    case "operations": return operationNotes(card);
    case "extra": return card.text.startsWith("ESCALATION\n") ? escalation : [];
    default: throw new Error(`Unknown tutorial card family for ${card.id}: ${face satisfies never}`);
  }
}
