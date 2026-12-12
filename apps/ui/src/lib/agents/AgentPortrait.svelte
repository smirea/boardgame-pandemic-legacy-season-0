<script lang="ts">
  import { people, type Affiliation, type PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";
  import {
    agentRoster,
    areAppearanceAssetsLoaded,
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
    thumbnail?: boolean;
    headOnly?: boolean;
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
    thumbnail = false,
    headOnly = false,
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
    const canvas = canvasEl;
    if (!canvas) return;
    const look = { ...activeAppearance };
    const dpr = headOnly || thumbnail ? 0.5 : Math.min(3, Math.max(poster ? 2 : 1, window.devicePixelRatio));
    const width = headOnly ? 232 : poster ? 430 : fill ? 268 : Math.max(24, Math.round(PORTRAIT_WIDTH_REM[size] * rootPx));
    const height = headOnly ? 235 : poster ? 658 : Math.round(width / PORTRAIT_ASPECT_RATIO);
    const crop = headOnly ? "face" : undefined;
    const background = headOnly || poster || transparent ? "transparent" : "studio";
    const colors = palette;
    const full = poster;
    let current = true;

    function paint() {
      if (!current || !canvas) return;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Cannot paint operative portrait");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintLayeredAppearance(ctx, colors, look, width, height, { poster: full, background, crop });
    }

    if (areAppearanceAssetsLoaded(look)) paint();
    else void preloadAppearanceAssets(look).then(paint);
    return () => { current = false; };
  });

  onMount(() => {
    if (poster || headOnly || fill) return;
    rootPx = rootFontSizePx();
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
  style:width={fill || headOnly ? "100%" : PORTRAIT_WIDTH_VARS[size]}
  style:height={poster ? "100%" : undefined}
  style:object-fit={poster ? "cover" : undefined}
  style:aspect-ratio={headOnly ? "232 / 235" : poster ? "430 / 658" : "5 / 6"}
  aria-label={people[activeAppearance.baseId].name}
  {@attach feedback("AgentPortrait", () => ({
    seat,
    size,
    affiliation: activeAffiliation,
    base: activeAppearance.baseId,
    ...activeAppearance,
  }))}
></canvas>

<style>
  .agent-portrait {
    display: block;
    height: auto;
  }
</style>
