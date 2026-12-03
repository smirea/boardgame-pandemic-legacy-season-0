<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { audioSettings, type VolumeChannel } from "./settings.svelte.ts";

  let open = $state(false);
  let root = $state<HTMLElement | null>(null);

  const CHANNELS: { id: VolumeChannel; label: string }[] = [
    { id: "master", label: "Master" },
    { id: "music", label: "Score" },
    { id: "sfx", label: "Foley" },
    { id: "voice", label: "Voice" },
  ];

  function onWindowPointer(event: PointerEvent) {
    if (open && root && !root.contains(event.target as Node)) open = false;
  }

  function onKey(event: KeyboardEvent) {
    if (open && event.key === "Escape") open = false;
  }
</script>

<svelte:window onpointerdown={onWindowPointer} onkeydown={onKey} />

<div
  class="audio-menu"
  bind:this={root}
  {@attach feedback("Audio Menu", () => ({
    muted: audioSettings.muted,
    master: audioSettings.master,
    music: audioSettings.music,
    sfx: audioSettings.sfx,
    voice: audioSettings.voice,
  }))}
>
  <button
    type="button"
    class="toggle"
    aria-label={audioSettings.muted ? "Sound off" : "Sound on"}
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      {#if audioSettings.muted}
        <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" fill="none" />
      {:else}
        <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.6" fill="none" />
      {/if}
    </svg>
  </button>

  {#if open}
    <div class="panel" role="dialog" aria-label="Audio">
      <header>
        <span class="title">AUDIO // DESK</span>
        <button type="button" class="mute" class:active={audioSettings.muted} onclick={() => audioSettings.toggleMute()}>
          {audioSettings.muted ? "Muted" : "Live"}
        </button>
      </header>
      {#each CHANNELS as channel (channel.id)}
        <label class="row">
          <span>{channel.label}</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={audioSettings[channel.id]}
            disabled={audioSettings.muted && channel.id !== "master"}
            oninput={(event) => audioSettings.set(channel.id, Number(event.currentTarget.value))}
          />
          <output>{Math.round(audioSettings[channel.id] * 100)}</output>
        </label>
      {/each}
    </div>
  {/if}
</div>

<style>
  .audio-menu {
    position: relative;
    display: inline-flex;
    font-family: var(--font-ui);
    color: var(--ink-primary);
  }

  .toggle {
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border: 1px solid var(--border-subtle);
    border-radius: 0.4rem;
    background: var(--surface-chrome);
    color: var(--ink-primary);
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  .toggle:hover,
  .toggle[aria-expanded="true"] {
    border-color: var(--border-strong);
  }

  .toggle svg {
    width: 1.2rem;
    height: 1.2rem;
  }

  .panel {
    position: absolute;
    top: calc(100% + 0.5rem);
    right: 0;
    z-index: var(--z-menu);
    display: grid;
    gap: 0.55rem;
    min-width: 15rem;
    padding: 0.75rem 0.85rem;
    border: 1px solid var(--border-strong);
    border-radius: 0.5rem;
    background: var(--surface-panel);
    box-shadow: var(--shadow-lifted);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .title {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    color: var(--ink-muted);
  }

  .mute {
    padding: 0.15rem 0.6rem;
    border: 1px solid var(--border-subtle);
    border-radius: 0.3rem;
    background: transparent;
    color: var(--signal-positive);
    font-family: var(--font-display);
    font-size: 0.8rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .mute.active {
    color: var(--signal-espionage);
    border-color: var(--signal-espionage-deep);
  }

  .row {
    display: grid;
    grid-template-columns: 3.5rem 1fr 2rem;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.82rem;
  }

  .row input {
    width: 100%;
    accent-color: var(--surface-manila);
  }

  .row output {
    font-family: var(--font-typewriter);
    font-size: 0.75rem;
    color: var(--ink-muted);
    text-align: right;
  }
</style>
