import type { CityId, Phase, PlayerView } from "@repo/game";
import type { Pile } from "#lib/scene/cardMoves.ts";
import type { Topic } from "./topics.ts";

export type Landmark = "objectives" | "actions";
type Target = { pile: Pile } | { city: CityId | "last-threat" } | { landmark: Landmark };
type Step = { topic: Topic; target: Target; afterDraw?: number; example?: "known-target" };
export type Sequence = {
  id: string;
  phase?: Phase;
  decision?: NonNullable<NonNullable<PlayerView["game"]>["pendingTop"]>["t"];
  opening?: boolean;
  actionsLeft?: number;
  steps: readonly [Step, ...Step[]];
};

export const sequences: readonly Sequence[] = [
  {
    id: "setup", phase: "setup.threat", opening: true,
    steps: [
      { topic: "map", target: { city: "washington" } },
      { topic: "opening", target: { pile: "threat" }, afterDraw: 1 },
      { topic: "agents", target: { city: "last-threat" }, afterDraw: 2 },
      { topic: "incident", target: { pile: "reserve" }, afterDraw: 3 },
      { topic: "surveillance", target: { city: "cairo" }, afterDraw: 5 },
      { topic: "teams", target: { city: "washington" }, afterDraw: 7 },
      { topic: "flights", target: { city: "paris" }, afterDraw: 8 },
    ],
  },
  {
    id: "first-turn", phase: "playing.actions", opening: true, actionsLeft: 4,
    steps: [
      { topic: "turn", target: { landmark: "actions" } },
      { topic: "objectives", target: { landmark: "objectives" }, example: "known-target" },
      { topic: "identify", target: { city: "washington" } },
    ],
  },
  {
    id: "escalation", decision: "escalation",
    steps: [{ topic: "escalation", target: { pile: "threat" } }],
  },
];

export function sequenceFor(view: PlayerView) {
  const game = view.game;
  if (!game || !view.viewerSeat || game.outcome) return;
  return sequences.find(s => (!s.phase || s.phase === view.phase) && game.pendingTop?.t === s.decision &&
    (s.actionsLeft === undefined || game.actionsLeft === s.actionsLeft) &&
    (!s.opening || (view.campaign.month <= 1 && view.campaign.results.length === 0 && game.turn <= 1)));
}
