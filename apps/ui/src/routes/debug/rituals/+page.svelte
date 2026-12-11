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
    padding: 0.85rem 1.35rem 1rem;
    display: grid;
    gap: 0.62rem;
  }

  .bench-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.45rem;
  }

  .ctrl-group {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .ctrl {
    padding: 0.28rem 0.56rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-xs);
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
