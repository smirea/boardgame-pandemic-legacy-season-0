import {
  buildAnimationCues,
  recordingFrames,
  toSave,
  viewFor,
  type AnimationCue,
  type BoxId,
  type Command,
  type DoorId,
  type GameRecording,
  type GameResult,
  type LogEntry,
  type PlayerId,
  type PlayerView,
  type ReadingKind,
  type RecordNote,
  type RuleId,
  type Save,
  type SeatId,
  type UndoEntry,
  type World,
} from "@repo/game";
import type { ConnectionStatus, PeerInfo } from "@stefan.inc/game-networking";
import { captureSession } from "#lib/feedback/session.ts";
import type { Ballots } from "#lib/session/agreement.ts";
import type { Attendance } from "#lib/session/attendance.ts";
import {
  disclosedWorld,
  interruptedReplay,
  presentTransition,
  resumePresentation,
  saveCampaign,
  type CampaignSave,
  type Moment,
  type ReadingPosition,
} from "#lib/session/presentation.ts";
import type { PeerFeedbackMarkAck, PeerFeedbackSnapshot } from "#lib/session/protocol.ts";
import type { LoadedReplay } from "#lib/session/replay.ts";
import { monthLabel } from "#lib/session/saves.ts";

export type FeedbackMode = "solo" | "host" | "join";

export type FeedbackSessionLike = {
  readonly view: PlayerView | null;
  readonly status: ConnectionStatus;
  readonly mode: FeedbackMode;
  readonly room: string | null;
  readonly roomTitle: string;
  readonly locked: boolean;
  readonly player: PlayerId;
  readonly playerName: string;
  readonly localPlayers: readonly PlayerId[];
  readonly activeLocalPlayer: PlayerId;
  readonly peers: readonly PeerInfo[];
  readonly attendance: Attendance | null;
  readonly ballots: Ballots;
  readonly revision: string;
  readonly moment: Moment | null;
  readonly lastCues: readonly AnimationCue[];
  readonly cueEpoch: number;
};

export type FeedbackGameSessionLike = FeedbackSessionLike & {
  readonly connectionLabel: string;
  readonly saveId: string | null;
  readonly selectedLocalPlayer: PlayerId;
  readonly waitingForHost: boolean;
  readonly fatal: string | null;
  readonly errorCode: string | null;
  readonly savingError: string | null;
  readonly recordingSteps: number | null;
  readonly undoDepth: number;
  readonly peerFeedbackSnapshots: readonly PeerFeedbackSnapshot[];
};

const ROLES: Record<FeedbackMode | "replay", string> = {
  solo: "solo",
  host: "hosting",
  join: "joined",
  replay: "replay",
};

export type ReplayFeedbackMeta = {
  id?: string;
  frame: number;
  total: number;
  step: number;
  playing: boolean;
  speed: number;
  markersCount: number;
};

export type FeedbackGameSource = {
  kind: string;
  label?: () => string | null | undefined;
  session?: () => FeedbackSessionLike | null | undefined;
  gameSession?: () => FeedbackGameSessionLike | null | undefined;
  world?: () => World | null | undefined;
  replay?: () => { loaded: LoadedReplay; meta: ReplayFeedbackMeta } | null | undefined;
  save?: () => CampaignSave | Save | null | undefined;
  recording?: () => GameRecording | null | undefined;
  undo?: () => UndoEntry[] | null | undefined;
  requestMark?: () => Promise<PeerFeedbackMarkAck | null>;
  peerSnapshot?: () => PeerFeedbackSnapshot | null | undefined;
  extra?: () => Record<string, unknown> | null | undefined;
};

export type FeedbackLogEntry = LogEntry & { text?: string };

export type FeedbackCommandStep = {
  step: number;
  at: number;
  by: string | null;
  phaseBefore: string | null;
  phaseAfter: string | null;
  command: Command | null;
};

