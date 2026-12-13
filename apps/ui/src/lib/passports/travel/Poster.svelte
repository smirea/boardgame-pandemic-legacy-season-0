<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Arrival } from "./arrivals.svelte.ts";

  let { visit, palette, light, model, drift }: {
    visit: Arrival; palette: Palette; light: number; model: number; drift: number;
  } = $props();

  const outfit = $derived(visit.outfits[0]!);
</script>

<div class="poster" aria-hidden="true" {@attach feedback("TravelPoster", () => ({ outfit: outfit.item.id }))}>
  <svg class="coast" viewBox="0 0 880 900" preserveAspectRatio="xMidYMid slice"
    style:transform={`scale(${1.12 - model * 0.12 + drift * 0.04})`}>
    <rect width="880" height="900" fill="var(--surface-map-margin)" />
    <circle cx="405" cy={390 - light * 115} r="238" fill="var(--surface-vermilion)" />
    <path d="M0 205L530 0h21L0 209 M0 229L688 0H713L0 231" fill="var(--surface-saffron)" />
    <path d="M62 164q16-6 30 5 5-12 27-18-21 12-25 23z M140 120q13-2 18 3 4-8 17-10l-16 15z"
      fill="var(--surface-desk)" transform={`translate(${drift * 32} ${-drift * 14})`} />
    <path d="M0 333L144 395 176 390 324 457 520 444 737 300 885 317V590H0Z" fill="var(--surface-saffron)" />
    <path d="M0 388L117 433 205 491 396 510 700 402 880 278V569H0Z" fill="var(--surface-map-ocean)" />
    <path d="M0 414L72 454 94 454 137 480 277 530 400 559 880 385V575H0Z" fill="var(--surface-desk)" />
    {#each Array(15) as _, i (i)}
      <g transform={`translate(${i * 20} ${421 + i * 8 + (i % 4) * 5})`}>
        <path d="M0 0h28v30H0" fill="var(--surface-map-margin)" />
        <path d="M-4 0L9-8H25L31 0" fill="var(--surface-vermilion)" />
        <path d="M17 0h11v30H17 M4 4h3v7H4 M10 4h3v7h-3 M8 18h5v12H8" fill="var(--surface-ashtray)" />
      </g>
    {/each}
    <path d="M0 464L86 493 224 553H0Z" fill="var(--surface-desk)" />
    <path d="M0 560L880 542V900H0" fill="var(--surface-lagoon)" />
    <path d="M0 555L720 542 32 563 292 570 0 569Z" fill="var(--surface-map-margin)" />
    {#each Array(56) as _, i (i)}
      <path d={`M${i * 157 % 880} ${578 + i * 83 % 275}l${18 + i * 79 % 138} -3 -22 4Z`}
        fill={i % 4 === 0 ? "var(--surface-desk)" : "var(--surface-map-margin)"} opacity={0.36 + i % 3 * 0.22} />
    {/each}
    <g transform={`translate(${92 + model * 32 + drift * 55} ${657 + Math.sin(drift * Math.PI * 3) * 2}) rotate(-3)`}>
      <path d="M-142 3L28-2 4 4 -93 19 0 4Z M9-9H52L41-19H22Z" fill="var(--surface-map-margin)" />
      <path d="M0-11H81L65-1H7Z M31-17H42L48-12H32Z" fill="var(--surface-desk)" />
      <path d="M-6-10L81-11 64-7H1Z" fill="var(--surface-vermilion)" />
    </g>
    <path d="M0 813L880 692V900H0Z" fill="var(--surface-ashtray)" />
    <path d="M0 817L880 704V900H0Z" fill="var(--surface-desk)" />
    {#each [0, 48, 74] as x, i (x)}
      <path d="M-12 900L7 640Q-23 620 14 270Q40 593 15 640L19 900" fill="var(--surface-desk)"
        transform={`translate(${x} ${i * 135}) scale(${1 - i * 0.15})`} />
    {/each}
  </svg>
  <div class="figure"
    style:transform={`translate(-50%, ${(1 - model) * 8}%) scale(${1.64 - model * 0.64 + drift * 0.045})`}
    style:filter={`brightness(${0.08 + light * 0.92}) drop-shadow(0.45rem 0.18rem var(--surface-desk))`}>
    <AgentPortrait {palette} seat={visit.book.color} appearance={outfit.look} poster fill />
  </div>
  <div class="grain"></div>
  {#if light < 1}
    {#each Array(9) as _, i (i)}
      <div class="blind" style:top={i * 12 - 3 + "%"}
        style:transform={`skewY(-7deg) scaleY(${1 - light})`}></div>
    {/each}
  {/if}
</div>

<style>
  .poster {
    position: absolute;
    inset: 0 42% 0 0;
    overflow: hidden;
    background: var(--surface-saffron);
    clip-path: polygon(0 0, 100% 0, 74% 100%, 0 100%);
  }
  .grain, .coast {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .grain { background: url("../../game/art/grain.svg"); mix-blend-mode: multiply; }
  .figure {
    position: absolute;
    /* The diagonal leaves 74% at the waist, including the final 4.5% drift. */
    width: 69%;
    height: 98%;
    left: 37%;
    bottom: 0;
    transform-origin: 50% 21%;
  }
  .blind {
    position: absolute;
    left: -10%;
    width: 120%;
    height: 14%;
    background: var(--surface-desk);
  }
</style>
