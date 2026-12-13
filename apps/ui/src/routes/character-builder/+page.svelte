<script lang="ts">
  import { onMount } from "svelte";
  import type { Affiliation } from "@repo/game";
  import { preloadAllSeatsAppearances, reportWarmupFailure } from "#lib/agents/identity.svelte.ts";
  import CharacterBuilder, { type ForgeMilestone } from "#lib/passports/CharacterBuilder.svelte";
  import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";

  provideGuide(undefined, { persist: true });
  let draft = $state(0);
  let palette = $state<Palette>();
  let milestone = $state<ForgeMilestone>("january-allied");
  let coordination = $state<"solo" | "four-seat">("four-seat");

  const milestones: readonly { id: ForgeMilestone; month: string; affiliation: Affiliation }[] = [
    { id: "january-allied", month: "January", affiliation: "allied" },
    { id: "april-neutral", month: "April", affiliation: "neutral" },
    { id: "august-soviet", month: "August", affiliation: "soviet" },
  ];

  onMount(async () => {
    const read = readPalette();
    void preloadAllSeatsAppearances().catch(reportWarmupFailure);
    await loadPaintFonts(read);
    palette = read;
  });
</script>

<svelte:head>
  <title>Character builder · Project Medusa</title>
</svelte:head>

<div class="page">
  <nav aria-label="Character builder">
    <a href="/">← Home</a>
    <div role="group" aria-label="Signing milestone">
      {#each milestones as item (item.id)}
        <button
          type="button"
          aria-pressed={milestone === item.id}
          onclick={() => (milestone = item.id)}
        >
          <InlineSymbol id={item.affiliation} />
          {item.month} · {item.affiliation}
        </button>
      {/each}
    </div>
    <div role="group" aria-label="Table size">
      <button type="button" aria-pressed={coordination === "four-seat"} onclick={() => (coordination = "four-seat")}>Four seats</button>
      <button type="button" aria-pressed={coordination === "solo"} onclick={() => (coordination = "solo")}>Solo</button>
    </div>
    <button class="reset" type="button" onclick={() => draft++}>
      <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.7" fill="none" aria-hidden="true">
        <path d="M3 8a7 7 0 1 1 1 6 M3 3v5h5"/>
      </svg>
      Reset preview
    </button>
  </nav>

  {#if palette}
    {#key draft}<CharacterBuilder {palette} {milestone} {coordination} />{/key}
  {/if}
</div>

<style>
  .page { display: grid; height: 100dvh; grid-template-rows: auto minmax(0, 1fr); }
  nav, nav div, button, a { display: flex; align-items: stretch; }
  nav {
    padding-inline: var(--space-4);
    background: var(--surface-chrome);
    border-bottom: 1px solid var(--border-strong);
    gap: var(--space-6);
  }
  a { margin-right: auto; }
  nav div { gap: var(--space-2); }
  button, a {
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    cursor: pointer;
    font-size: var(--font-size-button);
    font-weight: 500;
    border-bottom: 2px solid transparent;
  }
  button:hover, a:hover { background: var(--wash-subtle); }
  button[aria-pressed="true"] { color: var(--signal-attention); border-color: currentColor; }
  div[aria-label="Signing milestone"] { margin-right: auto; }
  div[aria-label="Signing milestone"] button { text-transform: capitalize; }
  .reset { position: relative; }
  .reset::before {
    content: "";
    position: absolute;
    height: 52%;
    left: calc(-1 * var(--space-3));
    border-left: 1px solid var(--border-strong);
  }
</style>
