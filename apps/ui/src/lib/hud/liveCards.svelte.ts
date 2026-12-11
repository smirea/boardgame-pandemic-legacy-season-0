import { pack, type CityId, type PlayerCard, type PlayerView } from "@repo/game";
import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
import { paintCityCard } from "#lib/cards/cityCard.ts";
import { paintEventCard, paintSymptomCard } from "#lib/cards/deckCards.ts";
import type { Palette } from "#lib/scene/palette.ts";
import { getCardArtUrl } from "#lib/story/storyData.ts";
import type { CardCopyPips, PaintedHandCard } from "./hudData.ts";

function slugifySymptom(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Shared reactive card texture cache for live gameplay: paints real City cards (cut from the 1962 world map),
 * Event cards (with unique Grok-generated matchbook art from CARD_ART_MANIFEST), Symptom cards, and Relapse.
 */
class LiveCardPainter {
  artVersion = $state(0);
  #urlCache = new Map<string, string>();
  #loadedArt = new Map<string, HTMLImageElement>();
  #inflight = new Set<string>();

  #requestArt(url: string): HTMLImageElement | undefined {
    const hit = this.#loadedArt.get(url);
    if (hit) return hit;
    if (!this.#inflight.has(url)) {
      this.#inflight.add(url);
      void loadImageAsset(url)
        .then((img) => {
          this.#loadedArt.set(url, img);
          this.#inflight.delete(url);
          this.artVersion += 1;
        })
        .catch(() => {
          this.#inflight.delete(url);
        });
    }
    return undefined;
  }

  #memo(key: string, draw: () => HTMLCanvasElement): string {
    const hit = this.#urlCache.get(key);
    if (hit) return hit;
    const url = draw().toDataURL("image/png");
    this.#urlCache.set(key, url);
    return url;
  }

  paintPlayerCard(
    palette: Palette,
    mapBase: HTMLImageElement,
    entry: { id: string; card: PlayerCard },
    copyPips?: CardCopyPips,
  ): PaintedHandCard {
    // Subscribe reactive callers when async Event/Symptom WebP art finishes loading.
    void this.artVersion;
    const c = entry.card;

    if (c.kind === "city") {
      const def = pack.cityById[c.city];
      const src = this.#memo(`city:${c.city}`, () => paintCityCard(palette, mapBase, c.city));
      return {
        id: entry.id,
        cardId: entry.id,
        kind: "city",
        label: def.name,
        city: c.city,
        region: def.region,
        affiliation: def.affiliation,
        ...(copyPips ? { copyPips } : {}),
        src,
      };
    }

    if (c.kind === "event") {
      const def = pack.eventById[c.event];
      const artUrl = getCardArtUrl("event", c.event);
      const art = this.#requestArt(artUrl);
      const timing = def.actionsOnly ? "ACTIONS ONLY" : "PLAY ANY TIME";
      const src = this.#memo(`event:${c.event}:${art ? 1 : 0}`, () =>
        paintEventCard(palette, art, def.name, def.text, timing),
      );
      return {
        id: entry.id,
        cardId: entry.id,
        kind: "event",
        eventId: c.event,
        label: def.name,
        rule: def.text,
        src,
      };
    }

    if (c.kind === "relapse") {
      const artUrl = getCardArtUrl("symptom", "relapse");
      const art = this.#requestArt(artUrl);
      const src = this.#memo(`relapse:${art ? 1 : 0}`, () =>
        paintSymptomCard(
          palette,
          art,
          "RELAPSE (09-11)",
          "Chronic MEDUSA infection flares up. Discard and draw a Symptom card.",
        ),
      );
      return {
        id: entry.id,
        cardId: entry.id,
        kind: "relapse",
        label: "Relapse",
        symptom: true,
        rule: "Chronic MEDUSA flare-up.",
        src,
      };
    }

    if (c.kind !== "symptom") {
      throw new Error(`Unsupported player hand card kind: "${c.kind}" (${entry.id})`);
    }

    const symName = c.name;
    const slug = slugifySymptom(symName);
    const artUrl = getCardArtUrl("symptom", slug);
    const art = this.#requestArt(artUrl);
    const src = this.#memo(`sym:${slug}:${art ? 1 : 0}`, () =>
      paintSymptomCard(
        palette,
        art,
        symName,
        "Counts toward hand limit. Cannot be discarded or played as a flight.",
      ),
    );
    return {
      id: entry.id,
      cardId: entry.id,
      kind: "symptom",
      label: `Symptom · ${symName}`,
      symptom: true,
      rule: "Counts toward hand limit. Cannot be discarded.",
      src,
    };
  }
}

export const liveCardPainter = new LiveCardPainter();

/** Computes exact per-city card copy locations (in hands, discarded, remaining in deck) from PlayerView. */
export function computeCityCopyPips(view: PlayerView | null, city: CityId): CardCopyPips {
  const g = view?.game;
  if (!g) return { inDeck: 0, inHands: 0, discarded: 0 };
  const loc = g.insights?.playerDeck.cityCardLocations[city];
  if (loc) {
    return {
      inDeck: loc === "deck" ? 1 : 0,
      inHands: loc === "hand" ? 1 : 0,
      discarded: loc === "discard" ? 1 : 0,
    };
  }
  let inHands = 0;
  for (const p of Object.values(g.players)) {
    for (const entry of p.hand) {
      if (entry.card.kind === "city" && entry.card.city === city) inHands += 1;
    }
  }
  let discarded = 0;
  for (const entry of g.playerDiscard) {
    if (entry.card.kind === "city" && entry.card.city === city) discarded += 1;
  }
  const inDeck = Math.max(0, 1 - inHands - discarded);
  return { inDeck, inHands, discarded };
}
