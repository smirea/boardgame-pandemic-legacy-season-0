<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { ASHTRAY, CUP } from "#lib/scene/layout.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";

  let {
    table,
    deck,
    onfinish,
    oncancel,
  }: {
    table: Table;
    deck: boolean;
    onfinish: () => void;
    oncancel: () => void;
  } = $props();
  let paper = $state<HTMLButtonElement>();
  let drag = $state(0);
  let moved = false;
  let hold: { pointer: number; x: number } | undefined;
  let pending = $state<"ashtray" | "coffee" | null>(null);
  let timers: ReturnType<typeof setTimeout>[] = [];
  let targets = $state.raw<Record<"ashtray" | "coffee", { x: number; y: number }>>();
  const title = $derived(deck ? "CIA Legacy Deck" : "Discretionary Budget");
  const seam = Array.from(
    { length: 65 },
    (_, i) =>
      `${((i * 100) / 64).toFixed(2)}% ${(51 + (i % 2 ? 1 : -1) * ((i * 17) % 9) * 0.28 + Math.sin(i / 6) * 1.7).toFixed(2)}%`,
  ).join(",");
  function measure() {
    if (!table.project) throw new Error("Cannot dispose of a document before the camera is ready");
    targets = { ashtray: table.project(ASHTRAY), coffee: table.project({ ...CUP, y: CUP.y + 0.09 }) };
  }
  onMount(measure);
  onDestroy(() => timers.forEach(clearTimeout));

  function tear(to: "ashtray" | "coffee") {
    if (pending || !paper || !targets) return;
    hold = undefined;
    pending = to;
    const rect = paper.getBoundingClientRect();
    const target = targets[to];
    const dx = target.x - rect.x - rect.width / 2,
      dy = target.y - rect.y - rect.height / 2;
    const slow = prefersReducedMotion();
    const burn = to === "ashtray";
    soundscape.playFoley("paper-rip");
    for (const [i, shred] of paper.querySelectorAll(".shred").entries()) {
      const side = i === 0 ? -1 : 1;
      shred.animate(
        slow
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { transform: getComputedStyle(shred).transform, offset: 0 },
              { transform: `translate(${side * 30}px,${side * 64}px) rotate(${side * 13}deg)`, offset: 0.22 },
              {
                transform: `translate(${dx * 0.58}px,${dy * 0.48 - 105 + side * 36}px) scale(0.56) rotate(${side * 61}deg)`,
                offset: 0.53,
              },
              {
                transform: `translate(${dx}px,${dy}px) scale(0.24) rotate(${side * 156}deg)`,
                filter: "brightness(1)",
                opacity: 1,
                offset: 0.81,
              },
              {
                transform: `translate(${dx}px,${dy + 9}px) scale(0.1) rotate(${side * 173}deg)`,
                filter: burn ? "sepia(1) brightness(0.23)" : "brightness(0.38)",
                opacity: 0,
              },
            ],
        { duration: slow ? 220 : 1200, delay: slow ? 0 : i * 115, fill: "forwards", easing: "cubic-bezier(.23,.55,.55,1)" },
      );
    }
    timers.push(
      setTimeout(
        () => soundscape.playFoley(burn ? "weapon-match" : "paper-slide", { pan: burn ? -0.45 : 0.54 }),
        slow ? 100 : 760,
      ),
    );
    timers.push(setTimeout(onfinish, slow ? 400 : 1600));
  }
  function pull(e: PointerEvent) {
    if (!hold || hold.pointer !== e.pointerId || !paper) return;
    if (Math.abs(e.clientX - hold.x) > 5) moved = true;
    drag = Math.min(1, Math.max(-1, (e.clientX - hold.x) / (paper.clientWidth * 0.56)));
    if (Math.abs(drag) >= 1) tear(drag < 0 ? "ashtray" : "coffee");
  }
  function release(e: PointerEvent) {
    if (hold?.pointer !== e.pointerId) return;
    hold = undefined;
    drag = 0;
  }
