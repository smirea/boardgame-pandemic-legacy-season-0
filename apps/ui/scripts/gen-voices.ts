#!/usr/bin/env bun
/**
 * Designs 4 distinct 1962 character voices with Google Gemini 3.8 Voice Design
 * (`ai.voices.create`) and synthesizes crisply paced MP3 dialogue & field radio barks
 * via `gemini-3.8-flash-tts` (`speechMetadata.style`).
 *
 * Outputs:
 *   - `apps/ui/static/voices/<clipId>.mp3`
 *   - `apps/ui/src/lib/story/voices.generated.ts`
 *
 * Resumable and SHA-256 content-hash cached: unchanged voices and clips are skipped.
 *
 * Usage:
 *   ./apps/ui/scripts/gen-voices.ts                # design voices + synthesize all lines & barks
 *   ./apps/ui/scripts/gen-voices.ts --samples      # design voices + 4 audition clips (1 per speaker)
 *   ./apps/ui/scripts/gen-voices.ts --keystone     # showstopper/setpiece scenes + all radio barks
 *   ./apps/ui/scripts/gen-voices.ts --barks        # radio barks only
 *   ./apps/ui/scripts/gen-voices.ts --only pro_01_01
 *   ./apps/ui/scripts/gen-voices.ts --force        # re-synthesize selected clips even if cached
 *   ./apps/ui/scripts/gen-voices.ts --redesign     # recreate custom voices even if cached
 *   ./apps/ui/scripts/gen-voices.ts --dry-run
 */
import { GoogleGenAI } from "@google/genai";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { SpeakerId } from "../src/lib/contracts.ts";
import { RADIO_BARKS } from "../src/lib/story/barks.ts";
import { allStoryLines } from "../src/lib/story/beats.ts";
import { CAST, CAST_LIST } from "../src/lib/story/cast.ts";
import type { DesignedVoiceEntry, VoiceEntry } from "../src/lib/story/voices.generated.ts";

const ROOT = resolve(dirname(import.meta.path), "../../..");
const OUT_DIR = resolve(ROOT, "apps/ui/static/voices");
const MANIFEST_PATH = resolve(ROOT, "apps/ui/src/lib/story/voices.generated.ts");
const SEASON_2_ENV = "/Users/stefan/code/boardgame-pandemic-legacy-season-2/.env.local";

const TTS_MODEL = "gemini-3.8-flash-tts";
const CONCURRENCY = 4;

/** 4 showcase audition clips (1 per speaker) synthesized by `--samples`. */
export const SAMPLE_CLIP_IDS: Record<SpeakerId, string> = {
  cooper: "pro_01_01",
  morris: "may_01_02",
  sabik: "nov_76_02",
  narrator: "sep_182_01",
};

type ClipSpec = {
  id: string;
  speaker: SpeakerId;
  kind: "line" | "bark";
  text: string;
  delivery: string;
  radioEffect: boolean;
  keystone: boolean;
};

