<script lang="ts">
  import { bindWindowActivity, blockAutofill } from "@stefan.inc/boardgame-engine/browser";
  import { provideCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
  import "./layout.css";

  let { children } = $props();
  const browser = typeof window !== "undefined";

  provideCovers();

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        enabled: browser,
      },
    },
  });

  $effect(() => {
    if (!browser) return;
    const stopActivity = bindWindowActivity();
    const stopAutofill = blockAutofill();
    return () => {
      stopAutofill();
      stopActivity();
    };
  });
</script>

<QueryClientProvider client={queryClient}>
  {@render children()}
</QueryClientProvider>
