import {
  appearanceFor,
  createGameSession as createEngineSession,
  createMilestoneScenario,
  createRecording,
  decisionOwner,
  optionsFor,
  phaseOf,
  recordGameStep,
  reject,
  SEAT_IDS,
  signingStage,
  topDecision,
  toSave,
  viewFor,
  type AgentAppearance,
  type AnimationCue,
  type Command,
  type EngineState,
  type GameRecording,
  type GameSession as Engine,
  type MilestoneId,
  type OptionItem,
  type PlayerId,
  type PlayerView,
  type Save,
  type SeatId,
  type UndoEntry,
  type World,
} from "@repo/game";
import { isEqual } from "es-toolkit";
import { buildLobbyRoomInfo, tablePlayers, type Stroke } from "@stefan.inc/boardgame-engine";
import { CursorTracker } from "@stefan.inc/boardgame-engine/browser";
import { createAnnouncements, SvelteSketch, type Toast } from "@stefan.inc/boardgame-engine/svelte";
import {
  createHost,
  createMemoryTransport,
  createWebRtcTransport,
  joinHost,
  peerId,
  type ConnectionStatus,
  type HostSession,
  type PeerId,
  type PeerInfo,
  type Session,
} from "@stefan.inc/game-networking";
import { seatForPassport } from "#lib/game/seatHelpers.ts";
import { syncRosterFromView } from "#lib/agents/identity.svelte.ts";
import { LS } from "#lib/storage.ts";
import {
  parseMsg,
  parsePresence,
  parseSnapshot,
  wireSnapshot,
  type LiveStage,
  type TableSnapshot,
  type WireSnapshot,
  type CursorTool,
  type Msg,
  type PeerFeedbackMarkAck,
  type PeerFeedbackSnapshot,
  type Presence,
} from "./protocol.ts";
import { LiveStageRoom, visibleStage } from "./liveStage.ts";
import { settled } from "#lib/packages/handling.ts";
import { describeFundingEdit, nextPassport, requiresAgreement, signingOrder, vote, type Ballots, type Proposal } from "./agreement.ts";
import {
  disclosedWorld,
  markReading,
  presentTransition,
  resumePresentation,
  saveCampaign,
  type CampaignSave,
  type Moment,
  type Presentation,
} from "./presentation.ts";
import {
  controller, currentRequest, drawNarrationMaster, heldSeats, isCoverCheck, isPresent, permission, reconcileUndoVote, requestSeatChange, storyLeader, storyMoment, voterSeats,
  type Assignment, type Attendance, type SeatIntent,
} from "./attendance.ts";
import { preserveSoloReceipts, wardrobeViewer } from "./wardrobeViewer.ts";
import { captureSession } from "#lib/feedback/session.ts";
import { parseCampaignSave } from "./backup.ts";
import { loadReplay } from "./replay.ts";
import { recordedResult, replayLibrary } from "./replays.ts";
import { describePhase, saveLibrary, type LocalSave } from "./saves.ts";
import {
  readActiveSession,
  saveStoredDrawings,
  storedDrawings,
  storedId,
  storedName,
  storedUndo,
  validateStoredBallots,
  writeActiveSession,
} from "./stored.ts";

export type Mode = "solo" | "host" | "join";
export type { PeerFeedbackMarkAck, PeerFeedbackSnapshot };

const MAX_PEER_FEEDBACK_SNAPSHOTS = 6;
const FEEDBACK_MARK_COOLDOWN_MS = 2_000;

export type GameSessionOptions = {
  mode: Mode;
  room?: string;
  password?: string;
  saveId?: string;
  title?: string;
  save?: CampaignSave | null;
  local?: LocalSave["local"];
  undo?: readonly (UndoEntry | World)[];
  player?: string;
  persist?: boolean;
  name?: string;
  temporary?: { library: typeof saveLibrary; replays: Map<string, GameRecording> };
};

function isDraw(command: Command) {
  return command.type === "DRAW_THREAT" || command.type === "FLIP_OPENING_THREAT" || command.type === "DRAW_PLAYER_CARDS";
}

function recordingFinished(world: World, pending: Presentation | null) {
  return !pending && (!world.game || phaseOf(world) === "finished");
}

export type DebugApi = {
  getView: () => PlayerView | null;
  getWorld: () => World | null;
  getSave: () => Save | null;
  loadSave: (raw: unknown) => void;
  loadMilestone: (milestone: MilestoneId, playerCount?: 2 | 3 | 4) => void;
  checkpoint: (name: string) => void;
  restore: (name: string) => boolean;
  checkpoints: () => string[];
  send: (cmd: Command) => string | null;
  legalOptions: (seat?: SeatId) => OptionItem[];
  stepBot: (count?: number) => number;
  exportRecord: () => GameRecording | null;
};

type HostEnvelope = Omit<TableSnapshot, "view"> & {
  world: World;
  undoDepth: number;
  undoReveals: boolean;
};

export type TransitionListener = (cues: readonly AnimationCue[], view: PlayerView, previousRevision: string) => void;

export interface SessionView {
  readonly readOnly?: boolean;
  readonly playbackRate: number;
  readonly view: PlayerView | null;
  readonly status: ConnectionStatus;
  readonly mode: Mode;
  readonly room: string | null;
  readonly roomTitle: string;
  readonly locked: boolean;
  readonly player: PlayerId;
  readonly playerName: string;
  readonly localPlayers: readonly PlayerId[];
  readonly activeLocalPlayer: PlayerId;
  readonly peers: readonly PeerInfo[];
  readonly cursors: Record<string, { x: number; z: number; tool?: CursorTool }>;
  readonly sketch: SvelteSketch;
  readonly attendance: Attendance | null;
  readonly ballots: Ballots;
  readonly fundingEdit?: TableSnapshot["fundingEdit"];
  readonly liveStage: LiveStage | null;
  setLiveStage(stage: LiveStage | null): void;
  readonly revision: string;
  readonly moment: Moment | null;
  readonly narrationMaster: PlayerId | null;
  readonly toasts: readonly Toast[];
  readonly notice: { text: string; at: number } | null;
  readonly lastCues: readonly AnimationCue[];
  readonly cueEpoch: number;
  readonly canManageSeats: boolean;
  readonly canUndo: boolean;
  onTransition(listener: TransitionListener): () => void;
  selectLocalPlayer(id: PlayerId): void;
  advance(revision: string): void;
  withdraw(): void;
  send(command: Command): string | null;
  sendAsActive(build: (player: PlayerId) => Command): string | null;
  notify(text: string): void;
  dismissNotice(): void;
  pointer(point: { x: number; z: number; tool?: CursorTool } | null): void;
  seatAction(intent: SeatIntent): void;
  renameSeat(playerId: PlayerId, name: string): void;
  exportSave(): Save | null;
  importSave(raw: unknown): void;
  newCampaign(): void;
}

function operativeName(seat: SeatId, names: string[]) {
  const used = new Set(names.map(name => name.trim().toLowerCase()));
  let n = SEAT_IDS.indexOf(seat) + 1;
  while (used.has(`player ${n}`)) n++;
  return `Player ${n}`;
}

export function canAdvance(session: SessionView) {
  return !!session.view?.viewerSeat && !session.readOnly && (session.mode !== "join" || session.status === "connected");
}

export function narration(session: SessionView) {
  const leader = storyLeader(session.moment, session.narrationMaster, session.attendance);
  if (!leader) return;
  const mine = leader === session.player;
  const { name } = roomAuthor(session, leader);
  const away = !session.attendance?.present.some(person => person.id === leader);
  return { mine, label: mine ? `${name} (you)` : away ? `${name} (away)` : name };
}

