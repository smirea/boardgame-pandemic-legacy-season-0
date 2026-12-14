import type { FeedbackHistoryFile } from "#lib/feedbackState.ts";
import { AFFILIATIONS, PASSPORT_COLORS, pack, type PassportColor, type Affiliation, type OccupationId, SEAT_IDS, type AgentAppearance, type AnimationCue, type Command, type GameRecording, type LogEntry, type PlayerId, type PlayerView, type SeatId, type UndoEntry } from "@repo/game";
import type { Attendance, SeatIntent } from "./attendance.ts";
import type { Ballots } from "./agreement.ts";
import type { CampaignSave, Moment } from "./presentation.ts";
import type { CursorTool, Point2D, SketchMsg } from "@stefan.inc/boardgame-engine";
import { parseSketchMsg } from "@stefan.inc/boardgame-engine";

export type { CursorTool, Point2D };

export type PeerFeedbackSnapshot = {
  session?: FeedbackHistoryFile["session"];
  id: string;
  at: number;
  requestedBy: { id: PlayerId; name: string; seat?: SeatId };
  revision: string;
  peerRevision: string;
  save: CampaignSave;
  recording: GameRecording | null;
  undo: UndoEntry[];
};

export type PeerFeedbackMarkAck = {
  id: string;
  snapshotId: string;
  hostRevision: string;
  peerRevision: string;
  at: number;
  log: LogEntry[];
};

export type Presence = null | {
  x: number;
  z: number;
  tool?: CursorTool;
};

export type LiveStage =
  | { kind: "forecast"; seat: SeatId; order: string[]; picked?: string }
  | { kind: "forge"; seat: PassportColor; affiliation: Affiliation; step: "fitting" | "passport" | "occupation"; name: string; occupation: OccupationId; signing?: boolean };

export function parseLiveStage(raw: unknown): LiveStage | null {
  if (raw === null) return null;
  const stage = raw as LiveStage;
  if (stage?.kind === "forecast" && SEAT_IDS.includes(stage.seat) &&
    Array.isArray(stage.order) && stage.order.length > 0 && stage.order.length <= 6 &&
    stage.order.every(id => typeof id === "string" && id.length > 0 && id.length <= 64) &&
    new Set(stage.order).size === stage.order.length &&
    (stage.picked === undefined || stage.order.includes(stage.picked)) &&
    Object.keys(stage).every(k => ["kind", "seat", "order", "picked"].includes(k))) return stage;
  if (stage?.kind === "forge" && PASSPORT_COLORS.includes(stage.seat) &&
    AFFILIATIONS.includes(stage.affiliation) && ["fitting", "passport", "occupation"].includes(stage.step) &&
    typeof stage.name === "string" && stage.name.length <= 36 && !/[\r\n]/.test(stage.name) &&
    typeof stage.occupation === "string" && pack.occupationById[stage.occupation]?.affiliation === stage.affiliation &&
    (stage.signing === undefined || typeof stage.signing === "boolean") &&
    (!stage.signing || stage.step === "passport") &&
    Object.keys(stage).every(k => ["kind", "seat", "affiliation", "step", "name", "occupation", "signing"].includes(k))) return stage;
  throw new Error("Invalid live stage");
}

export type TableSnapshot = {
  liveStage?: LiveStage | null;
  fundingEdit?: { text: string; reset: boolean };
  view: PlayerView;
  revision: string;
  previousRevision?: string;
  moment: Moment | null;
  narrationMaster: PlayerId | null;
  ballots: Ballots;
  attendance: Attendance | null;
  cues: readonly AnimationCue[];
};

export type Msg =
  | { t: "stage"; revision: string; stage: LiveStage | null }
  | { t: "seat"; revision: string; intent: SeatIntent }
  | { t: "command"; revision: string; command: Command; photo?: AgentAppearance }
  | { t: "advance" | "withdraw"; revision: string }
  | { t: "rejected"; reason: string; drawRevision?: string }
  | { t: "save-meta"; saveId: string; title: string }
  | { t: "draw-ask" }
  | { t: "sketch"; message: SketchMsg }
  | { t: "feedback-mark"; id: string; revision: string }
  | { t: "feedback-marked"; id: string; snapshotId: string; revision: string; at: number; log: LogEntry[] };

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

const tabletopVersion = 21;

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
  if (snapshot.narrationMaster === null ? !!snapshot.moment :
      !snapshot.view.table.seats.some(s => s.player === snapshot.narrationMaster)) {
    throw new Error("Invalid Narration Master");
  }
  if (snapshot.fundingEdit !== undefined && (snapshot.view.phase !== "setup.events" ||
    typeof snapshot.fundingEdit?.text !== "string" || typeof snapshot.fundingEdit.reset !== "boolean")) {
    throw new Error("Invalid Event selection update");
  }
  if (snapshot.liveStage !== undefined) parseLiveStage(snapshot.liveStage);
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
    case "stage":
      if (typeof obj.revision !== "string") throw new Error("Missing stage revision");
      return { t: "stage", revision: obj.revision, stage: parseLiveStage(obj.stage) };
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
    case "draw-ask":
      return { t: "draw-ask" };
    case "sketch":
      return { t: "sketch", message: parseSketchMsg(obj.message) };
    case "feedback-mark":
      if (
        typeof obj.id !== "string" ||
        !obj.id ||
        obj.id.length > 64 ||
        typeof obj.revision !== "string" ||
        obj.revision.length > 64
      ) {
        throw new Error("Invalid feedback-mark");
      }
      return { t: "feedback-mark", id: obj.id, revision: obj.revision };
    case "feedback-marked":
      if (
        typeof obj.id !== "string" ||
        !obj.id ||
        typeof obj.snapshotId !== "string" ||
        !obj.snapshotId ||
        typeof obj.revision !== "string" ||
        typeof obj.at !== "number" ||
        !Number.isFinite(obj.at) ||
        !Array.isArray(obj.log)
      ) {
        throw new Error("Invalid feedback-marked");
      }
      return {
        t: "feedback-marked",
        id: obj.id,
        snapshotId: obj.snapshotId,
        revision: obj.revision,
        at: obj.at,
        log: obj.log as LogEntry[],
      };
    default:
      throw new Error(`Unknown message type: ${String(obj.t)}`);
  }
}
