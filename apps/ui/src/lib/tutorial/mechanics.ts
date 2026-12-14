import { ruleTerms } from "./terms.ts";
import { notes, type FieldSymbolId, type Topic } from "./topics.ts";

export type MechanicCard = {
  text: string;
  face: { kind: "alias"; ability: string } | { kind: string };
};

export type MechanicBadge = "1 action" | "Rule" | "Turn step" | "Free" | "Event";

export type MechanicRef = {
  id: MechanicId;
  title: string;
  symbol: FieldSymbolId;
  badge: MechanicBadge;
  summary: string;
  topic: Topic;
};

type Entry = {
  title: string;
  badge: MechanicBadge;
  summary: string;
  topic: Topic;
};

const MECHANICS = {
  "assemble-team": {
    title: "Assemble Team",
    badge: "1 action",
    summary: "At a safehouse, discard 5 City cards matching the city’s affiliation to place a matching team there.",
    topic: "teams",
  },
  "share-intel": {
    title: "Share Intel",
    badge: "1 action",
    summary: "In the same city as another player, give or take the City card matching that city.",
    topic: "share",
  },
  "build-safehouse": {
    title: "Build Safehouse",
    badge: "1 action",
    summary: "Discard the City card matching your city to build a safehouse there. Shields cover and lets you assemble teams.",
    topic: "safehouse",
  },
  "identify-target-city": {
    title: "Identify Target City",
    badge: "1 action",
    summary: "At a safehouse, discard 3 City cards from that region to reveal the region’s unknown target city.",
    topic: "identify",
  },
  "drive-team": {
    title: "Drive / Ferry Team",
    badge: "1 action",
    summary: "Move any CIA team 1 connection along a route from anywhere. Active only in cities matching its affiliation.",
    topic: "teamMove",
  },
  drive: {
    title: "Drive / Ferry",
    badge: "1 action",
    summary: "Move to an adjacent city by land or sea.",
    topic: "drive",
  },
  "commercial-flight": {
    title: "Commercial Flight",
    badge: "1 action",
    summary: "Reveal an Allied City card (keep it) or discard a Neutral City card to move there. No service to Soviet cities.",
    topic: "flights",
  },
  "unrecorded-flight": {
    title: "Unrecorded Flight",
    badge: "1 action",
    summary: "Discard the City card matching your current city to fly to any city on the board, including Soviet cities.",
    topic: "unrecorded",
  },
  "neutralize-agent": {
    title: "Neutralize Agent",
    badge: "1 action",
    summary: "Remove 1 Soviet agent from your current city. A 4th agent in a city triggers an Incident.",
    topic: "agents",
  },
  "acquire-targets": {
    title: "Acquire Targets",
    badge: "1 action",
    summary: "Select an Acquire Target objective. Complete it if active teams cover its required cities; otherwise fail it.",
    topic: "objectives",
  },
  "disrupt-trial": {
    title: "Disrupt Trial",
    badge: "1 action",
    summary: "Resolve the Disrupt Trial objective once active teams cover enough trial cities.",
    topic: "trial",
  },
  "change-alias": {
    title: "Change Alias",
    badge: "1 action",
    summary: "At a safehouse, switch to another identity in your passport while keeping your hand.",
    topic: "change",
  },
  "create-checkpoint": {
    title: "Create Checkpoint",
    badge: "1 action",
    summary: "Discard a City card matching your city’s affiliation to block Pursuit on an adjacent route.",
    topic: "checkpoint",
  },
  "enter-infiltration": {
    title: "Enter / Exit Site",
    badge: "1 action",
    summary: "With an alias matching the city’s affiliation, enter the infiltration site and reveal nearby security, or exit.",
    topic: "infiltration",
  },
  infiltrate: {
    title: "Infiltrate",
    badge: "1 action",
    summary: "Show City cards matching a doorway’s security symbols to move into the next room. You keep shown cards.",
    topic: "security",
  },
  "get-treatment": {
    title: "Get Treatment",
    badge: "1 action",
    summary: "At a safehouse, return 1 Symptom card from your hand to the supply.",
    topic: "treatment",
  },
  "disable-satellite": {
    title: "Disable Satellite",
    badge: "1 action",
    summary: "In a city with a bugged Control Center, remove that region’s Satellite for the rest of the game.",
    topic: "disable",
  },
  "unlock-hatchway": {
    title: "Unlock Hatchway",
    badge: "1 action",
    summary: "Discard City cards with keypad numbers totaling 10 or more to place a Tunnel on a hatchway in your room.",
    topic: "unlock",
  },
  treat: {
    title: "Treat Disease",
    badge: "1 action",
    summary: "With an Allied alias, return 1 disease cube in your current city to the supply.",
    topic: "treat",
  },
  teams: {
    title: "CIA Teams",
    badge: "Rule",
    summary: "Active in cities matching their affiliation — clearing all agents at Mop Up and completing objectives. Any player can move a team 1 city per action.",
    topic: "teams",
  },
  safehouse: {
    title: "Safehouses",
    badge: "Rule",
    summary: "Shield operatives from Surveillance and Incident cover loss, and enable Assemble Team and Identify Target City.",
    topic: "safehouse",
  },
  escalation: {
    title: "Escalation",
    badge: "Event",
    summary: "The Threat level rises. The bottom Threat card’s city gains 3 agents. Intensify shuffles the discards back on top.",
    topic: "escalation",
  },
  threats: {
    title: "Draw Threat Cards",
    badge: "Turn step",
    summary: "Draw Threat cards equal to the Threat level at turn end. Each city gains 1 agent; a 4th triggers an Incident.",
    topic: "threats",
  },
  agents: {
    title: "Soviet Agents",
    badge: "Rule",
    summary: "Placed by Threat cards. Neutralize 1 per action, or let an active team clear them all at Mop Up. A 4th triggers an Incident.",
    topic: "agents",
  },
  incident: {
    title: "Incidents",
    badge: "Rule",
    summary: "Triggered by a 4th agent in a city: places an Incident token, resolves the bottom Threat card, and costs cover unless shielded.",
    topic: "incident",
  },
  surveillance: {
    title: "Surveillance",
    badge: "Rule",
    summary: "At the start of your turn, lose 1 cover per eye in your city unless there is a safehouse there.",
    topic: "surveillance",
  },
  cover: {
    title: "Cover",
    badge: "Rule",
    summary: "Losing cover scratches the next circle on your alias’s cover track. Temporary aliases discard 1 Player card instead.",
    topic: "cover",
  },
  restrictions: {
    title: "Restrictions",
    badge: "Rule",
    summary: "Active Operations cards that stay in play and limit actions or alter rules for this mission.",
    topic: "restrictions",
  },
  "action-tokens": {
    title: "Action Tokens",
    badge: "Free",
    summary: "Spend 1 token during your actions for an extra action. Keep at most 3 tokens after Mop Up.",
    topic: "actionTokens",
  },
  checkpoint: {
    title: "Checkpoints",
    badge: "Rule",
    summary: "Placed on routes between cities to block Pursuit spread during Escalations.",
    topic: "checkpoint",
  },
  disease: {
    title: "Disease Cubes",
    badge: "Rule",
    summary: "Placed by Infection cards. A 4th cube in one city triggers an Outbreak, spreading cubes to every connected city.",
    topic: "infection",
  },
  satellite: {
    title: "Satellites",
    badge: "Rule",
    summary: "Adds +1 Surveillance eye to every city in its region (up to 3) while in play.",
    topic: "satellite",
  },
  symptoms: {
    title: "Symptoms",
    badge: "Rule",
    summary: "Symptoms count toward your hand limit. You can’t share them, swap them or discard them to meet the limit.",
    topic: "symptoms",
  },
} as const satisfies Record<string, Entry>;

