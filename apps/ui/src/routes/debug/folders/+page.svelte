<script lang="ts">
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import FoldersArchive, { type ArchiveEra, type FolderTab } from "#lib/folders/FoldersArchive.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();
  let tab = $state<FolderTab>("intelligence");
  let era = $state<ArchiveEra>("june");

  onMount(async () => {
    const read = readPalette();
    const [loadedMap] = await Promise.all([loadMapBase(), loadPaintFonts(read)]);
    mapBase = loadedMap;
    palette = read;
  });
</script>

<svelte:head>
  <title>Folders, Field Manual & Archives — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <BenchHeader slug="folders" compact />

  <div class="bench-controls">
    <div class="ctrl-group" role="group" aria-label="Archive container">
      <button type="button" class="ctrl" aria-pressed={tab === "intelligence"} onclick={() => (tab = "intelligence")}>
        Intelligence Folder
      </button>
      <button type="button" class="ctrl" aria-pressed={tab === "personnel"} onclick={() => (tab = "personnel")}>
        Personnel Folder
      </button>
      <button type="button" class="ctrl" aria-pressed={tab === "manual"} onclick={() => (tab = "manual")}>
        Field Manual N4245.3 (A–BB)
      </button>
      <button type="button" class="ctrl" aria-pressed={tab === "calendar"} onclick={() => (tab = "calendar")}>
        1962 Game Calendar
      </button>
    </div>

    <div class="ctrl-group" role="group" aria-label="Campaign progress era">
      <button type="button" class="ctrl" aria-pressed={era === "prologue"} onclick={() => (era = "prologue")}>
        Prologue
      </button>
      <button type="button" class="ctrl" aria-pressed={era === "june"} onclick={() => (era = "june")}>
        June (Mid-Campaign)
      </button>
      <button type="button" class="ctrl" aria-pressed={era === "december"} onclick={() => (era = "december")}>
        December (Full)
      </button>
    </div>
  </div>

  {#if palette}
    <FoldersArchive {palette} {mapBase} {tab} {era} />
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
