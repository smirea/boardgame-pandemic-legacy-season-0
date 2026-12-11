<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { anchoredTopLayer } from "#lib/surfaces/portal.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { Season0ActionRow } from "./hudData.ts";

  let {
    anchor,
    surname,
    actions,
    onchoose,
    onclose,
  }: {
    anchor: () => HTMLElement | null;
    surname: string;
    actions: readonly Season0ActionRow[];
    onchoose: (action: Season0ActionRow) => void;
    onclose: () => void;
  } = $props();

  let showUnavailable = $state(false);
  let panelEl = $state<HTMLElement | null>(null);

  const available = $derived(actions.filter((a) => a.legal));
  const unavailable = $derived(actions.filter((a) => !a.legal));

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
  class="action-sheet"
  aria-label={`${surname}'s field actions`}
  {@attach anchoredTopLayer(anchor, { align: "right", placement: "top", gap: 10 })}
  {@attach feedback("OperativeActionPanel", () => ({
    surname,
    legal: available.length,
    unavailable: unavailable.length,
    showUnavailable,
  }))}
>
  <header class="sheet-head">
    <strong>{surname}</strong>
    <button type="button" class="close-btn" aria-label="Close actions" onclick={onclose}>×</button>
  </header>

  {#if available.length > 0}
    <ul class="action-list">
      {#each available as row (row.id)}
        <li>
          <button type="button" class="action-row" onclick={() => onchoose(row)}>
            <InlineSymbol id={row.symbol} size="1.25rem" />
            <span class="row-copy">
              <span class="row-title">
                {row.label}
                {#if row.free}<em class="free-tag">free</em>{/if}
              </span>
              <span class="row-detail">{row.detail}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="empty-note">0 actions left — End Turn or Undo Z.</p>
  {/if}

  {#if unavailable.length > 0}
    <button
      type="button"
      class="unavail-toggle"
      aria-expanded={showUnavailable}
      onclick={() => (showUnavailable = !showUnavailable)}
    >
      <span aria-hidden="true">{showUnavailable ? "▾" : "▸"}</span>
      {#if showUnavailable}
        Hide {unavailable.length} unavailable
      {:else}
        +{unavailable.length} unavailable
      {/if}
    </button>

    {#if showUnavailable}
      <ul class="action-list blocked-list">
        {#each unavailable as row (row.id)}
          <li>
            <div class="action-row blocked">
              <InlineSymbol id={row.symbol} size="1.15rem" />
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
</section>

<style>
  /* Inspired by Season 0's printed Reference Card (--surface-reference-card) + Season 2's ActionPanel */
  .action-sheet {
    position: fixed;
    margin: 0;
    padding: 0.55rem 0.65rem 0.6rem;
    width: 19.5rem;
    background: var(--surface-reference-card);
    border: 1.5px solid var(--border-strong);
    border-top: 3px solid var(--signal-attention);
    color: var(--ink-primary);
    box-shadow: var(--shadow-document);
    z-index: var(--z-tooltip);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    animation: sheet-rise var(--duration-fast) var(--ease-mechanical);
  }

  .sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 0.25rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .sheet-head strong {
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--signal-attention);
  }

  .close-btn {
    padding: 0 0.35rem;
    border: 0;
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-ui);
    font-size: 1.1rem;
    line-height: 1;
    cursor: pointer;
  }

  .close-btn:hover {
    color: var(--ink-primary);
  }

  .action-list {
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .action-row {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    width: 100%;
    padding: 0.34rem 0.42rem;
    border: 1px solid var(--border-subtle);
    border-radius: 3px;
    background: color-mix(in srgb, var(--surface-desk) 52%, transparent);
    color: var(--ink-primary);
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  button.action-row:hover {
    border-color: var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 12%, var(--surface-desk));
  }

  .action-row.blocked {
    opacity: 0.78;
    cursor: default;
    border-color: transparent;
    background: color-mix(in srgb, var(--surface-desk) 30%, transparent);
    padding: 0.24rem 0.42rem;
  }

  .row-copy {
    display: flex;
    flex-direction: column;
    gap: 0.08rem;
    min-width: 0;
  }

  .row-title {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    font-family: var(--font-display);
    font-size: 0.9rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    line-height: 1.15;
  }

  .free-tag {
    font-style: normal;
    font-size: 0.72rem;
    font-family: var(--font-typewriter);
    color: var(--signal-positive);
  }

  .row-detail {
    font-family: var(--font-ui);
    font-size: 0.78rem;
    line-height: 1.25;
    color: var(--ink-muted);
  }

  .row-why {
    font-family: var(--font-ui);
    font-size: 0.76rem;
    line-height: 1.25;
    color: var(--signal-warning);
  }

  .empty-note {
    margin: 0.2rem 0;
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    color: var(--ink-muted);
  }

  .unavail-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.26rem 0.32rem;
    border: 0;
    border-top: 1px solid var(--border-subtle);
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-ui);
    font-size: 0.78rem;
    font-weight: 700;
    text-align: left;
    cursor: pointer;
  }

  .unavail-toggle:hover {
    color: var(--ink-primary);
  }

  .blocked-list {
    gap: 0.16rem;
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
