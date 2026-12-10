import { pack } from "@repo/game";
import { makeCanvas, paperGrain } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type LegacyBranch = "part-1" | "part-2" | "sealed-0005";
export type LegacySpeaker = "coop" | "morris" | "sabik";

export type PsychFormSpec =
  | { kind: "agree-disagree"; questions: readonly string[] }
  | {
      kind: "tally-03-06";
      rows: readonly { label: string; agreeScore: number; disagreeScore: number }[];
      outcomes: readonly { range: string; min: number; max: number; debrief: number; summary: string }[];
    }
  | { kind: "likert-5"; questions: readonly string[] };

export type LegacyCardView = {
  id: string;
  code: string;
  branch: LegacyBranch;
  monthName: string;
  monthLabel: string;
  artUrl: string;
  marker: "STOP" | "PAUSE" | "continue";
  frontSpeaker: LegacySpeaker;
  backSpeaker: LegacySpeaker;
  front: string;
  back: string;
  edges: readonly { type: string; targetId: string; label: string }[];
  scanPath?: string;
  psychForm?: PsychFormSpec;
  reportOptions?: readonly string[];
  reportTitle?: string;
};

export const LEGACY_SHOWCASE_IDS: readonly { id: string; label: string; branch: LegacyBranch }[] = [
  { id: "legacy/00-01", label: "Prologue · Desk 4", branch: "part-1" },
  { id: "legacy/01-05", label: "January · Psych Eval", branch: "part-1" },
  { id: "legacy/03-06", label: "March · Score Tally", branch: "part-1" },
  { id: "legacy/04-01", label: "April · Field Report", branch: "part-1" },
  { id: "legacy/05-01", label: "May · Dr. Morris", branch: "part-1" },
  { id: "legacy/07-05", label: "July · Evaluation", branch: "part-2" },
  { id: "legacy/08-10", label: "August · MEDUSA", branch: "part-2" },
  { id: "legacy/11-01", label: "November · Sabik", branch: "part-2" },
  { id: "legacy/sealed-11-01", label: "Box 0005 · Sealed", branch: "sealed-0005" },
];

const VERIFIED_SCANS: Record<string, string> = {
  "legacy/00-01": "media/split/6bdabf12abfb-24.webp",
  "legacy/01-05": "media/split/6bdabf12abfb-15.webp",
  "legacy/03-06": "media/split/70bec37606e4-50.webp",
  "legacy/04-01": "media/split/70bec37606e4-46.webp",
  "legacy/05-01": "media/split/70bec37606e4-23.webp",
  "legacy/07-05": "media/split/1aaabc2decc1-48.webp",
  "legacy/08-10": "media/split/1aaabc2decc1-36.webp",
  "legacy/11-01": "media/split/1aaabc2decc1-15.webp",
  "legacy/sealed-11-01": "media/split/0755b549db50-15.webp",
};

const MONTH_NAMES: Record<string, string> = {
  "00": "PROLOGUE",
  "01": "JANUARY",
  "02": "FEBRUARY",
  "03": "MARCH",
  "04": "APRIL",
  "05": "MAY",
  "06": "JUNE",
  "07": "JULY",
  "08": "AUGUST",
  "09": "SEPTEMBER",
  "10": "OCTOBER",
  "11": "NOVEMBER",
  "12": "DECEMBER",
};

// Strictly canonical forms matching printed Season 0 Legacy cards 01-05, 03-06, and 07-05
const PSYCH_FORM_BY_CARD: Record<string, PsychFormSpec> = {
  "legacy/01-05": {
    kind: "agree-disagree",
    questions: [
      "1. We often consider the consequences before we take action.",
      "2. We tend to blame ourselves when something goes wrong.",
      "3. We are willing to manipulate people to get what we want.",
    ],
  },
  "legacy/03-06": {
    kind: "tally-03-06",
    rows: [
      { label: "Question 1 (January)", agreeScore: 1, disagreeScore: 0 },
      { label: "Question 2 (January)", agreeScore: 1, disagreeScore: 0 },
      { label: "Question 3 (January)", agreeScore: 0, disagreeScore: 1 },
      { label: "Question 4 (February)", agreeScore: 0, disagreeScore: 1 },
    ],
    outcomes: [
      { range: "0–2", min: 0, max: 2, debrief: 143, summary: "Read Debrief 143" },
      { range: "3–4", min: 3, max: 4, debrief: 207, summary: "Read Debrief 207" },
      { range: "5–6", min: 5, max: 6, debrief: 228, summary: "Read Debrief 228" },
    ],
  },
  "legacy/07-05": {
    kind: "likert-5",
    questions: [
      "10. In order for us to win, someone else must lose.",
      "11. We believe that [REDACTED] is in our best interest.",
    ],
  },
};

const REPORT_OPTIONS_BY_CARD: Record<string, { title: string; options: readonly string[] }> = {
  "legacy/04-01": {
    title: "TRANSMISSION METHOD",
    options: ["Airborne", "Animal Contact", "Saliva", "Waterborne"],
  },
  "legacy/08-10": {
    title: "MEDUSA DEPLOYMENT IS CONNECTED TO",
    options: ["Jellyfish", "Agent Sabik", "Pollen", "We don't know"],
  },
};

