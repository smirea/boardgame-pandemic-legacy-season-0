import type { AnimationCue, Phase, PlayerView, ReadingEntry, World } from "@repo/game";

/**
 * Shared frontend contracts connecting the parallel workstreams:
 * - Asset Studio (`$lib/assets`)
 * - Narrative & Voice Studio (`$lib/story`)
 * - Cinematic Adaptive Soundtrack & Foley Studio (`$lib/audio`)
 * - Core Tabletop UI (`$lib/{session,board,cards,hud,rituals,infiltration,debug}`)
 */

/* -------------------------------------------------------------------------- */
/* 1. Digital Asset Studio Contract (`$lib/assets`)                           */
/* -------------------------------------------------------------------------- */

export type CastPortraitId = "cooper" | "morris" | "sabik-shadow" | "sabik-unmasked";

export type AgentPortraitId =
  | "agent-01"
  | "agent-02"
  | "agent-03"
  | "agent-04"
  | "agent-05"
  | "agent-06"
  | "agent-07"
  | "agent-08";

export type DisguiseId =
  | "glasses"
  | "mustache"
  | "fedora"
  | "beret"
  | "scarf"
  | "sunglasses"
  | "ushanka"
  | "headscarf";

export type PropAssetId =
  | "game-box-lid"
  | "safe-deposit-box"
  | "nz-briefcase"
  | "pearl-dossier";

export type ScenePlateId =
  | "langley-1962"
  | "siberian-bunker"
  | "medusa-outbreak"
  | "langley-raid"
  | "sabik-hq-memo"
  | "pearl-compound"
  | "november-offer"
  | "december-standoff";

export type GeneratedAssetEntry = {
  id: string;
  src: string;
  width: number;
  height: number;
  hash: string;
  category: "style" | "cast" | "agent" | "disguise" | "prop" | "scene";
  label: string;
};

export type AssetCatalog = {
  styleAnchor: GeneratedAssetEntry | null;
  cast: Partial<Record<CastPortraitId, GeneratedAssetEntry>>;
  agents: Partial<Record<AgentPortraitId, GeneratedAssetEntry>>;
  disguises: Partial<Record<DisguiseId, GeneratedAssetEntry>>;
  props: Partial<Record<PropAssetId, GeneratedAssetEntry>>;
  scenes: Partial<Record<ScenePlateId, GeneratedAssetEntry>>;
};

/* -------------------------------------------------------------------------- */
/* 2. Narrative, Story Beats & Voice Contract (`$lib/story`)                  */
/* -------------------------------------------------------------------------- */

export type SpeakerId = "cooper" | "morris" | "sabik" | "narrator";

export type StationeryKind = "cooper-manila" | "morris-update" | "sabik-note" | "debrief-tape";

export type StoryPacingTier = "routine" | "beat" | "setpiece" | "showstopper";

export type StoryLine = {
  id: string;
  speaker: SpeakerId;
  text: string;
  /** Direction passed to Gemini 3.8 Flash TTS (`speechMetadata.style`). */
  delivery: string;
  /** Optional audio cue hint for the film score (e.g. drop to silence, character theme). */
  musicCue?: "cooper" | "morris" | "sabik" | "pearl" | "silence" | "reveal" | "finale";
};

export type StoryScene = {
  id: string;
  /** Engine reading ref (`legacy/00-01`, `debrief/123`, `box/0001`, `operations/76`, etc.) or milestone hook. */
  triggerRef: string;
  month: number;
  title: string;
  subtitle?: string;
  stationery: StationeryKind;
  tier: StoryPacingTier;
  scenePlate?: ScenePlateId;
  /** True for Sabik's November+ unmasked portrait rather than his early shadowed silhouette. */
  unmaskedSabik?: boolean;
  lines: readonly StoryLine[];
};

export type BarkTrigger =
  | "turn-start"
  | "incident"
  | "outbreak"
  | "escalation"
  | "cover-low"
  | "alias-burned"
  | "satellite"
  | "infiltration-enter"
  | "objective-complete"
  | "month-win"
  | "month-loss";

