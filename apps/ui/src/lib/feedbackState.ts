import {
  buildAnimationCues,
  phaseOf,
  recordingFrames,
  toSave,
  topDecision,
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
  type World,
} from "@repo/game";
import type { ConnectionStatus, PeerInfo } from "@stefan.inc/game-networking";
import type { Ballots } from "#lib/session/agreement.ts";
import type { Attendance } from "#lib/session/attendance.ts";
import {
  interruptedReplay,
  presentTransition,
  saveCampaign,
  type CampaignSave,
  type Moment,
  type ReadingPosition,
} from "#lib/session/presentation.ts";
import type { ChatEntry, PeerFeedbackMarkAck, PeerFeedbackSnapshot } from "#lib/session/protocol.ts";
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
  readonly chat: readonly ChatEntry[];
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
  undo?: () => World[] | null | undefined;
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
    chatCount: number;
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
  chat: readonly ChatEntry[];
  viewerView?: PlayerView;
};

export type FeedbackBundle = {
  save: CampaignSave | Save | null;
  recording: GameRecording | null;
  history: FeedbackHistoryFile | null;
  undo: World[] | null;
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

function activeViewAndWorld(source: FeedbackGameSource) {
  const session = source.session?.() ?? source.gameSession?.() ?? null;
  const gameSession = source.gameSession?.() ?? null;
  const replay = source.replay?.() ?? null;
  const peerSnapshot = source.peerSnapshot?.() ?? null;
  const world =
    peerSnapshot?.save.world ??
    source.world?.() ??
    replay?.loaded.frames[replay.meta.frame]?.world ??
    null;
  const view = session?.view ?? null;
  return { session, gameSession, replay, peerSnapshot, world, view };
}

export function buildGameSetupLine(source: FeedbackGameSource): string | null {
  const { session, replay, peerSnapshot, world, view } = activeViewAndWorld(source);
  const label = source.label?.();
  const campaign = peerSnapshot?.save.world.campaign ?? view?.campaign ?? world?.campaign;
  const table = peerSnapshot?.save.world.table ?? view?.table ?? world?.table;
  const game = peerSnapshot?.save.world.game ?? view?.game ?? world?.game;
  const phase = peerSnapshot
    ? phaseOf(peerSnapshot.save.world)
    : (view?.phase ?? (world ? phaseOf(world) : null));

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
  const phaseText = phase
    ? !peerSnapshot && session?.moment
      ? `${phase} (${session.moment.kind})`
      : phase
    : null;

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
  const { session, gameSession, replay, peerSnapshot } = activeViewAndWorld(source);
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
    ...(gameSession ? { connectionLabel: gameSession.connectionLabel } : {}),
    room: session.room,
    roomTitle: session.roomTitle,
    locked: session.locked,
    saveId: gameSession?.saveId ?? null,
    player: session.player,
    playerName: session.playerName,
    viewer: session.view?.viewer ?? null,
    viewerSeat: session.view?.viewerSeat ?? null,
    ...(gameSession?.selectedLocalPlayer ? { selectedLocalPlayer: gameSession.selectedLocalPlayer } : {}),
    localPlayers: [...session.localPlayers],
    peers: session.peers.map((peer) => ({ id: peer.id, name: peer.name, connected: peer.connected })),
    ballots: session.ballots.length,
    revision: session.revision,
    ...(gameSession?.peerFeedbackSnapshots.length
      ? { pendingPeerSnapshots: gameSession.peerFeedbackSnapshots.length }
      : {}),
    ...(gameSession?.waitingForHost ? { waitingForHost: true } : {}),
    ...(gameSession?.savingError ? { savingError: gameSession.savingError } : {}),
    ...(gameSession?.fatal ? { fatal: gameSession.fatal } : {}),
    ...(gameSession?.errorCode ? { errorCode: gameSession.errorCode } : {}),
  };
}

