<script lang="ts">
  import { bindWindowActivity } from "@stefan.inc/boardgame-engine/browser";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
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

  $effect(() => {
    if (!browser) return;
    return bindWindowActivity();
  });
</script>

<QueryClientProvider client={queryClient}>
  {@render children()}
</QueryClientProvider>
