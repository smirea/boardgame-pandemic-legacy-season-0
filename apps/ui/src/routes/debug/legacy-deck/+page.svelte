<script lang="ts">
  import { pack, type ReadingEntry } from "@repo/game";
  import { onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import { READING_DISPOSITIONS, isStoryReading } from "#lib/story/dispositions.ts";
  import LiveReadingOverlay from "#lib/story/LiveReadingOverlay.svelte";

  const ALL_LEGACY_IDS = [...pack.legacyDrawOrder, ...pack.sealedLegacyOrder];
  const STORY_LEGACY_IDS = ALL_LEGACY_IDS.filter((id) => isStoryReading(id));
  const AUTO_HANDLED_COUNT = ALL_LEGACY_IDS.length - STORY_LEGACY_IDS.length;

  let palette = $state<Palette>();
  let selectedId = $state(STORY_LEGACY_IDS[0]!);
  let steppedAside = $state(false);

  function monthOf(ref: string): number {
    const m = /(?:sealed-)?(\d{2})-/.exec(ref);
    return m ? Number(m[1]) : 0;
  }

  const activeReadings = $derived.by<readonly ReadingEntry[]>(() => {
    const card = pack.legacyArchive[selectedId];
    if (!card) throw new Error(`Missing legacy card "${selectedId}"`);
    const selectionId = STORY_LEGACY_IDS.indexOf(selectedId) + 1;
    if (selectionId <= 0) throw new Error(`Legacy card "${selectedId}" is not in STORY_LEGACY_IDS`);
    return [
      {
        id: selectionId,
        kind: "legacy",
        ref: selectedId,
        title: card.code,
        text: "",
        month: monthOf(selectedId),
        gameIndex: 0,
      },
    ];
  });

  onMount(async () => {
    const read = readPalette();
    await loadPaintFonts(read);
    palette = read;
  });
</script>

<svelte:head>
  <title>Legacy Deck & Briefings — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <div class="bench-bar">
    <BenchHeader slug="legacy-deck" compact />
    <div class="meta-line">
      <span>{STORY_LEGACY_IDS.length} story beats · {AUTO_HANDLED_COUNT} auto-handled ({Object.keys(READING_DISPOSITIONS).length} total refs classified)</span>
    </div>
    <div class="ctrl-group" role="group" aria-label="Story legacy cards">
      {#each STORY_LEGACY_IDS as id (id)}
        <button
          type="button"
          class="ctrl"
          aria-pressed={selectedId === id}
          onclick={() => {
            selectedId = id;
            steppedAside = false;
          }}
        >
          {id.replace(/^legacy\//, "")}
        </button>
      {/each}
    </div>
  </div>

  {#if palette}
    <LiveReadingOverlay
      {palette}
      readings={activeReadings}
      bind:steppedAside
      onack={() => {
        const idx = STORY_LEGACY_IDS.indexOf(selectedId);
        selectedId = STORY_LEGACY_IDS[(idx + 1) % STORY_LEGACY_IDS.length]!;
      }}
    />
  {/if}
</main>

<style>
  .bench {
    min-height: 100vh;
    background: var(--surface-desk);
  }

  .bench-bar {
    position: fixed;
    left: var(--space-4);
    right: var(--space-4);
    bottom: var(--space-3);
    z-index: var(--z-modal);
    display: grid;
    gap: var(--space-1-5);
    padding: var(--space-2) var(--space-3);
    background: var(--surface-panel);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-lifted);
  }

  .meta-line {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    color: var(--ink-muted);
  }

  .ctrl-group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    max-height: 7rem;
    overflow-y: auto;
  }

  .ctrl {
    padding: var(--space-0-5) var(--space-1-5);
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    cursor: pointer;
  }

  .ctrl[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
  }
</style>