export function deckIdsForBranch(branch: LegacyBranch): readonly string[] {
  if (branch === "sealed-0005") return pack.sealedLegacyOrder;
  const part2Idx = pack.legacyDrawOrder.indexOf("legacy/07-01");
  if (branch === "part-1") return part2Idx > 0 ? pack.legacyDrawOrder.slice(0, part2Idx) : pack.legacyDrawOrder;
  return part2Idx > 0 ? pack.legacyDrawOrder.slice(part2Idx) : pack.legacyDrawOrder;
}

function inferSpeaker(id: string, text: string, monthNum: number, face: "front" | "back"): LegacySpeaker {
  const lower = text.toLowerCase();
  if (id === "legacy/11-01" && face === "back") return "sabik";
  if (lower.includes("— sabik") || lower.includes("you're allied with sabik") || lower.includes("play it cool")) {
    return "sabik";
  }
  if (lower.includes("update from cia") || lower.includes("dr. helen morris") || monthNum >= 5) {
    return "morris";
  }
  return "coop";
}

export function legacyCardArtUrl(branch: LegacyBranch, marker: "STOP" | "PAUSE" | "continue"): string {
  if (marker === "STOP") return "/art/legacy/stop-card.webp";
  if (marker === "PAUSE") return "/art/legacy/pause-card.webp";
  if (branch === "sealed-0005") return "/art/legacy/sealed-0005.webp";
  if (branch === "part-2") return "/art/legacy/part2-back.webp";
  return "/art/legacy/part1-back.webp";
}

function thematicBeatSubtitle(id: string, branch: LegacyBranch, marker: "STOP" | "PAUSE" | "continue"): string {
  const explicit: Record<string, string> = {
    "legacy/00-01": "BRIEFING · DESK 4",
    "legacy/01-05": "PSYCHOLOGICAL EVALUATION",
    "legacy/03-06": "EVALUATION SCORE TALLY",
    "legacy/04-01": "INTELLIGENCE REPORT",
    "legacy/05-01": "CHANGE OF COMMAND",
    "legacy/07-05": "DIRECTORATE EVALUATION",
    "legacy/08-10": "PROJECT MEDUSA REPORT",
    "legacy/11-01": "COVERT DEAD DROP",
    "legacy/sealed-11-01": "SEALED BOX 0005",
  };
  if (explicit[id]) return explicit[id]!;
  if (branch === "sealed-0005") return "SEALED BOX 0005";
  if (marker === "STOP") return "STOP GATE";
  if (marker === "PAUSE") return "MID-MONTH PAUSE";
  return "CAMPAIGN BRIEFING";
}

export function resolveLegacyCard(id: string): LegacyCardView {
  const raw = pack.legacyArchive[id] ?? pack.legacyArchive["legacy/00-01"]!;
  const isSealed = id.startsWith("legacy/sealed-");
  const monthPrefix = raw.code.slice(0, 2);
  const monthNum = Number(monthPrefix);
  const branch: LegacyBranch = isSealed ? "sealed-0005" : monthNum >= 7 ? "part-2" : "part-1";
  const report = REPORT_OPTIONS_BY_CARD[id];
  const monthName = MONTH_NAMES[monthPrefix] ?? "CAMPAIGN";
  const subtitle = thematicBeatSubtitle(id, branch, raw.marker);
  return {
    id,
    code: raw.code,
    branch,
    monthName,
    monthLabel: `${monthName} · ${subtitle}`,
    artUrl: legacyCardArtUrl(branch, raw.marker),
    marker: raw.marker,
    frontSpeaker: inferSpeaker(id, raw.front, monthNum, "front"),
    backSpeaker: inferSpeaker(id, raw.back, monthNum, "back"),
    front: raw.front,
    back: raw.back,
    edges: raw.edges,
    scanPath: VERIFIED_SCANS[id],
    psychForm: PSYCH_FORM_BY_CARD[id],
    reportOptions: report?.options,
    reportTitle: report?.title,
  };
}

