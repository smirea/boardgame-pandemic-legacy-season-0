<script lang="ts">
  import { hasActiveTopLayer, isModalOpen } from "@stefan.inc/boardgame-engine/browser";
  import { CloseButton } from "@stefan.inc/boardgame-engine/svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getReading, provideReading } from "./reading.svelte.ts";
  import RuleCard from "./RuleCard.svelte";
  import RuleLinks from "./RuleLinks.svelte";
  import type { Topic } from "./topics.ts";

  let { palette, above = false, standalone }: {
    palette: Palette;
    above?: boolean;
    standalone?: { id: string; topics: readonly Topic[]; paused?: boolean };
  } = $props();
  // svelte-ignore state_referenced_locally
  const found = standalone
    ? provideReading(() => ({ id: standalone.id, topics: standalone.topics, paused: standalone.paused ?? false }))
    : getReading();
  if (!found) throw new Error("A field note needs a reading or a printed face");
  const reader = found;

  function dismiss(event: KeyboardEvent) {
    if (event.key !== "Escape" || !reader?.active || event.defaultPrevented || hasActiveTopLayer()) return;
    if (isModalOpen("[data-table-modal]:popover-open")) return;
    event.preventDefault();
    reader.dismiss();
  }
</script>

<svelte:window onkeydowncapture={dismiss} />

{#snippet card()}
  {#if reader.active}
    {const index = $derived(reader.topics.indexOf(reader.active))}
    <div class={['reference', { above }]} id={reader.description}>
      <RuleCard {palette} topic={reader.active}>
        {#snippet controls()}
          {#if reader.topics.length > 1}
            <button type="button" aria-label="Previous explanation" aria-disabled={index < 1}
              onclick={() => index > 0 && reader.select(reader.topics[index - 1]!)}>←</button>
            <span>{index + 1} / {reader.topics.length}</span>
            <button type="button" aria-label="Next explanation" aria-disabled={index + 1 === reader.topics.length}
              onclick={() => index + 1 < reader.topics.length && reader.select(reader.topics[index + 1]!)}>→</button>
          {/if}
          <CloseButton label="Close" onclick={reader.dismiss} />
        {/snippet}
      </RuleCard>
    </div>
  {/if}
{/snippet}

{#if standalone}
  <div class="annotations">
    {@render card()}
    <div class="strip"><RuleLinks topics={standalone.topics} /></div>
  </div>
{:else}
  {@render card()}
{/if}

<style>
  .annotations {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    align-items: end;
    height: min(100%, 26rem);
    align-self: center;
    gap: var(--space-3);
  }
  .strip { grid-row: 2; padding: var(--space-3); background: var(--surface-desk); color: var(--ink-primary); }
  .reference { width: min(100%, 30rem); }
  .above { position: absolute; bottom: calc(100% + var(--space-3)); right: 0; }
  button { font-size: var(--font-size-label); padding: var(--space-1) var(--space-3); color: var(--ink-primary);
    background: var(--surface-chrome); cursor: pointer; }
  button[aria-disabled="true"] { opacity: 0.4; cursor: default; }
  button:not([aria-disabled="true"]):hover { color: var(--signal-attention); }
  span { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  @media (prefers-reduced-motion: no-preference) {
    .reference { animation: offer var(--duration-fast) var(--ease-mechanical); }
  }
  @keyframes offer { from { opacity: 0; transform: translateY(0.5rem) rotate(1deg); } }
</style>
