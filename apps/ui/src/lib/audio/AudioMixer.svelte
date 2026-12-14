<script lang="ts">
  import { ownsRetryFocus } from "#lib/surfaces/retryFocus.ts";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { audioSettings } from "./settings.svelte.ts";
  import { soundscape } from "./soundscape.svelte.ts";

  let controls: HTMLFieldSetElement;
  let retry = $state<HTMLButtonElement>();

  $effect.pre(() => {
    if (!soundscape.recordingsFailed && ownsRetryFocus(retry)) {
      controls.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    }
  });

  const channels = [
    ["master", "Master"], ["voice", "Speech"], ["music", "Score"], ["sfx", "Effects"],
  ] as const;
</script>

<fieldset bind:this={controls} {@attach feedback("AudioMixer")}>
  <legend class="sr-only">Local sound</legend>
  <div class="head">
    <span aria-hidden="true">Local sound</span>
    <div class="actions">
      <button type="button" aria-pressed={audioSettings.muted} onclick={() => soundscape.toggleMute()}>
        {audioSettings.muted ? "Unmute" : "Mute all"}
      </button>
      <button type="button" aria-pressed={audioSettings.voiceEnabled} onclick={() => soundscape.toggleVoice()}>
        Voices {audioSettings.voiceEnabled ? "on" : "off"}
      </button>
      <button type="button" onclick={() => audioSettings.reset()}>Defaults</button>
    </div>
  </div>
  {#if soundscape.recordingsFailed}
    <div role="alert">
      Score and effects unavailable
      <button bind:this={retry} type="button" aria-disabled={soundscape.retryingRecordings} onclick={() => soundscape.retryRecordings()}>
        {soundscape.retryingRecordings ? "Loading sound…" : "Retry sound"}
      </button>
    </div>
  {/if}
  {#each channels as [key, label] (key)}
    <label>
      {label}
      <input type="range" min="0" max="100" value={Math.round(audioSettings[key] * 100)}
        oninput={(e) => audioSettings.update({ [key]: e.currentTarget.valueAsNumber / 100 })} />
      <span>{Math.round(audioSettings[key] * 100)}%</span>
    </label>
  {/each}
  <label>
    Speed
    <input type="range" min="0.5" max="2" step="0.05" value={audioSettings.voiceRate}
      aria-label="Speech speed" oninput={(e) => audioSettings.update({ voiceRate: e.currentTarget.valueAsNumber })} />
    <span>{audioSettings.voiceRate}×</span>
  </label>
</fieldset>

<style>
  fieldset {
    position: relative; background: var(--surface-chrome); color: var(--ink-primary); padding: var(--space-4);
    font-size: var(--font-size-body); font-variant-numeric: tabular-nums;
  }
  .head, [role=alert] { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); margin-bottom: var(--space-3); }
  .head span { font-weight: 600; white-space: nowrap; }
  .actions { display: flex; gap: var(--space-2); }
  label { display: grid; grid-template-columns: 4rem 1fr 3rem; gap: var(--space-2); align-items: center; }
  label span { text-align: right; }
  input { width: 100%; accent-color: var(--surface-saffron); cursor: pointer; }
  button { white-space: nowrap; cursor: pointer; background: var(--surface-desk); padding: var(--space-1) var(--space-2); }
  button:hover, button[aria-pressed=true] { color: var(--signal-attention); }
</style>
