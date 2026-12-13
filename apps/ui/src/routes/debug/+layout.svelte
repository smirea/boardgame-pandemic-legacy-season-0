<script lang="ts">
  import { afterNavigate, onNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { topModal } from "@stefan.inc/boardgame-engine/browser";
  import { flushSync, setContext } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { sections } from "#lib/debug/catalog.ts";

  let { children } = $props();
  const resetHooks = new Set<() => void>();
  setContext("debugReset", (hook: () => void) => {
    resetHooks.add(hook);
    return () => resetHooks.delete(hook);
  });
  const current = $derived(sections.find(({ href }) => href === page.url.pathname));
  let content = $state<HTMLDivElement>();
  let toggle = $state<HTMLButtonElement>();
  let handoff: { from: HTMLElement; to: HTMLElement } | undefined;
  let full = $state(false);
  let revision = $state(0);

  onNavigate(({ from, to }) => {
    if (from?.url.pathname !== to?.url.pathname) soundscape.endSession();
  });

  afterNavigate(({ from, to }) => {
    if (from?.url.pathname === to?.url.pathname) return;
    handoff = undefined;
    full = false;
    if (!to?.url.hash) content?.scrollTo(0, 0);
  });

  function visible(element: HTMLElement) {
    return !element.matches(":disabled") && !element.closest('[inert], [aria-hidden="true"]')
      && element.checkVisibility({ visibilityProperty: true });
  }

  function available(element: HTMLElement) {
    return visible(element) && !element.closest('[aria-disabled="true"]') && element.checkVisibility({ opacityProperty: true });
  }

  function stageControl(root: HTMLElement) {
    const stage = root.querySelector<HTMLElement>("[data-debug-stage]");
    if (!stage) return root;
    const selector = stage.dataset.debugStage;
    const scope = selector ? stage.querySelector(selector) ?? stage : stage;
    const controls = scope.querySelectorAll<HTMLElement>("input, button, select, textarea, a[href], [tabindex]");
    for (const control of controls) {
      if (control.tabIndex < 0 || control.closest("[data-debug-tools]") || !available(control)) continue;
      const rect = control.getBoundingClientRect();
      if (control.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))) return control;
    }
    return root;
  }

  function toggleView() {
    if (!content || !toggle) return;
    const from = document.activeElement;
    const previous = handoff;
    handoff = undefined;
    flushSync(() => full = !full);

    const active = document.activeElement;
    if (document.querySelector("dialog:modal") || (active !== from && active !== document.body)) return;
    const modal = topModal();
    if (modal instanceof HTMLElement && content.contains(modal) && visible(modal)) {
      if (!modal.contains(active)) modal.focus({ preventScroll: true });
      return;
    }
    if (!full && previous?.to === from && available(previous.from)) {
      previous.from.focus();
      return;
    }
    const origin = from instanceof HTMLElement && from !== document.body && from !== content ? from : undefined;
    const fixture = origin instanceof HTMLButtonElement && origin.closest("[data-debug-fixture]");
    if (origin && visible(origin) && !(full && fixture)) {
      if (!full && content.contains(origin)) origin.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      return;
    }

    const to = full ? stageControl(content) : toggle;
    to.focus({ preventScroll: true });
    if (full && origin) handoff = { from: origin, to };
  }

  function onkey(event: KeyboardEvent) {
    if (!current || event.key !== "F8" || event.repeat || event.defaultPrevented) return;
    event.preventDefault();
    toggleView();
  }
</script>

<svelte:window onkeydown={onkey} />
<svelte:head><title>{current?.title ?? "Debug"} · Project Medusa</title></svelte:head>

<div class="shell" class:full
  onkeydowncapture={event => { if (event.key !== "F8") handoff = undefined; }}
  onpointerdowncapture={() => handoff = undefined} oninput={() => handoff = undefined}>
  <aside>
    <div class="heading"><strong>Debug</strong><a href="/">Home</a></div>
    <nav aria-label="Debug sections">
      {#each sections as section (section.slug)}
        <a href={section.href} aria-current={section === current ? "page" : undefined}>{section.title}</a>
      {/each}
    </nav>
    <div class="tools">
      <button type="button" onclick={() => { for (const hook of resetHooks) hook(); soundscape.endSession(); revision++; content?.scrollTo(0, 0); }}>Reset</button>
      <button type="button" bind:this={toggle} aria-keyshortcuts="F8"
        onmousedown={event => { if (document.activeElement?.closest('[aria-modal="true"]')) event.preventDefault(); }}
        onclick={toggleView}>Full view · F8</button>
    </div>
  </aside>
  {#if current}
    <header>
      <h1>{current.title}</h1>
      <ul aria-label="Guiding principles">
        {#each current.principles as principle (principle)}
          <li>{principle}</li>
        {/each}
      </ul>
    </header>
  {/if}
  <div class="content" bind:this={content} tabindex="-1" role="region" aria-label={current?.title ?? "Debug"}>
    {#key revision}{@render children()}{/key}
  </div>
</div>

<style>
  .shell { height: 100dvh; display: grid; grid-template: auto minmax(0, 1fr) / 11.5rem minmax(0, 1fr); }
  .full { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .full > header, .full > aside { display: none; }
  aside { grid-row: 1 / -1; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; background: var(--surface-chrome); border-right: 1px solid var(--border-strong); }
  .heading, .tools, header, ul { display: flex; align-items: center; gap: var(--space-3); }
  .heading, .tools { justify-content: space-between; padding: var(--space-3); font-size: var(--font-size-label); }
  strong, h1 { font-family: var(--font-display); font-size: var(--font-size-overlay-title); line-height: 1.15; }
  nav, .content { overflow: auto; scrollbar-color: var(--border-strong) transparent; }
  nav a { display: block; padding: var(--space-1-5) var(--space-3); border-left: 3px solid transparent; }
  nav a:hover, nav a[aria-current] { background: var(--surface-desk); }
  nav a[aria-current] { border-color: currentColor; font-weight: 600; }
  .tools { gap: var(--space-1); border-top: 1px solid var(--border-strong); }
  button { background: var(--surface-desk); padding: var(--space-1) var(--space-2); cursor: pointer; }
  header { padding: var(--space-2) var(--space-4); background: var(--surface-chrome); border-bottom: 1px solid var(--border-strong); }
  h1 { flex: none; }
  ul { margin-left: auto; font-size: var(--font-size-label); line-height: 1.25; color: var(--ink-muted); }
  li { border-left: 1px solid var(--border-strong); padding-left: var(--space-3); text-wrap: balance; }
  a:hover, button:hover, a[aria-current] { color: var(--signal-attention); }
  .content:focus-visible { outline-offset: -2px; }
</style>
