<script lang="ts" module>
  // Keep a card's landing and its resting pose identical through undo and restore.
  export function gameEndPose(id: string, width: number) {
    let hash = 0;
    for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    const turn = (hash & 1 ? -1 : 1) * (5 + (hash >>> 1) % 10);
    return { x: ((hash >>> 8) % 23 - 11) * width / 100, y: ((hash >>> 16) % 17 - 8) * width / 100, turn };
  }
</script>

<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { CardStock } from "#lib/cards/print.ts";
  import { claimTopLayer, holdToInspect, releaseTopLayer } from "@stefan.inc/boardgame-engine/browser";
  import type { Stock } from "./cardMoves.ts";

  let { cards, assets, width, disabled, reduced }: {
    cards: Stock["end"];
    assets: CardStock;
    width: number;
    disabled: boolean;
    reduced: boolean;
  } = $props();

  let stack = $state<HTMLElement>();
  let open = $state(false);
  let dismissed = false;
  const step = $derived(Math.min(width * 2.4, width * 11 / Math.max(1, cards.length - 1)));
  function close() {
    open = false;
    dismissed = true;
  }
  function inspect() {
    if (disabled) return false;
    open = true;
    return true;
  }
  $effect(() => {
    if (!open || !stack) return;
    if (disabled) return close();
    claimTopLayer(close, stack);
    return () => releaseTopLayer(close);
  });
</script>

<svelte:window onblur={close} onpointerdowncapture={event => {
  if (open && event.target instanceof Node && !stack?.contains(event.target)) close();
}} />

<div class="stack" class:open class:reduced bind:this={stack} role="group" aria-label="Game end"
  data-ping="deck:game-end" data-ping-fallback="deck:threat"
  onpointerenter={() => dismissed = false}
  onpointermove={event => { if (event.pointerType !== "touch" && !dismissed) inspect(); }}
  onpointerleave={event => { if (event.pointerType !== "touch") close(); }}
  {@attach holdToInspect(inspect)}
  style:--reach={step * (cards.length - 1) + "px"}
  {@attach feedback("GameEndPile", () => ({ cards: cards.length, open }))}>
  {#each cards as item, i (item.id)}
    {@const rest = gameEndPose(item.id, width)}
    {@const d = cards.length === 1 ? 0 : 2 * i / (cards.length - 1) - 1}
    <div class="slot" data-ping={`card:${item.id}`} data-ping-fallback="deck:game-end"
      style:transform={open
        ? `translate(${i * step + width * 0.72}px, ${width * (-1.22 + d * d * 0.35)}px) rotate(${d * 7}deg) scale(2.5)`
        : `translate(${rest.x}px, ${rest.y}px) rotate(${rest.turn}deg)`}>
      <div class="paper"><PlayingCard stock={assets} card={item.print} thumbnail /></div>
    </div>
  {/each}
  <span class="note" aria-hidden="true">Game End</span>
</div>

<style>
  .stack { position: relative; width: 100%; aspect-ratio: 7 / 5; }
  .open::before { content: ""; position: absolute; inset: -140% calc(-145% - var(--reach)) -15% -15%; }
  .slot { position: absolute; inset: 0; }
  .paper { pointer-events: none; box-shadow: var(--shadow-lifted); border-radius: 4%; }
  .open .slot:hover { z-index: 1; }
  .open .slot:hover .paper { transform: translateY(-9%) scale(1.14); }
  .note {
    position: absolute; bottom: 116%; left: 50%; translate: -50% 0; rotate: -8deg;
    white-space: nowrap; color: var(--surface-manila); pointer-events: none;
    font-family: var(--font-signature); font-size: var(--font-size-overlay-title); line-height: 1.2;
    -webkit-text-stroke: 0.03em; text-shadow: 0 0.0625rem 0.125rem var(--ink-paper);
  }
  .note::after { content: ""; position: absolute; inset: 90% -5% auto 2%; height: 0.125rem; rotate: -3deg; background: currentColor; border-radius: 50%; }
  .open .note { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .stack:not(.reduced) .slot { transition: transform var(--duration-standard) var(--ease-mechanical); }
    .stack:not(.reduced) .paper { transition: transform var(--duration-fast) var(--ease-mechanical); }
    .stack:not(.reduced) .note { transition: opacity var(--duration-fast); }
  }
</style>
