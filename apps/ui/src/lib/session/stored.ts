import {
  parseUndo,
  phaseOf,
  reject,
  signingStage,
  topDecision,
  type UndoEntry,
  type World,
} from "@repo/game";
import { isEqual } from "es-toolkit";
import type { PeerId } from "@stefan.inc/game-networking";
import { createPeerId, peerId } from "@stefan.inc/game-networking";
import type { Stroke } from "@stefan.inc/boardgame-engine";
import { cleanStoredDrawings, parseStoredDrawings } from "@stefan.inc/boardgame-engine/browser";
import { DEBUG_ID, LS } from "#lib/storage.ts";
import {
  requiresAgreement,
  vote,
  type Ballots,
  type Proposal,
} from "./agreement.ts";
import { heldSeats, voterSeats, type Assignment, type Attendance } from "./attendance.ts";
import type { Moment } from "./presentation.ts";

export type TableSessionRequest =
  | { mode: "solo"; saveId: string; title: string }
  | { mode: "host"; room: string; saveId: string; title: string; password?: string }
  | { mode: "join"; room: string; password?: string };

export type ActiveGameSession =
  | TableSessionRequest
  | { mode: "replay"; replayId: string; frame?: number };

const ACTIVE_KEY = DEBUG_ID ? `season0-active-session:${DEBUG_ID}` : "season0-active-session";

export function readActiveSession(): ActiveGameSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveGameSession>;
    if (parsed.mode === "solo" && typeof parsed.saveId === "string" && parsed.saveId) {
      return { mode: "solo", saveId: parsed.saveId, title: parsed.title ?? "Solo Campaign" };
    }
    if (
      parsed.mode === "host" &&
      typeof parsed.room === "string" &&
      parsed.room &&
      typeof parsed.saveId === "string" &&
      parsed.saveId
    ) {
      return {
        mode: "host",
        room: parsed.room,
        saveId: parsed.saveId,
        title: parsed.title ?? "Campaign",
        ...(typeof parsed.password === "string" && parsed.password ? { password: parsed.password } : {}),
      };
    }
    if (parsed.mode === "join" && typeof parsed.room === "string" && parsed.room) {
      return {
        mode: "join",
        room: parsed.room,
        ...(typeof parsed.password === "string" && parsed.password ? { password: parsed.password } : {}),
      };
    }
    if (parsed.mode === "replay" && typeof parsed.replayId === "string" && parsed.replayId) {
      return {
        mode: "replay",
        replayId: parsed.replayId,
        ...(typeof parsed.frame === "number" && Number.isSafeInteger(parsed.frame) && parsed.frame >= 0
          ? { frame: parsed.frame }
          : {}),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeActiveSession(next: ActiveGameSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!next) sessionStorage.removeItem(ACTIVE_KEY);
    else sessionStorage.setItem(ACTIVE_KEY, JSON.stringify(next));
  } catch {
    // Ignore restricted sessionStorage contexts.
  }
}

export function storedId(): PeerId {
  const existing = LS.get("playerId", null);
  if (existing) {
    try {
      return peerId(existing);
    } catch {
      // Regenerate below if corrupted.
    }
  }
  const fresh = createPeerId();
  LS.set({ playerId: fresh });
  return fresh;
}

export function storedName(): string {
  const name = LS.get("name", "").trim();
  return name || "Agent";
}

