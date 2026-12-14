import { SEAT_IDS, type Command, type PlayerId, type SeatId, type TableSeat, type TableUndoVote } from "@repo/game";
import { briefingCopy } from "#lib/story/digital.ts";
import { isStoryReading, isWrittenReading } from "#lib/story/dispositions.ts";
import type { Moment, Presentation } from "./presentation.ts";
import { castVote, createTableState, startVote, tablePlayers, type TableVote, type VoteChoice, voteOutcome } from "@stefan.inc/boardgame-engine";

// The game and recordings keep the operative's identity. Only the room changes who can act for it.
export type Assignment = { player: PlayerId; by: PlayerId; name: string };
type Person = { id: PlayerId; name: string };
export type SeatRequest = {
  seat: SeatId;
  candidate: Person;
  voters: PlayerId[];
  vote: TableVote;
};
export type Attendance = {
  host: PlayerId;
  present: Person[];
  assignments: readonly Assignment[];
  request: SeatRequest | null;
};
export type SeatIntent =
  | { kind: "add"; seat: SeatId }
  | { kind: "request"; seat: SeatId }
  | { kind: "approve" | "withdraw" | "decline"; id: string };

export function parseAssignments(raw: unknown, seats: TableSeat[]): Assignment[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > seats.length) throw new Error("Invalid seat assignments");
  const taken = new Set<string>();
  return raw.map((item) => {
    if (!item || !seats.some((s) => s.player === item.player) || taken.has(item.player) ||
        typeof item.by !== "string" || !item.by || item.by === item.player ||
        typeof item.name !== "string" || !item.name.trim()) throw new Error("Invalid seat assignment");
    taken.add(item.player);
    return { player: item.player, by: item.by, name: item.name };
  });
}

export function controller(attendance: Attendance | null, player: PlayerId): PlayerId {
  return attendance?.assignments.find((entry) => entry.player === player)?.by ?? player;
}

export function voterSeats(seats: TableSeat[], attendance: Attendance | null): TableSeat[] {
  if (!attendance) return seats;
  return seats.map((entry) => {
    const assignment = attendance.assignments.find((a) => a.player === entry.player);
    if (!assignment) return entry;
    const player = assignment.by;
    const name = seats.find((s) => s.player === player)?.name ??
      attendance.present.find((p) => p.id === player)?.name ?? assignment.name;
    return { seat: entry.seat, player, name };
  });
}

export function drawNarrationMaster(seats: TableSeat[], attendance: Attendance | null): PlayerId {
  const people = tablePlayers({ seats: voterSeats(seats, attendance) });
  const person = people[Math.floor(Math.random() * people.length)];
  if (!person) throw new Error("Cannot assign a Narration Master without players");
  // Anchor the role to the person's own operative so covering a second seat never gives it away.
  const held = heldSeats(seats, attendance, person);
  return (held.find(s => s.player === person) ?? held[0]!).player;
}

export function isCoverCheck(moment: Moment | null | undefined): moment is Extract<Moment, { kind: "scratch" | "mark" }> {
  return moment?.kind === "scratch" || moment?.kind === "mark";
}

type StoryMoment = Moment & { ordinary?: true };

function spoken(moment: Moment): moment is Extract<Moment, { kind: "reading" }> {
  return moment.kind === "reading" && moment.sheet === undefined && !moment.assessment &&
    isStoryReading(moment.reading.ref) && !isWrittenReading(moment.reading.ref);
}

export function ordinaryDialogue(current: Moment, next: Moment | undefined, choice: boolean) {
  if (!spoken(current)) return false;
  if (!next) return !choice;
  if (!spoken(next)) return false;
  const copy = briefingCopy(next.reading, next.line);
  const turnsCard = current.reading.kind === "legacy" && current.reading.id === next.reading.id &&
    current.reading.text !== next.reading.text;
  return !copy?.photo && !copy?.detail && !turnsCard;
}

// Only the host sees the next card, the hidden steps between readings and the pending decision.
export function storyMoment(pending: Pick<Presentation, "moments" | "index" | "packet" | "cues">, choice: boolean): StoryMoment {
  const { moments, index, packet, cues } = pending;
  const current = moments[index]!;
  const position = packet.positions[index]!;
  if ((packet.positions[index + 1] ?? packet.steps.length) !== position + 1 ||
      cues[index + 1]?.some(cue => cue.cue !== "reading-modal")) return current;
  return ordinaryDialogue(current, moments[index + 1], choice) ? { ...current, ordinary: true } : current;
}

export function storyLeader(moment: StoryMoment | null, master: PlayerId | null, attendance: Attendance | null) {
  if (!attendance || !moment || moment.kind === "ready" || isCoverCheck(moment)) return null;
  if (moment.kind === "reading" && moment.ordinary) return null;
  if (!master) throw new Error("Missing Narration Master for shared story");
  return controller(attendance, master);
}

export function heldSeats(seats: TableSeat[], attendance: Attendance | null, person: PlayerId): TableSeat[] {
  return attendance ? seats.filter((s) => controller(attendance, s.player) === person) : seats;
}

