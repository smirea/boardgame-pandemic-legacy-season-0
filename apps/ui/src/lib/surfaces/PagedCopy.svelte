<script lang="ts">
  let { copy }: { copy: string } = $props();
  let page = $state(0);
  let pages = $state(1);

  function measure(node: HTMLElement) {
    function layout() {
      if (!node.clientWidth) return;
      pages = Math.max(1, Math.round(node.scrollWidth / node.clientWidth));
      page = Math.min(page, pages - 1);
    }
    page = 0;
    const observer = new ResizeObserver(layout);
    observer.observe(node);
    document.fonts.addEventListener("loadingdone", layout);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", layout);
    };
  }
</script>

{#key copy}
  <div>
    <p style:transform={`translateX(${-100 * page}%)`} {@attach measure}>{copy}</p>
  </div>
  {#if pages > 1}
    <nav aria-label="Document pages">
      <button type="button" disabled={!page} onclick={() => page--}>← Previous</button>
      <span aria-live="polite">{page + 1} / {pages}</span>
      <button type="button" disabled={page + 1 === pages} onclick={() => page++}>Next page →</button>
    </nav>
  {/if}
{/key}

<style>
  div { overflow: hidden; margin: var(--space-5) 0; }
  p {
    white-space: pre-line; overflow-wrap: anywhere; font-size: var(--font-size-card-title); line-height: 1.46; font-family: var(--font-typewriter);
    max-height: 46vh; column-count: 1; column-gap: 0; column-fill: auto; transition: transform 290ms var(--ease-mechanical); animation: ink 230ms ease-out;
  }
  nav { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); margin-bottom: var(--space-3); font-variant-numeric: tabular-nums; }
  button { font-weight: 600; padding: var(--space-1) var(--space-2); cursor: pointer; }
  button:disabled { opacity: 0.55; cursor: default; }
  button:enabled:hover { background: var(--surface-saffron); }
  @keyframes ink { from { opacity: 0; } }
</style>
