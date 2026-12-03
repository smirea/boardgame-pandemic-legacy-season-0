<script lang="ts">
  import { bindWindowActivity, blockAutofill } from "@stefan.inc/boardgame-engine/browser";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
  import { onMount } from "svelte";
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

  onMount(bindWindowActivity);
  onMount(blockAutofill);
  onMount(startFeedback);
</script>

<QueryClientProvider client={queryClient}>
  {@render children()}
</QueryClientProvider>