export function approvalProgress(session: SessionView, type: "ADVANCE" | "FINISH_UPKEEP") {
  if (session.mode === "solo" || session.readOnly || !session.view) return;
  const voters = tablePlayers({ seats: voterSeats(session.view.table.seats, session.attendance) });
  const agreed = voters.filter(id => session.ballots.some(b => b.type === type && b.player === id));
  return { count: agreed.length, total: voters.length, mine: agreed.includes(session.player) };
}

export function tableConnected(session: SessionView) {
  return session.status === "connected" ||
    (session.mode === "host" && session.status === "reconnecting" &&
      session.peers.some(p => p.connected && String(p.id) !== session.player));
}

export function roomAuthor(session: SessionView, id: string) {
  const seats = session.view?.table.seats ?? [];
  const held = voterSeats(seats, session.attendance).filter(s => s.player === id);
  const own = seats.find(s => s.player === id);
  const seat = held.find(s => s.seat === own?.seat) ?? held[0];
  const person = session.attendance?.present.find(p => p.id === id);
  const name = seat?.name ?? person?.name ?? (session.player === id ? session.playerName : session.peers.find(p => p.id === id)?.name) ?? "Guest";
  return { name, seat: seat?.seat };
}

function operativeFor(
  world: World, person: PlayerId, attendance: Attendance | null,
  selected?: PlayerId, moment?: Moment | null,
): PlayerId {
  const seats = heldSeats(world.table.seats, attendance, person);
  if (!seats.length) {
    // A returning owner is a spectator until their approved cover hands control back.
    return world.table.seats.some((s) => s.player === person) ? `observer-${person}` : person;
  }
  if (!attendance && selected && seats.some((s) => s.player === selected)) return selected;
  const scratch = isCoverCheck(moment) && world.campaign.seating.find((s) => s.passport === moment.color);
  const owner = seats.find((s) => s.seat === (scratch ? scratch.seat : decisionOwner(world)));
  if (owner) return owner.player;
  const game = world.game;
  if (game) {
    if (world.stack.some((e) => e.t === "wait-aliases")) {
      const next = seats.find((s) => !game.aliasesChosen.includes(s.seat));
      if (next) return next.player;
      return seats.find((s) => s.player === selected)?.player ?? seats[0]!.player;
    }
    if (game.upkeep) {
      const next = seats.find((s) => !game.upkeep!.done.includes(s.player));
      if (next) return next.player;
    }
    const active = seats.find((s) => s.seat === game.active);
    if (active) return active.player;
  }
  return seats.find((s) => s.player === selected)?.player ?? seats[0]!.player;
}

export class SessionNotices {
  readonly #announcements = createAnnouncements({ defaultToastMs: 5500 });
  // Pending commands use object identity to distinguish a rejection from a local hint.
  #refusal = $state.raw<SessionView["notice"]>(null);

  get toasts() {
    return this.#announcements.toasts;
  }

  get notice() {
    return this.toasts.length ? this.#refusal : null;
  }

  notify(text: string): void {
    this.dismissNotice();
    this.#announcements.toast(text);
  }

  protected notifyRefusal(text: string): void {
    this.notify(text);
    this.#refusal = { text, at: Date.now() };
  }

  dismissNotice(): void {
    this.#announcements.clear();
    this.#refusal = null;
  }
}

export class GameSession extends SessionNotices implements SessionView {
  readonly playbackRate = 1;
  view = $state.raw<PlayerView | null>(null);
  status = $state<ConnectionStatus>("connecting");
  peers = $state.raw<PeerInfo[]>([]);
  cursors = $state.raw<Record<string, { x: number; z: number; tool?: CursorTool }>>({});
  ballots = $state.raw<Ballots>([]);
  fundingEdit = $state.raw<TableSnapshot["fundingEdit"]>();
  attendance = $state.raw<Attendance | null>(null);
  #assignments: readonly Assignment[] = [];
  #request: Attendance["request"] = null;
  readonly #stages = new LiveStageRoom();
  #liveStage = $state.raw<LiveStage | null>(null);
  get liveStage() { return this.#liveStage; }
  revision = $state("");
  moment = $state.raw<Moment | null>(null);
  narrationMaster = $state<PlayerId | null>(null);
  #presentation: Presentation | null = null;
  #settling?: ReturnType<typeof setTimeout>;
  #offeredSeat = false;
  waitingForHost = $state(false);
  fatal = $state<string | null>(null);
  errorCode = $state<string | null>(null);
  roomTitle = $state("");
  lastCues = $state.raw<AnimationCue[]>([]);
  cueEpoch = $state(0);
  selectedLocalPlayer = $state<PlayerId>("");
  replaced = false;

  readonly mode: Mode;
  readonly room: string | null;
  readonly locked: boolean;
  readonly selfId: PeerId;
  readonly player: PlayerId;
  saveId: string | null;

  readonly #net: Session<Msg, Presence, unknown>;
  readonly #host: HostSession<Msg, Presence, HostEnvelope> | null = null;
  readonly #engine: Engine | null = null;
  readonly #persist: boolean;
  readonly #temporary?: GameSessionOptions["temporary"];
  #name: string;
  #requestedName: string | null = null;
  #drawRevision?: string;
  #acceptedTurnStart?: { revision: string; peer: PeerId; player: PlayerId };
  readonly #cursors = new CursorTracker();
  readonly #unsubCursors: () => void;
  readonly #sketch: SvelteSketch;
  #record: GameRecording | null = null;
  #completed: GameRecording | null = null;
  #pendingReplays = new Map<string, { record: GameRecording; world: World }>();
  peerFeedbackSnapshots = $state.raw<readonly PeerFeedbackSnapshot[]>([]);
  #lastFeedbackMark = new Map<PeerId, { at: number; id: string; position: number }>();
  #feedbackPosition = 0;
  #feedbackMarks = new Map<
    string,
    {
      peerRevision: string;
      resolve: (ack: PeerFeedbackMarkAck | null) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  savingError = $state<string | null>(null);
  #creating: boolean;
  #dirtyWrite = false;
  #writingLoop: Promise<void> | null = null;
  #pendingWriteVersion = 0;
  #drawingsTimer: ReturnType<typeof setTimeout> | null = null;
  #onPageHide: (() => void) | null = null;
  #transitionListeners = new Set<TransitionListener>();

  constructor(options: GameSessionOptions) {
    super();
    this.mode = options.mode;
    this.#temporary = options.temporary;
    this.#name = options.name || storedName();
    this.#persist = options.persist ?? options.save === undefined;
    this.#creating = this.#persist && !options.save && options.mode !== "join";
    this.selfId = options.player ? peerId(options.player) : storedId();
    this.player = this.selfId as string as PlayerId;
    this.selectedLocalPlayer = this.mode === "solo" ? "" : this.player;
    this.room = options.mode === "solo" ? null : (options.room ?? null);
    this.locked = Boolean(options.password);
    this.saveId =
      options.mode === "join"
        ? null
        : (options.saveId ?? (this.#persist ? crypto.randomUUID() : null));
    this.roomTitle =
      options.title?.trim() || (options.mode === "join" ? "" : `${storedName()}'s Operation`);

    const transport =
      options.mode === "solo"
        ? createMemoryTransport()
        : createWebRtcTransport({
            signalUrl: new URL(__SIGNAL_URL__, location.href).href,
          });

    const baseConfig = {
      selfId: this.selfId,
      name: this.#name,
      transport,
      ...(this.room ? { room: this.room } : {}),
      ...(options.password ? { password: options.password } : {}),
      parseMsg,
      parsePresence,
    };

    if (options.mode === "join") {
      this.#net = joinHost<Msg, Presence, WireSnapshot>({
        ...baseConfig,
        parseState: parseSnapshot,
      });
    } else {
      const host = createHost<Msg, Presence, HostEnvelope, WireSnapshot>({
        ...baseConfig,
        view: (envelope, viewerId) => wireSnapshot(this.#snapshot(envelope, viewerId as string)),
      });
      this.#net = host;
      this.#host = host;
    }

    this.#sketch = new SvelteSketch({
      self: this.selfId,
      send: (message) => {
        if (tableConnected(this)) {
          this.#net.send({ t: "sketch", message });
        }
        if (this.mode !== "join" && this.#persist) {
          this.#scheduleDrawingsSave();
        }
      },
    });

    if (this.mode !== "join" && this.#persist) {
      this.#sketch.restore(storedDrawings(this.saveId));
    }

    this.#unsubCursors = this.#cursors.subscribe((tracked) => {
      const next: Record<string, { x: number; z: number; tool?: CursorTool }> = {};
      for (const [id, entry] of Object.entries(tracked)) {
        if (entry.resting) continue;
        next[id] = entry.tool
          ? { x: entry.x, z: entry.y, tool: entry.tool }
          : { x: entry.x, z: entry.y };
      }
      this.cursors = next;
    });

