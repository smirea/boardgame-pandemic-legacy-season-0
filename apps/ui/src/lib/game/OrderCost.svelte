<script lang="ts">
  import type { OptionItem, PlayerView } from "@repo/game";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { orderCost } from "./orders.ts";

  /** Only what sets an order apart from the usual price of one action. */
  let { view, choices }: { view: PlayerView; choices: readonly OptionItem[] } = $props();
  const cost = $derived(orderCost(view, choices));
</script>

{#if cost.free || cost.cards}
  <small>
    {#if cost.free}<span aria-label="Free"><span aria-hidden="true">0 <InlineSymbol id="action" /></span></span>{/if}
    {#if cost.cards}<span aria-label={`${cost.cards} City ${cost.cards === 1 ? "card" : "cards"}`}><span aria-hidden="true">{cost.cards} <InlineSymbol id="player-card" /></span></span>{/if}
  </small>
{/if}

<style>
  small { flex: none; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; white-space: nowrap; }
</style>
