import type { CityId, RuleId } from "@repo/game";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import { discoveries } from "./discoveries.ts";

export type FieldSymbolId = AnySymbolId | "map" | "player-card" | "threat-card";

export type Illustration =
  | { kind: "city"; city: CityId; pieces: readonly AnySymbolId[] }
  | { kind: "regions" | "opening" | "flights" | "teams-key" | "active-team" | "cover-marks" }
  | { kind: "steps"; steps: readonly { symbol: FieldSymbolId; label: string; copies?: number }[] };

export type FieldNote = {
  title: string;
  symbol: FieldSymbolId;
  figure: Illustration;
  points: readonly [string, string, ...string[]];
  requires?: RuleId | "briefcase" | "chronic" | "relapse" | "deepCover" | "bugs" | "restrictions" | "discretionary" | "annual";
};

export const notes = {
  overview: {
    title: "Mission overview",
    symbol: "target",
    figure: { kind: "steps", steps: [
      { symbol: "agent", label: "Neutralize agents" }, { symbol: "van-allied", label: "Build CIA teams" },
      { symbol: "target", label: "Finish objectives" },
    ] },
    points: [
      "It’s 1962, the height of the Cold War. Fanatical Soviets are building a bioweapon to destroy the West.",
      "Trained in medicine and field ops, you travel the world neutralizing Soviet agents, building CIA teams, and completing each month’s objectives.",
    ],
  },
  map: {
    title: "Affiliations & regions",
    symbol: "map",
    figure: { kind: "regions" },
    points: [
      "Every city has an affiliation badge: Allied (US, NATO, and allies), Neutral, or Soviet. Affiliations govern teams, flights, and other actions.",
      "Each city’s colored pattern marks its region, used to track down unknown target cities.",
    ],
  },
  opening: {
    title: "Threat cards & setup",
    symbol: "threat-card",
    figure: { kind: "opening" },
    points: [
      "Every city has a matching Threat card. Flip nine at setup — the first three place 3 Soviet agents, the next three place 2, and the last three place 1.",
      "Keep an eye on those cities: Escalation shuffles Threat discards right back onto the top of the deck.",
    ],
  },
  agents: {
    title: "Soviet agents",
    symbol: "agent",
    figure: { kind: "city", city: "paris", pieces: ["agent", "agent", "agent"] },
    points: [
      "Drawing a city’s Threat card places a Soviet agent there. Left unchecked, a fourth agent triggers an Incident and can lose the mission.",
      "Spend 1 action to remove 1 agent in your city, or let an active CIA team clear every agent there automatically at turn end.",
      "Agents alone cost no cover — only Surveillance eyes and Incidents threaten your cover.",
    ],
  },
  incident: {
    title: "Incidents (4th agent)",
    symbol: "incident",
    figure: { kind: "city", city: "paris", pieces: ["agent", "agent", "agent", "incident"] },
    points: [
      "A fourth agent leaves 3 agents, places an Incident token, and resolves the bottom Threat card’s effect. Agents never spread to neighbors.",
      "Every operative in that city loses 1 cover unless there is a safehouse there.",
      "The mission ends if you need an agent or an Incident token and none remain.",
    ],
  },
  surveillance: {
    title: "Surveillance",
    symbol: "surveillance",
    figure: { kind: "city", city: "cairo", pieces: ["surveillance"] },
    points: [
      "Surveillance eyes show Soviet monitoring (up to 3 per city; more may be added after campaign games).",
      "At the start of your turn, lose 1 cover for each eye in your city unless there is a safehouse there. Agents alone cost no cover.",
      "Permanent aliases scratch their cover track; Prologue temporary aliases discard 1 Player card per loss instead.",
    ],
  },
  teams: {
    title: "CIA teams",
    symbol: "van-allied",
    figure: { kind: "teams-key" },
    points: [
      "At a safehouse, discard 5 City cards matching its affiliation to build a covert CIA team (represented by an undercover van).",
      "All three team types — Allied, Neutral, and Soviet — work for the CIA, but each only has cover to operate in matching cities.",
      "Once created, any player can move and use any team. Active teams complete most objectives and clear agents at turn end.",
    ],
  },
  safehouse: {
    title: "Safehouses",
    symbol: "safehouse",
    figure: { kind: "city", city: "washington", pieces: ["safehouse"] },
    points: [
      "Discard your current city’s card to build a safehouse there. Washington starts every game with a permanent safehouse.",
      "Safehouses shield you from Surveillance and Incident cover loss, and let you assemble teams and identify hidden targets.",
    ],
  },
  flights: {
    title: "Commercial & unrecorded flights",
    symbol: "allied",
    figure: { kind: "flights" },
    points: [
      "Commercial flight: use the destination city’s card — show and keep it for Allied cities, discard it for Neutral cities. No commercial service to Soviet cities.",
      "Unrecorded flight: discard the card for the city you are leaving to fly anywhere on the board, including Soviet cities.",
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
      "Commercial flights can’t land in Soviet cities. Discard your departure city’s card for an unrecorded flight to any city.",
      "In two actions, fly to Paris (keeping its card) and discard Paris to land in Cairo.",
    ],
  },
  objectives: {
    title: "Objectives & Acquire Targets",
    symbol: "target",
    figure: { kind: "steps", steps: [
      { symbol: "allied", label: "City badge" }, { symbol: "van-allied", label: "Active team" },
      { symbol: "target", label: "Acquire" },
    ] },
    points: [
      "Your primary goal each game is to complete that month’s unique objectives, shown on the right rail.",
      "For most objectives, build a team matching the target city’s affiliation, move it there so it’s active, and spend 1 action to Acquire Targets.",
      "Unknown target cities must be deduced from City cards you see or revealed with Identify Target City.",
    ],
  },
  identify: {
    title: "Unknown target cities",
    symbol: "target",
    figure: { kind: "steps", steps: [
      { symbol: "safehouse", label: "Safehouse" }, { symbol: "target", label: "3 in region" },
      { symbol: "van-allied", label: "Send team" },
    ] },
    points: [
      "Every City card you see in the target’s region rules out that city.",
      "At a safehouse, discard 3 City cards from that region to reveal it (Identify Target City) — or cover likely cities with active teams and acquire (a miss fails the objective).",
    ],
  },
  turn: {
    title: "Your turn",
    symbol: "action",
    figure: { kind: "steps", steps: [
      { symbol: "surveillance", label: "Surveillance" }, { symbol: "action", label: "4 actions" },
      { symbol: "van-allied", label: "Mop Up" },
    ] },
    points: [
      "Start of turn: lose 1 cover per Surveillance eye in your city unless there’s a safehouse. Then take up to 4 actions.",
      "After actions, Mop Up: active teams automatically clear all Soviet agents in their cities. Then draw 2 Player cards and Threat cards equal to the Threat level.",
    ],
  },
  alias: {
    title: "Characters & passports",
    symbol: "cover",
    figure: { kind: "steps", steps: [
      { symbol: "allied", label: "Allied" }, { symbol: "neutral", label: "Neutral" }, { symbol: "soviet", label: "Soviet" },
    ] },
    points: [
      "You travel with passports holding up to three aliases (Allied, Neutral, Soviet), using one at a time. You don’t have to play the same character every game.",
      "In January you create permanent Allied aliases: pick a name and cover occupation (matching the Prologue’s abilities; specialization unlocks later). Wardrobe disguises are purely cosmetic.",
      "If every active alias on a character is burned, choose another character or a temporary alias at game start.",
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
