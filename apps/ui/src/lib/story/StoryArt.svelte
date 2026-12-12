<script lang="ts" generics="T">
  import type { Snippet } from "svelte";

  let { kind, load, ready = $bindable(false), children }: {
    kind: "portrait" | "card";
    load: () => T | Promise<T>;
    ready?: boolean;
    children: Snippet<[T]>;
  } = $props();

  let attempt = $state(0);
  let failed = $state(false);
  let delayed = $state(false);

  function retry() {
    failed = delayed = false;
    attempt++;
  }

  function watch(element: HTMLElement) {
    let current = true;
    const images = Array.from(element.querySelectorAll("img"));
    // ArchivePrint throws even if a late error arrives after the card has left the scene.
    for (const image of images) {
      image.addEventListener("error", event => event.stopImmediatePropagation(), { capture: true, once: true });
    }
    const timer = setTimeout(() => delayed = true, 400);
    void Promise.all(images.map(image => image.decode())).then(
      () => { if (current) ready = true; },
      () => { if (current) failed = true; },
    ).finally(() => clearTimeout(timer));
    return () => {
      current = false;
      ready = false;
      clearTimeout(timer);
    };
  }
</script>

{#snippet unavailable()}
  <div class="notice">
    <span role="alert">{kind === "portrait" ? "Portrait unavailable" : "Card unavailable"}</span>
    <button type="button" onclick={retry}>Retry {kind}</button>
  </div>
{/snippet}

{#key attempt}
  {#if failed}
    {@render unavailable()}
  {:else}
    <div class="art">
      {#await load()}
        <span class="notice" role="status">Loading {kind}…</span>
      {:then value}
        <div class="image" class:waiting={!ready} {@attach watch}>{@render children(value)}</div>
        {#if !ready && delayed}<span class="notice" role="status">Loading {kind}…</span>{/if}
      {:catch}
        {@render unavailable()}
      {/await}
    </div>
  {/if}
{/key}

<style>
  .art, .image { display: grid; width: 100%; height: 100%; min-height: 0; place-items: center; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .image, .notice { grid-area: 1 / 1; }
  .waiting { visibility: hidden; }
  .notice { background: var(--surface-desk); color: var(--ink-primary); text-align: center;
    padding: var(--space-2); font-size: var(--font-size-body); display: grid; gap: var(--space-2); }
  button { background: var(--surface-chrome); padding: var(--space-2); cursor: pointer; }
  button:hover { color: var(--signal-attention); }
</style>
