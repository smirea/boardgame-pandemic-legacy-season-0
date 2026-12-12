<script lang="ts">
  import { pack } from "@repo/game";
  import { printFace } from "#lib/board/paint.ts";
  import { paintCardBack } from "#lib/cards/cityCard.ts";
  import { paintDeckBack } from "#lib/cards/deckCards.ts";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { FieldSymbolId } from "./topics.ts";

  let { symbol, text = "", palette, copies = 1 }: {
    symbol: FieldSymbolId; text?: string; palette?: Palette; copies?: number;
  } = $props();
  const prefix = $props.id();
  const region = $derived(symbol === "map" && pack.regions.find(r =>
    text.toLowerCase().startsWith(pack.regionNames[r].toLowerCase())));
</script>

{#if symbol === "player-card" || symbol === "threat-card"}
  {@const stock = palette ?? readPalette()}
  {@const back = symbol === "player-card" ? paintCardBack(stock, 1) : paintDeckBack(stock, "Threat", 1)}
  <span class="cards" aria-hidden="true">
    {#each Array(copies) as _, i (i)}
      <canvas {@attach printFace(back)}></canvas>
    {/each}
  </span>
{:else if region}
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
  .cards { display: inline-flex; vertical-align: -0.18em; }
  canvas { width: 0.85em; height: 1.19em; border-radius: 0.08em; }
  canvas + canvas { margin-left: calc(-1 * var(--space-2)); box-shadow: -1px 0 var(--surface-manila); }
  svg { display: inline-block; vertical-align: -0.14em; }
</style>
