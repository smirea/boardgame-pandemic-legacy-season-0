import type { SessionView } from "#lib/session/session.svelte.ts";
import type { PlayerView, ReadingEntry } from "@repo/game";
import { getContext, setContext } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import { LS } from "#lib/storage.ts";
import type { Landmark } from "./sequences.ts";
import { notes, type FieldNote, type Topic } from "./topics.ts";

const key = Symbol("Tutorials");
type Options = { persist?: boolean; suspended?: () => boolean; review?: boolean; reading?: () => ReadingEntry | undefined };
export type FieldGuideSection = "concepts" | "teams" | "turns" | "characters";

function annualReview(entry?: ReadingEntry) {
  return entry?.ref === "legacy/12-08" || entry?.ref === "legacy/sealed-12-08";
}

export class Guide {
  enabled = $state(true);
  generation = $state(0);
  handbook = $state<FieldGuideSection | null>(null);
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
    this.handbook = null;
    this.generation++;
  }

  showHandbook(section: FieldGuideSection = "concepts") {
    this.handbook = section;
  }

  closeHandbook() {
    this.handbook = null;
  }

  suspended() {
    return !!this.options.suspended?.() || this.handbook !== null;
  }

  mark(id: Landmark) {
    return (node: HTMLElement) => {
      this.landmarks.set(id, node);
      return () => { if (this.landmarks.get(id) === node) this.landmarks.delete(id); };
    };
  }

  disclosed(topic: Topic) {
    const { requires }: FieldNote = notes[topic];
    const campaign = this.campaign();
    if (!requires || !campaign) return true;
    const reading = this.options.reading?.();
    if (requires === "annual") return campaign.finalScore !== null || annualReview(reading) || campaign.readings.some(annualReview);
    if (requires === "relapse") return campaign.relapseInDeck || reading?.ref === "legacy/09-11";
    if (requires === "discretionary") return reading?.ref === "legacy/03-07" ||
      campaign.readings.some(r => r.ref === "legacy/03-07");
    if (requires === "restrictions") return campaign.rules.includes("A") || !!campaign.restrictions.length ||
      (reading?.ref === "legacy/03-06" && /restriction/i.test(reading.text)) ||
      campaign.readings.some(r => r.ref === "legacy/03-06" && /restriction/i.test(r.text));
    if (requires === "bugs") return campaign.openedDoors.includes("44");
    if (requires === "chronic") return campaign.openedDoors.includes("43") || campaign.availableChronicInfections > 0 ||
      Object.values(campaign.passports).some(p => p.chronicInfections > 0);
    if (requires === "briefcase") return campaign.openedDoors.includes("14");
    if (requires === "deepCover") return campaign.openedBoxes.includes("0002");
    return campaign.rules.includes(requires);
  }

  allows(topic: Topic) {
    return this.enabled && this.disclosed(topic);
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

export function provideSessionGuide(session: () => Pick<SessionView, "view" | "moment"> | undefined, options: Options = {}) {
  return provideGuide(() => session()?.view?.campaign, {
    ...options,
    reading: () => {
      const moment = session()?.moment;
      return moment?.kind === "reading" ? moment.reading : undefined;
    },
  });
}

export function getGuide(): Guide | undefined {
  return getContext(key);
}
