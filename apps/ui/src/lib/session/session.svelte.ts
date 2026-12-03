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
import { createAnnouncements } from "@stefan.inc/boardgame-engine/svelte";
import type { AgentPortraitId, DisguiseId, ForgedPassportLook, TravelStamp } from "$lib/contracts";

const SAVE_KEY = "pls0:campaign-save:v2";
const COSMETICS_KEY = "pls0:table-cosmetics:v1";
const READ_SEEN_KEY = "pls0:seen-reading-id:v1";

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

function loadCosmetics(): TableCosmetics {
  if (typeof window === "undefined") return createDefaultCosmetics();
  try {
    const raw = window.localStorage.getItem(COSMETICS_KEY);
    if (!raw) return createDefaultCosmetics();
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
  private engineSession: GameSession;
  private version = $state(0);

  /** Active perspective player ID in solo multi-hand play. */
  viewer = $state<PlayerId>("p1");
  /** Last transition cues for reactive animation, story, and audio hooks. */
  lastCues = $state<AnimationCue[]>([]);
  /** Pending unread campaign readings popped one at a time. */
  readingQueue = $state<ReadingEntry[]>([]);
  /** Highest reading ID already acknowledged by the table. */
  seenReadingId = $state(0);
  /** Persisted social/cosmetic state (separate from undoable rules history). */
  cosmetics = $state<TableCosmetics>(loadCosmetics());
  /** Decoded map strokes for SketchOverlay2D. */
  strokes = $state<Stroke[]>([]);
  /** Active error feedback banner when a command is rejected. */
  lastError = $state<string | null>(null);
  /** Shared announcement toasts & banners from boardgame-engine. */
  readonly announcements = createAnnouncements();

  private cueListeners = new Set<(cues: AnimationCue[], view: PlayerView, live: boolean) => void>();

  constructor() {
    this.engineSession = this.restoreOrCreate();
    this.syncSeenReadingsOnInit();
    this.strokes = this.cosmetics.drawings ? decodeStrokes(this.cosmetics.drawings) : [];
    this.autoFollowViewer();
  }

  private restoreOrCreate(): GameSession {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (raw) {
          const save = parseSave(JSON.parse(raw));
          return createGameSession({ world: save.world });
        }
      } catch {
        window.localStorage.removeItem(SAVE_KEY);
      }
    }
    const fresh = createGameSession({ seed: Math.floor(Date.now() % 1_000_000) || 1 });
    fresh.dispatch({ type: "JOIN", player: "p1", name: "Agent Vance" });
    fresh.dispatch({ type: "JOIN", player: "p2", name: "Agent Mercer" });
    fresh.dispatch({ type: "JOIN", player: "p3", name: "Agent Sterling" });
    return fresh;
  }

  private syncSeenReadingsOnInit() {
    const allReadings = this.engineSession.state.world.campaign.readings;
    const latestId = allReadings.at(-1)?.id ?? 0;
    if (typeof window !== "undefined") {
      const stored = Number(window.localStorage.getItem(READ_SEEN_KEY) ?? "NaN");
      if (Number.isFinite(stored) && stored <= latestId) {
        this.seenReadingId = stored;
        this.readingQueue = allReadings.filter((r) => r.id > stored && r.kind !== "system");
        return;
      }
    }
    this.seenReadingId = latestId;
    this.persistSeenReadingId();
  }

  private persistSave() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(toSave(this.engineSession.state.world)));
    } catch {
      // Ignore quota failures in restricted preview environments.
    }
  }

  private persistCosmetics() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(COSMETICS_KEY, JSON.stringify(this.cosmetics));
    } catch {
      // Ignore storage errors.
    }
  }

  private persistSeenReadingId() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(READ_SEEN_KEY, String(this.seenReadingId));
    } catch {
      // Ignore storage errors.
    }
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
    this.strokes = next;
    this.cosmetics = {
      ...this.cosmetics,
      drawings: next.length > 0 ? encodeStrokes(next) : null,
    };
    this.persistCosmetics();
  }

  undo(): boolean {
    if (this.undoDepth === 0) return false;
    const res = this.dispatch({ type: "UNDO", player: this.viewer });
    return res.ok;
  }

  resetCampaign(playerCount: 2 | 3 | 4 = 3, seed = Math.floor(Date.now() % 1_000_000) || 1) {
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
    this.strokes = [];
    this.autoFollowViewer();
    this.persistSave();
    this.persistCosmetics();
    this.persistSeenReadingId();
  }

  loadMilestone(milestone: MilestoneId, playerCount: 2 | 3 | 4 = 3, seed = 42) {
    const next = createMilestoneScenario(milestone, { playerCount, seed });
    this.engineSession = next;
    this.cosmetics = createDefaultCosmetics();
    this.strokes = [];
    this.version += 1;
    this.lastCues = [];
    this.lastError = null;
    this.seenReadingId = next.state.world.campaign.readings.at(-1)?.id ?? 0;
    this.readingQueue = [];
    this.autoFollowViewer();
    this.persistSave();
    this.persistCosmetics();
    this.persistSeenReadingId();
    this.announcements.toast(`Loaded scenario: ${milestone}`, "info", 2600);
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
      dispatch: (cmd: Command) => this.dispatch(cmd),
      loadMilestone: (id: MilestoneId, players?: 2 | 3 | 4, seed?: number) =>
        this.loadMilestone(id, players, seed),
      reset: (players?: 2 | 3 | 4, seed?: number) => this.resetCampaign(players, seed),
    };
  }
}

let singleton: TableSession | null = null;

export function getTableSession(): TableSession {
  singleton ??= new TableSession();
  return singleton;
}
