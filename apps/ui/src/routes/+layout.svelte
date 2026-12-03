<script lang="ts">
  import { bindWindowActivity, blockAutofill, isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { provideCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
  import { onMount } from "svelte";
  import { startFeedback } from "#lib/feedback.ts";
  import { originals } from "#lib/scans.svelte.ts";
  import "./layout.css";

  let { children } = $props();
  const browser = typeof window !== "undefined";

  const covers = provideCovers();

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        enabled: browser,
      },
    },
  });

  onMount(bindWindowActivity);
  onMount(blockAutofill);
  onMount(startFeedback);

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && !event.defaultPrevented && !isTyping(event)) {
      if (covers.closeTop()) {
        event.preventDefault();
      }
      return;
    }
    if (event.repeat || isTyping(event) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key.toLowerCase() === "o") originals.held = true;
  }

  function onWindowKeyup(event: KeyboardEvent) {
    if (event.key.toLowerCase() === "o") originals.held = false;
  }
</script>

<svelte:window
  onkeydown={onWindowKeydown}
  onkeyup={onWindowKeyup}
  onblur={() => (originals.held = false)}
/>

<QueryClientProvider client={queryClient}>
  {@render children()}
</QueryClientProvider>
