<script lang="ts">
  import type { PackagePiece } from "./packageData.ts";
  let { piece }: { piece: PackagePiece } = $props();
</script>

<div class="piece {piece.kind}" class:red={piece.mark === "USSR"} aria-hidden="true">
  {#if piece.kind === "cubes"}
    {#each [0, 1, 2, 3, 4, 5] as i (i)}
      <i style:--i={i}></i>
    {/each}
  {:else if piece.kind === "satellite"}
    <svg viewBox="0 0 96 70" fill="none" stroke="currentColor">
      <g stroke-width="3"><path d="M36 42 6 56M46 46 18 66M32 32 4 39M47 42 29 68" /></g>
      <circle cx="57" cy="28" r="24" fill="var(--ink-muted)" stroke="var(--ink-paper)" stroke-width="2" />
      <circle cx="62" cy="23" r="17" fill="var(--surface-map-margin)" />
      <circle cx="67" cy="19" r="7" fill="currentColor" />
      <path d="M37 15Q43 34 74 43" stroke="var(--ink-paper)" stroke-width="2" />
    </svg>
  {:else if piece.kind === "plan"}
    <svg viewBox="0 0 96 70" fill="none" stroke="currentColor">
      <path stroke-width="2" d="M6 5H90V65H6Z M7 26H30M18 26V47H38V5M38 53H68V31H56V5M68 39H90M70 5V18H90M29 47V65" />
      <path stroke-dasharray="3 2" d="M0 35H96M47 0V70" />
    </svg>
  {:else if piece.kind === "barrier"}
    <svg viewBox="0 0 96 70" fill="none" stroke="currentColor" stroke-width="9">
      <path d="M21 60V31M75 60V31M6 59H36M60 59H90" />
      <path stroke-width="23" d="M2 26H94" />
      <path stroke="var(--surface-vermilion)" d="M6 36 18 16M28 36 40 16M50 36 62 16M72 36 84 16" />
    </svg>
  {:else}
    {#if piece.kind === "pass"}<span>Passport</span>{/if}
    <strong>{piece.mark}</strong>
  {/if}
</div>

<style>
  .piece {
    height: 4.75rem;
    width: 3.4rem;
    background: var(--surface-manila) url("../game/art/grain.svg");
    color: var(--ink-paper);
    display: grid;
    align-content: center;
    justify-items: center;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    border-radius: 0.18rem;
    outline: 1px solid currentColor;
    outline-offset: -0.22rem;
    text-transform: uppercase;
    box-shadow:
      0 0.09rem var(--ink-paper),
      0 0.2rem var(--surface-manila-deep),
      0 0.29rem var(--ink-paper),
      var(--shadow-slip);
    transform: rotate(-7deg);
    line-height: 1;
  }
  .pass {
    width: 4.25rem;
    height: 5.4rem;
    background-color: var(--surface-passport-neutral);
    color: var(--surface-saffron);
    border-left: 0.3rem solid var(--surface-desk);
    font-size: var(--font-size-card-title);
    gap: var(--space-2);
  }
  .pass.red {
    background-color: var(--surface-passport-soviet);
  }
  .pass span {
    font-size: var(--font-size-label);
  }
  .chit,
  .sticker {
    width: 3rem;
    height: 3rem;
    border-radius: 50%;
    background-color: var(--surface-saffron);
    box-shadow:
      inset 0.15rem 0.1rem 0.16rem var(--surface-manila),
      0 0.22rem var(--signal-classified-deep),
      var(--shadow-slip);
  }
  .sticker {
    background-color: var(--surface-manila);
    color: var(--surface-vermilion);
  }
  .plan,
  .deck {
    background-color: var(--surface-blueprint-deep);
    color: var(--surface-sticker);
  }
  .deck {
    box-shadow:
      0 0.25rem var(--surface-manila),
      0 0.36rem var(--ink-muted),
      0 0.44rem var(--ink-primary),
      var(--shadow-slip);
  }
  .plan,
  .barrier,
  .satellite {
    width: 5.5rem;
    height: 4.2rem;
  }
  svg {
    display: block;
    width: 100%;
  }
  .barrier,
  .satellite,
  .cubes {
    outline: none;
    background: none;
    box-shadow: none;
    color: var(--surface-sticker);
    filter: drop-shadow(0.1rem 0.25rem 0.08rem var(--ink-paper));
  }
  .cubes {
    width: 4.5rem;
    grid-template-columns: repeat(3, 1fr);
    align-content: center;
    gap: var(--space-1-5);
  }
  .cubes i {
    display: block;
    width: 1.15rem;
    height: 1.15rem;
    transform: rotate(calc(10deg + var(--i) * 24deg));
    border-radius: 0.17rem;
    border: 1px solid var(--ink-stamp-neutral);
    background: var(--signal-medusa);
    box-shadow:
      inset -0.19rem -0.12rem 0.09rem var(--ink-stamp-neutral),
      inset 0.18rem 0.14rem 0.1rem var(--surface-sticker),
      0 0.15rem var(--ink-stamp-neutral);
  }
</style>
