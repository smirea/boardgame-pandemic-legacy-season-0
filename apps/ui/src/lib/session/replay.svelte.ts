import {
  parseGameRecording,
  recordingFrames,
  viewFor,
  type AnimationCue,
  type Command,
  type GameRecording,
  type OptionItem,
  type PlayerId,
  type PlayerView,
  type SeatId,
  type World,
} from "@repo/game";
import type { ReplayMarker } from "@stefan.inc/boardgame-engine";
import { SvelteSketch } from "@stefan.inc/boardgame-engine/svelte";
import type { ConnectionStatus, PeerInfo } from "@stefan.inc/game-networking";
import { syncRosterFromView } from "#lib/game/seatHelpers.ts";
import type { ChatEntry, CursorTool } from "./protocol.ts";
import type { SessionView } from "./session.svelte.ts";

export type LoadedReplay = {
  record: GameRecording;
  frames: World[];
  markers: ReplayMarker[];
};

export function loadReplay(raw: unknown): LoadedReplay {
  const record = parseGameRecording(raw);
  const frames = recordingFrames(record);
  const markers: ReplayMarker[] = [];

  for (let i = 0; i < record.steps.length; i++) {
    const step = record.steps[i]!;
    const before = frames[i];
    const after = frames[i + 1];
    const frameIndex = i + 1;
    if (after?.game && before?.game && after.game.turn !== before.game.turn) {
      markers.push({
        frame: frameIndex,
        kind: "turn",
        label: `Turn ${after.game.turn}`,
      });
    }
    if (
      after?.game &&
      before?.game &&
      after.game.stats.incidents > before.game.stats.incidents
    ) {
      markers.push({
        frame: frameIndex,
        kind: "incident",
        label: `Incident #${after.game.stats.incidents}`,
      });
    }
    if (
      after?.game &&
      before?.game &&
      after.game.stats.outbreaks > before.game.stats.outbreaks
    ) {
      markers.push({
        frame: frameIndex,
        kind: "outbreak",
        label: `Outbreak #${after.game.stats.outbreaks}`,
      });
    }
    if (after?.game?.outcome && !before?.game?.outcome) {
      markers.push({
        frame: frameIndex,
        kind: "outcome",
        label: after.game.outcome.evaluation ?? "Mission Complete",
      });
    }
    if (step.command?.type === "DECIDE" && step.command.answer.t === "sabik-offer") {
      markers.push({
        frame: frameIndex,
        kind: "schism",
        label: `Sabik Offer: ${step.command.answer.choice === "accept" ? "Accepted" : "Declined"}`,
      });
    }
  }

  return { record, frames, markers };
}

export class ReplaySessionView implements SessionView {
  view = $state.raw<PlayerView | null>(null);
  readonly status: ConnectionStatus = "connected";
  readonly mode = "solo" as const;
  readonly room = null;
  readonly roomTitle = "Replay Archive";
  readonly locked = false;
  readonly player = "spectator" as PlayerId;
  readonly localPlayers: readonly PlayerId[] = ["spectator" as PlayerId];
  readonly activeLocalPlayer = "spectator" as PlayerId;
  readonly peers: readonly PeerInfo[] = [];
  readonly cursors: Record<string, { x: number; z: number; tool?: CursorTool }> = {};
  readonly sketch = new SvelteSketch({ self: "spectator", send: () => {} });
  readonly chat: readonly ChatEntry[] = [];
  readonly consensusVotes: Readonly<Record<string, Readonly<Partial<Record<SeatId, string>>>>> = {};
  readonly notice = null;
  readonly lastCues: readonly AnimationCue[] = [];
  readonly cueEpoch = 0;
  readonly canManageSeats = false;
  readonly canUndo = false;

  setWorld(world: World | null): void {
    if (!world) {
      this.view = null;
      return;
    }
    const viewer = world.table.seats[0]?.player ?? ("spectator" as PlayerId);
    const nextView = viewFor(world, viewer, 40, 0);
    this.view = nextView;
    syncRosterFromView(nextView);
  }

  onTransition(_listener: (cues: readonly AnimationCue[], view: PlayerView) => void): () => void {
    return () => {};
  }
  selectLocalPlayer(): void {}
  optionsForSeat(_seat: SeatId): readonly OptionItem[] {
    return [];
  }
  castConsensusVote(): void {}
  send(_command: Command): string | null {
    return "Spectator replay mode is read-only";
  }
  sendAsActive(): string | null {
    return "Spectator replay mode is read-only";
  }
  dismissNotice(): void {}
  sendChat(): void {}
  syncAppearance(): void {}
  pointer(): void {}
  addSoloSeat(): void {}
  removeSoloSeat(): void {}
  renameSeat(): void {}
  exportSave() {
    return null;
  }
  importSave(): void {}
  newCampaign(): void {}

  dispose(): void {
    this.sketch.dispose();
  }
}
