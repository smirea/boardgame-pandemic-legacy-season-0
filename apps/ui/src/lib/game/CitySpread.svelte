<script lang="ts">
  import type { Snippet } from "svelte";
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { agentLabel, atAgentLimit, cityContext, incidentWarning, surveillanceLabel, type PublicCities } from "#lib/board/cityInfo.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let { cities, selected, unavailable, destinations, blockedOnArrival, marker, onpick }: {
    cities: readonly CityId[];
    selected?: CityId | readonly CityId[];
    unavailable?: ReadonlySet<CityId>;
    destinations?: PublicCities;
    blockedOnArrival?: (city: CityId) => boolean;
    marker?: Snippet<[CityId]>;
    onpick: (city: CityId) => void;
  } = $props();
  const prefix = $props.id();
  const entries = $derived(cities.map((id) => pack.cityById[id]).sort((a, b) => a.name.localeCompare(b.name)));
  const dense = $derived(cities.length > 8);
  const risk = $derived(destinations && cities.some(id => atAgentLimit(destinations[id])));
</script>

<svg width="0" height="0" aria-hidden="true"><defs><RegionPatternDefs {prefix} /></defs></svg>
{#if risk}
  <strong class="warning" id={prefix + "-risk"}><InlineSymbol id="incident" /> {incidentWarning}</strong>
{/if}
<div class:dense={destinations && dense} {@attach feedback("CitySpread", () => ({ selected, cities }))}>
  {#each entries as city (city.id)}
    {@const state = destinations?.[city.id]}
    {@const full = state && atAgentLimit(state)}
    {@const blocked = state && blockedOnArrival?.(city.id)}
    <button type="button" disabled={unavailable?.has(city.id)} aria-describedby={full ? prefix + "-risk" : undefined}
      aria-label={state && [city.name, cityContext(city.id), agentLabel(state), surveillanceLabel(state), blocked && "No Neutralize"].filter(Boolean).join(" · ")}
      aria-pressed={typeof selected === "string" ? selected === city.id : !!selected?.includes(city.id)} onclick={() => onpick(city.id)}>
      <svg width="12" height="28" aria-label={pack.regionNames[city.region]}>
        <rect width="100%" height="100%" fill={`url(#${prefix}-${REGION_TOKENS[city.region].patternId})`} />
      </svg>
      {#if state}
        {@const compact = blocked && dense}
        <span class="route">
          <span class="city"><InlineSymbol id={city.affiliation} labeled />{city.name}</span>
          <span class="counts" class:compact>
            <span class:full>
              <InlineSymbol id="agent" />{compact ? state.agents : agentLabel(state)}
            </span>
            <span>
              <InlineSymbol id="surveillance" />{blocked || dense ? state.effectiveSurveillance : surveillanceLabel(state)}
            </span>
            {#if blocked}<strong>No Neutralize</strong>{/if}
          </span>
        </span>
      {:else}
        <InlineSymbol id={city.affiliation} labeled />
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
  .route { padding-block: var(--space-0-5); font-weight: 600; }
  .city, .counts, .counts > span { display: flex; align-items: center; gap: var(--space-1); }
  .counts { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; font-weight: 500; gap: var(--space-2); }
  .counts strong, .warning { font-family: var(--font-display); }
  .warning { font-size: var(--font-size-body); }
  .compact, .compact > span { gap: var(--space-0-5); }
  .dense .route { padding-block: 0; }
  .full { background: var(--signal-espionage-deep); color: var(--ink-primary); font-weight: 700; }
</style>
