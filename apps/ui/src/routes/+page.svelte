<script lang="ts">
  import type { StatusResponse } from "@repo/shared";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { createQuery } from "@tanstack/svelte-query";

  const status = createQuery(() => ({
    queryKey: ["status"],
    queryFn: fetchStatus,
  }));

  async function fetchStatus(): Promise<StatusResponse> {
    const response = await fetch("/api/status");
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  }
</script>

<svelte:head>
  <title>Pandemic Legacy: Season 0</title>
</svelte:head>

<main class="desk" {@attach feedback("HomeScreen")}>
  <section class="sheet" {@attach feedback("LaunchSheet")}>
    <h1>PANDEMIC LEGACY: SEASON 0</h1>
    <p class="status">
      {#if status.isError}
        {status.error.message}
      {:else if status.isPending}
        Connecting to API...
      {:else if status.data}
        API online ({status.data.now})
      {/if}
    </p>
    <a class="debug-link" href="/debug">Open /debug Component Workbench →</a>
  </section>
</main>

<style>
  .desk {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 2rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
  }

  .sheet {
    display: grid;
    gap: 0.75rem;
    padding: 2rem;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1px solid var(--border-paper);
    box-shadow: var(--shadow-document);
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 2.5rem;
    line-height: 1;
  }

  .status {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.875rem;
    color: var(--ink-paper-muted);
  }

  .debug-link {
    justify-self: start;
    margin-top: 0.5rem;
    padding: 0.45rem 0.85rem;
    font-family: var(--font-typewriter);
    font-size: 0.875rem;
    font-weight: 700;
    text-decoration: none;
    background: var(--surface-desk);
    color: var(--surface-manila);
    border: 1px solid var(--border-paper);
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .debug-link:hover {
    background: var(--signal-classified);
    color: var(--ink-paper);
  }
</style>
