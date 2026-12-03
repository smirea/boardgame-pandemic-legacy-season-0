<script lang="ts">
  import type { ReadingEntry } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { originals, scanForRef } from "#lib/scans.svelte.ts";

  type Props = {
    reading: ReadingEntry;
    remainingCount: number;
    month: number;
    onnext: () => void;
    onskipAll?: () => void;
    onpeek?: (refId: string, label: string) => void;
  };

  let { reading, remainingCount, month, onnext, onskipAll, onpeek }: Props = $props();
  let peekingBoard = $state(false);

  const scan = $derived(scanForRef(reading.ref));
  const hasScan = $derived(scan !== null);
  const showingOriginal = $derived(originals.held && Boolean(scan));
  const stationery = $derived.by(() => {
    if (reading.ref.includes("76") || reading.ref.includes("11-01") || reading.ref.includes("sealed")) {
      return "sabik";
    }
    if (reading.kind === "debrief") return "debrief";
    return month >= 5 ? "morris" : "cooper";
  });
</script>

{#if peekingBoard}
  <button type="button" class="return-pill" onclick={() => (peekingBoard = false)}>
    Return to Briefing ({reading.title})
  </button>
{:else}
  <Scrim label={reading.title} kind="reveal">
    <article
      class={`dossier-card tone-${stationery}`}
      role="dialog"
      aria-label={reading.title}
      data-original-active={showingOriginal ? "true" : undefined}
      {@attach feedback(`Briefing: ${reading.title}`, () => ({
        ref: reading.ref,
        kind: reading.kind,
        month,
        remainingCount,
      }))}
    >
      <header class="card-head">
        <div>
          <span class="kind-chip">{reading.kind.toUpperCase()} · {reading.ref.toUpperCase()}</span>
          <h2>{reading.title}</h2>
        </div>
        <div class="head-actions">
          {#if hasScan && onpeek}
            <button type="button" class="mini-btn" onclick={() => onpeek(reading.ref, reading.title)}>
              Original Scan
            </button>
          {/if}
          <button type="button" class="mini-btn" onclick={() => (peekingBoard = true)}>
            Peek Board
          </button>
        </div>
      </header>

      <div class="card-text">
        {#if showingOriginal && scan}
          <img
            src={scan.front}
            alt={`Original printed scan: ${reading.title}`}
            class="original-reading-img"
          />
        {:else}
          {#each reading.text.split("\n\n") as para, idx (idx)}
            <p>{para}</p>
          {/each}
        {/if}
      </div>

      <footer class="card-foot">
        {#if remainingCount > 1 && onskipAll}
          <button type="button" class="skip-btn" onclick={onskipAll}>
            File All ({remainingCount})
          </button>
        {:else}
          <span class="foot-note">1962 INTELLIGENCE DISPATCH</span>
        {/if}
        <button type="button" class="continue-btn" onclick={onnext}>
          {remainingCount > 1 ? `Next Dispatch (${remainingCount - 1} left)` : "Acknowledge & File"}
        </button>
      </footer>
    </article>
  </Scrim>
{/if}

<style>
  .dossier-card {
    position: relative;
    z-index: 1;
    width: min(92vw, 42rem);
    max-height: 82dvh;
    display: grid;
    grid-template-rows: auto 1fr auto;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1.5px solid var(--border-paper);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .dossier-card.tone-morris {
    border-top: 4px solid var(--signal-espionage-deep);
  }

  .dossier-card.tone-sabik {
    background: var(--surface-security-paper);
    border-left: 4px solid var(--ink-paper);
  }

  .dossier-card.tone-debrief {
    border-top: 4px solid var(--signal-classified);
  }

  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    padding: 1rem 1.35rem 0.75rem;
    border-bottom: 1.5px solid var(--border-paper);
  }

  .kind-chip {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--signal-classified-deep);
  }

  h2 {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    font-size: 1.55rem;
    line-height: 1.02;
    text-transform: uppercase;
  }

  .head-actions {
    display: flex;
    gap: 0.4rem;
    flex-shrink: 0;
  }

  .mini-btn {
    padding: 0.28rem 0.55rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    cursor: pointer;
  }

  .mini-btn:hover {
    border-color: var(--ink-paper);
  }

  .card-text {
    padding: 1rem 1.35rem;
    overflow-y: auto;
    font-family: var(--font-typewriter);
    font-size: 0.9rem;
    line-height: 1.58;
  }

  .card-text p {
    margin: 0 0 0.8rem;
    white-space: pre-line;
  }

  .card-text p:last-child {
    margin-bottom: 0;
  }

  .card-foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 0.8rem 1.35rem;
    background: var(--surface-manila-deep);
    border-top: 1px solid var(--border-paper);
  }

  .foot-note {
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    color: var(--ink-paper-muted);
    letter-spacing: 0.08em;
  }

  .skip-btn {
    padding: 0.4rem 0.75rem;
    border: 1px solid var(--border-paper);
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    cursor: pointer;
  }

  .continue-btn {
    padding: 0.5rem 1.05rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: 0.98rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .continue-btn:hover {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }

  .return-pill {
    position: fixed;
    top: 4.2rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-show);
    padding: 0.5rem 1.1rem;
    border: 2px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--signal-attention);
    font-family: var(--font-display);
    font-size: 0.98rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    box-shadow: var(--shadow-lifted);
    cursor: pointer;
  }
  .original-reading-img {
    display: block;
    max-width: 100%;
    max-height: 54dvh;
    margin: 0 auto;
    object-fit: contain;
    background: var(--surface-desk);
    border: 1px solid var(--border-strong);
  }
</style>
