<script lang="ts">
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { ALL_SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import type { PocketSticker } from "./pocketPrints.ts";

  let { stickers, compact = false }: { stickers: readonly PocketSticker[]; compact?: boolean } = $props();
</script>

<span class={['strip', { compact }]}>
  {#each stickers as { symbol, intensity, counter }, index (index)}
    <span class={['seal', { counter }]} role="img"
      aria-label={counter ? "Counter Surveillance" : ALL_SYMBOL_BY_ID[symbol].label + (intensity ? " · " + intensity : "")}>
      <InlineSymbol id={symbol} size="fill" />
      {#if intensity}<b>{intensity}</b>{/if}
    </span>
  {/each}
</span>

<style>
  .strip { display: flex; flex-wrap: wrap; gap: var(--space-2); justify-content: center; }
  .compact { max-width: 14rem; padding: var(--space-2); }
  .seal { position: relative; width: 2.75rem; height: 2.75rem; padding: var(--space-1);
    border-radius: 50%; background: var(--surface-sticker); box-shadow: var(--shadow-slip); }
  b { position: absolute; bottom: 0; right: 0; color: var(--ink-primary); background: var(--ink-paper);
    border-radius: 50%; width: 1.15rem; height: 1.15rem; display: grid; place-items: center;
    font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .counter::after { content: ""; position: absolute; left: 5%; right: 5%; top: 45%; height: 10%;
    background: var(--ink-stamp-soviet); transform: rotate(-40deg); box-shadow: 0 1px var(--surface-sticker); }
</style>
