<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import { CAST_ROSTER } from "#lib/characters/cast.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { paintNagraPlate, paperTextureUrl } from "#lib/surfaces/materials.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { FOLEY_CATALOG, soundscape, type FoleyKind } from "./soundscape.svelte.ts";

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
  const DIAL_ANGLE_DEG: Record<number, number> = {
    0.25: -52,
    0.5: -18,
    0.75: 18,
    1: 52,
  };
  const dialAngle = $derived(soundscape.muted ? -75 : (DIAL_ANGLE_DEG[soundscape.volume] ?? 18));

  const MEDUSA_STOPS = [
    { label: "0%", value: 0 },
    { label: "35%", value: 0.35 },
    { label: "70%", value: 0.7 },
    { label: "100%", value: 1 },
  ] as const;

  const activeLayerSummary = $derived.by(() => {
    const layers = [`Upright Bass · Threat ${soundscape.mix.threatLevel}`];
    if (soundscape.mix.decemberCrisis) layers.push("December Clockwork");
    else if (soundscape.mix.infiltration) layers.push("Stealth Pizzicato");
    else layers.push("Cool Brushes + Vibes");
    if (soundscape.mix.medusaIntensity > 0) layers.push(`MEDUSA Drone ${Math.round(soundscape.mix.medusaIntensity * 100)}%`);
    if (soundscape.mix.primedCities > 0) layers.push(`Primed Hum ×${soundscape.mix.primedCities}`);
    if (soundscape.mix.confrontationDrop) layers.push("Confrontation Near-Silence");
    if (soundscape.auditioningCast || soundscape.ducked) layers.push("Score Ducked −12 dB");
    if (soundscape.mix.replayHush) layers.push("Replay Hush");
    return layers.join(" · ");
  });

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
            <InspectSlip {palette} stamp="VOICE PRIORITY" headline="Score Ducking (−12 dB)">
              <p class="slip-text">
                Drops the espionage score beneath Coop, Morris, Sabik, and Debrief Narrator voice tapes so lines stay crisp.
              </p>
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

          <div class="rotary-gain">
            <InspectSlip {palette} stamp="ROTARY DIAL" headline="Step Output Gain">
              <p class="slip-text">Click the brass Nagra III rotary knob to cycle master gain detents (25%, 50%, 75%, 100%).</p>
              {#snippet trigger()}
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
              {/snippet}
            </InspectSlip>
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
          <span class="micro-stamp">REEL LOG · 112 BPM · D MINOR</span>
          <p class="cue-line">{activeLayerSummary}</p>
          <p class="foley-readout">
            LAST EFFECT: <strong>{soundscape.lastFoley ? FOLEY_CATALOG.find((f) => f.id === soundscape.lastFoley)?.label : "Standby"}</strong>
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

          <div class="mix-grid">
            <div class="mix-cell">
              <span class="cell-label">THREAT LEVEL</span>
              <div class="pill-row">
                {#each [2, 3, 4] as const as level (level)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={soundscape.mix.threatLevel === level}
                    onclick={() => soundscape.updateMix({ threatLevel: level })}
                  >
                    {level}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">PRIMED CITIES</span>
              <div class="pill-row">
                {#each [0, 1, 2, 3] as const as count (count)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={soundscape.mix.primedCities === count}
                    onclick={() => soundscape.updateMix({ primedCities: count })}
                  >
                    {count}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">MEDUSA ERA DRONE</span>
              <div class="pill-row">
                {#each MEDUSA_STOPS as stop (stop.label)}
                  <button
                    type="button"
                    class="mix-btn"
                    aria-pressed={Math.abs(soundscape.mix.medusaIntensity - stop.value) < 0.08}
                    onclick={() => soundscape.updateMix({ medusaIntensity: stop.value })}
                  >
                    {stop.label}
                  </button>
                {/each}
              </div>
            </div>

            <div class="mix-cell">
              <span class="cell-label">DRAMATIC FOOTING</span>
              <div class="pill-row">
                <button
                  type="button"
                  class="mix-btn"
                  aria-pressed={soundscape.mix.infiltration}
                  onclick={() => soundscape.updateMix({ infiltration: !soundscape.mix.infiltration })}
                >
                  Infiltration
                </button>
                <button
                  type="button"
                  class="mix-btn"
                  aria-pressed={soundscape.mix.decemberCrisis}
                  onclick={() => soundscape.updateMix({ decemberCrisis: !soundscape.mix.decemberCrisis })}
                >
                  December
                </button>
                <button
                  type="button"
                  class="mix-btn"
                  aria-pressed={soundscape.mix.confrontationDrop}
                  onclick={() => soundscape.updateMix({ confrontationDrop: !soundscape.mix.confrontationDrop })}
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
            <span class="micro-stamp">DESK · PAPER · RADIO</span>
          </header>

          <div class="foley-grid">
            {#each FOLEY_CATALOG as cue (cue.id)}
              <InspectSlip {palette} stamp={cue.family.toUpperCase()} headline={cue.label}>
                <p class="slip-text">{cue.detail}</p>
                {#snippet trigger()}
                  <button
                    type="button"
                    class="foley-pad"
                    aria-pressed={soundscape.lastFoley === cue.id}
                    onclick={() => triggerFoley(cue.id)}
                  >
                    <span class="pad-family">{cue.family}</span>
                    <strong>{cue.label}</strong>
                  </button>
                {/snippet}
              </InspectSlip>
            {/each}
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
    gap: 1.05rem;
    align-items: start;
  }

  .nagra-column,
  .studio-column {
    display: grid;
    gap: 0.72rem;
  }

  /* Integrated brushed-steel Nagra III hardware housing resting directly on walnut */
  .nagra-unit {
    padding: 0.56rem;
    background-size: cover;
    border: 3px solid var(--ink-paper);
    outline: 1.5px solid var(--surface-cover-foil);
    outline-offset: -5px;
    box-shadow: var(--shadow-document);
    display: grid;
    gap: 0.48rem;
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
    padding: 0.44rem 0.48rem;
    background: color-mix(in srgb, var(--ink-paper) 78%, transparent);
    border: 1.5px solid var(--surface-cover-foil);
    display: grid;
    gap: 0.46rem;
  }

  .mechanical-keys {
    display: grid;
    grid-template-columns: 1.15fr 1fr 0.9fr 0.9fr;
    gap: 0.3rem;
  }

  .mechanical-keys :global(.inspect-anchor) {
    width: 100%;
  }

  .mech-key {
    width: 100%;
    padding: 0.34rem 0.3rem;
    border: 1.4px solid var(--surface-cover-foil);
    border-bottom: 3px solid var(--ink-paper);
    background: var(--surface-reference-card);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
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
    gap: 0.56rem;
    align-items: center;
    padding-top: 0.34rem;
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
    top: 2px;
    left: 50%;
    width: 2px;
    height: 7px;
    margin-left: -1px;
    background: var(--signal-attention);
  }

  .gain-col {
    display: grid;
    gap: 0.2rem;
  }

  .plate-engraving {
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--surface-map-margin);
  }

  .detent-group {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.24rem;
  }

  .detent {
    padding: 0.2rem 0.26rem;
    border: 1px solid var(--surface-cover-foil);
    background: var(--surface-reference-card);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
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
    padding: 0.56rem 0.74rem;
    display: grid;
    gap: 0.26rem;
    color: var(--ink-paper);
  }

  .micro-stamp {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .cue-line {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    line-height: 1.34;
    color: var(--ink-paper);
  }

  .foley-readout {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    color: var(--ink-paper-muted);
  }

  .cue-sheet,
  .foley-patchbay {
    padding: 0.62rem 0.78rem;
    display: grid;
    gap: 0.5rem;
    color: var(--ink-paper);
  }

  .sheet-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    border-bottom: 1.4px solid var(--border-paper);
    padding-bottom: 0.26rem;
  }

  .meter-pill {
    padding: 0.08rem 0.42rem;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .mix-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.46rem 0.7rem;
  }

  .mix-cell {
    display: grid;
    gap: 0.2rem;
  }

  .cell-label {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .pill-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.24rem;
  }

  .mix-btn {
    padding: 0.2rem 0.48rem;
    border: 1.4px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 72%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .mix-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    border-color: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .foley-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.34rem;
  }

  .foley-grid :global(.inspect-anchor) {
    width: 100%;
  }

  .foley-pad {
    width: 100%;
    padding: 0.32rem 0.4rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    gap: 0.08rem;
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
    font-size: 0.56rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-paper-muted);
  }

  .foley-pad strong {
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    line-height: 1.1;
  }

  .voice-bus {
    display: grid;
    gap: 0.26rem;
    padding-top: 0.32rem;
    border-top: 1px dashed var(--border-paper);
  }

  .voice-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.34rem;
  }

  .voice-btn {
    padding: 0.3rem 0.38rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.74rem;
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
    font-size: 0.78rem;
    line-height: 1.34;
  }
</style>
