<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import type { Card } from "./catalog.ts";
  import { NO_MARKS, type CardMarks } from "./cityCard.ts";
  import { printCard, scan, type CardStock } from "./print.ts";

  let {
    stock, card, marks = NO_MARKS, reverse = false, thumbnail = false,
  }: {
    stock: CardStock;
    marks?: CardMarks;
    thumbnail?: boolean;
  } & ({ card: Card; reverse?: boolean } | { card: null; reverse: true }) = $props();

  const src = $derived(card && scan(card, reverse));
  const hidden = $derived(!card || (reverse && card.back === "player"));
  const label = $derived(hidden ? "Player card · face down" : `${card!.title} · ${card!.face.kind}${reverse ? " · reverse" : ""}`);
  const id = $derived(hidden ? "back/player" : card!.id);

  function paint(element: HTMLElement) {
    let current = true;
    const print = printCard(stock, card, reverse, marks, thumbnail ? 1 : 3);
    void print.then((canvas) => {
      if (current) element.replaceChildren(canvas);
    });
    return () => {
      current = false;
      element.replaceChildren();
    };
  }
</script>

<span
  class="playing-card"
  class:wide={card?.face.kind === "reference"}
  data-card={id}
  role="img"
  aria-label={label}
  {@attach feedback("PlayingCard", () => ({ id, reverse, marks }))}
>
  {#if src}
    <ArchivePrint {src} label={label} lazy={thumbnail} />
  {:else}
    <span class="print" {@attach paint}></span>
  {/if}
</span>

<style>
  .playing-card {
    display: block;
    width: 100%;
    aspect-ratio: 250 / 350;
    overflow: hidden;
    border-radius: 3.5% / 2.5%;
    box-shadow: var(--shadow-slip);
    background: var(--surface-chrome);
  }
  .wide { aspect-ratio: 436 / 270; }
  .print, .print :global(canvas) { display: block; width: 100%; height: 100%; }
</style>
