<script lang="ts">
  import InlineSymbol, { type InlineSymbolSize } from "./InlineSymbol.svelte";
  import { ALL_SYMBOL_BY_ID, type AnySymbolId } from "./symbols.ts";

  let { id, filled, total, label, size = "inline", rows, ping }: {
    id: AnySymbolId;
    filled: number;
    total: number;
    label?: string;
    size?: InlineSymbolSize;
    rows?: number;
    ping?: string;
  } = $props();
  const slots = $derived(Math.max(0, total, filled));
</script>

<span class={['track', { vertical: !!rows }]} style:--rows={rows} data-ping={ping}
  role="img" aria-label={label ?? `${ALL_SYMBOL_BY_ID[id].label} ${filled} of ${total}`}>
  {#each Array(slots) as _, i (i)}
    {#key i < filled}
      <span data-ink><InlineSymbol {id} {size} outline={i >= filled} /></span>
    {/key}
  {/each}
</span>

<style>
  .track { display: inline-flex; flex: none; vertical-align: middle; gap: var(--space-0-5); }
  .vertical { display: inline-grid; grid-auto-flow: column; grid-template-rows: repeat(var(--rows), auto); }
  .track > span { display: flex; }
</style>
