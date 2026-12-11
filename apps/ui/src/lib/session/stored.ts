import type { PeerId } from "@stefan.inc/game-networking";
import { createPeerId, peerId } from "@stefan.inc/game-networking";
import type { Stroke } from "@stefan.inc/boardgame-engine";
import { DEBUG_ID, LS } from "#lib/storage.ts";

export type ActiveGameSession =
  | { mode: "solo"; saveId: string; title: string }
  | { mode: "host"; room: string; saveId: string; title: string; password?: string }
  | { mode: "join"; room: string; password?: string };

const ACTIVE_KEY = DEBUG_ID ? `season0-active-session:${DEBUG_ID}` : "season0-active-session";

export function readActiveSession(): ActiveGameSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveGameSession>;
    if (parsed.mode === "solo" && typeof parsed.saveId === "string") {
      return { mode: "solo", saveId: parsed.saveId, title: parsed.title ?? "Solo Campaign" };
    }
    if (parsed.mode === "host" && typeof parsed.room === "string" && typeof parsed.saveId === "string") {
      return {
        mode: "host",
        room: parsed.room,
        saveId: parsed.saveId,
        title: parsed.title ?? "Campaign",
        ...(typeof parsed.password === "string" ? { password: parsed.password } : {}),
      };
    }
    if (parsed.mode === "join" && typeof parsed.room === "string") {
      return {
        mode: "join",
        room: parsed.room,
        ...(typeof parsed.password === "string" ? { password: parsed.password } : {}),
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

export function storedDrawings(saveId: string | null): Record<string, Stroke[]> {
  if (!saveId) return {};
  const all = LS.get("drawings", {});
  return (all[saveId] ?? {}) as Record<string, Stroke[]>;
}

export function saveStoredDrawings(saveId: string | null, byPlayer: Record<string, Stroke[]>): void {
  if (!saveId) return;
  const all = { ...LS.get("drawings", {}) };
  all[saveId] = byPlayer;
  LS.set({ drawings: all });
}
