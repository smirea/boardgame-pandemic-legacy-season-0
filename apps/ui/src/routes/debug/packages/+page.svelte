<script lang="ts">
  import { onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import PackageVault, { type BoxEraPreset, type PackageSurface } from "#lib/packages/PackageVault.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.packages;
  let palette = $state<Palette>();
  let surface = $state<PackageSurface>("box");
  let era = $state<BoxEraPreset>("september-0003");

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
  <BenchHeader slug="packages" compact />

  <div class="bench-controls">
    <div class="ctrl-group" role="group" aria-label="Package surface">
      <button type="button" class="ctrl" aria-pressed={surface === "box"} onclick={() => (surface = "box")}>
        1962 Game Box & Tray
      </button>
      <button type="button" class="ctrl" aria-pressed={surface === "doors"} onclick={() => (surface = "doors")}>
        Manila Dossier Folios (I–III)
      </button>
    </div>

    {#if surface === "box"}
      <div class="ctrl-group" role="group" aria-label="Game Box campaign state">
        <button type="button" class="ctrl" aria-pressed={era === "prologue"} onclick={() => (era = "prologue")}>
          Prologue (Closed Lid)
        </button>
        <button type="button" class="ctrl" aria-pressed={era === "september-0003"} onclick={() => (era = "september-0003")}>
          September · Missing 0003
        </button>
        <button type="button" class="ctrl" aria-pressed={era === "november-0005"} onclick={() => (era = "november-0005")}>
          November · Crushed 0005
        </button>
      </div>
    {/if}
  </div>

  {#if palette}
    <PackageVault {palette} {surface} {era} />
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
