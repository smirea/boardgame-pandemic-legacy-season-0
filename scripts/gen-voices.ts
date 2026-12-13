#!/usr/bin/env bun
/**
 * Designs custom 1962 character voices with Google Gemini 3.8 Voice Design (`ai.voices.create`),
 * synthesizes expressive MP3 clips via `gemini-3.8-flash-tts` (`speechMetadata.style`) for:
 *   1) Every canonical showcase beat in `apps/ui/src/lib/characters/cast.ts`
 *   2) Every campaign narrative beat across Prologue -> December (CIA & Sabik branches):
 *      - All narrative Legacy Deck cards (`00-01`..`12-08`, `sealed-11-01`..`sealed-12-08`)
 *      - All 152 active Debrief Book entries (`D100`–`D252`, excluding decoy `D157`)
 *      - All Operations story/report cards (`Ops 60–65`, `Ops 76`, `Ops 77–82`)
 *
 * Outputs:
 *   - `apps/ui/static/voices/<beatId>.mp3`
 *   - `apps/ui/src/lib/characters/voices.generated.ts`
 *   - `apps/ui/src/lib/story/storyManifest.generated.ts`
 *
 * Resumable and content-hash cached: unchanged voices and MP3s are skipped.
 *
 * Usage:
 *   ./scripts/gen-voices.ts                  # synthesize all missing/changed beats + write manifests
 *   ./scripts/gen-voices.ts --only legacy-00-01
 *   ./scripts/gen-voices.ts --manifest-only  # regenerate storyManifest.generated.ts without TTS calls
 *   ./scripts/gen-voices.ts --force          # re-synthesize selected beats even if cached
 *   ./scripts/gen-voices.ts --redesign       # recreate custom voices even if cached
 *   ./scripts/gen-voices.ts --dry-run
 */
import { GoogleGenAI } from "@google/genai";
import { $ } from "bun";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { AudioPeriod } from "../apps/ui/src/lib/audio/contract.ts";
import {
  CAST_ROSTER,
  characterPoseFor,
  type CastMember,
  type CharacterId,
  type PoseId,
  type SpeakerPose,
} from "../apps/ui/src/lib/characters/cast.ts";
import type {
  DesignedVoiceEntry,
  VoiceEntry,
} from "../apps/ui/src/lib/characters/voices.generated.ts";
import type { BeatPacing, StoryBeatMeta } from "../apps/ui/src/lib/story/contract.ts";
import { isWrittenReading, READING_DISPOSITIONS } from "../apps/ui/src/lib/story/dispositions.ts";
import { debriefErrata, pack } from "../packages/game/src/content/pack.ts";

const ROOT = resolve(dirname(import.meta.path), "..");
const OUT_DIR = resolve(ROOT, "apps/ui/static/voices");
const VOICE_MANIFEST_PATH = resolve(ROOT, "apps/ui/src/lib/characters/voices.generated.ts");
const STORY_MANIFEST_PATH = resolve(ROOT, "apps/ui/src/lib/story/storyManifest.generated.ts");

const TTS_MODEL = "gemini-3.8-flash-tts";
const CONCURRENCY = 6;
const ENCODE_FILTER_VERSION = 2;

type SynthesisJob = {
  id: string;
  speaker: CharacterId;
  line: string;
  direction: string;
};

type BeatOverride = SpeakerPose & {
  pacing?: BeatPacing;
  moodHint?: AudioPeriod;
  locationLabel?: string;
  actLabel?: string;
  line?: string;
  direction?: string;
  pronounce?: (text: string) => string;
};

function speakerPoseOf(override: BeatOverride | undefined, fallback: SpeakerPose): SpeakerPose {
  if (!override) return fallback;
  switch (override.speaker) {
    case "narrator":
      return { speaker: "narrator" };
    case "coop":
      return override.pose ? { speaker: "coop", pose: override.pose } : { speaker: "coop" };
    case "morris":
      return override.pose ? { speaker: "morris", pose: override.pose } : { speaker: "morris" };
    case "sabik":
      return override.pose ? { speaker: "sabik", pose: override.pose } : { speaker: "sabik" };
  }
}

const CAST_BY_ID: Record<CharacterId, CastMember> = Object.fromEntries(
  CAST_ROSTER.map((actor) => [actor.id, actor]),
) as Record<CharacterId, CastMember>;

function cleanSpokenText(raw: string): string {
  let out = raw
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\bC0dA\b/g, "Coda")
    .replace(/\bCOdA\b/g, "Coda")
    .replace(/\bPROJEKT\b/g, "Project")
    .replace(/\s+/g, " ")
    .trim();
  if (out.startsWith('"') && out.endsWith('"')) {
    const inner = out.slice(1, -1).replace(/"\s+"/g, " ");
    if (!inner.includes('"')) out = inner.trim();
  }
  return out;
}

function voiceUrlIfExists(slug: string): string | undefined {
  return existsSync(resolve(OUT_DIR, `${slug}.mp3`)) ? `/voices/${slug}.mp3` : undefined;
}

function monthFromLegacyId(id: string): number {
  const m = /(?:sealed-)?(\d{2})-/.exec(id);
  return m ? Number(m[1]) : 0;
}

function actLabelForMonth(month: number): string {
  if (month === 0) return "PROLOGUE";
  const monthName = pack.monthNames[month];
  if (!monthName) throw new Error(`Unknown campaign month ${month}`);
  if (month <= 4) return `ACT I · ${monthName.toUpperCase()}`;
  if (month <= 9) return `ACT II · ${monthName.toUpperCase()}`;
  return `ACT III · ${monthName.toUpperCase()}`;
}

function moodForMonth(month: number): AudioPeriod {
  if (month === 0) return "prologue";
  if (month <= 2) return "act1-espionage";
  if (month <= 4) return "medusa-dawn";
  if (month <= 9) return "act2-paranoia";
  if (month <= 11) return "act3-schism";
  return "december-crisis";
}

function defaultDirection(speaker: CharacterId, pose?: PoseId): string {
  if (speaker === "coop") {
    if (pose === "grim") {
      return "cold deadpan clipped bureaucratic steel, quiet firm authority, brisk tempo; pronounce 'Sabik' as 'SAH-bik'";
    }
    if (pose === "warm") {
      return "brisk gravelly mentor energy, dry conspiratorial warmth snapping quickly with sharp consonants, zero slow drawl; pronounce 'Sabik' as 'SAH-bik'";
    }
    return "fast rapid-fire staccato newsroom-editor bark, clipped hard consonants, energetic gravelly desk-chief projection, zero slow drawl; pronounce 'Sabik' as 'SAH-bik'";
  }
  if (speaker === "morris") {
    if (pose === "stern") {
      return "icy clipped executive command, brisk rapid precision, sharp dry finality, zero drawn-out pauses; pronounce 'Sabik' as 'SAH-bik'";
    }
    if (pose === "impressed") {
      return "brisk composed executive poise with crisp measured approval and razor-dry restraint, zero heavy pauses; pronounce 'Sabik' as 'SAH-bik'";
    }
    return "cool clinical brisk Mid-Atlantic diction, concise surgical delivery, never dragging a syllable; pronounce 'Sabik' as 'SAH-bik'";
  }
  if (speaker === "sabik") {
    if (pose === "intense") {
      return "taut ragged urgent close-mic rasp, coiled fierce confrontation, punchy clauses with raw haunted edge; pronounce 'Coda' as 'KOH-dah'";
    }
    if (pose === "bitter") {
      return "dry raspy winter-frayed sardonic wit, tight urgent clauses, bitter lucid resolve; pronounce 'Coda' as 'KOH-dah'";
    }
    return "low urgent close-mic whisper-rasp from the shadows, wired sardonic bite, brisk focused warning; pronounce 'Coda' as 'KOH-dah'";
  }
  return "crisp brisk 1962 magnetic-tape archival briefing at steady broadcast cadence, clear articulation, zero long pauses; pronounce 'Sabik' as 'SAH-bik' and 'Coda' as 'KOH-dah'";
}

