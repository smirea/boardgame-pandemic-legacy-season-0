import { entriesSince } from "@stefan.inc/boardgame-engine";
import { phaseOf } from "./helpers";
import type {
  Affiliation,
  BoxId,
  CardId,
  CityId,
  DoorId,
  EventId,
  InfiltrationSiteId,
  PassportColor,
  RegionId,
  RoomId,
  SeatId,
  TeamId,
} from "./ids";
import type { LogEntry, Phase, ReadingKind, World } from "./state";

/**
 * Ordered UI/animation cues derived from a single Effect Stack transition.
 * Consumed by UI, animation, story, and audio layers without reverse-engineering raw state diffs.
 */
export type AnimationCue =
  | { cue: "phase-change"; from: Phase; to: Phase }
  | { cue: "turn-changed"; turn: number; seat: SeatId }
  | { cue: "reading-modal"; readingId: number; kind: ReadingKind; ref: string; title: string }
  | { cue: "box-opened"; box: BoxId }
  | { cue: "door-opened"; door: DoorId }
  | { cue: "pawn-move"; seat: SeatId; from: CityId; to: CityId; by: string }
  | { cue: "team-move"; team: TeamId; from: CityId | null; to: CityId; by: string }
  | { cue: "card-drawn"; seat: SeatId; cards: CardId[] }
  | { cue: "threat-drawn"; city: CityId; card: string; effect: string }
  | { cue: "event-played"; seat: SeatId; event: EventId; detail: string }
  | { cue: "symptom-changed"; seat: SeatId; action: "gained" | "returned"; name: string }
  | { cue: "agents-changed"; city: CityId; from: number; to: number }
  | { cue: "cubes-changed"; city: CityId; from: number; to: number }
  | { cue: "safehouse-changed"; city: CityId; present: boolean }
  | { cue: "surveillance-changed"; city: CityId; from: number; to: number }
  | { cue: "city-exposed"; city: CityId; intensity: number }
  | { cue: "city-contaminated"; city: CityId }
  | { cue: "control-center-changed"; city: CityId; present: boolean }
  | { cue: "checkpoint-changed"; edge: [CityId, CityId]; present: boolean }
  | { cue: "pursuit-changed"; city: CityId; present: boolean }
  | { cue: "incident"; city: CityId; bottomCard: string; title: string; detail: string }
  | { cue: "outbreak"; city: CityId; chain: boolean }
  | { cue: "escalation"; step: string; detail: string }
  | { cue: "satellite"; region: RegionId; action: "launched" | "disabled" | "removed" | "destroyed" }
  | { cue: "cover-scratch"; seat: SeatId; result: string; source: string }
  | { cue: "alias-burned"; seat: SeatId; passport: PassportColor; alias: Affiliation }
  | { cue: "infiltration-step"; seat: SeatId; site: InfiltrationSiteId; room: RoomId; detail: string }
  | { cue: "objective-resolved"; objective: string; status: "completed" | "failed"; detail: string }
  | { cue: "game-ended"; reason: string };

