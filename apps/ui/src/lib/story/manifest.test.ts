import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { CAST_ROSTER } from "../characters/cast.ts";
import { CARD_ART_MANIFEST } from "./artManifest.generated.ts";
import { STORY_BEAT_MANIFEST } from "./storyManifest.generated.ts";

const STATIC_DIR = resolve(import.meta.dir, "../../../static");

function staticExists(urlPath: string): boolean {
  return existsSync(resolve(STATIC_DIR, urlPath.replace(/^\//, "")));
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
      for (const line of beat.dialogue ?? []) {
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
});
