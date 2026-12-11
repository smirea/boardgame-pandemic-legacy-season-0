<script lang="ts">
  import { pack } from "@repo/game";
  import type { InfiltrationSiteId } from "@repo/game";
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import InfiltrationBlueprint, { type InfiltrationStagePreset } from "#lib/infiltration/InfiltrationBlueprint.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  const entry = DEBUG_ENDPOINT_BY_SLUG.infiltration;

  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();

  let siteId = $state<InfiltrationSiteId>("pearl");
  let stagePreset = $state<InfiltrationStagePreset>("fresh");
  let door41Slammed = $state(false);
  let portableComputer = $state(false);

  const PRESETS: readonly { id: InfiltrationStagePreset; label: string }[] = [
    { id: "fresh", label: "Fresh Entry (Hidden)" },
    { id: "mid-raid", label: "Mid-Raid (Monitoring Peek)" },
    { id: "revealed", label: "Full Blueprint (Revealed)" },
  ];

  onMount(async () => {
    const read = readPalette();
    const [loadedMap] = await Promise.all([loadMapBase(), loadPaintFonts(read)]);
    mapBase = loadedMap;
    palette = read;
  });
</script>

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<div class="page">
  <BenchHeader slug="infiltration" lede={entry.summary} compact />

  <div class="bench-controls">
    <div class="site-tabs" role="group" aria-label="Infiltration site">
      {#each Object.values(pack.sites) as item (item.id)}
        <button
          type="button"
          class="bench-btn"
          aria-pressed={siteId === item.id}
          onclick={() => (siteId = item.id)}
        >
          <InlineSymbol id={item.requiredAffiliation} size="base" />
          <span>{item.name}</span>
        </button>
      {/each}
    </div>

    <div class="bench-toggles">
      <div class="site-tabs" role="group" aria-label="Hidden vs revealed stage">
        {#each PRESETS as p (p.id)}
          <button
            type="button"
            class="bench-btn"
            aria-pressed={stagePreset === p.id}
            onclick={() => (stagePreset = p.id)}
          >
            {p.label}
          </button>
        {/each}
      </div>

      {#if siteId === "pearl" && stagePreset !== "fresh"}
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
    <InfiltrationBlueprint {palette} {mapBase} {siteId} {stagePreset} {door41Slammed} {portableComputer} />
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-1-5);
    padding: var(--space-2) var(--space-5) var(--space-2-5);
  }

  .bench-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-3-5);
  }

  .site-tabs,
  .bench-toggles {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1-5);
  }

  .bench-btn {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1-5) var(--space-2-5);
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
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
