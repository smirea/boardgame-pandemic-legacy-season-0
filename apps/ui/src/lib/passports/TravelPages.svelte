<script lang="ts">
  import { earned, pack, REGIONS, sameBook, travelAwards, type Wardrobe, type Booklet } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { citiesByRegion, paintSingleVisaStamp, VISA_STAMPS_PER_PAGE, type TravelStamp } from "./passportData.ts";
  let {
    palette,
    book,
    wardrobe,
    stamps,
    index,
  }: { palette: Palette; book: Booklet; wardrobe?: Wardrobe; stamps: TravelStamp[]; index: number } = $props();
  const groups = $derived(citiesByRegion(stamps));
  const awards = $derived(travelAwards.filter((a) => sameBook(a, book)));
  const worldAward = $derived(awards.find((a) => a.region === "world")!);
  const spread = $derived(stamps.slice(index * 2 * VISA_STAMPS_PER_PAGE, (index + 1) * 2 * VISA_STAMPS_PER_PAGE));
  function imprint(stamp: TravelStamp, seed: number) {
    return (canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Cannot print entry stamp");
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      paintSingleVisaStamp(ctx, palette, stamp, seed);
    };
  }
</script>

{#if index < 0}
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <defs><RegionPatternDefs prefix="travel" /></defs>
  </svg>
  {#each [0, 1] as side (side)}
    <section class="tally" {@attach feedback("RegionalTally", () => ({ side }))}>
      <h2>{side ? "Travel awards" : "Entry register"} <em>{stamps.length} / {pack.cities.length}</em></h2>
      {#each REGIONS.slice(side * 3, side * 3 + 3) as region (region)}
        {@const group = groups[region]}
        {@const award = awards.find((a) => a.region === region)!}
        {@const complete = wardrobe ? earned(wardrobe, award) : group.visitedCount === group.cities.length}
        <article>
          <h3>
            <svg viewBox="0 0 48 28" aria-hidden="true">
              <rect width="48" height="28" fill={palette.region[region].color} />
              <rect width="48" height="28" fill={`url(#travel-${REGION_TOKENS[region].patternId})`} />
            </svg>
            {group.label} · {group.visitedCount}/{group.cities.length}
            <em class:complete>{complete ? "✓ " + award.item.label : "Small piece"}</em>
          </h3>
          <ul>
            {#each group.cities as city (city.name)}
              <li class:visited={city.visited}>{city.visited ? "✓" : "○"} {city.name}</li>
            {/each}
          </ul>
        </article>
      {/each}
      <footer>
        {#if side === 0}Each booklet earns its own stamps on arrival.
        {:else if wardrobe ? earned(wardrobe, worldAward) : stamps.length === pack.cities.length}✓ {worldAward.item
            .label} · Shared wardrobe
        {:else}All 48 cities unlock a tailored outfit.{/if}
      </footer>
    </section>
  {/each}
{:else}
  {#each [0, 1] as side (side)}
    <section class="visas" {@attach feedback("TravelStamps", () => ({ side, index }))}>
      <h2>Visas <em>{index * 2 + side + 1}</em></h2>
      <div class="stamps">
        {#each spread.slice(side * VISA_STAMPS_PER_PAGE, (side + 1) * VISA_STAMPS_PER_PAGE) as stamp, i (stamp.city)}
          <canvas
            aria-label={stamp.city + " " + stamp.date}
            width="336"
            height="208"
            style:rotate={stamp.tilt + "rad"}
            {@attach imprint(stamp, side * VISA_STAMPS_PER_PAGE + i + index * 2 * VISA_STAMPS_PER_PAGE)}
          ></canvas>
        {/each}
      </div>
      {#if !stamps.length && side === 0}<p>Travel under this alias to collect entry stamps.</p>{/if}
    </section>
  {/each}
{/if}

<style>
  section {
    min-height: 0;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    line-height: 1.18;
    font-size: var(--font-size-body);
  }
  h2,
  h3 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--surface-passport-allied);
    border-bottom: 1px solid var(--ink-stamp-neutral);
    padding-bottom: var(--space-1);
    margin-bottom: var(--space-1-5);
  }
  h2 {
    font-size: var(--font-size-overlay-title);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  h3 {
    font-size: var(--font-size-card-title);
  }
  em {
    margin-left: auto;
    font-weight: 600;
    font-size: var(--font-size-body);
  }
  .complete,
  .visited {
    color: var(--ink-stamp-soviet);
  }
  h3 svg {
    width: 1.6rem;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
    list-style: none;
  }
  footer {
    margin-bottom: var(--space-3);
  }
  footer,
  p {
    font-style: italic;
    text-align: center;
    color: var(--surface-passport-neutral);
  }
  .stamps {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(3, 1fr);
    align-items: center;
    flex: 1;
    min-height: 0;
  }
  canvas {
    width: 100%;
    mix-blend-mode: multiply;
    scale: 1.14;
  }
  p {
    position: absolute;
    inset: 42% 0 auto;
  }
  @media (max-height: 780px) {
    ul {
      font-size: var(--font-size-label);
    }
  }
</style>
