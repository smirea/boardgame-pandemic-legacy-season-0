<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { anchoredTopLayer } from "#lib/surfaces/portal.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { Season0ActionRow } from "./hudData.ts";
  import { actionPrint } from "./actionPrints.ts";

  let {
    palette,
    anchor,
    surname,
    order,
    locationName = "",
    actions,
    extraActions = [],
    actionsLeft = 0,
    onchoose,
    onclose,
  }: {
    palette: Palette;
    anchor: () => HTMLElement | null;
    surname: string;
    order?: ReturnType<typeof actionPrint>;
    locationName?: string;
    actions: readonly Season0ActionRow[];
    extraActions?: readonly Season0ActionRow[];
    actionsLeft?: number;
    onchoose: (action: Season0ActionRow) => void;
    onclose: () => void;
  } = $props();

  let showUnavailable = $state(false);
  let showMore = $state(false);
  let morePage = $state(0);
  const MORE_PAGE_SIZE = 6;
  const paginated = $derived(!!order && actions.length > 5);
  const moreChoices = $derived(paginated ? actions : extraActions);
  const morePageCount = $derived(Math.max(1, Math.ceil(moreChoices.length / MORE_PAGE_SIZE)));
  const clampedMorePage = $derived(Math.min(morePage, morePageCount - 1));
  const pagedExtraActions = $derived(
    moreChoices.slice(clampedMorePage * MORE_PAGE_SIZE, (clampedMorePage + 1) * MORE_PAGE_SIZE),
  );
  let panelEl = $state<HTMLElement | null>(null);

  const available = $derived(actions.filter((a) => a.legal));
  const unavailable = $derived(actions.filter((a) => !a.legal));
  const isWide = $derived(showUnavailable || showMore || paginated);

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      onclose();
    }
  }

  function onWindowPointerDown(event: PointerEvent) {
    const target = event.target as Node | null;
    const btn = anchor();
    if (target && (panelEl?.contains(target) || btn?.contains(target))) return;
    onclose();
  }
</script>

<svelte:window onkeydown={onWindowKeydown} onpointerdown={onWindowPointerDown} />

<section
  bind:this={panelEl}
  class="action-popover"
  class:expanded={isWide}
  aria-label={`${surname}'s field actions`}
  {@attach anchoredTopLayer(anchor, { align: order ? "center" : "right", placement: "top", gap: "3" })}
  {@attach feedback("OperativeActionPanel", () => ({
    surname,
    legal: available.length + extraActions.length,
    unavailable: unavailable.length,
    showUnavailable,
    showMore,
  }))}
