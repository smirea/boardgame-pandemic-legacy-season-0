<script lang="ts">
  import { afterNavigate, goto, onNavigate } from "$app/navigation";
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
        <button type="button" onclick={() => { for (const hook of resetHooks) hook(); soundscape.endSession(); revision++; content?.scrollTo(0, 0); }}>Reset</button>
        <button type="button" bind:this={toggle} aria-keyshortcuts="F8"
          onmousedown={event => { if (document.activeElement?.closest('[aria-modal="true"]')) event.preventDefault(); }}
          onclick={toggleView}>Full view · F8</button>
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
  <div class="content" bind:this={content} tabindex="-1" role="region" aria-label={current?.title ?? "Debug"}>
    {#key revision}{@render children()}{/key}
  </div>
</div>

<style>
  .shell { height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  .full { grid-template-rows: minmax(0, 1fr); }
  .full > header { display: none; }
  .content:focus-visible { outline-offset: -2px; }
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
