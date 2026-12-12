<script lang="ts">
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import type { PrintFailures } from "#lib/cards/print.ts";

  let { src, failures }: { src: string; failures: PrintFailures } = $props();

  function watch(node: HTMLElement) {
    const image = node.querySelector("img")!;
    const retry = () => { image.src = src; };
    let current = true;
    // ArchivePrint throws on error, even if a peer already filed this copy.
    image.addEventListener("error", event => {
      event.stopImmediatePropagation();
      if (current) failures.set(retry, "package prints");
    }, true);
    image.addEventListener("load", () => failures.delete(retry));
    return () => {
      current = false;
      failures.delete(retry);
    };
  }
</script>

<span {@attach watch}><ArchivePrint {src} label="" /></span>

<style>
  span { display: contents; }
</style>
