<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "./materials.ts";

  let {
    palette,
    mood = "normal",
    padded = true,
    transparent = false,
    children,
  }: {
    palette: Palette;
    mood?: "normal" | "tense" | "december";
    padded?: boolean;
    transparent?: boolean;
    children: Snippet;
  } = $props();

  const backdrop = $derived(transparent ? null : deskBackdropUrl(palette, mood));
</script>

<div
  class="desk-surface"
  class:padded
  class:transparent
  style:background-image={backdrop ? `url(${backdrop})` : undefined}
>
  {@render children()}
</div>

<style>
  .desk-surface {
    position: relative;
    background-color: var(--surface-desk-wood);
    background-size: cover;
    background-position: center;
    box-shadow: inset 0 0 0 1px var(--border-subtle), var(--shadow-document);
    overflow: clip;
  }

  .desk-surface.padded {
    padding: var(--space-6) var(--space-7);
  }

  .desk-surface.transparent {
    background-color: transparent;
    box-shadow: none;
  }
</style>
