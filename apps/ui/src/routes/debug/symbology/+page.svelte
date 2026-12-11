<script lang="ts">
  import { onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { isEditableTarget } from "#lib/debug/keys.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import SymbologySpecimen from "#lib/symbols/SymbologySpecimen.svelte";

  let palette = $state<Palette>();
  let selectedScan = $state(0);

  onMount(async () => {
    const read = readPalette();
    await loadPaintFonts(read);
    palette = read;
  });

  function handleKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectedScan = (selectedScan + 3) % 4;
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      selectedScan = (selectedScan + 1) % 4;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
  <title>Symbology, Tooltips & Scan Peek — Season 0 /debug</title>
</svelte:head>

<main>
  <BenchHeader
    slug="symbology"
    lede="Production inline glyphs, hover-into-card security-paper inspection slips, live @repo/game reject() refusals, and upright original scan peeks over the 1962 walnut desk."
  />

  {#if palette}
    <SymbologySpecimen {palette} bind:selectedScan />
  {/if}
</main>

<style>
  main {
    max-width: 82rem;
    padding: var(--space-6) var(--space-8) var(--space-14);
  }
</style>