export function buildGameContext(source: FeedbackGameSource): Record<string, unknown> | null {
  const { session, gameSession, replay, peerSnapshot, world, view } = activeViewAndWorld(source);
  const campaign = peerSnapshot?.save.world.campaign ?? view?.campaign ?? world?.campaign;
  if (!campaign) return null;
  const phase = peerSnapshot
    ? phaseOf(peerSnapshot.save.world)
    : (view?.phase ?? (world ? phaseOf(world) : "unknown"));
  const game = peerSnapshot?.save.world.game ?? view?.game ?? world?.game;
  const pending = peerSnapshot
    ? (topDecision(peerSnapshot.save.world)?.t ?? null)
    : (view?.game?.pendingTop?.t ?? (world ? topDecision(world)?.t ?? null : null));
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
    threatLevel: view?.game?.threatLevel ?? null,
    pending,
    moment: peerSnapshot ? null : (session?.moment?.kind ?? null),
    stats: game?.stats ?? null,
    totalLogCount:
      peerSnapshot?.save.world.game?.log.length ??
      world?.game?.log.length ??
      view?.game?.totalLogCount ??
      0,
    recordingSteps:
      peerSnapshot?.recording?.steps.length ??
      replay?.loaded.record.steps.length ??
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
  const capturedAt = options.capturedAt ?? new Date().toISOString();
  if (!source) {
    return { save: null, recording: null, history: null, undo: null };
  }

  const { session, gameSession, replay, peerSnapshot, world: directWorld, view } = activeViewAndWorld(source);
  const label = source.label?.() ?? undefined;
  const extra = source.extra?.() ?? undefined;
  const isJoinedPeer = !peerSnapshot && session?.mode === "join";

  let save: CampaignSave | Save | null = null;
  let recording: GameRecording | null = null;
  let undo: World[] = [];
  let markAck: PeerFeedbackMarkAck | null = null;

  if (peerSnapshot) {
    save = peerSnapshot.save;
    recording = peerSnapshot.recording ?? peerSnapshot.save.record ?? null;
    undo = peerSnapshot.undo;
  } else if (isJoinedPeer) {
    // Untrusted/joined peers never receive raw World, CampaignSave, GameRecording, or Undo.
    if (source.requestMark) {
      markAck = await source.requestMark();
    }
  } else {
    if (source.save) {
      save = source.save() ?? null;
    } else if (replay) {
      save = replaySaveForFrame(replay.loaded, replay.meta.frame);
    } else if (directWorld) {
      save = toSave(directWorld);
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

  if (!session && !replay && !peerSnapshot && !directWorld && !save && !recording) {
    return { save: null, recording: null, history: null, undo: null };
  }

  const world = save?.world ?? directWorld ?? null;
  const campaign = world?.campaign ?? view?.campaign ?? null;
  const game = world?.game ?? view?.game ?? null;
  const phase = peerSnapshot
    ? phaseOf(peerSnapshot.save.world)
    : (view?.phase ?? (world ? phaseOf(world) : null));

  let formatView: PlayerView | null = null;
  if (world?.game) {
    const viewerId = view?.viewer ?? session?.player ?? world.table.seats[0]?.player ?? "p1";
    formatView = viewFor(world, viewerId, 0, 0);
  } else if (view?.game) {
    formatView = view;
  }

  const rawEntries = world?.game
    ? world.game.log
    : markAck
      ? markAck.log
      : (view?.game?.recentLog ?? []);
  const gameLog = {
    complete: Boolean(world || markAck),
    disclosedOnly: !world,
    totalCount: world?.game
      ? world.game.log.length
      : markAck
        ? markAck.log.length
        : (view?.game?.totalLogCount ?? 0),
    entries: rawEntries.map((entry) => formatLogEntry(formatView, entry, options.formatEntry)),
  };

  const commandHistory = recording
    ? {
        recordingId: recording.id,
        startedAt: recording.startedAt,
        meta: recording.meta,
        stepCount: recording.steps.length,
        ...(replay ? { currentStep: replay.meta.step } : {}),
        steps: recording.steps.map((step, index) => ({
          step: index + 1,
          at: step.at,
          by: step.by,
          phaseBefore: step.phaseBefore ?? null,
          phaseAfter: step.phaseAfter ?? null,
          command: step.command,
        })),
        notes: recording.notes,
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

  const pending = peerSnapshot
    ? (topDecision(peerSnapshot.save.world)?.t ?? null)
    : (view?.game?.pendingTop?.t ?? (world ? topDecision(world)?.t ?? null : null));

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
    !peerSnapshot && gameSession?.peerFeedbackSnapshots.length
      ? gameSession.peerFeedbackSnapshots.map((entry) => ({
          id: entry.id,
          at: entry.at,
          requestedBy: entry.requestedBy,
          revision: entry.revision,
          peerRevision: entry.peerRevision,
        }))
      : undefined;

  const history: FeedbackHistoryFile = {
    capturedAt,
    source: source.kind,
    ...(label ? { label } : {}),
    route,
    ...(session
      ? {
          session: {
            mode: replay ? "replay" : session.mode,
            status: session.status,
            ...(gameSession ? { connectionLabel: gameSession.connectionLabel } : {}),
            room: session.room,
            roomTitle: session.roomTitle,
            locked: session.locked,
            saveId: gameSession?.saveId ?? null,
            player: session.player,
            playerName: session.playerName,
            viewer: view?.viewer ?? null,
            viewerSeat: view?.viewerSeat ?? null,
            ...(gameSession ? { selectedLocalPlayer: gameSession.selectedLocalPlayer } : {}),
            localPlayers: [...session.localPlayers],
            activeLocalPlayer: session.activeLocalPlayer,
            revision: session.revision,
            cueEpoch: session.cueEpoch,
            lastCues: [...session.lastCues],
            moment: session.moment,
            ballots: [...session.ballots],
            attendance: session.attendance,
            peers: [...session.peers],
            ...(gameSession
              ? {
                  waitingForHost: gameSession.waitingForHost,
                  fatal: gameSession.fatal,
                  errorCode: gameSession.errorCode,
                  savingError: gameSession.savingError,
                }
              : {}),
          },
        }
      : {}),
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
            threatLevel: view?.game?.threatLevel ?? null,
            pending,
            moment: peerSnapshot ? null : (session?.moment?.kind ?? null),
            stats: game?.stats ?? null,
            totalLogEntries: gameLog.totalCount,
            recordedSteps: recording?.steps.length ?? null,
            undoDepth: undo.length,
            readingsCount: campaign.readings.length,
            resultsCount: campaign.results.length,
            chatCount: session?.chat.length ?? 0,
          },
        }
      : {}),
    gameLog,
    commandHistory,
    campaignHistory,
    chat: session ? [...session.chat] : [],
    ...(view && isJoinedPeer ? { viewerView: view } : {}),
  };

  return {
    save,
    recording,
    history,
    undo: undo.length > 0 ? undo : null,
  };
}
