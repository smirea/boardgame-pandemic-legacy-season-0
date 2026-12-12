<script lang="ts">
  import type { Affiliation, PassportColor } from "@repo/game";
  import { onMount } from "svelte";
  import { preloadAllSeatsAppearances } from "#lib/agents/identity.svelte.ts";
  import { DEBUG_ENDPOINT_BY_SLUG } from "#lib/debug/catalog.ts";
  import PassportBooklet from "#lib/passports/PassportBooklet.svelte";
  import {
    BONUS_STAMP_CITIES,
    PASSPORT_PRESETS,
    burnPipIndex,
    getCoverTrack,
    type PassportEra,
    type TravelStamp,
  } from "#lib/passports/passportData.ts";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.passports;

  let palette = $state<Palette>();
  let seat = $state<PassportColor>("green");
  let era = $state<PassportEra>("august");
  let activeAffiliation = $state<Affiliation>("allied");
  let coverScratched = $state(0);
  let portrait = $state(true);
  let contactCrossedOut = $state(false);
  let chronicInfections = $state(0);
  let showTempAlias = $state(false);
  let pageMode = $state<"dossier" | "visas">("dossier");
  let extraStamps = $state<TravelStamp[]>([]);

  $effect(() => {
    void seat;
    void activeAffiliation;
    extraStamps = [];
  });

  function addTestStamp(stamp: TravelStamp) {
    const baseStamps = PASSPORT_PRESETS[seat][activeAffiliation].stamps;
    if (baseStamps.some((s) => s.city === stamp.city) || extraStamps.some((s) => s.city === stamp.city)) return;
    extraStamps = [...extraStamps, stamp];
    pageMode = "visas";
  }

  const SEATS: readonly PassportColor[] = ["black", "green", "pink", "white"];
  const ERAS: readonly { id: PassportEra; label: string }[] = [
    { id: "january", label: "Jan" },
    { id: "april", label: "Apr" },
    { id: "august", label: "Aug" },
  ];

  const activeTrack = $derived(getCoverTrack(seat, activeAffiliation));
  const activeBurnAt = $derived(burnPipIndex(activeTrack));
  const coverSteps = $derived([0, 2, 4, 6, activeBurnAt] as const);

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

  <div class="bench-controls">
    <a href="/debug">← Debug</a>
    <button type="button" class="bench-btn" aria-pressed={!portrait} onclick={() => { portrait = !portrait; chronicInfections = portrait ? 0 : 1; }}>Full equipment</button>
    <div class="btn-group" role="group" aria-label="Campaign stack era">
      {#each ERAS as item (item.id)}
        <button
          type="button"
          class="bench-btn"
          aria-pressed={era === item.id}
          onclick={() => (era = item.id)}
        >
          {item.label}
        </button>
      {/each}
    </div>

    <div class="btn-group" role="group" aria-label="Agent seat">
      {#each SEATS as color (color)}
        <button
          type="button"
          class="bench-btn"
          aria-pressed={seat === color}
          onclick={() => (seat = color)}
        >
          {color}
        </button>
      {/each}
    </div>

    <div class="btn-group" role="group" aria-label="Cover scratched presets">
      {#each coverSteps as pips (pips)}
        {@const isBurnBtn = pips === activeBurnAt}
        <button
          type="button"
          class="bench-btn"
          class:danger={isBurnBtn}
          aria-pressed={coverScratched === pips}
          onclick={() => {
            coverScratched = pips;
            showTempAlias = isBurnBtn;
          }}
        >
          {isBurnBtn ? `Burned (${pips})` : `Cover ${pips}`}
        </button>
      {/each}
    </div>

    <div class="btn-group">
      <button
        type="button"
        class="bench-btn"
        aria-pressed={pageMode === "visas"}
        onclick={() => (pageMode = pageMode === "dossier" ? "visas" : "dossier")}
      >
        {pageMode === "visas" ? "Visa Pages" : "Dossier Page"}
      </button>
      <button
        type="button"
        class="bench-btn"
        aria-pressed={contactCrossedOut}
        onclick={() => (contactCrossedOut = !contactCrossedOut)}
      >
        Dead Contact
      </button>
      {#if era === "august"}
        <button
          type="button"
          class="bench-btn"
          aria-pressed={chronicInfections > 0}
          onclick={() => (chronicInfections = (chronicInfections + 1) % 4)}
        >
          Chronic ({chronicInfections})
        </button>
      {/if}
      <button
        type="button"
        class="bench-btn"
        aria-pressed={showTempAlias}
        onclick={() => (showTempAlias = !showTempAlias)}
      >
        Temp Alias
      </button>
    </div>

    {#if pageMode === "visas"}
      <div class="btn-group" role="group" aria-label="Test border entry stamps">
        {#each BONUS_STAMP_CITIES as bonus (bonus.city)}
          {@const stamped =
            PASSPORT_PRESETS[seat][activeAffiliation].stamps.some((s) => s.city === bonus.city) ||
            extraStamps.some((s) => s.city === bonus.city)}
          <button type="button" class="bench-btn" disabled={stamped} onclick={() => addTestStamp(bonus)}>
            {stamped ? `✓ ${bonus.city}` : `+ ${bonus.city}`}
          </button>
        {/each}
      </div>
    {/if}
  </div>

  {#if palette}
    <PassportBooklet
      {portrait}
      {palette}
      {seat}
      {era}
      bind:activeAffiliation
      bind:coverScratched
      bind:contactCrossedOut
      {chronicInfections}
      bind:showTempAlias
      bind:pageMode
      {extraStamps}
    />
  {/if}
</div>

<style>
  .page { display: grid; height: 100dvh; grid-template-rows: auto minmax(0, 1fr); }

  .page :global(main) { height: 100%; }

  .bench-controls {
    display: flex;
    padding: var(--space-1) var(--space-2);
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1-5) var(--space-2-5);
  }

  .btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .bench-btn {
    padding: var(--space-1);
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .bench-btn:hover:not(:disabled) {
    border-color: var(--signal-attention);
  }

  .bench-btn:disabled {
    opacity: 0.45;
    cursor: default;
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
