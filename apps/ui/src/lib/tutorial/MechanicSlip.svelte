<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { anchoredTopLayer, claimActiveSlip, releaseActiveSlip, type TopLayerAlign, type TopLayerPlacement } from "#lib/surfaces/portal.ts";
  import FieldSymbol from "./FieldSymbol.svelte";
  import type { MechanicRef } from "./mechanics.ts";

  let {
    anchor,
    items,
    palette,
    placement = "top",
    align = "center",
    disabled = false,
  }: {
    anchor?: HTMLElement | null;
    items: readonly MechanicRef[];
    palette: Palette;
    placement?: TopLayerPlacement;
    align?: TopLayerAlign;
    disabled?: boolean;
  } = $props();

  const tipId = $props.id();
  let marker = $state<HTMLSpanElement>();
  const resolvedAnchor = $derived(anchor ?? marker?.parentElement ?? null);
  let open = $state(false);
  let popoverEl = $state<HTMLDivElement | null>(null);
  let openTimer: ReturnType<typeof setTimeout> | null = null;
  let suppressed = false;

  function portalOut(node: HTMLElement) {
    const host = resolvedAnchor?.closest(".table") ?? document.body;
    host.appendChild(node);
    return () => {
      if (node.parentNode === host) node.remove();
    };
  }

  function cancelTimer() {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
  }
  onDestroy(cancelTimer);

  function close() {
    cancelTimer();
    open = false;
  }

  function dismiss() {
    suppressed = true;
    close();
  }

  function hidden(el: HTMLElement) {
    return el.closest('[inert], [aria-hidden="true"], .small');
  }

  function scheduleOpen(immediate = false) {
    const el = resolvedAnchor;
    if (disabled || !items.length || !el) return;
    if (hidden(el)) return;
    if (open) return;
    if (immediate) {
      cancelTimer();
      open = true;
      return;
    }
    if (openTimer) return;
    openTimer = setTimeout(() => {
      openTimer = null;
      if (!disabled && el.isConnected && !hidden(el)) open = true;
    }, 110);
  }

  $effect(() => {
    if (disabled || !items.length) untrack(close);
  });

  $effect(() => {
    const el = resolvedAnchor;
    if (!el || disabled || !items.length) return;
    const trigger = el.closest<HTMLElement>('button, a[href], [tabindex="0"]') ?? el;
    const controller = new AbortController();
    const { signal } = controller;

    trigger.addEventListener("pointerenter", () => {
      suppressed = false;
    }, { signal });
    trigger.addEventListener("pointermove", (event) => {
      if (!suppressed && event.pointerType !== "touch") scheduleOpen();
    }, { signal });
    trigger.addEventListener("pointerleave", close, { signal });
    trigger.addEventListener("pointerdown", dismiss, { signal });
    trigger.addEventListener("focusin", () => {
      if (trigger.matches(":focus-visible")) {
        suppressed = false;
        scheduleOpen(true);
      }
    }, { signal });
    trigger.addEventListener("focusout", () => untrack(close), { signal });
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") dismiss();
    }, { signal });
    window.addEventListener("keydown", (event) => {
      if (openTimer && event.key === "Escape") dismiss();
    }, { signal });
    window.addEventListener("blur", close, { signal });

    return () => {
      controller.abort();
      untrack(close);
    };
  });

  $effect(() => {
    const el = resolvedAnchor;
    if (!open || !el || disabled || !items.length) return;
    const trigger = el.closest<HTMLElement>('button, a[href], [tabindex="0"]') ?? el;
    const current = trigger.getAttribute("aria-describedby")?.split(/\s+/).filter(Boolean) ?? [];
    if (!current.includes(tipId)) {
      trigger.setAttribute("aria-describedby", [...current, tipId].join(" "));
    }
    return () => {
      const next = (trigger.getAttribute("aria-describedby")?.split(/\s+/).filter(Boolean) ?? []).filter((token) => token !== tipId);
      if (next.length) trigger.setAttribute("aria-describedby", next.join(" "));
      else trigger.removeAttribute("aria-describedby");
    };
  });

  $effect(() => {
    const popover = popoverEl;
    const el = resolvedAnchor;
    if (!popover || !el) return;
    untrack(() => claimActiveSlip(dismiss, popover));
    const observer = new MutationObserver(() => {
      if (hidden(el)) dismiss();
    });
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      observer.observe(parent, { attributeFilter: ["inert", "aria-hidden"] });
    }
    return () => {
      observer.disconnect();
      releaseActiveSlip(dismiss);
    };
  });
