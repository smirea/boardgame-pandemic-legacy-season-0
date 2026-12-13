import { decisionOwner, pack, type Command, type Decision, type PassportColor, type PlayerId, type PlayerView, type World } from "@repo/game";
import { allReady, createTableState, setReady } from "@stefan.inc/boardgame-engine";
import { isEqual } from "es-toolkit";

export type Advance = { type: "ADVANCE"; player: PlayerId };
export type Proposal = Command | Advance;
export type Ballots = readonly Proposal[];

export function describeFundingEdit(game: NonNullable<World["game"]>, command: Extract<Command, { type: "PICK_EVENTS" }>) {
  const removed = game.pickedEvents.filter(id => !command.events.includes(id));
  const added = command.events.filter(id => !game.pickedEvents.includes(id));
  const boxes = (command.discretionaryBoxes ?? 0) - game.discretionaryCheckedThisGame;
  if (!boxes && added.length + removed.length === 1) {
    const event = (added[0] ?? removed[0])!;
    return `${added.length ? "added" : "removed"} ${pack.eventById[event].name}`;
  }
  if (!added.length && !removed.length && Math.abs(boxes) === 1) {
    return boxes > 0 ? "marked a discretionary box" : "returned a discretionary box";
  }
  return "updated the Event selection";
}

export function signingOrder(source: World | PlayerView) {
  return source.campaign.seating.map(({ seat, passport }) => {
    if (!passport) throw new Error(`Missing passport for seat ${seat} during alias creation`);
    return passport;
  });
}

export function nextPassport(order: readonly PassportColor[], signed: Extract<Decision, { t: "create-aliases" }>["signed"]) {
  return order.find((color) => !signed?.[color]);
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
    case "DECIDE":
      return !decisionOwner(world);
    default:
      return false;
  }
}

export function sameProposal(a: Proposal, b: Proposal): boolean {
  return isEqual({ ...a, player: b.player }, b);
}

export function vote(
  seats: World["table"]["seats"],
  ballots: Ballots,
  choice: Proposal,
): { ballots: Ballots; agreed: boolean } {
  const table = createTableState();
  table.seats = seats;
  const next = [...ballots.filter((b) => b.player !== choice.player), choice];
  for (const ballot of next) {
    if (!sameProposal(choice, ballot)) continue;
    const reason = setReady(table, ballot.player, true);
    if (reason) throw new Error(reason);
  }
  return { ballots: next, agreed: allReady(table) };
}
