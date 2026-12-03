<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { propArt } from "#lib/assets/index.ts";
  import type { FoleyId } from "#lib/contracts.ts";

  type Props = {
    onSound?: (id: FoleyId, intensity?: number) => void;
    onChoose: (choice: "open" | "blow-up" | "ignore") => void;
  };

  let { onSound, onChoose }: Props = $props();
  let knocked = $state(false);

  $effect(() => {
    if (!knocked) {
      knocked = true;
      onSound?.("briefcase-knock", 1);
    }
  });
</script>

<div
  class="briefcase-backdrop"
  role="dialog"
  aria-modal="true"
  aria-label="Door 14 — New Zealand Briefcase"
  {@attach feedback("New Zealand Briefcase (Door 14)", () => ({ knocked }))}
>
  <section class="briefcase-card">
    <header>
      <span class="eyebrow">UNANNOUNCED KNOCK AT THE DOOR · DOOR 14</span>
      <h2>THE NEW ZEALAND BRIEFCASE</h2>
    </header>

    <div class="case-visual">
      <img
        src={propArt("nz-briefcase").src}
        alt="Black leather briefcase with New Zealand flag scarf"
      />
      <div class="case-fallback">
        <span class="nz-tag">NZ // UNMARKED COURIER</span>
        <p>
          A heavy black leather briefcase sits outside the safehouse door. Nobody saw who left it.
          The brass clasps are unlocked.
        </p>
      </div>
    </div>

    <div class="choice-row">
      <button
        type="button"
        class="btn-open"
        onclick={() => {
          onSound?.("briefcase-clasp", 1);
          onChoose("open");
        }}
      >
        <strong>Open the Briefcase</strong>
        <small>Pop the clasps (Door 19)</small>
      </button>

      <button
        type="button"
        class="btn-blow"
        onclick={() => {
          onSound?.("box-crush", 1);
          onChoose("blow-up");
        }}
      >
        <strong>Blow It Up</strong>
        <small>Controlled detonation (Door 24)</small>
      </button>

      <button type="button" class="btn-ignore" onclick={() => onChoose("ignore")}>
        <strong>Leave It Outside</strong>
        <small>Decide later from the Game Box</small>
      </button>
    </div>
  </section>
</div>

<style>
  .briefcase-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-host);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 82%, transparent);
    backdrop-filter: blur(5px);
    padding: 1.5rem;
  }

  .briefcase-card {
    width: min(94vw, 44rem);
    padding: 1.4rem 1.65rem;
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    border: 2px solid var(--signal-classified);
    box-shadow: var(--shadow-document);
    display: grid;
    gap: 1rem;
  }

  .eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--signal-classified);
  }

  h2 {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    font-size: 1.85rem;
    text-transform: uppercase;
  }

  .case-visual {
    position: relative;
    min-height: 13.5rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-strong);
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .case-visual img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.74;
  }

  .case-fallback {
    position: relative;
    z-index: 1;
    width: 100%;
    padding: 0.9rem 1.25rem;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--surface-desk) 92%, transparent) 0%,
      color-mix(in srgb, var(--surface-desk) 62%, transparent) 72%,
      transparent 100%
    );
    text-align: center;
  }

  .nz-tag {
    display: inline-block;
    padding: 0.18rem 0.55rem;
    border: 1px solid var(--signal-attention);
    color: var(--signal-attention);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    margin-bottom: 0.5rem;
  }

  .case-fallback p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
    line-height: 1.5;
  }

  .choice-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.65rem;
  }

  .choice-row button {
    padding: 0.75rem 0.85rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    cursor: pointer;
  }

  .choice-row strong {
    font-family: var(--font-display);
    font-size: 1.05rem;
    text-transform: uppercase;
  }

  .choice-row small {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-muted);
  }

  .btn-open:hover {
    border-color: var(--signal-positive);
  }

  .btn-blow:hover {
    border-color: var(--signal-espionage);
  }

  .btn-ignore:hover {
    border-color: var(--signal-attention);
  }
</style>