export type MechanicId = keyof typeof MECHANICS;

function entryOf(id: MechanicId): MechanicRef {
  const entry = MECHANICS[id];
  return { id, ...entry, symbol: notes[entry.topic].symbol };
}

export const mechanicIndex: readonly MechanicRef[] = (Object.keys(MECHANICS) as MechanicId[]).map(entryOf);

const TOPIC_TO_MECHANIC: Partial<Record<Topic, MechanicId>> = {
  share: "share-intel",
  identify: "identify-target-city",
  teamMove: "drive-team",
  drive: "drive",
  flights: "commercial-flight",
  unrecorded: "unrecorded-flight",
  objectives: "acquire-targets",
  trial: "disrupt-trial",
  change: "change-alias",
  infiltration: "enter-infiltration",
  security: "infiltrate",
  treatment: "get-treatment",
  disable: "disable-satellite",
  unlock: "unlock-hatchway",
  treat: "treat",
  teams: "teams",
  safehouse: "safehouse",
  escalation: "escalation",
  threats: "threats",
  agents: "agents",
  incident: "incident",
  surveillance: "surveillance",
  cover: "cover",
  restrictions: "restrictions",
  actionTokens: "action-tokens",
  checkpoint: "checkpoint",
  infection: "disease",
  satellite: "satellite",
  symptoms: "symptoms",
};