</script>

{#if !anchor}<span bind:this={marker} class="mechanic-anchor" hidden aria-hidden="true"></span>{/if}

{#if open && !disabled && items.length && resolvedAnchor}
  <div
    bind:this={popoverEl}
    id={tipId}
    class="mechanic-tip slip-popover"
    role="tooltip"
    {@attach portalOut}
    {@attach anchoredTopLayer(() => resolvedAnchor, { placement, align })}
    {@attach feedback("MechanicSlip", () => ({ items: items.map((item) => item.id) }))}
  >
    <PaperSheet {palette} stock="reference" elevated>
      <div class="frame">
        {#each items as item (item.id)}
          <div class="entry">
            <span class="emblem" aria-hidden="true">
              <FieldSymbol symbol={item.symbol} {palette} />
            </span>
            <div class="copy">
              <div class="head">
                <strong>{item.title}</strong>
                <em class:action={item.badge === "1 action"}>{item.badge}</em>
              </div>
              <p>{item.summary}</p>
            </div>
          </div>
        {/each}
      </div>
    </PaperSheet>
  </div>
{/if}

<style>
  .mechanic-anchor {
    display: none;
  }

  .mechanic-tip {
    position: fixed;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    pointer-events: none;
    z-index: var(--z-tooltip);
    width: min(23.5rem, 88vw);
    animation: slip-in var(--duration-fast) var(--ease-mechanical);
  }

  .mechanic-tip :global(.paper-sheet) {
    border-radius: 0.5rem;
    border-color: color-mix(in srgb, var(--surface-map-margin) 30%, transparent);
    overflow: hidden;
  }

  .frame {
    margin: var(--space-1-5);
    padding: var(--space-2);
    border: 1px solid color-mix(in srgb, var(--surface-map-margin) 24%, transparent);
    border-radius: 0.375rem;
    display: grid;
    gap: var(--space-2);
  }

  .entry {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: start;
    gap: var(--space-2-5);
    padding: var(--space-2) var(--space-2-5);
    border-radius: 0.25rem;
    background: color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border: 1px solid color-mix(in srgb, var(--surface-map-margin) 18%, transparent);
  }

  .emblem {
    display: grid;
    place-items: center;
    width: 2.125rem;
    height: 2.125rem;
    border-radius: 50%;
    background: var(--surface-panel-solid);
    border: 1.5px solid color-mix(in srgb, var(--surface-saffron) 55%, transparent);
    font-size: var(--font-size-sheet-title);
    line-height: 1;
  }

  .copy {
    display: grid;
    gap: var(--space-1);
    text-align: left;
    text-transform: none;
    letter-spacing: normal;
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  strong {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.05em;
    line-height: 1.08;
    text-transform: uppercase;
    color: var(--surface-map-margin);
  }

  em {
    flex: none;
    font-style: normal;
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.05em;
    line-height: 1;
    text-transform: uppercase;
    padding: var(--space-0-5) var(--space-1-5);
    border-radius: 0.2rem;
    color: var(--surface-manila);
    background: color-mix(in srgb, var(--surface-map-margin) 14%, transparent);
    border: 1px solid color-mix(in srgb, var(--surface-map-margin) 28%, transparent);
  }

  em.action {
    color: var(--surface-saffron);
    background: color-mix(in srgb, var(--surface-saffron) 16%, transparent);
    border-color: color-mix(in srgb, var(--surface-saffron) 48%, transparent);
  }

  p {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    font-weight: 400;
    line-height: 1.35;
    color: var(--surface-manila);
  }

  @keyframes slip-in {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
