<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CATALOG } from "#lib/debug/catalog.ts";

  let { data, children } = $props();

  let rail: HTMLElement;
  let filter = $state("");

  afterNavigate(() => {
    rail.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  });

  const built = $derived(new Set(data.built));
  const groups = $derived.by(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return CATALOG;
    return CATALOG.map((group) => ({
      ...group,
      entries: group.entries.filter((entry) => `${entry.title} ${entry.id}`.toLowerCase().includes(needle)),
    })).filter((group) => group.entries.length > 0);
  });
</script>

<div class="workbench">
  <nav bind:this={rail} class="rail" aria-label="Debug pages" {@attach feedback("DebugRail", () => ({ filter, built: data.built }))}>
    <a class="home" href="/debug" aria-current={page.url.pathname === "/debug" ? "page" : undefined}>Workbench</a>
    <input type="search" placeholder="Filter" aria-label="Filter debug pages" bind:value={filter} />

    {#each groups as group (group.id)}
      <section>
        <h2>{group.title}</h2>
        <ul>
          {#each group.entries as entry (entry.id)}
            <li>
              <a
                href={`/debug/${entry.id}`}
                class:built={built.has(entry.id)}
                aria-current={page.url.pathname === `/debug/${entry.id}` ? "page" : undefined}
              >
                {entry.title}
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {:else}
      <p class="empty">No page matches.</p>
    {/each}
  </nav>

  <div class="stage">
    {@render children()}
  </div>
</div>

<style>
  .workbench {
    display: grid;
    grid-template-columns: 14rem minmax(0, 1fr);
    min-height: 100vh;
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-ui);
  }

  .rail {
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
    padding: 1.25rem 0 2rem;
    background: var(--surface-chrome);
    border-right: 1px solid var(--border-subtle);
  }

  .home {
    display: block;
    padding: 0 1.25rem;
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-primary);
    text-decoration: none;
  }

  input {
    display: block;
    width: calc(100% - 2.5rem);
    margin: 0.9rem 1.25rem 0;
    padding: 0.35rem 0.5rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
    border: 1px solid var(--border-subtle);
    border-radius: 0;
    font-family: var(--font-typewriter);
    font-size: 0.8125rem;
  }

  input::placeholder {
    color: var(--ink-muted);
  }

  section {
    margin-top: 1.25rem;
  }

  h2 {
    margin: 0 0 0.3rem;
    padding: 0 1.25rem;
    font-family: var(--font-display);
    font-size: 0.8125rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li a {
    display: block;
    padding: 0.2rem 1.25rem;
    border-left: 2px solid transparent;
    font-size: 0.875rem;
    line-height: 1.35;
    color: var(--ink-muted);
    text-decoration: none;
    transition:
      color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  li a.built {
    color: var(--ink-primary);
  }

  li a:hover {
    background: var(--wash-subtle);
    color: var(--ink-primary);
  }

  li a[aria-current="page"] {
    border-left-color: var(--signal-attention);
    background: var(--wash-subtle);
    color: var(--signal-attention);
  }

  .empty {
    margin: 1.25rem;
    font-size: 0.875rem;
    color: var(--ink-muted);
  }

  .stage {
    min-width: 0;
  }
</style>