/** Computes ordered UI animation cues for a transition from `before` to `after`. */
export function buildAnimationCues(before: World, after: World): AnimationCue[] {
  const cues: AnimationCue[] = [];
  const phaseBefore = phaseOf(before);
  const phaseAfter = phaseOf(after);

  if (phaseBefore !== phaseAfter) {
    cues.push({ cue: "phase-change", from: phaseBefore, to: phaseAfter });
  }

  for (const box of after.campaign.openedBoxes) {
    if (!before.campaign.openedBoxes.includes(box)) {
      cues.push({ cue: "box-opened", box });
    }
  }
  for (const door of after.campaign.openedDoors) {
    if (!before.campaign.openedDoors.includes(door)) {
      cues.push({ cue: "door-opened", door });
    }
  }

  const prevSeq = before.game?.log.at(-1)?.seq ?? -1;
  const newLogs: LogEntry[] = after.game ? entriesSince(after.game.log, prevSeq) : [];

  for (const entry of newLogs) {
    switch (entry.t) {
      case "turn":
        cues.push({ cue: "turn-changed", turn: entry.turn, seat: entry.seat });
        break;
      case "reading":
        cues.push({
          cue: "reading-modal",
          readingId: entry.readingId,
          kind: entry.kind,
          ref: entry.ref,
          title: entry.title,
        });
        break;
      case "move":
        cues.push({
          cue: "pawn-move",
          seat: entry.seat,
          from: entry.from,
          to: entry.to,
          by: entry.by,
        });
        break;
      case "team-move":
        cues.push({
          cue: "team-move",
          team: entry.team,
          from: entry.from,
          to: entry.to,
          by: entry.by,
        });
        break;
      case "draw":
        cues.push({ cue: "card-drawn", seat: entry.seat, cards: entry.cards });
        break;
      case "threat":
        cues.push({
          cue: "threat-drawn",
          city: entry.city,
          card: entry.card,
          effect: entry.effect,
        });
        break;
      case "event":
        cues.push({
          cue: "event-played",
          seat: entry.seat,
          event: entry.event,
          detail: entry.detail,
        });
        break;
      case "symptom":
        cues.push({
          cue: "symptom-changed",
          seat: entry.seat,
          action: entry.action,
          name: entry.name,
        });
        break;
      case "incident":
        cues.push({
          cue: "incident",
          city: entry.city,
          bottomCard: entry.bottomCard,
          title: entry.title,
          detail: entry.detail,
        });
        break;
      case "outbreak":
        cues.push({ cue: "outbreak", city: entry.city, chain: entry.chain });
        break;
      case "escalation":
        cues.push({ cue: "escalation", step: entry.step, detail: entry.detail });
        break;
      case "satellite":
        cues.push({ cue: "satellite", region: entry.region, action: entry.action });
        break;
      case "cover":
        cues.push({
          cue: "cover-scratch",
          seat: entry.seat,
          result: entry.result,
          source: entry.source,
        });
        break;
      case "burned":
        cues.push({
          cue: "alias-burned",
          seat: entry.seat,
          passport: entry.passport,
          alias: entry.alias,
        });
        break;
      case "infiltration":
        cues.push({
          cue: "infiltration-step",
          seat: entry.seat,
          site: entry.site,
          room: entry.room,
          detail: entry.detail,
        });
        break;
      case "objective":
        cues.push({
          cue: "objective-resolved",
          objective: entry.objective,
          status: entry.status,
          detail: entry.detail,
        });
        break;
      case "end":
        cues.push({ cue: "game-ended", reason: entry.reason });
        break;
      default:
        break;
    }
  }

  for (const city of Object.keys(after.campaign.cities) as CityId[]) {
    const prevC = before.campaign.cities[city];
    const nextC = after.campaign.cities[city];
    if (prevC.surveillance !== nextC.surveillance) {
      cues.push({
        cue: "surveillance-changed",
        city,
        from: prevC.surveillance,
        to: nextC.surveillance,
      });
    }
    if (prevC.exposedIntensity === null && nextC.exposedIntensity !== null) {
      cues.push({ cue: "city-exposed", city, intensity: nextC.exposedIntensity });
    }
    if (!prevC.contaminated && nextC.contaminated) {
      cues.push({ cue: "city-contaminated", city });
    }
    if (prevC.controlCenter !== nextC.controlCenter) {
      cues.push({ cue: "control-center-changed", city, present: nextC.controlCenter });
    }
  }

  if (before.game && after.game) {
    for (const city of Object.keys(after.game.locations) as CityId[]) {
      const prev = before.game.locations[city];
      const next = after.game.locations[city];
      if (prev.agents !== next.agents) {
        cues.push({ cue: "agents-changed", city, from: prev.agents, to: next.agents });
      }
      if (prev.diseaseCubes !== next.diseaseCubes) {
        cues.push({ cue: "cubes-changed", city, from: prev.diseaseCubes, to: next.diseaseCubes });
      }
      if (prev.safehouse !== next.safehouse) {
        cues.push({ cue: "safehouse-changed", city, present: next.safehouse });
      }
      if (prev.pursuit !== next.pursuit) {
        cues.push({ cue: "pursuit-changed", city, present: next.pursuit });
      }
    }

    const edgeKey = ([a, b]: [CityId, CityId]) => `${a}|${b}`;
    const prevCk = new Set(before.game.checkpoints.map(edgeKey));
    const nextCk = new Set(after.game.checkpoints.map(edgeKey));
    for (const edge of after.game.checkpoints) {
      if (!prevCk.has(edgeKey(edge))) {
        cues.push({ cue: "checkpoint-changed", edge, present: true });
      }
    }
    for (const edge of before.game.checkpoints) {
      if (!nextCk.has(edgeKey(edge))) {
        cues.push({ cue: "checkpoint-changed", edge, present: false });
      }
    }
  }

  return cues;
}
