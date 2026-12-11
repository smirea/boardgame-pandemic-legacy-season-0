<script lang="ts" generics="T">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Snippet } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";

  let { items, size, children }: {
    items: readonly T[];
    size: number;
    children: Snippet<[readonly T[], number]>;
  } = $props();

  let page = $state(0);
  const count = $derived(Math.ceil(items.length / size));
  const current = $derived(Math.max(0, Math.min(count - 1, page)));
  const start = $derived(current * size);

  function turn(delta: number) {
    page = current + delta;
    soundscape.playFoley("paper-slide");
  }
</script>

{#key current}
  {@render children(items.slice(start, start + size), start)}
{/key}
{#if count > 1}
  <nav class="row" aria-label="More choices" {@attach feedback("CrisisPages", () => ({ current, count }))}>
    <button type="button" class="quiet" disabled={current === 0} onclick={() => turn(-1)}>← Previous</button>
    <span class="stamp" aria-live="polite">{start + 1}–{Math.min(items.length, start + size)} of {items.length}</span>
    <button type="button" class="quiet" disabled={current === count - 1} onclick={() => turn(1)}>Next →</button>
  </nav>
{/if}
