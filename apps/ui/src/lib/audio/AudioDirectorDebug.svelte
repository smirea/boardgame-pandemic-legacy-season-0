<script lang="ts">
  import { onMount } from "svelte";
  import type { AudioDirectorState, CampaignAct, SpeakerId } from "../contracts.ts";
  import { STEMS } from "./arranger.ts";
  import { idleDirectorState } from "./director.ts";
  import { bindAudioUnlock } from "./engine.ts";
  import { FOLEY_IDS } from "./foley.ts";
  import { playFoley, playStinger } from "./gameAudio.svelte.ts";
  import { filmScore, type ScoreTelemetry } from "./score.ts";
  import { audioSettings } from "./settings.svelte.ts";
  import { STINGER_IDS } from "./stingers.ts";
  import { noteName } from "./theory.ts";

  const ACTS: { id: CampaignAct; label: string; month: number }[] = [
    { id: "act1-espionage", label: "I · Espionage (Pro–Feb)", month: 1 },
    { id: "act2-medusa", label: "II · MEDUSA (Mar–Apr)", month: 3 },
    { id: "act2-morris", label: "II · Morris (May–Aug)", month: 5 },
    { id: "act3-pearl", label: "III · PEARL (Sep–Nov)", month: 9 },
    { id: "act3-finale", label: "III · Finale (Dec)", month: 12 },
  ];

  const SPEAKERS: (SpeakerId | null)[] = [null, "cooper", "morris", "sabik", "narrator"];

  type Toggle = "inGame" | "medusaActive" | "infiltrationActive" | "escalationActive" | "coverCritical" | "dramaticSilence" | "voiceDucking";
  const TOGGLES: { id: Toggle; label: string }[] = [
    { id: "inGame", label: "In game" },
    { id: "medusaActive", label: "MEDUSA" },
    { id: "infiltrationActive", label: "Infiltration" },
    { id: "escalationActive", label: "Escalation" },
    { id: "coverCritical", label: "Cover ≤ 2" },
    { id: "dramaticSilence", label: "Near-silence" },
    { id: "voiceDucking", label: "Voice duck" },
  ];

  let director = $state<AudioDirectorState>({ ...idleDirectorState(1), inGame: true, tension: 0.15 });
  let telemetry = $state<ScoreTelemetry | null>(null);

  function push(patch: Partial<AudioDirectorState>) {
    director = { ...director, ...patch };
    director.threatPhase = director.escalationActive;
    director.finaleMode = director.month === 12;
    filmScore.update({ ...director });
  }

  function selectAct(id: CampaignAct) {
    const act = ACTS.find((a) => a.id === id)!;
    push({ act: id, month: act.month, medusaActive: act.month >= 3 });
  }

  onMount(() => {
    bindAudioUnlock();
    filmScore.start();
    filmScore.update({ ...director });
    let frame = 0;
    const loop = () => {
      telemetry = filmScore.getTelemetry();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  });

  const meterWidth = (value: number) => `${Math.round(Math.min(1, value) * 100)}%`;
</script>

<section class="workbench" aria-label="Score director workbench">
  <header>
    <h2>SCORE DIRECTOR</h2>
    <span class="status" class:live={telemetry?.running}>
      {telemetry?.running ? "ON AIR" : audioSettings.muted ? "MUTED — unmute from the audio menu" : "STANDBY — click anywhere to unlock audio"}
    </span>
  </header>

  <div class="grid">
    <fieldset>
      <legend>Act & tension</legend>
      <label class="field">
        <span>Act</span>
        <select value={director.act} onchange={(e) => selectAct(e.currentTarget.value as CampaignAct)}>
          {#each ACTS as act (act.id)}
            <option value={act.id}>{act.label}</option>
          {/each}
        </select>
      </label>
      <label class="field">
        <span>Branch</span>
        <select value={director.branch} onchange={(e) => push({ branch: e.currentTarget.value as "cia" | "sabik" })}>
          <option value="cia">CIA</option>
          <option value="sabik">Sabik</option>
        </select>
      </label>
      <label class="field">
        <span>Tension {director.tension.toFixed(2)}</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={director.tension}
          oninput={(e) => push({ tension: Number(e.currentTarget.value) })}
        />
      </label>
    </fieldset>

    <fieldset>
      <legend>Modes</legend>
      <div class="chips">
        {#each TOGGLES as toggle (toggle.id)}
          <button
            type="button"
            class="chip"
            class:on={director[toggle.id]}
            aria-pressed={director[toggle.id]}
            onclick={() => push({ [toggle.id]: !director[toggle.id] })}
          >
            {toggle.label}
          </button>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>Leitmotif</legend>
      <div class="chips">
        {#each SPEAKERS as speaker (speaker ?? "none")}
          <button
            type="button"
            class="chip"
            class:on={director.storySpeaker === speaker}
            aria-pressed={director.storySpeaker === speaker}
            onclick={() => push({ storySpeaker: speaker })}
          >
            {speaker ?? "Act theme"}
          </button>
        {/each}
      </div>
    </fieldset>

    <fieldset class="readout">
      <legend>Bar</legend>
      {#if telemetry?.bar}
        <dl>
          <dt>Groove</dt><dd>{telemetry.bar.groove}</dd>
          <dt>Tempo</dt><dd>{telemetry.bar.tempo} bpm · {telemetry.bar.meter}/4</dd>
          <dt>Key</dt><dd>{noteName(telemetry.bar.key)} minor</dd>
          <dt>Chord</dt><dd>{telemetry.bar.chord}</dd>
          <dt>Motif</dt><dd>{telemetry.bar.motif ?? "—"}</dd>
          <dt>Position</dt><dd>phrase {telemetry.bar.phrase} · bar {telemetry.bar.barInPhrase + 1} · beat {Math.floor(telemetry.bar.beat) + 1}</dd>
          <dt>Notes</dt><dd>{telemetry.notesPerBar} this bar · {telemetry.queued} queued</dd>
        </dl>
      {:else}
        <p class="muted">No bar scheduled yet.</p>
      {/if}
    </fieldset>

    <fieldset class="meters">
      <legend>Stems</legend>
      {#each STEMS as stem (stem)}
        {@const s = telemetry?.stems[stem]}
        <div class="meter">
          <span>{stem}</span>
          <div class="track">
            <div class="gain" style:width={meterWidth(s?.gain ?? 0)}></div>
            <div class="rms" style:width={meterWidth((s?.rms ?? 0) * 4)}></div>
            <div class="target" style:left={meterWidth(s?.target ?? 0)}></div>
          </div>
        </div>
      {/each}
    </fieldset>

    <fieldset>
      <legend>Stingers</legend>
      <div class="pad">
        {#each STINGER_IDS as id (id)}
          <button type="button" class="pad-key stinger" onclick={() => playStinger(id)}>{id}</button>
        {/each}
      </div>
    </fieldset>

    <fieldset class="wide">
      <legend>Foley</legend>
      <div class="pad">
        {#each FOLEY_IDS as id (id)}
          <button type="button" class="pad-key" onclick={() => playFoley(id)}>{id}</button>
        {/each}
      </div>
    </fieldset>
  </div>
</section>

<style>
  .workbench {
    display: grid;
    gap: 1rem;
    padding: 1.25rem;
    border: 1px solid var(--border-subtle);
    border-radius: 0.6rem;
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-ui);
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.4rem;
    letter-spacing: 0.08em;
  }

  .status {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  .status.live {
    color: var(--signal-espionage);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    gap: 0.85rem;
  }

  fieldset {
    display: grid;
    align-content: start;
    gap: 0.6rem;
    margin: 0;
    padding: 0.75rem;
    border: 1px solid var(--border-subtle);
    border-radius: 0.45rem;
    background: var(--wash-subtle);
  }

  fieldset.wide {
    grid-column: 1 / -1;
  }

  legend {
    padding: 0 0.35rem;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .field {
    display: grid;
    gap: 0.25rem;
    font-size: 0.82rem;
  }

  select,
  input[type="range"] {
    width: 100%;
    accent-color: var(--surface-manila);
  }

  select {
    padding: 0.3rem;
    border: 1px solid var(--border-subtle);
    border-radius: 0.3rem;
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font: inherit;
  }

  .chips,
  .pad {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .chip,
  .pad-key {
    padding: 0.3rem 0.6rem;
    border: 1px solid var(--border-subtle);
    border-radius: 0.3rem;
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.75rem;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .chip:hover,
  .pad-key:hover {
    border-color: var(--border-strong);
  }

  .chip.on {
    border-color: var(--signal-classified);
    background: var(--signal-classified-deep);
  }

  .pad-key.stinger {
    border-color: var(--signal-espionage-deep);
  }

  .pad-key:active {
    background: var(--signal-espionage-deep);
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.2rem 0.75rem;
    margin: 0;
    font-size: 0.8rem;
  }

  dt {
    color: var(--ink-muted);
  }

  dd {
    margin: 0;
    font-family: var(--font-typewriter);
  }

  .muted {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.8rem;
  }

  .meter {
    display: grid;
    grid-template-columns: 5rem 1fr;
    align-items: center;
    gap: 0.5rem;
    font-family: var(--font-typewriter);
    font-size: 0.75rem;
  }

  .track {
    position: relative;
    height: 0.7rem;
    border: 1px solid var(--border-subtle);
    border-radius: 0.2rem;
    background: var(--surface-desk);
    overflow: hidden;
  }

  .gain,
  .rms {
    position: absolute;
    inset: 0 auto 0 0;
  }

  .gain {
    background: var(--surface-blueprint-deep);
  }

  .rms {
    background: var(--signal-positive);
    opacity: 0.8;
  }

  .target {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--signal-attention);
  }
</style>
