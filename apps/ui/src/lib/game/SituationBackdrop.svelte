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
></div>

<style>
  .situation-backdrop {
    position: fixed;
    inset: 0;
    background-color: var(--surface-desk-wood-grain);
    background-size: cover;
    background-position: center;
    pointer-events: none;
  }
</style>