export type FeedbackHistoryFile = {
  capturedAt: string;
  source: string;
  label?: string;
  route: string;
  session?: {
    mode: FeedbackMode | "replay";
    status: ConnectionStatus;
    connectionLabel?: string;
    room: string | null;
    roomTitle: string;
    locked: boolean;
    saveId: string | null;
    player: PlayerId;
    playerName: string;
    viewer: PlayerId | null;
    viewerSeat: SeatId | null;
    selectedLocalPlayer?: PlayerId;
    localPlayers: readonly PlayerId[];
    activeLocalPlayer: PlayerId;
    revision: string;
    cueEpoch: number;
    lastCues: readonly AnimationCue[];
    moment: Moment | null;
    ballots: Ballots;
    attendance: Attendance | null;
    peers: readonly PeerInfo[];
    waitingForHost?: boolean;
    fatal?: string | null;
    errorCode?: string | null;
    savingError?: string | null;
  };
  replay?: ReplayFeedbackMeta;
  extra?: Record<string, unknown>;
  /** Present on a joined peer capture so it correlates with the authoritative host-side snapshot. */
  hostSnapshot?:
    | {
        id: string;
        hostRevision: string;
        peerRevision: string;
        at: number;
        availableOnHost: true;
      }
    | {
        availableOnHost: false;
        reason: string;
      };
  /** Present when the host exports or attaches a frozen peer-requested snapshot. */
  peerSnapshot?: {
    id: string;
    at: number;
    requestedBy: PeerFeedbackSnapshot["requestedBy"];
    hostRevision: string;
    peerRevision: string;
  };
  /** Correlation summaries of pending peer-requested snapshots currently held in host memory. */
  pendingPeerSnapshots?: {
    id: string;
    at: number;
    requestedBy: PeerFeedbackSnapshot["requestedBy"];
    revision: string;
    peerRevision: string;
  }[];
  summary?: {
    phase: string;
    month: number;
    monthName: string;
    attempt: 1 | 2;
    branch: "cia" | "sabik";
    funding: number;
    turn: number | null;
    activeSeat: SeatId | null;
    actionsLeft: number | null;
    threatLevel: number | null;
    pending: string | null;
    moment: Moment["kind"] | null;
    stats: { incidents: number; outbreaks: number; escalations: number } | null;
    totalLogEntries: number;
    recordedSteps: number | null;
    undoDepth: number;
    readingsCount: number;
    resultsCount: number;
  };
  gameLog: {
    complete: boolean;
    disclosedOnly: boolean;
    totalCount: number;
    entries: FeedbackLogEntry[];
  };
  commandHistory: {
    recordingId: string;
    startedAt: number;
    meta: Record<string, unknown>;
    stepCount: number;
    currentStep?: number;
    steps: FeedbackCommandStep[];
    notes: RecordNote[];
  } | null;
  campaignHistory: {
    results: GameResult[];
    readings: {
      id: number;
      kind: ReadingKind;
      ref: string;
      title: string;
      month: number;
      gameIndex: number;
    }[];
    openedBoxes: BoxId[];
    openedDoors: DoorId[];
    rules: RuleId[];
    intelFile: { id: string; title: string }[];
    personnelFile: { id: string; title: string }[];
    pendingReplaysCount: number;
  } | null;
  viewerView?: PlayerView;
};

export type FeedbackBundle = {
  save: CampaignSave | Save | null;
  recording: GameRecording | null;
  history: FeedbackHistoryFile | null;
  undo: UndoEntry[] | null;
};

