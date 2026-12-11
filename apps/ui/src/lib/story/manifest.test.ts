import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pack } from "@repo/game";
import { CAST_ROSTER } from "../characters/cast.ts";
import { CARD_ART_MANIFEST, getCardArtUrl } from "./artManifest.generated.ts";
import type { ArtAssetCategory } from "./contract.ts";
import { getReadingDisposition, isStoryReading, READING_DISPOSITIONS } from "./dispositions.ts";
import { debriefEntry, operationsEntry } from "./storyData.ts";
import { getStoryBeat, STORY_BEAT_MANIFEST } from "./storyManifest.generated.ts";

const STATIC_DIR = resolve(import.meta.dir, "../../../static");

const PHYSICAL_SETUP_LEAK_RE =
  /\[FRONT\]|\[BACK\]|separate the .* cards|shuffle .* back into|place .* facedown|face\s+down|flip this card|draw the next \d+ cards|without looking at them|tear up this card|destroy this card|place .* sticker|write .* on the|stick onto/i;

const BUREAUCRATIC_YEAR_KICKER_RE = /(?:·\s*1962|\b1962\s*·|\bCIA\s*·\s*1962\b)/i;

function staticExists(urlPath: string): boolean {
  return existsSync(resolve(STATIC_DIR, urlPath.replace(/^\//, "")));
}

function allCampaignReadingRefs(): string[] {
  return [
    ...Object.keys(pack.legacyArchive),
    ...Object.keys(pack.debriefArchive).map((num) => `debrief/${num}`),
    ...Object.keys(pack.operationsArchive).map((num) => `operations/${num}`),
    ...Object.keys(pack.boxArchive).map((id) => `box/${id}`),
    ...Object.keys(pack.doorArchive).map((id) => `door/${id}`),
    ...Array.from({ length: 14 }, (_, i) => `pearl/door-${i + 1}`),
    "campaign/intro",
    "prologue-end",
  ];
}

describe("cast and story asset contracts", () => {
  test("every cast profile has distinct identity/stationery and brisk pacing, and every cast, story beat, and card art asset exists on disk with valid speaker poses", () => {
    const ids = new Set<string>();
    const stationeries = new Set<string>();
    const voiceNames = new Set<string>();
    const posesBySpeaker = new Map<string, Set<string>>();
    const missingAssets: string[] = [];

    for (const actor of CAST_ROSTER) {
      expect(ids.has(actor.id)).toBe(false);
      expect(stationeries.has(actor.stationery)).toBe(false);
      expect(voiceNames.has(actor.voiceBrief.displayName)).toBe(false);
      ids.add(actor.id);
      stationeries.add(actor.stationery);
      voiceNames.add(actor.voiceBrief.displayName);

      expect(actor.speechRate).toBeGreaterThanOrEqual(1.1);
      expect(actor.voiceBrief.tone.trim().length).toBeGreaterThan(0);
      expect(actor.voiceBrief.designPrompt.trim().length).toBeGreaterThan(0);
      expect(actor.voiceBrief.defaultDelivery.trim().length).toBeGreaterThan(0);

      posesBySpeaker.set(actor.id, new Set((actor.poses ?? []).map((p) => p.id)));

      const urls = [
        actor.portraitUrl,
        actor.cutoutUrl,
        actor.unmaskedPortraitUrl,
        actor.unmaskedCutoutUrl,
        ...(actor.poses?.map((p) => p.src) ?? []),
      ];
      for (const url of urls) {
        if (url && !staticExists(url)) missingAssets.push(`cast:${actor.id}:${url}`);
      }
    }

    const poseErrors: string[] = [];
    for (const [ref, beat] of Object.entries(STORY_BEAT_MANIFEST)) {
      const allowedPoses = posesBySpeaker.get(beat.speaker);
      if (!allowedPoses) {
        poseErrors.push(`${ref}: unknown speaker ${beat.speaker}`);
      } else if (beat.pose && !allowedPoses.has(beat.pose)) {
        poseErrors.push(`${ref}: invalid pose ${beat.pose} for ${beat.speaker}`);
      }
      if (beat.voiceUrl && !staticExists(beat.voiceUrl)) {
        missingAssets.push(`story:${ref}:${beat.voiceUrl}`);
      }
      for (const line of beat.dialogue) {
        const linePoses = posesBySpeaker.get(line.speaker);
        if (!linePoses) {
          poseErrors.push(`${ref}: unknown dialogue speaker ${line.speaker}`);
        } else if (line.pose && !linePoses.has(line.pose)) {
          poseErrors.push(`${ref}: invalid dialogue pose ${line.pose} for ${line.speaker}`);
        }
        if (line.voiceUrl && !staticExists(line.voiceUrl)) {
          missingAssets.push(`dialogue:${ref}:${line.voiceUrl}`);
        }
      }
    }

    for (const [category, entries] of Object.entries(CARD_ART_MANIFEST)) {
      for (const [key, url] of Object.entries(entries)) {
        if (!staticExists(url)) missingAssets.push(`art:${category}/${key}:${url}`);
      }
    }

    expect(poseErrors).toEqual([]);
    expect(missingAssets).toEqual([]);
  });

  test("every archive and engine reading ref has an explicit disposition, and unknown refs throw", () => {
    const expectedRefs = allCampaignReadingRefs();
    const expectedSet = new Set(expectedRefs);
    const missing: string[] = [];

    for (const ref of expectedRefs) {
      if (!(ref in READING_DISPOSITIONS)) {
        missing.push(ref);
      } else {
        const disposition = getReadingDisposition(ref);
        expect(["story", "auto-handled", "decoy"]).toContain(disposition);
      }
    }

    const stale = Object.keys(READING_DISPOSITIONS).filter((ref) => !expectedSet.has(ref));
    expect(missing).toEqual([]);
    expect(stale).toEqual([]);
    expect(getReadingDisposition("debrief/157")).toBe("decoy");
    expect(isStoryReading("debrief/157")).toBe(false);
    expect(() => getReadingDisposition("legacy/99-99")).toThrow();
    expect(() => getReadingDisposition("unknown/ref")).toThrow();
  });

  test("every story reading has clean in-world dialogue in the story manifest, and non-story or unknown refs throw", () => {
    const storyRefs = Object.entries(READING_DISPOSITIONS)
      .filter(([, disposition]) => disposition === "story")
      .map(([ref]) => ref)
      .toSorted();
    const manifestRefs = Object.keys(STORY_BEAT_MANIFEST).toSorted();

    expect(manifestRefs).toEqual(storyRefs);

    const proseLeaks: string[] = [];
    for (const ref of storyRefs) {
      const beat = getStoryBeat(ref);
      expect(beat.dialogue.length).toBeGreaterThan(0);

      for (const label of [beat.actLabel, beat.locationLabel]) {
        if (label && BUREAUCRATIC_YEAR_KICKER_RE.test(label)) {
          proseLeaks.push(`${ref}: bureaucratic label "${label}"`);
        }
      }

      for (const line of beat.dialogue) {
        expect(line.text.trim().length).toBeGreaterThan(0);
        if (PHYSICAL_SETUP_LEAK_RE.test(line.text)) {
          proseLeaks.push(`${ref}: physical setup leak in "${line.text}"`);
        }
        const straightQuotes = (line.text.match(/"/g) ?? []).length;
        if (straightQuotes % 2 !== 0 || /"\s+"/.test(line.text)) {
          proseLeaks.push(`${ref}: malformed quotes in "${line.text}"`);
        }
      }
    }

    expect(proseLeaks).toEqual([]);
    expect(() => getStoryBeat("legacy/00-02")).toThrow();
    expect(() => getStoryBeat("debrief/157")).toThrow();
    expect(() => getStoryBeat("campaign/intro")).toThrow();
    expect(() => getStoryBeat("pearl/door-1")).toThrow();
    expect(() => getStoryBeat("legacy/99-99")).toThrow();
    expect(() => debriefEntry(999)).toThrow();
    expect(() => operationsEntry(999)).toThrow();
  });

  test("every event, symptom, asset, occupation, liability, special, and story art key resolves to a file on disk, and unknown keys throw", () => {
    const expectedByCategory: Record<ArtAssetCategory, readonly string[]> = {
      event: pack.events.map((e) => e.id),
      symptom: [...pack.symptomNames, "relapse"],
      asset: pack.assets.map((a) => a.id),
      occupation: pack.occupations.map((o) => o.id),
      liability: pack.liabilities.map((l) => l.id),
      special: ["escalation", "relapse", "satellite"],
      story: Object.keys(CARD_ART_MANIFEST.story),
    };

    const missing: string[] = [];
    for (const [category, keys] of Object.entries(expectedByCategory) as [ArtAssetCategory, readonly string[]][]) {
      expect("default" in CARD_ART_MANIFEST[category]).toBe(false);
      for (const key of keys) {
        const url = getCardArtUrl(category, key);
        if (!staticExists(url)) missing.push(`${category}/${key} -> ${url}`);
      }
      expect(() => getCardArtUrl(category, "__nonexistent_art_key__")).toThrow();
    }

    expect(missing).toEqual([]);
  });
});
