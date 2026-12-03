import type { SpeakerId, StationeryKind } from "../contracts.ts";
import type { CssTokenName } from "../design/tokens.ts";

export type VoiceBrief = {
  displayName: string;
  label: string;
  gender: "male" | "female";
  languageCode: string;
  accent: string;
  age: "young" | "middle" | "older";
  tone: string;
  /** Prompt passed to Gemini 3.8 Voice Design (`ai.voices.create`). */
  designPrompt: string;
  /** Baseline `speechMetadata.style` passed to `gemini-3.8-flash-tts`. */
  defaultDelivery: string;
};

export type CastDef = {
  id: SpeakerId;
  name: string;
  shortName: string;
  title: string;
  monogram: string;
  defaultStationery: StationeryKind;
  portrait: string | null;
  unmaskedPortrait?: string;
  /** Semantic token from `theme.css` used on dark Situation Room surfaces (radio bar, tags). */
  accentToken: CssTokenName;
  /** Semantic token from `theme.css` used on light manila/paper surfaces (stamps, rules). */
  paperAccentToken: CssTokenName;
  callsign: string;
  /** True when the speaker's audio should receive subtle 1962 archive/tape filtering. */
  tapeFiltered: boolean;
  voiceBrief: VoiceBrief;
};

export const CAST: Record<SpeakerId, CastDef> = {
  cooper: {
    id: "cooper",
    name: 'John Cooper ("Coop")',
    shortName: "Coop",
    title: "Case Management Officer · Langley",
    monogram: "JC",
    defaultStationery: "cooper-manila",
    portrait: "/cast/cooper.webp",
    accentToken: "--signal-warning",
    paperAccentToken: "--signal-classified-deep",
    callsign: "LANGLEY // COOP",
    tapeFiltered: false,
    voiceBrief: {
      displayName: "PLS0 · John Cooper",
      label: "Warm Mid-Atlantic Handler",
      gender: "male",
      languageCode: "en-US",
      accent: "Mid-Atlantic-Heartland",
      age: "middle",
      tone: "warm mid-baritone with lived-in Heartland gravel, conversational-brisk mentor energy and pragmatic steel beneath",
      designPrompt:
        "A warm, steady American male intelligence officer in his late 40s with a rich mid-baritone voice and a light, lived-in Heartland gravel. Friendly, practical, unforced Mid-Atlantic conversational rhythm — speaks briskly and naturally like a busy handler briefing rookie agents with coffee in hand before a flight. Sincere paternal warmth with quiet post-war pragmatism underneath; crisp tempo, never slow, never ponderous, never a lazy drawl.",
      defaultDelivery:
        "warm conversational-brisk mid-baritone, friendly practical mentor briefing on the move, lively natural pace, zero drawl",
    },
  },
  morris: {
    id: "morris",
    name: "Dr. Helen Morris",
    shortName: "Dr. Morris",
    title: "Senior Directorate Officer · CIA",
    monogram: "HM",
    defaultStationery: "morris-update",
    portrait: "/cast/morris.webp",
    accentToken: "--signal-espionage",
    paperAccentToken: "--signal-espionage-deep",
    callsign: "DIRECTORATE // MORRIS",
    tapeFiltered: false,
    voiceBrief: {
      displayName: "PLS0 · Dr. Helen Morris",
      label: "Crisp East Coast Alto Director",
      gender: "female",
      languageCode: "en-US",
      accent: "East-Coast-American",
      age: "middle",
      tone: "cool clear alto, precise East Coast academic diction, clipped brisk executive authority and dry wit",
      designPrompt:
        "A sharp, poised East Coast American female scientist and senior intelligence director in her mid-40s with a cool, clear, incisive alto voice. Crisp academic enunciation, zero filler words, clipped brisk tempo that values every second. Controlled institutional authority with razor-dry understated wit; never slow, never melodramatic, never villainous monologuing.",
      defaultDelivery:
        "crisp cool alto, clipped brisk tempo, precise East Coast executive diction, zero filler, composed incisive authority",
    },
  },
  sabik: {
    id: "sabik",
    name: "Agent Charles Sabik",
    shortName: "Sabik",
    title: "Former CIA Field Operative",
    monogram: "CS",
    defaultStationery: "sabik-note",
    portrait: "/cast/sabik-shadow.webp",
    unmaskedPortrait: "/cast/sabik-unmasked.webp",
    accentToken: "--signal-medusa",
    paperAccentToken: "--ink-paper",
    callsign: "UNLISTED // SABIK",
    tapeFiltered: false,
    voiceBrief: {
      displayName: "PLS0 · Agent Charles Sabik",
      label: "Raspy Taut Rogue Operative",
      gender: "male",
      languageCode: "en-US",
      accent: "American",
      age: "middle",
      tone: "raspy taut tenor-baritone, frayed edges, wired urgent cadence and bitter dry intelligence",
      designPrompt:
        "A weathered, high-strung American man in his late 30s with a raspy, taut tenor-baritone voice frayed by trauma and cold. Coiled nervous energy, tight urgent cadence, punchy clipped clauses, bitter gallows wit, and sharp veteran spycraft underneath. Speaks quickly and clearly like a hunted man watching the hallway — intense and direct, never slow, never slurred.",
      defaultDelivery:
        "raspy taut tenor-baritone, tight urgent punchy cadence, frayed coiled intensity with dry bitter wit, clear and brisk",
    },
  },
  narrator: {
    id: "narrator",
    name: "Debrief Book N4245.4",
    shortName: "Debrief",
    title: "Intelligence Archive · 1962",
    monogram: "N4",
    defaultStationery: "debrief-tape",
    portrait: null,
    accentToken: "--signal-blueprint",
    paperAccentToken: "--signal-classified",
    callsign: "ARCHIVE // N4245.4",
    tapeFiltered: true,
    voiceBrief: {
      displayName: "PLS0 · Debrief Archive",
      label: "Crisp 1962 Intelligence Tape Reader",
      gender: "male",
      languageCode: "en-US",
      accent: "Mid-Atlantic-1962",
      age: "middle",
      tone: "clean understated 1962 intelligence-tape neutrality, crisp brisk matter-of-fact precision",
      designPrompt:
        "A crisp, understated 1962 American intelligence archive reader in his late 30s with a clean, neutral mid-range voice and classic mid-century documentary clarity. Brisk, disciplined, matter-of-fact tempo that delivers classified field debriefs cleanly and gets out of the way. Dry institutional precision — never booming, never solemn or ponderous, never slow.",
      defaultDelivery:
        "crisp brisk 1962 intelligence-tape reading, clean neutral mid-range, understated matter-of-fact tempo, zero theatrical drawl",
    },
  },
};

export const CAST_LIST: readonly CastDef[] = [CAST.cooper, CAST.morris, CAST.sabik, CAST.narrator];

export function portraitForSpeaker(speaker: SpeakerId, unmaskedSabik = false): string | null {
  const def = CAST[speaker];
  if (speaker === "sabik" && unmaskedSabik && def.unmaskedPortrait) {
    return def.unmaskedPortrait;
  }
  return def.portrait;
}
