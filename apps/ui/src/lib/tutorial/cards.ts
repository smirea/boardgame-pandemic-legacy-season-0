import type { Card } from "#lib/cards/catalog.ts";
import { ruleTerms } from "./terms.ts";
import type { Topic } from "./topics.ts";

const byKind: Record<Card["face"]["kind"], readonly Topic[]> = {
  alias: ["temporary"], city: ["city", "flights", "share"], escalation: ["escalation"],
  event: ["events"], extra: [], infection: ["infection", "outbreak"], legacy: [], operations: [],
  reference: ["turn", "teams", "identify"], relapse: ["relapse"], satellite: ["satellite"],
  symptom: ["symptoms", "treatment"], threat: ["threats", "incident"],
};

export function cardTopics(card: Card, reverse: boolean): readonly Topic[] {
  const face = card.face.kind;
  if (reverse && (!card.back || card.back === "player" || face === "infection" || face === "threat")) return [];
  const text = reverse ? card.back && card.back !== "player" ? card.back.text : "" : card.text;
  const topics = reverse ? [] : byKind[face];
  const extra = ruleTerms(text.replace(/"[^"]*"|“[^”]*”/g, "")).map(term => term.topic);
  return [...new Set([...topics, ...extra])].slice(0, 3);
}
