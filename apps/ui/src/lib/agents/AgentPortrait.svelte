<script lang="ts">
  import type { Affiliation, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";
  import {
    agentRoster,
    areAppearanceAssetsLoaded,
    builderImageStore,
    paintLayeredAppearance,
    preloadAppearanceAssets,
  } from "#lib/agents/identity.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  type Props = {
    palette: Palette;
    seat: PassportColor;
    affiliation?: Affiliation;
    appearance?: AgentAppearance;
    width?: number;
    height?: number;
    transparent?: boolean;
    class?: string;
  };

  let {
    palette,
    seat,
    affiliation,
    appearance,
    width = 220,
    height = 276,
    transparent = false,
    class: className = "",
  }: Props = $props();

  let canvasEl = $state<HTMLCanvasElement | null>(null);

  const identity = $derived(agentRoster[seat]);
  const activeAffiliation = $derived(affiliation ?? identity.affiliation);
  const activeAppearance = $derived(
    appearance ?? (affiliation ? identity.aliases[affiliation].appearance : identity.appearance),
  );

  $effect(() => {
    void preloadAppearanceAssets(activeAppearance);
  });

  function redraw() {
    if (!canvasEl) return;
    if (!areAppearanceAssetsLoaded(activeAppearance)) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvasEl.width = Math.round(width * dpr);
    canvasEl.height = Math.round(height * dpr);
    const ctx = canvasEl.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    paintLayeredAppearance(ctx, palette, activeAppearance, width, height, {
      background: transparent ? "transparent" : "studio",
    });
  }

  $effect(() => {
    void palette;
    void builderImageStore.version;
    void activeAppearance.baseId;
    void activeAppearance.wardrobe;
    void activeAppearance.hat;
    void activeAppearance.eyewear;
    void activeAppearance.facialHair;
    void activeAppearance.accessory;
    void activeAffiliation;
    void width;
    void height;
    void transparent;
    redraw();
  });

  onMount(redraw);
</script>

<canvas
  bind:this={canvasEl}
  class={`agent-portrait ${className}`}
  style:aspect-ratio={`${width} / ${height}`}
  aria-label={`${identity.given} ${identity.surname}`}
  {@attach feedback("AgentPortrait", () => ({
    seat,
    affiliation: activeAffiliation,
    base: activeAppearance.baseId,
    hat: activeAppearance.hat,
    wardrobe: activeAppearance.wardrobe,
  }))}
></canvas>

<style>
  .agent-portrait {
    display: block;
    width: 100%;
    height: auto;
  }
</style>
