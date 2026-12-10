<script lang="ts">
  import type { Affiliation, PassportColor } from "@repo/game";
  import { onMount } from "svelte";
  import type { AgentAppearance } from "#lib/agents/builderCatalog.ts";
  import {
    agentRoster,
    areAppearanceAssetsLoaded,
    builderImageStore,
    paintLayeredAppearance,
    preloadAppearanceAssets,
  } from "#lib/agents/identity.svelte.ts";
  import { affiliationGlyph } from "#lib/board/paint.ts";
  import { AFFILIATION_TOKENS } from "#lib/design/tokens.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  type Props = {
    palette: Palette;
    seat: PassportColor;
    affiliation?: Affiliation;
    appearance?: AgentAppearance;
    width?: number;
    height?: number;
    drySeal?: boolean;
    eyelets?: boolean;
    transparent?: boolean;
    class?: string;
  };

  let {
    palette,
    seat,
    affiliation,
    appearance,
    width = 180,
    height = 224,
    drySeal = false,
    eyelets = false,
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
    // Wait until every layer of the active appearance has decoded so partial/un-accessorized composites never paint.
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

    if (eyelets) {
      for (const [x, y] of [
        [9, 9],
        [width - 9, height - 9],
      ] as const) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = palette.steel;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = palette.ink;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fillStyle = palette.ink;
        ctx.fill();
        ctx.restore();
      }
    }

    if (drySeal) {
      const cx = width - 22;
      const cy = height - 22;
      const radius = Math.min(width, height) * 0.21;
      for (const [dx, dy, color, alpha] of [
        [0.9, 1.1, palette.ink, 0.34],
        [-0.7, -0.9, palette.margin, 0.72],
      ] as const) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 1.4;
        for (const r of [radius, radius - 4.5, radius * 0.52]) {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        affiliationGlyph(ctx, AFFILIATION_TOKENS[activeAffiliation].icon, cx, cy, radius * 0.36, color);
        ctx.restore();
      }
    }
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
    void drySeal;
    void eyelets;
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
></canvas>

<style>
  .agent-portrait {
    display: block;
    width: 100%;
    height: auto;
  }
</style>
