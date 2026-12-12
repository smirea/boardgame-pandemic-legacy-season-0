import { getContext, setContext, untrack } from "svelte";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
import { dialogue } from "./dialogue.ts";
import { getGuide } from "./guide.svelte.ts";
import { lineKey } from "./terms.ts";
import type { Topic } from "./topics.ts";

const readingKey = Symbol("Tutorial reading");
type Line = { id: string; paused: boolean } & (
  { ref: string; line: number } | { topics: readonly Topic[] }
);

export function provideReading(source: () => Line) {
  const guide = getGuide();
  const moment = $derived(source().id);
  const entries = $derived.by(() => {
    const line = source();
    if ("topics" in line) return [];
    return (dialogue[lineKey(line.ref, line.line)] ?? []).filter(m => guide?.allows(m.topic));
  });
  const topics = $derived.by(() => {
    const line = source();
    return "topics" in line ? line.topics.filter(t => guide?.allows(t)) : [...new Set(entries.map(m => m.topic))];
  });
  let hover = $state<Topic>();
  let picked = $state<Topic>();
  let muted = $state(false);
  let available = $state.raw<Topic[]>([]);
  let last = $state<Topic>();
  const speaking = $derived(soundscape.auditioningBeatId === moment);
  const paused = $derived(!guide?.enabled || guide.suspended() || source().paused);
  $effect.pre(() => {
    void moment;
    void guide?.generation;
    available = untrack(() => topics.filter(topic => !guide?.seen(topic)));
    hover = picked = last = undefined;
    muted = false;
  });

  $effect(() => {
    if (paused || muted || !available.length) return;
    if (speaking) {
      const time = soundscape.voiceSeconds;
      const current = entries.findLast(m => m.at !== undefined && m.at <= time);
      last = current && available.includes(current.topic) ? current.topic : undefined;
    } else {
      last ??= available[0];
    }
  });

  const requested = $derived(hover ?? picked ?? (muted ? undefined : last));
  const active = $derived(!paused && requested && topics.includes(requested) ? requested : undefined);
  $effect(() => {
    const topic = active;
    if (topic) untrack(() => guide?.remember(topic));
  });

  const reader = {
    get entries() { return entries; },
    get topics() { return topics; },
    get active() { return active; },
    get description() { return `tutorial-${moment}`; },
    preview(topic: Topic) { hover = topic; },
    leave(topic: Topic) { if (hover === topic) hover = undefined; },
    select(topic: Topic) { picked = topic; hover = undefined; },
    dismiss() { hover = picked = undefined; muted = true; },
  };
  return setContext(readingKey, reader);
}

export function getReading(): ReturnType<typeof provideReading> | undefined {
  return getContext(readingKey);
}
