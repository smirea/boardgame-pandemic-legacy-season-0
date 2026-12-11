<script lang="ts">
  import { onMount } from "svelte";
  import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import TableHudOverlay, { type HudEra } from "#lib/hud/TableHudOverlay.svelte";
  import { loadDeskModels, type DeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  let palette = $state<Palette>();
  let models = $state.raw<DeskModels>();
  let mapBase = $state.raw<HTMLImageElement>();
  let symptomArt = $state.raw<HTMLImageElement>();
  let era = $state<HudEra>("april");
  let seatCount = $state<2 | 3 | 4>(4);

  onMount(async () => {
    const read = readPalette();
    const [loadedModels, loadedMap, loadedSymptom] = await Promise.all([
      loadDeskModels(),
      loadMapBase(),
      loadImageAsset("/art/cards/symptom-memory.webp").catch(() => undefined),
      loadPaintFonts(read),
    ]);
    models = loadedModels;
    mapBase = loadedMap;
    symptomArt = loadedSymptom;
    palette = read;
  });
</script>

<svelte:head>
  <title>Tabletop HUD, Hand & Turn Controls — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <BenchHeader slug="hud" compact />

  <div class="bench-controls">
    <div class="ctrl-group" role="group" aria-label="Era complexity">
      <button type="button" class="ctrl" aria-pressed={era === "prologue"} onclick={() => (era = "prologue")}>
        Prologue (Minimal)
      </button>
      <button type="button" class="ctrl" aria-pressed={era === "april"} onclick={() => (era = "april")}>
        April (Symptoms + Dual Passport)
      </button>
      <button type="button" class="ctrl" aria-pressed={era === "september"} onclick={() => (era = "september")}>
        September (PEARL + Satellites + Restrictions)
      </button>
    </div>

    <div class="ctrl-group" role="group" aria-label="Seat count">
      {#each ([2, 3, 4] as const) as count (count)}
        <button type="button" class="ctrl" aria-pressed={seatCount === count} onclick={() => (seatCount = count)}>
          {count} Seats
        </button>
      {/each}
    </div>
  </div>

  {#if palette && models && mapBase}
    <TableHudOverlay {palette} {models} {mapBase} initialSymptomArt={symptomArt} {era} {seatCount} />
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
    justify-content: space-between;
    gap: var(--space-2);
  }

  .ctrl-group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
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
