import type { Card } from "#lib/cards/catalog.ts";
import type { FieldSymbolId, Topic } from "./topics.ts";

export type MechanicBadge = "1 action" | "Rule" | "Turn step" | "Free" | "Event";

export type MechanicRef = {
  id: MechanicId;
  title: string;
  symbol: FieldSymbolId;
  badge: MechanicBadge;
  summary: string;
  topic: Topic;
};

type Entry = Omit<MechanicRef, "id">;

const MECHANICS = {
  "assemble-team": {
    title: "Assemble Team",
    symbol: "van-allied",
    badge: "1 action",
    summary: "At a safehouse, discard 5 City cards matching the city’s affiliation to place a matching team there.",
    topic: "teams",
  },
  "share-intel": {
    title: "Share Intel",
    symbol: "debrief",
    badge: "1 action",
    summary: "In the same city as another player, give or take the City card matching that city.",
    topic: "share",
  },
  "build-safehouse": {
    title: "Build Safehouse",
    symbol: "safehouse",
    badge: "1 action",
    summary: "Discard the City card matching your city to build a safehouse there. Shields cover and lets you assemble teams.",
    topic: "safehouse",
  },
  "identify-target-city": {
    title: "Identify Target City",
    symbol: "target",
    badge: "1 action",
    summary: "At a safehouse, discard 3 City cards from that region to reveal the region’s unknown target city.",
    topic: "identify",
  },
  "drive-team": {
    title: "Drive / Ferry Team",
    symbol: "van-neutral",
    badge: "1 action",
    summary: "Move any CIA team 1 connection along a route from anywhere. Active only in cities matching its affiliation.",
    topic: "teamMove",
  },
  drive: {
    title: "Drive / Ferry",
    symbol: "action",
    badge: "1 action",
    summary: "Move to an adjacent city by land or sea.",
    topic: "drive",
  },
  "commercial-flight": {
    title: "Commercial Flight",
    symbol: "allied",
    badge: "1 action",
    summary: "Reveal an Allied City card (keep it) or discard a Neutral City card to move there. No service to Soviet cities.",
    topic: "flights",
  },
  "unrecorded-flight": {
    title: "Unrecorded Flight",
    symbol: "soviet",
    badge: "1 action",
    summary: "Discard the City card matching your current city to fly to any city on the board, including Soviet cities.",
    topic: "unrecorded",
  },
  "neutralize-agent": {
    title: "Neutralize Agent",
    symbol: "agent",
    badge: "1 action",
    summary: "Remove 1 Soviet agent from your current city. A 4th agent in a city triggers an Incident.",
    topic: "agents",
  },
  "acquire-targets": {
    title: "Acquire Targets",
    symbol: "target",
    badge: "1 action",
    summary: "Select an Acquire Target objective. Complete it if active teams cover its required cities; otherwise fail it.",
    topic: "objectives",
  },
  "disrupt-trial": {
    title: "Disrupt Trial",
    symbol: "target",
    badge: "1 action",
    summary: "Resolve the Disrupt Trial objective once active teams cover enough trial cities.",
    topic: "trial",
  },
  "change-alias": {
    title: "Change Alias",
    symbol: "cover",
    badge: "1 action",
    summary: "At a safehouse, switch to another identity in your passport while keeping your hand.",
    topic: "change",
  },
  "create-checkpoint": {
    title: "Create Checkpoint",
    symbol: "checkpoint",
    badge: "1 action",
    summary: "Discard a City card matching your city’s affiliation to block Pursuit on an adjacent route.",
    topic: "checkpoint",
  },
  "enter-infiltration": {
    title: "Enter / Exit Site",
    symbol: "target",
    badge: "1 action",
    summary: "With an alias matching the city’s affiliation, enter the infiltration site and reveal nearby security, or exit.",
    topic: "infiltration",
  },
  infiltrate: {
    title: "Infiltrate",
    symbol: "target",
    badge: "1 action",
    summary: "Show City cards matching a doorway’s security symbols to move into the next room. You keep shown cards.",
    topic: "security",
  },
  "get-treatment": {
    title: "Get Treatment",
    symbol: "safehouse",
    badge: "1 action",
    summary: "At a safehouse, return 1 Symptom card from your hand to the supply.",
    topic: "treatment",
  },
  "disable-satellite": {
    title: "Disable Satellite",
    symbol: "bug",
    badge: "1 action",
    summary: "In a city with a bugged Control Center, remove that region’s Satellite for the rest of the game.",
    topic: "disable",
  },
  "unlock-hatchway": {
    title: "Unlock Hatchway",
    symbol: "tunnel",
    badge: "1 action",
    summary: "Discard City cards with keypad numbers totaling 10 or more to place a Tunnel on a hatchway in your room.",
    topic: "unlock",
  },
  treat: {
    title: "Treat Disease",
    symbol: "medusa",
    badge: "1 action",
    summary: "With an Allied alias, return 1 disease cube in your current city to the supply.",
    topic: "treat",
  },
  teams: {
    title: "CIA Teams",
    symbol: "van-allied",
    badge: "Rule",
    summary: "Active in cities matching their affiliation — clearing all agents at Mop Up and completing objectives. Any player can move a team 1 city per action.",
    topic: "teams",
  },
  safehouse: {
    title: "Safehouses",
    symbol: "safehouse",
    badge: "Rule",
    summary: "Shield operatives from Surveillance and Incident cover loss, and enable Assemble Team and Identify Target City.",
    topic: "safehouse",
  },
  escalation: {
    title: "Escalation",
    symbol: "agent",
    badge: "Event",
    summary: "The Threat level rises. The bottom Threat card’s city gains 3 agents. Intensify shuffles the discards back on top.",
    topic: "escalation",
  },
  threats: {
    title: "Draw Threat Cards",
    symbol: "threat-card",
    badge: "Turn step",
    summary: "Draw Threat cards equal to the Threat level at turn end. Each city gains 1 agent; a 4th triggers an Incident.",
    topic: "threats",
  },
  agents: {
    title: "Soviet Agents",
    symbol: "agent",
    badge: "Rule",
    summary: "Placed by Threat cards. Neutralize 1 per action, or let an active team clear them all at Mop Up. A 4th triggers an Incident.",
    topic: "agents",
  },
  incident: {
    title: "Incidents",
    symbol: "incident",
    badge: "Rule",
    summary: "Triggered by a 4th agent in a city: places an Incident token, resolves the bottom Threat card, and costs cover unless shielded.",
    topic: "incident",
  },
  surveillance: {
    title: "Surveillance",
    symbol: "surveillance",
    badge: "Rule",
    summary: "At the start of your turn, lose 1 cover per eye in your city unless there is a safehouse there.",
    topic: "surveillance",
  },
  cover: {
    title: "Cover",
    symbol: "cover",
    badge: "Rule",
    summary: "Losing cover scratches the next circle on your alias’s cover track. Temporary aliases discard 1 Player card instead.",
    topic: "cover",
  },
  restrictions: {
    title: "Restrictions",
    symbol: "action",
    badge: "Rule",
    summary: "Active Operations cards that stay in play and limit actions or alter rules for this mission.",
    topic: "restrictions",
  },
  "action-tokens": {
    title: "Action Tokens",
    symbol: "action-token",
    badge: "Free",
    summary: "Spend 1 token during your actions for an extra action. Keep at most 3 tokens after Mop Up.",
    topic: "actionTokens",
  },
  checkpoint: {
    title: "Checkpoints",
    symbol: "checkpoint",
    badge: "Rule",
    summary: "Placed on routes between cities to block Pursuit spread during Escalations.",
    topic: "checkpoint",
  },
  disease: {
    title: "Disease Cubes",
    symbol: "medusa",
    badge: "Rule",
    summary: "Placed by Infection cards. A 4th cube in one city triggers an Outbreak, spreading cubes to every connected city.",
    topic: "infection",
  },
  satellite: {
    title: "Satellites",
    symbol: "satellite",
    badge: "Rule",
    summary: "Adds +1 Surveillance eye to every city in its region (up to 3) while in play.",
    topic: "satellite",
  },
  symptoms: {
    title: "Symptoms",
    symbol: "medusa",
    badge: "Rule",
    summary: "Symptoms count toward your hand limit. You can’t share them, swap them or discard them to meet the limit.",
    topic: "symptoms",
  },
} as const satisfies Record<string, Entry>;

