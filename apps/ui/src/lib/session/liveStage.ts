import { topDecision, type PlayerId, type PlayerView, type World } from "@repo/game";
import { nextPassport, signingOrder } from "./agreement.ts";
import { heldSeats, type Attendance } from "./attendance.ts";
import { parseLiveStage, type LiveStage, type Msg } from "./protocol.ts";

export function matchesForecast(stage: Extract<LiveStage, { kind: "forecast" }>, cards: readonly { id: string }[]) {
  return stage.order.length === cards.length && cards.every(card => stage.order.includes(card.id));
}

export function visibleStage(stage: LiveStage | null, view: PlayerView) {
  return stage?.kind === "forecast" && !view.viewerSeat ? null : stage;
}

export class LiveStageRoom {
  #current: { from: PlayerId; stage: LiveStage } | null = null;

  update(world: World, room: Attendance | null, revision: string, from: PlayerId, msg: Extract<Msg, { t: "stage" }>) {
    if (msg.revision !== revision) return false;
    const stage = parseLiveStage(msg.stage);
    if (!this.#authorized(world, room, from, stage ?? this.#current?.stage)) return false;
    this.#current = stage && { from, stage };
    return true;
  }

  publish(world: World, room: Attendance | null, reset: boolean) {
    if (this.#current && (reset || !this.#authorized(world, room, this.#current.from, this.#current.stage))) {
      this.#current = null;
    }
    const current = this.#current;
    if (!current) return null;
    if (current.stage.kind === "forge" && current.stage.signing && room && !room.present.some(p => p.id === current.from)) {
      const { signing: _, ...draft } = current.stage;
      this.#current = { from: current.from, stage: draft };
      return draft;
    }
    return current.stage;
  }

  #authorized(world: World, room: Attendance | null, from: PlayerId, stage?: LiveStage) {
    const decision = topDecision(world);
    const seats = heldSeats(world.table.seats, room, from);
    if (stage?.kind === "forecast") {
      return decision?.t === "forecast" && stage.seat === decision.seat &&
        seats.some(s => s.seat === stage.seat) && matchesForecast(stage, decision.cards);
    }
    return stage?.kind === "forge" && decision?.t === "create-aliases" &&
      stage.affiliation === decision.affiliation && stage.seat === nextPassport(signingOrder(world), decision.signed) &&
      seats.some(s => world.campaign.seating.some(entry => entry.seat === s.seat && entry.passport === stage.seat));
  }
}
