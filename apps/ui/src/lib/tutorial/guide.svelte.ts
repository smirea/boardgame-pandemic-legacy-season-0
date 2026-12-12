import type { PlayerView } from "@repo/game";
import { getContext, setContext } from "svelte";
import { LS } from "#lib/storage.ts";
import { notes, type FieldNote, type Topic } from "./topics.ts";

const key = Symbol("Tutorials");

export class Guide {
  enabled = $state(true);
  generation = $state(0);
  #scope = "";
  #seen = new Set<string>();

  constructor(
    readonly campaign: () => PlayerView["campaign"] | undefined,
    readonly suspended: () => boolean,
  ) {}

  open(scope: string) {
    this.#scope = scope;
    this.enabled = LS.get("tutorials", true) !== false;
    this.#seen = new Set(LS.get("introductions", {})[scope] ?? []);
    this.generation++;
  }

  allows(topic: Topic) {
    const { requires }: FieldNote = notes[topic];
    const campaign = this.campaign();
    return this.enabled && (!requires || !campaign || campaign.rules.includes(requires));
  }

  seen(id: string) {
    return this.#seen.has(id);
  }

  remember(id: string) {
    if (this.seen(id)) return;
    this.#seen.add(id);
    this.#save();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.#scope) LS.set({ tutorials: this.enabled });
    this.generation++;
  }

  reset() {
    this.#seen.clear();
    this.#save();
    if (!this.enabled) this.toggle();
    else this.generation++;
  }

  #save() {
    if (!this.#scope) return;
    const entries = LS.get("introductions", {});
    LS.set({ introductions: { ...entries, [this.#scope]: [...this.#seen] } });
  }
}

export function provideGuide(campaign: Guide["campaign"] = () => undefined, suspended: Guide["suspended"] = () => false) {
  return setContext(key, new Guide(campaign, suspended));
}

export function getGuide(): Guide | undefined {
  return getContext(key);
}
