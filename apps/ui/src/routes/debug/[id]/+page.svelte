<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";

  let { data } = $props();
</script>

<svelte:head>
  <title>Season 0: {data.entry.title}</title>
</svelte:head>

<main {@attach feedback("DebugStub", () => ({ id: data.entry.id }))}>
  <header>
    <p class="group">{data.group.title}</p>
    <h1>{data.entry.title}</h1>
    <p class="summary">{data.entry.summary}</p>
    <p class="stamp">Not built</p>
  </header>

  <div class="brief">
    <section>
      <h2>To build here</h2>
      <ul class="scope">
        {#each data.entry.scope as item (item)}
          <li>{item}</li>
        {/each}
      </ul>
    </section>

    <section>
      <h2>Sources</h2>
      <ul class="sources">
        {#each data.entry.sources as source (source)}
          <li>{source}</li>
        {/each}
      </ul>
    </section>
  </div>

  <nav aria-label="Neighbouring pages">
    {#if data.previous}
      <a class="previous" href={`/debug/${data.previous.id}`}>
        <span>Previous</span>
        {data.previous.title}
      </a>
    {/if}
    {#if data.next}
      <a class="next" href={`/debug/${data.next.id}`}>
        <span>Next</span>
        {data.next.title}
      </a>
    {/if}
  </nav>
</main>

<style>
  main {
    max-width: 68rem;
    padding: 2.5rem 3rem 4rem;
  }

  .group {
    margin: 0 0 0.5rem;
    font-family: var(--font-display);
    font-size: 0.875rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-muted);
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

  .summary {
    margin: 0.75rem 0 0;
    font-size: 1.125rem;
    line-height: 1.4;
  }

  .stamp {
    display: inline-block;
    margin: 1.25rem 0 0;
    padding: 0.15rem 0.6rem;
    border: 2px solid var(--signal-warning);
    font-family: var(--font-display);
    font-size: 0.875rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--signal-warning);
    transform: rotate(-2deg);
  }

  .brief {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: 3rem;
    margin-top: 2.25rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--border-strong);
  }

  h2 {
    margin: 0 0 0.75rem;
    font-family: var(--font-display);
    font-size: 0.875rem;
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

  .scope li {
    padding: 0.55rem 0;
    border-bottom: 1px solid var(--border-subtle);
    font-size: 1rem;
    line-height: 1.4;
  }

  .sources li {
    padding: 0.35rem 0;
    font-family: var(--font-typewriter);
    font-size: 0.8125rem;
    line-height: 1.45;
    color: var(--ink-muted);
    overflow-wrap: anywhere;
  }

  nav {
    display: flex;
    justify-content: space-between;
    gap: 2rem;
    margin-top: 3rem;
  }

  nav a {
    display: grid;
    gap: 0.15rem;
    font-size: 1rem;
    font-weight: 600;
    color: var(--ink-primary);
    text-decoration: none;
  }

  nav a:hover {
    color: var(--signal-attention);
  }

  nav span {
    font-family: var(--font-display);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .next {
    margin-left: auto;
    text-align: right;
  }
</style>
