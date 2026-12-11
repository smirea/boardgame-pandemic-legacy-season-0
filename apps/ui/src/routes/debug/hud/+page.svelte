<script lang="ts">
  import type { MilestoneId } from "@repo/game";
  import { onDestroy, onMount } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import Game from "#lib/game/Game.svelte";
  import { GameSession } from "#lib/session/session.svelte.ts";

  type HudPreset = { id: MilestoneId; label: string };
  const PRESETS: readonly HudPreset[] = [
    { id: "prologue-play", label: "Prologue (Minimal)" },
    { id: "april-play", label: "April (Symptoms + Dual Passport)" },
    { id: "september-pearl", label: "September (PEARL + Satellites + Restrictions)" },
  ];

  let preset = $state<MilestoneId>("april-play");
  let seatCount = $state<2 | 3 | 4>(4);
  let session = $state<GameSession | null>(null);

  function load(nextPreset: MilestoneId, nextSeats: 2 | 3 | 4) {
    preset = nextPreset;
    seatCount = nextSeats;
    session?.loadMilestone(nextPreset, nextSeats);
  }

  onMount(() => {
    const next = new GameSession({ mode: "solo", title: "HUD Specimen", persist: false });
    next.loadMilestone(preset, seatCount);
    session = next;
  });

  onDestroy(() => {
    session?.close();
  });
</script>

<svelte:head>
  <title>Tabletop HUD, Hand & Turn Controls — Season 0 /debug</title>
</svelte:head>

<div class="bench-shell">
  <div class="bench-bar">
    <BenchHeader slug="hud" compact />
    <div class="bench-controls">
      <div class="ctrl-group" role="group" aria-label="Era complexity">
        {#each PRESETS as p (p.id)}
          <button
            type="button"
            class="ctrl"
            aria-pressed={preset === p.id}
            onclick={() => load(p.id, seatCount)}
          >
            {p.label}
          </button>
        {/each}
      </div>
      <div class="ctrl-group" role="group" aria-label="Seat count">
        {#each ([2, 3, 4] as const) as count (count)}
          <button
            type="button"
            class="ctrl"
            aria-pressed={seatCount === count}
            onclick={() => load(preset, count)}
          >
            {count} Seats
          </button>
        {/each}
      </div>
    </div>
  </div>

  {#if session}
    <div class="stage-frame">
      <Game {session} />
    </div>
  {/if}
</div>

<style>
  .bench-shell {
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

  .bench-controls {
    display: flex;
    flex-wrap: wrap;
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

  .stage-frame {
    position: relative;
    width: 100%;
    height: 100vh;
  }
</style>
