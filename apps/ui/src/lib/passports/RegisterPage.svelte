<script lang="ts">
  import type { EntryStamp } from "@repo/game";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { TALLY_COLUMNS, VISA_STAMPS_PER_PAGE, citiesByRegion } from "./passportData.ts";
  import Impression from "./travel/Impression.svelte";

  const prefix = $props.id();
  let { palette, stamps, side, page, tally }: {
    palette: Palette;
    stamps: EntryStamp[];
    side: number;
    page: number;
    tally: boolean;
  } = $props();
  const start = $derived(((page - 1) * 2 + side) * VISA_STAMPS_PER_PAGE);
  const groups = $derived(citiesByRegion(stamps));
</script>

{#if tally}
  <svg width="0" height="0" aria-hidden="true"><defs><RegionPatternDefs {prefix} /></defs></svg>
  <section aria-label="Regional register">
    {#each TALLY_COLUMNS[side]! as region (region)}
      {@const group = groups[region]}
      <article>
        <h3>
          <svg width="32" height="24" aria-hidden="true">
            <rect width="100%" height="100%" fill={'url(#' + prefix + '-' + REGION_TOKENS[region].patternId + ')'} />
          </svg>
          {group.label}
          <strong>{group.visitedCount} / {group.cities.length}</strong>
        </h3>
        <ul>
          {#each group.cities as city (city.name)}
            <li class:visited={city.visited}><i>{city.visited ? "✓" : ""}</i>{city.name}</li>
          {/each}
        </ul>
      </article>
    {/each}
  </section>
{:else}
  <section class="visas" aria-label="Visas">
    {#each stamps.slice(start, start + VISA_STAMPS_PER_PAGE) as entry, i (entry.city)}
      <Impression {palette} visit={{ entry, index: start + i }} />
    {/each}
  </section>
{/if}

<style>
  section { height: 100%; display: flex; flex-direction: column; justify-content: space-evenly; }
  .visas {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(3, 1fr);
    align-items: center;
    gap: var(--space-2);
  }
  h3 {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    font-size: var(--font-size-overlay-title);
    border-bottom: 0.2rem double var(--surface-ashtray);
    margin-bottom: var(--space-2);
  }
  strong { margin-left: auto; font-variant-numeric: tabular-nums; }
  ul { display: grid; grid-template-columns: repeat(2, 1fr); }
  li { font-size: var(--font-size-card-title); color: var(--ink-paper-muted); }
  i { display: inline-block; width: 1em; }
  .visited { color: var(--surface-passport-neutral); font-style: italic; }
</style>
