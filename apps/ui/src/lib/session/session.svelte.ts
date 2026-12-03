import {
  createGameSession,
  createMilestoneScenario,
  optionsFor,
  pack,
  parseSave,
  phaseOf,
  reject,
  toSave,
  viewFor,
} from "@repo/game";
import type {
  AnimationCue,
  Command,
  GameSession,
  MilestoneId,
  OptionItem,
  PassportColor,
  Phase,
  PlayerId,
  PlayerView,
  ReadingEntry,
  SeatId,
} from "@repo/game";
import { decodeStrokes, encodeStrokes } from "@stefan.inc/boardgame-engine";
import type { EncodedStrokeSet, Stroke } from "@stefan.inc/boardgame-engine";
import { downloadJson, readJsonFile } from "@stefan.inc/boardgame-engine/browser";
import { createAnnouncements, SvelteSketch } from "@stefan.inc/boardgame-engine/svelte";
import type { AgentPortraitId, DisguiseId, ForgedPassportLook, TravelStamp } from "#lib/contracts.ts";
import { browserSessionStorage, type SessionStorage, type StorageSlot } from "./storage.ts";

const DEFAULT_PORTRAITS: Record<PassportColor, AgentPortraitId> = {
  black: "agent-01",
  green: "agent-02",
  pink: "agent-03",
  white: "agent-04",
};

export type TableCosmetics = {
  passports: Record<PassportColor, ForgedPassportLook>;
  drawings: EncodedStrokeSet | null;
  achievements: string[];
};

function createDefaultCosmetics(): TableCosmetics {
  const mk = (color: PassportColor): ForgedPassportLook => ({
    portraitId: DEFAULT_PORTRAITS[color],
    disguises: { allied: null, neutral: null, soviet: null },
    travelStamps: [],
  });
  return {
    passports: {
      black: mk("black"),
      green: mk("green"),
      pink: mk("pink"),
      white: mk("white"),
    },
    drawings: null,
    achievements: [],
  };
}

