<script lang="ts">
  import { bindWindowActivity, blockAutofill } from "@stefan.inc/boardgame-engine/browser";
  import { CrashScreen } from "@stefan.inc/boardgame-engine/svelte";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
  import { onMount } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { startFeedback } from "#lib/feedback.ts";
  import "./layout.css";

  let { children } = $props();
  const browser = typeof window !== "undefined";

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        enabled: browser,
      },
    },
  });

  function tableKey(event: KeyboardEvent) {
    if (event.key !== "Tab" || event.metaKey || event.altKey || event.ctrlKey || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
  }

  onMount(bindWindowActivity);
  onMount(blockAutofill);
  onMount(startFeedback);
  onMount(() => soundscape.bindUnlock());
</script>

<svelte:window onkeydowncapture={tableKey} />

<svelte:boundary>
  <QueryClientProvider client={queryClient}>
    {@render children()}
  </QueryClientProvider>
  {#snippet failed(error)}
    <CrashScreen {error} message="Reload to reopen the game." onreload={() => location.reload()} />
  {/snippet}
</svelte:boundary>

<style>
  :global(.bge-crash pre) { font-size: var(--font-size-label); }
</style>