export function storedUndo(raw: unknown, world: World): UndoEntry[] {
  const phase = phaseOf(world);
  if (!world.game || !phase.startsWith("playing.") || world.game.firstDraw) return [];
  const entries = parseUndo(raw);
  const game = world.game;
  const hasWaitDraw = (state: World) => state.stack.some((frame) => frame.t === "wait-draw-cards");
  const valid = entries.every((entry, index) => {
    const priorWorld = entry.world;
    const prior = priorWorld.game;
    const next = entries[index + 1]?.world ?? world;
    const priorPhase = phaseOf(priorWorld);
    const nextPhase = phaseOf(next);
    const phaseOk =
      (priorPhase === nextPhase && (nextPhase !== "playing.draw" || hasWaitDraw(priorWorld) === hasWaitDraw(next))) ||
      (entry.subject.kind === "end-actions" && priorPhase === "playing.actions" &&
        nextPhase === "playing.draw" && hasWaitDraw(next) && !next.game?.firstDraw);
    return prior !== null &&
      phaseOk &&
      priorWorld.campaign.month === world.campaign.month &&
      priorWorld.campaign.attempt === world.campaign.attempt &&
      priorWorld.campaign.branch === world.campaign.branch &&
      priorWorld.campaign.results.length === world.campaign.results.length &&
      isEqual(priorWorld.table.seats, world.table.seats) &&
      prior.turn === game.turn &&
      prior.active === game.active &&
      !!next.game &&
      (prior.log.length < next.game.log.length || (prior.log.length === next.game.log.length && !isEqual(priorWorld, next))) &&
      prior.log.every((event, i) => isEqual(event, game.log[i]));
  });
  return valid ? entries : [];
}

export function validateStoredBallots(
  raw: unknown,
  world: World,
  moment: Moment | null,
  assignments: readonly Assignment[],
  undoDepth: number,
): Ballots {
  try {
    return restoreBallots(raw, world, moment, assignments, undoDepth);
  } catch {
    // An unreadable local vote must not lock the table out of a valid save.
    return [];
  }
}

function restoreBallots(
  raw: unknown,
  world: World,
  moment: Moment | null,
  assignments: readonly Assignment[],
  undoDepth: number,
): Ballots {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const attendance: Attendance = { host: "", present: [], assignments, request: null };
  const voters = voterSeats(world.table.seats, attendance);
  const signing = topDecision(world);
  let restored: Ballots = [];

  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const proposal = item as Proposal;
    if (typeof proposal.type !== "string" || typeof proposal.player !== "string" || !proposal.player) {
      return [];
    }
    const controlled = heldSeats(world.table.seats, attendance, proposal.player);
    if (!controlled.length) return [];

    if (proposal.type === "ADVANCE") {
      if (moment?.kind !== "ready") return [];
      const keys = Object.keys(proposal);
      if (keys.length !== 2) return [];
    } else {
      if (moment) return [];
      const checkCmd = { ...proposal, player: controlled[0]!.player };
      if (
        checkCmd.type === "DECIDE" &&
        checkCmd.answer?.t === "create-aliases" &&
        (signing?.t !== "create-aliases" || signingStage(world.campaign.seating, signing.signed) === "personal")
      ) {
        return [];
      }
      if (!requiresAgreement(world, checkCmd)) return [];
      if (reject(world, checkCmd, undoDepth) !== null) return [];
    }

    const result = vote(voters, restored, proposal);
    if (result.agreed) return [];
    restored = result.ballots;
  }

  return restored;
}

export function storedDrawings(saveId: string | null): Record<string, Stroke[]> {
  if (!saveId) return {};
  return parseStoredDrawings(LS.get("drawings", {})[saveId]);
}

export function saveStoredDrawings(saveId: string | null, byPlayer: Record<string, Stroke[]>): void {
  if (!saveId) return;
  const cleaned = cleanStoredDrawings(byPlayer);
  const current = LS.get("drawings", {});
  if (Object.keys(cleaned).length === 0) {
    if (!(saveId in current)) return;
    const all = { ...current };
    delete all[saveId];
    LS.set({ drawings: all });
    return;
  }
  LS.set({ drawings: { ...current, [saveId]: cleaned } });
}

export function clearStoredCampaignExtras(saveId: string): void {
  saveStoredDrawings(saveId, {});
  if (LS.get("undo", null)?.saveId === saveId) LS.set({ undo: null });
  if (LS.get("ballots", null)?.saveId === saveId) LS.set({ ballots: null });
  const intros = LS.get("introductions", {});
  const key = `save/${saveId}`;
  if (key in intros) {
    const next = { ...intros };
    delete next[key];
    LS.set({ introductions: next });
  }
}
