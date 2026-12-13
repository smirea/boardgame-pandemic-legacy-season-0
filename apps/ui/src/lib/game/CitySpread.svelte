<script lang="ts">
  import type { Snippet } from "svelte";
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { surveillanceLabel, type PublicCities } from "#lib/board/cityInfo.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let { cities, selected, unavailable, destinations, marker, onpick }: {
    cities: readonly CityId[];
    selected?: CityId | readonly CityId[];
    unavailable?: ReadonlySet<CityId>;
    destinations?: PublicCities;
    marker?: Snippet<[CityId]>;
    onpick: (city: CityId) => void;
  } = $props();
  const prefix = $props.id();
  const entries = $derived(cities.map((id) => pack.cityById[id]).sort((a, b) => a.name.localeCompare(b.name)));
</script>

<svg width="0" height="0" aria-hidden="true"><defs><RegionPatternDefs {prefix} /></defs></svg>
<div {@attach feedback("CitySpread", () => ({ selected, cities }))}>
  {#each entries as city (city.id)}
    <button type="button" disabled={unavailable?.has(city.id)} aria-pressed={typeof selected === "string" ? selected === city.id : !!selected?.includes(city.id)} onclick={() => onpick(city.id)}>
      <svg width="12" height="28" aria-label={pack.regionNames[city.region]}>
        <rect width="100%" height="100%" fill={`url(#${prefix}-${REGION_TOKENS[city.region].patternId})`} />
      </svg>
      <InlineSymbol id={city.affiliation} labeled />
      {#if destinations}
        <span class="destination">
          {city.name}
          <span class="surveillance"><InlineSymbol id="surveillance" />{surveillanceLabel(destinations[city.id])}</span>
          {@render marker?.(city.id)}
        </span>
      {:else}
        {city.name}
        {@render marker?.(city.id)}
      {/if}
    </button>
  {/each}
</div>

<style>
  svg[aria-hidden] { position: absolute; }
  div { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--city-width, 10rem)), 1fr)); gap: var(--space-1); }
  button { transition: opacity var(--duration-fast), color var(--duration-fast), background-color var(--duration-fast); display: flex; align-items: center; text-align: left; gap: var(--space-1); font-size: var(--font-size-body); cursor: pointer; background: var(--surface-manila); color: var(--ink-paper); padding-right: var(--space-1); line-height: 1.1; }
  button:disabled { opacity: 0.45; cursor: default; }
  button:enabled:hover, button:focus-visible, button[aria-pressed="true"] { color: var(--ink-primary); background: var(--surface-desk); }
  button[aria-pressed="true"]::after { content: "✓"; margin-left: auto; }
  button svg { flex: none; }
  .destination { padding-block: var(--space-0-5); font-weight: 600; }
  .surveillance { display: flex; align-items: center; gap: var(--space-1); font-size: var(--font-size-label); font-weight: 500; font-variant-numeric: tabular-nums; }
</style>
