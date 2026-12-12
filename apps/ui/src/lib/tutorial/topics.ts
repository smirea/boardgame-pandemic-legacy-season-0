import type { CityId, RuleId } from "@repo/game";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import { discoveries } from "./discoveries.ts";

export type FieldSymbolId = AnySymbolId | "map" | "player-card" | "threat-card";

export type Illustration =
  | { kind: "city"; city: CityId; pieces: readonly AnySymbolId[] }
  | { kind: "regions" | "opening" | "flights" }
  | { kind: "steps"; steps: readonly { symbol: FieldSymbolId; label: string; copies?: number }[] };

export type FieldNote = {
  title: string;
  symbol: FieldSymbolId;
  figure: Illustration;
  points: readonly [string, string, ...string[]];
  requires?: RuleId | "briefcase" | "chronic" | "relapse" | "deepCover" | "bugs" | "restrictions" | "discretionary" | "annual";
};

export const notes = {
  map: {
    title: "Read the map",
    symbol: "map",
    figure: { kind: "regions" },
    points: [
      "Pattern = region for clues. Badge = affiliation for teams.",
      "Flying commercially? Show or discard the destination card as above.",
    ],
  },
  opening: {
    title: "Flip nine Threat cards",
    symbol: "threat-card",
    figure: { kind: "opening" },
    points: [
      "Turn over a Threat card. Its city gets the agents shown above.",
      "Keep an eye on those cities. Escalation brings these cards back.",
    ],
  },
  agents: {
    title: "Soviet agents",
    symbol: "agent",
    figure: { kind: "city", city: "paris", pieces: ["agent", "agent", "agent"] },
    points: [
      "Threats place them at setup and turn end. A fourth triggers an Incident.",
      "At turn start, eyes cost cover. Agents alone don’t.",
      "Remove one here for one action. An active team clears all at Mop Up.",
    ],
  },
  incident: {
    title: "A fourth agent triggers an Incident",
    symbol: "incident",
    figure: { kind: "city", city: "paris", pieces: ["agent", "agent", "agent", "incident"] },
    points: [
      "Leave three agents and mark the city. Everyone there loses one cover unless sheltered by a safehouse.",
      "Apply the bottom Threat card’s effect. Agents don’t spread to neighbors.",
      "The mission ends if you need an agent or an Incident token and none are left.",
    ],
  },
  surveillance: {
    title: "Check surveillance first",
    symbol: "surveillance",
    figure: { kind: "city", city: "cairo", pieces: ["surveillance"] },
    points: [
      "Start here and lose one cover per eye. Agents alone cost no cover. A safehouse shields you.",
      "With a temporary alias, discard a card per loss if able.",
    ],
  },
  teams: {
    title: "Teams",
    symbol: "van-allied",
    figure: { kind: "steps", steps: [
      { symbol: "safehouse", label: "Safehouse" }, { symbol: "allied", label: "5 matching cards" },
      { symbol: "van-allied", label: "Team" },
    ] },
    points: [
      "Discard five City cards matching your safehouse’s affiliation. Anyone can drive the van.",
      "In a matching city it can acquire targets and clears all agents at Mop Up.",
    ],
  },
  safehouse: {
    title: "Safehouses",
    symbol: "safehouse",
    figure: { kind: "city", city: "washington", pieces: ["safehouse"] },
    points: [
      "Discard your city’s card to build here. A safehouse blocks local surveillance and Incident cover loss.",
      "Assemble teams and identify hidden targets here. Washington starts with one.",
    ],
  },
  flights: {
    title: "Commercial flights",
    symbol: "allied",
    figure: { kind: "flights" },
    points: [
      "Use the destination’s City card. For an Allied city, show the card and keep it.",
      "To fly anywhere, discard the card for the city you’re leaving instead.",
    ],
  },
  unrecorded: {
    title: "Flying into Soviet cities",
    symbol: "soviet",
    figure: { kind: "steps", steps: [
      { symbol: "allied", label: "Show Paris" }, { symbol: "allied", label: "Discard Paris" },
      { symbol: "soviet", label: "Land in Cairo" },
    ] },
    points: [
      "Commercial flights can’t land here. Discard your departure city’s card for an unrecorded flight.",
      "In two actions, fly to Paris and use that same card to reach Cairo.",
    ],
  },
  objectives: {
    title: "Acquire targets",
    symbol: "target",
    figure: { kind: "steps", steps: [
      { symbol: "allied", label: "City badge" }, { symbol: "van-allied", label: "Matching team" },
      { symbol: "target", label: "Acquire" },
    ] },
    points: [
      "Check the objective for the cities and number of teams you need.",
      "Position matching teams. Spend one action to acquire one objective’s targets.",
    ],
  },
  identify: {
    title: "Find a hidden target",
    symbol: "target",
    figure: { kind: "steps", steps: [
      { symbol: "safehouse", label: "Safehouse" }, { symbol: "target", label: "3 in the region" },
      { symbol: "van-allied", label: "Send a team" },
    ] },
    points: [
      "Each City card you see rules out that city. At a safehouse, discard three cards from its region to reveal the target there.",
      "Or cover likely cities with teams and acquire. A miss fails the objective.",
    ],
  },
  turn: {
    title: "Your turn",
    symbol: "action",
    figure: { kind: "steps", steps: [
      { symbol: "surveillance", label: "Check eyes" }, { symbol: "action", label: "4 actions" },
      { symbol: "van-allied", label: "Mop Up" },
    ] },
    points: [
      "Take up to four actions, then active teams clear agents.",
      "Draw two player cards, then Threat cards equal to the Threat level.",
    ],
  },
  alias: {
    title: "Your alias",
    symbol: "cover",
    figure: { kind: "steps", steps: [
      { symbol: "allied", label: "Identity" }, { symbol: "action", label: "Occupation" }, { symbol: "cover", label: "Cover" },
    ] },
    points: [
      "The occupation on your active alias gives you a special ability.",
      "Losses scratch cover on that alias. Check the mark you uncover.",
    ],
  },
  share: {
    title: "Share intel",
    symbol: "player-card",
    figure: { kind: "city", city: "paris", pieces: ["allied"] },
    points: [
      "Meet in the same city. Give or take that city’s card if both players agree.",
      "Spend one action. If the recipient goes over their hand limit, they must make room now.",
    ],
  },
  threats: {
    title: "Draw Threat cards",
    symbol: "threat-card",
    figure: { kind: "city", city: "cairo", pieces: ["agent"] },
    points: [
      "Draw one at a time up to the Threat level. Each city drawn gets one agent.",
      "A fourth would trigger an Incident. Needing an agent or Incident token when none remain ends the game.",
    ],
  },
  escalation: {
    title: "Escalation",
    symbol: "agent",
    figure: { kind: "steps", steps: [
      { symbol: "action", label: "Raise Threat" }, { symbol: "agent", label: "Add three" },
      { symbol: "threat-card", label: "Intensify", copies: 3 },
    ] },
    points: [
      "Advance the Threat marker. Draw from the bottom and add three agents to that city.",
      "Shuffle the Threat discards back on top. Those cities are at risk again.",
    ],
  },
  events: {
    title: "Events",
    symbol: "player-card",
    figure: { kind: "steps", steps: [
      { symbol: "action", label: "Free play" }, { symbol: "target", label: "Resolve effect" },
    ] },
    points: [
      "Funding determines how many Events go in the player deck.",
      "Playing one costs no action. Follow the card’s timing, even on another player’s turn.",
    ],
  },
  ...discoveries,
} as const satisfies Record<string, FieldNote>;

export type Topic = keyof typeof notes;
