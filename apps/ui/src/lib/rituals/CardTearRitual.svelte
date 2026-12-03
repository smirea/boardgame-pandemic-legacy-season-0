<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { FoleyId } from "#lib/contracts.ts";

  type Props = {
    title: string;
    subtitle?: string;
    body?: string;
    mode?: "card" | "deck" | "box";
    actionLabel?: string;
    onSound?: (id: FoleyId, intensity?: number) => void;
    onComplete: () => void;
    onCancel?: () => void;
  };

  let {
    title,
    subtitle = "IRREVERSIBLE LEGACY DESTRUCTION",
    body = "",
    mode = "card",
    actionLabel = "Drag across tear line or hold to destroy",
    onSound,
    onComplete,
    onCancel,
  }: Props = $props();

  let progress = $state(0);
  let dragging = $state(false);
  let torn = $state(false);
  let holdTimer: ReturnType<typeof setInterval> | null = null;
  let trackEl = $state<HTMLDivElement>();

  function advanceTo(next: number) {
    if (torn) return;
    const clamped = Math.max(progress, Math.min(1, next));
    if (clamped - progress > 0.14) {
      onSound?.(mode === "box" ? "box-crush" : "paper-tear", clamped);
    }
    progress = clamped;
    if (progress >= 0.96) {
      finishTear();
    }
  }

  function finishTear() {
    if (torn) return;
    torn = true;
    progress = 1;
    stopHold();
    onSound?.(mode === "box" ? "box-crush" : "paper-tear", 1);
    setTimeout(() => {
      onComplete();
    }, 680);
  }

  function onPointerDown(event: PointerEvent) {
    if (torn || !trackEl) return;
    dragging = true;
    trackEl.setPointerCapture(event.pointerId);
    updateFromPointer(event);
  }

  function onPointerMove(event: PointerEvent) {
    if (!dragging || torn) return;
    updateFromPointer(event);
  }

  function onPointerUp() {
    dragging = false;
  }

  function updateFromPointer(event: PointerEvent) {
    if (!trackEl) return;
    const rect = trackEl.getBoundingClientRect();
    const ratio = (event.clientY - rect.top) / Math.max(1, rect.height);
    advanceTo(ratio);
  }

  function startHold() {
    if (torn || holdTimer) return;
    onSound?.(mode === "box" ? "box-crush" : "paper-tear", 0.4);
    holdTimer = setInterval(() => {
      advanceTo(progress + 0.08);
    }, 55);
  }

  function stopHold() {
    if (holdTimer) {
      clearInterval(holdTimer);
      holdTimer = null;
    }
  }

  const splitOffset = $derived(torn ? 64 : progress * 24);
  const splitRotate = $derived(torn ? 14 : progress * 5.5);
</script>

<div
  class="tear-backdrop"
  role="dialog"
  aria-modal="true"
  aria-label={`Destroy ${title}`}
  {@attach feedback(`Card Tear: ${title}`, () => ({ title, mode, progress, torn }))}
