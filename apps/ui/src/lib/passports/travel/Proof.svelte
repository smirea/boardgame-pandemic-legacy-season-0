<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import GearSwatch from "../GearSwatch.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { valiseFeltTextureUrl } from "#lib/surfaces/materials.ts";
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

</script>

<figure
  {@attach feedback("TravelEdition", () => ({ item: item.id }))}
  style:opacity={Math.min(1, turn * 4)}
  style:transform={`perspective(45rem) translate(${spread * (turn - 1) * 90}%, ${(1 - turn) * 85}%) rotateX(${(turn - 1) * 66}deg) rotate(${total === 1 ? -4 : spread * 3}deg)`}>
  <div class="exposure" aria-hidden="true" data-crop={item.slot} style:--shade={index % 2 ? "var(--surface-lagoon)" : "var(--surface-saffron)"}>
    {#if edition.loose}
      <div class="felt" style:background-image={`url(${valiseFeltTextureUrl(palette)})`}>
        <GearSwatch {palette} face={look.baseId} slot={item.slot} value={item.id} loose />
      </div>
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
    container-type: inline-size;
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
    container-type: inline-size;
    position: relative;
    background: var(--shade) url("../../game/art/grain.svg");
    overflow: hidden;
  }
  .felt {
    position: absolute;
    inset: 0;
    background-size: cover;
    box-shadow: inset 0 0 1rem var(--surface-desk);
  }
  .exposure .felt :global(canvas) {
    position: absolute;
    inset: 10%;
    width: 80%;
    height: 80%;
    object-fit: contain;
    object-position: center;
    filter: drop-shadow(0.16rem 0.3rem 0.16rem var(--ink-paper));
  }
  .exposure :global(canvas) {
    position: absolute;
    width: 100%;
    height: 100%;
  }
  /* Five prints share a full-passport reveal. Frame details by the print's
     width so a narrow photo still includes the far end of a pipe or brim. */
  .exposure:not([data-crop="wardrobe"]) > :global(canvas) {
    width: calc(100% * var(--poster-detail)) !important;
    height: auto !important;
    aspect-ratio: auto !important;
    left: 50%;
    translate: calc(-1 * var(--poster-center)) 0;
    transform-origin: var(--poster-center) 0;
  }
  .exposure:is([data-crop="hat"], [data-crop="hair"]) > :global(canvas) {
    transform: scale(1.83) translateX(-2.5cqw);
  }
  .exposure:is([data-crop="eyewear"], [data-crop="mark"], [data-crop="earrings"]) > :global(canvas) {
    transform: scale(2.95) translate(-2cqw, -9%);
  }
  .exposure[data-crop="mouth"] > :global(canvas) {
    transform: scale(2.35) translate(-9.5cqw, -8%);
  }
  .exposure[data-crop="facialHair"] > :global(canvas) {
    transform: scale(2.35) translate(-3cqw, -10%);
  }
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
  @container (width < 7rem) {
    figcaption { font-size: var(--font-size-body); }
  }
  @container (width < 6.25rem) {
    figcaption { font-size: var(--font-size-label); }
  }
</style>