const LEGACY_OVERRIDES: Record<string, BeatOverride> = {
  "legacy/00-01": {
    speaker: "coop",
    pose: "commanding",
    pacing: "setpiece",
    moodHint: "prologue",
    locationLabel: "LANGLEY · DESK FOUR",
  },
  "legacy/00-05": {
    speaker: "coop",
    pose: "warm",
    pacing: "beat",
    moodHint: "prologue",
    locationLabel: "LANGLEY · COOP'S NOTES",
    line: "Oh yeah, one more thing. I've seen a lot of field agents get overwhelmed out there, so I put together a couple of notes — just somethin' to keep you on task. Folks 'round here poke fun at Coop's notes, but trust me: track MEDUSA, and figure out if Sabik can be trusted.",
  },
  "legacy/01-01": {
    speaker: "coop",
    pose: "warm",
    pacing: "showstopper",
    moodHint: "act1-espionage",
    locationLabel: "LANGLEY · PASSPORT FORGE",
  },
  "legacy/01-02": {
    speaker: "coop",
    pose: "commanding",
    pacing: "beat",
    moodHint: "act1-espionage",
    locationLabel: "LANGLEY · DESK FOUR",
  },
  "legacy/01-05": {
    speaker: "coop",
    pose: "warm",
    pacing: "beat",
    moodHint: "act1-espionage",
    locationLabel: "LANGLEY · PERSONNEL FILE",
  },
  "legacy/02-01": {
    speaker: "coop",
    pose: "commanding",
    pacing: "setpiece",
    moodHint: "act1-espionage",
    locationLabel: "LANGLEY · DESK FOUR",
  },
  "legacy/03-01": {
    speaker: "coop",
    pose: "commanding",
    pacing: "setpiece",
    moodHint: "medusa-dawn",
    locationLabel: "LANGLEY · BOX 0001",
  },
  "legacy/03-04": {
    speaker: "coop",
    pose: "warm",
    pacing: "routine",
    moodHint: "medusa-dawn",
    locationLabel: "LANGLEY · PERSONNEL FILE",
  },
  "legacy/03-05": {
    speaker: "coop",
    pose: "warm",
    pacing: "routine",
    moodHint: "medusa-dawn",
    locationLabel: "LANGLEY · PERSONNEL FILE",
  },
  "legacy/03-07": {
    speaker: "coop",
    pose: "warm",
    pacing: "setpiece",
    moodHint: "medusa-dawn",
    locationLabel: "LANGLEY · OFF THE BOOKS",
  },
  "legacy/04-01": {
    speaker: "coop",
    pose: "commanding",
    pacing: "beat",
    moodHint: "medusa-dawn",
    locationLabel: "LANGLEY · INTELLIGENCE DESK",
  },
  "legacy/04-02": {
    speaker: "coop",
    pose: "commanding",
    pacing: "showstopper",
    moodHint: "medusa-dawn",
    locationLabel: "LANGLEY · BOX 0007",
  },
  "legacy/04-03": {
    speaker: "coop",
    pose: "grim",
    pacing: "setpiece",
    moodHint: "medusa-dawn",
    locationLabel: "LANGLEY · BIO-ALERT",
  },
  "legacy/05-01": {
    speaker: "morris",
    pose: "stern",
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "LANGLEY · CHANGE OF COMMAND",
  },
  "legacy/05-02": {
    speaker: "morris",
    pose: "stern",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · DIRECTORATE",
  },
  "legacy/05-06": {
    speaker: "morris",
    pose: "clinical",
    pacing: "beat",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · RESEARCH DIVISION",
  },
  "legacy/05-07": {
    speaker: "morris",
    pose: "clinical",
    pacing: "routine",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · EVALUATION",
    line: "To facilitate your continued development as junior agents, we have additional questions for you. Ensure that all members agree upon your responses.",
  },
  "legacy/06-01": {
    speaker: "morris",
    pose: "stern",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · INTERNAL REVIEW",
  },
  "legacy/06-02": {
    speaker: "morris",
    pose: "clinical",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · BOX 0006",
  },
  "legacy/06-06": {
    speaker: "morris",
    pose: "clinical",
    pacing: "routine",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · EVALUATION",
  },
  "legacy/07-01": {
    speaker: "morris",
    pose: "clinical",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · BOX 0008",
  },
  "legacy/07-05": {
    speaker: "morris",
    pose: "clinical",
    pacing: "routine",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · EVALUATION",
  },
  "legacy/08-01": {
    speaker: "morris",
    pose: "stern",
    pacing: "showstopper",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · BOX 0002",
  },
  "legacy/08-10": {
    speaker: "morris",
    pose: "clinical",
    pacing: "beat",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · DEPLOYMENT REPORT",
  },
  "legacy/09-01": {
    speaker: "morris",
    pose: "stern",
    pacing: "showstopper",
    moodHint: "act2-paranoia",
    locationLabel: "LAKE BAIKAL · BOX 0003",
  },
  "legacy/09-02": {
    speaker: "morris",
    pose: "clinical",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · FINAL TRIALS",
  },
  "legacy/09-09": {
    speaker: "morris",
    pose: "impressed",
    pacing: "beat",
    moodHint: "act2-paranoia",
    locationLabel: "LANGLEY · PROBATION REVIEW",
  },
  "legacy/10-01": {
    speaker: "morris",
    pose: "stern",
    pacing: "setpiece",
    moodHint: "act3-schism",
    locationLabel: "LANGLEY · CUBAN CRISIS",
  },
  "legacy/10-05": {
    speaker: "morris",
    pose: "impressed",
    pacing: "beat",
    moodHint: "act3-schism",
    locationLabel: "LANGLEY · FINAL EVALUATION",
  },
  "legacy/10-06": {
    speaker: "morris",
    pose: "impressed",
    pacing: "setpiece",
    moodHint: "act3-schism",
    locationLabel: "LANGLEY · PROTOTYPE OPTICS",
  },
  "legacy/11-01": {
    speaker: "sabik",
    pose: "shadowed",
    direction: defaultDirection("sabik", "bitter"),
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "SAFEHOUSE DESK · MIDNIGHT",
    line: "Please meet me. I'd like to talk. Sabik.",
  },
  "legacy/11-02": {
    speaker: "morris",
    pose: "impressed",
    pacing: "showstopper",
    moodHint: "act3-schism",
    locationLabel: "LANGLEY · FULL CLEARANCE",
  },
  "legacy/11-03": {
    speaker: "morris",
    pose: "stern",
    pacing: "setpiece",
    moodHint: "act3-schism",
    locationLabel: "LANGLEY · OPERATION LION'S TOOTH",
    line: "Operation Lion's Tooth — that's the Soviet deployment plan for MEDUSA. A Soviet spy posing as a businessman in Sydney has the details. Find him. Second, infiltrate PEARL Compound and sabotage their manufacturing equipment. Finally, Sabik's allies are abandoning him — find one.",
  },
  "legacy/12-01": {
    speaker: "morris",
    pose: "clinical",
    pacing: "beat",
    moodHint: "december-crisis",
    locationLabel: "LANGLEY · DECEMBER BRIEFING",
  },
  "legacy/12-02": {
    speaker: "morris",
    pose: "stern",
    pacing: "showstopper",
    moodHint: "december-crisis",
    locationLabel: "LANGLEY · ONE CHANCE ONLY",
  },
  "legacy/12-06": {
    speaker: "narrator",
    pacing: "showstopper",
    moodHint: "epilogue",
    locationLabel: "DECEMBER · STAND DOWN",
    line: "December 1962. The operation has concluded. Stand down all field teams — the campaign is over.",
  },
  "legacy/sealed-11-01": {
    speaker: "morris",
    pose: "stern",
    pacing: "showstopper",
    moodHint: "act3-schism",
    locationLabel: "SEALED BOX 0005 · COVER STORY",
  },
  "legacy/sealed-11-02": {
    speaker: "morris",
    pose: "clinical",
    pacing: "setpiece",
    moodHint: "act3-schism",
    locationLabel: "LANGLEY · NOVEMBER BRIEFING",
  },
  "legacy/sealed-11-03": {
    speaker: "sabik",
    pose: "bitter",
    pacing: "beat",
    moodHint: "act3-schism",
    locationLabel: "PEARL INTEL · SABIK",
  },
  "legacy/sealed-11-04": {
    speaker: "sabik",
    pose: "bitter",
    pacing: "beat",
    moodHint: "act3-schism",
    locationLabel: "SYDNEY CONTACT · SABIK",
  },
  "legacy/sealed-11-05": {
    speaker: "sabik",
    pose: "bitter",
    pacing: "showstopper",
    moodHint: "act3-schism",
    locationLabel: "SHADOW BRIEFING · LANGLEY HEIST",
  },
  "legacy/sealed-12-01": {
    speaker: "morris",
    pose: "clinical",
    pacing: "beat",
    moodHint: "december-crisis",
    locationLabel: "LANGLEY · DECEMBER BRIEFING",
  },
  "legacy/sealed-12-02": {
    speaker: "sabik",
    pose: "intense",
    pacing: "showstopper",
    moodHint: "december-crisis",
    locationLabel: "SAN FRANCISCO · SABIK'S PLEA",
    line: "Prioritize MEDUSA and Lion's Tooth, no question — but if you can manage it, I have a favor to ask. John Cooper called off my extraction and let them turn me into a monster, and he's not dead. The CIA has him in protective custody. Bring him to me. I don't want to hurt him — I just need him to see what he did to me.",
  },
  "legacy/sealed-12-03": {
    speaker: "sabik",
    pose: "intense",
    pacing: "beat",
    moodHint: "december-crisis",
    locationLabel: "PEARL INTEL · LABORATORY",
  },
  "legacy/sealed-12-06": {
    speaker: "narrator",
    pacing: "showstopper",
    moodHint: "epilogue",
    locationLabel: "DECEMBER · STAND DOWN",
    line: "December 1962. The operation has concluded. It's over.",
  },
};

