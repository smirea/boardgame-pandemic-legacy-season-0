<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { groupActions } from "./actionPrints.ts";

  let {
    groups, narrow, selected, onpick, onpreview,
  }: {
    groups: ReturnType<typeof groupActions>;
    narrow: boolean;
    selected?: string;
    onpick: (title: string, anchor: HTMLElement) => void;
    onpreview: (title: string | null) => void;
  } = $props();
</script>

<nav
  aria-label="Available actions"
  class:stacked={groups.length > 4 || (narrow && groups.length === 4)}
  class:narrow
  class:three-rows={narrow && groups.length > 4}
  {@attach feedback("ActionCards", () => ({ actions: groups.map(g => g.art.title) }))}
>
  {#each groups as { art, choices }, i (art.title)}
    <button
      type="button"
      aria-expanded={selected === art.title}
      onpointerenter={() => onpreview(art.title)}
      onpointerleave={() => onpreview(null)}
      onfocus={() => onpreview(art.title)}
      onblur={() => onpreview(null)}
      onclick={(e) => onpick(art.title, e.currentTarget)}
      style:--tilt={[-1.2, 0.65, -0.6, 1.1, -0.5, 1.2][i] + "deg"}
      {@attach feedback("IllustratedOrder", () => ({ title: art.title, options: choices.length }))}
    >
      <span class="image" aria-hidden="true"><i style:background-position={art.position}></i></span>
      <span class="text">
        <strong>{art.title}</strong>
        <span>{art.detail}</span>
      </span>
    </button>
  {/each}
</nav>

<style>
  nav {
    position: fixed;
    bottom: 1.65vh;
    left: var(--orders-left);
    right: 12.8vw;
    height: 17.4vh;
    display: flex;
    justify-content: center;
    gap: var(--space-1-5);
    pointer-events: none;
    z-index: var(--z-dock);
  }
  button {
    flex: 1;
    pointer-events: auto;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: start;
    cursor: pointer;
    max-width: 12.5vw;
    min-width: 0;
    text-align: left;
    padding: var(--space-1);
    border: 1px solid var(--border-paper);
    background: var(--surface-map-margin) url("../game/art/grain.svg");
    color: var(--ink-paper);
    box-shadow: 0 0.13rem var(--surface-manila-deep), 0 0.2rem var(--ink-paper), var(--shadow-lifted);
    transform: rotate(var(--tilt));
    transition: transform var(--duration-fast) var(--ease-mechanical), background-color var(--duration-fast);
  }
  .image {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--surface-desk);
    border-bottom: 0.2rem solid var(--surface-vermilion);
  }
  i {
    width: 102%;
    aspect-ratio: 1;
    background: url("./orders.webp") no-repeat;
    background-size: 400% 300%;
    align-self: center;
  }
  .text {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--space-0-5);
    padding: var(--space-1) var(--space-0-5);
    font-family: var(--font-display);
    line-height: 1.06;
  }
  strong {
    font-size: var(--font-size-card-title);
    text-transform: uppercase;
    font-style: italic;
    font-weight: 800;
    letter-spacing: 0.01em;
  }
  .text span {
    font-weight: 550;
    font-size: var(--font-size-label);
  }
  nav.stacked {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: 1fr 1fr;
  }
  .stacked button {
    max-width: none;
    flex-direction: row;
    padding: var(--space-0-5);
    min-height: 0;
  }
  .stacked .image {
    flex: 0 0 auto;
    max-width: 34%;
    aspect-ratio: 1;
    border-bottom: 0;
    border-right: 0.16rem solid var(--surface-vermilion);
  }
  .stacked .text {
    padding: 0 var(--space-1);
  }
  .stacked strong { font-size: var(--font-size-button); }
  nav.narrow.stacked { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  nav.three-rows {
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
  }
  .three-rows .text { gap: 0; }
  button:hover, button:focus-visible, button[aria-expanded=true] {
    z-index: 1;
    background-color: var(--surface-saffron);
    transform: translateY(-0.55rem) rotate(0) scale(1.04);
  }
  button:active { transform: translateY(0); }
  @keyframes deal {
    from { translate: 0 0.8rem; opacity: 0; }
  }
  @media (prefers-reduced-motion: no-preference) {
    button { animation: deal var(--duration-standard) var(--ease-mechanical); }
  }
  @media (prefers-reduced-motion: reduce) {
    button { transition: none; }
    button:hover, button:focus-visible, button[aria-expanded=true] { transform: none; }
  }
</style>
