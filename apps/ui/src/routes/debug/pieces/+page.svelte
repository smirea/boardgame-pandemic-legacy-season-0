<script lang="ts">
  import { onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import PieceStudio from "#lib/pieces/PieceStudio.svelte";
  import { loadDeskModels, type DeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.pieces;

  let palette = $state<Palette>();
  let models = $state.raw<DeskModels>();

  onMount(async () => {
    const read = readPalette();
    const [loaded] = await Promise.all([loadDeskModels(), loadPaintFonts(read)]);
    models = loaded;
    palette = read;
  });
</script>

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<div class="page">
  <BenchHeader slug="pieces" lede={entry.summary} />
  {#if palette && models}
    <PieceStudio {palette} {models} />
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-6) var(--space-8) var(--space-10);
  }
</style>
