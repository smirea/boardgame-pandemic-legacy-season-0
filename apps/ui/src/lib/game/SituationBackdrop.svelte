<script lang="ts">
  import { onMount } from "svelte";
  import Desk from "#lib/scene/Desk.svelte";
  import { loadDeskAssets, type DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";

  let {
    mood = "normal",
    dim = 0.28,
  }: {
    mood?: "normal" | "tense" | "december";
    dim?: number;
  } = $props();

  let palette = $state.raw<Palette | null>(null);
  let assets = $state.raw<DeskAssetBundle | null>(null);
  const table = new Table();

  onMount(() => {
    palette = readPalette();
    void loadDeskAssets()
      .then((loaded) => {
        assets = loaded;
      })
      .catch(() => {
        // Fallback smoothly to canvas walnut surface if WebGL is unavailable.
      });
  });

  const woodUrl = $derived(palette ? deskBackdropUrl(palette, mood) : null);
</script>

<div
  class="situation-backdrop"
  aria-hidden="true"
  style:background-image={woodUrl ? `url(${woodUrl})` : undefined}
>
  {#if assets}
    <div class="live-desk-wrap">
      <Desk
        {table}
        palette={assets.palette}
        models={assets.models}
        mapBase={assets.mapBase}
        ambient="auto"
        visibleSeats={["black", "green"]}
        showGameBox={true}
      />
    </div>
  {/if}
  <div class="lamp-veil" style:--veil-alpha={dim}></div>
</div>

<style>
  .situation-backdrop {
    position: fixed;
    inset: 0;
    background-color: var(--surface-desk-wood-grain);
    background-size: cover;
    background-position: center;
    pointer-events: none;
    overflow: hidden;
  }

  .live-desk-wrap {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .lamp-veil {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--surface-desk) calc(var(--veil-alpha, 0.28) * 100%), transparent);
    pointer-events: none;
  }
</style>
