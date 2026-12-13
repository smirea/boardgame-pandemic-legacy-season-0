<script lang="ts">
  import InlineSymbol from "./InlineSymbol.svelte";
  import { parseRulesCopy } from "./symbols.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { getReading } from "#lib/tutorial/reading.svelte.ts";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { mentionsIn, ruleTerms, type Term } from "#lib/tutorial/terms.ts";
  import type { Mention } from "#lib/tutorial/dialogue.ts";

  let {
    text,
    ondebrief,
    help = false,
    quoted = false,
    mentions,
    annotations,
  }: {
    text: string;
    ondebrief?: (code: string) => void;
    help?: boolean;
    quoted?: boolean;
    mentions?: readonly Mention[];
    annotations?: readonly Term[];
  } = $props();

  const guide = getGuide();
  const reading = getReading();
  const interactive = $derived(!!guide?.enabled && help && !text.includes("{"));
  const terms = $derived.by(() => {
    if (!guide || !interactive) return [];
    const found = annotations ?? (quoted ? mentionsIn(text, mentions ?? reading?.entries ?? []) : ruleTerms(text));
    let cursor = 0;
    return found.filter(t => guide.allows(t.topic)).map(t => {
      const before = text.slice(cursor, t.start);
      const after = text.slice(t.end).match(/^[,.!?…:;”"’')\]]+/)?.[0] ?? "";
      cursor = t.end + after.length;
      return { ...t, before, after, cursor };
    });
  });
</script>

{#snippet ordinary(value: string)}
{#if quoted}
  {value}
{:else}
{#each parseRulesCopy(value, !interactive) as segment, index (index)}
  {#if segment.kind === "text"}
    {segment.text}
  {:else if segment.kind === "symbol"}
    <InlineSymbol id={segment.id} labeled={text.includes("{")} />
  {:else if ondebrief}
    <button type="button" class="debrief-stamp" onclick={() => ondebrief(segment.code)}>
      <InlineSymbol id="debrief" size="inline" />
      <span>{segment.code}</span>
    </button>
  {:else}
    <span class="debrief-stamp">
      <InlineSymbol id="debrief" size="inline" />
      <span>{segment.code}</span>
    </span>
  {/if}
{/each}
{/if}
{/snippet}

{#each terms as term (term.start)}{@render ordinary(term.before)}<span class:joined={!!term.after}><RuleTerm
  topic={term.topic} symbol={term.symbol} mention={term.mention} text={text.slice(term.start, term.end)}
/>{term.after}</span>{/each}{@render ordinary(text.slice(terms.at(-1)?.cursor ?? 0))}

<style>
  .joined { white-space: nowrap; }
  .joined :global(button) { white-space: normal; max-width: 98%; }
  .debrief-stamp {
    display: inline-flex;
    align-items: center;
    gap: var(--space-0-5);
    padding: 0 var(--space-1);
    margin: 0 var(--space-0-5);
    border: 1px solid var(--signal-classified-deep);
    background: color-mix(in srgb, var(--signal-classified) 16%, transparent);
    color: inherit;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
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
