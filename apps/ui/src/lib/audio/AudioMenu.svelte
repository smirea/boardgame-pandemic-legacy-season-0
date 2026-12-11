<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { AudioPeriod } from "./contract.ts";
  import { audioSettings } from "./settings.svelte.ts";
  import { soundscape } from "./soundscape.svelte.ts";

  type Props = {
    surface?: "desk" | "paper";
  };
  let { surface = "desk" }: Props = $props();

  let open = $state(false);
  let wrap = $state<HTMLElement>();
  let panel = $state<HTMLElement>();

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
    node.style.right = `${Math.max(8, vw - anchor.right)}px`;
    if (anchor.top > window.innerHeight / 2) node.style.bottom = `${window.innerHeight - anchor.top + 8}px`;
    else node.style.top = `${anchor.bottom + 8}px`;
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
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M2.5 6.8h3l4-3.3v11l-4-3.3h-3Z" />
      {#if audioSettings.muted}
        <path d="M12.2 6.5 16 11.5M16 6.5l-3.8 5" />
      {:else}
        <path d="M12.2 6.3a3.6 3.6 0 0 1 0 5.4M14.3 4.3a6.5 6.5 0 0 1 0 9.4" />
      {/if}
    </svg>
    <span>{audioSettings.muted ? "MUTED" : "SOUND"}</span>
  </button>

  {#if open}
    <div
      class="mixer"
      popover="manual"
      role="dialog"
      aria-label="Sound mixer"
      bind:this={panel}
      {@attach hang}
      {@attach feedback("AudioMixer", () => audioSettings.snapshot())}
    >
      <header class="head">
        <span class="title">SOUND DESK</span>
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
        <span class="lamp" data-lit={soundscape.playing && !audioSettings.muted}></span>
        {soundscape.playing ? PERIOD_LABEL[soundscape.period] : "Score idle"}
        {#if soundscape.replaySpeed > 1}· replay hush{/if}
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
    gap: 0.24rem;
    padding: 0.1rem 0.34rem;
    border: 1px solid var(--border-subtle);
    background: transparent;
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical), color var(--duration-fast) var(--ease-mechanical);
  }

  .trigger[data-surface="paper"] {
    border-color: transparent;
    border-bottom: 1.5px solid transparent;
    color: var(--ink-paper);
    padding: 0.05rem 0.22rem;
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

  .trigger svg {
    width: 0.9rem;
    height: 0.9rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .mixer {
    position: fixed;
    inset: auto;
    margin: 0;
    width: 15rem;
    padding: 0.7rem 0.8rem 0.75rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    box-shadow: var(--shadow-lifted);
    display: grid;
    gap: 0.5rem;
    font-family: var(--font-ui);
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding-bottom: 0.3rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .title {
    font-family: var(--font-display);
    font-size: 0.92rem;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .pill,
  .chip {
    padding: 0.16rem 0.5rem;
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .pill[aria-pressed="true"] {
    border-color: var(--signal-danger);
    background: var(--signal-danger-deep);
  }

  .chip[aria-pressed="true"] {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .now {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.36rem;
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-muted);
  }

  .lamp {
    width: 0.42rem;
    height: 0.42rem;
    border-radius: 50%;
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
  }

  .lamp[data-lit="true"] {
    background: var(--signal-positive);
  }

  .fader {
    display: grid;
    grid-template-columns: 3.4rem minmax(0, 1fr) 1.7rem;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.74rem;
  }

  .fader-label {
    color: var(--ink-muted);
  }

  .fader input {
    width: 100%;
    accent-color: var(--signal-attention);
    cursor: pointer;
  }

  .fader input:disabled {
    cursor: not-allowed;
  }

  .fader-value {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-variant-numeric: tabular-nums;
    text-align: right;
    color: var(--ink-muted);
  }

  .row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.35rem;
    padding-top: 0.35rem;
    border-top: 1px solid var(--border-subtle);
  }
</style>
