import type { CityId, Phase, PlayerView } from "@repo/game";
import type { Pile } from "#lib/scene/cardMoves.ts";
import type { FieldGuideSection, Guide } from "./guide.svelte.ts";
import type { Topic } from "./topics.ts";

export type Landmark = "objectives" | "actions" | "tools" | "passport";
type Target = { pile: Pile } | { city: CityId | "last-threat" } | { landmark: Landmark };
type Step = { topic: Topic; target: Target; afterDraw?: number; prompt?: string; example?: "known-target" };
export type Sequence = {
  id: string;
  phase?: Phase;
  decision?: NonNullable<NonNullable<PlayerView["game"]>["pendingTop"]>["t"];
  month?: number;
  opening?: boolean;
  afterSeen?: string;
  beforeSeen?: string;
  actionsLeft?: number;
  activeSeat?: boolean;
  onceVisible?: boolean;
  steps: readonly [Step, ...Step[]];
};

export const forgeSequence = {
  id: "forge/allied",
  label: "create-aliases",
  steps: ["creatingAlias", "cover", "assets"] as readonly [Topic, ...Topic[]],
} as const;

export const sequences: readonly Sequence[] = [
  {
    id: "setup", phase: "setup.threat", opening: true,
    steps: [
      { topic: "overview", target: { landmark: "objectives" }, prompt: "Start in Washington. Flip nine Threat cards from the red pile, one at a time, while reading along." },
      { topic: "map", target: { city: "washington" }, afterDraw: 1 },
      { topic: "opening", target: { pile: "threat" }, afterDraw: 2 },
      { topic: "agents", target: { city: "last-threat" }, afterDraw: 3 },
      { topic: "incident", target: { pile: "reserve" }, afterDraw: 4 },
      { topic: "teams", target: { city: "washington" }, afterDraw: 5 },
      { topic: "teamMove", target: { city: "cairo" }, afterDraw: 6 },
      { topic: "surveillance", target: { city: "cairo" }, afterDraw: 7 },
      { topic: "flights", target: { city: "paris" }, afterDraw: 8 },
    ],
  },
  {
    id: "first-turn", phase: "playing.actions", month: 0, opening: true, activeSeat: true, actionsLeft: 4,
    steps: [
      { topic: "turn", target: { landmark: "actions" } },
      { topic: "objectives", target: { landmark: "objectives" }, example: "known-target" },
      { topic: "identify", target: { city: "washington" } },
      { topic: "temporary", target: { landmark: "passport" } },
    ],
  },
  {
    id: "january-first-turn", phase: "playing.actions", month: 1, opening: true, activeSeat: true, actionsLeft: 4,
    beforeSeen: "sequence/first-turn",
    steps: [
      { topic: "turn", target: { landmark: "actions" } },
      { topic: "objectives", target: { landmark: "objectives" }, example: "known-target" },
      { topic: "identify", target: { city: "washington" } },
      { topic: "cover", target: { landmark: "passport" } },
      { topic: "assets", target: { city: "washington" } },
    ],
  },
  {
    id: "january-passports", phase: "playing.actions", month: 1, opening: true, activeSeat: true, actionsLeft: 4,
    afterSeen: "sequence/first-turn",
    steps: [
      { topic: "cover", target: { landmark: "passport" }, prompt: "Permanent passports are now in play — your cover circles appear on your portrait below." },
      { topic: "surveillance", target: { city: "cairo" } },
      { topic: "assets", target: { city: "washington" } },
    ],
  },
  {
    id: "escalation", decision: "escalation", onceVisible: true,
    steps: [{ topic: "escalation", target: { pile: "threat" } }],
  },
];

export function handbookSectionFor(topic: Topic): FieldGuideSection {
  if (topic === "objectives" || topic === "identify" || topic === "teams" || topic === "teamMove") return "teams";
  if (topic === "turn" || topic === "safehouse" || topic === "flights" || topic === "unrecorded" || topic === "events") return "turns";
  if (topic === "alias" || topic === "creatingAlias" || topic === "temporary" || topic === "surveillance" || topic === "cover" || topic === "assets") return "characters";
  return "concepts";
}

export function sequenceFor(view: PlayerView, guide?: Pick<Guide, "seen">) {
  const game = view.game;
  if (!game || !view.viewerSeat || game.outcome) return;
  const openingRun = view.campaign.month <= 1 &&
    view.campaign.results.every(r => r.month === 0) &&
    game.turn <= view.table.seats.length;
  return sequences.find(s => (!s.phase || s.phase === view.phase) && game.pendingTop?.t === s.decision &&
    (s.month === undefined || view.campaign.month === s.month) &&
    (s.actionsLeft === undefined || game.actionsLeft === s.actionsLeft) &&
    (!s.activeSeat || view.viewerSeat === game.active) &&
    (!s.opening || openingRun) &&
    (!s.afterSeen || !!guide?.seen(s.afterSeen)) &&
    (!s.beforeSeen || !guide?.seen(s.beforeSeen)));
}
