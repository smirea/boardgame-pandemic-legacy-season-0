<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CATALOG, PAGE_COUNT } from "#lib/debug/catalog.ts";

  let { data } = $props();

  const built = $derived(new Set(data.built));
</script>

<svelte:head>
  <title>Season 0: workbench</title>
</svelte:head>

<main {@attach feedback("DebugIndex", () => ({ pages: PAGE_COUNT, built: data.built }))}>
  <header>
    <h1>Debug workbench</h1>
    <p class="tally">{PAGE_COUNT} pages · {data.built.length} built</p>
    <p class="how">
      A page is a stub until <code>routes/debug/&lt;id&gt;/+page.svelte</code> exists. The inventory is
      <code>lib/debug/catalog.ts</code>.
    </p>
  </header>

  {#each CATALOG as group (group.id)}
    <section>
      <div class="group">
        <h2>{group.title}</h2>
        <p>{group.summary}</p>
      </div>
      <ul>
        {#each group.entries as entry (entry.id)}
          <li>
            <a href={`/debug/${entry.id}`} class:built={built.has(entry.id)}>
              <span class="name">
                <strong>{entry.title}</strong>
                {#if built.has(entry.id)}<span class="mark">Built</span>{/if}
              </span>
              <code>/debug/{entry.id}</code>
              <span class="summary">{entry.summary}</span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</main>

<style>
  main {
    padding: 2.5rem 3rem 4rem;
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 3rem;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .tally {
    margin: 0.6rem 0 0;
    font-family: var(--font-typewriter);
    font-size: 0.9375rem;
    font-variant-numeric: tabular-nums;
    color: var(--signal-attention);
  }

  .how {
    margin: 0.4rem 0 0;
    font-size: 0.875rem;
    color: var(--ink-muted);
  }

  code {
    font-family: var(--font-typewriter);
    font-size: 0.8125rem;
  }

  section {
    display: grid;
    grid-template-columns: 11rem minmax(0, 1fr);
    gap: 0 2rem;
    margin-top: 2.25rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--border-strong);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.375rem;
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .group p {
    margin: 0.4rem 0 0;
    font-size: 0.8125rem;
    line-height: 1.4;
    color: var(--ink-muted);
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    gap: 0.25rem 1.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: grid;
    align-content: start;
    gap: 0.1rem;
    height: 100%;
    padding: 0.5rem 0.6rem 0.6rem;
    margin: 0 -0.6rem;
    color: var(--ink-muted);
    text-decoration: none;
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  a:hover {
    background: var(--wash-subtle);
  }

  .name {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
  }

  strong {
    font-size: 1rem;
    font-weight: 600;
    color: var(--ink-primary);
  }

  .mark {
    font-family: var(--font-display);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--signal-positive);
  }

  .summary {
    font-size: 0.8125rem;
    line-height: 1.4;
  }
</style>
