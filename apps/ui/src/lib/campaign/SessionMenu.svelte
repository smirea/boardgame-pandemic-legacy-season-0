<script lang="ts">
  import { downloadJson } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { describePhase } from "#lib/session/saves.ts";
  import type { GameSession } from "#lib/session/session.svelte.ts";

  let { session, onclose, onexit }: {
    session: GameSession;
    onclose: () => void;
    onexit: () => void;
  } = $props();
  const controls = [
    ["master", "Master", (value: number) => soundscape.setMaster(value)],
    ["music", "Music", (value: number) => soundscape.setMusic(value)],
    ["sfx", "Objects", (value: number) => soundscape.setSfx(value)],
    ["voice", "Voice", (value: number) => soundscape.setVoice(value)],
  ] as const;
  let status = $state("");

  async function save() {
    try {
      await session.flush();
      status = "Saved to this browser";
    } catch (error) {
      status = String(error);
    }
  }
</script>

<Scrim label="Table menu" kind="top" {onclose} clickaway rise>
  <article {@attach feedback("SessionMenu")}>
    <h1>{session.roomTitle}</h1>
    {#if session.room}<p>{session.locked ? "Private room" : "Room"} · {session.room} · {session.status}</p>{/if}
    {#if session.view}<p>{describePhase(session.view)}</p>{/if}
    <div>
      {#each controls as [key, label, update] (key)}
        <label>{label}
          <input type="range" autocomplete="off" min="0" max="1" step="0.05" value={soundscape.settings[key]}
            oninput={(event) => update(event.currentTarget.valueAsNumber)} />
        </label>
      {/each}
      <button type="button" aria-pressed={soundscape.muted} onclick={() => soundscape.toggleMute()}>{soundscape.muted ? "Unmute" : "Mute all"}</button>
      <button type="button" aria-pressed={!soundscape.settings.voiceEnabled} onclick={() => soundscape.toggleVoice()}>{soundscape.settings.voiceEnabled ? "Silence dialogue" : "Enable dialogue"}</button>
    </div>
    {#if session.mode !== "join"}
      <div>
        <button type="button" onclick={save}>Save now</button>
        <button type="button" onclick={() => downloadJson(session.roomTitle + ".json", session.exportSave())}>Download backup</button>
      </div>
    {/if}
    {#if status}<p role="status">{status}</p>{/if}
    <div>
      <button type="button" onclick={onexit}>{session.mode === "join" ? "Leave room" : "Save and leave"}</button>
      <button type="button" class="resume" onclick={onclose}>Back to table →</button>
    </div>
  </article>
</Scrim>

<style>
  article { width: 29rem; padding: var(--space-8); background: var(--surface-desk); color: var(--ink-primary); box-shadow: var(--shadow-document); }
  h1 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; text-transform: uppercase; overflow-wrap: anywhere; }
  p { margin-bottom: var(--space-1); }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin-top: var(--space-5); border-top: 1px solid var(--border-strong); padding-top: var(--space-5); }
  label { display: grid; grid-column: 1 / -1; grid-template-columns: 6rem 1fr; }
  input { width: 100%; accent-color: var(--surface-saffron); }
  button { cursor: pointer; padding: var(--space-2); background: var(--surface-chrome); }
  .resume, button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  .resume:hover { background: var(--signal-attention); }
</style>
