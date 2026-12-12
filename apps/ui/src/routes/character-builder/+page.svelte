<script lang="ts">
  import { onMount } from "svelte";
  import { preloadAllSeatsAppearances } from "#lib/agents/identity.svelte.ts";
  import CharacterBuilder, { type ForgeMilestone } from "#lib/passports/CharacterBuilder.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";

  let draft = $state(0);
  let palette = $state<Palette>();
  let milestone = $state<ForgeMilestone>("january-allied");
  let coordination = $state<"solo" | "four-seat">("four-seat");

  const MILESTONES: readonly { id: ForgeMilestone; label: string }[] = [
    { id: "january-allied", label: "January · Allied" },
    { id: "april-neutral", label: "April · Neutral (Box 0007)" },
    { id: "august-soviet", label: "August · Soviet (Box 0002)" },
  ];

  onMount(async () => {
    const read = readPalette();
    await Promise.all([loadPaintFonts(read), preloadAllSeatsAppearances()]);
    palette = read;
  });
</script>

<svelte:head>
  <title>Character builder · Project Medusa</title>
</svelte:head>

<div class="page">
  <div class="bench-controls">
    <a href="/">← Home</a>
    <button type="button" class="bench-btn" onclick={() => draft++}>Reset preview</button>
    <div class="btn-group" role="group" aria-label="Alias group">
      {#each MILESTONES as item (item.id)}
        <button
          type="button"
          class="bench-btn"
          aria-pressed={milestone === item.id}
          onclick={() => (milestone = item.id)}
        >
          {item.label}
        </button>
      {/each}
    </div>

    <div class="btn-group" role="group" aria-label="Table coordination mode">
      <button
        type="button"
        class="bench-btn"
        aria-pressed={coordination === "four-seat"}
        onclick={() => (coordination = "four-seat")}
      >
        4-Seat Table
      </button>
      <button
        type="button"
        class="bench-btn"
        aria-pressed={coordination === "solo"}
        onclick={() => (coordination = "solo")}
      >
        Solo Multi-Hand
      </button>
    </div>
  </div>

  {#if palette}
    {#key draft}<CharacterBuilder {palette} {milestone} {coordination} />{/key}
  {/if}
</div>

<style>
  .page { display: grid; height: 100dvh; grid-template-rows: auto minmax(0, 1fr); }

  .bench-controls {
    display: flex;
    padding: var(--space-1) var(--space-2);
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-3-5);
  }

  .btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .bench-btn {
    padding: var(--space-1) var(--space-2-5);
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
</style>
