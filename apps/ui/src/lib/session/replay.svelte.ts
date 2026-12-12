import {
  type AnimationCue,
  type Command,
  type OptionItem,
  type PlayerId,
  type PlayerView,
  type SeatId,
} from "@repo/game";
import type { LoadedReplay } from "./replay.ts";
import { SvelteSketch } from "@stefan.inc/boardgame-engine/svelte";
import type { ConnectionStatus, PeerInfo } from "@stefan.inc/game-networking";
import { syncRosterFromView } from "#lib/game/seatHelpers.ts";
import type { ChatEntry, CursorTool } from "./protocol.ts";
import { createReplayPlayerView, type SessionView } from "./session.svelte.ts";
import type { Moment } from "./presentation.ts";

export class ReplaySessionView implements SessionView {
  view = $state.raw<PlayerView | null>(null);
  readonly status: ConnectionStatus = "connected";
  readonly mode = "solo" as const;
  readonly room = null;
  readonly roomTitle = "Replay Archive";
  readonly locked = false;
  readonly playerName = "Spectator";
  readonly player = "spectator" as PlayerId;
  readonly localPlayers: readonly PlayerId[] = ["spectator" as PlayerId];
  readonly activeLocalPlayer = "spectator" as PlayerId;
  readonly peers: readonly PeerInfo[] = [];
  readonly cursors: Record<string, { x: number; z: number; tool?: CursorTool }> = {};
  readonly sketch = new SvelteSketch({ self: "spectator", send: () => {} });
  readonly chat: readonly ChatEntry[] = [];
  readonly ballots = [];
  revision = $state("replay");
  moment = $state.raw<Moment | null>(null);
  readonly readOnly = true;
  #listeners = new Set<(cues: readonly AnimationCue[], view: PlayerView) => void>();
  onnext?: () => void;
  readonly notice = null;
  readonly lastCues: readonly AnimationCue[] = [];
  readonly cueEpoch = 0;
  readonly canManageSeats = false;
  readonly canUndo = false;

  setFrame(frame: LoadedReplay["frames"][number], index: number, animate: boolean): void {
    const nextView = createReplayPlayerView(frame.world);
    this.revision = `replay-${index}`;
    this.view = nextView;
    this.moment = frame.moment;
    syncRosterFromView(nextView);
    if (animate) for (const notify of this.#listeners) notify(frame.cues, nextView);
  }

  onTransition(listener: (cues: readonly AnimationCue[], view: PlayerView) => void): () => void {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  selectLocalPlayer(): void {}
  optionsForSeat(_seat: SeatId): readonly OptionItem[] {
    return [];
  }
  advance(revision: string): void {
    if (revision === this.revision) this.onnext?.();
  }
  withdraw(): void {}
  send(_command: Command): string | null {
    return "Spectator replay mode is read-only";
  }
  sendAsActive(): string | null {
    return "Spectator replay mode is read-only";
  }
  dismissNotice(): void {}
  sendChat(): void {}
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
    this.#listeners.clear();
    this.sketch.dispose();
  }
}
