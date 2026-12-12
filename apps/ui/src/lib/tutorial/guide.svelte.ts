import type { PlayerView } from "@repo/game";
import { getContext, setContext } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import { LS } from "#lib/storage.ts";
import type { Landmark } from "./sequences.ts";
import { notes, type FieldNote, type Topic } from "./topics.ts";

const key = Symbol("Tutorials");
type Options = { persist?: boolean; suspended?: () => boolean; review?: boolean };

export class Guide {
  enabled = $state(true);
  generation = $state(0);
  #scope = "";
  #seen = new Set<string>();
  readonly landmarks = new SvelteMap<Landmark, HTMLElement>();

  constructor(
    readonly campaign: () => PlayerView["campaign"] | undefined,
    private readonly options: Options,
  ) {
    if (options.persist) this.enabled = LS.get("tutorials", true) !== false;
  }

  open(scope: string) {
    this.#scope = scope;
    const saved = this.options.persist && LS.get("introductions", {})?.[scope];
    this.#seen = new Set(Array.isArray(saved) ? saved : []);
    this.generation++;
  }

  suspended() {
    return !!this.options.suspended?.();
  }

  mark(id: Landmark) {
    return (node: HTMLElement) => {
      this.landmarks.set(id, node);
      return () => { if (this.landmarks.get(id) === node) this.landmarks.delete(id); };
    };
  }

  allows(topic: Topic) {
    const { requires }: FieldNote = notes[topic];
    const campaign = this.campaign();
    if (!this.enabled) return false;
    if (!requires || !campaign) return true;
    if (requires === "relapse") return campaign.relapseInDeck;
    if (requires === "chronic") return campaign.availableChronicInfections > 0 ||
      Object.values(campaign.passports).some(p => p.chronicInfections > 0);
    if (requires === "briefcase") return campaign.openedDoors.includes("14");
    if (requires === "deepCover") return campaign.openedBoxes.includes("0002");
    return campaign.rules.includes(requires);
  }

  seen(id: string) {
    return this.options.review || this.#seen.has(id);
  }

  remember(id: string) {
    if (this.seen(id)) return;
    this.#seen.add(id);
    this.#save();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.options.persist) LS.set({ tutorials: this.enabled });
    this.generation++;
  }

  reset() {
    this.#seen.clear();
    this.#save();
    if (!this.enabled) this.toggle();
    else this.generation++;
  }

  #save() {
    if (!this.options.persist || !this.#scope || this.options.review) return;
    const entries = LS.get("introductions", {});
    LS.set({ introductions: { ...entries, [this.#scope]: [...this.#seen] } });
  }
}

export function provideGuide(campaign: Guide["campaign"] = () => undefined, options: Options = {}) {
  return setContext(key, new Guide(campaign, options));
}

export function getGuide(): Guide | undefined {
  return getContext(key);
}