>
  <PaperSheet {palette} stock="manila" elevated tilt={0.35} seed={43}>
    <div class="reference-card">
      <header class="card-head">
        {#if order}<i class="illustration" style:background-position={order.position} aria-hidden="true"></i>{/if}
        <strong>{order?.title ?? surname}{!order && locationName ? ` · ${locationName}` : ""}</strong>
        <span class="remaining">{actionsLeft} {actionsLeft === 1 ? "action" : "actions"} left</span>
        <button type="button" class="close-btn" aria-label="Close actions" onclick={onclose}>×</button>
      </header>

      {#if !isWide && available.length > 0}
        <ul class="action-list">
          {#each available as row (row.id)}
            <li>
              <button
                type="button"
                class="action-row"
                data-testid={`action-row-${row.id}`}
                onclick={() => onchoose(row)}
                {@attach feedback("ActionRow", () => ({ id: row.id, label: row.label }))}
              >
                {#if !order}<i class="illustration" style:background-position={actionPrint(row).position} aria-hidden="true"></i>{/if}
                <span class="row-copy">
                  <span class="row-title">
                    {row.label}
                    {#if row.free}<em class="free-tag">free</em>{/if}
                  </span>
                  {#if row.detail}
                    <span class="row-detail">{row.detail}</span>
                  {/if}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {:else if !isWide}
        <p class="empty-note">
          {actionsLeft <= 0
            ? "0 actions left — End Actions or Undo Z."
            : "Click a highlighted city on the map or play a card."}
        </p>
      {/if}

      {#if moreChoices.length > 0}
        {#if !paginated}
        <button
          type="button"
          class="unavail-toggle"
          aria-expanded={showMore}
          data-testid="open-all-orders"
          onclick={() => {
            showMore = !showMore;
            if (showMore) showUnavailable = false;
          }}
        >
          <span aria-hidden="true">{showMore ? "▾" : "▸"}</span>
          {showMore ? "Back to suggested actions" : "More actions & travel"}
        </button>
        {/if}

        {#if showMore || paginated}
          <ul class="action-list blocked-list">
            {#each pagedExtraActions as row (row.id)}
              <li>
                <button
                  type="button"
                  class="action-row"
                  data-testid={`action-row-${row.id}`}
                  onclick={() => onchoose(row)}
                  {@attach feedback("ActionRow", () => ({ id: row.id, label: row.label }))}
                >
                  {#if !order}<i class="illustration" style:background-position={actionPrint(row).position} aria-hidden="true"></i>{/if}
                  <span class="row-copy">
                    <span class="row-title">
                      {row.label}
                      {#if row.free}<em class="free-tag">free</em>{/if}
                    </span>
                    {#if row.detail}<span class="row-detail">{row.detail}</span>{/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
          {#if morePageCount > 1}
            <div class="orders-pager">
              <button
                type="button"
                class="pager-btn"
                disabled={clampedMorePage <= 0}
                onclick={() => (morePage = Math.max(0, clampedMorePage - 1))}
              >
                ◂ Prev
              </button>
              <span>Page {clampedMorePage + 1} / {morePageCount}</span>
              <button
                type="button"
                class="pager-btn"
                disabled={clampedMorePage >= morePageCount - 1}
                onclick={() => (morePage = Math.min(morePageCount - 1, clampedMorePage + 1))}
              >
                Next ▸
              </button>
            </div>
          {/if}
        {/if}
      {/if}

      {#if unavailable.length > 0}
        <button
          type="button"
          class="unavail-toggle"
          aria-expanded={showUnavailable}
          onclick={() => {
            showUnavailable = !showUnavailable;
            if (showUnavailable) showMore = false;
          }}
        >
          <span aria-hidden="true">{showUnavailable ? "▾" : "▸"}</span>
          {#if showUnavailable}
            Hide unavailable
          {:else}
            Unavailable orders
          {/if}
        </button>

        {#if showUnavailable}
          <ul class="action-list blocked-list">
            {#each unavailable as row (row.id)}
              <li>
                <div class="action-row blocked">
                  <InlineSymbol id={row.symbol} size="lg" />
                  <span class="row-copy">
                    <span class="row-title">{row.label}</span>
                    {#if row.reason}
                      <span class="row-why">{row.reason}</span>
                    {/if}
                  </span>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
      {/if}
    </div>
  </PaperSheet>
</section>

<style>
  .action-popover {
    position: fixed;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    width: 23rem;
    max-width: calc(100vw - 2rem);
    z-index: var(--z-tooltip);
    animation: sheet-rise var(--duration-fast) var(--ease-mechanical);
  }

  .action-popover.expanded {
    width: 32rem;
  }

  /* Tactile printed 1962 Reference Card layout on canvas-grained stock (reference/1) */
  .reference-card {
    padding: var(--space-2-5) var(--space-3) var(--space-3);
    border-top: 3px solid var(--surface-vermilion);
    color: var(--ink-paper);
    display: flex;
    flex-direction: column;
    gap: var(--space-1-5);
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1-5);
    padding-bottom: var(--space-1);
    border-bottom: 1.5px solid var(--border-paper);
  }

  .illustration {
    flex: 0 0 2rem;
    aspect-ratio: 1;
    background-image: url("./orders.webp");
    background-size: 400% 300%;
  }

  .card-head strong {
    font-family: var(--font-display);
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--ink-paper);
    font-size: var(--font-size-sheet-title);
    font-style: italic;
  }

  .remaining {
    margin-left: auto;
    padding: var(--space-0-5) var(--space-1-5);
    font-family: var(--font-display);
    font-weight: 800;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    white-space: nowrap;
  }
  .close-btn {
    padding: 0 var(--space-1-5);
    border: 0;
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-ui);
    font-size: var(--font-size-sheet-title);
    line-height: 1;
    cursor: pointer;
  }

  .close-btn:hover {
    color: var(--ink-paper);
  }

  .action-list {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .action-list li + li {
    border-top: 1px solid var(--border-paper);
  }

  /* Match the printed two-column Season 0 Reference Card (reference/1) when unavailable rows are expanded */
  .blocked-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--space-3);
  }

  .blocked-list li + li {
    border-top: 0;
  }

  .blocked-list li:nth-child(n + 3) {
    border-top: 1px solid var(--border-paper);
  }

  .blocked-list li:nth-child(even) {
    border-left: 1px solid var(--border-paper);
    padding-left: var(--space-2);
  }

  .action-row {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-1) var(--space-1-5);
    border: 0;
    border-left: 2.5px solid transparent;
    background: transparent;
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  button.action-row:hover {
    border-left-color: var(--surface-vermilion);
    background: var(--surface-sticker);
  }

  .action-row.blocked {
    opacity: 0.84;
    cursor: default;
    padding: var(--space-1) var(--space-1);
  }

  .row-copy {
    display: flex;
    flex-direction: column;
    gap: var(--space-0-5);
    min-width: 0;
  }

  .row-title {
    display: flex;
    align-items: baseline;
    gap: var(--space-1-5);
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.03em;
    line-height: 1.15;
  }

  .free-tag {
    font-style: normal;
    font-size: var(--font-size-label);
    font-family: var(--font-typewriter);
    color: var(--surface-passport-allied);
  }

  .row-detail {
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    line-height: 1.3;
    color: var(--ink-paper);
    opacity: 0.86;
  }

  .row-why {
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    line-height: 1.28;
    color: var(--signal-espionage-deep);
  }

  .empty-note {
    margin: var(--space-1) 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper);
  }

  .orders-pager {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1-5);
    padding-top: var(--space-1);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }

  .pager-btn {
    padding: var(--space-0-5) var(--space-2);
    border: 1px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    cursor: pointer;
  }

  .pager-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .unavail-toggle {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1-5) var(--space-1) var(--space-0-5);
    border: 0;
    border-top: 1.5px solid var(--border-paper);
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-ui);
    font-size: var(--font-size-control);
    font-weight: 700;
    text-align: left;
    cursor: pointer;
  }

  .unavail-toggle:hover {
    color: var(--surface-vermilion);
  }

  @keyframes sheet-rise {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
