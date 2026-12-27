<script lang="ts">
  import { onMount } from "svelte";
  import { pack, type CityId } from "@repo/game";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { actor, quietArrival } from "#lib/motion/layout.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";

  let { cities, assets, deal = false }: {
    cities: CityId[];
    assets: DeskAssetBundle;
    deal?: boolean;
  } = $props();

  const restored = quietArrival();
  const stack = actor("sheet", "trial-deck");
  onMount(() => {
    if (deal && !restored) soundscape.playFoley("card-deal");
  });
</script>

<div class={['trials', { deal }]} role="group" aria-label="Trial cities">
  <h2 class={{ dealt: deal }} data-motion={deal ? actor("dialogue", "trial-title") : undefined}>
    {#if deal}{pack.regionNames[pack.cityById[cities[0]!].region]} · Trial cities{:else}Trial cities{/if}
  </h2>
  {#if deal}
    <div class="deck" data-motion={stack}>
      <div class="stock"><PlayingCard stock={assets} card={null} reverse /></div>
    </div>
  {/if}
  {#each cities as city, i (city)}
    <div class={['face', { dealt: deal }]} data-trial-city={city} data-ping={`trial:${city}`} data-motion={deal ? actor("sheet", "trial/" + city) : undefined}
      data-deal-from={deal ? stack : undefined} data-deal-index={deal ? i : undefined}>
      <PlayingCard stock={assets} card={getCard(`player/${city}`)} />
      {#if !deal}<span>{pack.cityById[city].name}</span>{/if}
    </div>
  {/each}
</div>

<style>
  .trials { display: flex; align-items: center; justify-content: center; gap: var(--space-4); text-align: center; }
  h2 { font-weight: 700; font-size: var(--font-size-sheet-title); font-family: var(--font-display); text-transform: uppercase; }
  .face { width: 8rem; }
  span { display: block; margin-top: var(--space-1); font-size: var(--font-size-control); }
  .deal { flex-wrap: wrap; max-width: 76rem; gap: var(--space-6); }
  h2.dealt { width: 100%; text-align: center; margin-bottom: var(--space-4); font-size: var(--font-size-hero); }
  .face.dealt { width: 13rem; box-shadow: var(--shadow-document); border-radius: 0.7rem; }
  .deck { width: 10rem; margin-right: var(--space-5); }
  .stock {
    border-radius: 0.6rem; transform: rotate(-5deg);
    box-shadow: 0 0.17rem var(--surface-manila-deep), 0 0.3rem var(--surface-security-paper), 0 0.45rem var(--surface-manila-deep), var(--shadow-document);
  }
</style>
