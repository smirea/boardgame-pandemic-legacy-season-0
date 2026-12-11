import {
  createGameSession as createEngineSession,
  createMilestoneScenario,
  createRecording,
  decisionOwner,
  optionsFor,
  parseSave,
  recordGameStep,
  reject,
  toSave,
  viewFor,
  type Affiliation,
  type AnimationCue,
  type Command,
  type EngineState,
  type GameRecording,
  type GameSession as Engine,
  type MilestoneId,
  type OptionItem,
  type PassportColor,
  type PlayerId,
  type PlayerView,
  type Save,
  type SeatId,
  type World,
} from "@repo/game";
import { buildLobbyRoomInfo, type Stroke } from "@stefan.inc/boardgame-engine";
import { CursorTracker, GonePlayerTracker } from "@stefan.inc/boardgame-engine/browser";
import { SvelteSketch } from "@stefan.inc/boardgame-engine/svelte";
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
import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";
import { agentRoster, updateSeatAlias } from "#lib/agents/identity.svelte.ts";
import { syncRosterFromView } from "#lib/game/seatHelpers.ts";
import { LS } from "#lib/storage.ts";
import {
  parseMsg,
  parsePresence,
  parseView,
  type ChatEntry,
  type CursorTool,
  type Msg,
  type Presence,
} from "./protocol.ts";
import { replayLibrary } from "./replays.ts";
import { describePhase, saveLibrary } from "./saves.ts";
import { saveStoredDrawings, storedDrawings, storedId, storedName } from "./stored.ts";

export type Mode = "solo" | "host" | "join";

export type GameSessionOptions = {
  mode: Mode;
  room?: string;
  password?: string;
  saveId?: string;
  title?: string;
  save?: Save | null;
  player?: string;
  persist?: boolean;
};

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
  chat: (text: string) => void;
};

type HostEnvelope = {
  world: World;
  undoDepth: number;
};

export interface SessionView {
  readonly view: PlayerView | null;
  readonly status: ConnectionStatus;
  readonly mode: Mode;
  readonly room: string | null;
  readonly roomTitle: string;
  readonly locked: boolean;
  readonly player: PlayerId;
  readonly localPlayers: readonly PlayerId[];
  readonly activeLocalPlayer: PlayerId;
  readonly peers: readonly PeerInfo[];
  readonly cursors: Record<string, { x: number; z: number; tool?: CursorTool }>;
  readonly sketch: SvelteSketch;
  readonly chat: readonly ChatEntry[];
  readonly consensusVotes: Readonly<Record<string, Readonly<Partial<Record<SeatId, string>>>>>;
  readonly notice: { text: string; at: number } | null;
  readonly lastCues: readonly AnimationCue[];
  readonly cueEpoch: number;
  readonly canManageSeats: boolean;
  readonly canUndo: boolean;
  onTransition(listener: (cues: readonly AnimationCue[], view: PlayerView) => void): () => void;
  selectLocalPlayer(id: PlayerId): void;
  optionsForSeat(seat: SeatId): readonly OptionItem[];
  castConsensusVote(key: string, seat: SeatId, choice: string | null): void;
  send(command: Command): string | null;
  sendAsActive(build: (player: PlayerId) => Command): string | null;
  dismissNotice(): void;
  sendChat(text: string): void;
  syncAppearance(seat: PassportColor, affiliation: Affiliation, appearance: AgentAppearance): void;
  pointer(point: { x: number; z: number; tool?: CursorTool } | null): void;
  addSoloSeat(): void;
  removeSoloSeat(playerId: PlayerId): void;
  renameSeat(playerId: PlayerId, name: string): void;
  exportSave(): Save | null;
  importSave(raw: unknown): void;
  newCampaign(): void;
}

const GONE_MS = 25_000;

