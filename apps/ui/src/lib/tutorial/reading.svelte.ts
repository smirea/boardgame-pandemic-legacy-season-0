import { getContext, setContext, untrack } from "svelte";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
import { dialogue, type Mention } from "./dialogue.ts";
import { getGuide } from "./guide.svelte.ts";
import { lineKey } from "./terms.ts";
import type { Topic } from "./topics.ts";

const readingKey = Symbol("Tutorial reading");
type Choice = { topic: Topic; anchor?: string; mention?: Mention };
type Line = { id: string; paused: boolean; related?: readonly Topic[] } & (
  { ref: string; line: number; voiceUrl?: string } | { topics: readonly Topic[] }
);

export function provideReading(source: () => Line) {
  const guide = getGuide();
  const moment = $derived(source().id);
  const entries = $derived.by(() => {
    const line = source();
    if ("topics" in line) return [];
    return (dialogue[lineKey(line.ref, line.line)] ?? []).filter(m => guide?.allows(m.topic));
  });
  const introductions = $derived.by(() => {
    const line = source();
    return "topics" in line ? line.topics.filter(t => guide?.allows(t)) : [...new Set(entries.map(m => m.topic))];
  });
  const topics = $derived.by(() => {
    const line = source();
    if (!introductions.length || !line.related?.length) return introductions;
    return [...new Set([...introductions, ...line.related.filter(t => guide?.allows(t))])];
  });
  let hover = $state.raw<Choice>();
  let picked = $state.raw<Choice & { origin?: string; preview?: boolean }>();
  let automatic = $state.raw<Choice>();
  const paused = $derived(!guide?.enabled || guide.suspended() || source().paused);
  const speaking = $derived(soundscape.auditioningBeatId === moment);
  const failed = $derived.by(() => {
    const line = source();
    return "voiceUrl" in line && !!line.voiceUrl && line.voiceUrl === soundscape.voiceError;
  });
  const cue = $derived.by(() => {
    if (!speaking) return;
    const time = soundscape.voiceSeconds;
    return entries.findLast(m => m.at !== undefined && m.at <= time) ?? null;
  });

  $effect.pre(() => {
    void moment;
    void guide?.generation;
    hover = picked = automatic = undefined;
  });

  // Sample the player after the scene attempts autoplay. A stopped or completed clip must not restart the notes.
  $effect(() => {
    void moment;
    void guide?.generation;
    void failed;
    automatic = untrack(() => {
      if (speaking && entries.some(m => m.at !== undefined)) return automatic;
      const topic = introductions.find(t => !guide?.seen(t));
      if (topic) return { topic, mention: entries.find(m => m.topic === topic) };
    });
  });

  // The clock can stop while the line stays up. Only crossing a new phrase may replace a dismissed note.
  $effect.pre(() => {
    void moment;
    void guide?.generation;
    const next = cue;
    if (next === undefined) return;
    const continuing = untrack(() => automatic?.topic === next?.topic);
    automatic = next && (continuing || !guide?.seen(next.topic)) ? { topic: next.topic, mention: next } : undefined;
  });

  const requested = $derived(hover ?? picked ?? automatic);
  const active = $derived(!paused && requested && topics.includes(requested.topic) ? requested.topic : undefined);
  $effect(() => {
    const topic = active;
    if (topic) untrack(() => guide?.remember(topic));
  });

  const reader = {
    get entries() { return entries; },
    get topics() { return topics; },
    get active() { return active; },
    get origin() { return picked?.origin; },
    get description() { return `tutorial-${moment}`; },
    highlighted(topic: Topic | undefined, anchor: string, mention?: Mention) {
      if (!active || active !== topic) return false;
      if (requested?.anchor) return requested.anchor === anchor;
      return !requested?.mention || requested.mention === mention;
    },
    preview(topic: Topic, anchor: string) { if (hover?.anchor !== anchor) hover = { topic, anchor }; },
    leave(anchor: string) { if (hover?.anchor === anchor) hover = undefined; },
    enterPanel(topic: Topic, anchor: string) {
      if (!picked || picked.preview) picked = { topic, anchor, origin: anchor, preview: true };
      hover = undefined;
    },
    select(topic: Topic, anchor?: string) {
      picked = { topic, anchor, origin: anchor ?? picked?.origin ?? hover?.anchor, mention: entries.find(m => m.topic === topic) };
      hover = undefined;
    },
    dismiss() { hover = picked = automatic = undefined; },
  };
  return setContext(readingKey, reader);
}

export function getReading(): ReturnType<typeof provideReading> | undefined {
  return getContext(readingKey);
}
