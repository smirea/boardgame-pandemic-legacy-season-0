<script lang="ts">
  import type { Card } from "./catalog.ts";
  import type { CardStock } from "./print.ts";
  import PlayingCard from "./PlayingCard.svelte";

  let { stock, card, flipped, onturn }: {
    stock: CardStock;
    card: Card;
    flipped: boolean;
    onturn?: () => void;
  } = $props();
</script>

<button type="button" class={{ flipped }} disabled={!onturn || !card.back} aria-label="Flip drawn card" aria-pressed={flipped} onclick={onturn}>
  <span class="front" aria-hidden={flipped}><PlayingCard {stock} {card} /></span>
  {#if card.back}
    <span class="back" aria-hidden={!flipped}><PlayingCard {stock} {card} reverse /></span>
  {/if}
</button>

<style>
  button { width: 100%; display: block; position: relative; transform-style: preserve-3d; transition: transform var(--duration-deliberate) var(--ease-mechanical); }
  button:enabled { cursor: pointer; }
  button.flipped { transform: rotateY(180deg); }
  .front, .back { display: grid; align-items: center; backface-visibility: hidden; }
  [aria-hidden="true"] { position: absolute; inset: 0; }
  .back { transform: rotateY(180deg); }
</style>
