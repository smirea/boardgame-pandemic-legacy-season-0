<script lang="ts">
  import { onMount } from "svelte";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";

  let {
    mood = "normal",
  }: {
    mood?: "normal" | "tense" | "december";
  } = $props();

  let palette = $state.raw<Palette | null>(null);

  onMount(() => {
    palette = readPalette();
  });

  const woodUrl = $derived(palette ? deskBackdropUrl(palette, mood) : null);
</script>

<div
  class="situation-backdrop"
  aria-hidden="true"
  style:background-image={woodUrl ? `url(${woodUrl})` : undefined}
>
  <div class="cartographic-grid"></div>
</div>

<style>
  .situation-backdrop {
    position: fixed;
    inset: 0;
    background-color: var(--surface-desk-wood-grain);
    background-size: cover;
    background-position: center;
    pointer-events: none;
  }

  .cartographic-grid {
    position: absolute;
    inset: 1.4rem;
    border: 1px solid color-mix(in srgb, var(--surface-manila) 12%, transparent);
    outline: 1px solid color-mix(in srgb, var(--ink-passport-foil) 10%, transparent);
    outline-offset: -8px;
    pointer-events: none;
  }
</style>
