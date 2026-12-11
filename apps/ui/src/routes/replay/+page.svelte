<script lang="ts">
  import type { GameRecording } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import { page } from "$app/state";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Game from "#lib/game/Game.svelte";
  import SituationBackdrop from "#lib/game/SituationBackdrop.svelte";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import {
    loadReplay,
    ReplaySessionView,
    type LoadedReplay,
  } from "#lib/session/replay.svelte.ts";
  import { replayLibrary, type ReplaySummary } from "#lib/session/replays.ts";
  import { paintNagraPlate } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

  const SPEEDS = [1, 2, 4, 8] as const;

  let palette = $state.raw<Palette | null>(null);
  let summaries = $state<ReplaySummary[]>([]);
  let loading = $state(true);
  let error = $state<string | null>(null);

  let loaded = $state.raw<LoadedReplay | null>(null);
  let currentId = $state<string | null>(null);
  let frame = $state(0);
  let playing = $state(false);
  let speedIndex = $state(0);
  let panelOpen = $state(false);
  let fileInput = $state<HTMLInputElement | null>(null);
  let emptyNagraCanvas = $state<HTMLCanvasElement | null>(null);
  let dockReelCanvas = $state<HTMLCanvasElement | null>(null);
  let reelAngle = $state(0.42);
  let timer: ReturnType<typeof setInterval> | null = null;
  let rafId = 0;

  const session = new ReplaySessionView();
  const speed = $derived(SPEEDS[speedIndex] ?? 1);
  const total = $derived(loaded ? Math.max(0, loaded.frames.length - 1) : 0);
  const currentWorld = $derived(loaded ? (loaded.frames[frame] ?? loaded.frames[0] ?? null) : null);

  function plural(n: number, one: string, many: string): string {
    return `${n} ${n === 1 ? one : many}`;
  }

  $effect(() => {
    session.setWorld(currentWorld);
  });

  $effect(() => {
    soundscape.hushForReplay(playing ? speed : 1);
  });

  // Paint live Nagra III hardware deck faceplate at exact native 220:186 aspect ratio (true circular reels & screws)
  $effect(() => {
    const canvas = emptyNagraCanvas;
    const p = palette;
    if (!canvas || !p) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 308;
    const h = 260;
    if (canvas.width !== w * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const plate = paintNagraPlate(p, reelAngle, 0.14);
    ctx.drawImage(plate, 0, 0, w, h);
  });

  // Paint ONLY the upper twin-reel deck window (184x88 -> 2.09:1) into the 84x40 (2.1:1) dock slot so both reels stay 100% circular
  $effect(() => {
    const canvas = dockReelCanvas;
    const p = palette;
    if (!canvas || !p) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 84;
    const h = 40;
    if (canvas.width !== w * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const plate = paintNagraPlate(p, reelAngle, playing ? 0.56 : 0.08);
    const sx = plate.width / 220;
    const sy = plate.height / 186;
    ctx.drawImage(plate, 18 * sx, 22 * sy, 184 * sx, 88 * sy, 0, 0, w, h);
  });

  // Focus- & reduced-motion-gated reel rotation when replay plays
  $effect(() => {
    if (!playing || prefersReducedMotion()) return;
    let last = performance.now();
    const tick = (now: number) => {
      if (!document.hidden && document.hasFocus()) {
        const dt = Math.min(0.05, (now - last) / 1000);
        reelAngle += dt * (1.8 + speed * 0.65);
      }
      last = now;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  });

  function stopPlayback() {
    playing = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function startPlayback() {
    if (!loaded || total === 0) return;
    if (frame >= total) frame = 0;
    playing = true;
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      if (frame >= total) {
        stopPlayback();
        return;
      }
      frame += 1;
    }, Math.max(60, Math.round(700 / speed)));
  }

  function togglePlay() {
    soundscape.playFoley("radio-click");
    if (playing) stopPlayback();
    else startPlayback();
  }

  function seek(next: number) {
    stopPlayback();
    frame = Math.max(0, Math.min(total, next));
    reelAngle += 0.28;
  }

  function cycleSpeed() {
    speedIndex = (speedIndex + 1) % SPEEDS.length;
    soundscape.playFoley("radio-click");
    if (playing) startPlayback();
  }

  function loadRecord(rec: GameRecording, id: string | null) {
    stopPlayback();
    error = null;
    try {
      const parsed = loadReplay(rec);
      loaded = parsed;
      currentId = id;
      const firstLive = parsed.frames.findIndex((f) => f.game !== null);
      frame = firstLive >= 0 ? firstLive : 0;
      panelOpen = false;
      soundscape.playFoley("radio-click");
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Failed to parse recording";
    }
  }

  async function openSummary(summary: ReplaySummary) {
    const rec = await replayLibrary.get(summary.id);
    if (!rec) {
      error = "Recording no longer available.";
      return;
    }
    loadRecord(rec, summary.id);
  }

  async function refreshList() {
    loading = true;
    try {
      summaries = await replayLibrary.list();
      const requestedId = page.url.searchParams.get("id");
      if (requestedId) {
        const hit = summaries.find((s) => s.id === requestedId);
        if (hit) await openSummary(hit);
      } else if (!loaded && summaries.length > 0 && page.url.searchParams.get("src") === "library") {
        await openSummary(summaries[0]!);
      }
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Could not read local recordings";
    } finally {
      loading = false;
    }
  }

  async function onUploadFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as GameRecording;
      loadRecord(parsed, null);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Invalid recording JSON";
    }
  }

  function onScrubPointer(event: MouseEvent) {
    if (!loaded || total === 0) return;
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
    seek(Math.round(ratio * total));
  }

  onMount(() => {
    palette = readPalette();
    void refreshList();
  });

  onDestroy(() => {
    stopPlayback();
    soundscape.hushForReplay(1);
    session.dispose();
  });
