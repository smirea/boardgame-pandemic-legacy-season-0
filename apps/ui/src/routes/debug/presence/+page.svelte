<script lang="ts">
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import PresenceSandbox from "#lib/presence/PresenceSandbox.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();

  onMount(async () => {
    const read = readPalette();
    const [loadedMap] = await Promise.all([loadMapBase(), loadPaintFonts(read)]);
    mapBase = loadedMap;
    palette = read;
  });
</script>

<svelte:head>
  <title>Multiplayer, Cursors, Drawings & Consensus — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <BenchHeader slug="presence" compact />
  {#if palette && mapBase}
    <PresenceSandbox {palette} {mapBase} />
  {/if}
</main>

<style>
  .bench {
    padding: var(--space-3-5) var(--space-5) var(--space-4);
    display: grid;
    gap: var(--space-2-5);
  }
</style>