function parseKeyFromEnvFile(filePath: string): string | null {
  if (!existsSync(filePath)) return null;
  const raw = readFileSync(filePath, "utf8");
  const match = /^GEMINI_API_KEY=(.+)$/m.exec(raw);
  if (!match?.[1]) return null;
  const cleaned = match[1].trim().replace(/^['"]|['"]$/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

function loadApiKey(): string {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;

  const candidates = [
    resolve(ROOT, ".env.local"),
    resolve(ROOT, "apps/ui/.env.local"),
    SEASON_2_ENV,
  ];
  for (const path of candidates) {
    const found = parseKeyFromEnvFile(path);
    if (found) return found;
  }

  throw new Error(
    "GEMINI_API_KEY is missing. Set GEMINI_API_KEY in the environment or .env.local.",
  );
}

function allClipSpecs(): ClipSpec[] {
  const clips: ClipSpec[] = [];
  const seen = new Set<string>();

  for (const { scene, line } of allStoryLines()) {
    if (seen.has(line.id)) {
      throw new Error(`Duplicate story line id "${line.id}"`);
    }
    seen.add(line.id);
    clips.push({
      id: line.id,
      speaker: line.speaker,
      kind: "line",
      text: line.text,
      delivery: line.delivery,
      radioEffect: CAST[line.speaker].tapeFiltered,
      keystone: scene.tier === "showstopper" || scene.tier === "setpiece",
    });
  }

  for (const bark of RADIO_BARKS) {
    if (seen.has(bark.id)) {
      throw new Error(`Duplicate bark id "${bark.id}"`);
    }
    seen.add(bark.id);
    clips.push({
      id: bark.id,
      speaker: bark.speaker,
      kind: "bark",
      text: bark.text,
      delivery: bark.delivery,
      radioEffect: true,
      keystone: true,
    });
  }

  return clips;
}

function loadExistingState(): {
  voices: Record<string, DesignedVoiceEntry>;
  clips: Record<string, VoiceEntry>;
} {
  if (!existsSync(MANIFEST_PATH)) return { voices: {}, clips: {} };
  const text = readFileSync(MANIFEST_PATH, "utf8");
  const vMatch =
    /export const designedVoices: Record<string, DesignedVoiceEntry> = (\{[\s\S]*?\});/.exec(text);
  const cMatch =
    /export const voiceManifest: Record<string, VoiceEntry> = (\{[\s\S]*?\});/.exec(text);
  const parse = <T>(raw: string | undefined): Record<string, T> => {
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, T>;
    } catch {
      return {};
    }
  };
  return {
    voices: parse<DesignedVoiceEntry>(vMatch?.[1]),
    clips: parse<VoiceEntry>(cMatch?.[1]),
  };
}

function writeManifest(
  voices: Record<string, DesignedVoiceEntry>,
  clips: Record<string, VoiceEntry>,
) {
  const sortedVoices = Object.fromEntries(
    Object.entries(voices).toSorted(([a], [b]) => a.localeCompare(b)),
  );
  const sortedClips = Object.fromEntries(
    Object.entries(clips).toSorted(([a], [b]) => a.localeCompare(b)),
  );
  const body = `// Generated by apps/ui/scripts/gen-voices.ts using Google Gemini 3.8 Flash TTS + Voice Design. Do not edit by hand.
export type DesignedVoiceEntry = {
  voiceId: string;
  displayName: string;
  designHash: string;
};

export type VoiceEntry = {
  src: string;
  speaker: string;
  kind: "line" | "bark";
  voiceId: string;
  hash: string;
  bytes: number;
  durationSec?: number;
};

export const designedVoices: Record<string, DesignedVoiceEntry> = ${JSON.stringify(sortedVoices, null, 2)};

export const voiceManifest: Record<string, VoiceEntry> = ${JSON.stringify(sortedClips, null, 2)};
`;
  writeFileSync(MANIFEST_PATH, body, "utf8");
}

function voiceDesignHash(speaker: SpeakerId): string {
  const brief = CAST[speaker].voiceBrief;
  return createHash("sha256")
    .update(
      JSON.stringify({
        model: TTS_MODEL,
        displayName: brief.displayName,
        gender: brief.gender,
        languageCode: brief.languageCode,
        accent: brief.accent,
        designPrompt: brief.designPrompt,
      }),
    )
    .digest("hex")
    .slice(0, 16);
}

function clipStyleInstruction(clip: ClipSpec): string {
  const actor = CAST[clip.speaker];
  const parts: string[] = [
    actor.voiceBrief.defaultDelivery,
    clip.delivery,
    clip.kind === "bark"
      ? "crisp shortwave field radio dispatch, punchy brisk pace, zero filler"
      : "grounded 1962 espionage thriller pacing, crisp clear natural cadence, never slow or droning",
  ];
  return parts.join("; ");
}

function clipHash(voiceId: string, clip: ClipSpec): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        model: TTS_MODEL,
        voiceId,
        radioEffect: clip.radioEffect,
        styleInstruction: clipStyleInstruction(clip),
        text: clip.text,
      }),
    )
    .digest("hex")
    .slice(0, 16);
}

