<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CITY_POS, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import { cityContext, cityFacts, type PublicCities } from "#lib/board/cityInfo.ts";
  import type { HoverCardFact } from "#lib/cards/tally.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { BoardSatellite } from "./parts/BoardPieces.svelte";
  import type { Table } from "./table.svelte.ts";

  let { table, cities, satellites, legalCities, cityOnly, cityHint, cityTelemetry, desk }: {
    table: Table;
    cities?: PublicCities;
    satellites?: readonly BoardSatellite[];
    legalCities?: ReadonlySet<CityId>;
    cityOnly: boolean;
    cityHint?: (city: CityId) => string | undefined;
    cityTelemetry?: (city: CityId) => readonly HoverCardFact[];
    desk: HTMLElement | null;
  } = $props();

  let placeEl = $state<HTMLDivElement>();
  let placeSize = $state({ width: 0, height: 0 });
  const surface = $derived(table.surface);
  const city = $derived(table.hovered ?? table.at[table.inHand]);
  const target = $derived(pack.cityById[city]);
  const marked = $derived(legalCities?.has(city));
  const unavailable = $derived(cityOnly && !marked);
  const label = $derived([target.name, cityContext(city), cityHint?.(city) ?? (marked ? "Marked" : unavailable ? "Unavailable" : "")].filter(Boolean).join(" · "));
  const facts = $derived(cities ? cityFacts(cities[city], satellites?.some(s => s.region === target.region)) : []);
  const cardFacts = $derived(cityTelemetry ? cityTelemetry(city) : []);
  const position = $derived(surface?.toScreen(CITY_POS[city]));
  const diameter = $derived.by(() => {
    if (!surface || !position) return 0;
    const { x, y } = CITY_POS[city];
    return (surface.toScreen({ x: x + 26, y }).x - position.x) * 2;
  });
  const place = $derived.by(() => {
    if (!table.hovered) return null;
    const base = surface?.toScreen({ x: SHEET_W / 2, y: SHEET_H - 65 });
    if (!base || !surface) return null;
    const bottom = desk?.closest(".table")?.querySelector<HTMLElement>(".bottom");
    const deskRect = desk?.getBoundingClientRect();
    const bottomRect = bottom?.getBoundingClientRect();
    // Keep the city readout strictly above the player hand on wide viewports where the southern ocean tucks under it.
    const maxBottom = deskRect && bottomRect ? bottomRect.top - deskRect.top - remToPx(0.375) : Infinity;
    const y = Math.min(base.y + remToPx(1.25), maxBottom);
    let x = base.x;
    if (position) {
      const boxW = placeSize.width || remToPx(20);
      const boxH = placeSize.height || remToPx(3.5);
      const cityBottom = position.y + diameter / 2 + remToPx(1.75);
      const overlapsCity = Math.abs(position.x - x) < boxW / 2 + diameter / 2 + remToPx(0.5) && cityBottom > y - boxH;
      if (overlapsCity) {
        const ocean = surface.toScreen({ x: 455, y: SHEET_H - 65 });
        x = ocean.x;
      }
    }
    if (deskRect) {
      const halfW = (placeSize.width || remToPx(20)) / 2;
      const rightRail = desk?.closest(".table")?.querySelector<HTMLElement>(".right")?.getBoundingClientRect();
      const maxX = (rightRail ? rightRail.left - deskRect.left : deskRect.width) - halfW - remToPx(0.5);
      x = Math.max(halfW + remToPx(0.5), Math.min(maxX, x));
    }
    return { x, y };
  });

  $effect(() => {
    const el = placeEl;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      placeSize = { width: rect.width, height: rect.height };
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  });
</script>

{#if place}
  <div bind:this={placeEl} class="place" {@attach feedback("CityAim", () => ({ city, marked }))} style:left={pxToRem(place.x)} style:top={pxToRem(place.y)}>
    <InlineSymbol id={target.affiliation} size="lg" />
    <div>
      {label}
      {#if facts.length}
        <div class="facts">
          {#each facts as fact (fact.icon)}
            <span><InlineSymbol id={fact.icon} />{fact.text}</span>
          {/each}
        </div>
      {/if}
      {#if cardFacts.length}
        <div class="facts cards">
          {#each cardFacts as fact (fact.key)}
            <span class:warn={fact.warn}>{#if fact.icon}<InlineSymbol id={fact.icon} />{/if}{fact.text}</span>
          {/each}
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .place {
    position: absolute;
    pointer-events: none;
    z-index: var(--z-bar);
    transform: translate(-50%, -100%);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-radius: 4px;
    color: var(--surface-map-margin);
    background: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    font-size: var(--font-size-body);
    font-weight: 600;
    line-height: 1.2;
  }
  .facts { display: flex; gap: var(--space-1) var(--space-3); flex-wrap: wrap; max-width: 38rem; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; margin-block: var(--space-1); }
  .facts span { display: flex; gap: var(--space-1); align-items: center; white-space: nowrap; }
  .cards { margin-top: 0; padding-top: var(--space-0-5); border-top: 1px solid color-mix(in srgb, var(--surface-map-margin) 25%, transparent); font-weight: 500; }
  .cards .warn { color: var(--signal-attention); font-weight: 700; }
</style>