>
  <div class="tear-stage">
    <header class="tear-head">
      <span class="eyebrow">{subtitle}</span>
      <h2>{title}</h2>
      <p class="instruction">{actionLabel}</p>
    </header>

    <div
      class="artifact-wrap"
      class:is-box={mode === "box"}
      class:is-torn={torn}
      bind:this={trackEl}
      onpointerdown={onPointerDown}
      onpointermove={onPointerMove}
      onpointerup={onPointerUp}
      onpointercancel={onPointerUp}
    >
      <!-- Left torn half -->
      <div
        class="half left-half"
        style:transform={`translate(${-splitOffset}px, ${torn ? 22 : progress * 4}px) rotate(${-splitRotate}deg)`}
        style:opacity={torn ? 0.2 : 1}
      >
        <div class="sheet-content">
          <span class="badge">{mode.toUpperCase()}</span>
          <strong>{title}</strong>
          {#if body}<p>{body}</p>{/if}
        </div>
      </div>

      <!-- Right torn half -->
      <div
        class="half right-half"
        style:transform={`translate(${splitOffset}px, ${torn ? 26 : progress * 6}px) rotate(${splitRotate}deg)`}
        style:opacity={torn ? 0.2 : 1}
      >
        <div class="sheet-content">
          <span class="badge">DESTROY</span>
          <strong>{title}</strong>
          {#if body}<p>{body}</p>{/if}
        </div>
      </div>

      <!-- Jagged fiber tear line -->
      <svg class="jagged-line" viewBox="0 0 24 260" preserveAspectRatio="none" aria-hidden="true">
        <polyline
          points="12,0 8,16 15,32 9,48 16,64 10,80 15,96 8,112 16,128 9,144 15,160 10,176 16,192 8,208 15,224 10,240 12,260"
          fill="none"
          stroke="var(--signal-espionage)"
          stroke-width="2.4"
          stroke-dasharray="280"
          stroke-dashoffset={280 * (1 - progress)}
        />
        <line
          x1="12"
          y1="0"
          x2="12"
          y2="260"
          stroke="var(--ink-paper-muted)"
          stroke-width="1.2"
          stroke-dasharray="4 5"
          opacity={torn ? 0 : 0.65}
        />
      </svg>

      {#if !torn}
        <div class="tear-handle" style:top={`${Math.min(92, Math.max(6, progress * 100))}%`}>
          <span>▼ TEAR</span>
        </div>
      {/if}
    </div>

    <footer class="tear-foot">
      {#if onCancel && !torn}
        <button type="button" class="cancel-btn" onclick={onCancel}>Step Back</button>
      {/if}
      <button
        type="button"
        class="hold-btn"
        disabled={torn}
        onpointerdown={startHold}
        onpointerup={stopHold}
        onpointerleave={stopHold}
        onclick={() => advanceTo(progress + 0.34)}
      >
        {torn
          ? "DESTROYED PERMANENTLY"
          : progress > 0
            ? `TEARING (${Math.round(progress * 100)}%)`
            : mode === "box"
              ? "HOLD OR CLICK TO CRUSH & DESTROY"
              : "HOLD OR CLICK TO RIP IN HALF"}
      </button>
    </footer>
  </div>
</div>

<style>
  .tear-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-host);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 82%, transparent);
    backdrop-filter: blur(5px);
    padding: 1.5rem;
  }

  .tear-stage {
    width: min(92vw, 34rem);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.15rem;
    padding: 1.4rem 1.6rem;
    background: var(--surface-panel-solid);
    border: 1.5px solid var(--signal-espionage);
    box-shadow: var(--shadow-document);
    color: var(--ink-primary);
  }

  .tear-head {
    text-align: center;
  }

  .eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--signal-espionage);
  }

  h2 {
    margin: 0.2rem 0 0.25rem;
    font-family: var(--font-display);
    font-size: 1.7rem;
    text-transform: uppercase;
  }

  .instruction {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  .artifact-wrap {
    position: relative;
    width: 19rem;
    height: 15.5rem;
    cursor: ns-resize;
    user-select: none;
    touch-action: none;
  }

  .half {
    position: absolute;
    inset: 0;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1.5px solid var(--border-paper);
    box-shadow: var(--shadow-lifted);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      opacity var(--duration-deliberate) var(--ease-mechanical);
    overflow: hidden;
  }

  .is-box .half {
    background: var(--surface-reference-card);
    color: var(--ink-primary);
    border-color: var(--signal-classified);
  }

  .left-half {
    clip-path: polygon(
      0% 0%,
      50% 0%,
      47% 12%,
      52% 24%,
      48% 37%,
      53% 50%,
      47% 63%,
      52% 76%,
      48% 88%,
      50% 100%,
      0% 100%
    );
  }

  .right-half {
    clip-path: polygon(
      50% 0%,
      100% 0%,
      100% 100%,
      50% 100%,
      48% 88%,
      52% 76%,
      47% 63%,
      53% 50%,
      48% 37%,
      52% 24%,
      47% 12%
    );
  }

  .sheet-content {
    padding: 1rem 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .badge {
    align-self: flex-start;
    padding: 0.12rem 0.4rem;
    border: 1px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    font-weight: 700;
  }

  .sheet-content strong {
    font-family: var(--font-display);
    font-size: 1.25rem;
    text-transform: uppercase;
  }

  .sheet-content p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    line-height: 1.45;
  }

  .jagged-line {
    position: absolute;
    left: calc(50% - 12px);
    top: 0;
    width: 24px;
    height: 100%;
    pointer-events: none;
  }

  .tear-handle {
    position: absolute;
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 0.16rem 0.5rem;
    background: var(--signal-espionage);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    border-radius: 2px;
    pointer-events: none;
    box-shadow: var(--shadow-slip);
  }

  .tear-foot {
    display: flex;
    gap: 0.6rem;
    align-items: center;
  }

  .cancel-btn {
    padding: 0.45rem 0.85rem;
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    cursor: pointer;
  }

  .hold-btn {
    padding: 0.55rem 1.1rem;
    border: 1.5px solid var(--signal-espionage);
    background: var(--signal-espionage);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .hold-btn:disabled {
    opacity: 0.7;
    cursor: default;
  }
</style>
