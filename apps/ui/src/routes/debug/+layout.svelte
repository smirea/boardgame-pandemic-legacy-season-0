<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { sections } from "#lib/debug/catalog.ts";

  let { children } = $props();
  const current = $derived(sections.find(({ href }) => href === page.url.pathname));

  let content = $state<HTMLDivElement>();
  afterNavigate(({ from, to }) => {
    if (from?.url.pathname !== to?.url.pathname && !to?.url.hash) content?.scrollTo(0, 0);
  });
</script>

<svelte:head><title>{current?.title ?? "Debug"} · Project Medusa</title></svelte:head>

<div class="shell">
  <nav aria-label="Debug sections">
    <a href="/" class="home">← Home</a>
    <a href="/debug" aria-current={!current ? "page" : undefined}>Debug</a>
    {#each sections as section (section.slug)}
      <a href={section.href} aria-current={section === current ? "page" : undefined}>{section.title}</a>
    {/each}
  </nav>
  <div class="content" bind:this={content}>{@render children()}</div>
</div>

<style>
  .shell { height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  nav {
    display: flex;
    align-items: stretch;
    gap: var(--space-2);
    background: var(--surface-chrome);
    padding: 0 var(--space-4);
    border-bottom: 1px solid var(--border-strong);
  }
  a {
    display: flex;
    align-items: center;
    padding: var(--space-2) var(--space-3);
    font-weight: 500;
    font-size: var(--font-size-body);
    border-bottom: 2px solid transparent;
  }
  .home { margin-right: auto; }
  a:hover { background: var(--wash-subtle); }
  a[aria-current] { color: var(--signal-attention); border-color: currentColor; }
  .content { min-height: 0; min-width: 0; overflow: auto; scrollbar-color: var(--border-strong) transparent; }
</style>
