import { pack } from "@repo/game";
import { getContext, setContext } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
import { loadMapBase } from "#lib/board/mapBase.ts";
import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
import type { Card } from "./catalog.ts";
import { paintCardBack, paintCityCard, type CardMarks } from "./cityCard.ts";
import {
  paintEscalationCard,
  paintEventCard,
  paintInfectionCard,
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
  // Indexes can show scans and other painted faces while the map is unavailable.
  if (failures) {
    await loadPaintFonts(palette);
    return { palette, failures };
  }
  const [mapBase] = await Promise.all([loadMapBase(), loadPaintFonts(palette)]);
  return { palette, mapBase };
}

export function scan(card: Card, reverse: boolean) {
  if (reverse) {
    if (!card.back) throw new Error(`No back for ${card.id}`);
    return card.back === "player" ? undefined : card.back.url;
  }
  return "url" in card.face ? card.face.url : undefined;
}

export async function printCard(
  { palette, mapBase, failures }: CardStock,
  card: Card | null,
  reverse: boolean,
  marks: CardMarks,
  resolution: number,
) {
  if (reverse) return paintCardBack(palette, resolution);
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
      return paintCityCard(palette, mapBase ?? await map(), face.city, marks, resolution);
    case "threat": {
      const { incidentTitle, incidentText } = pack.cityById[face.city];
      return paintThreatCard(palette, mapBase ?? await map(), face.city, incidentTitle, incidentText, resolution);
    }
    case "infection":
      return paintInfectionCard(palette, mapBase ?? await map(), face.city, face.intensity, resolution);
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
      throw new Error(`Use the printed face for ${card.id}`);
  }
}
