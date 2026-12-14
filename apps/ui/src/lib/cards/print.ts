import { cityArt } from "./cityArt.ts";
import type { DeckEditions } from "./editions.ts";
import { getContext, setContext } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
import { loadMapBase } from "#lib/board/mapBase.ts";
import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
import { backingFor, type Card } from "./catalog.ts";
import { paintCardBack, paintCityCard, type CardMarks } from "./cityCard.ts";
import {
  paintDeckBack,
  paintDocumentCard,
  paintPlayerInsert,
  paintReferenceCard,
  paintTemporaryAliasCard,
  paintThreatCard,
} from "./deckCards.ts";

export class PrintFailures extends SvelteMap<() => void, string> {
  #parent?: PrintFailures;
  #onRecovery?: () => void;
  #onEmpty?: (list: PrintFailures) => void;

  constructor(onEmpty?: (list: PrintFailures) => void) {
    super();
    this.#onEmpty = onEmpty;
  }

  static forCover() {
    const failures = new PrintFailures();
    failures.#parent = getContext<(() => PrintFailures | undefined) | undefined>(replayCover)?.();
    return failures;
  }

  get local() {
    return !this.#parent;
  }

  override set(retry: () => void, label: string) {
    this.#parent?.set(retry, label);
    return super.set(retry, label);
  }

  retry(onRecovery?: () => void) {
    this.#onRecovery = onRecovery;
    for (const retry of this.keys()) retry();
  }

  override delete(retry: () => void) {
    this.#parent?.delete(retry);
    const removed = super.delete(retry);
    if (removed && !this.size) {
      this.#onEmpty?.(this);
      this.#onRecovery?.();
      this.#onRecovery = undefined;
    }
    return removed;
  }
}

const replayCover = Symbol("replay cover prints");

export function provideReplayPrints(read: () => PrintFailures | undefined) {
  setContext(replayCover, read);
}

export class MissingArtwork extends Error {}

export type CardStock = { palette: Palette } & (
  | { mapBase: HTMLImageElement; failures?: PrintFailures }
  | { mapBase?: never; failures: PrintFailures }
);

export async function loadCardStock(failures?: PrintFailures): Promise<CardStock> {
  const palette = readPalette();
  // Indexes can show other painted faces while the map is unavailable.
  if (failures) {
    await loadPaintFonts(palette);
    return { palette, failures };
  }
  const [mapBase] = await Promise.all([loadMapBase(), loadPaintFonts(palette)]);
  return { palette, mapBase };
}

const MAX_CACHED_CARDS = 200;
const cardCache = new WeakMap<Palette, Map<string, HTMLCanvasElement>>();
const inFlightCards = new WeakMap<Palette, Map<string, Promise<HTMLCanvasElement>>>();

function paletteCache(palette: Palette) {
  let bucket = cardCache.get(palette);
  if (!bucket) {
    bucket = new Map();
    cardCache.set(palette, bucket);
  }
  return bucket;
}

function paletteInFlight(palette: Palette) {
  let bucket = inFlightCards.get(palette);
  if (!bucket) {
    bucket = new Map();
    inFlightCards.set(palette, bucket);
  }
  return bucket;
}

export function marksCacheKey(marks: CardMarks): string {
  const r = marks.report;
  const c = marks.counted;
  return `${marks.here ?? ""}|${marks.shown ? 1 : 0}|${c ? `${c.place}/${c.of}` : ""}|${marks.ruledOut ? 1 : 0}|${marks.target ? 1 : 0}|${marks.locked ? 1 : 0}|${r ? `${r.agents},${r.surveillance},${r.safehouse ? 1 : 0},${r.incident ? 1 : 0},${r.team ?? ""}` : ""}`;
}

