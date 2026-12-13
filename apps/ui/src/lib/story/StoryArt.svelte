<script lang="ts" generics="T">
  import { tick, type Snippet } from "svelte";

  let { kind, load, ready = $bindable(false), fallback, focusTarget, children }: {
    kind: "portrait" | "card";
    load: () => T | Promise<T>;
    ready?: boolean;
    fallback?: string;
    focusTarget?: HTMLElement;
    children: Snippet<[T]>;
  } = $props();

  let attempt = $state(0);
  let failure = $state<number>();
  let delayed = $state(false);
  let manual: HTMLButtonElement | undefined;

  function retry(button?: HTMLButtonElement) {
    manual = button;
    delayed = false;
    attempt++;
  }

  function automatic() {
    retry();
  }

  function recover() {
    if (failure !== attempt) return;
    const wait = [1000, 3000, 7000, 15000, 30000][attempt];
    const timer = wait === undefined ? undefined : setTimeout(automatic, wait);
    window.addEventListener("online", automatic, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", automatic);
    };
  }

  function failedLoad() {
    failure = attempt;
  }

  function delayNotice() {
    const timer = setTimeout(() => delayed = true, 400);
    return () => clearTimeout(timer);
  }

  function watch(element: HTMLElement) {
    let current = true;
    const images = Array.from(element.querySelectorAll("img"));
    // ArchivePrint throws even if a late error arrives after the card has left the scene.
    for (const image of images) {
      image.addEventListener("error", event => event.stopImmediatePropagation(), { capture: true, once: true });
    }
    void Promise.all(images.map(image => image.decode())).then(
      async () => {
        if (!current) return;
        ready = true;
        if (manual) {
          await tick();
          if (!current) return;
          if (manual === document.activeElement && !manual.closest("[inert], dialog:not([open])")) {
            const target = focusTarget ?? element.querySelector<HTMLElement>("button:enabled") ?? element;
            if (target === element) element.tabIndex = -1;
            target.focus({ preventScroll: true });
          }
          manual = undefined;
        }
        failure = undefined;
      },
      () => { if (current) failure = attempt; },
    );
    return () => {
      current = false;
      ready = false;
    };
  }
</script>

<div class="art">
  {#key attempt}
    <div class="image" class:waiting={!ready} {@attach delayNotice}>
      {#await load() then value}
        <div class="image" role="group" aria-label={kind} {@attach watch}>{@render children(value)}</div>
      {:catch}
        <span hidden {@attach failedLoad}></span>
      {/await}
    </div>
  {/key}
  {#if failure !== undefined}
    <div class="notice" {@attach recover}>
      <span role="alert">{kind === "portrait" ? "Portrait unavailable" : "Card unavailable"}</span>
      {#if fallback}<p>{fallback}</p>{/if}
      <button type="button" onclick={event => retry(event.currentTarget)}>Retry {kind}</button>
    </div>
  {:else if !ready && delayed}
    <span class="notice" role="status">Loading {kind}…</span>
  {/if}
</div>

<style>
  .art, .image { display: grid; width: 100%; height: 100%; min-height: 0; place-items: center; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .image, .notice { grid-area: 1 / 1; }
  .image { transition: opacity var(--duration-fast) var(--ease-mechanical); }
  .waiting { visibility: hidden; opacity: 0; }
  .notice { background: var(--surface-desk); color: var(--ink-primary); text-align: center;
    padding: var(--space-2); font-size: var(--font-size-body); display: grid; gap: var(--space-2); }
  p { max-width: 36rem; text-align: left; }
  button { background: var(--surface-chrome); padding: var(--space-2); cursor: pointer; }
  button:hover { color: var(--signal-attention); }
</style>
