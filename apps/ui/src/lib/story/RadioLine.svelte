<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { cubicOut } from "svelte/easing";
  import { fly } from "svelte/transition";
  import type { RadioBark } from "../contracts.ts";
  import { CAST, portraitForSpeaker } from "./cast.ts";
  import { voicePlayer } from "./voice.svelte.ts";

  type Props = {
    bark: RadioBark;
    /** Show Sabik's unmasked portrait on November+ Sabik-branch dispatches. */
    unmaskedSabik?: boolean;
    /** Optional dismiss handler; if omitted, the bar stays completely click-through. */
    ondismiss?: () => void;
  };

  let { bark, unmaskedSabik = true, ondismiss }: Props = $props();

  let failedSrc = $state<string | null>(null);

  const speaker = $derived(CAST[bark.speaker]);
  const portraitSrc = $derived(portraitForSpeaker(bark.speaker, unmaskedSabik));
  const showPortrait = $derived(Boolean(portraitSrc && failedSrc !== portraitSrc));
  const isSpeaking = $derived(voicePlayer.speaking && voicePlayer.playingId === bark.id);
</script>

<aside
  class="radio-dispatch"
  style:--accent={`var(${speaker.accentToken})`}
  role="status"
  aria-live="polite"
  data-testid="radio-line"
  data-bark={bark.id}
  data-speaker={bark.speaker}
  {@attach feedback(`Radio Line: ${speaker.callsign}`, () => ({ barkId: bark.id, speaker: bark.speaker }))}
  in:fly={{ x: 18, duration: 220, easing: cubicOut }}
  out:fly={{ x: 14, duration: 200, easing: cubicOut }}
>
  <div class="thumb">
    {#if showPortrait && portraitSrc}
      <img
        src={portraitSrc}
        alt=""
        aria-hidden="true"
        onerror={() => {
          failedSrc = portraitSrc;
        }}
      />
    {:else}
      <span class="mono" aria-hidden="true">{speaker.monogram}</span>
    {/if}
  </div>

  <div class="copy">
    <div class="meta">
      <svg class="wave-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M3.2 4.2a6 6 0 0 0 0 7.6M12.8 4.2a6 6 0 0 1 0 7.6M5.6 6a3 3 0 0 0 0 4M10.4 6a3 3 0 0 1 0 4"
        />
        <circle cx="8" cy="8" r="1.2" />
      </svg>
      <span class="callsign">{speaker.callsign}</span>
      {#if isSpeaking}
        <span class="signal-bars" aria-hidden="true" data-ambient-animation>
          <i></i><i></i><i></i>
        </span>
      {/if}
    </div>
    <p class="dispatch-text">{bark.text}</p>
  </div>

  {#if ondismiss}
    <button
      type="button"
      class="dismiss-btn"
      data-tip="Dismiss Dispatch"
      onclick={ondismiss}
      aria-label="Dismiss radio dispatch"
    >
      ×
    </button>
  {/if}
</aside>

<style>
  .radio-dispatch {
    position: fixed;
    right: var(--radio-right, 1.25rem);
    bottom: var(--radio-bottom, 1.25rem);
    z-index: var(--z-show);
    display: flex;
    align-items: center;
    gap: 0.7rem;
    width: min(26rem, calc(100vw - 2rem));
    padding: 0.55rem 0.8rem 0.6rem 0.6rem;
    background: var(--surface-panel);
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    border-left: 4px solid var(--accent);
    box-shadow: var(--shadow-slip);
    pointer-events: none;
  }

  .thumb {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .thumb img {
    display: block;
    width: 2.75rem;
    height: 2.75rem;
    max-width: 100%;
    max-height: 100%;
    object-fit: cover;
    object-position: center 20%;
  }

  .mono {
    font-family: var(--font-display);
    font-size: 0.95rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--accent);
  }

  .copy {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.16rem;
    min-width: 0;
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 0.38rem;
  }

  .wave-icon {
    width: 0.88rem;
    height: 0.88rem;
    flex: none;
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.3;
    stroke-linecap: round;
  }

  .wave-icon circle {
    fill: var(--accent);
    stroke: none;
  }

  .callsign {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--accent);
  }

  .signal-bars {
    margin-left: auto;
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 0.68rem;
  }

  .signal-bars i {
    display: block;
    width: 2px;
    height: 100%;
    background: var(--accent);
    transform-origin: bottom;
    animation: shortwave 540ms var(--ease-mechanical) infinite alternate;
  }

  .signal-bars i:nth-child(2) {
    animation-delay: 140ms;
  }

  .signal-bars i:nth-child(3) {
    animation-delay: 280ms;
  }

  @keyframes shortwave {
    from {
      transform: scaleY(0.3);
    }
    to {
      transform: scaleY(1);
    }
  }

  .dispatch-text {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
    line-height: 1.36;
    color: var(--ink-primary);
  }

  .dismiss-btn {
    position: relative;
    pointer-events: auto;
    flex: none;
    align-self: flex-start;
    padding: 0.08rem 0.36rem;
    border: 1px solid var(--border-subtle);
    background: transparent;
    color: var(--ink-muted);
    font-size: 0.9rem;
    line-height: 1;
    cursor: pointer;
    transition:
      color var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .dismiss-btn::after {
    content: attr(data-tip);
    position: absolute;
    bottom: calc(100% + 0.38rem);
    right: 0;
    z-index: var(--z-tooltip);
    padding: 0.22rem 0.45rem;
    background: var(--surface-panel-solid);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-slip);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: 0.66rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  .dismiss-btn:hover::after,
  .dismiss-btn:focus-visible::after {
    opacity: 1;
  }

  .dismiss-btn:hover {
    color: var(--ink-primary);
    border-color: var(--border-strong);
  }
</style>
