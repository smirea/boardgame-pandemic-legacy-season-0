import { pack } from "@repo/game";
import { rules } from "./vocabulary.ts";
import { normalizeReadingRef } from "#lib/story/dispositions.ts";
import { STORY_BEAT_MANIFEST } from "#lib/story/storyManifest.generated.ts";
import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import { dialogue, type Mention } from "./dialogue.ts";
import { notes, type Topic } from "./topics.ts";

export type Term = {
  topic: Topic;
  symbol: AnySymbolId;
  start: number;
  end: number;
  at?: number;
};

const rulePattern = new RegExp(`\\b(?:${rules.map(([re]) => `(${re.source})`).join("|")})\\b`, "gi");

export function ruleTerms(text: string): Term[] {
  const terms: Term[] = [];
  for (const match of text.matchAll(rulePattern)) {
    const start = match.index;
    const end = start + match[0].length;
    if (/^agent$/i.test(match[0]) && /^\s+(?:Sabik|Cooper|(?:C\.|Charles)\s+Sabik)/i.test(text.slice(end))) continue;
    if (/^(?:agents?|teams?)$/i.test(match[0]) && /\b(?:field|new|cia|fellow|research)\s+$/i.test(text.slice(0, start))) continue;
    const [, topic, symbol] = rules[match.slice(1).findIndex(Boolean)]!;
    terms.push({ start, end, topic, symbol: symbol ?? notes[topic].symbol });
  }
  return terms;
}

function phrasePattern(phrase: string) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll(/['’]/g, "['’]").replaceAll(/\s+/g, "\\s+");
  return new RegExp(`(?<![\\p{L}\\d])${escaped}(?![\\p{L}\\d])`, "giu");
}

export function mentionsIn(text: string, entries: readonly Mention[], source?: string): Term[] {
  const result: Term[] = [];
  for (const { phrase, topic, symbol, occurrence = 1, at } of entries) {
    const matches = [...text.matchAll(phrasePattern(phrase))];
    const match = matches[occurrence - 1];
    if (!match || !phrase.trim()) {
      if (!source) continue;
      throw new Error(`Missing tutorial phrase “${phrase}” (${occurrence}) in ${source}`);
    }
    if (at !== undefined && (!Number.isFinite(at) || at < 0)) throw new Error(`Invalid voice cue for ${phrase}`);
    if (source && match.index < (result.at(-1)?.end ?? 0)) throw new Error(`Tutorial phrases out of order in ${source}`);
    result.push({ start: match.index, end: match.index + match[0].length, topic, symbol: symbol ?? notes[topic].symbol, at });
  }
  result.sort((a, b) => a.start - b.start);
  for (const [i, term] of result.entries()) {
    const prev = result[i - 1];
    if (prev && (prev.end > term.start || (prev.at ?? 0) > (term.at ?? Infinity))) {
      throw new Error(`Overlapping or out-of-order tutorial cues in ${source ?? text}`);
    }
  }
  return result;
}

export function lineKey(ref: string, line: number) {
  return normalizeReadingRef(ref) + (line ? `#${line}` : "");
}

export function passagesFor(text: string, ref: string, reverse: boolean) {
  const [kind, number] = ref.split("/");
  const legacy = pack.legacyArchive[ref];
  const flavor = kind === "debrief" ? pack.debriefArchive[Number(number)]?.flavor :
    kind === "operations" ? pack.operationsArchive[Number(number)]?.flavor :
    reverse ? legacy?.backFlavor : legacy?.frontFlavor;
  if (flavor) {
    if (flavor.includes(text)) return [{ text, quoted: true }];
    const start = text.indexOf(flavor);
    if (start >= 0) return [
      { text: text.slice(0, start), quoted: false },
      { text: flavor, quoted: true },
      { text: text.slice(start + flavor.length), quoted: false },
    ];
  }
  return text.split(/("[^"]*"|“[^”]*”)/g).map((part, i) => ({ text: part, quoted: i % 2 === 1 }));
}

for (const [key, entries] of Object.entries(dialogue)) {
  const [ref, line = "0"] = key.split("#");
  const item = STORY_BEAT_MANIFEST[ref!]?.dialogue[Number(line)];
  if (!item || lineKey(ref!, Number(line)) !== key) throw new Error(`Unknown tutorial line ${key}`);
  if (entries.some(m => !!item.voiceUrl !== (m.at !== undefined)))
    throw new Error(`Tutorial timings must match the recording for ${key}`);
  mentionsIn(item.text, entries, key);
}
