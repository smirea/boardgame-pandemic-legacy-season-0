<script lang="ts" generics="T">
  import { tick, type Snippet } from "svelte";
  import { ownsRetryFocus } from "#lib/surfaces/retryFocus.ts";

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
  let retryButton = $state<HTMLButtonElement>();

  function retry() {
    delayed = false;
    attempt++;
  }

  function recover() {
    if (failure !== attempt) return;
    const wait = [1000, 3000, 7000, 15000, 30000][attempt];
    const timer = wait === undefined ? undefined : setTimeout(retry, wait);
    window.addEventListener("online", retry, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", retry);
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
    // Illustration throws even if a late error arrives after the card has left the scene.
    for (const image of images) {
      image.addEventListener("error", event => event.stopImmediatePropagation(), { capture: true, once: true });
    }
    void Promise.all(images.map(image => image.decode())).then(
      async () => {
        if (!current) return;
        ready = true;
        const button = retryButton;
        if (button && document.activeElement === button) {
          await tick();
          if (!current) return;
          if (ownsRetryFocus(button)) {
            const target = focusTarget ?? element.querySelector<HTMLElement>("button:enabled") ?? element;
            if (target === element) element.tabIndex = -1;
            target.focus({ preventScroll: true });
          }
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
    <div class={['image', { waiting: !ready }]} {@attach delayNotice}>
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
      <button type="button" bind:this={retryButton} onclick={retry}>Retry {kind}</button>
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
