import { pack } from "@repo/game";
import { CAST_ROSTER, type CharacterId } from "#lib/characters/cast.ts";

export { CARD_ART_MANIFEST, getCardArtUrl } from "./artManifest.generated.ts";
export {
  getReadingDisposition,
  isStoryReading,
  normalizeReadingRef,
  READING_DISPOSITIONS,
  type ReadingDisposition,
} from "./dispositions.ts";
export { STORY_BEAT_MANIFEST, getStoryBeat } from "./storyManifest.generated.ts";

export type StoryMode = "theater" | "debrief" | "reports" | "forks";

export type TheaterBeat = {
  id: string;
  voiceBeatId: string;
  speaker: CharacterId;
  speakerName: string;
  speakerRole: string;
  side: "left" | "right" | "center";
  cutoutUrl?: string;
  partnerCutoutUrl?: string;
  partnerSide?: "left" | "right";
  partnerName?: string;
  month: string;
  act?: string;
  location?: string;
  title: string;
  line: string;
  tone: "amber" | "crimson" | "steel" | "medusa";
  jumpToFork?: "schism" | "standoff";
};

export type TheaterScene = {
  id: string;
  tabLabel: string;
  act: string;
  location: string;
  backdropUrl: string;
  beats: readonly TheaterBeat[];
};

function beatLine(speakerId: CharacterId, beatId: string): string {
  const member = CAST_ROSTER.find((c) => c.id === speakerId);
  if (!member) throw new Error(`Unknown cast speaker "${speakerId}"`);
  const beat = member.beats.find((b) => b.id === beatId);
  if (!beat) throw new Error(`Unknown beat "${beatId}" for speaker "${speakerId}"`);
  return beat.line;
}

