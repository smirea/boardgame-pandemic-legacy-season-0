<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { paintLayeredAppearance } from "#lib/agents/identity.svelte.ts";
  import { makeCanvas } from "#lib/board/paint.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Edition } from "./arrivals.svelte.ts";

  let { edition, seat, palette, index, total, progress }: {
    edition: Edition;
    seat: PassportColor;
    palette: Palette;
    index: number;
    total: number;
    progress: number;
  } = $props();

  const { item, look } = $derived(edition);
  const spread = $derived(index - (total - 1) / 2);
  const turn = $derived(Math.max(0, (progress - 0.09 * index) / (1 - 0.09 * index)));

  function lapel(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot expose lapel detail");
    // The pin can switch sides with the garment. Find the changed pixels in
    // two small proofs so the portrait painter alone owns the tailoring.
    const { context } = makeCanvas(215, 329, 1);
    const { width, height } = context.canvas;
    const poster = { poster: true, background: "transparent" } as const;
    function proof(accessory: string) {
      context.clearRect(0, 0, width, height);
      paintLayeredAppearance(context, palette, { ...look, accessory }, width, height, poster);
      return new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);
    }
    const plain = proof("none");
    const fitted = proof(look.accessory);
    let x = 0, y = 0, count = 0;
    for (let i = 0; i < fitted.length; i++) {
      if (plain[i] === fitted[i]) continue;
      x += i % width;
      y += Math.floor(i / width);
      count++;
    }
    if (!count) throw new Error(`Pin missing from portrait: ${look.accessory}`);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(11, 11);
    ctx.translate(-x / count, -y / count);
    paintLayeredAppearance(ctx, palette, look, width, height, poster);
  }
</script>

<figure
  {@attach feedback("TravelEdition", () => ({ item: item.id }))}
  style:opacity={Math.min(1, turn * 4)}
  style:transform={`perspective(45rem) translate(${spread * (turn - 1) * 90}%, ${(1 - turn) * 85}%) rotateX(${(turn - 1) * 66}deg) rotate(${total === 1 ? -4 : spread * 3}deg)`}>
  <div class="exposure" aria-hidden="true" data-crop={item.slot} style:--shade={index % 2 ? "var(--surface-lagoon)" : "var(--surface-saffron)"}>
    {#if item.slot === "accessory"}
      <canvas width="440" height="510" aria-label={item.label} {@attach lapel}></canvas>
    {:else}
      <AgentPortrait {palette} {seat} appearance={look} poster fill />
    {/if}
    {#if turn < 1}
      <div class="reflection" style:translate={`${(turn - 0.3) * 265}% 0`}></div>
    {/if}
  </div>
  <figcaption>{item.label}</figcaption>
</figure>

<style>
  figure {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    flex: 1;
    height: 100%;
    max-width: var(--proof-width);
    min-width: 0;
    transform-origin: bottom;
    padding: var(--space-2);
    background: var(--surface-map-margin) url("../../game/art/grain.svg");
    box-shadow: 0 0.12rem var(--surface-manila-deep), var(--shadow-lifted);
  }
  .exposure {
    position: relative;
    background: var(--shade) url("../../game/art/grain.svg");
    overflow: hidden;
  }
  .exposure :global(canvas) {
    position: absolute;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
    transform-origin: 50% 0;
  }
  .exposure[data-crop="hat"] :global(canvas) { transform: scale(1.95); }
  .exposure[data-crop="eyewear"] :global(canvas) { transform: scale(3.25) translateY(-5.5%); }
  .exposure[data-crop="wardrobe"] :global(canvas) { transform: scale(1.05); }
  .reflection {
    position: absolute;
    inset: 0;
    background: var(--surface-map-margin);
    opacity: 0.32;
    clip-path: polygon(0 0, 27% 0, 78% 100%, 51% 100%);
  }
  figcaption {
    padding-top: var(--space-1-5);
    text-align: center;
    color: var(--ink-paper);
    font: inherit;
    font-family: var(--font-print);
    font-size: var(--font-size-card-title);
    font-weight: 600;
    font-style: italic;
    line-height: 1.05;
  }
</style>