</script>

<div
  class="replay-root"
  class:empty={!loaded}
  {@attach feedback("ReplayViewer", () => ({ loaded: Boolean(loaded), frame, total, playing, speed }))}
>
  {#if loaded && currentWorld}
    <Game {session} spectator onleave={() => (location.href = "/")} />

    {#if palette}
      <!-- Compact 1962 Nagra III hardware transport fitting strictly between the bottom 3D passports -->
      <div
        class="nagra-dock"
        data-testid="transport"
        {@attach feedback("NagraTransport", () => ({ frame, total, playing, speed }))}
      >
        <footer class="nagra-chassis" aria-label="Nagra III tape transport">
          <canvas
            bind:this={dockReelCanvas}
            class="dock-reels"
            aria-hidden="true"
          ></canvas>

          <div class="nagra-keys">
            <button type="button" class="mech-key" aria-label="Start" onclick={() => seek(0)}>⏮</button>
            <button type="button" class="mech-key" aria-label="Step back" onclick={() => seek(frame - 1)}>◀</button>
            <button type="button" class="mech-key play" aria-label={playing ? "Pause" : "Play"} onclick={togglePlay}>
              {playing ? "❚❚" : "▶"}
            </button>
            <button type="button" class="mech-key" aria-label="Step forward" onclick={() => seek(frame + 1)}>▶</button>
            <button type="button" class="mech-key" aria-label="End" onclick={() => seek(total)}>⏭</button>
            <button type="button" class="mech-key speed" onclick={cycleSpeed}>{speed}×</button>
          </div>

          <button
            type="button"
            class="tape-rail"
            aria-label={`Tape position ${frame} of ${total}`}
            onclick={onScrubPointer}
          >
            <span class="tape-fill" style:width={`${total > 0 ? (frame / total) * 100 : 0}%`}></span>
            <span class="tape-head" style:left={`${total > 0 ? (frame / total) * 100 : 0}%`}></span>
          </button>

          <span class="tape-counter">
            <strong>{frame}/{total}</strong>
            <span>T{currentWorld?.game?.turn ?? 0}</span>
          </span>

          <button
            type="button"
            class="mech-key chip"
            aria-pressed={panelOpen}
            onclick={() => (panelOpen = !panelOpen)}
            data-testid="toggle-panel"
          >
            Tapes
          </button>
        </footer>
      </div>
    {/if}
  {:else}
    <SituationBackdrop dim={0.24} />
  {/if}

  {#if palette && !loaded}
    <!-- Empty /replay: Nagra III hardware plate at exact 220:186 proportions resting directly on the 3D desk -->
    <main
      class="nagra-stage"
      data-testid="replay-empty"
      {@attach feedback("ReplayArchivePanel", () => ({ recordings: summaries.length, currentId }))}
    >
      <section class="nagra-deck" aria-label="Nagra III tape deck">
        <canvas bind:this={emptyNagraCanvas} class="nagra-plate-canvas" aria-hidden="true"></canvas>

        {#if error}
          <p class="deck-error" role="alert">{error}</p>
        {/if}

        <div class="deck-apron">
          <button type="button" class="hardware-btn primary" onclick={() => fileInput?.click()}>
            Load Tape JSON
          </button>
          <a class="hardware-btn" href="/">Lobby</a>
          <input
            bind:this={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onchange={onUploadFile}
          />
        </div>
      </section>
    </main>
  {:else if palette && panelOpen}
    <aside
      class="archive-drawer"
      aria-label="Field tape archive"
      {@attach feedback("ReplayArchivePanel", () => ({ recordings: summaries.length, currentId }))}
    >
      <PaperSheet {palette} stock="manila" elevated tilt={0.35} seed={59}>
        <div class="archive-dossier">
          <header class="archive-head">
            <div class="head-left">
              <span class="stamp">NAGRA III · N4245</span>
              <h1>FIELD RECORDINGS</h1>
            </div>
            <div class="head-right">
              <button type="button" class="manila-btn" onclick={() => (panelOpen = false)}>Close</button>
              <a class="manila-btn" href="/">Lobby</a>
            </div>
          </header>

          <div class="archive-actions">
            <button type="button" class="manila-btn strong" onclick={() => fileInput?.click()}>
              Load Tape JSON
            </button>
            <input
              bind:this={fileInput}
              type="file"
              accept=".json,application/json"
              hidden
              onchange={onUploadFile}
            />
          </div>

          {#if error}
            <p class="error-line" role="alert">{error}</p>
          {/if}

          <ul class="tape-list">
            {#each summaries.slice(0, 6) as item (item.id)}
              <li>
                <button
                  type="button"
                  class="tape-row"
                  aria-current={currentId === item.id ? "true" : undefined}
                  onclick={() => openSummary(item)}
                >
                  <span class="tape-top">
                    <strong>{item.monthName}{item.attempt === 2 ? " (2nd)" : ""}</strong>
                    <span class="tape-eval">{item.evaluation ?? "In Progress"}</span>
                  </span>
                  <span class="tape-meta">
                    {plural(item.steps, "step", "steps")} · {plural(item.turns, "turn", "turns")}
                    {#if item.branch === "sabik"} · ZODIAC{/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        </div>
      </PaperSheet>
    </aside>
  {/if}
</div>

<style>
  .replay-root {
    position: fixed;
    inset: 0;
    background: var(--surface-desk-wood-grain);
    font-family: var(--font-ui);
    overflow: hidden;
  }

  .replay-root.empty {
    display: grid;
    place-items: center;
  }

  /* Direct Nagra III hardware plate on the 3D desk (true 220:186 aspect, zero outer SaaS box) */
  .nagra-stage {
    position: relative;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
  }

  .nagra-deck {
    display: grid;
    justify-items: center;
    gap: var(--space-2-5);
    transform: rotate(-0.45deg);
  }

  .nagra-plate-canvas {
    width: 19.25rem;
    height: 16.25rem;
    display: block;
    filter: drop-shadow(0 16px 28px color-mix(in srgb, var(--surface-desk) 82%, transparent));
  }

  .deck-error {
    margin: 0;
    padding: var(--space-1) var(--space-2-5);
    background: var(--surface-manila);
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
  }

  .deck-apron {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1-5) var(--space-2);
    background: var(--surface-panel-solid);
    border: 1.5px solid var(--border-strong);
    border-top: 2px solid var(--signal-attention);
    box-shadow: var(--shadow-lifted);
  }

  .hardware-btn {
    padding: var(--space-1-5) var(--space-3-5);
    border: 1.5px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-decoration: none;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .hardware-btn.primary {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    border-color: var(--signal-attention);
  }

  .hardware-btn:hover {
    border-color: var(--signal-attention);
  }

  /* Compact 1962 Nagra III hardware transport fitting strictly between bottom BL & BR passports */
  .nagra-dock {
    position: fixed;
    left: 50%;
    bottom: 0.42rem;
    transform: translateX(-50%);
    z-index: var(--z-host);
    width: min(29rem, 38.5vw);
  }

  .nagra-chassis {
    display: flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-2);
    background: var(--surface-panel-solid);
    border: 1.5px solid var(--border-strong);
    border-top: 2.5px solid var(--signal-attention);
    color: var(--ink-primary);
    box-shadow: var(--shadow-lifted);
  }

  .dock-reels {
    width: 4.2rem;
    height: 2rem;
    flex-shrink: 0;
    display: block;
  }

  .nagra-keys {
    display: inline-flex;
    align-items: center;
    gap: var(--space-0-5);
  }

  .mech-key {
    min-width: 1.65rem;
    height: 1.75rem;
    padding: 0 var(--space-1);
    border: 1px solid var(--border-strong);
    border-bottom: 2px solid var(--surface-desk);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    cursor: pointer;
  }

  .mech-key:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .mech-key.play {
    background: var(--surface-manila);
    color: var(--ink-paper);
    border-color: var(--surface-manila);
    min-width: 2rem;
  }

  .mech-key.speed,
  .mech-key.chip {
    padding: 0 var(--space-2);
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .mech-key.chip[aria-pressed="true"] {
    background: var(--signal-attention);
    color: var(--ink-paper);
    border-color: var(--signal-attention);
  }

  .tape-rail {
    position: relative;
    flex: 1 1 3rem;
    min-width: 3rem;
    height: 1.1rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .tape-rail::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: var(--space-0-5);
    transform: translateY(-50%);
    background: var(--border-strong);
  }

  .tape-fill {
    position: absolute;
    left: 0;
    top: 50%;
    height: var(--space-0-5);
    transform: translateY(-50%);
    background: var(--signal-attention);
  }

  .tape-head {
    position: absolute;
    top: 50%;
    width: 0.56rem;
    height: 0.9rem;
    transform: translate(-50%, -50%);
    background: var(--surface-manila);
    border: 1.2px solid var(--ink-paper);
  }

  .tape-counter {
    display: grid;
    text-align: right;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .tape-counter span {
    color: var(--ink-muted);
  }

  .archive-drawer {
    position: fixed;
    top: 6.2rem;
    left: 1rem;
    z-index: var(--z-cover);
    width: min(24rem, calc(100vw - 2rem));
  }

  .archive-dossier {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    color: var(--ink-paper);
  }

  .archive-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-2-5);
    padding-bottom: var(--space-2);
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .head-left {
    display: grid;
    gap: var(--space-0-5);
  }

  .stamp {
    width: fit-content;
    white-space: nowrap;
    padding: var(--space-0-5) var(--space-1-5);
    border: 1.4px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .archive-head h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .head-right {
    display: inline-flex;
    gap: var(--space-1-5);
  }

  .archive-actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .manila-btn {
    padding: var(--space-1-5) var(--space-2-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    text-decoration: none;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .manila-btn.strong {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    border-color: var(--surface-passport-allied);
  }

  .manila-btn:hover {
    background: var(--surface-sticker);
    color: var(--ink-paper);
  }

  .error-line {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--signal-espionage-deep);
  }

  .tape-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: var(--space-1-5);
  }

  .tape-row {
    width: 100%;
    display: grid;
    gap: var(--space-0-5);
    padding: var(--space-2) var(--space-2-5);
    border: 1px solid var(--border-paper);
    border-left: 3px solid var(--surface-passport-allied);
    background: color-mix(in srgb, var(--surface-sticker) 78%, transparent);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
  }

  .tape-row[aria-current="true"],
  .tape-row:hover {
    background: var(--surface-sticker);
    border-color: var(--ink-paper);
  }

  .tape-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-2);
    font-size: var(--font-size-body);
  }

  .tape-eval {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    color: var(--surface-passport-allied);
    text-transform: uppercase;
  }

  .tape-meta {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }
</style>