/** Reconstructs a valid CampaignSave for an exact replay frame, including active presentation moments. */
export function replaySaveForFrame(replay: LoadedReplay, frameIndex: number): CampaignSave {
  const index = Math.max(0, Math.min(replay.frames.length - 1, frameIndex));
  const current = replay.frames[index]!;
  if (!current.moment || current.step <= 0) {
    return toSave(current.world);
  }
  const step = replay.record.steps[current.step - 1];
  const beforeFrame = replay.frames.findLast((frame, i) => i < index && frame.step === current.step - 1);
  if (!step || !beforeFrame) return toSave(current.world);
  const lastOfStep = replay.frames.findLast((frame) => frame.step === current.step);
  const afterWorld =
    lastOfStep && lastOfStep.moment === null
      ? lastOfStep.world
      : recordingFrames(replay.record)[current.step];
  if (!afterWorld) return toSave(current.world);
  const cues = buildAnimationCues(beforeFrame.world, afterWorld, step.command ?? undefined);
  const limit = replay.record.meta.reading as (ReadingPosition & { step: number }) | undefined;
  const pending =
    limit?.step === current.step
      ? interruptedReplay(beforeFrame.world, afterWorld, limit, cues).pending
      : presentTransition(beforeFrame.world, afterWorld, cues);
  const momentIndex = replay.frames
    .slice(0, index)
    .filter((frame) => frame.step === current.step && frame.moment !== null).length;
  if (!pending || momentIndex < 0 || momentIndex >= pending.moments.length) {
    return toSave(current.world);
  }
  return saveCampaign(afterWorld, { ...pending, index: momentIndex });
}

export type LogEntryFormatter = (view: PlayerView, entry: LogEntry) => string;

function formatLogEntry(
  view: PlayerView | null,
  entry: LogEntry,
  formatEntry?: LogEntryFormatter,
): FeedbackLogEntry {
  if (!view?.game || !formatEntry) return entry;
  try {
    return { ...entry, text: formatEntry(view, entry) };
  } catch {
    return entry;
  }
}

function feedbackSession(source: FeedbackGameSource) {
  const peerSnapshot = source.peerSnapshot?.() ?? null;
  const gameSession = peerSnapshot ? null : source.gameSession?.() ?? null;
  const live = peerSnapshot ? null : source.session?.() ?? gameSession;
  const session = live ? captureSession(live, gameSession) : peerSnapshot?.session;
  const joined = session?.mode === "join";
  const replay = peerSnapshot || joined ? null : source.replay?.() ?? null;
  return { session, gameSession, live, replay, peerSnapshot, joined };
}

function feedbackPosition(source: FeedbackGameSource, includeFiles = false) {
  const state = feedbackSession(source);
  const { session, live, replay, peerSnapshot, joined } = state;
  const frame = replay?.loaded.frames[replay.meta.frame];
  const direct = peerSnapshot || joined ? null : source.world?.() ?? null;
  const needsSave = !joined && !frame && (includeFiles || !live?.view);
  const save = peerSnapshot?.save ?? (needsSave ? source.save?.() ?? null : null);
  const pending = save && !frame ? resumePresentation(save) : null;
  const world = frame?.world ?? (pending ? disclosedWorld(pending) : save?.world ?? direct);
  const moment = frame ? frame.moment : pending ? pending.moments[pending.index] : session?.moment;
  let view = live?.view ?? null;
  if (world && (includeFiles || !view)) {
    const viewer = session?.viewer ?? peerSnapshot?.requestedBy.id ?? session?.player ?? world.table.seats[0]?.player ?? "p1";
    view = viewFor(world, viewer, world.game?.log.length ?? 0);
  }
  return { ...state, world, view, save, moment };
}

