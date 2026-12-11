<script lang="ts">
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import ScenarioWorkbench, { type WorkbenchTab } from "#lib/workbench/ScenarioWorkbench.svelte";

  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();
  let tab = $state<WorkbenchTab>("scenarios");

  onMount(async () => {
    const read = readPalette();
    const [loadedMap] = await Promise.all([loadMapBase(), loadPaintFonts(read)]);
    mapBase = loadedMap;
    palette = read;
  });
</script>

<svelte:head>
  <title>Scenarios, Studio & Replays — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <BenchHeader slug="workbench" compact />

  <div class="bench-controls" role="group" aria-label="Workbench tool view">
    <button type="button" class="ctrl" aria-pressed={tab === "scenarios"} onclick={() => (tab = "scenarios")}>
      16 Milestone Scenarios
    </button>
    <button type="button" class="ctrl" aria-pressed={tab === "replay"} onclick={() => (tab = "replay")}>
      Dual-Mode Replay Viewer
    </button>
    <button type="button" class="ctrl" aria-pressed={tab === "archive"} onclick={() => (tab = "archive")}>
      Printed Scans Archive (/api/scans)
    </button>
  </div>

  {#if palette}
    <ScenarioWorkbench {palette} {mapBase} {tab} />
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
    padding: var(--space-1) var(--space-2-5);
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .ctrl[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
  }
</style>
