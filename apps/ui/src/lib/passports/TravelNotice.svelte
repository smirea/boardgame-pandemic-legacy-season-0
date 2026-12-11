<script lang="ts">
  import { awardUnlocked, pack, travelAwards, type Wardrobe } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";

  let { wardrobe }: { wardrobe: Wardrobe } = $props();
  let previous: Set<string> | undefined;
  let added = $state<typeof travelAwards>([]);
  let expiry: ReturnType<typeof setTimeout>;
  $effect(() => {
    const current = travelAwards.filter((a) => awardUnlocked(wardrobe, a));
    const acquired = current.filter((a) => previous && !previous.has(a.item.id));
    previous = new Set(current.map((a) => a.item.id));
    if (acquired.length) {
      added = acquired;
      clearTimeout(expiry);
      expiry = setTimeout(() => (added = []), 5500);
    }
  });
  onDestroy(() => clearTimeout(expiry));
</script>

{#if added.some((a) => awardUnlocked(wardrobe, a))}
  <aside role="status" {@attach feedback("TravelReward")}>
    <strong>New in the shared wardrobe</strong>
    {#each added as award (award.item.id)}
      <div>
        {award.region === "world" ? "World tour" : pack.regionNames[award.region]} complete · {award.item.label}
      </div>
    {/each}
  </aside>
{/if}

<style>
  aside {
    position: fixed;
    inset: 14% auto auto 50%;
    transform: translateX(-50%) rotate(-2deg);
    z-index: var(--z-ping);
    pointer-events: none;
    text-align: center;
    padding: var(--space-3) var(--space-5);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    outline: 0.16rem double var(--ink-passport-foil);
    outline-offset: -0.35rem;
    font-family: var(--font-print);
    font-size: var(--font-size-card-title);
  }
  strong {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--ink-stamp-soviet);
  }
</style>
