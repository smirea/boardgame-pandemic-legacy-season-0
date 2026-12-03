<script lang="ts">
  import type { DoorId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { FoleyId } from "#lib/contracts.ts";
  import { originals, scanForDoor } from "#lib/scans.svelte.ts";

  type Props = {
    doorCode: DoorId;
    title: string;
    body: string;
    onSound?: (id: FoleyId, intensity?: number) => void;
    onComplete: () => void;
  };

  let { doorCode, title, body, onSound, onComplete }: Props = $props();

  let peel = $state(0);
  let opened = $state(false);
  const originalScan = $derived(scanForDoor(doorCode));
  const showingOriginal = $derived(originals.held && Boolean(originalScan));

  function pull(amount: number) {
    if (opened) return;
    peel = Math.min(1, peel + amount);
    onSound?.("door-peel", peel);
    if (peel >= 0.95) {
      opened = true;
    }
  }
</script>

<div
  class="door-backdrop"
  role="dialog"
  aria-modal="true"
  aria-label={`Dossier Door ${doorCode}`}
  data-original-active={showingOriginal ? "true" : undefined}
  {@attach feedback(`Dossier Door ${doorCode}`, () => ({ doorCode, title, opened }))}
>
  <section class="dossier-flap-card">
    <header>
      <span class="eyebrow">PERFORATED DOSSIER FOLIO · DOOR {doorCode}</span>
      <h2>{opened ? title : `PEEL BACK DOOR ${doorCode}`}</h2>
    </header>

    <div
      class="door-window"
      role="button"
      tabindex="0"
      onclick={() => pull(0.5)}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pull(0.5);
        }
      }}
    >
      {#if showingOriginal && originalScan}
        <img
          src={originalScan.front}
          alt={`Original scan of Dossier Door ${doorCode}`}
          class="original-door-img"
        />
      {:else}
        <div class="revealed-interior">
          <strong>{title}</strong>
          <p>{body}</p>
        </div>

        <div
          class="perforated-flap"
          style:transform={`perspective(800px) rotateY(${-peel * 125}deg)`}
          style:opacity={opened ? 0 : 1}
        >
          <span class="door-stamp">{doorCode}</span>
          <span class="pull-tab">PULL TAB ▸</span>
        </div>
      {/if}
    </div>

    <footer>
      {#if opened}
        <button type="button" class="done-btn" onclick={onComplete}>File Into Dossier</button>
      {:else}
        <button type="button" class="pull-btn" onclick={() => pull(0.55)}>
          Peel Perforation ({Math.round(peel * 100)}%)
        </button>
      {/if}
    </footer>
  </section>
</div>

<style>
  .door-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-host);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 78%, transparent);
    backdrop-filter: blur(4px);
    padding: 1.5rem;
  }

  .dossier-flap-card {
    width: min(92vw, 34rem);
    padding: 1.35rem 1.5rem;
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-document);
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--signal-classified-deep);
  }

  h2 {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    font-size: 1.6rem;
    text-transform: uppercase;
  }

  .door-window {
    position: relative;
    min-height: 12rem;
    border: 2px dashed var(--ink-paper);
    background: var(--surface-security-paper);
    cursor: pointer;
    overflow: hidden;
  }

  .revealed-interior {
    padding: 1.15rem;
    display: grid;
    gap: 0.45rem;
  }

  .revealed-interior strong {
    font-family: var(--font-display);
    font-size: 1.25rem;
    text-transform: uppercase;
  }

  .revealed-interior p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    line-height: 1.5;
    white-space: pre-line;
  }

  .perforated-flap {
    position: absolute;
    inset: 0;
    transform-origin: left center;
    background: var(--surface-manila);
    border-right: 3px dotted var(--ink-paper);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.4rem 1.6rem;
    transition:
      transform var(--duration-deliberate) var(--ease-mechanical),
      opacity var(--duration-standard) var(--ease-mechanical);
  }

  .door-stamp {
    font-family: var(--font-display);
    font-size: 3.4rem;
    font-weight: 800;
    color: var(--signal-classified-deep);
  }

  .pull-tab {
    padding: 0.35rem 0.7rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-manila-deep);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
  }

  footer {
    display: flex;
    justify-content: flex-end;
  }

  .pull-btn,
  .done-btn {
    padding: 0.5rem 1.1rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }
  .original-door-img {
    display: block;
    width: 100%;
    max-height: 18rem;
    object-fit: contain;
    background: var(--surface-desk);
  }
</style>
