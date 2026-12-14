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
  paintEscalationCard,
  paintEventCard,
  paintReferenceCard,
  paintSatelliteCard,
  paintSymptomCard,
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
  const backing = backingFor(card, reverse);
  if (backing === "Player") return paintCardBack(palette, resolution, editions.player);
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
        face.kind === "infection" ? face.intensity : undefined);
    case "event":
      return paintEventCard(
        palette,
        await artwork(face.art),
        title,
        text,
        undefined,
        resolution,
      );
    case "escalation":
      return paintEscalationCard(palette, await artwork(face.art), resolution);
    case "satellite":
      return paintSatelliteCard(palette, await artwork(face.art), face.region, resolution);
    case "symptom":
    case "relapse":
      return paintSymptomCard(
        palette,
        await artwork(face.art),
        title,
        text,
        face.kind,
        resolution,
      );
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
}