export function buildGameSetupLine(source: FeedbackGameSource): string | null {
  const { session, replay, peerSnapshot, view, moment } = feedbackPosition(source);
  const label = source.label?.();
  const { campaign, table, game, phase } = view ?? {};

  if (!campaign && !session && !replay && !peerSnapshot) return null;

  const sourceTag = peerSnapshot
    ? `${source.kind} (peer snapshot ${peerSnapshot.id.slice(0, 8)})`
    : label
      ? `${source.kind} (${label})`
      : source.kind;
  const role = replay
    ? `frame ${replay.meta.frame}/${replay.meta.total}`
    : peerSnapshot
      ? `requested by ${peerSnapshot.requestedBy.name}`
      : session
        ? session.mode === "join" && view?.viewerSeat
          ? `${ROLES[session.mode]} (${view.viewerSeat})`
          : ROLES[session.mode]
        : null;

  const players = table ? new Set(table.seats.map((entry) => entry.player)).size : 0;
  const seatCount = table?.seats.length ?? 0;
  const monthText = campaign
    ? `${monthLabel(campaign.month)}${campaign.month > 0 && campaign.attempt === 2 ? " (attempt 2)" : ""}`
    : null;
  const phaseText = phase && moment ? `${phase} (${moment.kind})` : phase;

  return [
    sourceTag,
    role,
    campaign && campaign.branch !== "cia" && `branch:${campaign.branch}`,
    players > 0 && `${players}p`,
    seatCount > 0 && seatCount !== players && `${seatCount} seats`,
    monthText,
    phaseText,
    game && phase?.startsWith("playing") && `turn ${game.turn}`,
    !phase && session && session.status,
  ]
    .filter(Boolean)
    .join(", ");
}

export function buildConnectionContext(source: FeedbackGameSource): Record<string, unknown> | null {
  const { session, gameSession, replay, peerSnapshot } = feedbackSession(source);
  if (!session && !replay && !peerSnapshot) return null;
  if (!session) {
    return {
      source: source.kind,
      mode: replay ? "replay" : "host",
      ...(replay ? { replay: replay.meta } : {}),
      ...(peerSnapshot
        ? {
            peerSnapshot: {
              id: peerSnapshot.id,
              requestedBy: peerSnapshot.requestedBy,
              revision: peerSnapshot.revision,
              peerRevision: peerSnapshot.peerRevision,
            },
          }
        : {}),
    };
  }
  return {
    source: source.kind,
    mode: replay ? "replay" : session.mode,
    status: session.status,
    ...(session.connectionLabel ? { connectionLabel: session.connectionLabel } : {}),
    room: session.room,
    roomTitle: session.roomTitle,
    locked: session.locked,
    saveId: session.saveId,
    player: session.player,
    playerName: session.playerName,
    viewer: session.viewer,
    viewerSeat: session.viewerSeat,
    ...(session.selectedLocalPlayer ? { selectedLocalPlayer: session.selectedLocalPlayer } : {}),
    localPlayers: [...session.localPlayers],
    peers: session.peers.map((peer) => ({ id: peer.id, name: peer.name, connected: peer.connected })),
    ballots: session.ballots.length,
    revision: session.revision,
    ...(gameSession?.peerFeedbackSnapshots.length
      ? { pendingPeerSnapshots: gameSession.peerFeedbackSnapshots.length }
      : {}),
    ...(session.waitingForHost ? { waitingForHost: true } : {}),
    ...(session.savingError ? { savingError: session.savingError } : {}),
    ...(session.fatal ? { fatal: session.fatal } : {}),
    ...(session.errorCode ? { errorCode: session.errorCode } : {}),
  };
}

export function buildGameContext(source: FeedbackGameSource): Record<string, unknown> | null {
  const { gameSession, replay, peerSnapshot, view, moment } = feedbackPosition(source);
  if (!view) return null;
  const { campaign, phase, game } = view;
  const extra = source.extra?.();
  return {
    source: source.kind,
    ...(source.label?.() ? { label: source.label() } : {}),
    phase,
    month: campaign.month,
    monthName: monthLabel(campaign.month),
    attempt: campaign.attempt,
    branch: campaign.branch,
    funding: campaign.funding,
    openedBoxes: campaign.openedBoxes,
    openedDoors: campaign.openedDoors,
    viewer: view?.viewer ?? null,
    viewerSeat: view?.viewerSeat ?? null,
    turn: game?.turn ?? null,
    activeSeat: game?.active ?? null,
    actionsLeft: game?.actionsLeft ?? null,
    threatLevel: game?.threatLevel ?? null,
    pending: game?.pendingTop?.t ?? null,
    moment: moment?.kind ?? null,
    stats: game?.stats ?? null,
    totalLogCount: game?.totalLogCount ?? 0,
    recordingSteps:
      peerSnapshot?.recording?.steps.length ??
      peerSnapshot?.save.record?.steps.length ??
      replay?.meta.step ??
      gameSession?.recordingSteps ??
      null,
    undoDepth: peerSnapshot ? peerSnapshot.undo.length : (gameSession?.undoDepth ?? 0),
    ...(replay ? { replay: replay.meta } : {}),
    ...extra,
  };
}

