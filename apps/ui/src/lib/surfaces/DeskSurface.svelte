<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "./materials.ts";

  let {
    palette,
    mood = "normal",
    padded = true,
    children,
  }: {
    palette: Palette;
    mood?: "normal" | "tense" | "december";
    padded?: boolean;
    children: Snippet;
  } = $props();

  const backdrop = $derived(deskBackdropUrl(palette, mood));
</script>

<div class="desk-surface" class:padded style:background-image={`url(${backdrop})`}>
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
    padding: 1.5rem 1.75rem;
  }
</style>
