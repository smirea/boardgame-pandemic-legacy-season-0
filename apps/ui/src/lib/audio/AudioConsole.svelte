<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import { CAST_ROSTER } from "#lib/characters/cast.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { paintNagraPlate, paperTextureUrl } from "#lib/surfaces/materials.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import type { AudioPeriod, StingerKind } from "./contract.ts";
  import { audioSettings } from "./settings.svelte.ts";
  import { FOLEY_CATALOG, soundscape, STINGER_CATALOG, type FoleyFamily, type FoleyKind } from "./soundscape.svelte.ts";
  import { PERIOD_SCORES } from "./theory.ts";

  let { palette }: { palette: Palette } = $props();

  let nagraCanvas = $state<HTMLCanvasElement | null>(null);
  let reelAngle = $state(0.3);
  let rafId = 0;

  const isReduced = $derived(soundscape.prefersReduced);
  // Hold VU needle static under prefers-reduced-motion without subscribing to meterLevel ticks
  const displayVu = $derived(isReduced ? 0.12 : soundscape.meterLevel);
  const metalFaceUrl = $derived(paperTextureUrl(palette, "reference", { seed: 61 }));

  function drawNagra(vu: number) {
    if (!nagraCanvas) return;
    const painted = paintNagraPlate(palette, reelAngle, vu);
    nagraCanvas.width = painted.width;
    nagraCanvas.height = painted.height;
    const ctx = nagraCanvas.getContext("2d");
    ctx?.drawImage(painted, 0, 0);
  }

  $effect(() => {
    void palette;
    const vu = displayVu;
    void reelAngle;
    drawNagra(vu);
  });

  $effect(() => {
    if (isReduced) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }
    const active = soundscape.playing || soundscape.auditioningCast !== null || soundscape.meterLevel > 0.02;
    if (!active) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }
    let last = performance.now();
    const tick = (now: number) => {
      if (soundscape.prefersReduced) {
        rafId = 0;
        return;
      }
      const dt = Math.min(80, now - last);
      last = now;
      if (soundscape.playing || soundscape.auditioningCast !== null) {
        reelAngle = (reelAngle + dt * 0.0032) % (Math.PI * 2);
      }
      drawNagra(soundscape.meterLevel);
      if (soundscape.playing || soundscape.auditioningCast !== null || soundscape.meterLevel > 0.02) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
  });

  onMount(() => {
    drawNagra(displayVu);
  });

  onDestroy(() => {
    if (rafId) cancelAnimationFrame(rafId);
    soundscape.stopScore();
    soundscape.stopVoice();
  });

  const VOLUME_DETENTS = [0.25, 0.5, 0.75, 1] as const;
  const dialAngle = $derived(soundscape.muted ? -75 : -70 + soundscape.volume * 122);

  const PERIODS: readonly { id: AudioPeriod; label: string }[] = [
    { id: "lobby", label: "Lobby" },
    { id: "prologue", label: "Prologue" },
    { id: "act1-espionage", label: "Act I" },
    { id: "medusa-dawn", label: "MEDUSA Dawn" },
    { id: "act2-paranoia", label: "Act II" },
    { id: "infiltration", label: "Infiltration" },
    { id: "act3-schism", label: "Act III" },
    { id: "december-crisis", label: "December" },
    { id: "confrontation", label: "Confront" },
    { id: "upkeep", label: "Upkeep" },
    { id: "victory", label: "Victory" },
    { id: "defeat", label: "Defeat" },
    { id: "epilogue", label: "Epilogue" },
  ];

  const COUNTS = [0, 1, 2, 3] as const;
  const COVER_STOPS = [10, 2, 1, 0] as const;
  const REPLAY_SPEEDS = [1, 2, 4, 8] as const;

  const FAMILIES = $derived.by(() => {
    const groups = new Map<FoleyFamily, typeof FOLEY_CATALOG[number][]>();
    for (const cue of FOLEY_CATALOG) {
      const list = groups.get(cue.family) ?? [];
      list.push(cue);
      groups.set(cue.family, list);
    }
    return [...groups.entries()];
  });

  const snap = $derived(soundscape.snapshot);
  const score = $derived(PERIOD_SCORES[snap.period]);

  const activeLayerSummary = $derived.by(() => {
    const t = score.texture;
    const layers = [`Bass ${t.bass} · Threat ${snap.threatLevel}`, `Drums ${t.drums}`, `Comp ${t.comp}`, `Lead ${t.leads.join("/")}`];
    if (snap.primedMedusaCities > 0) layers.push(`MEDUSA Drone ×${snap.primedMedusaCities}`);
    if (snap.primedAgentCities > 0) layers.push(`Heartbeat ×${snap.primedAgentCities}`);
    if (snap.minCoverLeft <= 2) layers.push(`Metal Edge (cover ${snap.minCoverLeft})`);
    if (snap.satellitesActive > 0) layers.push(`Radar ×${snap.satellitesActive}`);
    if (snap.escalationActive) layers.push("Escalation Drive");
    if (snap.confrontationDrop) layers.push("Confrontation Near-Silence");
    if (soundscape.voicePlaying || soundscape.auditioningCast || soundscape.ducked) layers.push("Score Ducked");
    if (soundscape.replaySpeed > 1) layers.push(`Replay Hush ${soundscape.replaySpeed}×`);
    return layers.join(" · ");
  });

  const BUS_FADERS = [
    { id: "music", label: "SCORE" },
    { id: "sfx", label: "TABLE" },
    { id: "voice", label: "VOICE" },
  ] as const;

  function triggerStinger(kind: StingerKind) {
    soundscape.playStinger(kind);
  }

  function cycleVolumeDetent() {
    const idx = VOLUME_DETENTS.findIndex((level) => Math.abs(soundscape.volume - level) < 0.08);
    const next = VOLUME_DETENTS[(idx + 1) % VOLUME_DETENTS.length]!;
    soundscape.setVolume(next);
    soundscape.playFoley("radio-click");
  }

  function triggerFoley(id: FoleyKind) {
    soundscape.playFoley(id);
  }