export const STORY_THEATER_SCENES: readonly TheaterScene[] = [
  {
    id: "desk-four",
    tabLabel: "I · Desk Four",
    act: "ACT I · PROLOGUE & MARCH",
    location: "LANGLEY · BASEMENT DESK FOUR",
    backdropUrl: "/art/legacy/part1-back.webp",
    beats: [
      {
        id: "prologue-welcome",
        voiceBeatId: "coop-prologue",
        speaker: "coop",
        speakerName: 'John Cooper ("Coop")',
        speakerRole: "CMO · LANGLEY DESK 4",
        side: "left",
        cutoutUrl: "/art/characters/coop-cutout.webp",
        month: "PROLOGUE",
        title: "Welcome to Desk Four",
        line: beatLine("coop", "coop-prologue"),
        tone: "amber",
      },
      {
        id: "march-budget",
        voiceBeatId: "coop-budget",
        speaker: "coop",
        speakerName: 'John Cooper ("Coop")',
        speakerRole: "CMO · LANGLEY DESK 4",
        side: "left",
        cutoutUrl: "/art/characters/coop-warm.webp",
        month: "MARCH",
        title: "Discretionary Budget",
        line: beatLine("coop", "coop-budget"),
        tone: "amber",
      },
    ],
  },
  {
    id: "command",
    tabLabel: "II · Command",
    act: "ACT I → II · MAY",
    location: "LANGLEY · OPERATIONS DIRECTORATE",
    backdropUrl: "/art/legacy/stop-card.webp",
    beats: [
      {
        id: "morris-takeover",
        voiceBeatId: "morris-may",
        speaker: "morris",
        speakerName: "Dr. Helen Morris",
        speakerRole: "DIRECTORATE · COMMAND",
        side: "right",
        cutoutUrl: "/art/characters/morris-stern.webp",
        month: "MAY",
        title: "Change of Command",
        line: beatLine("morris", "morris-may"),
        tone: "crimson",
      },
    ],
  },
  {
    id: "betrayal",
    tabLabel: "III · Betrayal",
    act: "ACT II · JULY – AUGUST",
    location: "SAFEHOUSE CORRIDOR · 1961 ARCHIVE",
    backdropUrl: "/art/legacy/pause-card.webp",
    beats: [
      {
        id: "sabik-dead-drop",
        voiceBeatId: "sabik-hidden",
        speaker: "sabik",
        speakerName: "Agent Charles Sabik",
        speakerRole: "EX-CIA · DEAD-DROP ROGUE",
        side: "right",
        cutoutUrl: "/art/characters/sabik-hidden-cutout.webp",
        partnerCutoutUrl: "/art/characters/coop-cutout.webp",
        partnerSide: "left",
        partnerName: "John Cooper",
        month: "JULY",
        title: "Folded Note Under the Door",
        line: beatLine("sabik", "sabik-hidden"),
        tone: "steel",
      },
      {
        id: "coop-cancelled-extraction",
        voiceBeatId: "coop-d123",
        speaker: "coop",
        speakerName: 'John Cooper ("Coop")',
        speakerRole: "1961 ARCHIVE · D123",
        side: "left",
        cutoutUrl: "/art/characters/coop-grim.webp",
        partnerCutoutUrl: "/art/characters/sabik-hidden-cutout.webp",
        partnerSide: "right",
        partnerName: "Agent Charles Sabik",
        month: "AUGUST",
        title: "Extraction Denied",
        line: beatLine("coop", "coop-d123"),
        tone: "amber",
      },
    ],
  },
  {
    id: "pearl",
    tabLabel: "IV · PEARL",
    act: "ACT II · SEPTEMBER – OCTOBER",
    location: "LAKE BAIKAL · PEARL COMPOUND",
    backdropUrl: "/art/legacy/part2-back.webp",
    beats: [
      {
        id: "pearl-clinical-log",
        voiceBeatId: "narrator-d182",
        speaker: "narrator",
        speakerName: "Station Archive Tape",
        speakerRole: "DEBRIEF BOOK N4245.4 · ENTRY 182",
        side: "center",
        month: "SEPTEMBER",
        title: "PEARL Clinical Log · Subject Alpha",
        line: beatLine("narrator", "narrator-d182"),
        tone: "medusa",
      },
      {
        id: "morris-night-optics",
        voiceBeatId: "morris-oct",
        speaker: "morris",
        speakerName: "Dr. Helen Morris",
        speakerRole: "DIRECTORATE · COMMAND",
        side: "right",
        cutoutUrl: "/art/characters/morris-impressed.webp",
        month: "OCTOBER",
        title: "Infrared Goggles",
        line: beatLine("morris", "morris-oct"),
        tone: "crimson",
      },
    ],
  },
  {
    id: "schism",
    tabLabel: "V · Schism",
    act: "ACT III · NOVEMBER",
    location: "SOVIET BORDER · OPERATIONS 76",
    backdropUrl: "/art/legacy/sealed-0005.webp",
    beats: [
      {
        id: "sabik-unmasking",
        voiceBeatId: "sabik-unmasked",
        speaker: "sabik",
        speakerName: "Agent Charles Sabik",
        speakerRole: "SUBJECT ALPHA · OPS 76",
        side: "right",
        cutoutUrl: "/art/characters/sabik-bitter.webp",
        partnerCutoutUrl: "/art/characters/morris-stern.webp",
        partnerSide: "left",
        partnerName: "Dr. Helen Morris",
        month: "NOVEMBER",
        title: "An Offer",
        line: beatLine("sabik", "sabik-unmasked"),
        tone: "medusa",
        jumpToFork: "schism",
      },
      {
        id: "sabik-standoff",
        voiceBeatId: "sabik-standoff",
        speaker: "sabik",
        speakerName: "Agent Charles Sabik",
        speakerRole: "SAN FRANCISCO · D181",
        side: "right",
        cutoutUrl: "/art/characters/sabik-intense.webp",
        partnerCutoutUrl: "/art/characters/coop-grim.webp",
        partnerSide: "left",
        partnerName: 'John Cooper ("Coop")',
        month: "DECEMBER",
        act: "ACT III · DECEMBER",
        location: "SAN FRANCISCO · DEBRIEF 181",
        title: "Reckoning",
        line: beatLine("sabik", "sabik-standoff"),
        tone: "crimson",
        jumpToFork: "standoff",
      },
    ],
  },
];

export type StoryHighlight = {
  number: number;
  act: "Act I" | "Act II" | "Act III";
  label: string;
  month: string;
  scanPath?: string;
};

