<script lang="ts">
  import { bindWindowActivity, blockAutofill, isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { provideCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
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

  $effect(() => {
    if (!browser) return;
    const stopActivity = bindWindowActivity();
    const stopAutofill = blockAutofill();
    return () => {
      stopAutofill();
      stopActivity();
    };
  });

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || isTyping(event)) return;
    if (covers.closeTop()) {
      event.preventDefault();
    }
  }
</script>

<svelte:window onkeydown={onWindowKeydown} />

<QueryClientProvider client={queryClient}>
  {@render children()}
</QueryClientProvider>
