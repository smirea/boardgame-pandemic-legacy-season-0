<script lang="ts">
  import { onMount } from "svelte";
  import { preloadAllSeatsAppearances } from "#lib/agents/identity.svelte.ts";
  import CastBoard from "#lib/characters/CastBoard.svelte";
  import { CAST_ROSTER, type CharacterId } from "#lib/characters/cast.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.characters;

  let palette = $state<Palette>();
  let selectedId = $state<CharacterId>("coop");
  let sabikUnmasked = $state(false);

  onMount(async () => {
    const read = readPalette();
    await Promise.all([loadPaintFonts(read), preloadAllSeatsAppearances()]);
    palette = read;
  });
</script>

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<div class="page">
  <BenchHeader slug="characters" lede={entry.summary} compact />

  <div class="bench-controls">
    <div class="btn-group" role="group" aria-label="Featured character">
      {#each CAST_ROSTER as member (member.id)}
        <button
          type="button"
          class="bench-btn"
          aria-pressed={selectedId === member.id}
          onclick={() => (selectedId = member.id)}
        >
          {member.name}
        </button>
      {/each}
    </div>

    {#if selectedId === "sabik"}
      <button
        type="button"
        class="bench-btn danger"
        aria-pressed={sabikUnmasked}
        onclick={() => (sabikUnmasked = !sabikUnmasked)}
      >
        {sabikUnmasked ? "November COdA Unmasked" : "Reveal November COdA"}
      </button>
    {/if}
  </div>

  {#if palette}
    <CastBoard {palette} bind:selectedId {sabikUnmasked} />
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: 0.55rem;
    padding: 0.85rem 1.5rem 1.15rem;
  }

  .bench-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 0.9rem;
  }

  .btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .bench-btn {
    padding: 0.32rem 0.68rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .bench-btn:hover {
    border-color: var(--signal-attention);
  }

  .bench-btn[aria-pressed="true"] {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .bench-btn.danger[aria-pressed="true"] {
    border-color: var(--signal-espionage);
    background: var(--signal-espionage);
    color: var(--surface-map-margin);
  }
</style>