function firstCompleteSentences(text: string, maxChars: number): string {
  const clean = text.replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
  const closeQuote = (s: string) => {
    const quotes = (s.match(/"/g) ?? []).length;
    return quotes % 2 === 1 ? `${s}"` : s;
  };
  if (clean.length <= maxChars) return closeQuote(clean);
  const slice = clean.slice(0, maxChars);
  const end = Math.max(slice.lastIndexOf('."'), slice.lastIndexOf('!"'), slice.lastIndexOf('?"'));
  if (end >= 18) return closeQuote(slice.slice(0, end + 2));
  const dot = Math.max(slice.lastIndexOf("."), slice.lastIndexOf("!"), slice.lastIndexOf("?"));
  if (dot >= 18) return closeQuote(slice.slice(0, dot + 1));
  return closeQuote(clean.split(/(?<=[.!?])\s+/)[0] ?? slice);
}

/**
 * Paints an authentic 1962 Season 0 Legacy Deck card front matching the printed scans
 * (diagonal-hatched crimson STOP octagon, ochre PAUSE divider, or olive/blue/crimson Part 1 / 2 / 0005 card).
 */
export function paintLegacyCardFront(palette: Palette, card: LegacyCardView): HTMLCanvasElement {
  const w = 240;
  const h = 336;
  const { canvas, context: paint } = makeCanvas(w, h, 2);

  paint.fillStyle = palette.margin;
  paint.fillRect(0, 0, w, h);
  paperGrain(paint, w, h, card.code.charCodeAt(0) * 17 + card.code.charCodeAt(3), 0.14);

  const pad = 10;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const isStop = card.marker === "STOP";
  const isPause = card.marker === "PAUSE";
  const isSealed = card.branch === "sealed-0005";

  const field = isStop
    ? palette.stamp
    : isPause
      ? palette.warning
      : isSealed
        ? palette.affiliation.soviet.cover
        : card.branch === "part-2"
          ? palette.affiliation.allied.cover
          : palette.affiliation.neutral.cover;

  paint.save();
  paint.beginPath();
  paint.rect(pad, pad, innerW, innerH);
  paint.clip();
  paint.fillStyle = field;
  paint.fillRect(pad, pad, innerW, innerH);

  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.16;
  paint.lineWidth = 2;
  for (let d = -innerH; d < innerW + innerH; d += 8) {
    paint.beginPath();
    paint.moveTo(pad + d, pad);
    paint.lineTo(pad + d - innerH * 0.65, pad + innerH);
    paint.stroke();
  }
  paint.restore();

  if (isStop) {
    const cx = w / 2;
    const cy = h * 0.5;
    const r = 86;
    const cut = 34;
    paint.save();
    paint.beginPath();
    paint.moveTo(cx - r + cut, cy - r);
    paint.lineTo(cx + r - cut, cy - r);
    paint.lineTo(cx + r, cy - r + cut);
    paint.lineTo(cx + r, cy + r - cut);
    paint.lineTo(cx + r - cut, cy + r);
    paint.lineTo(cx - r + cut, cy + r);
    paint.lineTo(cx - r, cy + r - cut);
    paint.lineTo(cx - r, cy - r + cut);
    paint.closePath();
    paint.fillStyle = palette.manila;
    paint.fill();
    paint.lineWidth = 6;
    paint.strokeStyle = palette.ink;
    paint.stroke();

    paint.fillStyle = palette.ink;
    paint.textAlign = "center";
    paint.font = `800 44px ${palette.font.display}`;
    paint.fillText("STOP", cx, cy - 12);
    paint.font = `700 10.5px ${palette.font.ui}`;
    const cue = firstCompleteSentences(card.front.replace(/^STOP\s*/i, ""), 92);
    wrapCenter(paint, cue, cx, cy + 12, 134, 14, 5);
    paint.restore();
  } else {
    paint.fillStyle = palette.manila;
    paint.fillRect(pad + 12, pad + 54, innerW - 24, innerH - 96);
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 3.2;
    paint.strokeRect(pad + 12, pad + 54, innerW - 24, innerH - 96);

    paint.save();
    paint.translate(w / 2, pad + 32);
    paint.rotate(-0.04);
    paint.fillStyle = palette.ink;
    paint.fillRect(-86, -17, 172, 32);
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 1.2;
    paint.strokeRect(-82, -13, 164, 24);
    paint.fillStyle = palette.manila;
    paint.textAlign = "center";
    paint.font = `800 19px ${palette.font.display}`;
    paint.fillText(
      isPause ? "PAUSE" : isSealed ? "BOX 0005 · SEALED" : card.branch === "part-2" ? "PART 2" : "PART 1",
      0,
      6,
    );
    paint.restore();

    paint.fillStyle = palette.ink;
    paint.textAlign = "center";
    paint.font = `800 22px ${palette.font.display}`;
    paint.fillText("LEGACY DECK", w / 2, pad + 94);
    paint.font = `700 10px ${palette.font.typewriter}`;
    paint.fillStyle = palette.inkMuted;
    paint.fillText(card.monthLabel, w / 2, pad + 114);

    paint.fillStyle = palette.ink;
    paint.font = `600 10.5px ${palette.font.ui}`;
    const stripped = card.front.replace(/^(PART [12]|PAUSE|THIS IS THE LEGACY DECK|RIGHT NOW)\s*/gi, "");
    const excerpt = firstCompleteSentences(stripped, 136);
    wrapCenter(paint, excerpt, w / 2, pad + 140, innerW - 44, 14.5, 7);
  }

  return canvas;
}

function wrapCenter(
  paint: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const words = text.split(/\s+/);
  let line = "";
  let y = startY;
  let lines = 0;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (paint.measureText(candidate).width > maxWidth && line) {
      paint.fillText(line, cx, y);
      line = word;
      y += lineHeight;
      lines++;
      if (lines >= maxLines) return;
    } else {
      line = candidate;
    }
  }
  if (line && lines < maxLines) paint.fillText(line, cx, y);
}
