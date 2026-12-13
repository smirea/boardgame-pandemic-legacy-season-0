<script lang="ts">
  import { onDestroy, untrack, type Snippet } from "svelte";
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
    retainOnActivation = false,
    interactive = false,
    delay,
    compact = false,
    wide = false,
    unframed = false,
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
    retainOnActivation?: boolean;
    interactive?: boolean;
    delay?: number;
    compact?: boolean;
    wide?: boolean;
    unframed?: boolean;
    disabled?: boolean;
    ondismiss?: () => void;
    trigger: Snippet;
    children: Snippet;
  } = $props();

  let anchorEl = $state<HTMLElement | null>(null);
  let popoverEl = $state<HTMLElement | null>(null);
  let open = $state(false);
  let suppressPreview = false;
  let openTimer: ReturnType<typeof setTimeout> | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  function cancelTimers() {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  }
  onDestroy(cancelTimers);

  function clearPreview() {
    cancelTimers();
    open = false;
  }

  function dismissAll() {
    clearPreview();
    if (pinned) ondismiss?.();
  }

  function dismissInspection() {
    suppressPreview = true;
    dismissAll();
  }

  function show() {
    if (disabled || pinned) return;
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (open || (interactive && !delay)) {
      open = true;
      return;
    }
    if (openTimer) return;
    openTimer = setTimeout(() => {
      openTimer = null;
      if (!anchorEl?.closest("[inert]")) open = true;
    }, delay ?? 110);
  }

  function scheduleClose() {
    cancelTimers();
    if (!interactive) {
      open = false;
      return;
    }
    closeTimer = setTimeout(() => {
      open = false;
      closeTimer = null;
    }, 140);
  }

  // A sheet that settles out from under a still pointer leaves it on the trigger, which keeps the sheet open.
  function leaveSheet(event: PointerEvent) {
    const next = event.relatedTarget;
    if (!(next instanceof Node && anchorEl?.contains(next))) scheduleClose();
  }

  const visible = $derived(!disabled && (pinned || open));

  $effect(() => {
    if (disabled) untrack(dismissAll);
    else if (pinned) {
      suppressPreview = true;
      clearPreview();
    }
  });

  $effect(() => {
    const popover = popoverEl;
    if (!popover) return;
    untrack(() => claimActiveSlip(dismissInspection, popover));
    return () => releaseActiveSlip(dismissInspection);
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if ((open || openTimer) && !interactive && !pinned && (event.key === "Enter" || event.key === " ")) {
      if (isDisabledTrigger(event.target) || (retainOnActivation && event.target instanceof Node && anchorEl?.contains(event.target))) return;
      dismissAll();
      return;
    }
    if (openTimer && event.key === "Escape") dismissInspection();
  }

  function isDisabledTrigger(target: EventTarget | null) {
    return target instanceof Element && anchorEl?.contains(target) && target.closest('[aria-disabled="true"]');
  }

  function handleWindowPointerDown(event: PointerEvent) {
    if (!visible && !openTimer) return;
    const target = event.target as Element | null;
    if (target && popoverEl?.contains(target)) return;
    if (isDisabledTrigger(target) || (target && anchorEl?.contains(target) && (interactive || pinned || retainOnActivation))) return;
    dismissAll();
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} onpointerdown={handleWindowPointerDown} onblur={dismissAll} />

<span
  bind:this={anchorEl}
  class="inspect-anchor"
  onpointerenter={() => suppressPreview = pinned}
  onpointermove={event => {
    // A moving cover can uncover a trigger under a stationary pointer.
    if (!suppressPreview && event.pointerType !== "touch") show();
  }}
  onpointerleave={scheduleClose}
  onclick={event => { if (isDisabledTrigger(event.target)) show(); }}
>
  {@render trigger()}

  {#if visible}
    <div
      bind:this={popoverEl}
      class="slip-popover"
      class:passthrough={!interactive}
      class:compact
      class:wide
      class:unframed
      role="tooltip"
      onpointerenter={interactive ? show : undefined}
      onpointerleave={interactive ? leaveSheet : undefined}
      {@attach anchoredTopLayer(() => anchorEl, { align, placement })}
      {@attach feedback("InspectSlip", () => ({ headline, tone }))}
    >
      {#if unframed}
        {@render children()}
      {:else}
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
      {/if}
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

  .slip-popover.unframed { max-width: none; }
  .slip-popover.wide { width: 27rem; max-width: 27rem; }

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
