<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { scanForRef } from "#lib/scans.generated.ts";
  import { Scrim, CloseButton } from "@stefan.inc/boardgame-engine/svelte";

  type Props = {
    refId: string | null;
    label?: string;
    onclose: () => void;
  };

  let { refId, label, onclose }: Props = $props();
  let showBack = $state(false);

  const scan = $derived(refId ? scanForRef(refId) : null);

  $effect(() => {
    void refId;
    showBack = false;
  });

  function onKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && refId) {
      onclose();
    }
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if refId && scan}
  <Scrim label={label ?? scan.id} kind="top" onclose={onclose} clickaway>
    <div
      class="scan-frame"
      {@attach feedback(`Original Scan: ${label ?? scan.id}`, () => ({
        id: scan.id,
        code: scan.code,
        side: showBack ? "back" : "front",
      }))}
    >
      <header class="scan-head">
        <div>
          <span class="scan-code">{scan.code ?? scan.id}</span>
          <strong>{label ?? scan.kind.toUpperCase()}</strong>
        </div>
        <div class="scan-controls">
          {#if scan.back}
            <button type="button" class="flip-btn" onclick={() => (showBack = !showBack)}>
              {showBack ? "Show Front" : "Flip Over"}
            </button>
          {/if}
          <CloseButton label="Close original scan" onclick={onclose} />
        </div>
      </header>
      <div class="scan-body">
        <img
          src={showBack && scan.back ? scan.back : scan.front}
          alt={`Original scan of ${label ?? scan.id}`}
          class="scan-img"
        />
      </div>
    </div>
  </Scrim>
{/if}

<style>
  .scan-frame {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 0.75rem;
    max-width: min(90vw, 52rem);
    max-height: 88dvh;
    padding: 1rem;
    background: var(--surface-panel-solid);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    color: var(--ink-primary);
  }

  .scan-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    border-bottom: 1px solid var(--border-subtle);
    padding-bottom: 0.5rem;
  }

  .scan-code {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    color: var(--ink-muted);
    text-transform: uppercase;
  }

  .scan-head strong {
    font-family: var(--font-display);
    font-size: 1.2rem;
    letter-spacing: 0.04em;
  }

  .scan-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .flip-btn {
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-size: 0.8rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .flip-btn:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .scan-body {
    display: grid;
    place-items: center;
    overflow: hidden;
  }

  .scan-img {
    max-width: 100%;
    max-height: calc(88dvh - 6rem);
    object-fit: contain;
    box-shadow: var(--shadow-lifted);
  }
</style>
