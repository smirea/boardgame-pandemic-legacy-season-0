<script lang="ts">
  import { page } from "$app/state";
  import { TrailerAudioPlayer } from "@stefan.inc/boardgame-engine/browser";
  import { TrailerWorkbench } from "@stefan.inc/boardgame-engine/svelte";
  import BenchHeader from "#lib/debug/BenchHeader.svelte";
  import { renderTrailerScore } from "#lib/trailer/audioScore.ts";
  import { evaluateTrailerFrame } from "#lib/trailer/director.ts";
  import { getMilestoneTelemetry, TRAILER_TIMELINE } from "#lib/trailer/storyboard.ts";
  import TrailerStage from "#lib/trailer/TrailerStage.svelte";

  const captureMode = $derived(page.url.searchParams.get("capture") === "1");
  const initialMs = $derived(Number(page.url.searchParams.get("t") ?? 0) || 0);

  let stageReady = $state(false);

  const audio = new TrailerAudioPlayer({
    renderAudio: (_decoded, sr) => renderTrailerScore(sr),
  });
</script>

<svelte:head>
  <title>Launch Trailer Director — Season 0 /debug</title>
</svelte:head>

<TrailerWorkbench
  timeline={TRAILER_TIMELINE}
  {audio}
  {captureMode}
  {initialMs}
  {stageReady}
>
  {#snippet header()}
    <BenchHeader
      slug="trailer"
      compact
      lede="28-second blockbuster launch trailer composed live on @stefan.inc/boardgame-engine's multi-track timeline from the 3D Situation Room desk, real @repo/game milestones, 3D vehicle morphs, pyrotechnic incident & MEDUSA explosions, passports, cast dossiers, cards, PEARL blueprint, and procedural 48 kHz 1962 espionage score."
    />
  {/snippet}

  {#snippet stage({ timeMs, captureMode: isCapture, seekTo })}
    <TrailerStage
      {timeMs}
      captureMode={isCapture}
      onseek={seekTo}
      onreadychange={(r) => (stageReady = r)}
    />
  {/snippet}

  {#snippet telemetry({ shot, timeMs })}
    {@const info = getMilestoneTelemetry(shot.meta.milestone)}
    {@const frame = evaluateTrailerFrame(timeMs)}
    <h2>Active Engine State (<code>@repo/game</code>)</h2>
    <dl class="telemetry-grid">
      <div><dt>Milestone</dt><dd>{info.milestone}</dd></div>
      <div><dt>Month</dt><dd>{info.monthLabel}</dd></div>
      <div><dt>Threat Rate</dt><dd>{info.threatRate}</dd></div>
      <div><dt>Enemy Agents</dt><dd>{info.agentsOnBoard}</dd></div>
      <div><dt>MEDUSA Cubes</dt><dd>{info.cubesOnBoard}</dd></div>
      <div><dt>Passports</dt><dd>{info.passportsCount}</dd></div>
      <div><dt>Active Surface</dt><dd>{frame.activeStage}</dd></div>
      <div><dt>Active Blasts</dt><dd>{frame.explosions.length}</dd></div>
    </dl>
  {/snippet}
</TrailerWorkbench>

<style>
  .telemetry-grid {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .telemetry-grid div {
    padding: var(--space-1-5) var(--space-2);
    background: var(--surface-desk);
    border: 1px solid var(--border-subtle);
  }

  dt {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  dd {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--ink-primary);
  }
</style>
