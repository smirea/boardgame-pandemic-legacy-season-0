<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { coffeeRingUrl, paperTextureUrl, type PaperStock } from "./materials.ts";

  let {
    palette,
    stock = "manila",
    coffeeRing = false,
    crease = false,
    seed = 11,
    tilt = 0,
    elevated = false,
    children,
  }: {
    palette: Palette;
    stock?: PaperStock;
    coffeeRing?: boolean;
    crease?: boolean;
    seed?: number;
    tilt?: number;
    elevated?: boolean;
    children: Snippet;
  } = $props();

  const texture = $derived(paperTextureUrl(palette, stock, { crease, seed }));
  const stain = $derived(coffeeRing ? coffeeRingUrl(palette, seed) : null);
  const darkStock = $derived(stock === "blueprint" || stock === "reference" || stock === "liability");
</script>

<div
  class="paper-sheet"
  class:dark={darkStock}
  class:blueprint={stock === "blueprint"}
  class:elevated
  style:background-image={`url(${texture})`}
  style:transform={tilt !== 0 ? `rotate(${tilt}deg)` : undefined}
>
  {#if stain}
    <span class="coffee-stain" aria-hidden="true" style:background-image={`url(${stain})`}></span>
  {/if}
  {@render children()}
</div>

<style>
  .paper-sheet {
    position: relative;
    background-color: var(--surface-manila);
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    border: 1px solid var(--border-paper);
  }

  .coffee-stain {
    position: absolute;
    top: 0.45rem;
    right: 0.75rem;
    width: 6.8rem;
    height: 6.8rem;
    background-size: contain;
    background-repeat: no-repeat;
    pointer-events: none;
  }

  .paper-sheet.elevated {
    box-shadow: var(--shadow-document);
  }

  .paper-sheet.dark {
    background-color: var(--surface-reference-card);
    color: var(--ink-primary);
    border-color: var(--border-strong);
  }

  .paper-sheet.blueprint {
    background-color: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
    border-color: var(--border-blueprint);
  }
</style>
