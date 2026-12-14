<script lang="ts">
  import { bindWindowActivity, blockAutofill, isTyping } from "@stefan.inc/boardgame-engine/browser";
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

  // Table shortcuts run on document first. Never let an unclaimed key activate the focused control.
  function tableKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key === "Tab") {
      if (!event.metaKey && !event.altKey && !event.ctrlKey) event.preventDefault();
    } else if (event.key.startsWith("Arrow") && event.target instanceof HTMLInputElement && event.target.type === "radio") {
      event.preventDefault();
    } else if ((event.key === " " || event.key === "Enter") && (!isTyping(event) || event.target instanceof HTMLSelectElement)) {
      event.preventDefault();
    }
  }

  onMount(bindWindowActivity);
  onMount(blockAutofill);
  onMount(startFeedback);
  onMount(() => soundscape.bindUnlock());
</script>

<svelte:window onkeydown={tableKey} />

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
