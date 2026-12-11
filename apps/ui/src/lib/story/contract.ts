import type { AudioPeriod } from "#lib/audio/contract.ts";
import type { CharacterId, PoseId } from "#lib/characters/cast.ts";

export type BeatPacing = "routine" | "beat" | "setpiece" | "showstopper";

export type StoryDialogueLine = {
  speaker: CharacterId;
  pose?: PoseId;
  text: string;
  voiceUrl?: string;
};

export type StoryBeatMeta = {
  /** Canonical ref: e.g. `legacy/00-01`, `debrief/123`, `operations/76`, `box/0003`. */
  ref: string;
  speaker: CharacterId;
  pose?: PoseId;
  pacing: BeatPacing;
  voiceUrl?: string;
  moodHint?: AudioPeriod;
  locationLabel?: string;
  actLabel?: string;
  dialogue?: readonly StoryDialogueLine[];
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

/** Fallback defaults guaranteed to exist on disk; extended by Storyline/Assets specialist manifest. */
export const DEFAULT_CARD_ART_FALLBACKS: Record<ArtAssetCategory, string> = {
  event: "/art/cards/event-airlift.webp",
  symptom: "/art/cards/symptom-memory.webp",
  asset: "/art/packages/dossier-folio.webp",
  occupation: "/art/packages/dossier-folio.webp",
  liability: "/art/cards/escalation-alert.webp",
  special: "/art/cards/escalation-alert.webp",
  story: "/art/legacy/part1-back.webp",
};

export function inferDefaultSpeakerForRef(ref: string, month: number): {
  speaker: CharacterId;
  pose?: PoseId;
} {
  if (ref === "operations/76" || ref === "legacy/11-01" || ref.startsWith("legacy/sealed-")) {
    return { speaker: "sabik", pose: month >= 11 ? "bitter" : "shadowed" };
  }
  if (ref === "debrief/123" || ref === "debrief/181" || ref === "debrief/184") {
    return { speaker: "sabik", pose: "intense" };
  }
  if (ref === "debrief/182" || ref === "debrief/180" || ref.startsWith("debrief/24")) {
    return { speaker: "narrator" };
  }
  if (ref.startsWith("legacy/")) {
    if (month <= 4) {
      return { speaker: "coop", pose: ref === "legacy/03-07" ? "warm" : "commanding" };
    }
    return { speaker: "morris", pose: ref === "legacy/05-01" ? "stern" : "clinical" };
  }
  return { speaker: "narrator" };
}
