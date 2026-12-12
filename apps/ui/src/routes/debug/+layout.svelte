<script lang="ts">
  import { afterNavigate, goto } from "$app/navigation";
  import { page } from "$app/state";
  import { sections } from "#lib/debug/catalog.ts";

  let { children } = $props();
  const current = $derived(sections.find(({ href }) => href === page.url.pathname));
  let content = $state<HTMLDivElement>();
  let full = $state(false);
  let revision = $state(0);

  afterNavigate(({ from, to }) => {
    if (from?.url.pathname === to?.url.pathname) return;
    full = false;
    if (!to?.url.hash) content?.scrollTo(0, 0);
  });

  function onkey(event: KeyboardEvent) {
    if (!current || event.key !== "F8" || event.repeat) return;
    event.preventDefault();
    full = !full;
  }
</script>

<svelte:window onkeydown={onkey} />
<svelte:head><title>{current?.title ?? "Debug"} · Project Medusa</title></svelte:head>

<div class="shell" class:full>
  {#if !full}
    <header>
      <nav aria-label="Debug sections">
        <a href="/" class="home">← Home</a>
        <a href="/debug" aria-current={!current ? "page" : undefined}>Debug</a>
        {#if current}
          <select aria-label="Section" value={current.href} onchange={(event) => goto(event.currentTarget.value)}>
            {#each sections as section (section.slug)}
              <option value={section.href}>{section.title}</option>
            {/each}
          </select>
          <button type="button" onclick={() => { revision++; content?.scrollTo(0, 0); }}>Reset</button>
          <button type="button" aria-keyshortcuts="F8" onclick={() => full = true}>Full view · F8</button>
        {/if}
      </nav>
      {#if current}
        <ul aria-label="Guiding principles">
          {#each current.principles as principle (principle)}
            <li>{principle}</li>
          {/each}
        </ul>
      {/if}
    </header>
  {/if}
  <div class="content" bind:this={content}>
    {#key revision}{@render children()}{/key}
  </div>
</div>

<style>
  .shell { height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  .full { grid-template-rows: minmax(0, 1fr); }
  header, nav, ul { display: flex; align-items: center; gap: var(--space-3); }
  header {
    padding: var(--space-1-5) var(--space-4);
    background: var(--surface-chrome);
    border-bottom: 1px solid var(--border-strong);
  }
  nav { flex-shrink: 0; font-size: var(--font-size-body); }
  select, button { background: var(--surface-desk); padding: var(--space-1) var(--space-2); cursor: pointer; }
  button, ul { font-size: var(--font-size-label); }
  ul { margin-left: auto; line-height: 1.25; color: var(--ink-muted); }
  li { border-left: 1px solid var(--border-strong); padding-left: var(--space-3); text-wrap: balance; }
  a:hover, button:hover, a[aria-current] { color: var(--signal-attention); }
  .content { min-height: 0; min-width: 0; overflow: auto; scrollbar-color: var(--border-strong) transparent; }
</style>
