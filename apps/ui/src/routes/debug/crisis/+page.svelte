<script lang="ts">
  import type { MilestoneId, PassportColor } from "@repo/game";
  import { onDestroy, onMount } from "svelte";
  import LiveDecisionOverlay from "#lib/crisis/LiveDecisionOverlay.svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import { getCachedDeskAssets, loadDeskAssets, type DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";

  type CrisisPreset = { id: MilestoneId; label: string };
  const PRESETS: readonly CrisisPreset[] = [
    { id: "november-offer", label: "November — Sabik's Offer" },
    { id: "december-standoff", label: "December — COdA Syringe Standoff" },
    { id: "march-medusa", label: "March — MEDUSA" },
    { id: "july-satellites", label: "July — Recon Satellites" },
  ];

  let preset = $state<MilestoneId>("november-offer");
  let assets = $state.raw<DeskAssetBundle | null>(getCachedDeskAssets());
  let session = $state<GameSession | null>(null);
  let steppedAside = $state(false);
  const table = new Table();

  const view = $derived(session?.view ?? null);
  const decision = $derived(view?.game?.pendingTop ?? null);
  const visibleSeats = $derived.by<PassportColor[]>(() => {
    if (!view) return ["green", "black"];
    return view.table.seats.map((s) => passportForSeat(view, s.seat));
  });

  function load(nextPreset: MilestoneId) {
    preset = nextPreset;
    steppedAside = false;
    session?.loadMilestone(nextPreset, 2);
  }

  function stepToDecision() {
    if (!session) return;
    const api = session.debugApi();
    for (let i = 0; i < 40; i++) {
      if (session.view?.game?.pendingTop) break;
      if (api.stepBot(1) === 0) break;
    }
  }

  onMount(() => {
    const next = new GameSession({ mode: "solo", title: "Crisis Specimen", persist: false });
    next.loadMilestone(preset, 2);
    session = next;
    if (!assets) {
      void loadDeskAssets().then((loaded) => {
        assets = loaded;
      });
    }
  });

  onDestroy(() => {
    session?.close();
  });
</script>

<svelte:head>
  <title>Crises, Escalations & Turn Events — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <div class="bench-bar">
    <BenchHeader slug="crisis" compact />
    <div class="ctrl-group" role="group" aria-label="Crisis scenario">
      {#each PRESETS as item (item.id)}
        <button
          type="button"
          class="ctrl"
          aria-pressed={preset === item.id}
          onclick={() => load(item.id)}
        >
          {item.label}
        </button>
      {/each}
      <button type="button" class="ctrl" onclick={stepToDecision}>Step to Next Decision</button>
    </div>
  </div>

  {#if assets && session && view}
    <div class="stage-frame">
      <Desk
        {table}
        palette={assets.palette}
        models={assets.models}
        mapBase={assets.mapBase}
        ambient="auto"
        {visibleSeats}
      />
      {#if decision}
        <LiveDecisionOverlay
          {view}
          {session}
          palette={assets.palette}
          mapBase={assets.mapBase}
          {decision}
          {visibleSeats}
          bind:steppedAside
        />
      {:else}
        <div class="idle-note">
          No active pending decision on this turn ({view.phase}). Pick November/December or click Step to Next Decision.
        </div>
      {/if}
    </div>
  {/if}
</main>

<style>
  .bench {
    position: relative;
    min-height: 100vh;
  }

  .bench-bar {
    position: fixed;
    left: var(--space-4);
    bottom: var(--space-3);
    z-index: var(--z-modal);
    display: grid;
    gap: var(--space-1-5);
    padding: var(--space-2) var(--space-3);
    background: var(--surface-panel);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-lifted);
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

  .stage-frame {
    position: relative;
    width: 100%;
    height: 100vh;
  }

  .idle-note {
    position: fixed;
    top: var(--space-6);
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-bar);
    padding: var(--space-2) var(--space-4);
    background: var(--surface-panel-solid);
    border: 1px solid var(--border-strong);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
  }
</style>