const DEBRIEF_OVERRIDES: Record<number, BeatOverride> = {
  // John Cooper ("Coop") Debriefs
  143: { speaker: "coop", pose: "warm", pacing: "beat", moodHint: "medusa-dawn", locationLabel: "LANGLEY · EVALUATION" },
  163: { speaker: "coop", pose: "commanding", pacing: "beat", moodHint: "act1-espionage", locationLabel: "LANGLEY · QUARANTINE ORDER" },
  207: { speaker: "coop", pose: "warm", pacing: "beat", moodHint: "medusa-dawn", locationLabel: "LANGLEY · EVALUATION" },
  227: { speaker: "coop", pose: "grim", pacing: "beat", moodHint: "medusa-dawn", locationLabel: "LANGLEY · OVERSIGHT WARNING" },
  228: { speaker: "coop", pose: "warm", pacing: "setpiece", moodHint: "medusa-dawn", locationLabel: "LANGLEY · COOP'S TRUST" },

  // Dr. Helen Morris Debriefs
  108: { speaker: "morris", pose: "stern", pacing: "routine", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · REPRIMAND" },
  109: { speaker: "morris", pose: "clinical", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · ASSESSMENT" },
  110: { speaker: "morris", pose: "stern", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · EVALUATION" },
  116: { speaker: "morris", pose: "clinical", pacing: "routine", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · NOTICE" },
  120: { speaker: "morris", pose: "impressed", pacing: "beat", moodHint: "act3-schism", locationLabel: "DIRECTORATE · CLEARANCE" },
  121: { speaker: "morris", pose: "stern", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "RESEARCH DIVISION · REPORT" },
  122: { speaker: "morris", pose: "clinical", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · EVALUATION" },
  127: { speaker: "morris", pose: "stern", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · EVALUATION" },
  133: { speaker: "morris", pose: "clinical", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · EVALUATION" },
  135: { speaker: "morris", pose: "clinical", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "RESEARCH DIVISION · REPORT" },
  140: { speaker: "morris", pose: "impressed", pacing: "beat", moodHint: "december-crisis", locationLabel: "DIRECTORATE · DEPLOYMENT CONFIRMED" },
  153: { speaker: "morris", pose: "stern", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · EVALUATION" },
  154: { speaker: "morris", pose: "impressed", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "RESEARCH DIVISION · AIRBORNE" },
  177: { speaker: "morris", pose: "stern", pacing: "routine", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · WARNING" },
  189: { speaker: "morris", pose: "stern", pacing: "setpiece", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · REPORT REVIEW" },
  197: { speaker: "morris", pose: "clinical", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · EVALUATION" },
  199: { speaker: "morris", pose: "clinical", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · EVALUATION" },
  200: { speaker: "morris", pose: "impressed", pacing: "setpiece", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · COMMENDATION" },
  209: { speaker: "morris", pose: "clinical", pacing: "routine", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · MEMO" },
  212: { speaker: "morris", pose: "clinical", pacing: "routine", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · DISPATCH" },
  213: { speaker: "morris", pose: "clinical", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "RESEARCH DIVISION · REPORT" },
  220: { speaker: "morris", pose: "stern", pacing: "routine", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · BRIEFING" },
  221: { speaker: "morris", pose: "stern", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "DIRECTORATE · THREAT PROFILE" },
  231: { speaker: "morris", pose: "impressed", pacing: "setpiece", moodHint: "act3-schism", locationLabel: "DIRECTORATE · INTERNAL INQUIRY" },

  // Agent Charles Sabik Debriefs
  119: {
    speaker: "sabik",
    pose: "bitter",
    pacing: "beat",
    moodHint: "act3-schism",
    locationLabel: "DEAD DROP · SABIK",
    line: "I had to make a bit of a mess, but I got the Coda sample myself. I'll have more for you soon. Be ready.",
  },
  123: {
    speaker: "sabik",
    pose: "shadowed",
    direction: defaultDirection("sabik", "intense"),
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "LENINGRAD · SABIK'S HQ",
    line: "You understand now why I can't go back. Your buddy Coop left me for dead, expecting I'd still be on mission. Do you get it now? The CIA isn't any better than the damn Soviets, and you waste your time chasing me instead of fighting MEDUSA! Look — I don't want to keep fighting you. As a sign of good faith, I know where they're making MEDUSA. PEARL Compound. That's where I was held captive.",
  },
  130: {
    speaker: "sabik",
    pose: "intense",
    pacing: "beat",
    moodHint: "act3-schism",
    locationLabel: "DEAD DROP · SABIK",
    line: "I'm trusting you to get the job done. If you can't hack it, you better let me know right now. We can't afford many screw-ups. Consider this a lesson.",
  },
  138: {
    speaker: "sabik",
    pose: "bitter",
    pacing: "setpiece",
    moodHint: "confrontation",
    locationLabel: "SAN FRANCISCO · AFTERMATH",
    line: "Right, so I know that wasn't exactly what I said I'd do. Things got a little raw, but it's done now. You did good, and I owe you one. I'll be in touch.",
  },
  139: {
    speaker: "sabik",
    pose: "intense",
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "NOVEMBER · OFFER DECLINED",
    line: "You... you're just like them. I swear you'll regret this.",
  },
  179: {
    speaker: "sabik",
    pose: "bitter",
    pacing: "setpiece",
    moodHint: "december-crisis",
    locationLabel: "DEAD DROP · VANISHED",
    line: "I have a few other things to take care of, but don't worry. I haven't forgotten about you.",
  },
  181: {
    speaker: "sabik",
    pose: "intense",
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "SAN FRANCISCO · STANDOFF",
    pronounce: (text) => text.replace("me! I was set up!", "me. I WAS SET UP!").replace("they'll betray", "they will betray"),
    line: "You have to listen to me! I was set up! The CIA had Cooper this whole time. They told you I killed him so you wouldn't trust me! They betrayed me — they'll betray you too! Look at me! LOOK WHAT THEY DID TO ME!",
  },
  184: {
    speaker: "sabik",
    pose: "intense",
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "SAN FRANCISCO · RECKONING",
    line: "Coop... I always wondered what I'd say to you if we crossed paths. What you did to me is unforgivable. You know what? It's not enough to see it. You need to really understand! This is Coda. This is what you did to me.",
  },
  210: {
    speaker: "sabik",
    pose: "shadowed",
    pacing: "setpiece",
    moodHint: "act1-espionage",
    locationLabel: "ASIA · UNHEATED BUNKER",
    pronounce: (text) => text.replaceAll("you're", "you are").replace("you won't", "you will not").replace("Not me, not the CIA,", "Not me. Not the CIA."),
    line: "Coop wants me to come in? Heh, I bet he does. Look, you're new to this, so here's some advice: don't trust anyone. Not me, not the CIA, and definitely, definitely not your buddy Coop. If you're smart, you won't even tell them you found me.",
  },
  223: {
    speaker: "sabik",
    pose: "shadowed",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "DEAD DROP · SABIK'S DENIAL",
    line: "Hey, great job messing with my operation. I'm trying to stop MEDUSA here and prevent millions of deaths! So yes, I'll steal bombs from the CIA, and no, I won't lose sleep over collateral damage. Your buddy Coop once said, 'Acceptable, given the time of great need.' By the way, I didn't kill him — Coop probably asked too many questions, or got caught misusing company funds.",
  },
  242: {
    speaker: "sabik",
    pose: "bitter",
    pacing: "showstopper",
    moodHint: "act3-schism",
    locationLabel: "NOVEMBER · NEW ALLIANCE",
    line: "Good... good. I swear you won't regret this. Let's get to work.",
  },

  // High-impact Narrator Showstoppers & Setpieces
  105: { speaker: "narrator", pacing: "showstopper", moodHint: "confrontation", locationLabel: "PEARL · LOADING DOCK" },
  107: { speaker: "narrator", pacing: "showstopper", moodHint: "december-crisis", locationLabel: "PEARL · LABORATORY" },
  144: { speaker: "narrator", pacing: "showstopper", moodHint: "confrontation", locationLabel: "SAN FRANCISCO · RESOLVE" },
  155: { speaker: "narrator", pacing: "showstopper", moodHint: "victory", locationLabel: "OPERATION LION'S TOOTH" },
  158: { speaker: "narrator", pacing: "showstopper", moodHint: "confrontation", locationLabel: "SAN FRANCISCO · RESOLVE" },
  160: { speaker: "narrator", pacing: "setpiece", moodHint: "prologue", locationLabel: "EUROPE · MEDUSA SAMPLE" },
  164: { speaker: "narrator", pacing: "showstopper", moodHint: "confrontation", locationLabel: "SAN FRANCISCO · DE-ESCALATION" },
  180: { speaker: "narrator", pacing: "showstopper", moodHint: "confrontation", locationLabel: "PEARL · MEDICAL WARD" },
  182: {
    speaker: "narrator",
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "PEARL · RECORDS ROOM",
    line: "August 10, 1961. Testing of Chuma Zero, codename Coda. Subject Alpha: Sabik, American. Day 1: violent seizures, slight transparentization of dermis. Day 30, trial 3: cardiac arrest, subject revived and stabilized. Near complete transparentization of dermis, achieving the sufficiently horrific appearance requested by the KGB. Day 40: further trials suspended. Proceed with pathogen retrieved from Lake Baikal for Project MEDUSA.",
  },
  188: { speaker: "narrator", pacing: "setpiece", moodHint: "act3-schism", locationLabel: "INTEL · LION'S TOOTH" },
  226: { speaker: "narrator", pacing: "showstopper", moodHint: "infiltration", locationLabel: "LANGLEY · COLD STORAGE" },
  241: { speaker: "narrator", moodHint: "act3-schism" },
  236: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "ANNUAL REVIEW · EXEMPLARY" },
  237: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "ANNUAL REVIEW · EXCEEDED" },
  238: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "ANNUAL REVIEW · ADEQUATE" },
  239: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "ANNUAL REVIEW · POOR" },
  240: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "ANNUAL REVIEW · MIA" },
  243: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · CONTAINMENT" },
  244: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · FALLOUT" },
  245: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · STALEMATE" },
  246: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · ZODIAC" },
  247: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · FALLOUT" },
  248: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · STALEMATE" },
  249: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · FOUR PLAGUES" },
  250: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · 1963 COLLAPSE" },
  251: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · FOUR PLAGUES" },
  252: { speaker: "narrator", pacing: "showstopper", moodHint: "epilogue", locationLabel: "EPILOGUE · 1963 COLLAPSE" },
};

const OPS_OVERRIDES: Record<number, BeatOverride> = {
  60: { speaker: "narrator", pacing: "beat", moodHint: "act1-espionage", locationLabel: "FIELD REPORT · JANUARY (EDITED)" },
  61: { speaker: "narrator", pacing: "beat", moodHint: "act1-espionage", locationLabel: "FIELD REPORT · JANUARY (FULL)" },
  62: { speaker: "narrator", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "FIELD REPORT · MAY (EDITED)" },
  63: { speaker: "narrator", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "FIELD REPORT · MAY (FULL)" },
  64: { speaker: "narrator", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "FIELD REPORT · AUGUST (EDITED)" },
  65: { speaker: "narrator", pacing: "beat", moodHint: "act2-paranoia", locationLabel: "FIELD REPORT · AUGUST (FULL)" },
  76: {
    speaker: "sabik",
    pose: "bitter",
    pacing: "showstopper",
    moodHint: "confrontation",
    locationLabel: "OPERATIONS 76 · AN OFFER",
    actLabel: "ACT III · NOVEMBER",
    pronounce: (text) => text.replace("This? Just", "This? ... Just").replace("chasing me, I can", "chasing me. I can"),
    line: "This? Just a memento of my time in Soviet hands. Look — I'm not your enemy. We all want to stop MEDUSA, so let's work together. You can stop chasing me, I can get you clear of the bureaucrats, and we can focus on what matters: saving the world. We won't always follow the rules, but we'll get the job done.",
  },
  79: {
    speaker: "narrator",
    pacing: "beat",
    moodHint: "act2-paranoia",
    locationLabel: "FREIGHT BILL · LENINGRAD",
    line: "Original Freight Bill, June 1962. Destination: Leningrad. Charges prepaid. Description of goods: Ragweed spores.",
  },
  81: {
    speaker: "sabik",
    pose: "shadowed",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "OPERATIONS 81 · HELP FROM SABIK",
    pronounce: (text) => text.replace("Very smart — I'm", "Very smart. I'm"),
    line: "My eyes and ears at Langley told me you edited your report. Very smart — I'm glad you're looking after yourselves. I like you, and I like what you're doing. If you need a hand sidestepping the bureaucrats, just let me know. No strings attached.",
  },
};

const BOX_OVERRIDES: Record<string, BeatOverride> = {
  "box/0001": {
    speaker: "coop",
    pose: "warm",
    pacing: "beat",
    moodHint: "medusa-dawn",
    actLabel: "ACT I · MARCH",
    locationLabel: "SAFE DEPOSIT BOX 0001 · THE TRIALS",
    line: "There have been plague flareups in the cities where the MEDUSA trials were held. Hey, y'all were trained as doctors, remember? Time to put that bedside manner to good use and help some victims.",
  },
  "box/0002": {
    speaker: "morris",
    pose: "clinical",
    pacing: "beat",
    moodHint: "act2-paranoia",
    actLabel: "ACT II · AUGUST",
    locationLabel: "SAFE DEPOSIT BOX 0002 · SOVIET ALIASES",
    line: "The Soviet aliases will be necessary to infiltrate locations in Soviet cities. I recommend you practice your Russian.",
  },
  "box/0003": {
    speaker: "morris",
    pose: "stern",
    pacing: "showstopper",
    moodHint: "infiltration",
    actLabel: "ACT II · SEPTEMBER",
    locationLabel: "SAFE DEPOSIT BOX 0003 · PEARL COMPOUND",
    line: "Located at the edge of Lake Baikal, PEARL Compound is the heart and soul of the Soviet efforts to destroy the West. Use your Soviet identity to infiltrate it, but leave no trace of your presence. If they realize we're this close, this reservoir of intelligence will disappear overnight. It will take many months to infiltrate all of PEARL. Take your time, be careful, and leave quickly. Anything you learn will be helpful as we close in on Project MEDUSA.",
  },
  "box/0004": {
    speaker: "morris",
    pose: "stern",
    pacing: "beat",
    moodHint: "act2-paranoia",
    actLabel: "ACT II · MAY",
    locationLabel: "SAFE DEPOSIT BOX 0004 · ON THE RUN",
    line: "Until now, our approach has been one of subtlety. However, new objectives will require active pursuit of individuals who know you are looking for them. Careful planning and coordination will be required to ensure that they do not evade your teams.",
  },
  "box/0006": {
    speaker: "morris",
    pose: "clinical",
    pacing: "beat",
    moodHint: "act2-paranoia",
    actLabel: "ACT II · JUNE",
    locationLabel: "SAFE DEPOSIT BOX 0006 · INFILTRATION",
    line: "Delicate infiltration work holds the highest level of operational security; you will need to resolve these objectives personally, without the support of a team.",
  },
  "box/0007": {
    speaker: "coop",
    pose: "warm",
    pacing: "setpiece",
    moodHint: "medusa-dawn",
    actLabel: "ACT I · APRIL",
    locationLabel: "SAFE DEPOSIT BOX 0007 · SECOND ALIAS",
    line: "We got you some new aliases. Congratulations, you've just been hired by an international construction and renovation firm. Shame though; I hear they pay next to nothin'.",
  },
  "box/0008": {
    speaker: "morris",
    pose: "clinical",
    pacing: "beat",
    moodHint: "act2-paranoia",
    actLabel: "ACT II · JULY",
    locationLabel: "SAFE DEPOSIT BOX 0008 · A WATCHFUL SKY",
    line: "The satellites above will observe your movements; your aliases could be compromised if you are not cautious.",
  },
};

const DOOR_OVERRIDES: Record<string, BeatOverride> = {
  "door/14": {
    speaker: "narrator",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "SAFEHOUSE DOORSTEP · BRIEFCASE",
    line: "You hear a knock at the door. You rush to open it, but there's no one there. Staring at you is a single black briefcase marked with the New Zealand flag. What do you do?",
  },
  "door/19": {
    speaker: "narrator",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "SAFEHOUSE · BRIEFCASE OPENED",
    line: "You open the briefcase. Inside you find stacks of New Zealand pounds and a bag of valuable opals — enough off-the-books funding for six extra budgetary units after this mission.",
  },
  "door/24": {
    speaker: "narrator",
    pacing: "setpiece",
    moodHint: "act2-paranoia",
    locationLabel: "SAFEHOUSE · BRIEFCASE DETONATED",
    line: "You blow up the briefcase. In the wreckage of the case, you find smoldering currency and electronic surveillance equipment. It seems the case was bugged.",
  },
};

const CAMPAIGN_INTRO_LINES: readonly (SpeakerPose & {
  id: string;
  text: string;
  direction: string;
  pronounce?: (text: string) => string;
})[] = [
  {
    id: "campaign-intro-0",
    speaker: "narrator",
    text: [
      "December, 1961.",
      "An unremarkable job description: \"Graduating medical students needed for government program.\" You quickly discovered that \"government program\" meant the CIA. They believed it easier to teach a doctor how to be a spy than the other way around, and you were quickly swept into months of training at \"Camp Swampy.\"",
      "Meanwhile, a fanatical research group within the Soviet Union has been developing bioweapons in a bid to end the Cold War and destroy the West. Having failed to weaponize their C0dA virus project, they recently made a breakthrough with a different pathogen they call MEDUSA.",
      "Your training has ended, and it is time to take the field.",
    ].join("\n\n"),
    direction: defaultDirection("narrator"),
    pronounce: (text) => cleanSpokenText(text),
  },
  {
    id: "campaign-intro-1",
    speaker: "coop",
    pose: "warm",
    text: "Welcome agents, glad to see you made it through Swampy. I'm your Collection Management Officer: your handler, basically. John Cooper's the name, but you can call me 'Coop.' There's a lot to talk about, so I'm gonna dive right in.",
    direction:
      "brisk gravelly mentor energy, welcoming dry conspiratorial warmth snapping quickly with sharp consonants, upbeat desk-chief introduction, zero slow drawl",
  },
  {
    id: "campaign-intro-2",
    speaker: "coop",
    pose: "commanding",
    text: [
      "Analytics are telling us that the Reds are cookin' up something big: a top-secret plague they call 'Project MEDUSA.' Now their research ain't complete yet, but if they manage to weaponize and deploy it, I'm told the death toll could be in the tens of millions.",
      "I get it; we're droppin' you in the deep end, but your medical training gives you the edge here, and this is what we call a time of great need. Gather intel on the MEDUSA plague: samples, research notes, whatever you can find. We gotta know what it does, where they're makin' it, and how they plan to spread it.",
    ].join("\n\n"),
    direction:
      "fast rapid-fire staccato newsroom-editor bark, urgent commanding gravelly desk-chief authority, clipped hard consonants, zero slow drawl",
    pronounce: (text) => cleanSpokenText(text),
  },
  {
    id: "campaign-intro-3",
    speaker: "coop",
    pose: "grim",
    text: "Got a related job as well: locate Agent Charles Sabik, one of our best. The Reds caught him in Siberia last year, and sadly we could not extract him. Good news is he managed to get loose, but he hasn't made contact yet. We gotta find out: did he escape, or did they let him go? Is he workin' for the Reds now? Did he learn anything about MEDUSA while he was inside? Find him, talk to him, and bring him home if you can. Just be careful; he's ruthless, smart as hell, and twice as dangerous.",
    direction:
      "brisk sober gravelly desk-chief warning, serious urgent cadence with a brief quiet dip on 'sadly we could not extract him' before snapping sharp and intense on 'ruthless, smart as hell, and twice as dangerous', zero slow drawl; pronounce 'Sabik' as 'SAH-bik'",
  },
  {
    id: "campaign-intro-4",
    speaker: "coop",
    pose: "warm",
    text: [
      "Last thing I have is a bit of fair warning. The CIA is a peerless organization dedicated to the defense of this country, but a well-oiled machine it is not. There's procedures, committees, meetings, approvals, and a helluva lot of paperwork, especially for junior agents like yourselves.",
      "All that said, don't worry too much about the red tape; your buddy Coop will keep the worst of it off your back. You focus on MEDUSA and Sabik. No problem for Swampy's top of '61, am I right?",
    ].join("\n\n"),
    direction:
      "brisk gravelly mentor energy, sardonic dry amusement about CIA red tape warming into hearty conspiratorial confidence on 'your buddy Coop' and an upbeat snappy punch on 'Swampy's top of 61, am I right?', zero slow drawl; pronounce 'Sabik' as 'SAH-bik'",
    pronounce: (text) => cleanSpokenText(text),
  },
];

function buildCampaignPlan(): {
  jobs: SynthesisJob[];
  storyManifest: Record<string, StoryBeatMeta>;
} {
  const jobs: SynthesisJob[] = [];
  const storyManifest: Record<string, StoryBeatMeta> = {};

  function scheduleReading(ref: string, actor: SpeakerPose, text: string, override?: BeatOverride) {
    if (isWrittenReading(ref)) return undefined;
    const id = ref.replace("/", "-");
    const line = override?.pronounce?.(text) ?? text;
    jobs.push({
      id,
      speaker: actor.speaker,
      line: line.replace(/\?{3,}/g, "redacted"),
      direction: override?.direction ?? defaultDirection(actor.speaker, actor.pose),
    });
    return voiceUrlIfExists(id);
  }

  // 1. Canonical cast showcase beats (preserve exact IDs in voices.generated.ts)
  for (const actor of CAST_ROSTER) {
    for (const beat of actor.beats) {
      characterPoseFor(actor, beat.pose, beat.id);
      jobs.push({
        id: beat.id,
        speaker: actor.id,
        line: beat.line,
        direction: beat.direction,
      });
    }
  }

  // 2. Every "story" entry in READING_DISPOSITIONS (and zero "auto-handled" or "decoy" entries)
  const storyRefs = Object.entries(READING_DISPOSITIONS)
    .filter(([, disposition]) => disposition === "story")
    .map(([ref]) => ref)
    .toSorted((a, b) => a.localeCompare(b));

  for (const ref of storyRefs) {
    if (ref.startsWith("legacy/")) {
      const card = pack.legacyArchive[ref];
      if (!card) throw new Error(`Story disposition "${ref}" missing from pack.legacyArchive`);
      const override = LEGACY_OVERRIDES[ref];
      const rawFlavor = (card.backFlavor || card.frontFlavor || "").trim();
      const line = cleanSpokenText(override?.line ?? rawFlavor);
      if (!line) throw new Error(`Story legacy ref "${ref}" has empty dialogue`);

      const month = monthFromLegacyId(ref);
      const speakerPose = speakerPoseOf(override, { speaker: month <= 4 ? "coop" : "morris" });
      const pacing: BeatPacing = override?.pacing ?? "beat";
      const moodHint: AudioPeriod = override?.moodHint ?? moodForMonth(month);
      const actLabel = override?.actLabel ?? actLabelForMonth(month);
      const locationLabel = override?.locationLabel ?? `LEGACY · ${card.code}`;

      const voiceUrl = scheduleReading(ref, speakerPose, line, override);

      if (ref === "legacy/12-02" || ref === "legacy/sealed-12-02") {
        const morrisId = `${ref.replace("/", "-")}-morris`;
        const morrisLine = cleanSpokenText(card.frontFlavor);
        const morrisVoiceUrl = voiceUrlIfExists(morrisId);
        jobs.push({
          id: morrisId,
          speaker: "morris",
          line: morrisLine,
          direction: defaultDirection("morris", "stern"),
        });
        storyManifest[ref] = {
          ref,
          ...speakerPose,
          pacing,
          ...(voiceUrl ? { voiceUrl } : {}),
          moodHint,
          locationLabel,
          actLabel,
          dialogue: [
            { speaker: "morris", pose: "stern", text: morrisLine, ...(morrisVoiceUrl ? { voiceUrl: morrisVoiceUrl } : {}) },
            { ...speakerPose, text: line, ...(voiceUrl ? { voiceUrl } : {}) },
          ],
        };
      } else {
        storyManifest[ref] = {
          ref,
          ...speakerPose,
          pacing,
          ...(voiceUrl ? { voiceUrl } : {}),
          moodHint,
          locationLabel,
          actLabel,
          dialogue: [{ ...speakerPose, text: line, ...(voiceUrl ? { voiceUrl } : {}) }],
        };
      }
      continue;
    }

    if (ref.startsWith("debrief/")) {
      const num = Number(ref.slice("debrief/".length));
      const entry = pack.debriefArchive[num];
      if (!entry) throw new Error(`Story disposition "${ref}" missing from pack.debriefArchive`);
      const override = DEBRIEF_OVERRIDES[num];
      const speakerPose = speakerPoseOf(override, { speaker: "narrator" });
      const pacing: BeatPacing =
        override?.pacing ?? (entry.flavor.length > 260 ? "setpiece" : entry.flavor.length > 130 ? "beat" : "routine");
      const moodHint: AudioPeriod =
        override?.moodHint ??
        (num >= 236 && num <= 252 ? "epilogue" : num >= 180 && num <= 184 ? "confrontation" : "act2-paranoia");
      const locationLabel = override?.locationLabel ?? `DEBRIEF BOOK · D${num}`;
      const line = cleanSpokenText(debriefErrata(ref, override?.line ?? entry.flavor));
      if (!line) throw new Error(`Story debrief ref "${ref}" has empty dialogue`);

      const voiceUrl = scheduleReading(ref, speakerPose, line, override);

      if (num === 123) {
        const coopLine = CAST_BY_ID.coop.beats.find((b) => b.id === "coop-d123")!.line;
        const coopVoiceUrl = voiceUrlIfExists("coop-d123");
        storyManifest[ref] = {
          ref,
          ...speakerPose,
          pacing,
          ...(voiceUrl ? { voiceUrl } : {}),
          moodHint: "confrontation",
          locationLabel,
          actLabel: "ACT II · AUGUST",
          dialogue: [
            { speaker: "coop", pose: "grim", text: coopLine, ...(coopVoiceUrl ? { voiceUrl: coopVoiceUrl } : {}) },
            { ...speakerPose, text: line, ...(voiceUrl ? { voiceUrl } : {}) },
          ],
        };
      } else {
        storyManifest[ref] = {
          ref,
          ...speakerPose,
          pacing,
          ...(voiceUrl ? { voiceUrl } : {}),
          moodHint,
          locationLabel,
          dialogue: [{ ...speakerPose, text: line, ...(voiceUrl ? { voiceUrl } : {}) }],
        };
      }
      continue;
    }

    if (ref.startsWith("operations/")) {
      const num = Number(ref.slice("operations/".length));
      const entry = pack.operationsArchive[num];
      if (!entry) throw new Error(`Story disposition "${ref}" missing from pack.operationsArchive`);
      const override = OPS_OVERRIDES[num];
      if (!override) throw new Error(`Story operations ref "${ref}" missing OPS_OVERRIDES entry`);
      const speakerPose = speakerPoseOf(override, { speaker: "narrator" });
      const pacing = override.pacing ?? "beat";
      const moodHint = override.moodHint ?? "act2-paranoia";
      const locationLabel = override.locationLabel ?? `OPERATIONS · ${num}`;
      const line = cleanSpokenText(override.line ?? entry.flavor ?? entry.text);
      if (!line) throw new Error(`Story operations ref "${ref}" has empty dialogue`);

      const voiceUrl = scheduleReading(ref, speakerPose, line, override);

      storyManifest[ref] = {
        ref,
        ...speakerPose,
        pacing,
        ...(voiceUrl ? { voiceUrl } : {}),
        moodHint,
        locationLabel,
        ...(override.actLabel ? { actLabel: override.actLabel } : {}),
        dialogue: [{ ...speakerPose, text: line, ...(voiceUrl ? { voiceUrl } : {}) }],
      };
      continue;
    }

    if (ref.startsWith("box/")) {
      const boxId = ref.slice("box/".length);
      if (!(boxId in pack.boxArchive)) throw new Error(`Story disposition "${ref}" missing from pack.boxArchive`);
      const override = BOX_OVERRIDES[ref];
      if (!override?.line) throw new Error(`Story box ref "${ref}" missing BOX_OVERRIDES entry`);
      const speakerPose = speakerPoseOf(override, { speaker: "narrator" });
      const line = cleanSpokenText(override.line);

      const voiceUrl = scheduleReading(ref, speakerPose, line, override);

      storyManifest[ref] = {
        ref,
        ...speakerPose,
        pacing: override.pacing ?? "beat",
        ...(voiceUrl ? { voiceUrl } : {}),
        moodHint: override.moodHint ?? "act2-paranoia",
        locationLabel: override.locationLabel ?? `SAFE DEPOSIT BOX ${boxId}`,
        ...(override.actLabel ? { actLabel: override.actLabel } : {}),
        dialogue: [{ ...speakerPose, text: line, ...(voiceUrl ? { voiceUrl } : {}) }],
      };
      continue;
    }

    if (ref.startsWith("door/")) {
      const doorId = ref.slice("door/".length);
      if (!(doorId in pack.doorArchive)) throw new Error(`Story disposition "${ref}" missing from pack.doorArchive`);
      const override = DOOR_OVERRIDES[ref];
      if (!override?.line) throw new Error(`Story door ref "${ref}" missing DOOR_OVERRIDES entry`);
      const speakerPose = speakerPoseOf(override, { speaker: "narrator" });
      const line = cleanSpokenText(override.line);

      const voiceUrl = scheduleReading(ref, speakerPose, line, override);

      storyManifest[ref] = {
        ref,
        ...speakerPose,
        pacing: override.pacing ?? "setpiece",
        ...(voiceUrl ? { voiceUrl } : {}),
        moodHint: override.moodHint ?? "act2-paranoia",
        locationLabel: override.locationLabel ?? `DOSSIER DOOR ${doorId}`,
        ...(override.actLabel ? { actLabel: override.actLabel } : {}),
        dialogue: [{ ...speakerPose, text: line, ...(voiceUrl ? { voiceUrl } : {}) }],
      };
      continue;
    }

    if (ref === "campaign/intro") {
      const dialogue = CAMPAIGN_INTRO_LINES.map((entry) => {
        const spokenLine = entry.pronounce?.(entry.text) ?? cleanSpokenText(entry.text);
        jobs.push({
          id: entry.id,
          speaker: entry.speaker,
          line: spokenLine,
          direction: entry.direction,
        });
        const voiceUrl = voiceUrlIfExists(entry.id);
        const actor = speakerPoseOf(entry, { speaker: "narrator" });
        return { ...actor, text: entry.text, ...(voiceUrl ? { voiceUrl } : {}) };
      });
      const leadVoice = dialogue[0]?.voiceUrl;
      storyManifest[ref] = {
        ref,
        speaker: "coop",
        pose: "warm",
        pacing: "showstopper",
        ...(leadVoice ? { voiceUrl: leadVoice } : {}),
        moodHint: "prologue",
        locationLabel: "LANGLEY · MISSION BRIEFING",
        actLabel: "PROLOGUE",
        dialogue,
      };
      continue;
    }

    throw new Error(`Unsupported story reading ref "${ref}" in READING_DISPOSITIONS`);
  }

  return { jobs, storyManifest };
}

async function resolveGeminiKey(): Promise<string> {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const fallbackRepo = "/Users/stefan/code/boardgame-pandemic-legacy-season-2";
  if (existsSync(fallbackRepo)) {
    const raw = await $`env-manager --no-local values`.cwd(fallbackRepo).text();
    const parsed = JSON.parse(raw) as Record<string, string | undefined>;
    if (parsed.GEMINI_API_KEY) return parsed.GEMINI_API_KEY.trim();
  }
  throw new Error(`GEMINI_API_KEY not found in environment or env-manager (${fallbackRepo}).`);
}

function loadExistingState(): {
  voices: Record<string, DesignedVoiceEntry>;
  beats: Record<string, VoiceEntry>;
} {
  if (!existsSync(VOICE_MANIFEST_PATH)) return { voices: {}, beats: {} };
  const text = readFileSync(VOICE_MANIFEST_PATH, "utf8");
  const vMatch = /export const designedVoices: Record<string, DesignedVoiceEntry> = (\{[\s\S]*?\});/.exec(text);
  const bMatch = /export const voiceManifest: Record<string, VoiceEntry> = (\{[\s\S]*\});/.exec(text);
  const parse = <T>(raw: string | undefined): Record<string, T> => {
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, T>;
    } catch {
      return {};
    }
  };
  return { voices: parse<DesignedVoiceEntry>(vMatch?.[1]), beats: parse<VoiceEntry>(bMatch?.[1]) };
}

function writeVoiceManifest(voices: Record<string, DesignedVoiceEntry>, beats: Record<string, VoiceEntry>) {
  const sortedVoices = Object.fromEntries(Object.entries(voices).toSorted(([a], [b]) => a.localeCompare(b)));
  const sortedBeats = Object.fromEntries(Object.entries(beats).toSorted(([a], [b]) => a.localeCompare(b)));
  const body = `// Generated by scripts/gen-voices.ts using Google Gemini 3.8 Flash TTS + Voice Design. Do not edit by hand.
export type DesignedVoiceEntry = {
  voiceId: string;
  displayName: string;
  designHash: string;
};

export type VoiceEntry = {
  src: string;
  speaker: string;
  voiceId: string;
  hash: string;
  bytes: number;
};

export const designedVoices: Record<string, DesignedVoiceEntry> = ${JSON.stringify(sortedVoices, null, 2)};

export const voiceManifest: Record<string, VoiceEntry> = ${JSON.stringify(sortedBeats, null, 2)};
`;
  writeFileSync(VOICE_MANIFEST_PATH, body, "utf8");
}

const PHYSICAL_SETUP_LEAK_RE =
  /\[FRONT\]|\[BACK\]|separate the .* cards|shuffle .* back into|place .* facedown|face\s+down|flip this card|draw the next \d+ cards|without looking at them|tear up this card|destroy this card|place .* sticker|write .* on the|stick onto/i;

const BUREAUCRATIC_YEAR_KICKER_RE = /(?:·\s*1962|\b1962\s*·|\bCIA\s*·\s*1962\b)/i;

function validateStoryManifest(manifest: Record<string, StoryBeatMeta>): void {
  const issues: string[] = [];
  for (const [ref, beat] of Object.entries(manifest)) {
    characterPoseFor(CAST_BY_ID[beat.speaker], beat.pose, ref);
    if (beat.dialogue.length === 0) issues.push(`${ref}: empty dialogue`);
    for (const label of [beat.actLabel, beat.locationLabel]) {
      if (label && BUREAUCRATIC_YEAR_KICKER_RE.test(label)) {
        issues.push(`${ref}: bureaucratic year kicker "${label}"`);
      }
    }
    for (const line of beat.dialogue) {
      characterPoseFor(CAST_BY_ID[line.speaker], line.pose, ref);
      if (!line.text.trim()) issues.push(`${ref}: blank dialogue line`);
      if (PHYSICAL_SETUP_LEAK_RE.test(line.text)) {
        issues.push(`${ref}: physical cardboard setup leak in "${line.text}"`);
      }
      const straightQuotes = (line.text.match(/"/g) ?? []).length;
      if (straightQuotes % 2 !== 0 || /"\s+"/.test(line.text)) {
        issues.push(`${ref}: malformed quotes in "${line.text}"`);
      }
    }
  }
  if (issues.length > 0) {
    throw new Error(`Story manifest validation failed (${issues.length} issues):\n  ${issues.join("\n  ")}`);
  }
}

function writeStoryManifest(manifest: Record<string, StoryBeatMeta>) {
  validateStoryManifest(manifest);
  const sorted = Object.fromEntries(Object.entries(manifest).toSorted(([a], [b]) => a.localeCompare(b)));
  const body = `// Generated by scripts/gen-voices.ts from packages/game/src/content/pack.ts + apps/ui/src/lib/story/dispositions.ts.
// Do not edit by hand — re-run ./scripts/gen-voices.ts --manifest-only to regenerate.
import type { StoryBeatMeta } from "./contract.ts";
import { normalizeReadingRef } from "./dispositions.ts";

export const STORY_BEAT_MANIFEST: Record<string, StoryBeatMeta> = ${JSON.stringify(sorted, null, 2)};

export function getStoryBeat(ref: string): StoryBeatMeta {
  const normalized = normalizeReadingRef(ref);
  const direct = STORY_BEAT_MANIFEST[normalized];
  if (!direct || !Object.hasOwn(STORY_BEAT_MANIFEST, normalized)) {
    throw new Error(\`Missing story beat for ref "\${ref}" (normalized: "\${normalized}")\`);
  }
  return direct;
}
`;
  mkdirSync(dirname(STORY_MANIFEST_PATH), { recursive: true });
  writeFileSync(STORY_MANIFEST_PATH, body, "utf8");
}

function voiceDesignHash(actor: CastMember): string {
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
      }),
    )
    .digest("hex")
    .slice(0, 16);
}

function beatStyleInstruction(actor: CastMember, direction: string): string {
  const parts = [actor.voiceBrief.defaultDelivery, direction];
  if (actor.voiceBrief.radioEffect) {
    parts.push("official 1962 archival magnetic-tape briefing");
  } else {
    parts.push("vivid expressive 1962 dramatic dialogue, strong human dynamics, never flat");
  }
  return parts.join("; ");
}

function beatHash(voiceId: string, actor: CastMember, job: SynthesisJob): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        model: TTS_MODEL,
        voiceId,
        filterVersion: ENCODE_FILTER_VERSION,
        radioEffect: Boolean(actor.voiceBrief.radioEffect),
        styleInstruction: beatStyleInstruction(actor, job.direction),
        text: job.line,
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

async function ensureDesignedVoices(
  ai: GoogleGenAI,
  voices: Record<string, DesignedVoiceEntry>,
  neededSpeakers: Set<CharacterId>,
  redesign: boolean,
): Promise<void> {
  for (const actor of CAST_ROSTER) {
    if (!neededSpeakers.has(actor.id)) continue;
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

async function synthesizeJob(
  ai: GoogleGenAI,
  voiceId: string,
  actor: CastMember,
  job: SynthesisJob,
  attempt = 1,
): Promise<Uint8Array> {
  const styleInstruction = beatStyleInstruction(actor, job.direction);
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

if (import.meta.main) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const redesign = args.includes("--redesign");
  const manifestOnly = args.includes("--manifest-only");
  const onlyIdx = args.indexOf("--only");
  const onlyId = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
  if (onlyIdx >= 0 && (!onlyId || onlyId.startsWith("-"))) throw new Error("--only requires a beat id");

  const { jobs: allJobs, storyManifest } = buildCampaignPlan();
  validateStoryManifest(storyManifest);
  const jobs = onlyId ? allJobs.filter((j) => j.id === onlyId) : allJobs;
  if (!jobs.length) throw new Error(onlyId ? `No beat found with id "${onlyId}"` : "No voice jobs found");

  if (dryRun) {
    const bySpeaker = jobs.reduce<Record<string, number>>((acc, j) => {
      acc[j.speaker] = (acc[j.speaker] ?? 0) + 1;
      return acc;
    }, {});
    console.log(`Google Gemini 3.8 TTS + Voice Design (${TTS_MODEL}): ${jobs.length} beats selected`, bySpeaker);
    process.exit(0);
  }

  if (manifestOnly) {
    writeStoryManifest(storyManifest);
    console.log(`Wrote story manifest (${Object.keys(storyManifest).length} beats) -> ${STORY_MANIFEST_PATH}`);
    process.exit(0);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const state = loadExistingState();
  const apiKey = await resolveGeminiKey();
  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const neededSpeakers = new Set(jobs.map((j) => j.speaker));

  console.log(`Step 1: Designing / verifying ${neededSpeakers.size} custom 1962 voices on ${TTS_MODEL}...`);
  await ensureDesignedVoices(ai, state.voices, neededSpeakers, redesign);
  writeVoiceManifest(state.voices, state.beats);

  const pending: SynthesisJob[] = [];
  let cachedCount = 0;
  for (const job of jobs) {
    const actor = CAST_BY_ID[job.speaker];
    const voiceId = state.voices[job.speaker]!.voiceId;
    const hash = beatHash(voiceId, actor, job);
    const file = resolve(OUT_DIR, `${job.id}.mp3`);
    const existing = state.beats[job.id];
    if (!force && existing && existing.hash === hash && existsSync(file) && statSync(file).size > 512) {
      cachedCount++;
    } else {
      pending.push(job);
    }
  }

  console.log(`Step 2: Synthesizing (${TTS_MODEL}): ${jobs.length} selected | ${cachedCount} cached | ${pending.length} to generate`);

  const started = Date.now();
  let completed = 0;
  let cursor = 0;
  let firstError: Error | null = null;

  async function worker() {
    while (cursor < pending.length && !firstError) {
      const job = pending[cursor++]!;
      const actor = CAST_BY_ID[job.speaker];
      const voiceId = state.voices[job.speaker]!.voiceId;
      const hash = beatHash(voiceId, actor, job);
      const file = resolve(OUT_DIR, `${job.id}.mp3`);
      try {
        const bytes = await synthesizeJob(ai, voiceId, actor, job);
        writeFileSync(file, bytes);
        state.beats[job.id] = {
          src: `/voices/${job.id}.mp3`,
          speaker: job.speaker,
          voiceId,
          hash,
          bytes: bytes.byteLength,
        };
        completed++;
        if (completed % 10 === 0 || completed === pending.length) {
          writeVoiceManifest(state.voices, state.beats);
        }
        console.log(`[${completed}/${pending.length}] ${job.id} (${job.speaker}) -> ${(bytes.byteLength / 1024).toFixed(1)} KB`);
      } catch (err) {
        firstError = err instanceof Error ? err : new Error(String(err));
        writeVoiceManifest(state.voices, state.beats);
        return;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, pending.length)) }, () => worker()));
  writeVoiceManifest(state.voices, state.beats);
  writeStoryManifest(buildCampaignPlan().storyManifest);

  if (firstError) throw firstError;

  const totalBytes = Object.values(state.beats).reduce((sum, e) => sum + e.bytes, 0);
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `Done in ${elapsed}s: ${Object.keys(state.voices).length} custom voices, ${Object.keys(state.beats).length} voiced MP3s (${(totalBytes / 1024 / 1024).toFixed(2)} MB total).`,
  );
}
