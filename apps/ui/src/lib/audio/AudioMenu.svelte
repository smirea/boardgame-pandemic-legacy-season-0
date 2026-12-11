<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import type { AudioPeriod } from "./contract.ts";
  import { audioSettings } from "./settings.svelte.ts";
  import { pxToRem, spacePx } from "#lib/design/tokens.ts";
  import { soundscape } from "./soundscape.svelte.ts";

  type Props = {
    surface?: "desk" | "paper";
    palette?: Palette | null;
  };
  let { surface = "desk", palette: propPalette = null }: Props = $props();

  let open = $state(false);
  let wrap = $state<HTMLElement>();
  let panel = $state<HTMLElement>();
  let localPalette = $state.raw<Palette | null>(null);
  const palette = $derived(propPalette ?? localPalette);

  onMount(() => {
    if (!propPalette) localPalette = readPalette();
  });

  const PERIOD_LABEL: Record<AudioPeriod, string> = {
    lobby: "Briefing room",
    prologue: "Prologue",
    "act1-espionage": "Field work",
    "medusa-dawn": "MEDUSA dawn",
    "act2-paranoia": "Paranoia",
    infiltration: "Infiltration",
    "act3-schism": "Schism",
    "december-crisis": "December",
    confrontation: "Confrontation",
    upkeep: "Upkeep",
    victory: "Victory",
    defeat: "Defeat",
    epilogue: "Epilogue",
  };

  type Fader = { id: "master" | "music" | "sfx" | "voice"; label: string };
  const FADERS: readonly Fader[] = [
    { id: "master", label: "Master" },
    { id: "music", label: "Score" },
    { id: "sfx", label: "Table" },
    { id: "voice", label: "Voices" },
  ];

  function setFader(id: Fader["id"], value: number) {
    audioSettings.update({ [id]: value });
  }

  function close() {
    open = false;
  }

  function onWindowPointer(event: PointerEvent) {
    if (!open || !wrap || !panel) return;
    const target = event.target as Node;
    if (!wrap.contains(target) && !panel.contains(target)) close();
  }

  function onKey(event: KeyboardEvent) {
    if (open && event.key === "Escape") close();
  }

  // The HUD sits under the table's covers, so the mixer hangs in the top layer beside its button,
  // opening upward when the button sits in the lower half of the screen.
  function hang(node: HTMLElement) {
    const anchor = wrap!.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const gap = spacePx("2");
    node.style.right = pxToRem(Math.max(gap, vw - anchor.right));
    if (anchor.top > window.innerHeight / 2) node.style.bottom = pxToRem(window.innerHeight - anchor.top + gap);
    else node.style.top = pxToRem(anchor.bottom + gap);
    node.showPopover();
    return () => {
      if (node.matches(":popover-open")) node.hidePopover();
    };
  }
</script>

<svelte:window onpointerdown={onWindowPointer} onkeydown={onKey} />

<div
  class="audio-menu"
  bind:this={wrap}
  {@attach feedback("AudioMenu", () => ({ open, muted: audioSettings.muted }))}
