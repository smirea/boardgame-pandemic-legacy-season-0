<script lang="ts">
  import { goto } from "$app/navigation";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import {
    adjacentEndpoints,
    DEBUG_ENDPOINT_BY_SLUG,
    DEBUG_GROUP_BY_ID,
    type DebugSlug,
  } from "./catalog.ts";
  import { isEditableTarget } from "./keys.ts";

  let { slug }: { slug: DebugSlug } = $props();

  const endpoint = $derived(DEBUG_ENDPOINT_BY_SLUG[slug]);
  const group = $derived(DEBUG_GROUP_BY_ID[endpoint.group]);
  const neighbors = $derived(adjacentEndpoints(slug));

  function handleKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      void goto(neighbors.prev ? neighbors.prev.href : "/debug");
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      void goto(neighbors.next ? neighbors.next.href : "/debug");
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
  <title>{endpoint.title} — Season 0 /debug</title>
</svelte:head>

<article
  class="stub-page"
  {@attach feedback("DebugStubPage", () => ({
    slug: endpoint.slug,
    group: endpoint.group,
    status: endpoint.status,
  }))}
>
  <header class="page-head" {@attach feedback("DebugStubHeader")}>
    <div class="crumb-row">
      <a class="crumb" href="/debug">/debug</a>
      <span class="sep" aria-hidden="true">/</span>
      <span class="group-pill">{group.code} · {group.label}</span>
      <span class="status-badge" data-status={endpoint.status}>
        {endpoint.status === "stub"
          ? "STUB — NOT IMPLEMENTED"
          : endpoint.status === "in-progress"
            ? "IN PROGRESS"
            : "READY"}
      </span>
    </div>

    <div class="title-row">
      <h1>{endpoint.title}</h1>
      <code class="route-code">{endpoint.href}</code>
    </div>

    <p class="summary">{endpoint.summary}</p>

    <div class="metrics" {@attach feedback("DebugStubMetrics")}>
      {#each endpoint.metrics as metric (metric.label)}
        <div class="metric-chip" {@attach feedback("DebugMetricChip", () => metric)}>
          <span class="metric-label">{metric.label}</span>
          <strong class="metric-value">{metric.value}</strong>
        </div>
      {/each}
    </div>
  </header>

  <section class="stage-placeholder" {@attach feedback("DebugStagePlaceholder")}>
    <div class="placeholder-stamp">ISOLATED STAGE RESERVED</div>
    <p class="placeholder-copy">
      This endpoint is cataloged and wired into <code>{endpoint.href}</code>. Feature components,
      interactive state toggles, animations, and scan comparisons will mount here as we execute the
      build plan.
    </p>
  </section>

  <div class="spec-grid">
    <section class="spec-panel" {@attach feedback("DebugInventorySection")}>
      <div class="panel-head">
        <h2>Inventory — What Belongs Here</h2>
        <span class="count-pill">{endpoint.inventory.length} items</span>
      </div>
      <ul>
        {#each endpoint.inventory as item (item)}
          <li>{item}</li>
        {/each}
      </ul>
    </section>

    <section class="spec-panel" {@attach feedback("DebugTuningSection")}>
      <div class="panel-head">
        <h2>Planned Isolation & Tuning Controls</h2>
        <span class="count-pill">{endpoint.tuningPlan.length} checks</span>
      </div>
      <ul>
        {#each endpoint.tuningPlan as item (item)}
          <li>{item}</li>
        {/each}
      </ul>
    </section>
  </div>

  <section class="refs-panel" {@attach feedback("DebugRefsSection")}>
    <h2>Governing Specs & Engine Sources</h2>
    <div class="refs-list">
      {#each endpoint.designRefs as ref (ref)}
        <code class="ref-chip">{ref}</code>
      {/each}
    </div>
  </section>

  <nav class="pager" aria-label="Adjacent debug endpoints" {@attach feedback("DebugPager")}>
    {#if neighbors.prev}
      <a class="pager-link" href={neighbors.prev.href}>
        <span class="pager-dir">← Previous</span>
        <strong>{neighbors.prev.title}</strong>
        <code>{neighbors.prev.href}</code>
      </a>
    {:else}
      <a class="pager-link" href="/debug">
        <span class="pager-dir">← Index</span>
        <strong>All Debug Endpoints</strong>
        <code>/debug</code>
      </a>
    {/if}

    {#if neighbors.next}
      <a class="pager-link align-end" href={neighbors.next.href}>
        <span class="pager-dir">Next →</span>
        <strong>{neighbors.next.title}</strong>
        <code>{neighbors.next.href}</code>
      </a>
    {:else}
      <a class="pager-link align-end" href="/debug">
        <span class="pager-dir">Back to Index →</span>
        <strong>All Debug Endpoints</strong>
        <code>/debug</code>
      </a>
    {/if}
  </nav>
</article>

<style>
  .stub-page {
    max-width: 73rem;
    padding: 2rem 2.5rem 3rem;
    display: grid;
    gap: 1.5rem;
  }

  .page-head {
    display: grid;
    gap: 0.75rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .crumb-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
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

  .group-pill {
    color: var(--ink-primary);
    letter-spacing: 0.04em;
  }

  .status-badge {
    margin-left: auto;
    padding: 0.18rem 0.55rem;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    letter-spacing: 0.06em;
    border: 1px solid var(--border-strong);
    background: var(--wash-subtle);
    color: var(--ink-muted);
  }

  .status-badge[data-status="stub"] {
    color: var(--signal-classified);
    border-color: color-mix(in srgb, var(--signal-classified) 45%, transparent);
    background: color-mix(in srgb, var(--signal-classified) 12%, transparent);
  }

  .status-badge[data-status="in-progress"] {
    color: var(--signal-warning);
    border-color: color-mix(in srgb, var(--signal-warning) 45%, transparent);
    background: color-mix(in srgb, var(--signal-warning) 12%, transparent);
  }

  .status-badge[data-status="ready"] {
    color: var(--signal-positive);
    border-color: color-mix(in srgb, var(--signal-positive) 45%, transparent);
    background: color-mix(in srgb, var(--signal-positive) 12%, transparent);
  }

  .title-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem 1rem;
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-4xl);
    font-weight: 700;
    letter-spacing: 0.02em;
    line-height: 1.05;
    color: var(--surface-manila);
  }

  .route-code {
    padding: 0.25rem 0.6rem;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sm);
    color: var(--signal-attention);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .summary {
    margin: 0;
    max-width: 60rem;
    font-size: var(--font-size-base);
    line-height: 1.55;
    color: var(--ink-primary);
  }

  .metrics {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
    margin-top: 0.25rem;
  }

  .metric-chip {
    display: grid;
    gap: 0.1rem;
    padding: 0.5rem 0.8rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    border-left: 3px solid var(--surface-manila-deep);
  }

  .metric-label {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-muted);
  }

  .metric-value {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-base);
    font-variant-numeric: tabular-nums;
    color: var(--ink-primary);
  }

  .stage-placeholder {
    display: grid;
    place-items: center;
    gap: 0.65rem;
    padding: 2.4rem 1.75rem;
    text-align: center;
    background: color-mix(in srgb, var(--surface-chrome) 75%, transparent);
    border: 1px dashed var(--border-strong);
  }

  .placeholder-stamp {
    padding: 0.25rem 0.75rem;
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--surface-manila);
    border: 1px solid var(--border-strong);
  }

  .placeholder-copy {
    margin: 0;
    max-width: 40rem;
    font-size: var(--font-size-sm);
    line-height: 1.5;
    color: var(--ink-muted);
  }

  .placeholder-copy code {
    color: var(--ink-primary);
  }

  .spec-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }

  .spec-panel {
    display: grid;
    align-content: start;
    gap: 0.85rem;
    padding: 1.15rem 1.25rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .panel-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.55rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-lg);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .count-pill {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  ul {
    margin: 0;
    padding-left: 1.15rem;
    display: grid;
    gap: 0.55rem;
    font-size: var(--font-size-sm);
    line-height: 1.48;
    color: var(--ink-primary);
  }

  li::marker {
    color: var(--signal-classified);
  }

  .refs-panel {
    display: grid;
    gap: 0.7rem;
    padding: 1rem 1.25rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .refs-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .ref-chip {
    padding: 0.3rem 0.6rem;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    color: var(--ink-primary);
    background: var(--wash-subtle);
    border: 1px solid var(--border-subtle);
  }

  .pager {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    padding-top: 0.5rem;
  }

  .pager-link {
    display: grid;
    gap: 0.18rem;
    padding: 0.85rem 1rem;
    text-decoration: none;
    color: var(--ink-primary);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .pager-link:hover {
    border-color: var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 8%, var(--surface-chrome));
  }

  .pager-link.align-end {
    text-align: right;
    justify-items: end;
  }

  .pager-dir {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    color: var(--ink-muted);
  }

  .pager-link strong {
    font-family: var(--font-display);
    font-size: var(--font-size-lg);
    font-weight: 700;
    color: var(--surface-manila);
  }

  .pager-link code {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    color: var(--ink-muted);
  }
</style>