function effectiveSoloViewer(
  world: World,
  fallback: PlayerId,
  selected?: PlayerId,
): PlayerId {
  const ownerSeat = decisionOwner(world);
  if (ownerSeat) {
    const owner = world.table.seats.find((s) => s.seat === ownerSeat)?.player;
    if (owner) return owner;
  }
  const g = world.game;
  if (g) {
    // Auto-advance through unconfirmed solo seats during setup.aliases and upkeep consensus.
    if (world.stack.some((e) => e.t === "wait-aliases")) {
      const nextUnchosen = g.seats.find((s) => !g.aliasesChosen.includes(s));
      const p = nextUnchosen ? world.table.seats.find((ts) => ts.seat === nextUnchosen)?.player : undefined;
      if (p) return p;
    }
    if (g.upkeep) {
      const nextPending = world.table.seats.find((ts) => !g.upkeep!.done.includes(ts.player));
      if (nextPending) return nextPending.player;
    }
    const active = world.table.seats.find((s) => s.seat === g.active)?.player;
    if (active) return active;
  }
  if (selected && world.table.seats.some((s) => s.player === selected)) {
    return selected;
  }
  return world.table.seats[0]?.player ?? fallback;
}

export class GameSession implements SessionView {
  view = $state.raw<PlayerView | null>(null);
  status = $state<ConnectionStatus>("connecting");
  peers = $state.raw<PeerInfo[]>([]);
  cursors = $state.raw<Record<string, { x: number; z: number; tool?: CursorTool }>>({});
  chat = $state.raw<ChatEntry[]>([]);
  consensusVotes = $state.raw<Record<string, Partial<Record<SeatId, string>>>>({});
  notice = $state<{ text: string; at: number } | null>(null);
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
  readonly #cursors = new CursorTracker();
  readonly #unsubCursors: () => void;
  readonly #gone: GonePlayerTracker;
  readonly #sketch: SvelteSketch;
  #record: GameRecording | null = null;
  #lastGameKey = "";
  #drawingsTimer: ReturnType<typeof setTimeout> | null = null;
  #noticeTimer: ReturnType<typeof setTimeout> | null = null;
  #onPageHide: (() => void) | null = null;
  #transitionListeners = new Set<(cues: readonly AnimationCue[], view: PlayerView) => void>();

  constructor(options: GameSessionOptions) {
    this.mode = options.mode;
    this.#persist = options.persist ?? options.save === undefined;
    this.selfId = options.player ? peerId(options.player) : storedId();
    this.player = this.selfId as string as PlayerId;
    this.selectedLocalPlayer = this.player;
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
      name: storedName(),
      transport,
      ...(this.room ? { room: this.room } : {}),
      ...(options.password ? { password: options.password } : {}),
      parseMsg,
      parsePresence,
    };

