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
  import {
    PORTRAIT_ASPECT_RATIO,
    PORTRAIT_WIDTH_REM,
    PORTRAIT_WIDTH_VARS,
    rootFontSizePx,
    type PortraitSize,
  } from "#lib/design/tokens.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  type Props = {
    palette: Palette;
    seat: PassportColor;
    affiliation?: Affiliation;
    appearance?: AgentAppearance;
    size?: PortraitSize;
    poster?: boolean;
    fill?: boolean;
    transparent?: boolean;
    class?: string;
  };

  let {
    palette,
    seat,
    affiliation,
    appearance,
    size = "xl",
    fill = false,
    poster = false,
    transparent = false,
    class: className = "",
  }: Props = $props();

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let rootPx = $state(rootFontSizePx());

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
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const logicalWidth = poster ? 430 : fill ? 268 : Math.max(24, Math.round(PORTRAIT_WIDTH_REM[size] * rootPx));
    const logicalHeight = poster ? 658 : Math.round(logicalWidth / PORTRAIT_ASPECT_RATIO);
    canvasEl.width = Math.round(logicalWidth * dpr);
    canvasEl.height = Math.round(logicalHeight * dpr);
    const ctx = canvasEl.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, logicalWidth, logicalHeight);

    paintLayeredAppearance(ctx, palette, activeAppearance, logicalWidth, logicalHeight, {
      poster,
      background: poster || transparent ? "transparent" : "studio",
    });
  }

  $effect(() => {
    void palette;
    void builderImageStore.version;
    void activeAppearance.hair;
    void activeAppearance.baseId;
    void activeAppearance.wardrobe;
    void activeAppearance.hat;
    void activeAppearance.eyewear;
    void activeAppearance.facialHair;
    void activeAppearance.accessory;
    void activeAffiliation;
    void size;
    void rootPx;
    void transparent;
    redraw();
  });

  onMount(() => {
    rootPx = rootFontSizePx();
    redraw();
    const onResize = () => {
      const next = rootFontSizePx();
      if (Math.abs(next - rootPx) >= 0.5) rootPx = next;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });
</script>

<canvas
  bind:this={canvasEl}
  class={`agent-portrait ${className}`}
  style:width={fill ? "100%" : PORTRAIT_WIDTH_VARS[size]}
  style:height={poster ? "100%" : undefined}
  style:object-fit={poster ? "cover" : undefined}
  style:aspect-ratio={poster ? "430 / 658" : "5 / 6"}
  aria-label={`${identity.given} ${identity.surname}`}
  {@attach feedback("AgentPortrait", () => ({
    seat,
    size,
    affiliation: activeAffiliation,
    base: activeAppearance.baseId,
    hat: activeAppearance.hat,
    wardrobe: activeAppearance.wardrobe,
  }))}
></canvas>

<style>
  .agent-portrait {
    display: block;
    height: auto;
  }
</style>