export function cardPrintKey(
  card: Card | null,
  reverse: boolean,
  marks: CardMarks,
  resolution: number,
  editions: DeckEditions,
  issued: boolean,
  small: boolean,
): string {
  const backing = backingFor(card, reverse);
  if (backing === "Player") return `back:Player:${resolution}:${editions.player}`;
  if (backing) return `back:${backing}:${resolution}:${editions.threat}`;
  if (!card) return "invalid";
  const { face, title, text } = card;
  switch (face.kind) {
    case "city":
      return `city:${face.city}:${editions.player}:${resolution}:${issued ? 1 : 0}:${small ? 1 : 0}:${marksCacheKey(marks)}`;
    case "threat":
    case "infection":
      return `${face.kind}:${face.city ?? ""}:${editions.threat}:${resolution}:${small ? 1 : 0}`;
    case "event":
    case "escalation":
    case "satellite":
    case "symptom":
    case "relapse":
      return `ins:${card.id}:${face.kind}:${face.art}:${title}:${editions.player}:${resolution}`;
    case "alias":
      return `alias:${face.affiliation}:${title}:${face.ability}:${face.cover}:${resolution}`;
    case "reference":
      return `ref:${face.seat}:${resolution}:${face.stickers.map(s => `${s.title}:${s.text}`).join("|")}`;
    case "extra":
    case "legacy":
    case "operations": {
      const body = reverse && card.back && card.back !== "player" ? card.back.text : text;
      return `doc:${card.id}:${reverse ? 1 : 0}:${resolution}:${title}:${body}`;
    }
  }
}

export function peekPrintedCard(palette: Palette, key: string): HTMLCanvasElement | undefined {
  const bucket = cardCache.get(palette);
  if (!bucket) return undefined;
  const hit = bucket.get(key);
  if (!hit) return undefined;
  // Refresh LRU recency.
  bucket.delete(key);
  bucket.set(key, hit);
  return hit;
}

export async function printCard(
  { palette, mapBase, failures }: CardStock,
  card: Card | null,
  reverse: boolean,
  marks: CardMarks,
  resolution: number,
  editions: DeckEditions,
  issued: boolean,
  small: boolean,
) {
  const key = cardPrintKey(card, reverse, marks, resolution, editions, issued, small);
  const cached = peekPrintedCard(palette, key);
  if (cached) return cached;

  const pending = paletteInFlight(palette);
  const active = pending.get(key);
  if (active) return active;

  const task = (async () => {
    const backing = backingFor(card, reverse);
    if (backing === "Player") return paintCardBack(resolution, editions.player);
    if (backing) return paintDeckBack(palette, backing, resolution, editions.threat);
    if (!card) throw new Error("Cannot print the face of a hidden card");
    const { face, title, text } = card;

    function image(request: Promise<HTMLImageElement>, name: string) {
      if (!failures) return request;
      return request.catch(cause => { throw new MissingArtwork(name, { cause }); });
    }

    const map = () => image(loadMapBase(), "base map");
    const artwork = (url: string) => image(loadImageAsset(url), `${face.kind} artwork`);
    switch (face.kind) {
      case "city":
        return paintCityCard(palette, await artwork(cityArt(editions.player, face.city)), face.city, marks, resolution, editions.player, issued, small);
      case "threat":
      case "infection":
        return paintThreatCard(palette, face.city ? (mapBase ?? await map()) : null, face.city, resolution, editions.threat, small,
          face.kind === "infection");
      case "event":
      case "escalation":
      case "satellite":
      case "symptom":
      case "relapse":
        return paintPlayerInsert(palette, await artwork(face.art), face, title, editions.player, resolution);
      case "alias":
        return paintTemporaryAliasCard(
          palette,
          face.affiliation,
          title,
          face.ability,
          face.cover,
          resolution,
        );
      case "reference":
        return paintReferenceCard(palette, face.seat, resolution, face.stickers);
      case "extra":
      case "legacy":
      case "operations":
        return paintDocumentCard(palette, title,
          reverse && card.back && card.back !== "player" ? card.back.text : text, { resolution });
    }
  })();

  pending.set(key, task);
  try {
    const canvas = await task;
    const bucket = paletteCache(palette);
    bucket.set(key, canvas);
    if (bucket.size > MAX_CACHED_CARDS) {
      const oldest = bucket.keys().next().value;
      if (oldest !== undefined) bucket.delete(oldest);
    }
    return canvas;
  } finally {
    if (pending.get(key) === task) pending.delete(key);
  }
}
