import type { AnimationCue, PlayerView } from "@repo/game";
import type { FoleyId, StingerId } from "../contracts.ts";

export type SoundRequest =
  | { kind: "foley"; id: FoleyId; intensity: number; delay: number }
  | { kind: "stinger"; id: StingerId; delay: number };

const foley = (id: FoleyId, intensity = 1, delay = 0): SoundRequest => ({ kind: "foley", id, intensity, delay });
const stinger = (id: StingerId, delay = 0): SoundRequest => ({ kind: "stinger", id, delay });

/** The hidden box under the tray: opening it is the September false-bottom reveal, not an ordinary box. */
const FALSE_BOTTOM_BOX = "0003";

function wonGame(view: PlayerView): boolean {
  const evaluation = view.game?.outcome?.evaluation ?? null;
  return evaluation === "SUCCEEDING" || evaluation === "ADEQUATE";
}

/** What one animation cue sounds like. Pure, so the audit can check every cue the engine emits has a voice. */
export function cueSounds(cue: AnimationCue, view: PlayerView): SoundRequest[] {
  switch (cue.cue) {
    case "phase-change":
      return cue.from === "lobby" && cue.to.startsWith("setup") ? [stinger("game-start")] : [];
    case "turn-changed":
      return [foley("radio-click", 0.6)];
    case "reading-modal":
      return [];
    case "box-opened":
      return cue.box === FALSE_BOTTOM_BOX ? [stinger("false-bottom")] : [stinger("box-open")];
    case "door-opened":
      return [foley("door-peel")];
    case "pawn-move":
      if (cue.by === "burned") return [];
      if (cue.by === "drive") return [foley("pawn-move")];
      return [foley("flight-arc", 0.8), foley("stamp-visa", 0.9, 1.2)];
    case "team-move":
      return [foley("van-drive", 0.7)];
    case "card-drawn":
      return cue.cards.slice(0, 3).map(() => foley("card-deal", 0.9));
    case "threat-drawn":
      return [foley("card-flip")];
    case "event-played":
      return [foley("card-slide"), foley("typewriter-key", 0.5, 0.15)];
    case "symptom-changed":
      return [foley(cue.action === "gained" ? "card-flip" : "folder-tuck", 0.7)];
    case "agents-changed":
    case "cubes-changed":
      return [foley("piece-place", cue.to > cue.from ? 0.9 : 0.55)];
    case "safehouse-changed":
    case "control-center-changed":
    case "checkpoint-changed":
      return [foley("piece-place", cue.present ? 0.9 : 0.5)];
    case "surveillance-changed":
      return [foley("typewriter-key", 0.7)];
    case "city-exposed":
      return [foley("stamp-visa", 0.7)];
    case "city-contaminated":
      return [foley("stamp-visa", 0.9)];
    case "pursuit-changed":
      return cue.present ? [foley("radio-click", 1)] : [];
    case "incident":
      return [stinger("incident")];
    case "outbreak":
      return [stinger("outbreak")];
    case "escalation":
      return [stinger("escalation")];
    case "satellite":
      return cue.action === "launched" ? [stinger("satellite-launch")] : [foley("radar-ping", 0.8)];
    case "cover-scratch":
      return [foley("foil-scratch")];
    case "alias-burned":
      return [stinger("alias-burned")];
    case "infiltration-step":
      return [foley("blueprint-switch", 0.8), foley("piece-place", 0.8, 0.2)];
    case "objective-resolved":
      return [stinger(cue.status === "completed" ? "objective-complete" : "objective-fail")];
    case "game-ended":
      return [stinger(wonGame(view) ? "mission-success" : "mission-fail")];
  }
}

/** Minimum seconds between two plays of the same stinger; an Escalation logs four steps but is one event. */
const STINGER_COOLDOWN: Partial<Record<StingerId, number>> = {
  escalation: 6,
  outbreak: 1.2,
  incident: 1.5,
};
const DEFAULT_STINGER_COOLDOWN = 1;
/** Same-sound foley within one transition is staggered, then capped, so a setup that places 30 agents stays a patter. */
const FOLEY_STAGGER = 0.07;
const FOLEY_CAP = 4;
/** A transition this large is a jump (reload, undo, replay seek) rather than play the table should hear. */
export const JUMP_CUE_COUNT = 40;

/**
 * Turns a transition's requests into what actually plays: no stinger twice in one transition or inside its cooldown,
 * and repeated foley thinned and staggered.
 */
export class CueGate {
  private lastStinger = new Map<StingerId, number>();

  admit(requests: readonly SoundRequest[], nowSeconds: number): SoundRequest[] {
    const out: SoundRequest[] = [];
    const foleyCounts = new Map<FoleyId, number>();
    for (const req of requests) {
      if (req.kind === "stinger") {
        const last = this.lastStinger.get(req.id);
        const cooldown = STINGER_COOLDOWN[req.id] ?? DEFAULT_STINGER_COOLDOWN;
        if (last !== undefined && nowSeconds - last < cooldown) continue;
        this.lastStinger.set(req.id, nowSeconds);
        out.push(req);
      } else {
        const n = foleyCounts.get(req.id) ?? 0;
        if (n >= FOLEY_CAP) continue;
        foleyCounts.set(req.id, n + 1);
        out.push({ ...req, delay: req.delay + n * FOLEY_STAGGER, intensity: req.intensity * Math.pow(0.85, n) });
      }
    }
    return out;
  }
}
