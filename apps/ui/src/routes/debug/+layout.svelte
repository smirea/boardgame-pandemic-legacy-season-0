<script lang="ts">
  import { afterNavigate, goto } from "$app/navigation";
  import { page } from "$app/state";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import {
    DEBUG_ENDPOINTS,
    DEBUG_GROUPS,
    endpointsInGroup,
  } from "#lib/debug/catalog.ts";
  import { adjacentWorkbenchRoute, isEditableTarget } from "#lib/debug/keys.ts";

  let { children } = $props();

  let railNav = $state<HTMLElement>();

  afterNavigate(() => {
    railNav?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  });

  const pathname = $derived(page.url.pathname.replace(/\/$/, "") || "/");
  const captureMode = $derived(
    page.url.searchParams.get("capture") === "1" || pathname === "/debug/game" ||
      ["/debug/wardrobe-2d", "/debug/character-builder", "/debug/passports"].includes(pathname),
  );
  const readyCount = $derived(DEBUG_ENDPOINTS.filter((e) => e.status === "ready").length);
  const inProgressCount = $derived(
    DEBUG_ENDPOINTS.filter((e) => e.status === "in-progress").length,
  );
  const stubCount = $derived(DEBUG_ENDPOINTS.filter((e) => e.status === "stub").length);

  function handleGlobalKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || isEditableTarget(event.target)) return;
    if (event.key === "[" || (event.altKey && event.key === "ArrowUp")) {
      event.preventDefault();
      void goto(adjacentWorkbenchRoute(pathname, -1));
    } else if (event.key === "]" || (event.altKey && event.key === "ArrowDown")) {
      event.preventDefault();
      void goto(adjacentWorkbenchRoute(pathname, 1));
    }
  }
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

{#if captureMode}
  {@render children()}
{:else}
<div class="workbench" {@attach feedback("DebugWorkbenchShell", () => ({ pathname }))}>
  <aside class="rail" {@attach feedback("DebugSidebar")}>
    <header class="rail-head">
      <div class="brand-row">
        <a class="home-link" href="/">← Table</a>
        <span class="file-code">N4245.DBG</span>
      </div>
      <a
        class="index-link"
        class:active={pathname === "/debug"}
        href="/debug"
        aria-current={pathname === "/debug" ? "page" : undefined}
      >
        <span class="index-top">
          <span class="index-title">SEASON 0 WORKBENCH</span>
          <span class="index-total">{DEBUG_ENDPOINTS.length}</span>
        </span>
        <span class="index-meta">
          {readyCount} ready · {inProgressCount} wip · {stubCount} stubs
        </span>
      </a>
    </header>

    <nav bind:this={railNav} class="rail-nav" aria-label="Debug endpoints">
      {#each DEBUG_GROUPS as group (group.id)}
        <section class="nav-group" {@attach feedback("DebugNavGroup", () => ({ group: group.id }))}>
          <div class="group-label">
            <span class="group-code" aria-hidden="true">{group.code}</span>
            <span>{group.label}</span>
          </div>
          <ul>
            {#each endpointsInGroup(group.id) as endpoint (endpoint.slug)}
              {@const active = pathname === endpoint.href}
              <li>
                <a class="nav-item" class:active href={endpoint.href} aria-current={active ? "page" : undefined}>
                  <span class="status-dot" data-status={endpoint.status} aria-hidden="true"></span>
                  <span class="nav-title">{endpoint.shortTitle}</span>
                  <span class="nav-slug">{endpoint.slug}</span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </nav>

    <footer class="rail-foot">
      <span class="shortcut-row"><kbd>[</kbd> <kbd>]</kbd> routes · <kbd>←</kbd> <kbd>→</kbd> items</span>
      <span>Alt+Meta+Click to capture feedback</span>
    </footer>
  </aside>

  <div class="stage">
    {@render children()}
  </div>
</div>
{/if}

<style>
  .workbench {
    min-height: 100vh;
    display: grid;
    grid-template-columns: 18rem minmax(0, 1fr);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-ui);
  }

  .rail {
    position: sticky;
    top: 0;
    height: 100vh;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    background: var(--surface-chrome);
    border-right: 1px solid var(--border-subtle);
  }

  .rail-head {
    display: grid;
    gap: var(--space-2-5);
    padding: var(--space-4) var(--space-4) var(--space-3-5);
    border-bottom: 1px solid var(--border-subtle);
  }

  .brand-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .home-link {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    color: var(--ink-muted);
    text-decoration: none;
    transition: color var(--duration-fast) var(--ease-mechanical);
  }

  .home-link:hover {
    color: var(--signal-attention);
  }

  .file-code {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    letter-spacing: 0.08em;
    padding: var(--space-0-5) var(--space-1-5);
    color: var(--signal-classified);
    background: color-mix(in srgb, var(--signal-classified) 14%, transparent);
    border: 1px solid color-mix(in srgb, var(--signal-classified) 35%, transparent);
  }

  .index-link {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-2-5) var(--space-3);
    text-decoration: none;
    color: var(--ink-primary);
    background: var(--wash-subtle);
    border-left: 3px solid var(--border-strong);
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .index-link:hover {
    background: color-mix(in srgb, var(--surface-manila) 10%, transparent);
    border-left-color: var(--surface-manila);
  }

  .index-link.active {
    background: color-mix(in srgb, var(--signal-attention) 12%, transparent);
    border-left-color: var(--signal-attention);
  }

  .index-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .index-title {
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 700;
    letter-spacing: 0.04em;
    line-height: 1.1;
  }

  .index-total {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--signal-attention);
    font-variant-numeric: tabular-nums;
  }

  .index-meta {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .rail-nav {
    overflow-y: auto;
    padding: var(--space-3) var(--space-2-5) var(--space-5);
    display: grid;
    align-content: start;
    gap: var(--space-4);
  }

  .nav-group {
    display: grid;
    gap: var(--space-1);
  }

  .group-label {
    display: flex;
    align-items: baseline;
    gap: var(--space-1-5);
    padding: 0 var(--space-2);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .group-code {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--signal-classified);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: var(--space-0-5);
  }

  .nav-item {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1-5) var(--space-2);
    text-decoration: none;
    color: var(--ink-primary);
    border-left: 2px solid transparent;
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .nav-item:hover {
    background: var(--wash-subtle);
    border-left-color: var(--border-strong);
  }

  .nav-item.active {
    background: color-mix(in srgb, var(--signal-attention) 11%, transparent);
    border-left-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .status-dot {
    width: 0.42rem;
    height: 0.42rem;
    border-radius: 999px;
    background: var(--ink-muted);
  }

  .status-dot[data-status="stub"] {
    background: color-mix(in srgb, var(--ink-muted) 65%, transparent);
  }

  .status-dot[data-status="in-progress"] {
    background: var(--signal-warning);
  }

  .status-dot[data-status="ready"] {
    background: var(--signal-positive);
  }

  .nav-title {
    font-size: var(--font-size-body);
    font-weight: 500;
    line-height: 1.2;
  }

  .nav-slug {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .rail-foot {
    display: grid;
    gap: var(--space-1-5);
    padding: var(--space-2-5) var(--space-4);
    border-top: 1px solid var(--border-subtle);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .shortcut-row {
    color: var(--ink-primary);
  }

  .rail-foot kbd {
    padding: 0 var(--space-1);
    border: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
  }

  .stage {
    min-width: 0;
  }
</style>