    this.#net.on("status", (status) => {
      if (status !== "connected") {
        this.#drawRevision = undefined;
        this.#clearFeedbackMarks();
      }
      this.waitingForHost = false;
      if (this.mode === "join" && status === "connected") {
        // The channel opens before the host sends the current revision and seat ownership.
        this.#net.send({ t: "draw-ask" });
        return;
      }
      this.status = status;
      if (this.#host && status === "connected") {
        this.#publishRoom();
      }
    });

    this.#net.on("state", (incoming) => {
      const { snapshot: next } = incoming as WireSnapshot;
      this.#receive(next);
      this.status = this.#net.status;
      this.#autoSitPeer(next.view);
    });

    this.#net.on("peers", (peers) => {
      this.peers = peers;
      this.#cursors.retain(new Set(peers.filter((p) => p.connected).map((p) => p.id)));
      if (this.#host) {
        for (const p of peers) {
          if (p.id !== this.selfId) {
            this.#host.send(
              { t: "save-meta", saveId: this.saveId ?? "remote", title: this.roomTitle },
              p.id,
            );
          }
        }
        if (this.#engine && this.mode === "host") this.#publishEngineState(this.#engine.state, [], "room");
        this.#publishRoom();
      }
    });

    this.#net.on("presence", (presence, from) => {
      this.#cursors.update(
        from,
        presence
          ? { x: presence.x, y: presence.z, ...(presence.tool ? { tool: presence.tool } : {}) }
          : null,
      );
    });

    this.#net.on("error", (error) => {
      if (error.code === "no-host") {
        this.waitingForHost = true;
        return;
      }
      if (error.code === "replaced") this.replaced = true;
      if (error.code === "invalid-state") {
        this.errorCode = error.code;
        this.fatal =
          "The host is running a different version of the game. Reload both browsers to reconnect.";
        if (this.mode === "join") this.#net.close();
      } else if (error.fatal) {
        this.errorCode = error.code;
        this.fatal = error.message;
      } else {
        this.notifyRefusal(error.message);
      }
      if (this.fatal) clearTimeout(this.#settling);
    });

    this.#net.on("message", (msg, from) => this.#onMessage(msg, from));
    if (this.mode !== "join") this.status = this.#net.status;

    if (options.mode !== "join") {
      const save = options.save ? parseCampaignSave(options.save) : null;
      const local = this.#persist && options.local?.saveId === this.saveId ? options.local : undefined;
      if (save) this.#restoreCampaign(save);
      const undo = options.undo
        ? options.undo
        : local && save && !this.#presentation
          ? storedUndo(local.undo, save.world)
          : [];
      this.#engine = createEngineSession({
        seed: Math.floor(Math.random() * 2 ** 31),
        ...(save ? { save } : {}),
        undo,
      });
      this.#engine.subscribe((transition) => {
        this.#onEngineTransition(
          transition.before,
          transition.after,
          transition.command,
          transition.cues,
        );
      });
      const initialMoment = this.#presentation?.moments[this.#presentation.index] ?? null;
      const restoredBallots = local && save && this.mode === "host"
        ? validateStoredBallots(
            local.ballots,
            this.#engine.state.world,
            initialMoment,
            this.#assignments,
            this.#engine.state.undo.length,
          )
        : [];
      this.#publishEngineState(this.#engine.state, [], "restore", restoredBallots);
      this.#ensureInitialSeats();
      if (this.#persist && typeof window !== "undefined") {
        this.#onPageHide = () => {
          if (this.#creating || this.replaced || !this.saveId || !this.#engine) return;
          if (this.#drawingsTimer !== null) {
            clearTimeout(this.#drawingsTimer);
            this.#drawingsTimer = null;
            this.#saveDrawingsNow();
          }
          saveLibrary.putSoon({ id: this.saveId, name: this.roomTitle, save: this.#localSave() }, { stash: true });
          void saveLibrary.flush();
        };
        window.addEventListener("pagehide", this.#onPageHide);
      }
    }
  }

  get connectionLabel(): string {
    if (this.waitingForHost) return "No host on the last check · Retrying";
    if (this.mode === "host" && this.status === "reconnecting") {
      return tableConnected(this) ? "Table connected · Restoring invites" : "Restoring room invites";
    }
    return this.status;
  }

  get playerName(): string { return this.#name; }

  get sketch(): SvelteSketch {
    return this.#sketch;
  }

  get canManageSeats(): boolean {
    return this.mode !== "join";
  }

  get canUndo(): boolean {
    return Boolean(this.view?.canUndo);
  }

  get recordingSteps(): number | null {
    return (this.#record ?? this.#completed)?.steps.length ?? null;
  }

  get undoDepth(): number {
    if (!this.#engine || this.#presentation) return 0;
    return this.#engine.state.undo.length;
  }

  get localPlayers(): readonly PlayerId[] {
    return heldSeats(this.view?.table.seats ?? [], this.attendance, this.player).map((s) => s.player);
  }

  get activeLocalPlayer(): PlayerId {
    return this.view?.viewer ?? this.player;
  }

  selectLocalPlayer(id: PlayerId): void {
    this.selectedLocalPlayer = id;
    if (this.#engine) {
      this.#publishEngineState(this.#engine.state, [], "room");
    }
  }

  setLiveStage(stage: LiveStage | null): void {
    const msg = { t: "stage", stage, revision: this.revision } as const;
    if (this.#engine) this.#stage(this.player, msg);
    else if (this.status === "connected") this.#net.send(msg);
  }

  #stage(from: PlayerId, msg: Extract<Msg, { t: "stage" }>) {
    if (!this.#engine || this.#presentation) return;
    const state = this.#engine.state;
    if (this.#stages.update(state.world, this.attendance, this.revision, from, msg)) {
      this.#publishEngineState(state, [], "room");
    }
  }

  advance(revision: string): void {
    if (this.#engine) {
      this.#advance(this.player, revision);
    } else if (this.status === "connected") {
      this.#net.send({ t: "advance", revision });
    }
  }

  withdraw(): void {
    if (this.#engine) {
      this.#withdraw(this.player);
    } else if (this.status === "connected") {
      this.#net.send({ t: "withdraw", revision: this.revision });
    }
  }

  #withdraw(player: PlayerId): void {
    if (!this.#engine || !this.ballots.some((b) => b.player === player)) return;
    this.ballots = this.ballots.filter((b) => b.player !== player);
    this.#publishEngineState(this.#engine.state, [], "room");
    this.#flushPersistenceNow();
  }

  #agreed(choice: Proposal): boolean {
    if (!this.#engine) return false;
    if (this.mode === "solo") return true;
    const { world } = this.#engine.state;
    const seats = voterSeats(world.table.seats, this.attendance);
    const { ballots, agreed } = vote(seats, this.ballots, choice);
    this.ballots = ballots;
    if (!agreed) {
      this.#publishEngineState(this.#engine.state, [], "room");
      this.#flushPersistenceNow();
    }
    return agreed;
  }

  #advance(player: PlayerId, revision: string): void {
    const pending = this.#presentation;
    if (!this.#engine || !pending || revision !== this.revision) return;
    const seats = heldSeats(pending.before.table.seats, this.attendance, player);
    if (!seats.length || !isPresent(this.attendance, seats[0]!.player)) return;
    const leader = storyLeader(this.moment, this.narrationMaster, this.attendance);
    if (leader && leader !== player) return;
    if (isCoverCheck(this.moment)) {
      const seat = seatForPassport(this.view, this.moment.color);
      if (seat && !seats.some((s) => s.seat === seat)) return;
    }
    if (this.moment?.kind === "ready" && !this.#agreed({ type: "ADVANCE", player })) return;
    this.#showNext(pending);
  }

  #showNext(pending: Presentation) {
    if (!this.#engine || this.#presentation !== pending) return;
    pending.index++;
    if (pending.index === pending.moments.length) this.#presentation = null;
    this.#publishEngineState(this.#engine.state, pending.cues[pending.index] ?? [], "decision");
  }

  onTransition(listener: TransitionListener): () => void {
    this.#transitionListeners.add(listener);
    return () => this.#transitionListeners.delete(listener);
  }

  send(command: Command): string | null {
    if (this.mode !== "solo" && command.type !== "JOIN" && !this.localPlayers.includes(command.player)) return "Not your seat";
    if (this.#engine) {
      return this.#applyHostCommand(command, null);
    }
    if (this.status !== "connected") {
      this.notifyRefusal("Reconnecting to host...");
      return "Not connected to host";
    }
    if (isDraw(command)) {
      if (this.#drawRevision === this.revision) return null;
      this.#drawRevision = this.revision;
    }
    const photo = this.view && command.type === "SIGN_PASSPORT"
      ? appearanceFor(this.view.campaign.wardrobe, command) : undefined;
    this.#net.send({ t: "command", command, revision: this.revision, photo });
    return null;
  }

  sendAsActive(build: (player: PlayerId) => Command): string | null {
    return this.send(build(this.activeLocalPlayer));
  }

  pointer(point: { x: number; z: number; tool?: CursorTool } | null): void {
    if (!tableConnected(this)) return;
    this.#net.sendPresence(point);
  }

  seatAction(intent: SeatIntent): void {
    if (this.#engine) this.#seatAction(this.player, intent);
    else if (this.status === "connected") this.#net.send({ t: "seat", revision: this.revision, intent });
    else this.notifyRefusal("Reconnect before changing seats");
  }

  #refuse(actor: PlayerId, reason: string, drawRevision?: string) {
    if (actor === this.player) this.notifyRefusal(reason);
    else this.#host?.send({ t: "rejected", reason, drawRevision }, actor as PeerId);
    return reason;
  }

  #seatAction(actor: PlayerId, intent: SeatIntent) {
    if (!this.#engine) return;
    const { world } = this.#engine.state;
    const seats = world.table.seats;
    const room = this.attendance;
    if (intent.kind === "add") {
      if (this.#presentation || this.view?.phase !== "lobby" || !heldSeats(seats, room, actor).length) {
        return this.#refuse(actor, "Add an operative from your seat in the lobby");
      }
      const player = crypto.randomUUID();
      const name = operativeName(intent.seat, seats.map(s => s.name));
      const command = { type: "JOIN", player, name, seat: intent.seat } as const;
      const reason = reject(world, command);
      if (reason) return this.#refuse(actor, reason);
      if (room) {
        const person = room.present.find((p) => p.id === actor);
        if (!person) return this.#refuse(actor, "Rejoin the table to add an operative");
        this.#assignments = [...this.#assignments, { player, by: actor, name: person.name }];
      }
      this.#engine.dispatch(command);
      return;
    }
    if (!room) return;
    const previous = room;
    const result = requestSeatChange(seats, room, actor, intent, () => crypto.randomUUID());
    if (typeof result === "string") return this.#refuse(actor, result);
    const changed = result.assignments !== this.#assignments;
    this.#assignments = result.assignments;
    this.#request = result.request;
    if (changed && world.table.undoVote) {
      const next = this.#attendance(world);
      if (next) {
        const updated = structuredClone(world);
        updated.table.undoVote = reconcileUndoVote(seats, previous, next, world.table.undoVote);
        this.#engine.replaceState({ world: updated, undo: this.#engine.state.undo });
      }
    }
    this.#publishEngineState(this.#engine.state, [], changed ? "decision" : "room");
  }

  #attendance(world: World): Attendance | null {
    if (this.mode === "solo") return null;
    const present = [
      { id: this.player, name: this.#name },
      ...this.peers.filter((p) => p.connected && p.id !== this.selfId).map((p) => ({ id: p.id, name: p.name })),
    ];
    const room = { host: this.player, present, assignments: this.#assignments, request: this.#request };
    this.#request = room.request = currentRequest(world.table.seats, room);
    return room;
  }

  renameSeat(playerId: PlayerId, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    const seats = this.#engine?.state.world.table.seats ?? this.view?.table.seats ?? [];
    const seat = seats.find((s) => s.player === playerId);
    if (!seat) return;
    if (playerId === this.player) this.#requestedName = trimmed;
    const reason = this.send({ type: "TAKE_SEAT", player: playerId, name: trimmed, seat: seat.seat });
    if (reason && playerId === this.player) this.#requestedName = null;
  }

  exportSave(): CampaignSave | null {
    if (!this.#engine) return null;
    const save = saveCampaign(this.#engine.state.world, this.#presentation, this.#record ?? this.#completed, this.#assignments);
    if (this.narrationMaster) save.narrationMaster = this.narrationMaster;
    // A new attempt replaces save.record even if the previous one hasn't reached the replay library yet.
    const earlier = [...this.#pendingReplays.values()].filter(({ record }) => record.id !== save.record?.id);
    if (earlier.length) save.pendingReplays = earlier.map(({ record }) => structuredClone(record));
    return save;
  }

  exportUndo(): UndoEntry[] {
    if (!this.#engine || this.#presentation) return [];
    return this.#engine.state.undo.map((entry) => structuredClone(entry));
  }

  exportRecord(): GameRecording | null {
    const record = this.#record ?? this.#completed;
    if (!record) return null;
    const copy = structuredClone(record);
    markReading(copy, this.#presentation);
    return copy;
  }

  dismissPeerFeedbackSnapshot(id: string): void {
    this.peerFeedbackSnapshots = this.peerFeedbackSnapshots.filter((entry) => entry.id !== id);
  }

  /**
   * Asks the host to freeze an authoritative in-memory snapshot for this feedback capture and
   * returns only the spoiler-safe disclosed game log plus correlation metadata.
   */
  requestFeedbackMark(timeoutMs = 3_000): Promise<PeerFeedbackMarkAck | null> {
    if (this.mode !== "join" || this.status !== "connected") {
      return Promise.resolve(null);
    }
    const id = crypto.randomUUID();
    const peerRevision = this.revision;
    return new Promise<PeerFeedbackMarkAck | null>((resolve) => {
      const timer = setTimeout(() => {
        this.#feedbackMarks.delete(id);
        resolve(null);
      }, timeoutMs);
      this.#feedbackMarks.set(id, { peerRevision, resolve, timer });
      this.#net.send({ t: "feedback-mark", id, revision: peerRevision });
    });
  }

  #clearFeedbackMarks(): void {
    for (const entry of this.#feedbackMarks.values()) {
      clearTimeout(entry.timer);
      entry.resolve(null);
    }
    this.#feedbackMarks.clear();
  }

  #localSave(): LocalSave {
    const save: LocalSave = this.exportSave()!;
    if (!this.#persist || !this.saveId) return save;
    const undo = this.exportUndo();
    if (undo.length || this.ballots.length) save.local = { saveId: this.saveId, undo, ballots: this.ballots };
    return save;
  }

  #restoreCampaign(save: CampaignSave, fork = false): void {
    this.#pendingReplays.clear();
    this.#assignments = save.assignments ?? [];
    this.narrationMaster = save.narrationMaster ?? null;
    this.#request = null;
    this.#presentation = resumePresentation(save);
    const restore = (saved: GameRecording) => {
      const record = structuredClone(saved);
      if (fork || record.meta.saveId !== this.saveId) {
        record.id = crypto.randomUUID();
        record.meta.saveId = this.saveId;
      }
      return record;
    };
    const archive = (record: GameRecording) => {
      if (this.#persist) this.#pendingReplays.set(record.id, { record, world: loadReplay(record).frames.at(-1)!.world });
      this.#temporary?.replays.set(record.id, record);
    };
    const current = save.record ? restore(save.record) : null;
    // A position on steps the table no longer reads has no presentation. Its recording must run to the end.
    if (current && !this.#presentation) markReading(current, null);
    const finished = recordingFinished(save.world, this.#presentation);
    this.#record = finished ? null : current;
    this.#completed = finished ? current : null;
    // The next lobby can already have different seats from the recording’s final frame.
    if (this.#completed) archive(this.#completed);
    for (const saved of save.pendingReplays ?? []) archive(restore(saved));
  }

  importSave(raw: unknown): void {
    if (this.#persist) throw new Error("Only a staged table can replace its current campaign.");
    if (!this.#engine) return;
    const parsed = parseCampaignSave(raw);
    if (this.mode === "solo" && !parsed.world.table.seats.some((s) => s.player === this.selectedLocalPlayer)) {
      this.selectedLocalPlayer = "";
    }
    if (this.#drawingsTimer !== null) {
      clearTimeout(this.#drawingsTimer);
      this.#drawingsTimer = null;
    }
    this.#sketch.clearAll();
    if (this.#host && this.#net.status !== "closed") {
      this.#host.send({ t: "sketch", message: { t: "draw-clear" } });
    }
    this.#restoreCampaign(parsed, true);
    this.peerFeedbackSnapshots = [];
    this.#engine.replaceState({ world: parsed.world, undo: [] });
    this.#publishEngineState(this.#engine.state, []);
  }

  newCampaign(): void {
    if (!this.#engine) return;
    const previousSaveId = this.saveId;
    if (this.#persist && previousSaveId && !this.replaced) {
      if (this.#drawingsTimer !== null) {
        clearTimeout(this.#drawingsTimer);
        this.#drawingsTimer = null;
        this.#saveDrawingsNow();
      }
      if (this.#dirtyWrite || this.#writingLoop) {
        this.#dirtyWrite = false;
        saveLibrary.putSoon({ id: previousSaveId, name: this.roomTitle, save: this.#localSave() }, { stash: true });
        void saveLibrary.flush();
      }
      this.saveId = crypto.randomUUID();
      const active = readActiveSession();
      if (active && (active.mode === "solo" || active.mode === "host")) {
        writeActiveSession({ ...active, saveId: this.saveId, title: this.roomTitle });
      }
      if (this.#host && this.#net.status !== "closed") {
        this.#host.send({ t: "save-meta", saveId: this.saveId, title: this.roomTitle });
      }
    } else if (this.#drawingsTimer !== null) {
      clearTimeout(this.#drawingsTimer);
      this.#drawingsTimer = null;
    }
    this.#sketch.clearAll();
    if (this.#host && this.#net.status !== "closed") {
      this.#host.send({ t: "sketch", message: { t: "draw-clear" } });
    }
    const fresh = createEngineSession({ seed: Math.floor(Math.random() * 2 ** 31) });
    if (this.mode === "solo") this.selectedLocalPlayer = "";
    this.#presentation = null;
    this.#engine.replaceState(fresh.state);
    this.#record = null;
    this.#completed = null;
    this.#pendingReplays.clear();
    this.peerFeedbackSnapshots = [];
    this.#assignments = [];
    this.#request = null;
    this.#publishEngineState(this.#engine.state, []);
    this.#ensureInitialSeats();
  }

  loadMilestone(milestone: MilestoneId, playerCount: 2 | 3 | 4 = 2): void {
    if (!this.#engine) return;
    const staged = createMilestoneScenario(milestone, {
      playerCount,
      seed: 42,
    });
    this.#presentation = null;
    this.#engine.replaceState(staged.state);
    this.narrationMaster = null;
    this.#record = null;
    this.#completed = null;
    this.#pendingReplays.clear();
    this.peerFeedbackSnapshots = [];
    this.#assignments = [];
    this.#request = null;
    this.#publishEngineState(this.#engine.state, []);
  }

  debugApi(): DebugApi {
    if (this.#persist) throw new Error("The debug API is only available on a staged table.");
    return {
      getView: () => this.view,
      getWorld: () => this.#engine?.state.world ?? null,
      getSave: () => this.exportSave(),
      loadSave: (raw) => this.importSave(raw),
      loadMilestone: (milestone, count) => this.loadMilestone(milestone, count),
      checkpoint: (name) => {
        const save = this.exportSave();
        if (!save) return;
        const list = LS.get("checkpoints", []).filter((c) => c.name !== name);
        list.push({ name, save });
        LS.set({ checkpoints: list.slice(-12) });
      },
      restore: (name) => {
        const hit = LS.get("checkpoints", []).find((c) => c.name === name);
        if (!hit) return false;
        this.importSave(hit.save);
        return true;
      },
      checkpoints: () => LS.get("checkpoints", []).map((c) => c.name),
      send: (cmd) => this.send(cmd),
      legalOptions: (seat) => {
        if (!this.#engine) return [];
        const world = this.#engine.state.world;
        const targetSeat = seat ?? decisionOwner(world) ?? world.game?.active ?? world.table.seats[0]?.seat;
        const player = world.table.seats.find((s) => s.seat === targetSeat)?.player ?? this.player;
        return optionsFor(world, player, this.#engine.state.undo.length);
      },
      stepBot: (count = 1) => {
        if (!this.#engine) return 0;
        let stepped = 0;
        for (let i = 0; i < count; i++) {
          const w = this.#engine.state.world;
          const undoLen = this.#engine.state.undo.length;
          let picked: OptionItem | undefined;
          for (const ts of w.table.seats) {
            const opts = optionsFor(w, ts.player, undoLen).filter((o) => o.command.type !== "UNDO");
            picked = opts.find((o) => o.category === "decision") ?? opts[0];
            if (picked) break;
          }
          if (!picked) break;
          const err = this.send(picked.command);
          if (err) break;
          stepped += 1;
        }
        return stepped;
      },
      exportRecord: () => this.exportRecord(),
    };
  }

  close(): void {
    if (this.#onPageHide && typeof window !== "undefined") {
      window.removeEventListener("pagehide", this.#onPageHide);
      this.#onPageHide = null;
    }
    const dirtyDrawings = this.#drawingsTimer !== null;
    if (this.#drawingsTimer) {
      clearTimeout(this.#drawingsTimer);
      this.#drawingsTimer = null;
    }
    this.dismissNotice();
    if (dirtyDrawings) this.#saveDrawingsNow();
    if (
      this.#persist &&
      this.#engine &&
      this.saveId &&
      !this.replaced &&
      !this.#creating &&
      (this.#dirtyWrite || this.#writingLoop || this.savingError)
    ) {
      saveLibrary.putSoon({ id: this.saveId, name: this.roomTitle, save: this.#localSave() }, { stash: true });
      void saveLibrary.flush();
    }
    clearTimeout(this.#settling);
    this.#clearFeedbackMarks();
    this.#lastFeedbackMark.clear();
    this.#sketch.dispose();
    this.#unsubCursors();
    this.#cursors.dispose();
    try {
      if (this.#host && this.#net.status !== "closed") this.#host.publish(null);
    } catch {
      // Session may already be closing.
    }
    this.#net.close();
  }

  #flushPersistenceNow(archive = false): void {
    if ((!this.#persist && !this.#temporary) || !this.#engine || !this.saveId || this.replaced) return;
    if (archive && this.#persist) {
      const record = this.#record ?? this.#completed;
      if (record) {
        const world = this.#presentation ? this.#presentation.before : this.#engine.state.world;
        this.#pendingReplays.set(record.id, {
          record: structuredClone(record),
          world: structuredClone(world),
        });
      }
    }
    this.#dirtyWrite = true;
    this.#pendingWriteVersion++;
    if (!this.#writingLoop) {
      const loop = this.#runPersistenceLoop().finally(() => {
        if (this.#writingLoop === loop) this.#writingLoop = null;
      });
      this.#writingLoop = loop;
    }
  }

  async #runPersistenceLoop(): Promise<void> {
    while (this.#dirtyWrite) {
      this.#dirtyWrite = false;
      if ((!this.#persist && !this.#temporary) || !this.#engine || !this.saveId || this.replaced) return;
      const version = this.#pendingWriteVersion;
      const id = this.saveId;
      const name = this.roomTitle;
      const save = this.#localSave();
      const queued = [...this.#pendingReplays.values()];
      const library = this.#temporary?.library ?? saveLibrary;
      const write = () => library.put({ id, name, save });
      const prune = () => {
        if (!save.pendingReplays) return false;
        const count = save.pendingReplays.length;
        save.pendingReplays = save.pendingReplays.filter((record) => this.#pendingReplays.has(record.id));
        if (!save.pendingReplays.length) delete save.pendingReplays;
        return count !== (save.pendingReplays?.length ?? 0);
      };
      // A replay must never publish a turn the player couldn't resume after a failed campaign write.
      prune();
      try {
        await write();
        if (this.replaced) return;
        const pending = queued.filter((item) => this.#pendingReplays.get(item.record.id) === item);
        const results = await Promise.allSettled(
          pending.map(({ record, world }) => replayLibrary.keep(record, world)),
        );
        if (this.replaced) return;
        for (const [i, result] of results.entries()) {
          const item = pending[i]!;
          if (result.status === "fulfilled" && this.#pendingReplays.get(item.record.id) === item) {
            this.#pendingReplays.delete(item.record.id);
          }
        }
        if (prune() && !this.#dirtyWrite && this.#pendingWriteVersion === version) await write();
        if (this.#pendingWriteVersion === version) {
          this.savingError = results.some((result) => result.status === "rejected")
            ? "Recording not saved. Retry or download a backup."
            : null;
        }
      } catch {
        if (this.#pendingWriteVersion === version) {
          this.savingError = "Campaign not saved. Retry or download a backup.";
        }
      }
    }
  }

  async flush(): Promise<void> {
    this.#flushPersistenceNow();
    while (this.#writingLoop) {
      await this.#writingLoop;
    }
    if (this.savingError) throw new Error(this.savingError);
    if (this.#creating) {
      this.#creating = false;
      if (this.#host && this.#engine) {
        this.#publishEngineState(this.#engine.state, [], "room");
        this.#publishRoom();
      }
    }
  }

  #ensureInitialSeats(): void {
    if (!this.#engine) return;
    const world = this.#engine.state.world;
    if (world.table.seats.length > 0) return;
    if (this.mode === "solo") {
      this.#applyHostCommand({ type: "JOIN", player: this.player, name: this.#name }, null);
      this.#applyHostCommand(
        { type: "JOIN", player: "solo-2", name: operativeName("seat-2", [this.#name]) },
        null,
      );
    } else if (this.mode === "host") {
      this.#applyHostCommand({ type: "JOIN", player: this.player, name: this.#name }, null);
    }
  }

  #autoSitPeer(view: PlayerView): void {
    if (this.mode !== "join" || this.#offeredSeat || this.status !== "connected") return;
    this.#offeredSeat = true;
    if (this.localPlayers.length || view.table.seats.some((s) => s.player === this.player)) return;
    if (!this.moment && view.phase === "lobby" && view.table.seats.length < 4) {
      this.send({ type: "JOIN", player: this.player, name: this.#name });
    }
  }

  #applyHostCommand(cmd: Command, fromPeer: PeerId | null, photo?: AgentAppearance): string | null {
    if (!this.#engine) return "Not host";
    const { world, undo } = this.#engine.state;
    const actor = fromPeer ?? this.player;
    const drawRevision = isDraw(cmd) ? this.revision : undefined;
    const denied = this.attendance && permission(world.table.seats, this.attendance, actor, cmd);
    if (denied) return this.#refuse(actor, denied, drawRevision);
    if (cmd.type === "FIT" || cmd.type === "SEEN_GEAR") {
      const viewer = wardrobeViewer(world, actor, this.attendance);
      if (cmd.viewer !== undefined && cmd.viewer !== viewer) return this.#refuse(actor, "Invalid wardrobe viewer");
      cmd = { ...cmd, viewer };
    }
    if (cmd.type === "TAKE_SEAT" && this.view?.phase !== "lobby") return this.#refuse(actor, "Rename an operative in the lobby");
    if (cmd.type === "CANCEL_UNDO_VOTE" && this.attendance && world.table.undoVote?.by &&
        controller(this.attendance, world.table.undoVote.by) === actor) {
      cmd = { type: "CANCEL_UNDO_VOTE", player: world.table.undoVote.by };
    }
    const signing = topDecision(world);
    const reason = this.#presentation
      ? "Finish the current reading first"
      : cmd.type === "DECIDE" && cmd.answer.t === "create-aliases" &&
        (signing?.t !== "create-aliases" || signingStage(world.campaign.seating, signing.signed) === "personal")
        ? "Each operative signs their own passport"
        : reject(world, cmd, undo.length);
    if (reason) return this.#refuse(actor, reason, drawRevision);
    if ((cmd.type === "SIGN_PASSPORT" || cmd.type === "FIT") && signing?.t === "create-aliases") {
      const next = nextPassport(signingOrder(world), signing.signed);
      if (next && cmd.color !== next) return this.#refuse(actor, "Wait for your turn to create an alias");
    }
    if (fromPeer && cmd.type === "SIGN_PASSPORT" && !isEqual(photo, appearanceFor(world.campaign.wardrobe, cmd))) {
      return this.#refuse(actor, "The passport photo changed. Check it before signing again.");
    }
    if (requiresAgreement(world, cmd) && !this.#agreed({ ...cmd, player: actor })) return null;
    if (this.mode === "solo" && cmd.type === "LEAVE") {
      const next = preserveSoloReceipts(world, cmd.player);
      if (next) this.#engine.replaceState({ world: next, undo });
    }
    if (cmd.type === "FINISH_UPKEEP") {
      for (const player of new Set(world.table.seats.map((s) => s.player))) {
        if (!this.#engine.state.world.game?.upkeep?.done.includes(player)) this.#engine.dispatch({ type: "FINISH_UPKEEP", player });
      }
    } else if (cmd.type === "UNDO_VOTE" && this.attendance) {
      const active = world.table.undoVote;
      const owned = heldSeats(world.table.seats, this.attendance, actor)
        .toSorted((a, b) => Number(!!active?.votes[b.player]) - Number(!!active?.votes[a.player]));
      for (const { player } of owned) {
        const current = this.#engine.state.world.table.undoVote;
        if (!current) break;
        if ((current.votes[player] ?? null) === cmd.vote) continue;
        this.#engine.dispatch({ type: "UNDO_VOTE", player, vote: cmd.vote });
      }
    } else {
      const revision = this.revision;
      const result = this.#engine.dispatch(cmd);
      if (result.ok && cmd.type === "BEGIN_TURN") {
        this.#acceptedTurnStart = fromPeer ? { revision, peer: fromPeer, player: cmd.player } : undefined;
      }
    }
    return null;
  }

  #onEngineTransition(
    before: EngineState,
    after: EngineState,
    cmd: Command,
    cues: readonly AnimationCue[],
  ): void {
    const betweenGames = cmd.type === "BEGIN_JANUARY" || cmd.type === "RESOLVE_DOOR_14";
    if (after.world.game || before.world.game || betweenGames || this.#presentation) {
      if (!this.#record || cmd.type === "START_GAME") {
        this.#completed = null;
        this.#record = createRecording(toSave(before.world), { id: crypto.randomUUID(), meta: { saveId: this.saveId } });
      }
      recordGameStep(this.#record, before.world, after.world, cmd);
    }

    if (before.world.campaign.month !== after.world.campaign.month) this.narrationMaster = null;
    if (cmd.type === "LEAVE") this.#assignments = this.#assignments.filter((a) => a.player !== cmd.player);
    if (cmd.type === "LEAVE" || cmd.type === "JOIN" || cmd.type === "SEAT") this.#request = null;
    const rewound = cmd.type === "UNDO" && after.undo.length < before.undo.length ||
      (cmd.type === "UNDO_VOTE" && after.undo.length < before.undo.length);
    this.#presentation = rewound ? null : presentTransition(before.world, after.world, cues);
    const appearance = cmd.type === "SEEN_GEAR" || cmd.type === "FIT" || cmd.type === "TAKE_SEAT";
    const shown = this.#presentation ? this.#presentation.cues[0] ?? [] : cues.filter(c => c.cue !== "reading-modal");
    if (cmd.type === "PICK_EVENTS" && this.attendance) {
      const { name } = roomAuthor(this, controller(this.attendance, cmd.player));
      this.fundingEdit = {
        text: `${name} ${describeFundingEdit(before.world.game!, cmd)}`,
        reset: this.ballots.length > 0 || !!this.fundingEdit?.reset,
      };
    } else if (!appearance) this.fundingEdit = undefined;
    // Concurrent answers share a revision until this particular request closes.
    const pendingVote = cmd.type === "UNDO_VOTE" && after.world.table.undoVote;
    this.#publishEngineState(after, shown, appearance || pendingVote ? "appearance" : "decision");
  }

  #snapshot(envelope: HostEnvelope, viewer: PlayerId): TableSnapshot {
    const { world, undoDepth, undoReveals, ...progress } = envelope;
    const id = operativeFor(world, viewer, envelope.attendance, viewer === this.player ? this.selectedLocalPlayer : viewer, envelope.moment);
    const seats = heldSeats(world.table.seats, envelope.attendance, viewer);
    const view = viewFor(world, id, 60, undoDepth, wardrobeViewer(world, viewer, envelope.attendance), undoReveals);
    if (view.phase === "setup.aliases" && !envelope.moment) {
      for (const { player, seat } of seats) {
        if (player === id || !world.game?.players[seat]?.tempAlias) continue;
        const release = optionsFor(world, player, undoDepth).find(({ command }) =>
          command.type === "CHOOSE_ALIAS" && command.temporary === null);
        if (release) view.options.push({ ...release, key: `${release.key}:${seat}` });
      }
    }
    return { view, ...progress, liveStage: visibleStage(envelope.liveStage ?? null, view) };
  }

  #receive(snapshot: TableSnapshot): void {
    const { view, revision, moment, ballots, cues } = snapshot;
    const previousRevision = this.revision;
    const changed = !!previousRevision && previousRevision !== revision;
    const continuous = snapshot.previousRevision === previousRevision &&
      (this.mode !== "join" || this.status === "connected");
    this.#feedbackPosition++;
    this.view = view;
    this.moment = moment;
    this.narrationMaster = snapshot.narrationMaster;
    this.#liveStage = snapshot.liveStage ?? null;
    this.revision = revision;
    this.ballots = ballots;
    this.fundingEdit = snapshot.fundingEdit;
    this.attendance = snapshot.attendance;
    this.#syncRosterFromView(view);
    const name = this.#requestedName;
    if (name && view.table.seats.some(seat => seat.player === this.player && seat.name === name)) {
      this.#requestedName = null;
      this.#name = name;
      if (this.#persist) LS.set({ name });
      this.#net.setName(name);
    }
    if (changed && continuous) {
      this.lastCues = [...cues];
      this.cueEpoch++;
      for (const listener of this.#transitionListeners) listener(cues, view, previousRevision);
    }
  }

  #publishEngineState(
    state: EngineState,
    cues: readonly AnimationCue[],
    update: "decision" | "appearance" | "room" | "restore" = "restore",
    retained: Ballots = [],
  ): void {
    const changed = update === "decision" || update === "restore";
    const pending = this.#presentation;
    const attendance = this.#attendance(state.world);
    const seats = state.world.table.seats;
    const master = seats.some(s => s.player === this.narrationMaster) ? this.narrationMaster : null;
    // Draw once on entry, including when opening a save from before the role existed.
    const narrationMaster = master ?? (state.world.game || pending ? drawNarrationMaster(seats, attendance) : null);
    // A command may have resolved the whole packet. Only disclose the current page to the network.
    const envelope: HostEnvelope = {
      ...(this.fundingEdit && update !== "restore" && !pending && phaseOf(state.world) === "setup.events" &&
        { fundingEdit: { text: this.fundingEdit.text, reset: this.fundingEdit.reset && (changed || !this.ballots.length) } }),
      liveStage: this.#stages.publish(state.world, attendance, changed || !!pending),
      world: pending ? disclosedWorld(pending) : state.world,
      undoDepth: pending ? 0 : state.undo.length,
      undoReveals: pending ? false : Boolean(state.undo.at(-1)?.reveals),
      moment: pending ? storyMoment(pending, !!topDecision(state.world) || phaseOf(state.world) === "setup.aliases") : null,
      revision: changed ? crypto.randomUUID() : this.revision,
      ...(update === "decision" && { previousRevision: this.revision }),
      attendance,
      narrationMaster,
      ballots: changed ? retained : this.ballots,
      cues,
    };
    this.#receive(this.#snapshot(envelope, this.player));
    // The first durable write includes every initial seat. Failed starts must never enter recovery.
    if (this.#creating) return;
    this.#host?.setState(envelope);
    if (update !== "room") {
      if (this.mode === "host") this.#publishRoom();
      clearTimeout(this.#settling);
      if (pending && envelope.moment?.kind === "handling" && settled(envelope.moment.step)) {
        this.#settling = setTimeout(() => this.#showNext(pending), 1050);
      }
      const recording = !!this.#record;
      if (this.#record) {
        markReading(this.#record, pending);
        const finished = recordingFinished(state.world, pending);
        const result = recordedResult(this.#record, state.world);
        if (result) this.#record.meta.evaluation = result.evaluation;
        else delete this.#record.meta.evaluation;
        this.#temporary?.replays.set(this.#record.id, this.#record);
        if (finished) {
          this.#completed = this.#record;
          this.#record = null;
        }
      }
      this.#flushPersistenceNow(recording);
    }
  }

  #publishRoom(): void {
    if (this.#creating || !this.#host || !this.view || this.mode !== "host") return;
    const c = this.view.campaign;
    const info = buildLobbyRoomInfo({
      title: this.roomTitle,
      hostName: this.#name,
      status: describePhase(this.view),
      players: this.peers.filter((p) => p.connected).map((p) => p.name),
      maxPlayers: 4,
      ...(this.saveId ? { saveId: this.saveId } : {}),
      meta: {
        month: c.month,
        attempt: c.attempt,
        phase: this.view.phase,
        branch: c.branch,
        succeeding: this.view.campaignStats.succeedingCount,
        adequate: this.view.campaignStats.adequateCount,
        failing: this.view.campaignStats.failingCount,
      },
    });
    this.#host.publish(info);
  }

  #onMessage(msg: Msg, from: PeerId): void {
    switch (msg.t) {
      case "stage":
        if (this.#host) this.#stage(from, msg);
        break;
      case "seat":
        if (this.#host && msg.revision === this.revision) this.#seatAction(from, msg.intent);
        else if (this.#host) this.#refuse(from, "The table has changed. Check seats again.");
        break;
      case "command":
        if (this.#host) {
          if (msg.revision !== this.revision && msg.command.type !== "JOIN") {
            const start = this.#acceptedTurnStart;
            if (
              msg.command.type === "BEGIN_TURN" && start && start.revision === msg.revision &&
              start.peer === from && start.player === msg.command.player &&
              this.view && this.attendance && !permission(this.view.table.seats, this.attendance, from, msg.command)
            ) break;
            this.#refuse(from, "The table has moved on. Choose again.", isDraw(msg.command) ? msg.revision : undefined);
            break;
          }
          const cmd = msg.command;
          this.#applyHostCommand(cmd, from, msg.photo);
        }
        break;
      case "rejected":
        if (!this.#host) {
          if (msg.drawRevision === this.#drawRevision) this.#drawRevision = undefined;
          this.notifyRefusal(msg.reason);
        }
        break;
      case "advance":
        if (this.#host) this.#advance(from as string, msg.revision);
        break;
      case "withdraw":
        if (this.#host && msg.revision === this.revision) this.#withdraw(from as string);
        break;
      case "save-meta":
        if (this.#host) break;
        this.saveId = msg.saveId;
        this.roomTitle = msg.title;
        break;
      case "draw-ask":
        if (this.#host) {
          this.#host.send({ t: "sketch", message: { t: "draw-clear" } }, from);
          for (const message of this.#sketch.whole()) {
            this.#host.send({ t: "sketch", message }, from);
          }
        }
        break;
      case "sketch":
        if (this.#host && (!("player" in msg.message) || msg.message.player !== from)) break;
        this.#sketch.receive(msg.message);
        if (this.#host) {
          this.#host.send(msg, { except: from });
          if (this.#persist) this.#scheduleDrawingsSave();
        }
        break;
      case "feedback-mark":
        if (this.#host && this.#engine && msg.revision === this.revision) {
          const now = Date.now();
          for (const [peer, mark] of this.#lastFeedbackMark) {
            if (now - mark.at >= FEEDBACK_MARK_COOLDOWN_MS) this.#lastFeedbackMark.delete(peer);
          }
          const previous = this.#lastFeedbackMark.get(from);
          let snapshot: PeerFeedbackSnapshot | undefined;
          if (previous) {
            // Votes and seat changes can replace the view without changing the command revision.
            if (previous.position !== this.#feedbackPosition) break;
            snapshot = this.peerFeedbackSnapshots.find(entry => entry.id === previous.id);
            if (!snapshot) break;
          } else {
            const save = this.exportSave();
            if (!save) break;
            const author = roomAuthor(this, from as string);
            snapshot = {
              id: crypto.randomUUID(),
              at: now,
              requestedBy: {
                id: from as string,
                name: author.name,
                ...(author.seat ? { seat: author.seat } : {}),
              },
              revision: this.revision,
              peerRevision: msg.revision,
              session: captureSession(this, this),
              save,
              recording: save.record ?? null,
              undo: this.exportUndo(),
            };
            this.#lastFeedbackMark.set(from, { at: now, id: snapshot.id, position: this.#feedbackPosition });
            this.peerFeedbackSnapshots = [snapshot, ...this.peerFeedbackSnapshots].slice(0, MAX_PEER_FEEDBACK_SNAPSHOTS);
          }
          const disclosed = this.#presentation ? disclosedWorld(this.#presentation) : this.#engine.state.world;
          const viewer = operativeFor(disclosed, from as string, this.attendance, from as string, this.moment);
          const log = disclosed.game
            ? viewFor(disclosed, viewer, disclosed.game.log.length).game!.recentLog
            : [];
          this.#host.send(
            {
              t: "feedback-marked",
              id: msg.id,
              snapshotId: snapshot.id,
              revision: snapshot.revision,
              at: snapshot.at,
              log,
            },
            from,
          );
        }
        break;
      case "feedback-marked":
        if (!this.#host) {
          const pending = this.#feedbackMarks.get(msg.id);
          if (pending) {
            this.#feedbackMarks.delete(msg.id);
            clearTimeout(pending.timer);
            pending.resolve(msg.revision !== pending.peerRevision ? null : {
              id: msg.id,
              snapshotId: msg.snapshotId,
              hostRevision: msg.revision,
              peerRevision: pending.peerRevision,
              at: msg.at,
              log: msg.log,
            });
          }
        }
        break;
    }
  }

  #syncRosterFromView(view: PlayerView): void {
    syncRosterFromView(view);
  }

  #scheduleDrawingsSave(): void {
    if (this.#drawingsTimer) clearTimeout(this.#drawingsTimer);
    this.#drawingsTimer = setTimeout(() => this.#saveDrawingsNow(), 1000);
  }

  #saveDrawingsNow(): void {
    if (!this.#persist || !this.saveId || this.mode === "join" || this.replaced) return;
    const next: Record<string, Stroke[]> = {};
    for (const [id, strokes] of Object.entries(this.#sketch.drawings)) {
      next[id] = [...strokes];
    }
    saveStoredDrawings(this.saveId, next);
  }
}

export function createReplayPlayerView(world: World): PlayerView {
  const viewer = operativeFor(world, "spectator", null);
  return viewFor(world, viewer, 40, 0, wardrobeViewer(world, viewer, null));
}
