<script lang="ts">
  import { onMount } from "svelte";
  import AudioConsole from "#lib/audio/AudioConsole.svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.audio;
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

<main class="bench">
  <BenchHeader slug="audio" compact />
  {#if palette}
    <AudioConsole {palette} />
  {/if}
</main>

<style>
  .bench {
    padding: 0.9rem 1.35rem 1rem;
    display: grid;
    gap: 0.68rem;
  }
</style>
