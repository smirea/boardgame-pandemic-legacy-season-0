<script lang="ts">
  import { hasActiveSlip } from "#lib/surfaces/portal.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getReading } from "./reading.svelte.ts";
  import RuleCard from "./RuleCard.svelte";

  let { palette, above = false }: { palette: Palette; above?: boolean } = $props();
  const reader = getReading();
  if (!reader) throw new Error("A field note needs a reading or a printed face");

  function dismiss(event: KeyboardEvent) {
    if (event.key !== "Escape" || !reader?.active || event.defaultPrevented || hasActiveSlip()) return;
    event.preventDefault();
    reader.dismiss();
  }
</script>

<svelte:window onkeydowncapture={dismiss} />
{#if reader.active}
  {@const index = reader.topics.indexOf(reader.active)}
  <div class="reference" class:above id={reader.description} aria-live="polite" aria-atomic="true">
    <RuleCard {palette} topic={reader.active}>
      {#snippet controls()}
        {#if reader.topics.length > 1}
          <button type="button" aria-label="Previous explanation" disabled={index < 1}
            onclick={() => reader.select(reader.topics[index - 1]!)}>←</button>
          <span>{index + 1} / {reader.topics.length}</span>
          <button type="button" aria-label="Next explanation" disabled={index + 1 === reader.topics.length}
            onclick={() => reader.select(reader.topics[index + 1]!)}>→</button>
        {/if}
        <button type="button" class="hide" onclick={() => reader.dismiss()}>Close</button>
      {/snippet}
    </RuleCard>
  </div>
{/if}

<style>
  .reference { width: min(100%, 30rem); }
  .above { position: absolute; bottom: calc(100% + var(--space-3)); right: 0; }
  button { font-size: var(--font-size-label); padding: var(--space-1) var(--space-3); color: var(--ink-primary);
    background: var(--surface-chrome); cursor: pointer; }
  button:disabled { opacity: 0.4; cursor: default; }
  button:enabled:hover { color: var(--signal-attention); }
  .hide { margin-left: auto; }
  span { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  @media (prefers-reduced-motion: no-preference) {
    .reference { animation: offer var(--duration-fast) var(--ease-mechanical); }
  }
  @keyframes offer { from { opacity: 0; transform: translateY(0.5rem) rotate(1deg); } }
</style>
