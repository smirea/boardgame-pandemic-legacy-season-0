<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Card } from "./catalog.ts";
  import type { CardStock } from "./print.ts";
  import PlayingCard from "./PlayingCard.svelte";

  let {
    cards, stock, count = $bindable(0), flipped = $bindable(false),
  }: {
    cards: readonly Card[];
    stock: CardStock;
    count?: number;
    flipped?: boolean;
  } = $props();

  const top = $derived(cards[count]);
  const held = $derived(cards[count - 1]);
  const remaining = $derived(cards.length - count);
  const faceUp = (card: Card) => card.face.kind === "legacy" || !card.back;
  let dealing = $state(false);

  export function draw() {
    if (!top || dealing) return;
    dealing = true;
    flipped = false;
    count++;
    soundscape.playFoley("card-deal");
  }

  export function turn() {
    if (!held?.back || dealing) return;
    flipped = !flipped;
    soundscape.playFoley("card-flip");
  }

  export function seek(next: number) {
    if (!Number.isInteger(next) || next < 0 || next > cards.length) throw new RangeError("Invalid draw position");
    dealing = false;
    flipped = false;
    count = next;
  }
</script>

<div class="piles" {@attach feedback("DrawPile", () => ({ count, remaining, id: held?.id }))}>
  <div class="slot">
    {#if top}
      <button
        class="stock"
        type="button"
        aria-label="Draw one card"
        disabled={dealing}
        style:--thickness={`${Math.min(0.95, remaining * 0.024)}rem`}
        onclick={draw}
      >
        <PlayingCard {stock} card={top} reverse={!faceUp(top)} />
      </button>
    {:else}
      <span>Empty</span>
    {/if}
  </div>
  <div class="slot">
    {#if held}
      {#key count}
        <div class="slide" class:dealing class:face-up={faceUp(held)} onanimationend={() => dealing = false}>
          <button
            type="button"
            class="reveal"
            class:flipped
            disabled={dealing || !held.back}
            aria-label="Flip drawn card"
            onclick={turn}
          >
            <span class="front"><PlayingCard {stock} card={held} /></span>
            {#if held.back}
              <span class="back"><PlayingCard {stock} card={held} reverse /></span>
            {/if}
          </button>
        </div>
      {/key}
    {:else}
      <span>Drawn card</span>
    {/if}
  </div>
</div>

<style>
  .piles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-10);
    width: min(100%, 84vh);
    margin: auto;
    perspective: 80rem;
  }
  .slot {
    display: grid;
    place-items: center;
    aspect-ratio: 250 / 350;
    border: 1px dashed var(--border-strong);
    border-radius: 3.5% / 2.5%;
    color: var(--ink-muted);
  }
  .stock, .reveal, .slide { width: 100%; display: block; }
  .stock {
    border-radius: inherit;
    background: var(--surface-manila);
    box-shadow: 0 var(--thickness) 0 var(--surface-manila-deep), var(--shadow-lifted);
    transition: translate var(--duration-fast) var(--ease-mechanical);
  }
  button:enabled { cursor: pointer; }
  .stock:enabled:hover { translate: 0 -0.25rem; }
  .slide, .reveal { transform-style: preserve-3d; }
  .slide.dealing { animation: deal 620ms var(--ease-mechanical); }
  .reveal { position: relative; transition: transform 440ms var(--ease-mechanical); }
  .reveal.flipped { transform: rotateY(180deg); }
  .front, .back { display: block; backface-visibility: hidden; }
  .back { position: absolute; inset: 0; transform: rotateY(180deg); }
  .slide.face-up { animation-name: none; }
  .slide.face-up.dealing { animation-name: slide; }
  @keyframes slide {
    from { transform: translate3d(calc(-100% - var(--space-10)), 0, 0.5rem); }
    46% { transform: translate3d(-50%, -3%, 5rem) rotateZ(-5deg); }
    to { transform: none; }
  }
  @keyframes deal {
    from { transform: translate3d(calc(-100% - var(--space-10)), 0, 0.5rem) rotateY(-180deg); }
    44% { transform: translate3d(-58%, -4%, 6rem) rotateZ(-6deg) rotateY(-98deg); }
    90% { transform: translate3d(1%, 1%, 0.45rem) rotateZ(1deg); }
    to { transform: none; }
  }
</style>
