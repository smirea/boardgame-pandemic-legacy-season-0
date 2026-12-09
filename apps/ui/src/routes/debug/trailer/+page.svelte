<script lang="ts">
  import { page } from "$app/state";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { isEditableTarget } from "#lib/debug/keys.ts";
  import { TrailerAudioPlayer } from "#lib/trailer/audioScore.ts";
  import { evaluateTrailerFrame } from "#lib/trailer/director.ts";
  import {
    getMilestoneTelemetry,
    shotAt,
    TRAILER_DURATION_MS,
    TRAILER_FPS,
    TRAILER_SHOTS,
    TRAILER_TOTAL_FRAMES,
  } from "#lib/trailer/storyboard.ts";
  import TrailerStage from "#lib/trailer/TrailerStage.svelte";

  const captureMode = $derived(page.url.searchParams.get("capture") === "1");
  const initialMs = $derived(Number(page.url.searchParams.get("t") ?? 0) || 0);

  let timeMs = $state(0);
  let playing = $state(false);
  let muted = $state(false);
  let stageReady = $state(false);

  $effect(() => {
    if (initialMs > 0 && timeMs === 0) timeMs = Math.min(TRAILER_DURATION_MS, initialMs);
  });

  const audio = new TrailerAudioPlayer();
  let rafId = 0;
  let playOriginWall = 0;
  let playOriginMs = 0;

  function stopPlayback() {
    playing = false;
    audio.stop();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  async function startPlayback(fromMs = timeMs) {
    const startAt = fromMs >= TRAILER_DURATION_MS - 40 ? 0 : fromMs;
    timeMs = startAt;
    playing = true;
    playOriginMs = startAt;
    playOriginWall = performance.now();
    if (!captureMode) {
      audio.setMuted(muted);
      await audio.playFrom(startAt);
      playOriginWall = performance.now();
    }
    const tickFrame = (now: number) => {
      if (!playing) return;
      const next = playOriginMs + (now - playOriginWall);
      if (next >= TRAILER_DURATION_MS) {
        timeMs = TRAILER_DURATION_MS;
        stopPlayback();
        return;
      }
      timeMs = next;
      rafId = requestAnimationFrame(tickFrame);
    };
    rafId = requestAnimationFrame(tickFrame);
  }

  function togglePlay() {
    if (playing) stopPlayback();
    else void startPlayback(timeMs);
  }

  function seekTo(ms: number) {
    const clamped = Math.max(0, Math.min(TRAILER_DURATION_MS, ms));
    timeMs = clamped;
    if (playing) {
      void startPlayback(clamped);
    }
  }

  function toggleMute() {
    muted = !muted;
    audio.setMuted(muted);
  }

  function jumpShot(delta: -1 | 1) {
    const current = shotAt(timeMs);
    const nextIdx = Math.max(0, Math.min(TRAILER_SHOTS.length - 1, current.index - 1 + delta));
    seekTo(TRAILER_SHOTS[nextIdx]!.startMs + 20);
  }

  function stepFrame(delta: -1 | 1) {
    stopPlayback();
    seekTo(timeMs + delta * (1000 / TRAILER_FPS));
  }

  function handleKeydown(event: KeyboardEvent) {
    if (captureMode || event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (event.key === " ") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      void startPlayback(0);
    } else if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      toggleMute();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      jumpShot(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      jumpShot(1);
    } else if (event.key === ",") {
      event.preventDefault();
      stepFrame(-1);
    } else if (event.key === ".") {
      event.preventDefault();
      stepFrame(1);
    }
  }

  onDestroy(() => {
    stopPlayback();
    audio.dispose();
  });

  const activeShot = $derived(shotAt(timeMs));
  const frameState = $derived(evaluateTrailerFrame(timeMs));
  const telemetry = $derived(getMilestoneTelemetry(activeShot.milestone));
  const currentFrameIndex = $derived(Math.min(TRAILER_TOTAL_FRAMES - 1, Math.floor((timeMs / 1000) * TRAILER_FPS)));

  const fmtTime = (ms: number) => {
    const sec = Math.floor(ms / 1000);
    const centis = Math.floor((ms % 1000) / 10);
    return `00:${String(sec).padStart(2, "0")}.${String(centis).padStart(2, "0")}`;
  };
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
  <title>Launch Trailer Director — Season 0 /debug</title>
</svelte:head>

{#if captureMode}
  <TrailerStage {timeMs} captureMode={true} onseek={(ms) => (timeMs = ms)} onreadychange={(r) => (stageReady = r)} />
{:else}
  <main class="page" {@attach feedback("TrailerWorkbench", () => ({ shot: activeShot.id, timeMs: Math.round(timeMs), playing }))}>
    <BenchHeader
      slug="trailer"
      compact
      lede="28-second blockbuster launch trailer composed live from the 3D Situation Room desk, real @repo/game milestones, 3D vehicle morphs, pyrotechnic incident & MEDUSA explosions, passports, cast dossiers, cards, PEARL blueprint, and procedural 48 kHz 1962 espionage score."
    />

    <section class="monitor-shell">
      <div class="stage-frame">
        <TrailerStage {timeMs} onseek={(ms) => seekTo(ms)} onreadychange={(r) => (stageReady = r)} />
      </div>

      <div class="transport">
        <div class="transport-buttons">
          <button type="button" class="btn primary" disabled={!stageReady} onclick={togglePlay}>
            {playing ? "Pause" : timeMs >= TRAILER_DURATION_MS - 40 ? "Replay" : "Play Trailer"}
          </button>
          <button type="button" class="btn" disabled={!stageReady} onclick={() => void startPlayback(0)}>Restart</button>
          <button type="button" class="btn" onclick={() => jumpShot(-1)}>Prev Shot</button>
          <button type="button" class="btn" onclick={() => jumpShot(1)}>Next Shot</button>
          <button type="button" class="btn" onclick={() => stepFrame(-1)}>-1f</button>
          <button type="button" class="btn" onclick={() => stepFrame(1)}>+1f</button>
          <button type="button" class="btn" aria-pressed={muted} onclick={toggleMute}>
            {muted ? "Unmute Score" : "Mute Score"}
          </button>
          <a class="btn link-btn" href="/debug/trailer?capture=1" target="_blank" rel="noreferrer">
            Full-Bleed Cinema ↗
          </a>
        </div>

        <div class="timecode">
          <span class="shot-pill">{activeShot.code} · {activeShot.title}</span>
          <span class="digits">{fmtTime(timeMs)} / {fmtTime(TRAILER_DURATION_MS)}</span>
          <span class="digits muted">FRAME {String(currentFrameIndex).padStart(3, "0")} / {TRAILER_TOTAL_FRAMES}</span>
        </div>

        <!-- Interactive 10-shot timeline scrubber -->
        <div class="timeline-wrap">
          <input
            class="scrubber"
            type="range"
            min="0"
            max={TRAILER_DURATION_MS}
            step="10"
            aria-label="Trailer timeline scrubber"
            value={timeMs}
            oninput={(e) => seekTo(Number(e.currentTarget.value))}
          />
          <div class="shot-bar">
            {#each TRAILER_SHOTS as shot (shot.id)}
              {@const widthPct = ((shot.endMs - shot.startMs) / TRAILER_DURATION_MS) * 100}
              <button
                type="button"
                class="shot-segment"
                class:active={shot.id === activeShot.id}
                style:width={`${widthPct}%`}
                onclick={() => seekTo(shot.startMs + 25)}
              >
                <span>{String(shot.index).padStart(2, "0")}</span>
              </button>
            {/each}
          </div>
        </div>
      </div>
    </section>

    <!-- Live Director's Monitor & @repo/game Telemetry -->
    <section class="monitor-meta">
      <div class="meta-card">
        <h2>Active Engine State (`@repo/game`)</h2>
        <dl class="telemetry-grid">
          <div><dt>Milestone</dt><dd>{telemetry.milestone}</dd></div>
          <div><dt>Month</dt><dd>{telemetry.monthLabel}</dd></div>
          <div><dt>Threat Rate</dt><dd>{telemetry.threatRate}</dd></div>
          <div><dt>Enemy Agents</dt><dd>{telemetry.agentsOnBoard}</dd></div>
          <div><dt>MEDUSA Cubes</dt><dd>{telemetry.cubesOnBoard}</dd></div>
          <div><dt>Passports</dt><dd>{telemetry.passportsCount}</dd></div>
          <div><dt>Active Surface</dt><dd>{frameState.activeStage}</dd></div>
          <div><dt>Active Blasts</dt><dd>{frameState.explosions.length}</dd></div>
        </dl>
      </div>

      <div class="meta-card">
        <h2>Director's Beat Notes & Export</h2>
        <p class="beat-note"><strong>Camera:</strong> {activeShot.cameraNote}</p>
        <p class="beat-note"><strong>Action:</strong> {activeShot.actionSummary}</p>
        <p class="beat-note"><strong>Score & Foley:</strong> {activeShot.audioNote}</p>
        <p class="export-cmd">Export 1080p MP4: <code>./scripts/export-trailer.ts</code> (or <code>bun run trailer:export</code>)</p>
      </div>
    </section>

    <!-- Full 10-Shot Blockbuster Storyboard Cards -->
    <section class="storyboard-section">
      <h2>Blockbuster Storyboard (10 Shots · 28.0 Seconds)</h2>
      <div class="storyboard-grid">
        {#each TRAILER_SHOTS as shot (shot.id)}
          <button
            type="button"
            class="shot-card"
            class:active={shot.id === activeShot.id}
            onclick={() => seekTo(shot.startMs + 40)}
          >
            <div class="shot-card-top">
              <span class="shot-code">{shot.code}</span>
              <span class="shot-range">{(shot.startMs / 1000).toFixed(1)}s–{(shot.endMs / 1000).toFixed(1)}s</span>
            </div>
            <strong>{shot.title}</strong>
            <span class="shot-surface">{shot.surface}</span>
            <p>{shot.actionSummary}</p>
          </button>
        {/each}
      </div>
    </section>
  </main>
{/if}

<style>
  .page {
    padding: 1.25rem 1.75rem 2.5rem;
    display: grid;
    gap: 1.25rem;
    max-width: 1220px;
  }

  .monitor-shell {
    display: grid;
    gap: 0.8rem;
  }

  .stage-frame {
    width: 100%;
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .transport {
    display: grid;
    gap: 0.7rem;
    padding: 0.9rem 1rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
  }

  .transport-buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }

  .btn {
    padding: 0.42rem 0.78rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    cursor: pointer;
    text-decoration: none;
  }

  .btn:hover:not(:disabled) {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .btn.primary {
    background: var(--signal-espionage);
    border-color: var(--signal-espionage);
    color: var(--surface-manila);
  }

  .btn.primary:hover:not(:disabled) {
    background: var(--signal-classified);
    border-color: var(--signal-classified);
    color: var(--ink-paper);
  }

  .btn[aria-pressed="true"] {
    border-color: var(--signal-warning);
    color: var(--signal-warning);
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .link-btn {
    margin-left: auto;
  }

  .timecode {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
  }

  .shot-pill {
    color: var(--signal-attention);
    font-weight: 700;
  }

  .digits {
    font-variant-numeric: tabular-nums;
    color: var(--ink-primary);
  }

  .digits.muted {
    color: var(--ink-muted);
  }

  .timeline-wrap {
    display: grid;
    gap: 0.35rem;
  }

  .scrubber {
    width: 100%;
    accent-color: var(--signal-espionage);
    cursor: pointer;
  }

  .shot-bar {
    display: flex;
    width: 100%;
    gap: 2px;
  }

  .shot-segment {
    padding: 0.24rem 0;
    border: 1px solid var(--border-subtle);
    background: var(--surface-desk);
    color: var(--ink-muted);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    cursor: pointer;
  }

  .shot-segment:hover {
    border-color: var(--signal-attention);
    color: var(--ink-primary);
  }

  .shot-segment.active {
    background: color-mix(in srgb, var(--signal-espionage) 28%, var(--surface-desk));
    border-color: var(--signal-espionage);
    color: var(--surface-manila);
  }

  .monitor-meta {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }

  .meta-card {
    padding: 0.95rem 1.05rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    display: grid;
    gap: 0.55rem;
    align-content: start;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .telemetry-grid {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.55rem;
  }

  .telemetry-grid div {
    padding: 0.4rem 0.5rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-subtle);
  }

  dt {
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  dd {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 700;
    color: var(--ink-primary);
  }

  .beat-note {
    margin: 0;
    font-size: 0.86rem;
    line-height: 1.4;
    color: var(--ink-muted);
  }

  .beat-note strong {
    color: var(--ink-primary);
  }

  .export-cmd {
    margin: 0.25rem 0 0;
    padding: 0.45rem 0.6rem;
    background: var(--surface-desk);
    border-left: 3px solid var(--signal-classified);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    color: var(--surface-manila);
  }

  .storyboard-section {
    display: grid;
    gap: 0.75rem;
  }

  .storyboard-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }

  .shot-card {
    text-align: left;
    padding: 0.75rem 0.85rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    color: var(--ink-primary);
    display: grid;
    gap: 0.3rem;
    cursor: pointer;
  }

  .shot-card:hover {
    border-color: var(--border-strong);
  }

  .shot-card.active {
    border-color: var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 9%, var(--surface-chrome));
  }

  .shot-card-top {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
  }

  .shot-code {
    font-weight: 700;
    color: var(--signal-classified);
  }

  .shot-range {
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .shot-card strong {
    font-family: var(--font-display);
    font-size: 1.05rem;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .shot-surface {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    color: var(--signal-blueprint);
  }

  .shot-card p {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.38;
    color: var(--ink-muted);
  }
</style>
