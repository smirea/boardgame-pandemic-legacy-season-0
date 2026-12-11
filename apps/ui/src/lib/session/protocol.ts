import type { Affiliation, AnimationCue, Command, PassportColor, PlayerView, SeatId } from "@repo/game";
import type { CursorTool, Point2D, SketchMsg } from "@stefan.inc/boardgame-engine";
import { parseSketchMsg } from "@stefan.inc/boardgame-engine";
import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";

export type { CursorTool, Point2D };

export type ChatEntry = {
  id: string;
  from: string;
  name: string;
  text: string;
  at: number;
};

export type Presence = {
  x: number;
  z: number;
  tool?: CursorTool;
};

export type Msg =
  | { t: "command"; command: Command }
  | { t: "rejected"; reason: string }
  | { t: "cues"; cues: AnimationCue[] }
  | { t: "save-meta"; saveId: string; title: string }
  | { t: "chat"; entry: ChatEntry }
  | { t: "consensus"; key: string; seat: SeatId; choice: string | null }
  | { t: "consensus-clear"; key?: string }
  | { t: "appearance"; seat: PassportColor; affiliation: Affiliation; appearance: AgentAppearance }
  | { t: "draw-ask" }
  | { t: "sketch"; message: SketchMsg }
  | { t: "record-ask" }
  | { t: "record"; record: string | null };

export function parsePresence(raw: unknown): Presence {
  if (!raw || typeof raw !== "object") throw new Error("Invalid presence");
  const obj = raw as Record<string, unknown>;
  if (typeof obj.x !== "number" || typeof obj.z !== "number") {
    throw new Error("Invalid presence coordinates");
  }
  const tool: CursorTool | undefined =
    obj.tool === "pen" || obj.tool === "eraser" ? obj.tool : undefined;
  return tool ? { x: obj.x, z: obj.z, tool } : { x: obj.x, z: obj.z };
}

export function parseView(raw: unknown): PlayerView {
  if (!raw || typeof raw !== "object") throw new Error("Invalid PlayerView");
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.phase !== "string" ||
    !obj.campaign ||
    typeof obj.campaign !== "object" ||
    !obj.table ||
    typeof obj.table !== "object"
  ) {
    throw new Error("Malformed PlayerView payload");
  }
  return obj as unknown as PlayerView;
}

export function parseMsg(raw: unknown): Msg {
  if (!raw || typeof raw !== "object") throw new Error("Invalid message");
  const obj = raw as Record<string, unknown>;
  switch (obj.t) {
    case "command":
      if (!obj.command || typeof obj.command !== "object") throw new Error("Missing command");
      return { t: "command", command: obj.command as Command };
    case "rejected":
      if (typeof obj.reason !== "string") throw new Error("Missing reason");
      return { t: "rejected", reason: obj.reason };
    case "cues":
      if (!Array.isArray(obj.cues)) throw new Error("Invalid cues");
      return { t: "cues", cues: obj.cues as AnimationCue[] };
    case "save-meta":
      if (typeof obj.saveId !== "string" || typeof obj.title !== "string") {
        throw new Error("Invalid save-meta");
      }
      return { t: "save-meta", saveId: obj.saveId, title: obj.title };
    case "chat": {
      const entry = obj.entry as Record<string, unknown> | undefined;
      if (
        !entry ||
        typeof entry.id !== "string" ||
        typeof entry.from !== "string" ||
        typeof entry.name !== "string" ||
        typeof entry.text !== "string" ||
        typeof entry.at !== "number"
      ) {
        throw new Error("Invalid chat entry");
      }
      return { t: "chat", entry: entry as unknown as ChatEntry };
    }
    case "consensus":
      if (
        typeof obj.key !== "string" ||
        typeof obj.seat !== "string" ||
        (obj.choice !== null && typeof obj.choice !== "string")
      ) {
        throw new Error("Invalid consensus vote");
      }
      return { t: "consensus", key: obj.key, seat: obj.seat as SeatId, choice: obj.choice };
    case "consensus-clear":
      if (obj.key !== undefined && typeof obj.key !== "string") {
        throw new Error("Invalid consensus-clear");
      }
      return obj.key ? { t: "consensus-clear", key: obj.key } : { t: "consensus-clear" };
    case "appearance":
      if (
        typeof obj.seat !== "string" ||
        typeof obj.affiliation !== "string" ||
        !obj.appearance ||
        typeof obj.appearance !== "object"
      ) {
        throw new Error("Invalid appearance");
      }
      return {
        t: "appearance",
        seat: obj.seat as PassportColor,
        affiliation: obj.affiliation as Affiliation,
        appearance: obj.appearance as AgentAppearance,
      };
    case "draw-ask":
      return { t: "draw-ask" };
    case "sketch":
      return { t: "sketch", message: parseSketchMsg(obj.message) };
    case "record-ask":
      return { t: "record-ask" };
    case "record":
      if (obj.record !== null && typeof obj.record !== "string") throw new Error("Invalid record");
      return { t: "record", record: obj.record };
    default:
      throw new Error(`Unknown message type: ${String(obj.t)}`);
  }
}
