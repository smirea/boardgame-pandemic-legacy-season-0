import { SEAT_IDS, type AgentAppearance, type AnimationCue, type Command, type PlayerView, type SeatId } from "@repo/game";
import type { Attendance, SeatIntent } from "./attendance.ts";
import type { Ballots } from "./agreement.ts";
import type { Moment } from "./presentation.ts";
import type { CursorTool, Point2D, SketchMsg } from "@stefan.inc/boardgame-engine";
import { parseSketchMsg } from "@stefan.inc/boardgame-engine";

export type { CursorTool, Point2D };

export const CHAT_LIMIT = 360;

export type EventRequest = {
  holder: SeatId;
  card: string;
  mission: string;
  turn: number;
};

export type ChatEntry = {
  request?: EventRequest;
  seat?: SeatId;
  id: string;
  from: string;
  name: string;
  text: string;
  at: number;
};

export type Presence = null | {
  x: number;
  z: number;
  tool?: CursorTool;
};

export type TableSnapshot = {
  view: PlayerView;
  revision: string;
  previousRevision?: string;
  moment: Moment | null;
  ballots: Ballots;
  attendance: Attendance | null;
  cues: readonly AnimationCue[];
};

export type Msg =
  | { t: "seat"; revision: string; intent: SeatIntent }
  | { t: "command"; revision: string; command: Command; photo?: AgentAppearance }
  | { t: "advance" | "withdraw"; revision: string }
  | { t: "rejected"; reason: string; drawRevision?: string }
  | { t: "save-meta"; saveId: string; title: string }
  | { t: "chat"; entry: ChatEntry }
  | { t: "draw-ask" }
  | { t: "sketch"; message: SketchMsg };

export function parsePresence(raw: unknown): Presence {
  if (raw === null) return null;
  if (!raw || typeof raw !== "object") throw new Error("Invalid presence");
  const obj = raw as Record<string, unknown>;
  if (typeof obj.x !== "number" || !Number.isFinite(obj.x) || typeof obj.z !== "number" || !Number.isFinite(obj.z)) {
    throw new Error("Invalid presence coordinates");
  }
  const tool: CursorTool | undefined =
    obj.tool === "pen" || obj.tool === "eraser" ? obj.tool : undefined;
  return tool ? { x: obj.x, z: obj.z, tool } : { x: obj.x, z: obj.z };
}

const tabletopVersion = 17;

export function wireSnapshot(snapshot: TableSnapshot) {
  return { version: tabletopVersion, snapshot };
}

export type WireSnapshot = ReturnType<typeof wireSnapshot>;

export function parseSnapshot(raw: unknown): WireSnapshot {
  const packet = raw as WireSnapshot;
  if (packet?.version !== tabletopVersion) throw new Error("Incompatible tabletop version");
  const snapshot = packet.snapshot;
  if (!snapshot || typeof snapshot.revision !== "string" || !Array.isArray(snapshot.ballots) ||
    (snapshot.previousRevision !== undefined && typeof snapshot.previousRevision !== "string") ||
    !Array.isArray(snapshot.cues) || (snapshot.moment !== null && typeof snapshot.moment?.kind !== "string")) {
    throw new Error("Incompatible tabletop state");
  }
  parseView(snapshot.view);
  // Peer patches address this entire packet, including the snapshot prefix.
  return packet;
}

function parseView(raw: unknown): PlayerView {
  if (!raw || typeof raw !== "object") throw new Error("Invalid PlayerView");
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.phase !== "string" ||
    typeof obj.wardrobeViewer !== "string" ||
    !obj.campaign ||
    typeof obj.campaign !== "object" ||
    (obj.campaign as PlayerView["campaign"]).wardrobe?.version !== 2 ||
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
    case "seat": {
      const intent = obj.intent as SeatIntent;
      if (typeof obj.revision !== "string" || !intent || typeof intent !== "object") throw new Error("Missing seat request");
      if (intent.kind === "add" || intent.kind === "request") {
        if (!SEAT_IDS.includes(intent.seat as SeatId)) throw new Error("Invalid requested seat");
      } else if (!["approve", "withdraw", "decline"].includes(intent.kind) || typeof intent.id !== "string") {
        throw new Error("Invalid seat request");
      }
      return { t: "seat", revision: obj.revision, intent };
    }
    case "command": {
      if (!obj.command || typeof obj.command !== "object") throw new Error("Missing command");
      if (typeof obj.revision !== "string") throw new Error("Missing command revision");
      const command = obj.command as Command;
      if (command.type === "DECIDE") {
        if (typeof command.answer?.t !== "string") throw new Error("Missing decision answer");
        if (command.answer.t === "psych-questions" &&
          Object.keys(command).some(key => key !== "type" && key !== "player" && key !== "answer")) {
          throw new Error("Unexpected assessment field");
        }
      }
      return { t: "command", command, revision: obj.revision, photo: obj.photo as AgentAppearance | undefined };
    }
    case "advance":
    case "withdraw":
      if (typeof obj.revision !== "string") throw new Error("Missing table revision");
      return { t: obj.t, revision: obj.revision };
    case "rejected":
      if (typeof obj.reason !== "string") throw new Error("Missing reason");
      if (obj.drawRevision !== undefined && typeof obj.drawRevision !== "string") throw new Error("Invalid draw revision");
      return { t: "rejected", reason: obj.reason, drawRevision: obj.drawRevision };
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
        typeof entry.text !== "string" || !entry.text.trim() || entry.text.length > CHAT_LIMIT ||
        (entry.seat !== undefined && !SEAT_IDS.includes(entry.seat as SeatId)) ||
        typeof entry.at !== "number"
      ) {
        throw new Error("Invalid chat entry");
      }
      const request = entry.request as EventRequest | undefined;
      if (request !== undefined && (!request || !SEAT_IDS.includes(request.holder) ||
        typeof request.card !== "string" || typeof request.mission !== "string" || !Number.isSafeInteger(request.turn))) {
        throw new Error("Invalid Event request");
      }
      return { t: "chat", entry: entry as unknown as ChatEntry };
    }
    case "draw-ask":
      return { t: "draw-ask" };
    case "sketch":
      return { t: "sketch", message: parseSketchMsg(obj.message) };
    default:
      throw new Error(`Unknown message type: ${String(obj.t)}`);
  }
}
