<script lang="ts">
  import { pack, PASSPORT_COLORS } from "@repo/game";
  import { onDestroy } from "svelte";
  import ParcelPrint from "./ParcelPrint.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { PrintFailures } from "#lib/cards/print.ts";
  import PieceTray from "#lib/pieces/PieceTray.svelte";
  import SecurityToken from "#lib/pieces/SecurityToken.svelte";
  import { loadDeskModels, type DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import type { Sample } from "./parcelPieces.ts";

  let { sample, palette, failures }: { sample: Sample; palette: Palette; failures: PrintFailures } = $props();
  let models = $state.raw<DeskModels>();
  let current = true;

  function load() {
    loadDeskModels().then(result => {
      if (!current) return;
      models = result;
      failures.delete(load);
    }, () => {
      if (current) failures.set(load, "piece models");
    });
  }

  $effect(() => {
    if (sample.kind === "miniature") load();
  });
  onDestroy(() => {
    current = false;
    failures.delete(load);
  });
</script>

<span class="sample" class:ticket={sample.kind === "strip"} class:large={sample.kind === "satellite-cards" || sample.kind === "sealed" || (sample.kind === "miniature" && sample.id === "satellite")} inert>
  {#if sample.kind === "miniature"}
    {#if models}
      <PieceTray {palette} {models} items={[{ kind: "miniature", id: sample.id, label: sample.id }]}
        columns={1} angle={-24} pilot={PASSPORT_COLORS[0]} highlighted={false} />
    {/if}
  {:else if sample.kind === "security"}
    <SecurityToken {palette} box={sample.box} symbol={null} />
  {:else if sample.kind === "satellite-cards"}
    <span class="fan">
      {#each pack.satellites as card (card.id)}
        <span><PlayingCard card={getCard(card.id)} stock={{ palette, failures }} thumbnail /></span>
      {/each}
    </span>
  {:else if sample.kind === "sealed"}
    <span class="sealed" style:background-image={`url(${paperTextureUrl(palette, "manila-deep")})`}><span>0005</span></span>
  {:else}
    <span class={sample.kind}><ParcelPrint src={sample.src} {failures} /></span>
  {/if}
</span>

<style>
  .sample {
    flex: none;
    display: grid;
    place-items: center;
    width: var(--sample-width, 4rem);
    height: var(--sample-height, 3.25rem);
    filter: drop-shadow(0 0.15rem 0.12rem var(--border-paper));
  }
  .large { width: 8.25rem; height: 7rem; }
  .ticket { width: 6rem; }
  .disc { width: 2.25rem; height: 2.25rem; border-radius: 50%; overflow: hidden; }
  .strip { width: 100%; transform: rotate(-4deg); }
  .fan { display: flex; transform: rotate(-5deg); }
  .fan span { width: 4.25rem; }
  .fan span + span { margin-left: calc(-1 * var(--space-14)); }
  .sealed {
    display: grid;
    align-items: center;
    width: 4.5rem;
    aspect-ratio: 5 / 7;
    background-size: cover;
    transform: rotate(-5deg);
    box-shadow: 0 0.24rem var(--surface-security-paper), 0 0.45rem var(--surface-manila-deep), var(--shadow-slip);
  }
  .sealed span {
    background: var(--signal-espionage-deep);
    color: var(--surface-sticker);
    font-weight: 700;
    font-size: var(--font-size-body);
    font-family: var(--font-typewriter);
    text-align: center;
  }
</style>