export const DEBRIEF_HIGHLIGHTS: readonly StoryHighlight[] = [
  { number: 210, act: "Act I", label: "D210 · Bunker Warning", month: "JANUARY" },
  { number: 123, act: "Act II", label: "D123 · Coop's 1961 Memo", month: "AUGUST", scanPath: "media/original/1899e986649ab2fd7288283a9a4a74b9a14ae7ee.jpg" },
  { number: 182, act: "Act II", label: "D182 · PEARL COdA Log", month: "SEPTEMBER", scanPath: "media/original/78cef06989636e23edd6cfe2d015183c21e52899.jpg" },
  { number: 105, act: "Act II", label: "D105 · Loading Dock", month: "SEPTEMBER" },
  { number: 180, act: "Act III", label: "D180 · No Cure for Anyone", month: "OCTOBER", scanPath: "media/original/317178ebc71d05f231bf28b126f8094049bc8078.jpg" },
  { number: 242, act: "Act III", label: "D242 · Accept Sabik", month: "NOVEMBER" },
  { number: 139, act: "Act III", label: "D139 · Decline Sabik", month: "NOVEMBER" },
  { number: 181, act: "Act III", label: "D181 · Syringe Standoff", month: "DECEMBER", scanPath: "media/original/78cef06989636e23edd6cfe2d015183c21e52899.jpg" },
];

export const ALL_DEBRIEF_NUMBERS: readonly number[] = Object.keys(pack.debriefArchive)
  .map(Number)
  .sort((a, b) => a - b);

export type FieldReportPair = {
  id: "jan" | "may" | "aug";
  month: string;
  opsA: number;
  opsB: number;
  titleA: string;
  titleB: string;
};

export const FIELD_REPORT_PAIRS: readonly FieldReportPair[] = [
  { id: "jan", month: "JANUARY", opsA: 60, opsB: 61, titleA: "Edited Report (Omit Warning)", titleB: "Full Truth (Report Warning)" },
  { id: "may", month: "MAY", opsA: 62, opsB: 63, titleA: "Edited Report (Omit Sabik Denial)", titleB: "Full Truth (Quote Sabik)" },
  { id: "aug", month: "AUGUST", opsA: 64, opsB: 65, titleA: "Edited Report (Hide Coop Memo)", titleB: "Full Truth (Expose Coop)" },
];

export type MoralForkSpec = {
  id: "schism" | "standoff";
  badge: string;
  title: string;
  portraitUrl: string;
  prompt: string;
  optionA: { label: string; outcomeDebrief: number; tag: string };
  optionB: { label: string; outcomeDebrief: number; tag: string };
};

export function debriefEntry(num: number) {
  const entry = pack.debriefArchive[num];
  if (!entry) throw new Error(`Unknown debrief entry ${num}`);
  return entry;
}

export function operationsEntry(num: number) {
  const entry = pack.operationsArchive[num];
  if (!entry) throw new Error(`Unknown operations entry ${num}`);
  return entry;
}

function requiredFlavor(label: string, flavor: string | undefined): string {
  const trimmed = flavor?.trim();
  if (!trimmed) throw new Error(`Missing flavor text for ${label}`);
  return trimmed;
}

export const MORAL_FORKS: readonly MoralForkSpec[] = [
  {
    id: "schism",
    badge: "NOVEMBER · OPERATIONS 76",
    title: "The Great Schism — Sabik's Unmasking & Box 0005",
    portraitUrl: "/art/characters/sabik-bitter.webp",
    prompt: requiredFlavor("operations/76", operationsEntry(76).flavor),
    optionA: { label: "Accept Sabik's Offer (Open Box 0005, Rip CIA Deck)", outcomeDebrief: 242, tag: "SABIK BRANCH" },
    optionB: { label: "Decline Offer (Stay CIA, Crush Box 0005 Unopened)", outcomeDebrief: 139, tag: "CIA BRANCH" },
  },
  {
    id: "standoff",
    badge: "DECEMBER · SAN FRANCISCO · D181",
    title: "Cooper Alive — The COdA Syringe Standoff",
    portraitUrl: "/art/characters/coop-grim.webp",
    prompt: requiredFlavor("debrief/181", debriefEntry(181).flavor),
    optionA: { label: "Forcefully Stop Sabik (Read D144)", outcomeDebrief: 144, tag: "INTERVENE" },
    optionB: { label: "Talk Sabik Down (Read D164)", outcomeDebrief: 164, tag: "DE-ESCALATE" },
  },
];