</script>

<DeskSurface {palette}>
  <div
    class="audio-desk"
    {@attach feedback("AudioConsole", () => ({
      playing: soundscape.playing,
      muted: soundscape.muted,
      volume: soundscape.volume,
      mix: soundscape.mix,
      lastFoley: soundscape.lastFoley,
      auditioningCast: soundscape.auditioningCast,
    }))}
  >
    <!-- LEFT: Integrated 1962 Nagra III Field Tape Recorder Deck -->
    <div class="nagra-column">
      <section
        class="nagra-unit"
        style:background-image={`url(${metalFaceUrl})`}
        aria-label="1962 Nagra III field tape recorder"
      >
        <div class="nagra-plate-housing">
          <canvas
            bind:this={nagraCanvas}
            class="nagra-plate"
            aria-label="1962 Nagra III field tape recorder deck with animated reels and VU needle"
          ></canvas>
        </div>

        <div class="deck-recess">
          <div class="mechanical-keys" role="group" aria-label="Nagra III tape transport keys">
            <button
              type="button"
              class="mech-key run"
              aria-pressed={soundscape.playing}
              onclick={() => soundscape.toggleScore()}
            >
              <span class="key-lamp" data-lit={soundscape.playing}></span>
              {soundscape.playing ? "STOP" : "PLAY"}
            </button>
            <button
              type="button"
              class="mech-key"
              aria-pressed={soundscape.muted}
              onclick={() => soundscape.setMuted(!soundscape.muted)}
            >
              {soundscape.muted ? "MUTED" : "MONITOR"}
            </button>
            <InspectSlip {palette} stamp="DUCK" headline="Score Ducking (−12 dB)">
              <p class="slip-text">Lowers score under character voices.</p>
              {#snippet trigger()}
                <button
                  type="button"
                  class="mech-key"
                  aria-pressed={soundscape.ducked || soundscape.auditioningCast !== null}
                  onclick={() => soundscape.setDucked(!soundscape.ducked)}
                >
                  DUCK
                </button>
              {/snippet}
            </InspectSlip>
            <button
              type="button"
              class="mech-key"
              aria-pressed={soundscape.mix.replayHush}
              onclick={() => soundscape.updateMix({ replayHush: !soundscape.mix.replayHush })}
            >
              HUSH
            </button>
          </div>

          <div class="bus-faders" role="group" aria-label="Bus levels">
            {#each BUS_FADERS as bus (bus.id)}
              <label class="bus">
                <span class="plate-engraving">{bus.label}</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={audioSettings[bus.id]}
                  oninput={(e) => audioSettings.update({ [bus.id]: Number(e.currentTarget.value) })}
                />
              </label>
            {/each}
          </div>

          <div class="rotary-gain">
            <button
              type="button"
              class="dial-face"
              aria-label={`Cycle master output gain (${Math.round(soundscape.volume * 100)}%)`}
              onclick={cycleVolumeDetent}
            >
              <span class="dial-knob" style:transform={`rotate(${dialAngle}deg)`}>
                <span class="dial-notch"></span>
              </span>
            </button>
            <div class="gain-col">
              <span class="plate-engraving">OUTPUT GAIN</span>
              <div class="detent-group" role="group" aria-label="Master output volume">
                {#each VOLUME_DETENTS as level (level)}
                  <button
                    type="button"
                    class="detent"
                    aria-pressed={!soundscape.muted && Math.abs(soundscape.volume - level) < 0.08}
                    onclick={() => soundscape.setVolume(level)}
                  >
                    {Math.round(level * 100)}%
                  </button>
                {/each}
              </div>
            </div>
          </div>
        </div>
      </section>

      <PaperSheet {palette} stock="manila-deep" tilt={-0.65} seed={77}>
        <div class="reel-ledger">
          <span class="micro-stamp">REEL LOG · {score.bpm} BPM · D {score.mode.toUpperCase()} · {score.form.map((f) => f.bars.length).reduce((a, b) => a + b, 0)} BARS</span>
          <p class="cue-line">{activeLayerSummary}</p>
          <p class="foley-readout">
            LAST EFFECT: <strong>{soundscape.lastFoley ? FOLEY_CATALOG.find((f) => f.id === soundscape.lastFoley)?.label : "Standby"}</strong>
            {#if soundscape.lastStinger}
              · STINGER: <strong>{STINGER_CATALOG.find((st) => st.id === soundscape.lastStinger)?.label}</strong>
            {/if}
            {#if soundscape.auditioningCast}
              · VOICE TAPE: <strong>{soundscape.auditioningCast.toUpperCase()}</strong>
            {/if}
          </p>
        </div>
      </PaperSheet>
    </div>

    <!-- RIGHT: Period 1962 Field Score Cue Sheet & Tabletop Foley Patch Sheet -->
    <div class="studio-column">
      <PaperSheet {palette} stock="manila" tilt={0.45} seed={41}>
        <section class="cue-sheet" aria-label="Field Score Cue Sheet">
          <header class="sheet-head">
            <span class="micro-stamp">FIELD SCORE MIXER · REEL N4245.4</span>
            <span class="meter-pill">{isReduced ? "VU STATIC" : `VU ${Math.round(displayVu * 100)}%`}</span>
          </header>

          <div class="period-grid" role="group" aria-label="Score period">
            {#each PERIODS as period (period.id)}
              <button
                type="button"
                class="mix-btn"
                aria-pressed={snap.period === period.id}
                onclick={() => soundscape.setPeriod(period.id)}
              >
                {period.label}
              </button>
            {/each}
          </div>

          <div class="mix-grid">
            <div class="mix-cell">
              <span class="cell-label">THREAT LEVEL</span>
              <div class="pill-row">
                {#each [2, 3, 4] as const as level (level)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={snap.threatLevel === level}
                    onclick={() => soundscape.updateSnapshot({ threatLevel: level })}
                  >
                    {level}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">PRIMED AGENT CITIES</span>
              <div class="pill-row">
                {#each COUNTS as count (count)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={snap.primedAgentCities === count}
                    onclick={() => soundscape.updateSnapshot({ primedAgentCities: count })}
                  >
                    {count}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">PRIMED MEDUSA CITIES</span>
              <div class="pill-row">
                {#each COUNTS as count (count)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={snap.primedMedusaCities === count}
                    onclick={() => soundscape.updateSnapshot({ primedMedusaCities: count })}
                  >
                    {count}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">LOWEST COVER LEFT</span>
              <div class="pill-row">
                {#each COVER_STOPS as left (left)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={snap.minCoverLeft === left}
                    onclick={() => soundscape.updateSnapshot({ minCoverLeft: left })}
                  >
                    {left === 10 ? "Safe" : left}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">SATELLITES OVERHEAD</span>
              <div class="pill-row">
                {#each COUNTS as count (count)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={snap.satellitesActive === count}
                    onclick={() => soundscape.updateSnapshot({ satellitesActive: count })}
                  >
                    {count}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">REPLAY SPEED</span>
              <div class="pill-row">
                {#each REPLAY_SPEEDS as speed (speed)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={soundscape.replaySpeed === speed}
                    onclick={() => soundscape.hushForReplay(speed)}
                  >
                    {speed}×
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell wide">
              <span class="cell-label">DRAMATIC FOOTING</span>
              <div class="pill-row">
                <button
                  type="button"
                  class="mix-btn"
                  aria-pressed={snap.inInfiltration}
                  onclick={() => soundscape.updateSnapshot({ inInfiltration: !snap.inInfiltration })}
                >
                  Infiltrating
                </button>
                <button
                  type="button"
                  class="mix-btn"
                  aria-pressed={snap.escalationActive}
                  onclick={() => soundscape.updateSnapshot({ escalationActive: !snap.escalationActive })}
                >
                  Escalation
                </button>
                <button
                  type="button"
                  class="mix-btn"
                  aria-pressed={snap.confrontationDrop}
                  onclick={() => soundscape.updateSnapshot({ confrontationDrop: !snap.confrontationDrop })}
                >
                  Silence Drop
                </button>
              </div>
            </div>
          </div>
        </section>
      </PaperSheet>

      <PaperSheet {palette} stock="manila-deep" tilt={-0.35} seed={93}>
        <section class="foley-patchbay" aria-label="Tabletop Foley Cue Sheet">
          <header class="sheet-head">
            <span class="micro-stamp">TABLETOP FOLEY CUE SHEET</span>
            <span class="micro-stamp">{FOLEY_CATALOG.length} CUES · {STINGER_CATALOG.length} STINGERS</span>
          </header>

          {#each FAMILIES as [family, cues] (family)}
            <div class="foley-family">
              <span class="pad-family">{family} · {cues.length}</span>
              <div class="foley-grid">
                {#each cues as cue (cue.id)}
                  <button
                    type="button"
                    class="foley-pad"
                    aria-pressed={soundscape.lastFoley === cue.id}
                    aria-describedby={`cue-${cue.id}`}
                    onclick={() => triggerFoley(cue.id)}
                  >
                    <strong>{cue.label}</strong>
                    <span id={`cue-${cue.id}`} class="sr-only">{cue.detail}</span>
                  </button>
                {/each}
              </div>
            </div>
          {/each}

          <div class="foley-family">
            <span class="pad-family">stingers · {STINGER_CATALOG.length}</span>
            <div class="foley-grid">
              {#each STINGER_CATALOG as stinger (stinger.id)}
                <button
                  type="button"
                  class="foley-pad stinger"
                  aria-pressed={soundscape.lastStinger === stinger.id}
                  onclick={() => triggerStinger(stinger.id)}
                >
                  <strong>{stinger.label}</strong>
                </button>
              {/each}
            </div>
          </div>

          <div class="voice-bus">
            <span class="cell-label">BRIEFING REEL AUDITION</span>
            <div class="voice-row">
              {#each CAST_ROSTER as member (member.id)}
                <button
                  type="button"
                  class="voice-btn"
                  aria-pressed={soundscape.auditioningCast === member.id}
                  onclick={() => soundscape.auditionVoice(member.id)}
                >
                  {soundscape.auditioningCast === member.id ? "STOP" : "PLAY"} · {member.id.toUpperCase()}
                </button>
              {/each}
            </div>
          </div>
        </section>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .audio-desk {
    display: grid;
    grid-template-columns: 0.94fr 1.24fr;
    gap: var(--space-4);
    align-items: start;
  }

  .nagra-column,
  .studio-column {
    display: grid;
    gap: var(--space-3);
  }

  /* Integrated brushed-steel Nagra III hardware housing resting directly on walnut */
  .nagra-unit {
    padding: var(--space-2);
    background-size: cover;
    border: 3px solid var(--ink-paper);
    outline: 1.5px solid var(--surface-cover-foil);
    outline-offset: -5px;
    box-shadow: var(--shadow-document);
    display: grid;
    gap: var(--space-2);
  }

  .nagra-plate-housing {
    border: 1.5px solid var(--ink-paper);
  }

  .nagra-plate {
    display: block;
    width: 100%;
    height: auto;
  }

  .deck-recess {
    padding: var(--space-2) var(--space-2);
    background: color-mix(in srgb, var(--ink-paper) 78%, transparent);
    border: 1.5px solid var(--surface-cover-foil);
    display: grid;
    gap: var(--space-2);
  }

  .mechanical-keys {
    display: grid;
    grid-template-columns: 1.15fr 1fr 0.9fr 0.9fr;
    gap: var(--space-1);
  }

  .mechanical-keys :global(.inspect-anchor) {
    width: 100%;
  }

  .mech-key {
    width: 100%;
    padding: var(--space-1-5) var(--space-1);
    border: 1.4px solid var(--surface-cover-foil);
    border-bottom: 3px solid var(--ink-paper);
    background: var(--surface-reference-card);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.06em;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    cursor: pointer;
  }

  .mech-key[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
    border-bottom-width: 1.4px;
    color: var(--ink-paper);
    transform: translateY(1px);
  }

  .key-lamp {
    width: 0.46rem;
    height: 0.46rem;
    border-radius: 50%;
    border: 1.2px solid var(--border-strong);
    background: var(--surface-desk);
  }

  .key-lamp[data-lit="true"] {
    background: var(--signal-espionage);
  }

  .rotary-gain {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-2);
    align-items: center;
    padding-top: var(--space-1-5);
    border-top: 1px solid var(--border-subtle);
  }

  .dial-face {
    width: 2.35rem;
    height: 2.35rem;
    padding: 0;
    border-radius: 50%;
    border: 2px solid var(--surface-cover-foil);
    background: var(--ink-paper);
    display: grid;
    place-items: center;
    cursor: pointer;
  }

  .dial-knob {
    display: block;
    width: 1.65rem;
    height: 1.65rem;
    border-radius: 50%;
    border: 1.5px solid var(--signal-attention);
    background: var(--surface-reference-card);
    position: relative;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .dial-notch {
    position: absolute;
    top: var(--space-0-5);
    left: 50%;
    width: var(--space-0-5);
    height: var(--space-2);
    transform: translateX(-50%);
    background: var(--signal-attention);
  }

  .gain-col {
    display: grid;
    gap: var(--space-1);
  }

  .plate-engraving {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--surface-map-margin);
  }

  .detent-group {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-1);
  }

  .detent {
    padding: var(--space-1) var(--space-1);
    border: 1px solid var(--surface-cover-foil);
    background: var(--surface-reference-card);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .detent[aria-pressed="true"] {
    background: var(--surface-manila);
    border-color: var(--surface-manila);
    color: var(--ink-paper);
  }

  .reel-ledger {
    padding: var(--space-2) var(--space-3);
    display: grid;
    gap: var(--space-1);
    color: var(--ink-paper);
  }

  .micro-stamp {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .cue-line {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    line-height: 1.34;
    color: var(--ink-paper);
  }

  .foley-readout {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }

  .cue-sheet,
  .foley-patchbay {
    padding: var(--space-2-5) var(--space-3);
    display: grid;
    gap: var(--space-2);
    color: var(--ink-paper);
  }

  .sheet-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    border-bottom: 1.4px solid var(--border-paper);
    padding-bottom: var(--space-1);
  }

  .meter-pill {
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .mix-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2) var(--space-3);
  }

  .mix-cell {
    display: grid;
    gap: var(--space-1);
  }

  .cell-label {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .pill-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .mix-btn {
    padding: var(--space-1) var(--space-2);
    border: 1.4px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 72%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .mix-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    border-color: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .foley-family {
    display: grid;
    gap: var(--space-0-5);
  }

  .foley-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-1);
  }

  .period-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: var(--space-1);
  }

  .period-grid .mix-btn {
    padding: var(--space-1) var(--space-1);
    font-size: var(--font-size-control);
  }

  .mix-cell.wide {
    grid-column: 1 / -1;
  }

  .bus-faders {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .bus {
    display: grid;
    gap: var(--space-0-5);
  }

  .bus input {
    width: 100%;
    accent-color: var(--signal-attention);
  }

  .sr-only {
    position: absolute;
    width: 0;
    height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .foley-pad.stinger {
    background: var(--surface-manila);
  }

  .foley-pad {
    position: relative;
    width: 100%;
    padding: var(--space-1) var(--space-1-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-0-5);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .foley-pad:hover {
    border-color: var(--signal-espionage-deep);
    transform: translateY(-1px);
  }

  .foley-pad[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
  }

  .pad-family {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-paper-muted);
  }

  .foley-pad strong {
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    line-height: 1.1;
  }

  .voice-bus {
    display: grid;
    gap: var(--space-1);
    padding-top: var(--space-1-5);
    border-top: 1px dashed var(--border-paper);
  }

  .voice-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .voice-btn {
    padding: var(--space-1) var(--space-1-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .voice-btn[aria-pressed="true"] {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .slip-text {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.34;
  }
</style>
