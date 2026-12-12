<script lang="ts">
  import type { Snippet } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import type { PaperStock } from "#lib/surfaces/materials.ts";
  import { anchoredTopLayer, claimActiveSlip, releaseActiveSlip, type TopLayerPlacement } from "#lib/surfaces/portal.ts";

  let {
    palette,
    stamp,
    headline,
    tone = "normal",
    stock = "security",
    align = "left",
    placement = "bottom",
    pinned = false,
    interactive = false,
    compact = false,
    disabled = false,
    ondismiss,
    trigger,
    children,
  }: {
    palette: Palette;
    stamp?: string;
    headline: string;
    tone?: "normal" | "refusal" | "classified" | "legal";
    stock?: PaperStock;
    align?: "left" | "right" | "center";
    placement?: TopLayerPlacement;
    pinned?: boolean;
    interactive?: boolean;
    compact?: boolean;
    disabled?: boolean;
    ondismiss?: () => void;
    trigger: Snippet;
    children: Snippet;
  } = $props();

  let anchorEl = $state<HTMLElement | null>(null);
  let popoverEl = $state<HTMLElement | null>(null);
  let open = $state(false);
  let openTimer: ReturnType<typeof setTimeout> | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  function dismissAll() {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    open = false;
    if (pinned) ondismiss?.();
    releaseActiveSlip(dismissAll);
  }

  // Moving a cover can put a stationary pointer over the control below it.
  let hovering = false;
  function hover() {
    if (hovering) return;
    hovering = true;
    show();
  }

  function show() {
    if (disabled) return;
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (open || interactive || pinned) {
      claimActiveSlip(dismissAll);
      open = true;
      return;
    }
    if (openTimer) clearTimeout(openTimer);
    openTimer = setTimeout(() => {
      openTimer = null;
      claimActiveSlip(dismissAll);
      open = true;
    }, 110);
  }

  function scheduleClose() {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
    if (closeTimer) clearTimeout(closeTimer);
    if (!interactive) {
      open = false;
      closeTimer = null;
      if (!pinned) releaseActiveSlip(dismissAll);
      return;
    }
    closeTimer = setTimeout(() => {
      open = false;
      closeTimer = null;
      if (!pinned) releaseActiveSlip(dismissAll);
    }, 140);
  }

  $effect(() => {
    if (disabled) {
      dismissAll();
      return;
    }
    if (pinned) claimActiveSlip(dismissAll);
    return () => {
      if (openTimer) {
        clearTimeout(openTimer);
        openTimer = null;
      }
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      releaseActiveSlip(dismissAll);
    };
  });

  const visible = $derived(!disabled && (pinned || open));

  function handleWindowKeydown(event: KeyboardEvent) {
    if ((open || openTimer) && !interactive && !pinned && (event.key === "Enter" || event.key === " ")) {
      dismissAll();
      return;
    }
    if (openTimer && event.key === "Escape") dismissAll();
  }

  function handleWindowPointerDown(event: PointerEvent) {
    if (!visible && !openTimer) return;
    const target = event.target as Element | null;
    if (target && popoverEl?.contains(target)) return;
    if (target && anchorEl?.contains(target) && (interactive || pinned || target.closest('[aria-disabled="true"]'))) return;
    dismissAll();
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} onpointerdown={handleWindowPointerDown} onblur={scheduleClose} />

<span
  bind:this={anchorEl}
  class="inspect-anchor"
  onpointermove={hover}
  onpointerleave={() => { hovering = false; scheduleClose(); }}
  onfocusin={event => {
    if (interactive || pinned || (event.target instanceof Element && event.target.matches(":focus-visible"))) show();
  }}
  onfocusout={scheduleClose}
>
  {@render trigger()}

  {#if visible}
    <div
      bind:this={popoverEl}
      class="slip-popover"
      class:passthrough={!interactive}
      class:compact
      role="tooltip"
      onpointerenter={interactive ? show : undefined}
      onpointerleave={interactive ? scheduleClose : undefined}
      {@attach anchoredTopLayer(() => anchorEl, { align, placement })}
      {@attach feedback("InspectSlip", () => ({ headline, tone }))}
    >
      <PaperSheet {palette} {stock} elevated tilt={align === "right" ? 0.5 : -0.6}>
        <div class="slip-body" data-tone={tone}>
          <div class="slip-head">
            {#if stamp}
              <span class="slip-stamp" data-tone={tone}>{stamp}</span>
            {/if}
            <strong class="slip-title">{headline}</strong>
          </div>
          <div class="slip-content">
            {@render children()}
          </div>
        </div>
      </PaperSheet>
    </div>
  {/if}
</span>

<style>
  .inspect-anchor {
    position: relative;
    display: inline-flex;
    align-items: center;
  }

  .slip-popover {
    position: fixed;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    z-index: var(--z-tooltip);
    width: max-content;
    min-width: 17.5rem;
    max-width: 24rem;
    animation: slip-in var(--duration-fast) var(--ease-mechanical);
  }

  .slip-popover.passthrough {
    pointer-events: none;
  }

  .slip-popover.compact {
    min-width: 0;
    max-width: 19rem;
  }

  .slip-popover.compact .slip-body {
    padding: var(--space-2) var(--space-2-5) var(--space-2);
    gap: var(--space-1);
  }

  .slip-body {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-3-5) var(--space-3-5);
    border-top: 3px solid var(--ink-paper);
  }

  .slip-body[data-tone="refusal"] {
    border-top-color: var(--signal-espionage);
  }

  .slip-body[data-tone="classified"] {
    border-top-color: var(--signal-classified);
  }

  .slip-body[data-tone="legal"] {
    border-top-color: var(--surface-passport-allied);
  }

  .slip-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .slip-stamp {
    padding: var(--space-0-5) var(--space-1-5);
    border: 1.5px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .slip-stamp[data-tone="refusal"] {
    border-color: var(--signal-espionage);
    color: var(--signal-espionage-deep);
  }

  .slip-stamp[data-tone="classified"] {
    border-color: var(--signal-classified-deep);
    color: var(--signal-classified-deep);
  }

  .slip-stamp[data-tone="legal"] {
    border-color: var(--surface-passport-allied);
    color: var(--surface-passport-allied);
  }

  .slip-title {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .slip-content {
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    line-height: 1.42;
    color: var(--ink-paper);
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
