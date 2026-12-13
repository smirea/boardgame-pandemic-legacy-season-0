import type { FeedbackGameSessionLike, FeedbackHistoryFile, FeedbackSessionLike } from "#lib/feedbackState.ts";

export function captureSession(
  session: FeedbackSessionLike,
  gameSession?: FeedbackGameSessionLike | null,
): NonNullable<FeedbackHistoryFile["session"]> {
  return structuredClone({
    mode: session.mode,
    status: session.status,
    room: session.room,
    roomTitle: session.roomTitle,
    locked: session.locked,
    saveId: gameSession?.saveId ?? null,
    player: session.player,
    playerName: session.playerName,
    viewer: session.view?.viewer ?? null,
    viewerSeat: session.view?.viewerSeat ?? null,
    localPlayers: session.localPlayers,
    activeLocalPlayer: session.activeLocalPlayer,
    revision: session.revision,
    cueEpoch: session.cueEpoch,
    lastCues: session.lastCues,
    moment: session.moment,
    ballots: session.ballots,
    attendance: session.attendance,
    peers: session.peers,
    ...(gameSession && {
      connectionLabel: gameSession.connectionLabel,
      selectedLocalPlayer: gameSession.selectedLocalPlayer,
      waitingForHost: gameSession.waitingForHost,
      fatal: gameSession.fatal,
      errorCode: gameSession.errorCode,
      savingError: gameSession.savingError,
    }),
  });
}
