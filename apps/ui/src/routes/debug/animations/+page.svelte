<script lang="ts">
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import MotionLab from "#lib/motion/MotionLab.svelte";
  import { loadDeskModels, type DeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  let palette = $state<Palette>();
  let models = $state.raw<DeskModels>();
  let mapBase = $state.raw<HTMLImageElement>();

  onMount(async () => {
    const read = readPalette();
    const [loaded, loadedMap] = await Promise.all([loadDeskModels(), loadMapBase(), loadPaintFonts(read)]);
    models = loaded;
    mapBase = loadedMap;
    palette = read;
  });
</script>

<svelte:head>
  <title>Animations, Interactions & Tension — Season 0 /debug</title>
</svelte:head>

<main>
  <BenchHeader
    slug="animations"
    compact
    lede="Live 3D desk driven by the Stage/Sequence motion engine: pacing tiers, speed scrubbing, reverse-play Undo, pose continuity, focus-gated ambient pause, and living dread lights."
  />

  {#if palette && models && mapBase}
    <MotionLab {palette} {models} {mapBase} />
  {/if}
</main>

<style>
  main {
    padding: var(--space-5) var(--space-6) var(--space-12);
  }
</style>
