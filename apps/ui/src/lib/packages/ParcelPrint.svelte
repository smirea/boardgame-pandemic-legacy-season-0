<script lang="ts">
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { entranceCover } from "./pocketPrints.ts";
  import type { PrintFailures } from "#lib/cards/print.ts";

  let { src, failures, fallback }: { src: string; failures: PrintFailures; fallback?: string } = $props();
  let ready = $state(false);

  function watch(node: HTMLElement) {
    const image = node.querySelector("img")!;
    let current = true;
    let attempt = 0;
    function decode() {
      const request = ++attempt;
      void image.decode().then(() => {
        if (!current || request !== attempt) return;
        ready = true;
        failures.delete(retry);
      }, () => {
        if (!current || request !== attempt) return;
        ready = false;
        failures.set(retry, "package prints");
      });
    }
    function retry() {
      image.src = src;
      if (fallback) decode();
    }
    // ArchivePrint throws on error, even if a peer already filed this copy.
    image.addEventListener("error", event => {
      event.stopImmediatePropagation();
      if (current && !fallback) failures.set(retry, "package prints");
    }, true);
    if (fallback) {
      ready = src === entranceCover && image.complete && image.naturalWidth > 0;
      decode();
    } else image.addEventListener("load", () => failures.delete(retry));
    return () => {
      current = false;
      failures.delete(retry);
    };
  }
</script>

<span class:pending={fallback && !ready} {@attach watch}>
  {#if fallback && !ready}<span>{fallback}</span>{/if}
  <ArchivePrint {src} label={ready ? fallback ?? "" : ""} />
</span>

<style>
  span { display: contents; }
  .pending :global(img) { display: none; }
  .pending span {
    display: grid;
    place-items: center;
    height: 100%;
    padding: var(--space-2);
    white-space: pre-line;
    text-align: center;
    line-height: 1.1;
  }
</style>
