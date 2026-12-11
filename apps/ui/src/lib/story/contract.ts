import type { AudioPeriod } from "#lib/audio/contract.ts";
import type { SpeakerPose } from "#lib/characters/cast.ts";

export type BeatPacing = "routine" | "beat" | "setpiece" | "showstopper";

export type StoryDialogueLine = SpeakerPose & {
  text: string;
  voiceUrl?: string;
};

export type StoryBeatMeta = SpeakerPose & {
  /** Canonical ref: e.g. `legacy/00-01`, `debrief/123`, `operations/76`, `box/0003`. */
  ref: string;
  pacing: BeatPacing;
  voiceUrl?: string;
  moodHint?: AudioPeriod;
  locationLabel?: string;
  actLabel?: string;
  dialogue: readonly StoryDialogueLine[];
};

export type ArtAssetCategory =
  | "event"
  | "symptom"
  | "asset"
  | "occupation"
  | "liability"
  | "special"
  | "story";

export type CardArtManifest = Record<ArtAssetCategory, Record<string, string>>;
