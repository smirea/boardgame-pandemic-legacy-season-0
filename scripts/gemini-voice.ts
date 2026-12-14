import type { GoogleGenAI } from "@google/genai";
import { $ } from "bun";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { VoiceBrief } from "../apps/ui/src/lib/characters/cast.ts";
import type { DesignedVoiceEntry } from "../apps/ui/src/lib/characters/voices.generated.ts";

export const TTS_MODEL = "gemini-3.8-flash-tts";
const ENCODE_FILTER_VERSION = 2;
type Actor = { id: string; baseVoice?: string; voiceBrief: VoiceBrief };
type Line = { id: string; direction: string; line: string; conversational?: boolean; languageCode?: string };

export async function resolveGeminiKey(): Promise<string> {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const fallbackRepo = resolve(import.meta.dir, "../../boardgame-pandemic-legacy-season-2");
  if (existsSync(fallbackRepo)) {
    const raw = await $`env-manager --no-local values`.cwd(fallbackRepo).text();
    const parsed = JSON.parse(raw) as Record<string, string | undefined>;
    if (parsed.GEMINI_API_KEY) return parsed.GEMINI_API_KEY.trim();
  }
  throw new Error(`GEMINI_API_KEY not found in environment or env-manager (${fallbackRepo}).`);
}

export function voiceDesignHash(actor: Actor): string {
  const brief = actor.voiceBrief;
  return createHash("sha256")
    .update(
      JSON.stringify({
        model: TTS_MODEL,
        displayName: brief.displayName,
        gender: brief.gender,
        languageCode: brief.languageCode,
        accent: brief.accent,
        designPrompt: brief.designPrompt,
        baseVoice: actor.baseVoice,
      }),
    )
    .digest("hex")
    .slice(0, 16);
}

function beatStyleInstruction(actor: Actor, job: Line): string {
  const parts = [actor.voiceBrief.defaultDelivery, job.direction];
  if (job.conversational) return parts.join("; ");
  if (actor.voiceBrief.radioEffect) {
    parts.push("official 1962 archival magnetic-tape briefing");
  } else {
    parts.push("vivid expressive 1962 dramatic dialogue, strong human dynamics, never flat");
  }
  return parts.join("; ");
}

export function beatHash(voiceId: string, actor: Actor, job: Line): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        model: TTS_MODEL,
        voiceId,
        filterVersion: ENCODE_FILTER_VERSION,
        radioEffect: Boolean(actor.voiceBrief.radioEffect),
        styleInstruction: beatStyleInstruction(actor, job),
        text: job.line,
        languageCode: job.languageCode,
      }),
    )
    .digest("hex")
    .slice(0, 16);
}

function encodeAudioToMp3(audioBytes: Buffer, mimeType: string, radioEffect: boolean): Uint8Array {
  const isPcm = /audio\/L16|pcm/i.test(mimeType);
  const inputArgs = isPcm ? ["-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0"] : ["-i", "pipe:0"];
  const trimSilence =
    "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-42dB:stop_periods=-1:stop_duration=0.28:stop_threshold=-38dB";
  const filters = radioEffect
    ? `${trimSilence},highpass=f=280,lowpass=f=3600,acompressor=threshold=-18dB:ratio=3.2:attack=10:release=120,loudnorm=I=-16:TP=-1.5:LRA=9`
    : `${trimSilence},loudnorm=I=-16:TP=-1.5:LRA=11`;

  const result = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-loglevel", "error", ...inputArgs, "-af", filters, "-codec:a", "libmp3lame", "-b:a", "96k", "-f", "mp3", "pipe:1"],
    { input: audioBytes, maxBuffer: 32 * 1024 * 1024 },
  );
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed (${result.status}): ${result.stderr?.toString("utf8")}`);
  }
  const out = new Uint8Array(result.stdout);
  if (out.byteLength < 512) throw new Error(`Encoded MP3 unexpectedly small (${out.byteLength} bytes)`);
  return out;
}

export async function ensureDesignedVoices(
  ai: GoogleGenAI,
  voices: Record<string, DesignedVoiceEntry>,
  actors: readonly Actor[],
  redesign: boolean,
): Promise<void> {
  for (const actor of actors) {
    const hash = voiceDesignHash(actor);
    const existing = voices[actor.id];
    if (!redesign && existing && existing.designHash === hash && existing.voiceId) {
      console.log(`  [voice cached] ${actor.id.padEnd(10)} -> ${existing.voiceId} (${actor.voiceBrief.label})`);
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
          base_voice: actor.baseVoice,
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

export async function synthesizeJob(
  ai: GoogleGenAI,
  voiceId: string,
  actor: Actor,
  job: Line,
  attempt = 1,
): Promise<Uint8Array> {
  const styleInstruction = beatStyleInstruction(actor, job);
  try {
    const response = await ai.models.generateContent({
      model: TTS_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: job.line,
              speechMetadata: { style: styleInstruction },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          languageCode: job.languageCode,
          voiceConfig: {
            voice: voiceId,
          },
        },
      },
    });

    const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    const b64 = part?.inlineData?.data;
    const mime = part?.inlineData?.mimeType ?? "audio/wav";
    if (!b64) throw new Error(`No audio returned for ${job.id} (${actor.id})`);
    const raw = Buffer.from(b64, "base64");
    if (raw.byteLength < 1024) throw new Error(`Audio response unexpectedly small (${raw.byteLength} bytes) for ${job.id}`);
    return encodeAudioToMp3(raw, mime, Boolean(actor.voiceBrief.radioEffect));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const retryable = /\b(429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|deadline|fetch failed|No audio returned)\b/i.test(msg);
    if (retryable && attempt <= 5) {
      const delay = 1500 * attempt * attempt;
      console.warn(`  retrying ${job.id} (${actor.id}) in ${delay}ms: ${msg.slice(0, 120)}`);
      await Bun.sleep(delay);
      return synthesizeJob(ai, voiceId, actor, job, attempt + 1);
    }
    throw err;
  }
}
