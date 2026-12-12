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

type Entry = readonly [RegExp, Topic, AnySymbolId?];

const rules: readonly Entry[] = [
  [/unrecorded flights?/, "unrecorded"],
  [/commercial flights?/, "flights"],
  [/allied teams?/, "teams", "van-allied"],
  [/neutral teams?/, "teams", "van-neutral"],
  [/soviet teams?/, "teams", "van-soviet"],
  [/allied(?: (?:cities|city|countries))?/, "map", "allied"],
  [/neutral(?: (?:cities|city|countries))?/, "map", "neutral"],
  [/(?:soviet |enemy )?agents?/, "agents"],
  [/teams?/, "teams"],
  [/soviet(?: (?:cities|city|countries))?/, "map", "soviet"],
  [/affiliations?|regions?/, "map"],
  [/safehouses?/, "safehouse"],
  [/surveillance/, "surveillance"],
  [/incidents?(?: tokens?)?/, "incident"],
  [/cover|aliases|alias/, "alias"],
  [/identify (?:a |the )?target cit(?:y|ies)|unknown target cit(?:y|ies)/, "identify"],
  [/acquire targets?|objectives?/, "objectives"],
  [/mop up/, "turn"],
  [/share intel/, "share"],
  [/threat (?:cards?|level|deck)/, "threats"],
  [/escalations?/, "escalation"],
  [/event cards?/, "events"],
];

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

for (const [key, entries] of Object.entries(dialogue)) {
  const [ref, line = "0"] = key.split("#");
  const item = STORY_BEAT_MANIFEST[ref!]?.dialogue[Number(line)];
  if (!item || lineKey(ref!, Number(line)) !== key) throw new Error(`Unknown tutorial line ${key}`);
  mentionsIn(item.text, entries, key);
}
