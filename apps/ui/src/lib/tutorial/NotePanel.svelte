<script lang="ts">
  import { isModalOpen } from "@stefan.inc/boardgame-engine/browser";
  import { hasActiveSlip } from "#lib/surfaces/portal.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getReading } from "./reading.svelte.ts";
  import RuleCard from "./RuleCard.svelte";

  let { palette, above = false }: { palette: Palette; above?: boolean } = $props();
  const reader = getReading();
  if (!reader) throw new Error("A field note needs a reading or a printed face");

  let panel = $state<HTMLElement>();

  function close() {
    if (panel?.contains(document.activeElement)) {
      const scene = panel.closest("[data-story-scene]");
      const target = (reader?.origin && document.getElementById(reader.origin)) ||
        (scene ?? panel.parentElement)?.querySelector<HTMLButtonElement>(`button[aria-describedby="${CSS.escape(panel.id)}"]`) ||
        scene?.querySelector<HTMLButtonElement>("[data-story-advance]") ||
        scene?.querySelector<HTMLButtonElement>("[data-story-sound]");
      target?.focus({ preventScroll: true });
    }
    reader?.dismiss();
  }

  function dismiss(event: KeyboardEvent) {
    if (event.key !== "Escape" || !reader?.active || event.defaultPrevented || hasActiveSlip()) return;
    if (isModalOpen("[data-table-modal]:popover-open")) return;
    event.preventDefault();
    close();
  }
</script>

<svelte:window onkeydowncapture={dismiss} />
{#if reader.active}
  {@const index = reader.topics.indexOf(reader.active)}
  <div bind:this={panel} class="reference" class:above id={reader.description} aria-live="polite" aria-atomic="true">
    <RuleCard {palette} topic={reader.active}>
      {#snippet controls()}
        {#if reader.topics.length > 1}
          <button type="button" aria-label="Previous explanation" aria-disabled={index < 1}
            onclick={() => index > 0 && reader.select(reader.topics[index - 1]!)}>←</button>
          <span>{index + 1} / {reader.topics.length}</span>
          <button type="button" aria-label="Next explanation" aria-disabled={index + 1 === reader.topics.length}
            onclick={() => index + 1 < reader.topics.length && reader.select(reader.topics[index + 1]!)}>→</button>
        {/if}
        <button type="button" class="hide" onclick={close}>Close</button>
      {/snippet}
    </RuleCard>
  </div>
{/if}

<style>
  .reference { width: min(100%, 30rem); }
  .above { position: absolute; bottom: calc(100% + var(--space-3)); right: 0; }
  button { font-size: var(--font-size-label); padding: var(--space-1) var(--space-3); color: var(--ink-primary);
    background: var(--surface-chrome); cursor: pointer; }
  button[aria-disabled="true"] { opacity: 0.4; cursor: default; }
  button:not([aria-disabled="true"]):hover { color: var(--signal-attention); }
  .hide { margin-left: auto; }
  span { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  @media (prefers-reduced-motion: no-preference) {
    .reference { animation: offer var(--duration-fast) var(--ease-mechanical); }
  }
  @keyframes offer { from { opacity: 0; transform: translateY(0.5rem) rotate(1deg); } }
</style>
