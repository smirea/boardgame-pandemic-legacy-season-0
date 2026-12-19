<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TopLayerAlign, TopLayerPlacement } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { AnchoredPopover } from "@stefan.inc/boardgame-engine/svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import type { PaperStock } from "#lib/surfaces/materials.ts";

  let {
    palette,
    stamp,
    headline,
    tone = "normal",
    stock = "security",
    align = "left",
    placement = "bottom",
    open = $bindable(false),
    pinned = false,
    retainOnActivation = false,
    interactive = false,
    delay,
    compact = false,
    subtle = false,
    wide = false,
    unframed = false,
    disabled = false,
    ondismiss,
    trigger,
    children,
  }: {
    palette: Palette;
    stamp?: string;
    headline?: string;
    tone?: "normal" | "refusal" | "classified" | "legal";
    stock?: PaperStock;
    align?: TopLayerAlign;
    placement?: TopLayerPlacement;
    open?: boolean;
    pinned?: boolean;
    retainOnActivation?: boolean;
    interactive?: boolean;
    delay?: number;
    compact?: boolean;
    subtle?: boolean;
    wide?: boolean;
    unframed?: boolean;
    disabled?: boolean;
    ondismiss?: () => void;
    trigger: Snippet;
    children: Snippet;
  } = $props();

  const popoverClass = $derived(
    ["slip-popover", (compact || subtle) && "compact", wide && "wide", unframed && "unframed"].filter(Boolean).join(" "),
  );
</script>

<AnchoredPopover
  {trigger}
  bind:open
  {align}
  {placement}
  {pinned}
  {retainOnActivation}
  {interactive}
  {delay}
  {disabled}
  {ondismiss}
  anchorClass="inspect-anchor"
  class={popoverClass}
  {@attach feedback("InspectSlip", () => ({ headline, tone }))}
>
  {#if unframed}
    {@render children()}
  {:else if subtle}
    <div class="brief" data-tone={tone}>
      {#if headline}<strong>{headline}</strong>{/if}
      <span>{@render children()}</span>
    </div>
  {:else}
    <PaperSheet {palette} {stock} elevated tilt={align === "right" ? 0.5 : -0.6}>
      <div class="slip-body" data-tone={tone}>
        {#if stamp || headline}
          <div class="slip-head">
            {#if stamp}<span class="slip-stamp" data-tone={tone}>{stamp}</span>{/if}
            {#if headline}<strong class="slip-title">{headline}</strong>{/if}
          </div>
        {/if}
        <div class="slip-content">
          {@render children()}
        </div>
      </div>
    </PaperSheet>
  {/if}
</AnchoredPopover>

<style>
  :global(.slip-popover) {
    width: max-content;
    min-width: 17.5rem;
    max-width: 24rem;
  }

  :global(.slip-popover.unframed) {
    max-width: none;
  }

  :global(.slip-popover.wide) {
    width: 27rem;
    max-width: 27rem;
  }

  :global(.slip-popover.compact) {
    min-width: 0;
    max-width: 19rem;
  }

  :global(.slip-popover.compact) .slip-body {
    padding: var(--space-2) var(--space-2-5) var(--space-2);
    gap: var(--space-1);
  }

  .brief {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-2);
    padding: var(--space-1) var(--space-2);
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: thin solid var(--border-paper);
    box-shadow: 0 var(--space-0-5) var(--space-1) color-mix(in srgb, var(--ink-paper) 22%, transparent);
    font-size: var(--font-size-label);
    font-family: var(--font-ui);
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
  }

  .brief[data-tone="refusal"] strong { color: var(--signal-espionage-deep); }
  .brief[data-tone="classified"] strong { color: var(--ink-paper); }
  .brief[data-tone="legal"] strong { color: var(--ink-stamp-allied); }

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
</style>
