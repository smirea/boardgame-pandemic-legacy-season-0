import { decisionOwner, findEventCardInHand, reject, type Command, type Decision, type PassportColor, type PlayerId, type PlayerView, type SeatId, type World } from "@repo/game";
import { allReady, createTableState, setReady } from "@stefan.inc/boardgame-engine";
import { isEqual } from "es-toolkit";

export type Advance = { type: "ADVANCE"; player: PlayerId };
export type Proposal = Command | Advance;
export type Ballots = readonly Proposal[];

export function signingOrder(source: World | PlayerView) {
  return source.table.seats.map(({ seat }) => {
    const color = source.campaign.seating.find((s) => s.seat === seat)?.passport;
    if (!color) throw new Error(`Missing passport for seat ${seat} during alias creation`);
    return color;
  });
}

export function nextPassport(order: readonly PassportColor[], signed: Extract<Decision, { t: "create-aliases" }>["signed"]) {
  return order.find((color) => !signed?.[color]);
}

export function exchangeOffer(choice?: Proposal) {
  if (choice?.type === "ACTION" && choice.action.a === "share-intel") return choice.action;
  if (choice?.type === "PLAY" && choice.play.e === "encoded-messages") return choice.play;
}

export function exchangeSource(world: World | PlayerView, choice?: Proposal) {
  const offer = exchangeOffer(choice);
  if (!offer) return;
  return "a" in offer ? world.game?.active
    : world.game?.seats.find(s => findEventCardInHand(world, s, offer.e));
}

export function participants(seats: World["table"]["seats"], source?: SeatId, choice?: Proposal) {
  const exchange = exchangeOffer(choice);
  if (!exchange) return seats;
  return seats.filter(s => s.seat === source || ("a" in exchange ? s.seat === exchange.target
    : s.seat === exchange.seatA || s.seat === exchange.seatB));
}

function revisesOwnCard(seats: World["table"]["seats"], pending: Proposal, choice: Proposal) {
  const first = exchangeOffer(pending);
  const next = exchangeOffer(choice);
  if (!first || !next || !("e" in first) || !("e" in next)) return false;
  const controls = (seat: SeatId) => seats.some(s => s.seat === seat && s.player === choice.player);
  return first.seatA === next.seatA && first.seatB === next.seatB &&
    (first.cardA === next.cardA || controls(next.seatA)) &&
    (first.cardB === next.cardB || controls(next.seatB));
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
    case "PLAY":
      return !!exchangeOffer(cmd);
    case "DECIDE":
      return !decisionOwner(world) && cmd.answer.t !== "create-aliases";
    default:
      return false;
  }
}

export function continuingSwap(before: World, after: World, ballots: Ballots): Ballots {
  const offer = ballots[0];
  if (offer?.type !== "PLAY" || offer.play.e !== "encoded-messages" || !before.game || !after.game ||
    before.game.turn !== after.game.turn || before.game.active !== after.game.active) return [];
  const source = exchangeSource(before, offer);
  if (!source || source !== exchangeSource(after, offer)) return [];
  const player = after.table.seats.find(s => s.seat === source)?.player;
  if (!player || reject(after, { ...offer, player })) return [];
  return ballots;
}

export function sameProposal(a: Proposal, b: Proposal): boolean {
  const one = exchangeOffer(a);
  const other = exchangeOffer(b);
  if (one && other && "a" in one && "a" in other) return one.target === other.target && one.card === other.card &&
    one.direction === other.direction && one.extraDiscard === other.extraDiscard;
  return isEqual({ ...a, player: b.player }, b);
}

export function vote(
  seats: World["table"]["seats"],
  ballots: Ballots,
  choice: Proposal,
  source?: SeatId,
): { ballots: Ballots; agreed: boolean; refusal?: string } {
  const table = createTableState();
  table.seats = participants(seats, source, choice);
  const exchange = exchangeOffer(choice);
  if (exchange) {
    const holder = table.seats.find(s => s.seat === source)?.player;
    const pending = ballots[0];
    const same = pending && sameProposal(pending, choice);
    if (!holder || table.seats.length < 2 || !table.seats.some(s => s.player === choice.player) ||
      (choice.player !== holder && !same && !(pending && revisesOwnCard(seats, pending, choice)))) {
      return { ballots, agreed: false, refusal: "This exchange is no longer open to you" };
    }
    if (!same) ballots = [];
  }
  const next = [...ballots.filter((b) => b.player !== choice.player), choice];
  for (const ballot of next) {
    if (!sameProposal(choice, ballot)) continue;
    const reason = setReady(table, ballot.player, true);
    if (reason) throw new Error(reason);
  }
  return { ballots: next, agreed: allReady(table) };
}
