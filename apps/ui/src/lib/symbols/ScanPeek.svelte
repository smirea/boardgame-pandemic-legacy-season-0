<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { centeredTopLayer } from "#lib/surfaces/portal.ts";

  let {
    palette,
    title,
    code,
    scanPath,
    caption,
    open = $bindable(false),
  }: {
    palette: Palette;
    title: string;
    code: string;
    scanPath: string;
    caption?: string;
    open?: boolean;
  } = $props();

  const src = $derived(`/api/scans/${scanPath.replace(/^media\//, "")}`);

  function handleKeydown(event: KeyboardEvent) {
    if (open && event.key === "Escape") {
      event.preventDefault();
      open = false;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="scan-peek" {@attach feedback("ScanPeek", () => ({ title, code, open }))}>
  <button
    type="button"
    class="peek-trigger"
    aria-expanded={open}
    onclick={() => (open = true)}
  >
    <span class="lens-dot" aria-hidden="true"></span>
    <span>Inspect printed original <span class="code-nowrap">({code})</span></span>
  </button>

  {#if open}
    <div
      class="proof-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Printed original scan: ${title}`}
      {@attach centeredTopLayer()}
      {@attach feedback("ScanPeekProof", () => ({ title, code }))}
    >
      <button type="button" class="scrim-hit" aria-label="Dismiss printed original" onclick={() => (open = false)}></button>
      <div class="proof-card">
        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.6}>
          <figure class="proof">
            <div class="proof-top">
              <span class="proof-stamp">PRINTED ARCHIVE · {code}</span>
              <button type="button" class="proof-close" onclick={() => (open = false)}>
                Put away <kbd>Esc</kbd>
              </button>
            </div>
            <div class="photo-mount">
              <img {src} alt={`Original printed scan of ${title} (${code})`} />
            </div>
            {#if caption}
              <figcaption>{caption}</figcaption>
            {/if}
          </figure>
        </PaperSheet>
      </div>
    </div>
  {/if}
</div>

<style>
  .scan-peek {
    display: inline-flex;
    align-items: center;
  }

  .peek-trigger {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1-5) var(--space-2-5);
    border: 1.5px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .code-nowrap {
    white-space: nowrap;
  }

  .peek-trigger:hover {
    border-color: var(--signal-classified-deep);
    background: var(--surface-map-margin);
  }

  .lens-dot {
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 50%;
    border: 1.5px solid currentColor;
  }

  .proof-backdrop {
    position: fixed;
    inset: 0;
    margin: 0;
    padding: var(--space-6);
    border: 0;
    width: 100vw;
    height: 100vh;
    max-width: none;
    max-height: none;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 74%, transparent);
    z-index: var(--z-show);
    animation: proof-fade var(--duration-standard) var(--ease-mechanical);
  }

  .scrim-hit {
    position: fixed;
    inset: 0;
    border: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
  }

  .proof-card {
    position: relative;
    z-index: 1;
    width: fit-content;
    max-width: min(82vw, 56rem);
    animation: proof-lift var(--duration-standard) var(--ease-mechanical);
  }

  .proof {
    margin: 0;
    padding: var(--space-3-5) var(--space-4) var(--space-4);
    display: grid;
    gap: var(--space-2-5);
  }

  .proof-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-5);
  }

  .proof-stamp {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-paper-muted);
  }

  .proof-close {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-2-5);
    border: 1.5px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 70%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    cursor: pointer;
  }

  .proof-close:hover {
    border-color: var(--signal-espionage);
    color: var(--signal-espionage-deep);
  }

  .proof-close kbd {
    padding: 0 var(--space-1);
    border: 1px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
  }

  .photo-mount {
    width: fit-content;
    margin: 0 auto;
    padding: var(--space-1-5);
    background: var(--surface-map-margin);
    border: 1px solid var(--border-paper);
    box-shadow: var(--shadow-slip);
  }

  img {
    display: block;
    width: auto;
    height: auto;
    max-width: min(74vw, 52rem);
    max-height: 70vh;
  }

  figcaption {
    max-width: 44rem;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.42;
    color: var(--ink-paper-muted);
  }

  @keyframes proof-fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes proof-lift {
    from {
      opacity: 0;
      transform: translateY(14px) scale(0.96);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
</style>
