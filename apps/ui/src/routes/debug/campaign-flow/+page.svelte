<script lang="ts">
  import { onMount } from "svelte";
  import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import CampaignFlowStage, { type CampaignFlowPhase } from "#lib/campaign/CampaignFlowStage.svelte";
  import type { DeckArtSet } from "#lib/cards/deckCards.ts";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  let palette = $state<Palette>();
  let mapBase = $state.raw<HTMLImageElement>();
  let deckArt = $state.raw<DeckArtSet>({});
  let phase = $state<CampaignFlowPhase>("lobby");

  const PHASES: readonly { id: CampaignFlowPhase; label: string }[] = [
    { id: "lobby", label: "Table Lobby" },
    { id: "setup", label: "4-Stage Setup" },
    { id: "evaluation", label: "Post-Game Evaluation" },
    { id: "upkeep", label: "Spend Budget Upkeep" },
    { id: "finale", label: "December Finale & Annual Review" },
  ];

  onMount(async () => {
    const read = readPalette();
    const [loadedMap, eventAirlift, escalationAlert, satelliteOrbit, symptomMemory] = await Promise.all([
      loadMapBase(),
      loadImageAsset("/art/cards/event-airlift.webp").catch(() => undefined),
      loadImageAsset("/art/cards/escalation-alert.webp").catch(() => undefined),
      loadImageAsset("/art/cards/satellite-orbit.webp").catch(() => undefined),
      loadImageAsset("/art/cards/symptom-memory.webp").catch(() => undefined),
      loadPaintFonts(read),
    ]);
    mapBase = loadedMap;
    deckArt = { eventAirlift, escalationAlert, satelliteOrbit, symptomMemory };
    palette = read;
  });
</script>

<svelte:head>
  <title>Lobby, Setup, Upkeep & Finale — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <BenchHeader slug="campaign-flow" compact />

  <div class="bench-controls" role="group" aria-label="Campaign bookend flow phase">
    {#each PHASES as item (item.id)}
      <button type="button" class="ctrl" aria-pressed={phase === item.id} onclick={() => (phase = item.id)}>
        {item.label}
      </button>
    {/each}
  </div>

  {#if palette}
    <CampaignFlowStage {palette} {mapBase} {deckArt} {phase} />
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
