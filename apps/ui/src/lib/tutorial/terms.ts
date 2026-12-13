import { pack, readingForPlayers } from "@repo/game";
import { rules } from "./vocabulary.ts";
import { normalizeReadingRef } from "#lib/story/dispositions.ts";
import { STORY_BEAT_MANIFEST } from "#lib/story/storyManifest.generated.ts";
import { dialogue, type Mention } from "./dialogue.ts";
import { notes, type FieldNote, type Topic } from "./topics.ts";

export type Term = {
  topic: Topic;
  symbol: FieldNote["symbol"];
  start: number;
  end: number;
  mention?: Mention;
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
  for (const mention of entries) {
    const { phrase, topic, symbol, occurrence = 1, at } = mention;
    const matches = [...text.matchAll(phrasePattern(phrase))];
    const match = matches[occurrence - 1];
    if (!match || !phrase.trim()) {
      if (!source) continue;
      throw new Error(`Missing tutorial phrase “${phrase}” (${occurrence}) in ${source}`);
    }
    if (at !== undefined && (!Number.isFinite(at) || at < 0)) throw new Error(`Invalid voice cue for ${phrase}`);
    if (source && match.index < (result.at(-1)?.end ?? 0)) throw new Error(`Tutorial phrases out of order in ${source}`);
    result.push({ start: match.index, end: match.index + match[0].length, topic, symbol: symbol ?? notes[topic].symbol, mention });
  }
  result.sort((a, b) => a.start - b.start);
  for (const [i, term] of result.entries()) {
    const prev = result[i - 1];
    if (prev && (prev.end > term.start || (prev.mention?.at ?? 0) > (term.mention?.at ?? Infinity))) {
      throw new Error(`Overlapping or out-of-order tutorial cues in ${source ?? text}`);
    }
  }
  return result;
}

export function lineKey(ref: string, line: number) {
  return normalizeReadingRef(ref) + (line ? `#${line}` : "");
}

export type Passage = { text: string; quoted: boolean; annotations?: Term[] };

function flavorParts(ref: string, reverse: boolean) {
  const [kind, number] = ref.split("/");
  const legacy = pack.legacyArchive[ref];
  const flavor = kind === "debrief" ? pack.debriefArchive[Number(number)]?.flavor :
    kind === "operations" ? pack.operationsArchive[Number(number)]?.flavor :
    reverse ? legacy?.backFlavor : legacy?.frontFlavor;
  if (!flavor) return [];
  const beat = STORY_BEAT_MANIFEST[ref];
  if (beat && kind === "debrief") {
    return beat.dialogue.map((_, line) => {
      const entry = readingForPlayers({ ref, kind, text: flavor, title: "", month: 0, gameIndex: 0, id: 0 }, line);
      return { text: entry.text, line };
    });
  }
  if (beat && beat.dialogue.length > 1) {
    if (!legacy) throw new Error(`Missing speaker boundary for ${ref}`);
    return [{ text: flavor, line: reverse ? 1 : 0 }];
  }
  return [{ text: flavor, line: 0 }];
}

function straightQuotes(text: string) {
  return text.replaceAll(/[“”]/g, '"').replaceAll(/[’‘]/g, "'");
}

export function passagesFor(text: string, ref: string, reverse: boolean): Passage[] {
  const copy = straightQuotes(text);
  const passages: Passage[] = [];
  let offset = 0;
  for (const part of flavorParts(ref, reverse)) {
    const flavor = straightQuotes(part.text);
    // The printed title may already be in a heading. An instruction can also interrupt a speech.
    const blocks = copy.includes(flavor) ? [flavor] : flavor.includes(copy) ? [copy] : flavor.split("\n");
    const spoken: Passage[] = [];
    for (const block of blocks) {
      if (!block.trim()) continue;
      const start = copy.indexOf(block, offset);
      if (start < 0) continue;
      const gap = text.slice(offset, start);
      const previous = spoken.at(-1);
      const end = start + block.length;
      if (previous && !gap.trim()) previous.text += text.slice(offset, end);
      else {
        if (gap) passages.push({ text: gap, quoted: false });
        const passage = { text: text.slice(start, end), quoted: true };
        spoken.push(passage);
        passages.push(passage);
      }
      offset = end;
    }
    const words = spoken.map(p => p.text).join("\n");
    const terms = mentionsIn(words, dialogue[lineKey(ref, part.line)] ?? []);
    let begin = 0;
    for (const passage of spoken) {
      passage.annotations = localTerms(terms, begin, begin + passage.text.length);
      begin += passage.text.length + 1;
    }
  }
  if (offset < text.length) passages.push({ text: text.slice(offset), quoted: false });
  return passages;
}

function localTerms(terms: Term[], from: number, to: number) {
  return terms.filter(t => t.start >= from && t.end <= to)
    .map(t => ({ ...t, start: t.start - from, end: t.end - from }));
}

export function filePassages(text: string, refs: readonly string[], query: string) {
  let parts: Passage[] = [{ text, quoted: false }];
  for (const ref of refs) {
    parts = parts.flatMap(p => p.quoted ? [p] : passagesFor(p.text, ref, ref.startsWith("legacy/")));
  }
  const lower = text.toLowerCase();
  let offset = 0;
  return parts.flatMap(part => {
    const base = offset;
    offset += part.text.length;
    if (!query) return [{ ...part, found: false }];
    const terms = part.annotations ?? ruleTerms(part.text);
    const fragments = [];
    let start = 0;
    for (const match of part.text.matchAll(/\n|[.!?,;] |$/g)) {
      const end = match.index + match[0].length;
      if (end === start || terms.some(t => t.start < end && end < t.end)) continue;
      fragments.push({
        text: part.text.slice(start, end), quoted: part.quoted, annotations: localTerms(terms, start, end),
        found: lower.slice(base + start, base + end + query.length - 1).includes(query),
      });
      start = end;
    }
    return fragments;
  });
}

for (const beat of Object.values(STORY_BEAT_MANIFEST)) {
  for (const [index] of beat.dialogue.entries()) {
    const key = lineKey(beat.ref, index);
    if (!Object.hasOwn(dialogue, key)) throw new Error(`Missing tutorial review for ${key}`);
  }
}

for (const [key, entries] of Object.entries(dialogue)) {
  const [ref, line = "0"] = key.split("#");
  const item = STORY_BEAT_MANIFEST[ref!]?.dialogue[Number(line)];
  if (!item || lineKey(ref!, Number(line)) !== key) throw new Error(`Unknown tutorial line ${key}`);
  if (entries.some(m => !!item.voiceUrl !== (m.at !== undefined)))
    throw new Error(`Tutorial timings must match the recording for ${key}`);
  mentionsIn(item.text, entries, key);
}
