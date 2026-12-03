<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { FoleyId, StingerId } from "#lib/contracts.ts";

  type Props = {
    aliasName: string;
    source: string;
    pipsRemainingBefore: number;
    result: "empty" | "liability" | "burned" | string;
    onSound?: (id: FoleyId, intensity?: number) => void;
    onStinger?: (id: StingerId) => void;
    onDone: () => void;
  };

  let { aliasName, source, pipsRemainingBefore, result, onSound, onStinger, onDone }: Props = $props();

  let rubbed = $state(0);
  let scrubbing = $state(false);
  let revealed = $state(false);
  let stampedBurn = $state(false);

  const isLowCover = $derived(pipsRemainingBefore <= 2);
  const isBurned = $derived(result === "burned" || pipsRemainingBefore <= 1);
  const isLiability = $derived(result === "liability");

  function rub(delta: number) {
    if (revealed) return;
    // Slow down slightly on the last two pips for tactile suspense (CAMPAIGN-BEATS.md)
    const rate = isLowCover ? delta * 0.65 : delta;
    const next = Math.min(1, rubbed + rate);
    if (next - rubbed > 0.06) {
      onSound?.("foil-scratch", isLowCover ? 1 : 0.7);
    }
    rubbed = next;
    if (rubbed >= 0.92) {
      reveal();
    }
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    rubbed = 1;
    if (isBurned) {
      setTimeout(() => {
        stampedBurn = true;
        onSound?.("stamp-slam", 1);
        onStinger?.("alias-burned");
      }, 360);
    }
  }
</script>

<div
  class="scratch-backdrop"
  role="dialog"
  aria-modal="true"
  aria-label={`Scratch Cover for ${aliasName}`}
  {@attach feedback(`Cover Scratch: ${aliasName}`, () => ({ aliasName, source, result, revealed }))}
>
  <section class="scratch-card" class:is-low={isLowCover} class:is-burned={stampedBurn}>
    <header class="scratch-head">
      <span class="eyebrow">COVER COMPROMISED · {source.toUpperCase()}</span>
      <h2>{aliasName}</h2>
      <p class="sub">
        {isLowCover ? "CRITICAL COVER — SCRUB FOIL CAREFULLY" : "Rub metallic silver foil to reveal result"}
      </p>
    </header>

    <div
      class="foil-well"
      role="button"
      tabindex="0"
      aria-label="Scratch cover foil"
      onpointerdown={(e) => {
        scrubbing = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        rub(0.28);
      }}
      onpointermove={() => {
        if (scrubbing) rub(0.08);
      }}
      onpointerup={() => (scrubbing = false)}
      onpointercancel={() => (scrubbing = false)}
      onclick={() => rub(0.35)}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          rub(0.5);
        }
      }}
    >
      <div class="underneath" class:liability={isLiability} class:burned={isBurned}>
        {#if isBurned}
          <strong>COVER BLOWN</strong>
          <span>FINAL PIP EXPOSED</span>
        {:else if isLiability}
          <strong>LIABILITY</strong>
          <span>CHOOSE LIABILITY STICKER</span>
        {:else}
          <strong>CLEAR</strong>
          <span>IDENTITY INTACT</span>
        {/if}
      </div>

      <div class="foil-coat" style:opacity={1 - rubbed} style:clip-path={`inset(0 0 0 ${rubbed * 100}%)`}>
        <span>SCRATCH FOIL</span>
      </div>

      {#if stampedBurn}
        <div class="burn-stamp">ALIAS BURNED</div>
      {/if}
    </div>

    <footer class="scratch-foot">
      {#if revealed}
        <button type="button" class="done-btn" onclick={onDone}>Continue</button>
      {:else}
        <button type="button" class="rub-btn" onclick={() => rub(0.5)}>
          Scratch Foil ({Math.round(rubbed * 100)}%)
        </button>
      {/if}
    </footer>
  </section>
</div>

<style>
  .scratch-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-host);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 80%, transparent);
    backdrop-filter: blur(4px);
    padding: 1.5rem;
  }

  .scratch-card {
    width: min(92vw, 30rem);
    padding: 1.35rem 1.5rem;
    background: var(--surface-security-paper);
    color: var(--ink-paper);
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-document);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
  }

  .scratch-card.is-low {
    border-color: var(--signal-espionage);
  }

  .scratch-head {
    text-align: center;
  }

  .eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  h2 {
    margin: 0.15rem 0 0.2rem;
    font-family: var(--font-display);
    font-size: 1.7rem;
    text-transform: uppercase;
  }

  .sub {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    color: var(--ink-paper-muted);
  }

  .foil-well {
    position: relative;
    width: 17rem;
    height: 7.4rem;
    border: 2px solid var(--ink-paper);
    background: var(--surface-manila);
    overflow: hidden;
    cursor: grab;
    user-select: none;
    touch-action: none;
  }

  .underneath {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    font-family: var(--font-typewriter);
  }

  .underneath strong {
    font-family: var(--font-display);
    font-size: 1.65rem;
    letter-spacing: 0.06em;
  }

  .underneath span {
    font-size: 0.7rem;
    color: var(--ink-paper-muted);
  }

  .underneath.liability {
    background: var(--surface-liability);
    color: var(--ink-liability);
  }

  .underneath.liability span {
    color: var(--ink-liability);
  }

  .underneath.burned {
    color: var(--signal-espionage);
  }

  .foil-coat {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: repeating-linear-gradient(
      -35deg,
      var(--surface-cover-foil),
      var(--surface-cover-foil) 8px,
      color-mix(in srgb, var(--ink-paper) 16%, var(--surface-cover-foil)) 8px,
      color-mix(in srgb, var(--ink-paper) 16%, var(--surface-cover-foil)) 12px
    );
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  .burn-stamp {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--font-display);
    font-size: 2rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--signal-espionage);
    border: 4px solid var(--signal-espionage);
    margin: 0.55rem;
    transform: rotate(-7deg);
    background: color-mix(in srgb, var(--surface-manila) 78%, transparent);
    animation: stamp-impact 240ms var(--ease-mechanical) both;
  }

  @keyframes stamp-impact {
    from {
      transform: scale(1.65) rotate(-14deg);
      opacity: 0;
    }
    to {
      transform: scale(1) rotate(-7deg);
      opacity: 1;
    }
  }

  .done-btn,
  .rub-btn {
    padding: 0.5rem 1.2rem;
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

  .done-btn:hover,
  .rub-btn:hover {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }
</style>