    if (options.mode === "join") {
      this.#net = joinHost<Msg, Presence, PlayerView>({
        ...baseConfig,
        parseState: parseView,
      });
    } else {
      const host = createHost<Msg, Presence, HostEnvelope, PlayerView>({
        ...baseConfig,
        view: (envelope, viewerId) => {
          const targetViewer =
            options.mode === "solo"
              ? effectiveSoloViewer(envelope.world, viewerId as string, this.selectedLocalPlayer)
              : (viewerId as string);
          return viewFor(envelope.world, targetViewer, 40, envelope.undoDepth);
        },
      });
      this.#net = host;
      this.#host = host;
    }

    this.#sketch = new SvelteSketch({
      self: this.selfId,
      send: (message) => {
        if (this.status === "connected") {
          this.#net.send({ t: "sketch", message });
        }
        if (this.mode !== "join" && this.#persist) {
          this.#scheduleDrawingsSave();
        }
      },
    });

    if (this.mode !== "join" && this.#persist) {
      this.#sketch.restore(storedDrawings(this.saveId));
      this.#restoreAppearances();
    }

    this.#unsubCursors = this.#cursors.subscribe((tracked) => {
      const next: Record<string, { x: number; z: number; tool?: CursorTool }> = {};
      for (const [id, entry] of Object.entries(tracked)) {
        next[id] = entry.tool
          ? { x: entry.x, z: entry.y, tool: entry.tool }
          : { x: entry.x, z: entry.y };
      }
      this.cursors = next;
    });

    this.#gone = new GonePlayerTracker({
      graceMs: GONE_MS,
      onTimeout: (goneId) => {
        if (!this.#engine) return;
        const w = this.#engine.state.world;
        if (w.game?.upkeep && !w.game.upkeep.done.includes(goneId)) {
          this.#applyHostCommand({ type: "FINISH_UPKEEP", player: goneId }, null);
        }
      },
    });

    this.#net.on("status", (status) => {
      this.status = status;
      if (!this.#engine && status === "connected") {
        this.#net.send({ t: "draw-ask" });
      }
      if (this.#host && status === "connected") {
        this.#publishRoom();
      }
    });

    this.#net.on("state", (incoming) => {
      const nextView = incoming as PlayerView;
      this.view = nextView;
      this.#syncRosterFromView(nextView);
      this.#autoSitPeer(nextView);
    });

    this.#net.on("peers", (peers) => {
      this.peers = peers;
      if (this.#host) {
        for (const p of peers) {
          if (p.id !== this.selfId) {
            this.#host.send(
              { t: "save-meta", saveId: this.saveId ?? "remote", title: this.roomTitle },
              p.id,
            );
            // Sync active consensus votes to joining peers.
            for (const [key, votes] of Object.entries(this.consensusVotes)) {
              for (const [seat, choice] of Object.entries(votes)) {
                if (choice !== undefined) {
                  this.#host.send({ t: "consensus", key, seat: seat as SeatId, choice }, p.id);
                }
              }
            }
            // Sync customized alias appearances to joining peers.
            for (const color of ["black", "green", "pink", "white"] as const) {
              for (const aff of ["allied", "neutral", "soviet"] as const) {
                const app = agentRoster[color].aliases[aff]?.appearance;
                if (app) {
                  this.#host.send({ t: "appearance", seat: color, affiliation: aff, appearance: app }, p.id);
                }
              }
            }
          }
        }
        this.#reconcileGone();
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
      if (error.code === "replaced") this.replaced = true;
      if (error.code === "invalid-state") {
        this.errorCode = error.code;
        this.fatal =
          "The host is running a different version of the game. Reload both browsers to reconnect.";
      } else if (error.fatal) {
        this.errorCode = error.code;
        this.fatal = error.message;
      } else {
        this.#notify(error.message);
      }
    });

    this.#net.on("message", (msg, from) => this.#onMessage(msg, from));
    this.status = this.#net.status;

    if (options.mode !== "join") {
      const save = options.save ?? null;
      this.#engine = createEngineSession({
        seed: Math.floor(Math.random() * 2 ** 31),
        ...(save ? { save } : {}),
      });
      this.#engine.subscribe((transition) => {
        this.#onEngineTransition(
          transition.before,
          transition.after,
          transition.command,
          transition.cues,
        );
      });
      this.#publishEngineState(this.#engine.state, []);
      this.#ensureInitialSeats();
      this.#flushPersistenceNow();
      if (typeof window !== "undefined") {
        this.#onPageHide = () => {
          this.#saveDrawingsNow();
          this.#flushPersistenceNow();
        };
        window.addEventListener("pagehide", this.#onPageHide);
      }
    }
  }

  get sketch(): SvelteSketch {
    return this.#sketch;
  }

  get canManageSeats(): boolean {
    return this.mode === "solo";
  }

  get canUndo(): boolean {
    return Boolean(this.view?.canUndo);
  }

  get localPlayers(): readonly PlayerId[] {
    if (!this.view) return [this.player];
    if (this.mode === "solo") {
      const seated = this.view.table.seats.map((s) => s.player);
      return seated.length > 0 ? seated : [this.player];
    }
    return [this.player];
  }

  get activeLocalPlayer(): PlayerId {
    const view = this.view;
    if (!view) return this.player;
    if (this.mode !== "solo") return this.player;
    if (this.#engine) {
      return effectiveSoloViewer(this.#engine.state.world, this.player, this.selectedLocalPlayer);
    }
    const ownerSeat = view.decisionOwner;
    if (ownerSeat) {
      const owner = view.table.seats.find((s) => s.seat === ownerSeat)?.player;
      if (owner) return owner;
    }
    if (view.game) {
      const activePlayer = view.table.seats.find((s) => s.seat === view.game!.active)?.player;
      if (activePlayer) return activePlayer;
    }
    if (view.table.seats.some((s) => s.player === this.selectedLocalPlayer)) {
      return this.selectedLocalPlayer;
    }
    return view.table.seats[0]?.player ?? this.player;
  }

  selectLocalPlayer(id: PlayerId): void {
    this.selectedLocalPlayer = id;
    if (this.#engine) {
      this.#publishEngineState(this.#engine.state, []);
    }
  }

  optionsForSeat(seat: SeatId): readonly OptionItem[] {
    if (this.#engine) {
      const world = this.#engine.state.world;
      const player = world.table.seats.find((s) => s.seat === seat)?.player;
      if (player) return optionsFor(world, player, this.#engine.state.undo.length);
    }
    return this.view?.viewerSeat === seat ? (this.view?.options ?? []) : [];
  }

  castConsensusVote(key: string, seat: SeatId, choice: string | null): void {
    if (this.mode !== "solo" && this.view?.viewerSeat !== seat) return;
    this.#applyConsensusVote(key, seat, choice);
    if (this.status === "connected") {
      this.#net.send({ t: "consensus", key, seat, choice });
    }
  }

  #applyConsensusVote(key: string, seat: SeatId, choice: string | null): void {
    const prev = this.consensusVotes[key] ?? {};
    const nextGroup: Partial<Record<SeatId, string>> = { ...prev };
    if (choice === null) {
      delete nextGroup[seat];
    } else {
      nextGroup[seat] = choice;
    }
    this.consensusVotes = { ...this.consensusVotes, [key]: nextGroup };
  }

  onTransition(listener: (cues: readonly AnimationCue[], view: PlayerView) => void): () => void {
    this.#transitionListeners.add(listener);
    return () => this.#transitionListeners.delete(listener);
  }

  send(command: Command): string | null {
    if (this.#engine) {
      return this.#applyHostCommand(command, command.player);
    }
    if (this.status !== "connected") {
      this.#notify("Reconnecting to host...");
      return "Not connected to host";
    }
    this.#net.send({ t: "command", command });
    return null;
  }

  sendAsActive(build: (player: PlayerId) => Command): string | null {
    return this.send(build(this.activeLocalPlayer));
  }

  sendChat(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) return;
    const mySeat = this.view?.table.seats.find((s) => s.player === this.activeLocalPlayer);
    const entry: ChatEntry = {
      id: crypto.randomUUID(),
      from: this.activeLocalPlayer,
      name: mySeat?.name || storedName(),
      text: trimmed,
      at: Date.now(),
    };
    this.chat = [...this.chat.slice(-80), entry];
    if (this.status === "connected") {
      this.#net.send({ t: "chat", entry });
    }
  }

  syncAppearance(seat: PassportColor, affiliation: Affiliation, appearance: AgentAppearance): void {
    updateSeatAlias(seat, affiliation, { appearance });
    if (this.saveId && this.#persist) {
      const all = { ...LS.get("appearances", {}) };
      all[this.saveId] = { ...all[this.saveId], [`${seat}:${affiliation}`]: appearance };
      LS.set({ appearances: all });
    }
    if (this.status === "connected") {
      this.#net.send({ t: "appearance", seat, affiliation, appearance });
    }
  }

  dismissNotice(): void {
    if (this.#noticeTimer) {
      clearTimeout(this.#noticeTimer);
      this.#noticeTimer = null;
    }
    this.notice = null;
  }

  pointer(point: { x: number; z: number; tool?: CursorTool } | null): void {
    if (this.status !== "connected" || !point) return;
    this.#net.sendPresence(point);
  }

  addSoloSeat(): void {
    if (this.mode !== "solo" || !this.#engine) return;
    const seats = this.#engine.state.world.table.seats;
    if (seats.length >= 4) return;
    const taken = new Set(seats.map((s) => s.player));
    let nextIdx = 2;
    while (taken.has(`solo-${nextIdx}` as PlayerId)) nextIdx += 1;
    const id = `solo-${nextIdx}` as PlayerId;
    const names = ["Agent Hargreave", "Agent Delacroix", "Agent Lindqvist", "Agent Mercer"];
    const unusedName = names.find((n) => !seats.some((s) => s.name === n)) ?? `Operative ${nextIdx}`;
    this.send({ type: "JOIN", player: id, name: unusedName });
  }

  removeSoloSeat(playerId: PlayerId): void {
    if (this.mode !== "solo" || !this.#engine) return;
    if (this.#engine.state.world.table.seats.length <= 2) return;
    this.send({ type: "LEAVE", player: playerId });
  }

  renameSeat(playerId: PlayerId, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    const seats = this.#engine?.state.world.table.seats ?? this.view?.table.seats ?? [];
    const seat = seats.find((s) => s.player === playerId);
    if (!seat) return;
    this.send({ type: "TAKE_SEAT", player: playerId, name: trimmed, seat: seat.seat });
    if (playerId === this.player) {
      LS.set({ name: trimmed });
      this.#net.setName(trimmed);
    }
  }

  exportSave(): Save | null {
    return this.#engine ? toSave(this.#engine) : null;
  }

  #clearConsensus(key?: string): void {
    if (key) {
      if (!(key in this.consensusVotes)) return;
      const next = { ...this.consensusVotes };
      delete next[key];
      this.consensusVotes = next;
    } else if (Object.keys(this.consensusVotes).length > 0) {
      this.consensusVotes = {};
    } else {
      return;
    }
    if (this.#host && this.status === "connected") {
      this.#host.send(key ? { t: "consensus-clear", key } : { t: "consensus-clear" });
    }
  }

  importSave(raw: unknown): void {
    if (!this.#engine) return;
    const parsed = parseSave(raw);
    this.#engine.replaceState({ world: parsed.world, undo: [] });
    this.#record = null;
    this.#lastGameKey = "";
    this.#clearConsensus();
    this.#publishEngineState(this.#engine.state, []);
  }

  newCampaign(): void {
    if (!this.#engine) return;
    const fresh = createEngineSession({ seed: Math.floor(Math.random() * 2 ** 31) });
    this.#engine.replaceState(fresh.state);
    this.#record = null;
    this.#lastGameKey = "";
    this.#clearConsensus();
    this.#publishEngineState(this.#engine.state, []);
    this.#ensureInitialSeats();
  }

  loadMilestone(milestone: MilestoneId, playerCount: 2 | 3 | 4 = 2): void {
    if (!this.#engine) return;
    const staged = createMilestoneScenario(milestone, {
      playerCount,
      seed: 42,
    });
    this.#engine.replaceState(staged.state);
    this.#record = null;
    this.#lastGameKey = "";
    this.#clearConsensus();
    this.#publishEngineState(this.#engine.state, []);
  }

  debugApi(): DebugApi {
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
      exportRecord: () => this.#record,
      chat: (text) => this.sendChat(text),
    };
  }

  close(): void {
    if (this.#onPageHide && typeof window !== "undefined") {
      window.removeEventListener("pagehide", this.#onPageHide);
      this.#onPageHide = null;
    }
    if (this.#drawingsTimer) {
      clearTimeout(this.#drawingsTimer);
      this.#drawingsTimer = null;
    }
    if (this.#noticeTimer) {
      clearTimeout(this.#noticeTimer);
      this.#noticeTimer = null;
    }
    this.#saveDrawingsNow();
    this.#flushPersistenceNow();
    this.#sketch.dispose();
    this.#unsubCursors();
    this.#gone.dispose();
    this.#net.close();
  }

  #flushPersistenceNow(): void {
    if (!this.#persist || !this.#engine) return;
    if (this.saveId) {
      void saveLibrary
        .put({
          id: this.saveId,
          name: this.roomTitle,
          save: toSave(this.#engine.state.world),
        })
        .catch(() => {});
    }
    if (this.#record && this.#engine.state.world.game) {
      void replayLibrary.keep(this.#record, this.#engine.state.world).catch(() => {});
    }
  }

  #reconcileGone(): void {
    if (!this.#host) return;
    this.#gone.reconcile({
      active: this.mode === "host",
      waiting: this.view?.phase === "upkeep",
      selfId: this.selfId,
      seatedIds: this.view?.table.seats.map((s) => s.player) ?? [],
      connectedIds: new Set(this.peers.filter((p) => p.connected).map((p) => p.id)),
    });
  }

  #ensureInitialSeats(): void {
    if (!this.#engine) return;
    const world = this.#engine.state.world;
    if (world.table.seats.length > 0) return;
    if (this.mode === "solo") {
      this.#applyHostCommand({ type: "JOIN", player: this.player, name: storedName() }, null);
      this.#applyHostCommand(
        { type: "JOIN", player: "solo-2", name: "Agent Hargreave" },
        null,
      );
    } else if (this.mode === "host") {
      this.#applyHostCommand({ type: "JOIN", player: this.player, name: storedName() }, null);
    }
  }

  #autoSitPeer(view: PlayerView): void {
    if (this.mode !== "join" || this.status !== "connected") return;
    if (view.table.seats.some((s) => s.player === this.player)) return;
    if (view.phase === "lobby" && view.table.seats.length < 4) {
      this.send({ type: "JOIN", player: this.player, name: storedName() });
    }
  }

  #applyHostCommand(cmd: Command, fromPeer: PeerId | string | null): string | null {
    if (!this.#engine) return "Not host";
    const reason = reject(this.#engine.state.world, cmd, this.#engine.state.undo.length);
    if (reason) {
      if (fromPeer && this.#host && fromPeer !== this.selfId) {
        this.#host.send({ t: "rejected", reason }, fromPeer as PeerId);
      } else {
        this.#notify(reason);
      }
      return reason;
    }
    this.#engine.dispatch(cmd);
    return null;
  }

  #onEngineTransition(
    before: EngineState,
    after: EngineState,
    cmd: Command,
    cues: readonly AnimationCue[],
  ): void {
    const g = after.world.game;
    const c = after.world.campaign;
    if (g) {
      const key = `${c.month}-a${c.attempt}-${c.results.length}`;
      if (!this.#record || this.#lastGameKey !== key) {
        this.#lastGameKey = key;
        this.#record = createRecording(toSave(before.world), {
          id: `${this.saveId ?? "game"}-${key}-${Date.now()}`,
        });
      }
      recordGameStep(this.#record, before.world, after.world, cmd);
      if (this.#persist) {
        if (g.outcome && !before.world.game?.outcome) {
          this.#record.meta = {
            ...this.#record.meta,
            evaluation: g.outcome.evaluation ?? "FINISHED",
          };
          void replayLibrary.keep(this.#record, after.world).catch(() => {});
        } else {
          replayLibrary.keepSoon(this.#record, after.world);
        }
      }
    }

    if (cmd.type === "UNDO") {
      this.#clearConsensus();
    } else if (
      cmd.type === "DECIDE" &&
      (cmd.answer.t === "door14-briefcase" ||
        cmd.answer.t === "sabik-offer" ||
        cmd.answer.t === "december-choice")
    ) {
      this.#clearConsensus(cmd.answer.t);
    }

    this.#publishEngineState(after, cues);
    if (this.#host && cues.length > 0) {
      this.#host.send({ t: "cues", cues: [...cues] });
    }
  }

  #publishEngineState(state: EngineState, cues: readonly AnimationCue[]): void {
    const viewer =
      this.mode === "solo"
        ? effectiveSoloViewer(state.world, this.player, this.selectedLocalPlayer)
        : this.player;
    const nextView = viewFor(state.world, viewer, 40, state.undo.length);
    this.view = nextView;
    this.#syncRosterFromView(nextView);

    if (cues.length > 0) {
      this.lastCues = [...cues];
      this.cueEpoch += 1;
      for (const listener of this.#transitionListeners) {
        listener(cues, nextView);
      }
    }

    if (this.#host) {
      this.#host.setState({ world: state.world, undoDepth: state.undo.length });
      this.#reconcileGone();
      this.#publishRoom();
    }

    if (this.#persist && this.saveId) {
      saveLibrary.putSoon({
        id: this.saveId,
        name: this.roomTitle,
        save: toSave(state.world),
      });
    }
  }

  #publishRoom(): void {
    if (!this.#host || !this.view || this.mode !== "host") return;
    const c = this.view.campaign;
    const info = buildLobbyRoomInfo({
      title: this.roomTitle,
      hostName: storedName(),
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
      case "command":
        if (this.#host) {
          if (msg.command.player !== (from as string)) {
            this.#host.send({ t: "rejected", reason: "Player identity mismatch" }, from);
            break;
          }
          this.#applyHostCommand(msg.command, from);
        }
        break;
      case "rejected":
        this.#notify(msg.reason);
        break;
      case "cues":
        if (this.view && msg.cues.length > 0) {
          this.lastCues = msg.cues;
          this.cueEpoch += 1;
          for (const listener of this.#transitionListeners) {
            listener(msg.cues, this.view);
          }
        }
        break;
      case "save-meta":
        this.saveId = msg.saveId;
        this.roomTitle = msg.title;
        break;
      case "chat":
        if (!this.chat.some((e) => e.id === msg.entry.id)) {
          this.chat = [...this.chat.slice(-80), msg.entry];
          if (this.#host) {
            this.#host.send(msg, { except: from });
          }
        }
        break;
      case "consensus":
        if (this.#host) {
          const owner = this.#engine?.state.world.table.seats.find((s) => s.seat === msg.seat)?.player;
          if (!owner || owner !== (from as string)) break;
          this.#applyConsensusVote(msg.key, msg.seat, msg.choice);
          this.#host.send(msg, { except: from });
        } else {
          this.#applyConsensusVote(msg.key, msg.seat, msg.choice);
        }
        break;
      case "consensus-clear":
        if (msg.key) {
          const next = { ...this.consensusVotes };
          delete next[msg.key];
          this.consensusVotes = next;
        } else {
          this.consensusVotes = {};
        }
        break;
      case "appearance":
        updateSeatAlias(msg.seat, msg.affiliation, { appearance: msg.appearance });
        if (this.#host) {
          this.#host.send(msg, { except: from });
        }
        break;
      case "draw-ask":
        if (this.#host) {
          for (const message of this.#sketch.whole()) {
            this.#host.send({ t: "sketch", message }, from);
          }
        }
        break;
      case "sketch":
        this.#sketch.receive(msg.message);
        if (this.#host) {
          this.#host.send(msg, { except: from });
          if (this.#persist) this.#scheduleDrawingsSave();
        }
        break;
      case "record-ask":
        if (this.#host) {
          this.#host.send(
            { t: "record", record: this.#record ? JSON.stringify(this.#record) : null },
            from,
          );
        }
        break;
      case "record":
        break;
    }
  }

  #syncRosterFromView(view: PlayerView): void {
    syncRosterFromView(view);
  }

  #restoreAppearances(): void {
    if (!this.saveId) return;
    const saved = LS.get("appearances", {})[this.saveId];
    if (!saved) return;
    for (const [key, appearance] of Object.entries(saved)) {
      if (!appearance) continue;
      if (key.includes(":")) {
        const [color, aff] = key.split(":") as [PassportColor, Affiliation];
        updateSeatAlias(color, aff, { appearance });
      } else {
        const color = key as PassportColor;
        updateSeatAlias(color, agentRoster[color].affiliation, { appearance });
      }
    }
  }

  #scheduleDrawingsSave(): void {
    if (this.#drawingsTimer) clearTimeout(this.#drawingsTimer);
    this.#drawingsTimer = setTimeout(() => this.#saveDrawingsNow(), 1000);
  }

  #saveDrawingsNow(): void {
    if (!this.#persist || !this.saveId || this.mode === "join") return;
    const next: Record<string, Stroke[]> = {};
    for (const [id, strokes] of Object.entries(this.#sketch.drawings)) {
      next[id] = [...strokes];
    }
    saveStoredDrawings(this.saveId, next);
  }

  #notify(text: string): void {
    if (this.#noticeTimer) clearTimeout(this.#noticeTimer);
    this.notice = { text, at: Date.now() };
    this.#noticeTimer = setTimeout(() => {
      this.#noticeTimer = null;
      this.notice = null;
    }, 5500);
  }
}

export function createReplayPlayerView(world: World): PlayerView {
  const viewer = world.table.seats[0]?.player ?? "spectator";
  return viewFor(world, viewer, 40, 0);
}
