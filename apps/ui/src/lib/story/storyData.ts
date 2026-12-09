import { pack } from "@repo/game";

export type StoryMode = "debrief" | "reports" | "forks";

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

export const MORAL_FORKS: readonly MoralForkSpec[] = [
  {
    id: "schism",
    badge: "NOVEMBER · 11-01 → OPERATIONS 76",
    title: "The Great Schism — Sabik's Unmasking & Box 0005",
    portraitUrl: "/art/characters/sabik-unmasked.webp",
    prompt:
      pack.operationsArchive[76]?.flavor ??
      'Sabik uncovers his translucent, veined face. "Look... I\'m not your enemy. We all want to stop MEDUSA, so let\'s work together."',
    optionA: { label: "Accept Sabik's Offer (Open Box 0005, Rip CIA Deck)", outcomeDebrief: 242, tag: "SABIK BRANCH" },
    optionB: { label: "Decline Offer (Stay CIA, Crush Box 0005 Unopened)", outcomeDebrief: 139, tag: "CIA BRANCH" },
  },
  {
    id: "standoff",
    badge: "DECEMBER · SAN FRANCISCO · D181",
    title: "Cooper Alive — The COdA Syringe Standoff",
    portraitUrl: "/art/characters/coop.webp",
    prompt:
      pack.debriefArchive[181]?.flavor ??
      "Cornered and wounded, Sabik holds a COdA syringe to a drugged John Cooper's neck, screaming that Langley betrayed them all.",
    optionA: { label: "Forcefully Stop Sabik (Read D144)", outcomeDebrief: 144, tag: "INTERVENE" },
    optionB: { label: "Talk Sabik Down (Read D164)", outcomeDebrief: 164, tag: "DE-ESCALATE" },
  },
];

export function debriefEntry(num: number) {
  return pack.debriefArchive[num] ?? pack.debriefArchive[123]!;
}

export function operationsEntry(num: number) {
  return pack.operationsArchive[num] ?? pack.operationsArchive[60]!;
}