</script>

<svelte:window onresize={measure} onpointermove={pull} onpointerup={release} onpointercancel={release} />

<div
  class="disposal"
  role="dialog"
  aria-modal="true"
  aria-label={"Destroy " + title}
  {@attach feedback("DeskDisposal", () => ({ title, pending }))}
>
  <div class="centre">
    <div class="top" class:hidden={pending}>
      <small>{deck ? "SABIK   /   NOVEMBER" : "MORRIS   /   MAY"}</small>
      <h2>{deck ? "Leave no trace" : "Cancel the account"}</h2>
      <p>Pull the {deck ? "packet" : "card"} apart or choose where to destroy it.</p>
    </div>
    <button
      bind:this={paper}
      class="evidence"
      type="button"
      aria-label={"Tear " + title + " into the ashtray"}
      disabled={Boolean(pending)}
      onpointerdown={(e) => {
        if (e.button !== 0 || hold) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        moved = false;
        hold = { pointer: e.pointerId, x: e.clientX };
      }}
      onclick={(e) => {
        if (!moved || !e.detail) tear("ashtray");
      }}
    >
      {#each [0, 1] as i}
        {@const side = i === 0 ? -1 : 1}
        <span
          class="shred"
          class:deck
          style:clip-path={`polygon(${seam},100% ${i * 100}%,0% ${i * 100}%)`}
          style:transform={`translate(${drag * side * 1.5}rem,${Math.abs(drag) * side * 1.9}rem) rotate(${-4 + side * drag * 8}deg)`}
        >
          <span class="border">
            <small>LANGLEY &nbsp; / &nbsp; {deck ? "11–12" : "03–07"}</small>
            {#if deck}
              <span class="seal">CIA</span>
              <strong>Legacy<br />Deck</strong>
              <em>Keep sealed</em>
            {:else}
              <img src="/art/characters/coop-cutout.webp" alt="" draggable="false" />
              <strong>Discretionary<br />Budget</strong>
              <em>Revoked</em>
            {/if}
          </span>
        </span>
      {/each}
    </button>
    <button class="back" class:hidden={pending} type="button" disabled={Boolean(pending)} onclick={oncancel}>
      Return to briefing
    </button>
  </div>
  {#if targets}
    {#each ["ashtray", "coffee"] as id}
      {@const which = id === "ashtray" ? "ashtray" : "coffee"}
      {@const point = targets[which]}
      <button
        type="button"
        class="target"
        class:marked={which === "ashtray" ? drag < 0 : drag > 0}
        style:left={point.x + "px"}
        style:top={point.y + "px"}
        disabled={Boolean(pending)}
        onclick={() => tear(which)}
      >
        <span class:hidden={pending}>{which === "ashtray" ? "Burn in ashtray" : "Soak in coffee"}</span>
        {#if pending === which}
          <b class:burn={which === "ashtray"}></b>
        {/if}
      </button>
    {/each}
  {/if}
</div>

<style>
  .disposal {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    z-index: var(--z-cover);
    background: color-mix(in srgb, var(--surface-desk) 49%, transparent);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    isolation: isolate;
    overflow: hidden;
  }
  .centre {
    display: grid;
    justify-items: center;
    gap: var(--space-6);
    text-align: center;
  }
  .top {
    text-shadow: 0 0.12rem 0.3rem var(--ink-paper);
  }
  h2 {
    margin: 0;
    text-transform: uppercase;
    font-weight: 800;
    font-size: var(--font-size-display);
    font-style: italic;
    line-height: 1.12;
  }
  p {
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    margin: var(--space-1) 0;
  }
  small {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.12em;
  }
  .evidence {
    position: relative;
    width: min(18rem, 35vh);
    aspect-ratio: 0.706;
    cursor: ew-resize;
    touch-action: none;
    user-select: none;
    filter: drop-shadow(0.45rem 0.85rem 0.55rem color-mix(in srgb, var(--ink-paper) 80%, transparent));
    animation: arrive 420ms var(--ease-mechanical);
  }
  .shred {
    display: block;
    position: absolute;
    inset: 0;
    background: var(--surface-map-margin) url("../game/art/grain.svg");
    color: var(--ink-paper);
    padding: var(--space-3);
    will-change: transform;
  }
  .deck {
    background: var(--ink-paper) url("../game/art/linen.webp");
    color: var(--surface-map-margin);
    background-blend-mode: soft-light;
  }
  .border {
    display: grid;
    align-items: center;
    justify-items: center;
    height: 100%;
    border: 0.2rem double currentColor;
    overflow: hidden;
  }
  .seal {
    font-size: var(--font-size-hero);
    border: 0.25rem solid currentColor;
    border-radius: 50%;
    aspect-ratio: 1;
    line-height: 1.6;
    width: 54%;
    font-weight: 800;
  }
  .border img {
    width: 87%;
    height: 20vh;
    object-position: top;
    object-fit: cover;
    mix-blend-mode: multiply;
  }
  strong {
    display: block;
    width: 100%;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-weight: 800;
    font-size: var(--font-size-overlay-title);
    font-style: italic;
    line-height: 0.94;
    padding: var(--space-2);
    text-transform: uppercase;
  }
  em {
    color: var(--surface-vermilion);
    border: 0.2rem solid currentColor;
    line-height: 1;
    transform: rotate(-7deg);
    font-weight: 800;
    letter-spacing: 0.1em;
    font-size: var(--font-size-sheet-title);
    padding: var(--space-1) var(--space-2);
    text-transform: uppercase;
  }
  .back,
  .target span {
    padding: var(--space-2) var(--space-4);
    background: var(--surface-manila) url("../game/art/grain.svg");
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    font-size: var(--font-size-button);
    font-weight: 700;
  }
  .target {
    position: absolute;
    transform: translate(-50%, -50%);
    border: 2px dashed var(--surface-map-margin);
    border-radius: 50%;
    width: 12vw;
    aspect-ratio: 1;
    transition: transform 260ms ease;
  }
  .target span {
    position: absolute;
    bottom: 0;
    left: 50%;
    width: max-content;
    transform: translate(-50%, 80%) rotate(-3deg);
    background-color: var(--surface-vermilion);
    color: var(--surface-map-margin);
    font-style: italic;
    text-transform: uppercase;
  }
  .target:nth-last-child(1) span {
    right: 57%;
    left: auto;
    transform: translateY(75%) rotate(4deg);
  }
  .target.marked,
  .target:hover:enabled {
    transform: translate(-50%, -50%) scale(1.08);
    border-style: solid;
  }
  .target:disabled {
    border-color: transparent;
  }
  .hidden {
    visibility: hidden;
  }
  b {
    position: absolute;
    inset: 44%;
    opacity: 0;
    border-radius: 50%;
    border: 0.22rem solid var(--surface-manila);
    animation: ripple 700ms ease-out 740ms;
  }
  b.burn {
    background: var(--surface-vermilion);
    border-color: var(--surface-vermilion);
    box-shadow: 0 0 0.45rem var(--surface-manila);
    animation-name: char;
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(18%) rotate(-7deg) scale(0.66);
    }
  }
  @keyframes ripple {
    from {
      opacity: 0.93;
      transform: scale(0.3);
    }
    to {
      opacity: 0;
      transform: scale(4);
    }
  }
  @keyframes char {
    from {
      opacity: 0;
      transform: scale(0.1);
    }
    48% {
      opacity: 1;
      transform: scale(1.6);
    }
    to {
      opacity: 0;
      transform: translateY(-300%) scale(0.2);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .evidence,
    b {
      animation: none;
    }
    .target {
      transition: none;
    }
  }
</style>
