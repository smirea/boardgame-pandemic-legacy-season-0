<script lang="ts">
  import { onMount } from "svelte";
  import Character3DStudio from "#lib/characters3d/Character3DStudio.svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG["characters-3d"];

  let palette = $state<Palette>();

  onMount(async () => {
    const read = readPalette();
    await loadPaintFonts(read);
    palette = read;
  });
</script>

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<div class="page">
  <BenchHeader slug="characters-3d" lede={entry.summary} compact />
  {#if palette}
    <Character3DStudio {palette} />
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-6) var(--space-8);
  }
</style>