export type RadioBark = {
  id: string;
  trigger: BarkTrigger;
  speaker: SpeakerId;
  minMonth?: number;
  maxMonth?: number;
  branch?: "cia" | "sabik";
  text: string;
  delivery: string;
};

/* -------------------------------------------------------------------------- */
/* 3. Cinematic Adaptive Soundtrack & Foley Contract (`$lib/audio`)           */
/* -------------------------------------------------------------------------- */

export type CampaignAct = "act1-espionage" | "act2-medusa" | "act2-morris" | "act3-pearl" | "act3-finale";

export type AudioDirectorState = {
  act: CampaignAct;
  month: number;
  branch: "cia" | "sabik";
  /** 0..1 continuous crisis intensity derived from threat level, incidents, outbreaks, primed cities, and low cover. */
  tension: number;
  /** True once Box 0001 unlocks biological MEDUSA contagion (March+). */
  medusaActive: boolean;
  /** True while any pawn is inside a Blueprint Infiltration Compound. */
  infiltrationActive: boolean;
  /** True during Threat/Escalation resolution steps. */
  threatPhase: boolean;
  /** True while an Escalation interrupt is resolving. */
  escalationActive: boolean;
  /** True when any active alias has <= 2 unscratched cover pips left. */
  coverCritical: boolean;
  /** True in December ("One Chance Only"). */
  finaleMode: boolean;
  /** Active story speaker when StoryStage is open, shifting leitmotif emphasis. */
  storySpeaker: SpeakerId | null;
  /** True during dramatic near-silence beats (Sabik unmasking, December syringe standoff). */
  dramaticSilence: boolean;
  /** True while voice acting is speaking so music smoothly ducks under dialogue. */
  voiceDucking: boolean;
  /** True during fast-forward replay or lobby calm. */
  inGame: boolean;
};

export type FoleyId =
  | "card-slide"
  | "card-flip"
  | "card-deal"
  | "paper-tear"
  | "box-crush"
  | "foil-scratch"
  | "stamp-slam"
  | "stamp-visa"
  | "folder-tuck"
  | "box-lid"
  | "door-peel"
  | "briefcase-knock"
  | "briefcase-clasp"
  | "piece-place"
  | "pawn-move"
  | "flight-arc"
  | "van-drive"
  | "typewriter-key"
  | "radio-click"
  | "radar-ping"
  | "blueprint-switch"
  | "pen-strike"
  | "ui-hover"
  | "ui-click";

export type StingerId =
  | "game-start"
  | "escalation"
  | "incident"
  | "outbreak"
  | "alias-burned"
  | "satellite-launch"
  | "box-open"
  | "false-bottom"
  | "morris-snap"
  | "objective-complete"
  | "objective-fail"
  | "mission-success"
  | "mission-fail";

export type AudioBridge = {
  observe(
    view: PlayerView,
    phase: Phase,
    cues: readonly AnimationCue[],
    live: boolean,
    opts?: { storySpeaker?: SpeakerId | null; dramaticSilence?: boolean; voiceDucking?: boolean },
  ): void;
  playFoley(id: FoleyId, intensity?: number): void;
  playStinger(id: StingerId): void;
  setVoiceDucking(active: boolean): void;
};

/* -------------------------------------------------------------------------- */
/* 4. Table Cosmetics & Persisted Social State (Separate from Rules Undo)     */
/* -------------------------------------------------------------------------- */

export type TravelStamp = {
  cityId: string;
  cityName: string;
  region: string;
  month: number;
  angle: number;
};

export type ForgedPassportLook = {
  portraitId: AgentPortraitId;
  disguises: {
    allied: DisguiseId | null;
    neutral: DisguiseId | null;
    soviet: DisguiseId | null;
  };
  travelStamps: TravelStamp[];
};

export type CampaignReadingHook = {
  reading: ReadingEntry;
  world?: World;
};
