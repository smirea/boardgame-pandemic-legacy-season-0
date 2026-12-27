<script lang="ts">
  import type { Snippet } from "svelte";
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import CityBadge from "#lib/symbols/CityBadge.svelte";

  let { cities, selected, marker, onpick }: {
    cities: readonly CityId[];
    selected?: CityId;
    marker?: Snippet<[CityId]>;
    onpick: (city: CityId) => void;
  } = $props();
  const entries = $derived(cities.map((id) => pack.cityById[id]).sort((a, b) => a.name.localeCompare(b.name)));
</script>

<div {@attach feedback("CitySpread", () => ({ selected, cities }))}>
  {#each entries as city (city.id)}
    <button type="button" data-ping={`city:${city.id}`} aria-pressed={selected === city.id} onclick={() => onpick(city.id)}>
      <CityBadge city={city.id} labeled />{city.name}
      {@render marker?.(city.id)}
    </button>
  {/each}
</div>

<style>
  div { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--city-width, 10rem)), 1fr)); gap: var(--space-1); }
  button { transition: color var(--duration-fast), background-color var(--duration-fast); display: flex; align-items: center; text-align: left; gap: var(--space-1); font-size: var(--font-size-body); cursor: pointer; background: var(--surface-manila); color: var(--ink-paper); padding-right: var(--space-1); line-height: 1.1; }
  button { scroll-snap-align: start; }
  button:hover, button[aria-pressed="true"] { color: var(--ink-primary); background: var(--surface-desk); }
  button[aria-pressed="true"]::after { content: "✓"; margin-left: auto; }
  @media (any-pointer: coarse) {
    button { min-height: var(--touch-target); }
  }
</style>
