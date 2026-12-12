<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { groupActions } from "./actionPrints.ts";
  import type { Season0ActionRow } from "./hudData.ts";

  let {
    group, onchoose, onclose,
  }: {
    group: ReturnType<typeof groupActions>[number];
    onchoose: (row: Season0ActionRow) => void;
    onclose: () => void;
  } = $props();

  let page = $state(0);
  const pages = $derived(Math.ceil(group.choices.length / 4));
  const index = $derived(Math.min(page, pages - 1));
  const stops = $derived(group.choices.slice(index * 4, index * 4 + 4));
</script>

<section aria-label={group.art.title + " destinations"} {@attach feedback("TravelChoices")}>
  <button type="button" class="back" onclick={onclose} aria-label="Back to all actions">
    <i style:background-position={group.art.position}></i>
    ‹ Back
  </button>
  <div class="schedule">
    <div class="head">
      <strong>{group.art.title}</strong>
      {#if pages > 1}
        <button type="button" onclick={() => page = (index + 1) % pages}>More · {index+1}/{pages} ›</button>
      {:else}
        <span>Pick here or on the map</span>
      {/if}
    </div>
    <div class="stops">
      {#each stops as row (row.id)}
        <button
          type="button"
          data-testid={`action-row-${row.id}`}
          onclick={() => onchoose(row)}
          aria-label={[row.label, row.detail].filter(Boolean).join(" · ")}
          {@attach feedback("ActionRow", () => ({ id: row.id, label: row.label }))}
        >
          <b>{pack.cityById[row.targetCity!].name}</b>
          {#if row.detail}<small>{row.detail}</small>{/if}
        </button>
      {/each}
    </div>
  </div>
</section>

<style>
  section {
    position: fixed;
    z-index: var(--z-dock);
    bottom: 1.65vh;
    height: 17.4vh;
    left: var(--orders-left);
    right: 12.8vw;
    display: flex;
    background: var(--surface-map-margin) url("../game/art/grain.svg");
    box-shadow: 0 0.17rem var(--surface-manila-deep), var(--shadow-lifted);
    border: 1px solid var(--border-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    padding: var(--space-1);
    gap: var(--space-2);
  }
  button {
    cursor: pointer;
    padding: var(--space-0-5) var(--space-1);
    font: inherit;
    font-size: var(--font-size-control);
    color: inherit;
    line-height: 1;
  }
  .back {
    display: flex;
    padding: 0 0 var(--space-1-5);
    gap: var(--space-1);
    width: min(10vh, 21%);
    flex-direction: column;
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-weight: 800;
    text-transform: uppercase;
    font-size: var(--font-size-button);
  }
  i {
    width: 100%;
    aspect-ratio: 1;
    background: url("./orders.webp") no-repeat;
    background-size: 400% 300%;
  }
  .schedule {
    display: flex;
    flex: 1;
    flex-direction: column;
    padding-right: var(--space-1);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 0.14rem solid var(--surface-vermilion);
    font-size: var(--font-size-label);
    font-weight: 600;
    gap: var(--space-1);
  }
  strong {
    text-transform: uppercase;
    font-size: var(--font-size-card-title);
    font-style: italic;
  }
  .head button { color: var(--ink-stamp-soviet); font-weight: 800; }
  .stops {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    flex: 1;
  }
  .stops button {
    text-align: left;
    border-bottom: 1px solid var(--border-paper);
    font-size: var(--font-size-card-title);
  }
  .stops button:nth-child(odd) { border-right: 1px solid var(--border-paper); }
  .stops small {
    display: block;
    font-size: var(--font-size-label);
    font-weight: 550;
    color: var(--ink-paper-muted);
  }
  @keyframes slide-in {
    from { translate: 1.25rem 0; opacity: 0; }
  }
  @media (prefers-reduced-motion: no-preference) {
    section { animation: slide-in var(--duration-fast) var(--ease-mechanical); }
  }
  button:hover, button:focus-visible { background: var(--surface-saffron); color: var(--ink-paper); }
</style>
