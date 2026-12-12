import { decisionOwner, type Action, type Command, type PlayerId, type SeatId, type World } from "@repo/game";
import { allReady, createTableState, setReady } from "@stefan.inc/boardgame-engine";
import { isEqual } from "es-toolkit";

export type Advance = { type: "ADVANCE"; player: PlayerId };
export type Proposal = Command | Advance;
export type Ballots = readonly Proposal[];

type Intel = Extract<Action, { a: "share-intel" }>;

export function intelOffer(choice?: Proposal): Intel | undefined {
  if (choice?.type === "ACTION" && choice.action.a === "share-intel") return choice.action;
}

export function participants(seats: World["table"]["seats"], active?: SeatId, choice?: Proposal) {
  const exchange = intelOffer(choice);
  return exchange ? seats.filter(s => s.seat === active || s.seat === exchange.target) : seats;
}

export function requiresAgreement(world: World, cmd: Command): boolean {
  switch (cmd.type) {
    case "BEGIN_JANUARY":
    case "START_GAME":
    case "CONFIRM_EVENTS":
    case "CONTINUE":
    case "FINISH_UPKEEP":
    case "RESOLVE_DOOR_14":
      return true;
    case "ACTION":
      return !!intelOffer(cmd);
    case "DECIDE":
      return !decisionOwner(world) && cmd.answer.t !== "create-aliases";
    default:
      return false;
  }
}

export function sameProposal(a: Proposal, b: Proposal): boolean {
  const one = intelOffer(a);
  const other = intelOffer(b);
  if (one && other) return one.target === other.target && one.card === other.card &&
    one.direction === other.direction && one.extraDiscard === other.extraDiscard;
  return isEqual({ ...a, player: b.player }, b);
}

export function vote(
  seats: World["table"]["seats"],
  ballots: Ballots,
  choice: Proposal,
  active?: SeatId,
): { ballots: Ballots; agreed: boolean; refusal?: string } {
  const table = createTableState();
  table.seats = participants(seats, active, choice);
  if (intelOffer(choice)) {
    const proposer = table.seats.find(s => s.seat === active)?.player;
    if (!proposer || table.seats.length !== 2 || !table.seats.some(s => s.player === choice.player) ||
      (choice.player !== proposer && !ballots.some(b => b.player === proposer && sameProposal(b, choice)))) {
      return { ballots, agreed: false, refusal: "This exchange is no longer open to you" };
    }
  }
  const next = [...ballots.filter((b) => b.player !== choice.player), choice];
  for (const ballot of next) {
    if (!sameProposal(choice, ballot)) continue;
    const reason = setReady(table, ballot.player, true);
    if (reason) throw new Error(reason);
  }
  return { ballots: next, agreed: allReady(table) };
}