export async function buildFeedbackBundle(
  source: FeedbackGameSource | null | undefined,
  route: string,
  options: { capturedAt?: string; formatEntry?: LogEntryFormatter } = {},
): Promise<FeedbackBundle> {
  if (!source) {
    return { save: null, recording: null, history: null, undo: null };
  }

  const now = Date.now();
  const { session, gameSession, replay, peerSnapshot, world, view, save: capturedSave, moment, joined: isJoinedPeer } =
    feedbackPosition(source, true);
  const label = source.label?.() ?? undefined;
  const extra = source.extra?.() ?? undefined;

  let save: CampaignSave | Save | null = capturedSave;
  let recording: GameRecording | null = null;
  let undo: UndoEntry[] = [];
  let markAck: PeerFeedbackMarkAck | null = null;

  if (peerSnapshot) {
    recording = peerSnapshot.recording ?? peerSnapshot.save.record ?? null;
    undo = peerSnapshot.undo;
  } else if (isJoinedPeer) {
    // Untrusted/joined peers never receive raw World, CampaignSave, GameRecording, or Undo.
    if (source.requestMark) {
      markAck = await source.requestMark();
    }
  } else {
    if (!save && replay) {
      save = replaySaveForFrame(replay.loaded, replay.meta.frame);
    } else if (!save && world) {
      save = toSave(world);
    }

    if (replay) {
      recording = replay.loaded.record;
    } else if (save && "record" in save && save.record) {
      recording = save.record;
    } else if (source.recording) {
      recording = source.recording() ?? null;
    }

    if (source.undo) {
      undo = source.undo() ?? [];
    }
  }

  if (!session && !replay && !peerSnapshot && !world && !save && !recording) {
    return { save: null, recording: null, history: null, undo: null };
  }

  const { campaign, game, phase } = view ?? {};
  const rawEntries = markAck?.log ?? game?.recentLog ?? [];
  const gameLog = {
    complete: Boolean(world || markAck),
    disclosedOnly: !world,
    totalCount: game?.totalLogCount ?? 0,
    entries: rawEntries.map((entry) => formatLogEntry(view, entry, options.formatEntry)),
  };

  // The recording remains complete even when Replay is paused partway through a command.
  const steps = recording?.steps.slice(0, replay?.meta.step);
  const meta = { ...recording?.meta };
  const cursor = save && "presentation" in save ? save.presentation : null;
  if (replay) {
    if (cursor) {
      meta.reading = { step: replay.meta.step, index: cursor.index, version: cursor.version };
    } else {
      delete meta.reading;
    }
    if (cursor || replay.meta.frame < replay.meta.total) delete meta.evaluation;
  }
  const commandHistory = recording && steps
    ? {
        recordingId: recording.id,
        startedAt: recording.startedAt,
        meta,
        stepCount: steps.length,
        ...(replay ? { currentStep: replay.meta.step } : {}),
        steps: steps.map((step, index) => ({
          step: index + 1,
          at: step.at,
          by: step.by,
          phaseBefore: step.phaseBefore ?? null,
          phaseAfter: cursor && index === steps.length - 1 ? phase ?? null : step.phaseAfter ?? null,
          command: step.command,
        })),
        notes: replay && replay.meta.frame < replay.meta.total
          ? recording.notes.filter(note => note.at <= (steps.at(-1)?.at ?? recording.startedAt))
          : recording.notes,
      }
    : null;

  const campaignHistory = campaign
    ? {
        results: campaign.results,
        readings: campaign.readings.map((entry) => ({
          id: entry.id,
          kind: entry.kind,
          ref: entry.ref,
          title: entry.title,
          month: entry.month,
          gameIndex: entry.gameIndex,
        })),
        openedBoxes: campaign.openedBoxes,
        openedDoors: campaign.openedDoors,
        rules: campaign.rules,
        intelFile: campaign.intelFile.map((entry) => ({ id: entry.id, title: entry.title })),
        personnelFile: campaign.personnelFile.map((entry) => ({ id: entry.id, title: entry.title })),
        pendingReplaysCount:
          save && "pendingReplays" in save && save.pendingReplays ? save.pendingReplays.length : 0,
      }
    : null;

  const hostSnapshot = isJoinedPeer
    ? markAck
      ? ({
          id: markAck.snapshotId,
          hostRevision: markAck.hostRevision,
          peerRevision: markAck.peerRevision,
          at: markAck.at,
          availableOnHost: true,
        } as const)
      : ({
          availableOnHost: false,
          reason:
            session?.status === "connected"
              ? "Host did not acknowledge snapshot mark in time"
              : `Not connected to host (${session?.status ?? "disconnected"})`,
        } as const)
    : undefined;

  const pendingPeerSnapshots =
    !isJoinedPeer && gameSession?.peerFeedbackSnapshots.length
      ? gameSession.peerFeedbackSnapshots.map((entry) => ({
          id: entry.id,
          at: entry.at,
          requestedBy: entry.requestedBy,
          revision: entry.revision,
          peerRevision: entry.peerRevision,
        }))
      : undefined;

  const history: FeedbackHistoryFile = {
    capturedAt: options.capturedAt ?? new Date(peerSnapshot?.at ?? now).toISOString(),
    source: source.kind,
    ...(label ? { label } : {}),
    route,
    ...(session ? { session: replay ? { ...session, mode: "replay" as const } : session } : {}),
    ...(replay ? { replay: replay.meta } : {}),
    ...(extra ? { extra } : {}),
    ...(hostSnapshot ? { hostSnapshot } : {}),
    ...(peerSnapshot
      ? {
          peerSnapshot: {
            id: peerSnapshot.id,
            at: peerSnapshot.at,
            requestedBy: peerSnapshot.requestedBy,
            hostRevision: peerSnapshot.revision,
            peerRevision: peerSnapshot.peerRevision,
          },
        }
      : {}),
    ...(pendingPeerSnapshots ? { pendingPeerSnapshots } : {}),
    ...(campaign && phase
      ? {
          summary: {
            phase,
            month: campaign.month,
            monthName: monthLabel(campaign.month),
            attempt: campaign.attempt,
            branch: campaign.branch,
            funding: campaign.funding,
            turn: game?.turn ?? null,
            activeSeat: game?.active ?? null,
            actionsLeft: game?.actionsLeft ?? null,
            threatLevel: game?.threatLevel ?? null,
            pending: game?.pendingTop?.t ?? null,
            moment: moment?.kind ?? null,
            stats: game?.stats ?? null,
            totalLogEntries: gameLog.totalCount,
            recordedSteps: commandHistory?.stepCount ?? null,
            undoDepth: undo.length,
            readingsCount: campaign.readings.length,
            resultsCount: campaign.results.length,
          },
        }
      : {}),
    gameLog,
    commandHistory,
    campaignHistory,
    ...(view && isJoinedPeer ? { viewerView: view } : {}),
  };

  return {
    save,
    recording,
    history,
    undo: undo.length > 0 ? undo : null,
  };
}