export type MechanicId = keyof typeof MECHANICS;

export const mechanicIndex: readonly MechanicRef[] = (Object.keys(MECHANICS) as MechanicId[])
  .map(id => ({ id, ...MECHANICS[id] }));

// Ordered from specific named actions to general mechanics so action references win over broad nouns.
const PATTERNS: readonly (readonly [RegExp, MechanicId])[] = [
  [/\bassemble (?:a )?teams?\b/i, "assemble-team"],
  [/\bshare intel\b/i, "share-intel"],
  [/\bbuild (?:a )?safehouses?\b/i, "build-safehouse"],
  [/\bidentify (?:a |the )?target cit(?:y|ies)\b/i, "identify-target-city"],
  [/\bdrive\s*\/\s*ferry (?:a )?team\b/i, "drive-team"],
  [/\bdrives?\s*\/\s*ferr(?:y|ies)\b/i, "drive"],
  [/\bcommercial flights?\b/i, "commercial-flight"],
  [/\bunrecorded flights?\b/i, "unrecorded-flight"],
  [/\bneutralize agents?\b/i, "neutralize-agent"],
  [/\bacquire targets?\b/i, "acquire-targets"],
  [/\bdisrupt (?:a |the )?trials?\b/i, "disrupt-trial"],
  [/\bchange (?:your )?alias(?:es)?\b/i, "change-alias"],
  [/\bcreate (?:a )?checkpoints?\b/i, "create-checkpoint"],
  [/\benter(?:\s*\/\s*exit|\s+(?:this|an))?\s+infiltration site\b/i, "enter-infiltration"],
  [/\binfiltrate\b|\bsecurity tokens?\b/i, "infiltrate"],
  [/\bget treatment\b/i, "get-treatment"],
  [/\bdisable (?:a |the )?satellite\b/i, "disable-satellite"],
  [/\bunlock (?:a |the )?hatchway\b/i, "unlock-hatchway"],
  [/\btreat disease\b/i, "treat"],
  [/\bescalations?\b|\bintensify\b/i, "escalation"],
  [/\bdraw threat cards?\b|\bthreat (?:cards?|deck|discard pile)\b/i, "threats"],
  [/\baction tokens?\b/i, "action-tokens"],
  [/\bcheckpoint tokens?\b/i, "checkpoint"],
  [/\brestriction cards?\b|\brestrictions?\b/i, "restrictions"],
  [/\bdisease cubes?\b/i, "disease"],
  [/\bsatellite tokens?\b|\bsatellites?\b/i, "satellite"],
  [/\bsymptom cards?\b/i, "symptoms"],
  [/\bincident tokens?\b|\bincidents?\b/i, "incident"],
  [/\bsurveillance\b/i, "surveillance"],
  [/(?<!Sabik['’]s )\bsafehouses?\b/i, "safehouse"],
  [/\b(?:active |inactive )?teams?\b/i, "teams"],
  [/\bagents?\b/i, "agents"],
  [/(?<!temp(?:orary)? |front |back |deep )\bcover\b(?! occupations?| story| of darkness)/i, "cover"],
];

const EVENT_TIMING_BOILERPLATE = /\b(?:Play (?:any time|during (?:the )?Do Actions(?: step of a turn)?)\.|Not an action\.)/gi;

export function referencedMechanics(
  text: string,
  allowed: (topic: Topic) => boolean = () => true,
  limit = 2,
): MechanicRef[] {
  if (!text.trim()) return [];
  const hits: { index: number; id: MechanicId; topic: Topic }[] = [];
  const seenTopics = new Set<Topic>();
  const claimed: [number, number][] = [];

  for (const [pattern, id] of PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;
    const start = match.index;
    const end = start + match[0].length;
    if (claimed.some(([a, b]) => start < b && end > a)) continue;
    if (id === "agents" && /\b(?:Sabik|Cooper)\b/i.test(text.slice(end, end + 16))) continue;
    const entry = MECHANICS[id];
    if (seenTopics.has(entry.topic) || !allowed(entry.topic)) continue;
    claimed.push([start, end]);
    seenTopics.add(entry.topic);
    hits.push({ index: start, id, topic: entry.topic });
    if (hits.length >= limit) break;
  }

  return hits
    .sort((a, b) => a.index - b.index)
    .map(({ id }) => ({ id, ...MECHANICS[id] }));
}

export function cardMechanics(
  card: Card | null,
  reverse = false,
  allowed: (topic: Topic) => boolean = () => true,
): MechanicRef[] {
  if (!card || reverse) return [];
  const { face } = card;
  switch (face.kind) {
    case "alias":
      return referencedMechanics(face.ability, allowed, 2);
    case "event": {
      const body = card.text.replace(EVENT_TIMING_BOILERPLATE, "");
      // Avoid pairing broad "agents" or "threats" alongside "escalation" when escalation already covers them.
      const found = referencedMechanics(body, allowed, 2);
      if (found.some((m) => m.id === "escalation")) {
        return found.filter((m) => m.id === "escalation");
      }
      return found;
    }
    case "operations":
      return referencedMechanics(card.text, allowed, 2);
    case "symptom":
      return allowed(MECHANICS["get-treatment"].topic)
        ? [{ id: "get-treatment", ...MECHANICS["get-treatment"] }]
        : [];
    case "relapse":
      return allowed(MECHANICS.symptoms.topic)
        ? [{ id: "symptoms", ...MECHANICS.symptoms }]
        : [];
    default:
      return [];
  }
}
