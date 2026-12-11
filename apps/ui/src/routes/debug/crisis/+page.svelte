<script lang="ts">
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import CrisisStage, { type CrisisKind } from "#lib/crisis/CrisisStage.svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { loadDeskModels, type DeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  let palette = $state<Palette>();
  let models = $state.raw<DeskModels>();
  let mapBase = $state.raw<HTMLImageElement>();
  let crisis = $state<CrisisKind>("escalation");

  const CRISES: readonly { id: CrisisKind; label: string }[] = [
    { id: "escalation", label: "Escalation (4-Step)" },
    { id: "incident", label: "Incident Wave" },
    { id: "outbreak", label: "Chain Outbreak" },
    { id: "satellite", label: "Satellite Launch" },
    { id: "cover-mitigation", label: "Cover Mitigation" },
    { id: "forecast", label: "Forecast (6 Cards)" },
  ];

  onMount(async () => {
    const read = readPalette();
    const [loadedModels, loadedMap] = await Promise.all([loadDeskModels(), loadMapBase(), loadPaintFonts(read)]);
    models = loadedModels;
    mapBase = loadedMap;
    palette = read;
  });
</script>

<svelte:head>
  <title>Crises, Escalations & Turn Events — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <BenchHeader slug="crisis" compact />

  <div class="bench-controls" role="group" aria-label="Trigger gameplay crisis choreography">
    {#each CRISES as item (item.id)}
      <button type="button" class="ctrl" aria-pressed={crisis === item.id} onclick={() => (crisis = item.id)}>
        {item.label}
      </button>
    {/each}
  </div>

  {#if palette && models && mapBase}
    <CrisisStage {palette} {models} {mapBase} {crisis} />
  {/if}
</main>

<style>
  .bench {
    padding: var(--space-3) var(--space-5) var(--space-3-5);
    display: grid;
    gap: var(--space-2);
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
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .ctrl[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
  }
</style>
