<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import {
    DEBUG_ENDPOINTS,
    DEBUG_GROUPS,
    type DebugEndpointStatus,
    type DebugGroupId,
  } from "#lib/debug/catalog.ts";
  import { isEditableTarget, stepItem } from "#lib/debug/keys.ts";

  const GROUP_CHOICES: readonly (DebugGroupId | "all")[] = ["all", ...DEBUG_GROUPS.map((g) => g.id)];

  let activeGroup = $state<DebugGroupId | "all">("all");
  let query = $state("");
  let searchInput = $state<HTMLInputElement | null>(null);

  const normalizedQuery = $derived(query.trim().toLowerCase());

  const filteredGroups = $derived(
    DEBUG_GROUPS.filter((group) => activeGroup === "all" || group.id === activeGroup)
      .map((group) => ({
        group,
        endpoints: DEBUG_ENDPOINTS.filter((endpoint) => {
          if (endpoint.group !== group.id) return false;
          if (!normalizedQuery) return true;
          return (
            endpoint.title.toLowerCase().includes(normalizedQuery) ||
            endpoint.shortTitle.toLowerCase().includes(normalizedQuery) ||
            endpoint.slug.toLowerCase().includes(normalizedQuery) ||
            endpoint.status.toLowerCase().includes(normalizedQuery) ||
            endpoint.summary.toLowerCase().includes(normalizedQuery) ||
            endpoint.inventory.some((item) => item.toLowerCase().includes(normalizedQuery))
          );
        }),
      }))
      .filter((section) => section.endpoints.length > 0),
  );

  const visibleCount = $derived(
    filteredGroups.reduce((total, section) => total + section.endpoints.length, 0),
  );
  const readyCount = $derived(DEBUG_ENDPOINTS.filter((e) => e.status === "ready").length);
  const inProgressCount = $derived(
    DEBUG_ENDPOINTS.filter((e) => e.status === "in-progress").length,
  );
  const stubCount = $derived(DEBUG_ENDPOINTS.filter((e) => e.status === "stub").length);

  function statusLabel(status: DebugEndpointStatus): string {
    return status === "in-progress" ? "in progress" : status;
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape" && (query || document.activeElement === searchInput)) {
      query = "";
      searchInput?.blur();
      return;
    }
    if (isEditableTarget(event.target)) return;
    if (event.key === "/") {
      event.preventDefault();
      searchInput?.focus();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      activeGroup = stepItem(GROUP_CHOICES, activeGroup, -1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      activeGroup = stepItem(GROUP_CHOICES, activeGroup, 1);
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
  <title>Debug Component Inventory — Pandemic Legacy: Season 0</title>
</svelte:head>

<main
  class="catalog-page"
  {@attach feedback("DebugCatalogPage", () => ({ activeGroup, query, visibleCount }))}
>
  <header class="catalog-head" {@attach feedback("DebugCatalogHeader")}>
    <div class="kicker-row">
      <span class="kicker">SITUATION ROOM · ISOLATION WORKBENCH</span>
      <span class="progress-readout">
        {DEBUG_ENDPOINTS.length} endpoints · {readyCount} ready · {inProgressCount} wip · {stubCount} stubs
      </span>
    </div>
    <h1>Component & System Inventory</h1>
    <p class="lead">
      Every visual surface, physical artifact, ritual, audio layer, and tabletop system needed for
      Pandemic Legacy: Season 0 has a dedicated isolated endpoint below. Active routes run live
      against the game's tokens, measured board, and content pack; remaining endpoints hold their
      inventory and tuning plan until built.
    </p>

    <div class="controls" {@attach feedback("DebugCatalogFilters")}>
      <div class="group-pills" role="group" aria-label="Filter by category">
        <button
          type="button"
          class="pill"
          class:active={activeGroup === "all"}
          onclick={() => (activeGroup = "all")}
        >
          All ({DEBUG_ENDPOINTS.length})
        </button>
        {#each DEBUG_GROUPS as group (group.id)}
          {@const count = DEBUG_ENDPOINTS.filter((e) => e.group === group.id).length}
          <button
            type="button"
            class="pill"
            class:active={activeGroup === group.id}
            onclick={() => (activeGroup = group.id)}
          >
            <span class="pill-code" aria-hidden="true">{group.code}</span>
            {group.label} ({count})
          </button>
        {/each}
      </div>

      <label class="search-field">
        <span class="search-label">Filter inventory</span>
        <input
          bind:this={searchInput}
          type="search"
          bind:value={query}
          placeholder="Search cards, renderer, PEARL, passport, audio, Sabik... (/)"
          autocomplete="off"
        />
      </label>
    </div>
  </header>

  {#if filteredGroups.length === 0}
    <section class="empty-state" {@attach feedback("DebugCatalogEmpty")}>
      <p>No endpoints match "{query}".</p>
      <button
        type="button"
        class="reset-btn"
        onclick={() => {
          query = "";
          activeGroup = "all";
        }}
      >
        Reset filters
      </button>
    </section>
  {:else}
    <div class="groups-stack">
      {#each filteredGroups as { group, endpoints } (group.id)}
        <section class="group-section" {@attach feedback("DebugCatalogGroup", () => ({ group: group.id }))}>
          <div class="group-head">
            <div class="group-title-line">
              <span class="group-num" aria-hidden="true">{group.code}</span>
              <h2>{group.label}</h2>
              <span class="group-count">{endpoints.length} endpoints</span>
            </div>
            <p class="group-desc">{group.description}</p>
          </div>

          <div class="cards-grid">
            {#each endpoints as endpoint (endpoint.slug)}
              <a
                class="endpoint-card"
                href={endpoint.href}
                {@attach feedback("DebugEndpointCard", () => ({
                  slug: endpoint.slug,
                  status: endpoint.status,
                }))}
              >
                <div class="card-top">
                  <code class="card-route">{endpoint.href}</code>
                  <span class="card-status" data-status={endpoint.status}>
                    {statusLabel(endpoint.status)}
                  </span>
                </div>
                <h3>{endpoint.title}</h3>
                <p class="card-summary">{endpoint.summary}</p>
                <div class="card-metrics">
                  {#each endpoint.metrics as metric (metric.label)}
                    <span class="mini-metric">
                      <span class="mini-label">{metric.label}:</span>
                      <strong>{metric.value}</strong>
                    </span>
                  {/each}
                </div>
              </a>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {/if}
</main>

<style>
  .catalog-page {
    max-width: 81rem;
    padding: var(--space-8) var(--space-10) var(--space-12);
    display: grid;
    gap: var(--space-8);
  }

  .catalog-head {
    display: grid;
    gap: var(--space-3);
    padding-bottom: var(--space-6);
    border-bottom: 1px solid var(--border-subtle);
  }

  .kicker-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
  }

  .kicker {
    letter-spacing: 0.1em;
    color: var(--signal-classified);
  }

  .progress-readout {
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-hero);
    font-weight: 700;
    line-height: 1;
    letter-spacing: 0.02em;
    color: var(--surface-manila);
  }

  .lead {
    margin: 0;
    max-width: 60rem;
    font-size: var(--font-size-body);
    line-height: 1.55;
    color: var(--ink-primary);
  }

  .controls {
    display: grid;
    gap: var(--space-3-5);
    margin-top: var(--space-1-5);
  }

  .group-pills {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1-5) var(--space-3);
    cursor: pointer;
    font-size: var(--font-size-control);
    font-weight: 500;
    color: var(--ink-primary);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .pill:hover {
    border-color: var(--border-strong);
    background: var(--wash-subtle);
  }

  .pill.active {
    color: var(--ink-paper);
    background: var(--surface-manila);
    border-color: var(--surface-manila);
  }

  .pill-code {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--signal-classified);
  }

  .pill.active .pill-code {
    color: var(--signal-classified-deep);
  }

  .search-field {
    display: grid;
    gap: var(--space-1);
    max-width: 28rem;
  }

  .search-label {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-muted);
  }

  input[type="search"] {
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-body);
    color: var(--ink-primary);
    background: var(--surface-chrome);
    border: 1px solid var(--border-strong);
  }

  input[type="search"]::placeholder {
    color: var(--ink-muted);
  }

  .groups-stack {
    display: grid;
    gap: var(--space-8);
  }

  .group-section {
    display: grid;
    gap: var(--space-3-5);
  }

  .group-head {
    display: grid;
    gap: var(--space-1);
  }

  .group-title-line {
    display: flex;
    align-items: baseline;
    gap: var(--space-2-5);
  }

  .group-num {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--signal-classified);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .group-count {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .group-desc {
    margin: 0;
    font-size: var(--font-size-body);
    color: var(--ink-muted);
  }

  .cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(21rem, 1fr));
    gap: var(--space-3-5);
  }

  .endpoint-card {
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    gap: var(--space-2);
    padding: var(--space-4) var(--space-4);
    text-decoration: none;
    color: var(--ink-primary);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    border-left: 3px solid var(--border-strong);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .endpoint-card:hover {
    transform: translateY(-2px);
    border-color: var(--border-strong);
    border-left-color: var(--signal-attention);
    background: color-mix(in srgb, var(--surface-manila) 5%, var(--surface-chrome));
  }

  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .card-route {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--signal-attention);
  }

  .card-status {
    padding: var(--space-0-5) var(--space-1-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    border: 1px solid var(--border-subtle);
    color: var(--ink-muted);
  }

  .card-status[data-status="stub"] {
    color: var(--signal-classified);
    border-color: color-mix(in srgb, var(--signal-classified) 35%, transparent);
    background: color-mix(in srgb, var(--signal-classified) 10%, transparent);
  }

  .card-status[data-status="in-progress"] {
    color: var(--signal-warning);
    border-color: color-mix(in srgb, var(--signal-warning) 35%, transparent);
    background: color-mix(in srgb, var(--signal-warning) 10%, transparent);
  }

  .card-status[data-status="ready"] {
    color: var(--signal-positive);
    border-color: color-mix(in srgb, var(--signal-positive) 35%, transparent);
    background: color-mix(in srgb, var(--signal-positive) 10%, transparent);
  }

  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 700;
    line-height: 1.1;
    color: var(--surface-manila);
  }

  .card-summary {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.48;
    color: var(--ink-muted);
  }

  .card-metrics {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5) var(--space-3);
    padding-top: var(--space-2);
    border-top: 1px solid var(--border-subtle);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-variant-numeric: tabular-nums;
  }

  .mini-metric {
    display: inline-flex;
    gap: var(--space-1);
  }

  .mini-label {
    color: var(--ink-muted);
  }

  .mini-metric strong {
    color: var(--ink-primary);
    font-weight: 700;
  }

  .empty-state {
    display: grid;
    justify-items: start;
    gap: var(--space-3);
    padding: var(--space-6);
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .empty-state p {
    margin: 0;
    color: var(--ink-muted);
  }

  .reset-btn {
    padding: var(--space-2) var(--space-3-5);
    cursor: pointer;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-button);
    color: var(--ink-paper);
    background: var(--surface-manila);
    border: 1px solid var(--surface-manila);
  }
</style>
