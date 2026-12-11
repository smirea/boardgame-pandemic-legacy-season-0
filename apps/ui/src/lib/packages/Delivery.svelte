<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { onMount } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { DECK, sheetToDesk } from "#lib/scene/layout.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import type { LoosePiece } from "./BoxTray.svelte";
  import ParcelPiece from "./ParcelPiece.svelte";
  import { DESTINATIONS, type Destination } from "./packageData.ts";

  type Point = { x: number; y: number };
  let { table, pieces, onfinish }: { table: Table; pieces: LoosePiece[]; onfinish: () => void } = $props();
  let flights = $state.raw<(LoosePiece & { target: Point })[]>([]);

  function targets(destination: Destination): Point[] {
    if (destination === "playerDeck" || destination === "novosibirsk" || destination === "mexico-city") {
      if (!table.project) throw new Error("Cannot deliver before the desk camera is ready");
      return [table.project(destination === "playerDeck" ? DECK : sheetToDesk(CITY_POS[destination]))];
    }
    const nodes = document.querySelectorAll(`[data-receive="${destination}"]`);
    if (!nodes.length) throw new Error(`Missing table destination for ${destination}`);
    return Array.from(nodes, (node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
  }

  onMount(() => {
    const still = prefersReducedMotion();
    flights = pieces.flatMap((item) => targets(item.piece.to).map((target) => ({ ...item, target })));
    const timers = flights.map(({ piece }, i) =>
      setTimeout(
        () => {
          soundscape.playFoley(piece.kind === "chit" || piece.kind === "cubes" ? "stamp-thump" : "paper-slide");
        },
        still ? 0 : i * 105 + 525,
      ),
    );
    timers.push(setTimeout(onfinish, still ? 400 : 940 + flights.length * 105));
    return () => timers.forEach((timer) => clearTimeout(timer));
  });
</script>

<div class="delivery" role="status" aria-live="polite">
  {#each flights as f, i (i)}
    <div
      class="flight"
      style:left={f.x + "px"}
      style:top={f.y + "px"}
      style:--dx={f.target.x - f.x + "px"}
      style:--dy={f.target.y - f.y + "px"}
      style:--i={i}
    >
      <ParcelPiece piece={f.piece} />
    </div>
  {/each}
  <div class="receipt">{pieces.map((p) => p.piece.label + " → " + DESTINATIONS[p.piece.to]).join("   /   ")}</div>
</div>

<style>
  .delivery {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
  }
  .flight {
    position: absolute;
    animation: place 845ms var(--ease-mechanical) calc(var(--i) * 105ms) both;
  }
  @keyframes place {
    from {
      transform: translate(-50%, -50%);
    }
    32% {
      transform: translate(calc(var(--dx) * 0.27 - 50%), calc(var(--dy) * 0.27 - 50% - 6vh)) scale(1.18) rotate(10deg);
    }
    86% {
      transform: translate(calc(var(--dx) - 50%), calc(var(--dy) - 50%)) scale(0.56) rotate(-8deg);
      opacity: 1;
    }
    to {
      transform: translate(calc(var(--dx) - 50%), calc(var(--dy) - 50%)) scale(0.22);
      opacity: 0;
    }
  }
  .receipt {
    position: absolute;
    bottom: 1vh;
    left: 50%;
    transform: translateX(-50%);
    background: var(--surface-manila);
    color: var(--ink-paper);
    padding: var(--space-1-5) var(--space-3);
    box-shadow: var(--shadow-slip);
    width: max-content;
    max-width: 78vw;
    text-align: center;
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 700;
  }
  @media (prefers-reduced-motion: reduce) {
    .flight {
      animation: none;
      display: none;
    }
  }
</style>
