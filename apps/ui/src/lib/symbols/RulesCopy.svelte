<script lang="ts">
  import InlineSymbol from "./InlineSymbol.svelte";
  import { parseRulesCopy } from "./symbols.ts";

  let {
    text,
    ondebrief,
  }: {
    text: string;
    ondebrief?: (code: string) => void;
  } = $props();

  const segments = $derived(parseRulesCopy(text));
</script>

{#each segments as segment, index (index)}
  {#if segment.kind === "text"}
    {segment.text}
  {:else if segment.kind === "symbol"}
    <InlineSymbol id={segment.id} />
  {:else if ondebrief}
    <button type="button" class="debrief-stamp" onclick={() => ondebrief(segment.code)}>
      <InlineSymbol id="debrief" size="0.95em" />
      <span>{segment.code}</span>
    </button>
  {:else}
    <span class="debrief-stamp">
      <InlineSymbol id="debrief" size="0.95em" />
      <span>{segment.code}</span>
    </span>
  {/if}
{/each}

<style>
  .debrief-stamp {
    display: inline-flex;
    align-items: center;
    gap: 0.22em;
    padding: 0.04em 0.36em 0.02em 0.26em;
    margin: 0 0.08em;
    border: 1px solid var(--signal-classified-deep);
    background: color-mix(in srgb, var(--signal-classified) 16%, transparent);
    color: inherit;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    line-height: 1.2;
    vertical-align: baseline;
  }

  button.debrief-stamp {
    cursor: pointer;
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  button.debrief-stamp:hover {
    background: color-mix(in srgb, var(--signal-classified) 30%, transparent);
  }
</style>