>
  <button
    type="button"
    class="trigger"
    data-surface={surface}
    data-testid="audio-menu-trigger"
    aria-expanded={open}
    aria-label={audioSettings.muted ? "Sound muted, open mixer" : "Open sound mixer"}
    onclick={() => {
      open = !open;
      soundscape.playFoley("radio-click");
    }}
  >
    <span class="lamp" data-lit={!audioSettings.muted && soundscape.playing} data-muted={audioSettings.muted} aria-hidden="true"></span>
    <span>{audioSettings.muted ? "MUTED" : "SOUND"}</span>
  </button>

  {#if open && palette}
    <div
      class="mixer-host"
      popover="manual"
      role="dialog"
      aria-label="Sound mixer"
      bind:this={panel}
      {@attach hang}
      {@attach feedback("AudioMixer", () => audioSettings.snapshot())}
    >
      <PaperSheet {palette} stock="manila" elevated tilt={0.3} seed={71}>
        <div class="mixer">
          <header class="head">
            <span class="title">NAGRA SOUND DESK</span>
            <button
              type="button"
              class="pill"
              aria-pressed={audioSettings.muted}
              onclick={() => audioSettings.toggleMute()}
            >
              {audioSettings.muted ? "Unmute" : "Mute all"}
            </button>
          </header>

          <p class="now">
            <span class="lamp" data-lit={soundscape.playing && !audioSettings.muted} data-muted={audioSettings.muted}></span>
            <span>
              {soundscape.playing ? PERIOD_LABEL[soundscape.period] : "Score idle"}
              {#if soundscape.replaySpeed > 1} · replay hush{/if}
            </span>
          </p>

          {#each FADERS as fader (fader.id)}
            <label class="fader">
              <span class="fader-label">{fader.label}</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={audioSettings[fader.id]}
                disabled={audioSettings.muted}
                oninput={(e) => setFader(fader.id, Number(e.currentTarget.value))}
              />
              <span class="fader-value">{Math.round(audioSettings[fader.id] * 100)}</span>
            </label>
          {/each}

          <div class="row">
            <button
              type="button"
              class="chip"
              aria-pressed={audioSettings.voiceEnabled}
              onclick={() => soundscape.toggleVoice()}
            >
              Voices {audioSettings.voiceEnabled ? "on" : "off"}
            </button>
            <button
              type="button"
              class="chip"
              aria-pressed={soundscape.playing}
              onclick={() => soundscape.toggleScore()}
            >
              Score {soundscape.playing ? "on" : "off"}
            </button>
          </div>
        </div>
      </PaperSheet>
    </div>
  {/if}
</div>

<style>
  .audio-menu {
    position: relative;
    display: inline-flex;
  }

  .trigger {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-0-5) var(--space-1-5);
    border: 1px solid var(--border-subtle);
    background: transparent;
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .trigger[data-surface="paper"] {
    border-color: transparent;
    border-bottom: 1.5px solid transparent;
    color: var(--ink-paper);
    padding: var(--space-0-5) var(--space-1);
  }

  .trigger[data-surface="paper"]:hover,
  .trigger[data-surface="paper"][aria-expanded="true"] {
    color: var(--signal-espionage-deep);
    border-bottom-color: var(--signal-espionage-deep);
  }

  .trigger:hover,
  .trigger[aria-expanded="true"] {
    border-color: var(--signal-attention);
  }

  .mixer-host {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    width: 17.5rem;
  }

  .mixer-host:not(:popover-open) {
    display: none;
  }

  .mixer {
    padding: var(--space-3) var(--space-3-5) var(--space-3-5);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-2);
    font-family: var(--font-ui);
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding-bottom: var(--space-1-5);
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .title {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.06em;
    color: var(--ink-paper);
  }

  .pill,
  .chip {
    padding: var(--space-1) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.03em;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .pill[aria-pressed="true"] {
    border-color: var(--signal-espionage-deep);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .chip[aria-pressed="true"] {
    border-color: var(--surface-passport-allied);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
  }

  .now {
    margin: 0;
    display: flex;
    align-items: center;
    gap: var(--space-1-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .lamp {
    width: 0.48rem;
    height: 0.48rem;
    border-radius: 50%;
    border: 1.2px solid color-mix(in srgb, currentColor 55%, transparent);
    background: transparent;
    flex-shrink: 0;
  }

  .lamp[data-lit="true"] {
    background: var(--signal-positive);
    border-color: var(--signal-positive);
  }

  .lamp[data-muted="true"] {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }

  .fader {
    display: grid;
    grid-template-columns: 3.7rem minmax(0, 1fr) 2rem;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--font-size-body);
    font-weight: 600;
  }

  .fader-label {
    color: var(--ink-paper);
  }

  .fader input {
    width: 100%;
    accent-color: var(--surface-passport-allied);
    cursor: pointer;
  }

  .fader input:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  .fader-value {
    text-align: right;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink-paper-muted);
  }

  .row {
    display: flex;
    gap: var(--space-2);
    padding-top: var(--space-1-5);
    border-top: 1px solid color-mix(in srgb, var(--ink-paper) 18%, transparent);
  }

  .chip {
    flex: 1;
  }
</style>