function parseCosmetics(raw: string | null): TableCosmetics {
  if (!raw) return createDefaultCosmetics();
  try {
    const parsed = JSON.parse(raw) as Partial<TableCosmetics>;
    const base = createDefaultCosmetics();
    return {
      passports: { ...base.passports, ...parsed.passports },
      drawings: parsed.drawings ?? null,
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
  } catch {
    return createDefaultCosmetics();
  }
}

export class TableSession {
  private readonly storage: SessionStorage;
  private engineSession: GameSession;
  private version = $state(0);

  /** Active debug milestone sandbox (`null` when playing the primary persisted campaign). */
  activeSandbox = $state<MilestoneId | null>(null);
  /** Active perspective player ID in solo multi-hand play. */
  viewer = $state<PlayerId>("p1");
  /** Last transition cues for reactive animation, story, and audio hooks. */
  lastCues = $state<AnimationCue[]>([]);
  /** Pending unread campaign readings popped one at a time. */
  readingQueue = $state<ReadingEntry[]>([]);
  /** Highest reading ID already acknowledged by the table. */
  seenReadingId = $state(0);
  /** Persisted social/cosmetic state (separate from undoable rules history). */
  cosmetics = $state<TableCosmetics>(createDefaultCosmetics());
  /** Shared live drawing, map ping, and UI ping store from boardgame-engine. */
  readonly sketch: SvelteSketch;
  /** Active error feedback banner when a command is rejected. */
  lastError = $state<string | null>(null);
  /** Shared announcement toasts & banners from boardgame-engine. */
  readonly announcements = createAnnouncements();

  private cueListeners = new Set<(cues: AnimationCue[], view: PlayerView, live: boolean) => void>();

  constructor(storage: SessionStorage = browserSessionStorage()) {
    this.storage = storage;
    this.activeSandbox = storage.readActiveSandbox();
    const slot = this.slot;
    this.engineSession = this.restoreOrCreate(slot);
    this.cosmetics = parseCosmetics(storage.readSlot(slot).cosmeticsRaw);
    this.sketch = new SvelteSketch({
      self: "table",
      send: () => {},
      onDrawingsChange: () => this.persistSketchDrawings(),
    });
    this.restoreSketchFromCosmetics();
    this.syncSeenReadingsFromSlot(slot);
    this.autoFollowViewer();
  }

  private restoreSketchFromCosmetics() {
    const decoded = this.cosmetics.drawings ? decodeStrokes(this.cosmetics.drawings) : [];
    this.sketch.restore(decoded.length > 0 ? { table: decoded } : {});
  }

  private persistSketchDrawings() {
    const strokes = this.sketch.drawings["table"] ?? [];
    this.cosmetics = {
      ...this.cosmetics,
      drawings: strokes.length > 0 ? encodeStrokes(strokes) : null,
    };
    this.persistCosmetics();
  }

  get strokes(): readonly Stroke[] {
    return this.sketch.drawings["table"] ?? [];
  }

  private get slot(): StorageSlot {
    return this.activeSandbox ? "sandbox" : "campaign";
  }

  private restoreOrCreate(slot: StorageSlot): GameSession {
    const raw = this.storage.readSlot(slot).saveRaw;
    if (raw) {
      try {
        const save = parseSave(JSON.parse(raw));
        return createGameSession({ world: save.world });
      } catch {
        this.storage.removeSave(slot);
      }
    }
    if (slot === "sandbox" && this.activeSandbox) {
      return createMilestoneScenario(this.activeSandbox, { playerCount: 3, seed: 42 });
    }
    const fresh = createGameSession({ seed: Math.floor(Date.now() % 1_000_000) || 1 });
    fresh.dispatch({ type: "JOIN", player: "p1", name: "Agent Vance" });
    fresh.dispatch({ type: "JOIN", player: "p2", name: "Agent Mercer" });
    fresh.dispatch({ type: "JOIN", player: "p3", name: "Agent Sterling" });
    return fresh;
  }

  private syncSeenReadingsFromSlot(slot: StorageSlot) {
    const allReadings = this.engineSession.state.world.campaign.readings;
    const latestId = allReadings.at(-1)?.id ?? 0;
    const storedRaw = this.storage.readSlot(slot).seenReadingRaw;
    const stored = Number(storedRaw ?? "NaN");
    if (Number.isFinite(stored) && stored <= latestId) {
      this.seenReadingId = stored;
      this.readingQueue = allReadings.filter((r) => r.id > stored && r.kind !== "system");
      return;
    }
    this.seenReadingId = latestId;
    this.persistSeenReadingId();
  }

  private persistSave() {
    this.storage.writeSave(this.slot, JSON.stringify(toSave(this.engineSession.state.world)));
  }

  private persistCosmetics() {
    this.storage.writeCosmetics(this.slot, JSON.stringify(this.cosmetics));
  }

  private persistSeenReadingId() {
    this.storage.writeSeenReading(this.slot, this.seenReadingId);
  }

  get world() {
    void this.version;
    return this.engineSession.state.world;
  }

  get undoDepth(): number {
    void this.version;
    return this.engineSession.state.undo.length;
  }

  get phase(): Phase {
    return phaseOf(this.world);
  }

  get view(): PlayerView {
    return viewFor(this.world, this.viewer, 50);
  }

  get activePlayer(): PlayerId {
    const w = this.world;
    if (w.game) {
      const seat = w.table.seats.find((s) => s.seat === w.game!.active);
      if (seat) return seat.player;
    }
    return w.table.seats[0]?.player ?? this.viewer;
  }

  get options(): OptionItem[] {
    return optionsFor(this.world, this.viewer, this.undoDepth);
  }

  optionsForPlayer(player: PlayerId): OptionItem[] {
    return optionsFor(this.world, player, this.undoDepth);
  }

  check(cmd: Command): string | null {
    return reject(this.world, cmd, this.undoDepth);
  }

  onCues(listener: (cues: AnimationCue[], view: PlayerView, live: boolean) => void): () => void {
    this.cueListeners.add(listener);
    return () => this.cueListeners.delete(listener);
  }

  private autoFollowViewer() {
    const w = this.world;
    const seats = w.table.seats;
    if (seats.length === 0) return;

    const topDec = this.view.game?.pendingTop;
    if (topDec && "seat" in topDec && topDec.seat) {
      const decSeat = seats.find((s) => s.seat === topDec.seat);
      if (decSeat) {
        this.viewer = decSeat.player;
        return;
      }
    }
    if (w.game && phaseOf(w) === "setup.aliases") {
      for (const s of seats) {
        if (!w.game.aliasesChosen.includes(s.seat)) {
          this.viewer = s.player;
          return;
        }
      }
    }
    if (w.game && phaseOf(w).startsWith("playing.")) {
      const activeSeat = seats.find((s) => s.seat === w.game!.active);
      if (activeSeat) {
        this.viewer = activeSeat.player;
        return;
      }
    }
    if (!seats.some((s) => s.player === this.viewer)) {
      this.viewer = seats[0]!.player;
    }
  }

  setViewer(player: PlayerId) {
    this.viewer = player;
  }

  dispatch(cmd: Command): { ok: true; cues: AnimationCue[] } | { ok: false; error: string } {
    this.lastError = null;
    const prevReadingId = this.engineSession.state.world.campaign.readings.at(-1)?.id ?? 0;
    const res = this.engineSession.dispatch(cmd);
    if (!res.ok) {
      this.lastError = res.error;
      this.announcements.toast(res.error, "danger", 3600);
      return { ok: false, error: res.error };
    }

    this.version += 1;
    this.lastCues = res.cues;
    this.recordCosmeticsFromCues(res.cues);
    this.autoFollowViewer();

    const newReadings = this.engineSession.state.world.campaign.readings.filter(
      (r) => r.id > prevReadingId && r.id > this.seenReadingId,
    );
    if (newReadings.length > 0) {
      this.readingQueue = [...this.readingQueue, ...newReadings];
    }

    this.persistSave();
    const currentView = this.view;
    for (const listener of this.cueListeners) {
      listener(res.cues, currentView, true);
    }
    return { ok: true, cues: res.cues };
  }

  private recordCosmeticsFromCues(cues: readonly AnimationCue[]) {
    const g = this.world.game;
    if (!g) return;
    let changed = false;
    for (const cue of cues) {
      if (cue.cue === "pawn-move" && (cue.by.includes("flight") || cue.by === "airlift" || cue.by === "visa")) {
        const playerState = g.players[cue.seat];
        const passportColor = playerState?.passport;
        if (!passportColor) continue;
        const city = pack.cityById[cue.to];
        const look = this.cosmetics.passports[passportColor];
        if (!look.travelStamps.some((s) => s.cityId === cue.to)) {
          const stamp: TravelStamp = {
            cityId: cue.to,
            cityName: city.name,
            region: city.region,
            month: this.world.campaign.month,
            angle: ((cue.to.length * 7) % 15) - 7,
          };
          look.travelStamps = [...look.travelStamps, stamp];
          changed = true;
          this.checkRegionStampAchievement(passportColor, city.region);
        }
      }
    }
    if (changed) {
      this.cosmetics = { ...this.cosmetics, passports: { ...this.cosmetics.passports } };
      this.persistCosmetics();
    }
  }

  private checkRegionStampAchievement(passportColor: PassportColor, region: string) {
    const regionCities = pack.cities.filter((c) => c.region === region);
    const stamped = new Set(this.cosmetics.passports[passportColor].travelStamps.map((s) => s.cityId));
    if (regionCities.every((c) => stamped.has(c.id))) {
      const badge = `Passport Complete: ${pack.regionNames[region as keyof typeof pack.regionNames] ?? region}`;
      if (!this.cosmetics.achievements.includes(badge)) {
        this.cosmetics.achievements = [...this.cosmetics.achievements, badge];
        this.announcements.toast(`Travel Stamp Honor — ${badge}`, "positive", 4200);
      }
    }
  }

  dismissCurrentReading() {
    const [head, ...rest] = this.readingQueue;
    if (head) {
      this.seenReadingId = Math.max(this.seenReadingId, head.id);
      this.persistSeenReadingId();
    }
    this.readingQueue = rest;
  }

  dismissAllReadings() {
    const maxId = this.readingQueue.reduce((acc, r) => Math.max(acc, r.id), this.seenReadingId);
    this.seenReadingId = maxId;
    this.persistSeenReadingId();
    this.readingQueue = [];
  }

  setPassportPortrait(color: PassportColor, portraitId: AgentPortraitId) {
    this.cosmetics = {
      ...this.cosmetics,
      passports: {
        ...this.cosmetics.passports,
        [color]: { ...this.cosmetics.passports[color], portraitId },
      },
    };
    this.persistCosmetics();
  }

  setPassportDisguise(
    color: PassportColor,
    affiliation: "allied" | "neutral" | "soviet",
    disguise: DisguiseId | null,
  ) {
    const prev = this.cosmetics.passports[color];
    this.cosmetics = {
      ...this.cosmetics,
      passports: {
        ...this.cosmetics.passports,
        [color]: {
          ...prev,
          disguises: { ...prev.disguises, [affiliation]: disguise },
        },
      },
    };
    this.persistCosmetics();
  }

  updateStrokes(next: Stroke[]) {
    this.sketch.redraw("table", next);
  }

  clearDrawings() {
    this.sketch.clearAll();
  }

  undo(): boolean {
    if (this.undoDepth === 0) return false;
    const res = this.dispatch({ type: "UNDO", player: this.viewer });
    return res.ok;
  }

  resetCampaign(playerCount: 2 | 3 | 4 = 3, seed = Math.floor(Date.now() % 1_000_000) || 1) {
    this.storage.clearSandbox();
    this.activeSandbox = null;
    const fresh = createGameSession({ seed });
    const names = ["Agent Vance", "Agent Mercer", "Agent Sterling", "Agent Caldwell"];
    for (let i = 1; i <= playerCount; i++) {
      fresh.dispatch({ type: "JOIN", player: `p${i}`, name: names[i - 1]! });
    }
    this.engineSession = fresh;
    this.version += 1;
    this.lastCues = [];
    this.lastError = null;
    this.seenReadingId = fresh.state.world.campaign.readings.at(-1)?.id ?? 0;
    this.readingQueue = [];
    this.cosmetics = createDefaultCosmetics();
    this.sketch.restore({});
    this.autoFollowViewer();
    this.persistSave();
    this.persistCosmetics();
    this.persistSeenReadingId();
  }

  loadMilestone(milestone: MilestoneId, playerCount: 2 | 3 | 4 = 3, seed = 42) {
    const next = createMilestoneScenario(milestone, { playerCount, seed });
    const cosmetics = createDefaultCosmetics();
    const seenReadingId = next.state.world.campaign.readings.at(-1)?.id ?? 0;
    this.activeSandbox = milestone;
    this.engineSession = next;
    this.cosmetics = cosmetics;
    this.sketch.restore({});
    this.version += 1;
    this.lastCues = [];
    this.lastError = null;
    this.seenReadingId = seenReadingId;
    this.readingQueue = [];
    this.autoFollowViewer();
    this.storage.enterSandbox(milestone, {
      saveJson: JSON.stringify(toSave(next.state.world)),
      cosmeticsJson: JSON.stringify(cosmetics),
      seenReadingId,
    });
    this.announcements.toast(`Sandbox loaded: ${milestone} (saved campaign untouched)`, "info", 3000);
  }

  exitSandbox() {
    if (!this.activeSandbox) return;
    this.storage.clearSandbox();
    this.activeSandbox = null;
    this.engineSession = this.restoreOrCreate("campaign");
    this.cosmetics = parseCosmetics(this.storage.readSlot("campaign").cosmeticsRaw);
    this.restoreSketchFromCosmetics();
    this.version += 1;
    this.lastCues = [];
    this.lastError = null;
    this.syncSeenReadingsFromSlot("campaign");
    this.autoFollowViewer();
    this.announcements.toast("Returned to saved campaign", "positive", 2600);
  }

  exportSave() {
    const month = (pack.monthNames[this.world.campaign.month] ?? `m${this.world.campaign.month}`).toLowerCase();
    downloadJson(`pandemic-legacy-s0-${month}.json`, toSave(this.world));
  }

  async importSave(file: File): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      const parsed = await readJsonFile(file);
      const save = parseSave(parsed);
      const world = save.world;
      this.storage.clearSandbox();
      this.activeSandbox = null;
      this.engineSession = createGameSession({ world });
      this.version += 1;
      this.lastCues = [];
      this.lastError = null;
      this.seenReadingId = world.campaign.readings.at(-1)?.id ?? 0;
      this.readingQueue = [];
      this.autoFollowViewer();
      this.persistSave();
      this.persistSeenReadingId();
      this.announcements.toast("Campaign save loaded", "positive", 2400);
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.announcements.toast(`Invalid save: ${message}`, "danger", 4000);
      return { ok: false, error: message };
    }
  }

  seatColor(seat: SeatId): PassportColor {
    const gameSeat = this.world.game?.players[seat]?.passport;
    if (gameSeat) return gameSeat;
    const lobbySeat = this.world.campaign.seating.find((s) => s.seat === seat)?.passport;
    if (lobbySeat) return lobbySeat;
    const fallback: Record<SeatId, PassportColor> = {
      "seat-1": "black",
      "seat-2": "green",
      "seat-3": "pink",
      "seat-4": "white",
    };
    return fallback[seat];
  }

  debugApi() {
    return {
      session: this,
      world: () => this.world,
      view: () => this.view,
      phase: () => this.phase,
      options: () => this.options,
      activeSandbox: () => this.activeSandbox,
      getSave: () => toSave(this.world),
      dispatch: (cmd: Command) => this.dispatch(cmd),
      loadMilestone: (id: MilestoneId, players?: 2 | 3 | 4, seed?: number) =>
        this.loadMilestone(id, players, seed),
      exitSandbox: () => this.exitSandbox(),
      reset: (players?: 2 | 3 | 4, seed?: number) => this.resetCampaign(players, seed),
    };
  }
}

let singleton: TableSession | null = null;

export function getTableSession(): TableSession {
  singleton ??= new TableSession();
  return singleton;
}
