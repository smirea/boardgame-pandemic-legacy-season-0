<script lang="ts">
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import LegacyDeckReader from "#lib/legacy/LegacyDeckReader.svelte";
  import { LEGACY_SHOWCASE_IDS } from "#lib/legacy/legacyData.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG["legacy-deck"];
  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();
  let cardId = $state("legacy/00-01");

  onMount(async () => {
    const read = readPalette();
    const [loadedMap] = await Promise.all([loadMapBase(), loadPaintFonts(read)]);
    mapBase = loadedMap;
    palette = read;
  });
</script>

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <BenchHeader slug="legacy-deck" compact />

  <div class="bench-controls" role="group" aria-label="Jump to canonical Legacy Deck beats">
    {#each LEGACY_SHOWCASE_IDS as item (item.id)}
      <button
        type="button"
        class="ctrl"
        aria-pressed={cardId === item.id}
        onclick={() => (cardId = item.id)}
      >
        {item.label}
      </button>
    {/each}
  </div>

  {#if palette}
    <LegacyDeckReader {palette} {mapBase} bind:cardId />
  {/if}
</main>

<style>
  .bench {
    padding: var(--space-3-5) var(--space-5) var(--space-4);
    display: grid;
    gap: var(--space-2-5);
  }

  .bench-controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .ctrl {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .ctrl:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .ctrl[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
  }
</style>