function mechanicForTerm(topic: Topic, matched: string): MechanicId | undefined {
  if (topic === "teams" && /^assemble\b/i.test(matched)) return "assemble-team";
  if (topic === "safehouse" && /^build\b/i.test(matched)) return "build-safehouse";
  if (topic === "agents" && /^neutralize\b/i.test(matched)) return "neutralize-agent";
  if (topic === "checkpoint" && /^create\b/i.test(matched)) return "create-checkpoint";
  return TOPIC_TO_MECHANIC[topic];
}

const EVENT_TIMING_BOILERPLATE = /\b(?:Play (?:any time|during (?:the )?Do Actions(?: step of a turn)?)\.|Not an action\.)/gi;

export function referencedMechanics(
  text: string,
  allowed: (topic: Topic) => boolean = () => true,
  limit = 2,
): MechanicRef[] {
  if (!text.trim()) return [];
  const hits: { index: number; id: MechanicId; action: boolean }[] = [];
  const seenTopics = new Set<Topic>();

  for (const term of ruleTerms(text)) {
    const id = mechanicForTerm(term.topic, text.slice(term.start, term.end));
    if (!id || !allowed(term.topic)) continue;
    const action = MECHANICS[id].badge === "1 action";
    const existing = hits.findIndex((h) => MECHANICS[h.id].topic === term.topic);
    if (existing >= 0) {
      if (action && !hits[existing]!.action) hits[existing] = { index: term.start, id, action };
      continue;
    }
    seenTopics.add(term.topic);
    hits.push({ index: term.start, id, action });
  }

  // Prefer specific named actions when more than `limit` mechanics appear in one description.
  const picked = hits.length <= limit
    ? hits
    : [...hits].sort((a, b) => Number(b.action) - Number(a.action) || a.index - b.index).slice(0, limit);

  return picked
    .sort((a, b) => a.index - b.index)
    .map(({ id }) => entryOf(id));
}

export function cardMechanics(
  card: MechanicCard | null,
  reverse = false,
  allowed: (topic: Topic) => boolean = () => true,
): MechanicRef[] {
  if (!card || reverse) return [];
  const { face } = card;
  switch (face.kind) {
    case "alias":
      return referencedMechanics("ability" in face ? face.ability : "", allowed, 2);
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
      return allowed(MECHANICS["get-treatment"].topic) ? [entryOf("get-treatment")] : [];
    case "relapse":
      return allowed(MECHANICS.symptoms.topic) ? [entryOf("symptoms")] : [];
    default:
      return [];
  }
}
