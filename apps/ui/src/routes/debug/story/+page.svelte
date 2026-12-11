<script lang="ts">
  import { onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import DebriefStoryStage from "#lib/story/DebriefStoryStage.svelte";
  import { DEBRIEF_HIGHLIGHTS, type StoryMode } from "#lib/story/storyData.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.story;
  let palette = $state<Palette>();
  let mode = $state<StoryMode>("theater");
  let debriefNumber = $state(123);
  let spoilerMask = $state(true);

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
  <BenchHeader slug="story" compact />

  <div class="bench-controls">
    <div class="ctrl-group" role="group" aria-label="Story surface mode">
      <button type="button" class="ctrl" aria-pressed={mode === "theater"} onclick={() => (mode = "theater")}>
        Espionage Story Theater
      </button>
      <button type="button" class="ctrl" aria-pressed={mode === "debrief"} onclick={() => (mode = "debrief")}>
        Debrief Book N4245.4
      </button>
      <button type="button" class="ctrl" aria-pressed={mode === "reports"} onclick={() => (mode = "reports")}>
        Field Reports (File or Rip)
      </button>
      <button type="button" class="ctrl" aria-pressed={mode === "forks"} onclick={() => (mode = "forks")}>
        Synced Moral Forks
      </button>
    </div>

    {#if mode === "debrief"}
      <div class="ctrl-group" role="group" aria-label="Debrief highlights and spoiler mask">
        {#each DEBRIEF_HIGHLIGHTS.slice(0, 5) as beat (beat.number)}
          <button
            type="button"
            class="ctrl"
            aria-pressed={debriefNumber === beat.number}
            onclick={() => (debriefNumber = beat.number)}
          >
            {beat.label}
          </button>
        {/each}
        <button type="button" class="ctrl" aria-pressed={spoilerMask} onclick={() => (spoilerMask = !spoilerMask)}>
          {spoilerMask ? "Spoilers Masked" : "Spoilers Open"}
        </button>
      </div>
    {/if}
  </div>

  {#if palette}
    <DebriefStoryStage {palette} bind:mode bind:debriefNumber {spoilerMask} />
  {/if}
</main>

<style>
  .bench {
    padding: var(--space-2) var(--space-5) var(--space-2);
    display: grid;
    gap: var(--space-1-5);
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
