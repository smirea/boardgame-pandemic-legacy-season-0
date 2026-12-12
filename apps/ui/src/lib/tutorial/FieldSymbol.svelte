<script lang="ts">
  import { pack } from "@repo/game";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { FieldNote } from "./topics.ts";

  let { symbol, text = "" }: { symbol: FieldNote["symbol"]; text?: string } = $props();
  const prefix = $props.id();
  const region = $derived(symbol === "map" && pack.regions.find(r =>
    text.toLowerCase().startsWith(pack.regionNames[r].toLowerCase())));
</script>

{#if region}
  <svg width="1.4em" height="0.9em" aria-hidden="true">
    <defs><RegionPatternDefs {prefix} /></defs>
    <rect width="100%" height="100%" rx="2" fill={`url(#${prefix}-${REGION_TOKENS[region].patternId})`} />
  </svg>
{:else if symbol === "map"}
  <svg width="1.15em" height="1.15em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <ellipse cx="12" cy="12" rx="4" ry="10" />
    <path d="M2 12h20M4 6q8 4 16 0M4 18q8-4 16 0" />
  </svg>
{:else}
  <InlineSymbol id={symbol} />
{/if}

<style>
  svg { display: inline-block; vertical-align: -0.14em; }
</style>
