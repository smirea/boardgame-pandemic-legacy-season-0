import { getContext, setContext, untrack } from "svelte";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
import { dialogue } from "./dialogue.ts";
import { getGuide } from "./guide.svelte.ts";
import { lineKey } from "./terms.ts";
import type { Topic } from "./topics.ts";

const readingKey = Symbol("Tutorial reading");
type Line = { id: string; ref: string; line: number; paused: boolean };

export function provideReading(source: () => Line) {
  const guide = getGuide();
  const moment = $derived(source().id);
  const key = $derived(lineKey(source().ref, source().line));
  const entries = $derived((dialogue[key] ?? []).filter(m => guide?.allows(m.topic)));
  const topics = $derived([...new Set(entries.map(m => m.topic))]);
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
    const list = topics;
    available = list.filter(topic => !guide?.seen(topic));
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

  const active = $derived(paused ? undefined : hover ?? picked ?? (muted ? undefined : last));
  $effect(() => {
    const topic = active;
    if (topic) untrack(() => guide?.remember(topic));
  });

  const reader = {
    get entries() { return entries; },
    get topics() { return topics; },
    get active() { return active; },
    get manual() { return !!(picked || hover); },
    preview(topic?: Topic) { hover = topic; },
    select(topic: Topic) { picked = topic; hover = undefined; },
    dismiss() { hover = picked = undefined; muted = true; },
  };
  return setContext(readingKey, reader);
}

export function getReading(): ReturnType<typeof provideReading> | undefined {
  return getContext(readingKey);
}
