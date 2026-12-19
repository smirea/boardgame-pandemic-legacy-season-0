<script lang="ts">
  import { bindWindowActivity, blockAutofill, isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { CrashScreen } from "@stefan.inc/boardgame-engine/svelte";
  import { QueryClient, QueryClientProvider } from "@tanstack/svelte-query";
  import { onMount } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { startFeedback } from "#lib/feedback.ts";
  import "./layout.css";

  let { children } = $props();
  const browser = typeof window !== "undefined";
  const needsLandscape = new MediaQuery("(pointer: coarse) and (orientation: portrait)");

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
    <!-- Keep the game, current pick and network connection alive across rotation. -->
    <div class="game" inert={needsLandscape.current}>
      {@render children()}
    </div>
    {#if needsLandscape.current}
      <p role="status">Rotate to landscape to play</p>
    {/if}
  </QueryClientProvider>
  {#snippet failed(error)}
    <CrashScreen {error} message="Reload to reopen the game." onreload={() => location.reload()} />
  {/snippet}
</svelte:boundary>

<style>
  .game { display: contents; }
  .game[inert] { visibility: hidden; }
  p {
    position: absolute; inset: 0; display: grid; place-items: center;
    background: var(--surface-desk-wood-grain); color: var(--surface-manila);
    font-size: var(--font-size-display); font-family: var(--font-display); font-weight: 800; line-height: 1.1;
    text-align: center; text-transform: uppercase; padding: var(--space-8);
  }
  :global(.bge-crash pre) { font-size: var(--font-size-label); }
</style>