function encodeAudioToMp3(audioBytes: Buffer, mimeType: string, radioEffect: boolean): Uint8Array {
  const isPcm = /audio\/L16|pcm/i.test(mimeType);
  const inputArgs = isPcm
    ? ["-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0"]
    : ["-i", "pipe:0"];
  const filters = radioEffect
    ? "highpass=f=240,lowpass=f=4200,acompressor=threshold=-18dB:ratio=3:attack=10:release=120,loudnorm=I=-16:TP=-1.5:LRA=9"
    : "loudnorm=I=-16:TP=-1.5:LRA=11";

  const result = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      ...inputArgs,
      "-af",
      filters,
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "96k",
      "-f",
      "mp3",
      "pipe:1",
    ],
    { input: audioBytes, maxBuffer: 32 * 1024 * 1024 },
  );
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed (${result.status}): ${result.stderr?.toString("utf8")}`);
  }
  const out = new Uint8Array(result.stdout);
  if (out.byteLength < 512) {
    throw new Error(`Encoded MP3 unexpectedly small (${out.byteLength} bytes)`);
  }
  return out;
}

function probeDurationSec(filePath: string): number | undefined {
  const result = spawnSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0) return undefined;
  const parsed = Number.parseFloat(result.stdout.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return Math.round(parsed * 100) / 100;
}

async function ensureDesignedVoices(
  ai: GoogleGenAI,
  voices: Record<string, DesignedVoiceEntry>,
  neededSpeakers: Set<SpeakerId>,
  redesign: boolean,
): Promise<void> {
  for (const actor of CAST_LIST) {
    if (!neededSpeakers.has(actor.id)) continue;
    const hash = voiceDesignHash(actor.id);
    const existing = voices[actor.id];
    if (!redesign && existing && existing.designHash === hash && existing.voiceId) {
      console.log(
        `  [voice cached] ${actor.id.padEnd(10)} -> ${existing.voiceId} (${actor.voiceBrief.label})`,
      );
      continue;
    }
    console.log(`  [designing]    ${actor.id.padEnd(10)} -> ${actor.voiceBrief.label}...`);
    const created = await ai.voices.create({
      store: true,
      voice: {
        type: "prompted",
        model: TTS_MODEL,
        display_name: actor.voiceBrief.displayName,
        language_code: actor.voiceBrief.languageCode,
        gender: actor.voiceBrief.gender,
        accent: actor.voiceBrief.accent,
        description: actor.voiceBrief.tone,
        prompted: {
          input: actor.voiceBrief.designPrompt,
        },
      },
    });
    const voiceId = (created as { id?: string }).id;
    if (!voiceId) throw new Error(`Voice Design did not return a voice id for ${actor.id}`);
    voices[actor.id] = {
      voiceId,
      displayName: actor.voiceBrief.displayName,
      designHash: hash,
    };
    console.log(`  [voice ready]  ${actor.id.padEnd(10)} -> ${voiceId}`);
  }
}

async function synthesizeClip(
  ai: GoogleGenAI,
  voiceId: string,
  clip: ClipSpec,
  attempt = 1,
): Promise<Uint8Array> {
  const styleInstruction = clipStyleInstruction(clip);

  try {
    const response = await ai.models.generateContent({
      model: TTS_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: clip.text,
              speechMetadata: { style: styleInstruction },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            voice: voiceId,
          },
        },
      },
    });

    const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    const b64 = part?.inlineData?.data;
    const mime = part?.inlineData?.mimeType ?? "audio/wav";
    if (!b64) {
      throw new Error(`No audio returned for ${clip.id} (${clip.speaker})`);
    }
    const raw = Buffer.from(b64, "base64");
    if (raw.byteLength < 1024) {
      throw new Error(`Audio response unexpectedly small (${raw.byteLength} bytes) for ${clip.id}`);
    }
    return encodeAudioToMp3(raw, mime, clip.radioEffect);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const retryable =
      /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|deadline|fetch failed)\b/i.test(msg);
    if (retryable && attempt <= 4) {
      const delay = 1500 * attempt * attempt;
      console.warn(`  retrying ${clip.id} (${clip.speaker}) in ${delay}ms: ${msg.slice(0, 120)}`);
      await Bun.sleep(delay);
      return synthesizeClip(ai, voiceId, clip, attempt + 1);
    }
    throw err;
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const redesign = args.includes("--redesign");
  const samplesOnly = args.includes("--samples");
  const keystoneOnly = args.includes("--keystone");
  const barksOnly = args.includes("--barks");
  const onlyIdx = args.indexOf("--only");
  const onlyId = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

  const apiKey = dryRun ? "" : loadApiKey();
  mkdirSync(OUT_DIR, { recursive: true });

  const state = loadExistingState();
  const sampleSet = new Set(Object.values(SAMPLE_CLIP_IDS));
  const clips = allClipSpecs().filter((clip) => {
    if (onlyId) return clip.id === onlyId;
    if (samplesOnly) return sampleSet.has(clip.id);
    if (barksOnly) return clip.kind === "bark";
    if (keystoneOnly) return clip.keystone;
    return true;
  });

  if (clips.length === 0) {
    throw new Error(onlyId ? `No clip found with id "${onlyId}"` : "No clips selected");
  }

  if (dryRun) {
    const lineCount = clips.filter((c) => c.kind === "line").length;
    const barkCount = clips.filter((c) => c.kind === "bark").length;
    console.log(
      `Google Gemini 3.8 TTS + Voice Design (${TTS_MODEL}): ${clips.length} clips selected (${lineCount} lines, ${barkCount} barks)`,
    );
    for (const actor of CAST_LIST) {
      console.log(
        `  ${actor.id.padEnd(10)} -> ${actor.voiceBrief.label} (${actor.voiceBrief.accent})`,
      );
    }
    process.exit(0);
  }

  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const neededSpeakers = new Set(clips.map((c) => c.speaker));

  console.log(
    `Step 1: Designing / verifying ${neededSpeakers.size} custom 1962 voices on ${TTS_MODEL}...`,
  );
  await ensureDesignedVoices(ai, state.voices, neededSpeakers, redesign);
  writeManifest(state.voices, state.clips);

  const pending: ClipSpec[] = [];
  let cachedCount = 0;

  for (const clip of clips) {
    const voiceId = state.voices[clip.speaker]!.voiceId;
    const hash = clipHash(voiceId, clip);
    const file = resolve(OUT_DIR, `${clip.id}.mp3`);
    const existing = state.clips[clip.id];
    if (
      !force &&
      existing &&
      existing.hash === hash &&
      existsSync(file) &&
      statSync(file).size > 512
    ) {
      cachedCount++;
    } else {
      pending.push(clip);
    }
  }

  const pendingChars = pending.reduce((sum, clip) => sum + clip.text.length, 0);
  console.log(
    `Step 2: Synthesizing (${TTS_MODEL}): ${clips.length} selected | ${cachedCount} cached | ${pending.length} to generate (${pendingChars} chars)`,
  );

  const started = Date.now();
  let completed = 0;
  let cursor = 0;
  let firstError: Error | null = null;

  async function worker() {
    while (cursor < pending.length && !firstError) {
      const clip = pending[cursor++]!;
      const voiceId = state.voices[clip.speaker]!.voiceId;
      const hash = clipHash(voiceId, clip);
      const file = resolve(OUT_DIR, `${clip.id}.mp3`);
      try {
        const bytes = await synthesizeClip(ai, voiceId, clip);
        writeFileSync(file, bytes);
        const durationSec = probeDurationSec(file);
        state.clips[clip.id] = {
          src: `/voices/${clip.id}.mp3`,
          speaker: clip.speaker,
          kind: clip.kind,
          voiceId,
          hash,
          bytes: bytes.byteLength,
          ...(durationSec !== undefined ? { durationSec } : {}),
        };
        completed++;
        if (completed % 6 === 0 || completed === pending.length) {
          writeManifest(state.voices, state.clips);
        }
        const durText = durationSec !== undefined ? `${durationSec.toFixed(2)}s` : "?s";
        console.log(
          `[${completed}/${pending.length}] ${clip.id} (${clip.speaker} · ${clip.kind}) -> ${(bytes.byteLength / 1024).toFixed(1)} KB (${durText})`,
        );
      } catch (error) {
        firstError = error instanceof Error ? error : new Error(String(error));
        writeManifest(state.voices, state.clips);
        return;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, Math.max(1, pending.length)) }, () => worker()),
  );
  writeManifest(state.voices, state.clips);

  if (firstError) throw firstError;

  const totalBytes = Object.values(state.clips).reduce((sum, e) => sum + e.bytes, 0);
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `Done in ${elapsed}s: ${Object.keys(state.voices).length} custom voices, ${Object.keys(state.clips).length} voiced clips (${(totalBytes / (1024 * 1024)).toFixed(2)} MiB total).`,
  );
}
