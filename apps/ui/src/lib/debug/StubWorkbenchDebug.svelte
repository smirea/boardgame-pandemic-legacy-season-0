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
    padding: var(--space-8) var(--space-10) var(--space-12);
    display: grid;
    gap: var(--space-6);
  }

  .page-head {
    display: grid;
    gap: var(--space-3);
    padding-bottom: var(--space-5);
    border-bottom: 1px solid var(--border-subtle);
  }

  .crumb-row {
    display: flex;
    flex-wrap: wrap;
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

  .group-pill {
    color: var(--ink-primary);
    letter-spacing: 0.04em;
  }

  .status-badge {
    margin-left: auto;
    padding: var(--space-0-5) var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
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
    gap: var(--space-3) var(--space-4);
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-hero);
    font-weight: 700;
    letter-spacing: 0.02em;
    line-height: 1.05;
    color: var(--surface-manila);
  }

  .route-code {
    padding: var(--space-1) var(--space-2-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--signal-attention);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .summary {
    margin: 0;
    max-width: 60rem;
    font-size: var(--font-size-body);
    line-height: 1.55;
    color: var(--ink-primary);
  }

  .metrics {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2-5);
    margin-top: var(--space-1);
  }

  .metric-chip {
    display: grid;
    gap: var(--space-0-5);
    padding: var(--space-2) var(--space-3);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    border-left: 3px solid var(--surface-manila-deep);
  }

  .metric-label {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-muted);
  }

  .metric-value {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-variant-numeric: tabular-nums;
    color: var(--ink-primary);
  }

  .stage-placeholder {
    display: grid;
    place-items: center;
    gap: var(--space-2-5);
    padding: var(--space-10) var(--space-7);
    text-align: center;
    background: color-mix(in srgb, var(--surface-chrome) 75%, transparent);
    border: 1px dashed var(--border-strong);
  }

  .placeholder-stamp {
    padding: var(--space-1) var(--space-3);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--surface-manila);
    border: 1px solid var(--border-strong);
  }

  .placeholder-copy {
    margin: 0;
    max-width: 40rem;
    font-size: var(--font-size-body);
    line-height: 1.5;
    color: var(--ink-muted);
  }

  .placeholder-copy code {
    color: var(--ink-primary);
  }

  .spec-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }

  .spec-panel {
    display: grid;
    align-content: start;
    gap: var(--space-3-5);
    padding: var(--space-5) var(--space-5);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .panel-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--border-subtle);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .count-pill {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  ul {
    margin: 0;
    padding-left: var(--space-5);
    display: grid;
    gap: var(--space-2);
    font-size: var(--font-size-body);
    line-height: 1.48;
    color: var(--ink-primary);
  }

  li::marker {
    color: var(--signal-classified);
  }

  .refs-panel {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .refs-list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .ref-chip {
    padding: var(--space-1) var(--space-2-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-primary);
    background: var(--wash-subtle);
    border: 1px solid var(--border-subtle);
  }

  .pager {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
    padding-top: var(--space-2);
  }

  .pager-link {
    display: grid;
    gap: var(--space-0-5);
    padding: var(--space-3-5) var(--space-4);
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
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .pager-link strong {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    color: var(--surface-manila);
  }

  .pager-link code {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }
</style>
