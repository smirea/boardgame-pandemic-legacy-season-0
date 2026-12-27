<script lang="ts">
  import type { EntryStamp } from "@repo/game";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { TALLY_COLUMNS, VISA_STAMPS_PER_PAGE, citiesByRegion } from "./passportData.ts";
  import Impression from "./travel/Impression.svelte";

  let { palette, stamps, side, page, tally }: {
    palette: Palette;
    stamps: EntryStamp[];
    side: number;
    page: number;
    tally: boolean;
  } = $props();
  const start = $derived(((page - 1) * 2 + side) * VISA_STAMPS_PER_PAGE);
  const groups = $derived(citiesByRegion(stamps));
  const strokes = [
    "M1 6 C18 3.5 34 7.5 52 5 S84 3.5 99 5.5",
    "M1 4.5 C22 6.5 40 3 60 5.5 S88 6.5 99 4",
    "M1 5.5 C15 4 45 6.5 66 4.5 S90 5 99 6",
  ];
</script>

{#if tally}
  <section aria-label="Regional register">
    {#each TALLY_COLUMNS[side]! as region (region)}
      {const group = $derived(groups[region])}
      <article>
        <h3>
          <CityBadge {region} size="xl" />
          {group.label}
        </h3>
        <ul>
          {#each group.cities as city (city.name)}
            <li aria-label={city.visited ? city.name + ", visited" : undefined}>
              <span>
                {city.name}
                {#if city.visited}
                  <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" data-ink>
                    <path d={strokes[city.name.length % strokes.length]} />
                  </svg>
                {/if}
              </span>
            </li>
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
  ul { display: grid; grid-template-columns: repeat(2, 1fr); padding-left: var(--space-4); }
  li { font-size: var(--font-size-card-title); color: var(--ink-paper-muted); }
  li span { position: relative; display: inline-block; }
  @container booklet (width < 62rem) {
    section:not(.visas) {
      gap: var(--space-2); padding-bottom: var(--space-4);
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain;
    }
    h3 { font-size: var(--font-size-card-title); gap: var(--space-2); margin-bottom: var(--space-1); }
    ul { padding-left: var(--space-2); }
    li { font-size: var(--font-size-body); line-height: 1.14; }
  }
  li svg {
    position: absolute;
    left: -0.3em;
    top: 28%;
    width: calc(100% + 0.6em);
    height: 0.6em;
    overflow: visible;
    mix-blend-mode: multiply;
  }
  path {
    fill: none;
    stroke: var(--ink-stamp-soviet);
    stroke-width: 0.11rem;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
</style>
