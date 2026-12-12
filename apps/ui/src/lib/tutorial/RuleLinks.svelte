<script lang="ts">
  import type { Card } from "#lib/cards/catalog.ts";
  import { cardTopics } from "./cards.ts";
  import { getGuide } from "./guide.svelte.ts";
  import RuleTerm from "./RuleTerm.svelte";
  import { notes, type Topic } from "./topics.ts";

  let { card, reverse = false, topics = [] }: {
    card?: Card;
    reverse?: boolean;
    topics?: readonly Topic[];
  } = $props();
  const guide = getGuide();
  const visible = $derived(guide?.enabled ? (card ? cardTopics(card, reverse) : topics).filter(t => guide.allows(t)) : []);
</script>

{#if visible.length}
  <div class="terms" role="group" aria-label="Field notes">
    {#each visible as topic (topic)}
      <RuleTerm {topic} symbol={notes[topic].symbol} text={notes[topic].title} />
    {/each}
  </div>
{/if}

<style>
  .terms { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-3); align-items: center;
    font-family: var(--font-ui); font-size: var(--font-size-label); font-weight: 500; line-height: 1.35;
    text-align: left; text-transform: none; letter-spacing: normal; }
</style>
