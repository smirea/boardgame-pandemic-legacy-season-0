<script lang="ts">
  import { onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import RitualBench, { type RitualKind } from "#lib/rituals/RitualBench.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.rituals;
  let palette = $state<Palette>();
  let ritual = $state<RitualKind>("card-tear");
  let syncedWitness = $state(true);

  const RITUALS: readonly { id: RitualKind; label: string }[] = [
    { id: "card-tear", label: "Destroy Budget Card" },
    { id: "foil-burn", label: "Cover Foil & Burn" },
    { id: "contact-strike", label: "Dead Contact (D139)" },
    { id: "sticker-press", label: "Infection Sticker (D105)" },
    { id: "nz-briefcase", label: "NZ Briefcase (Door 14)" },
    { id: "heavy-destroy", label: "Destroy Box 0005" },
  ];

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
  <BenchHeader slug="rituals" compact />

  <div class="bench-controls">
    <div class="ctrl-group" role="group" aria-label="Select tactile ritual">
      {#each RITUALS as item (item.id)}
        <button type="button" class="ctrl" aria-pressed={ritual === item.id} onclick={() => (ritual = item.id)}>
          {item.label}
        </button>
      {/each}
    </div>

    <button
      type="button"
      class="ctrl"
      aria-pressed={syncedWitness}
      onclick={() => (syncedWitness = !syncedWitness)}
    >
      {syncedWitness ? "4-Seat Witness: ON" : "Solo Mode"}
    </button>
  </div>

  {#if palette}
    <RitualBench {palette} {ritual} {syncedWitness} />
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
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .ctrl[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
  }
</style>