export function isPresent(attendance: Attendance | null, player: PlayerId) {
  return !attendance || attendance.present.some((p) => p.id === controller(attendance, player));
}

export function permission(seats: TableSeat[], attendance: Attendance, actor: PlayerId, command: Command): string | null {
  const owned = heldSeats(seats, attendance, actor);
  if (!attendance.present.some((p) => p.id === actor)) return "Rejoin the table to play";
  if (command.type === "JOIN") {
    if (command.player !== actor || owned.length) return "Use your own seat";
    return null;
  }
  if (!owned.some((s) => s.player === command.player)) return "Not your seat";
  if (command.type === "TAKE_SEAT" && !owned.some((s) => s.player === command.player && s.seat === command.seat)) {
    return "The table must approve a handover";
  }
  if (command.type === "ASSIGN_PASSPORT" && actor !== attendance.host) return "Only the host can reassign passports";
  return null;
}

export function canRequest(attendance: Attendance, entry: TableSeat, candidate: PlayerId) {
  const owner = controller(attendance, entry.player);
  return owner !== candidate && (entry.player === candidate || !isPresent(attendance, entry.player));
}

function electorate(seats: TableSeat[], attendance: Attendance) {
  const people = tablePlayers({ seats: voterSeats(seats, attendance) })
    .filter((id) => attendance.present.some((p) => p.id === id));
  return people.length ? people : [attendance.host];
}

export function currentRequest(seats: TableSeat[], attendance: Attendance): SeatRequest | null {
  const pending = attendance.request;
  if (!pending) return null;
  const entry = seats.find((s) => s.seat === pending.seat);
  const id = pending.candidate.id;
  if (!entry || !canRequest(attendance, entry, id) || !attendance.present.some((p) => p.id === id)) return null;
  const voters = electorate(seats, attendance);
  return voters.length === pending.voters.length && voters.every((v) => pending.voters.includes(v)) ? pending : null;
}

function votingTable(voters: PlayerId[]) {
  const table = createTableState();
  table.seats = voters.map((player, i) => ({ seat: SEAT_IDS[i]!, player, name: player }));
  return table;
}

export function requestSeatChange(
  seats: TableSeat[], attendance: Attendance, actor: PlayerId,
  action: Exclude<SeatIntent, { kind: "add" }>, newId: () => string,
): Attendance | string {
  let pending = currentRequest(seats, attendance);
  if (action.kind === "request") {
    if (pending) return "Resolve the open seat request first";
    const seat = seats.find((s) => s.seat === action.seat);
    const candidate = attendance.present.find((p) => p.id === actor);
    if (!candidate || !seat || !canRequest(attendance, seat, actor)) return "That seat is occupied";
    const voters = electorate(seats, attendance);
    const vote = startVote(votingTable(voters), { id: newId(), kind: "seat", by: actor, autoYesByProposer: voters.includes(actor) });
    pending = { seat: seat.seat, candidate, voters, vote };
  } else {
    if (!pending || action.id !== pending.vote.id) return "That seat request has closed";
    const voter = pending.voters.includes(actor);
    if ((action.kind === "decline" && voter) || (action.kind === "withdraw" && pending.candidate.id === actor)) {
      return { ...attendance, request: null };
    }
    if (!voter || action.kind === "decline") return "Only seated people can approve a handover";
    const table = votingTable(pending.voters);
    const vote = { ...pending.vote, votes: { ...pending.vote.votes } };
    table.votes[vote.id] = vote;
    const result = castVote(table, vote.id, actor, action.kind === "approve" ? "yes" : null);
    if (result.error) return result.error;
    pending = { ...pending, vote };
  }
  const table = votingTable(pending.voters);
  if (voteOutcome(table, pending.vote) !== "passed") return { ...attendance, request: pending };
  const { player } = seats.find((entry) => entry.seat === pending.seat)!;
  const assignments = attendance.assignments.filter((entry) => entry.player !== player);
  if (player !== pending.candidate.id) {
    assignments.push({ player, by: pending.candidate.id, name: pending.candidate.name });
  }
  return { ...attendance, assignments, request: null };
}

export function reconcileUndoVote(
  seats: TableSeat[],
  previous: Attendance,
  next: Attendance,
  vote: TableUndoVote | null,
): TableUndoVote | null {
  if (!vote) return null;
  const gained = new Set<PlayerId>();
  for (const entry of seats) {
    const prevCtrl = controller(previous, entry.player);
    const nextCtrl = controller(next, entry.player);
    if (prevCtrl !== nextCtrl) gained.add(nextCtrl);
  }
  const votes: Record<string, VoteChoice> = {};
  for (const entry of seats) {
    const prevCtrl = controller(previous, entry.player);
    const nextCtrl = controller(next, entry.player);
    if (prevCtrl !== nextCtrl || gained.has(nextCtrl)) continue;
    const choice = vote.votes[entry.player];
    if (choice) votes[entry.player] = choice;
  }
  let by = vote.by;
  if (by !== null) {
    const proposer = controller(previous, by);
    if (controller(next, by) !== proposer) {
      by = heldSeats(seats, next, proposer)[0]?.player ?? null;
    }
  }
  return { ...vote, by, votes };
}
