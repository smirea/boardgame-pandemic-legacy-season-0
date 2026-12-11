<script lang="ts">
  import type { MilestoneId } from "@repo/game";
  import { onDestroy, onMount } from "svelte";
  import AnnualReviewSpread from "#lib/campaign/AnnualReviewSpread.svelte";
  import LiveCampaignOverlay from "#lib/campaign/LiveCampaignOverlay.svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import TableLobby from "#lib/game/TableLobby.svelte";
  import Desk from "#lib/scene/Desk.svelte";
  import { getCachedDeskAssets, loadDeskAssets, type DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";

  type FlowPhase = "lobby" | "postgame" | "upkeep" | "finale-cia" | "finale-sabik";
  const PHASES: readonly { id: FlowPhase; milestone: MilestoneId; label: string }[] = [
    { id: "lobby", milestone: "lobby", label: "Table Lobby" },
    { id: "postgame", milestone: "january-postgame", label: "Postgame Evaluation" },
    { id: "upkeep", milestone: "january-upkeep", label: "Spend Budget (Upkeep)" },
    { id: "finale-cia", milestone: "finished-cia", label: "Annual Review (CIA)" },
    { id: "finale-sabik", milestone: "finished-sabik", label: "Annual Review (Sabik)" },
  ];

  let phase = $state<FlowPhase>("upkeep");
  let assets = $state.raw<DeskAssetBundle | null>(getCachedDeskAssets());
  let session = $state<GameSession | null>(null);
  let steppedAside = $state(false);
  const table = new Table();

  const view = $derived(session?.view ?? null);

  function selectPhase(next: FlowPhase) {
    phase = next;
    steppedAside = false;
    const spec = PHASES.find((p) => p.id === next)!;
    session?.loadMilestone(spec.milestone, next === "lobby" ? 3 : 2);
  }

  onMount(() => {
    const next = new GameSession({ mode: "solo", title: "Campaign Flow Specimen", persist: false });
    next.loadMilestone("january-upkeep", 2);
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
  <title>Lobby, Setup, Upkeep & Finale — Season 0 /debug</title>
</svelte:head>

<main class="bench">
  <div class="bench-bar">
    <BenchHeader slug="campaign-flow" compact />
    <div class="ctrl-group" role="group" aria-label="Campaign flow phase">
      {#each PHASES as item (item.id)}
        <button
          type="button"
          class="ctrl"
          aria-pressed={phase === item.id}
          onclick={() => selectPhase(item.id)}
        >
          {item.label}
        </button>
      {/each}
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
      />
      {#if phase === "lobby"}
        <TableLobby {session} palette={assets.palette} />
      {:else if phase === "finale-cia" || phase === "finale-sabik"}
        <div class="finale-wrap">
          <AnnualReviewSpread
            palette={assets.palette}
            live={{
              view,
              onstepaside: () => (steppedAside = !steppedAside),
            }}
          />
        </div>
      {:else}
        <LiveCampaignOverlay
          {view}
          {session}
          palette={assets.palette}
          mapBase={assets.mapBase}
          bind:steppedAside
        />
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

  .finale-wrap {
    position: fixed;
    inset: 0;
    z-index: var(--z-overlay);
    display: grid;
    place-items: center;
    padding: var(--space-6);
  }
</style>
