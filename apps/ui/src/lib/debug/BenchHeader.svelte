<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { DEBUG_ENDPOINT_BY_SLUG, DEBUG_GROUP_BY_ID, type DebugSlug } from "./catalog.ts";

  let {
    slug,
    lede,
    compact = false,
  }: {
    slug: DebugSlug;
    lede?: string;
    compact?: boolean;
  } = $props();

  const entry = $derived(DEBUG_ENDPOINT_BY_SLUG[slug]);
  const group = $derived(DEBUG_GROUP_BY_ID[entry.group]);
  const statusLabel = $derived(
    entry.status === "ready" ? "READY" : entry.status === "in-progress" ? "IN PROGRESS" : "STUB",
  );
</script>

<header class="bench-head" class:compact {@attach feedback("BenchHeader", () => ({ slug }))}>
  <div class="title-row">
    <h1>{entry.title}</h1>
    <div class="crumb-row">
      <a class="crumb" href="/debug">/debug</a>
      <span class="sep" aria-hidden="true">/</span>
      <span class="group">{group.code} · {group.label}</span>
      <span class="status-badge" data-status={entry.status}>{statusLabel}</span>
    </div>
  </div>
  {#if lede}
    <p class="lede">{lede}</p>
  {/if}
</header>

<style>
  .bench-head {
    display: grid;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
  }

  .bench-head.compact {
    margin-bottom: var(--space-2-5);
  }

  .title-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2-5) var(--space-4);
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-display);
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .crumb-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
  }

  .crumb {
    color: var(--ink-muted);
    text-decoration: none;
  }

  .crumb:hover {
    color: var(--signal-attention);
  }

  .sep {
    color: var(--border-strong);
  }

  .group {
    color: var(--ink-primary);
    letter-spacing: 0.04em;
  }

  .status-badge {
    padding: var(--space-0-5) var(--space-2);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--signal-warning);
    background: color-mix(in srgb, var(--signal-warning) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--signal-warning) 45%, transparent);
  }

  .status-badge[data-status="ready"] {
    color: var(--signal-positive);
    background: color-mix(in srgb, var(--signal-positive) 12%, transparent);
    border-color: color-mix(in srgb, var(--signal-positive) 45%, transparent);
  }

  .lede {
    margin: 0;
    max-width: 58rem;
    font-size: var(--font-size-body);
    line-height: 1.42;
    color: var(--ink-muted);
  }
</style>
