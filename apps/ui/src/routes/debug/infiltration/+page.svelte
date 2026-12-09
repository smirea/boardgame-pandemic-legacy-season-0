<script lang="ts">
  import { pack } from "@repo/game";
  import type { InfiltrationSiteId } from "@repo/game";
  import { onMount } from "svelte";
  import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import InfiltrationBlueprint from "#lib/infiltration/InfiltrationBlueprint.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  const entry = DEBUG_ENDPOINT_BY_SLUG.infiltration;

  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();
  let agentImage = $state.raw<HTMLImageElement>();

  let siteId = $state<InfiltrationSiteId>("pearl");
  let openedPearlDoors = $state(14);
  let door41Slammed = $state(false);
  let portableComputer = $state(false);

  onMount(async () => {
    const read = readPalette();
    const [loadedMap, loadedAgent] = await Promise.all([
      loadMapBase(),
      loadImageAsset("/art/agents/agent-green.webp").catch(() => undefined),
      loadPaintFonts(read),
    ]);
    mapBase = loadedMap;
    agentImage = loadedAgent;
    palette = read;
  });
</script>

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<div class="page">
  <BenchHeader slug="infiltration" lede={entry.summary} compact />

  <!-- Bench-only scenario selector outside the production InfiltrationBlueprint surface -->
  <div class="bench-controls">
    <div class="site-tabs" role="group" aria-label="Infiltration site">
      {#each Object.values(pack.sites) as item (item.id)}
        <button
          type="button"
          class="bench-btn"
          aria-pressed={siteId === item.id}
          onclick={() => (siteId = item.id)}
        >
          <InlineSymbol id={item.requiredAffiliation} size="0.95rem" />
          <span>{item.name}</span>
        </button>
      {/each}
    </div>

    <div class="bench-toggles">
      {#if siteId === "pearl"}
        <label class="door-slider">
          <span>PEARL Doors: <strong>{openedPearlDoors}/14</strong></span>
          <input type="range" min="1" max="14" bind:value={openedPearlDoors} />
        </label>
        <button
          type="button"
          class="bench-btn"
          class:danger={door41Slammed}
          aria-pressed={door41Slammed}
          onclick={() => (door41Slammed = !door41Slammed)}
        >
          Door 41 Overlay
        </button>
      {/if}
      <button
        type="button"
        class="bench-btn"
        aria-pressed={portableComputer}
        onclick={() => (portableComputer = !portableComputer)}
      >
        Portable Computer (±1)
      </button>
    </div>
  </div>

  {#if palette && mapBase}
    <InfiltrationBlueprint
      {palette}
      {mapBase}
      {agentImage}
      {siteId}
      {openedPearlDoors}
      {door41Slammed}
      {portableComputer}
      onopenpearldoor={(door) => (openedPearlDoors = Math.max(openedPearlDoors, door))}
    />
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: 0.75rem;
    padding: 1.25rem 2rem 2rem;
  }

  .bench-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 0.9rem;
  }

  .site-tabs,
  .bench-toggles {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
  }

  .bench-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
    padding: 0.32rem 0.62rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.86rem;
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

  .door-slider {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.24rem 0.6rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-primary);
  }

  .door-slider input {
    width: 5.5rem;
    accent-color: var(--signal-attention);
  }
</style>
