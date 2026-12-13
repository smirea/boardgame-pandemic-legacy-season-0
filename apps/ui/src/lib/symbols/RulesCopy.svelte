<script lang="ts">
  import InlineSymbol from "./InlineSymbol.svelte";
  import { parseRulesCopy } from "./symbols.ts";
  import FieldSymbol from "#lib/tutorial/FieldSymbol.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { getReading } from "#lib/tutorial/reading.svelte.ts";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { mentionsIn, ruleTerms, type Term } from "#lib/tutorial/terms.ts";
  import type { Mention } from "#lib/tutorial/dialogue.ts";

  let {
    text,
    ondebrief,
    help = false,
    rich = false,
    quoted = false,
    mentions,
    annotations,
  }: {
    text: string;
    ondebrief?: (code: string) => void;
    help?: boolean;
    rich?: boolean;
    quoted?: boolean;
    mentions?: readonly Mention[];
    annotations?: readonly Term[];
  } = $props();

  const guide = getGuide();
  const reading = getReading();
  const interactive = $derived(!!guide?.enabled && help && !text.includes("{"));
  const annotated = $derived((interactive || rich) && !text.includes("{"));
  const terms = $derived.by(() => {
    if (!annotated) return [];
    const found = annotations ?? (quoted ? mentionsIn(text, mentions ?? reading?.entries ?? []) : ruleTerms(text));
    const visible = (topic: Term["topic"]) => interactive ? !!guide?.allows(topic) : (guide ? guide.disclosed(topic) : true);
    let cursor = 0;
    return found.filter(t => visible(t.topic)).map(t => {
      const before = text.slice(cursor, t.start);
      const after = text.slice(t.end).match(/^[,.!?…:;”"’')\]]+/)?.[0] ?? "";
      cursor = t.end + after.length;
      const label = text.slice(t.start, t.end);
      const split = label.indexOf(" ");
      return {
        ...t, before, after, cursor, label,
        lead: split < 0 ? label + after : label.slice(0, split),
        tail: split < 0 ? "" : label.slice(split) + after,
      };
    });
  });
</script>

{#snippet ordinary(value: string)}
{#if quoted}
  {value}
{:else}
{#each parseRulesCopy(value, !annotated) as segment, index (index)}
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

{#each terms as term (term.start)}{@render ordinary(term.before)}{#if interactive}<span class:joined={!!term.after}><RuleTerm
  topic={term.topic} symbol={term.symbol} mention={term.mention} text={term.label}
/>{term.after}</span>{:else}<span class="lead"><FieldSymbol symbol={term.symbol} text={term.label} />&nbsp;{term.lead}</span>{term.tail}{/if}{/each}{@render ordinary(text.slice(terms.at(-1)?.cursor ?? 0))}

<style>
  .joined, .lead { white-space: nowrap; }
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
