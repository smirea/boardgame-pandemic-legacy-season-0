<script lang="ts">
  import { REPLAY_SPEEDS } from "@stefan.inc/boardgame-engine";
  import { isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Game from "#lib/game/Game.svelte";
  import SituationBackdrop from "#lib/game/SituationBackdrop.svelte";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import { loadReplay, ReplaySessionView, type LoadedReplay } from "#lib/session/replay.svelte.ts";
  import { replayLibrary, type ReplaySummary } from "#lib/session/replays.ts";
  import { LS } from "#lib/storage.ts";
  import { paintNagraPlate } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

  const session = new ReplaySessionView();
  type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];
  const saved =
    typeof window !== "undefined"
      ? LS.get("replay", { speed: 1, panel: false, bubbles: true })
      : { speed: 1, panel: false, bubbles: true };

  let palette = $state.raw<Palette | null>(null);
  let loaded = $state.raw<LoadedReplay | null>(null);
  let summaries = $state.raw<ReplaySummary[]>([]);
  let currentId = $state<string | null>(null);
  let frame = $state(0);
  let playing = $state(false);
  let speed = $state<ReplaySpeed>(
    (REPLAY_SPEEDS as readonly number[]).includes(saved.speed)
      ? (saved.speed as ReplaySpeed)
      : 1,
  );
  let panelOpen = $state(false);
  let error = $state<string | null>(null);
  let loading = $state(false);
  let fileInput = $state<HTMLInputElement>();

  $effect(() => {
    LS.set({ replay: { speed, panel: panelOpen, bubbles: true } });
    soundscape.hushForReplay(speed);
  });

  onDestroy(() => {
    soundscape.hushForReplay(1);
    session.dispose();
  });

  const nagraUrl = $derived(palette ? paintNagraPlate(palette, frame * 0.45, playing ? 0.62 : 0.14).toDataURL("image/png") : null);
  const total = $derived(loaded?.record.steps.length ?? 0);
  const currentWorld = $derived(loaded?.frames[frame] ?? null);
  const turnFrames = $derived([
    0,
    ...(loaded?.markers ?? [])
      .filter((m) => m.kind === "turn")
      .map((m) => m.frame),
  ]);

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function openRaw(raw: unknown, id?: string) {
    error = null;
    try {
      const next = loadReplay(raw);
      loaded = next;
      currentId = id ?? next.record.id;
      const startFrame = next.frames.length > 1 && next.frames[0]?.game === null ? 1 : 0;
      frame = startFrame;
      playing = false;
      panelOpen = false;
      session.setWorld(next.frames[startFrame] ?? null);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
  }

  async function openSummary(summary: ReplaySummary) {
    loading = true;
    error = null;
    try {
      const rec = await replayLibrary.get(summary.id);
      if (!rec) {
        error = "Tape missing from browser storage.";
        return;
      }
      openRaw(rec, summary.id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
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
      openRaw(JSON.parse(await file.text()) as unknown);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Invalid replay JSON.";
    }
  }

  function seek(nextFrame: number) {
    if (!loaded) return;
    const clamped = Math.max(0, Math.min(total, nextFrame));
    frame = clamped;
    session.setWorld(loaded.frames[clamped] ?? null);
  }

  function jumpTurn(direction: -1 | 1) {
    const target =
      direction < 0
        ? (turnFrames.findLast((f) => f < frame) ?? 0)
        : (turnFrames.find((f) => f > frame) ?? total);
    seek(target);
  }

  function cycleSpeed() {
    const idx = REPLAY_SPEEDS.indexOf(speed);
    speed = REPLAY_SPEEDS[(idx + 1) % REPLAY_SPEEDS.length] ?? 1;
  }

  $effect(() => {
    if (!playing || !loaded) return;
    if (frame >= total) {
      playing = false;
      return;
    }
    const timer = setTimeout(() => seek(frame + 1), Math.max(120, Math.round(680 / speed)));
    return () => clearTimeout(timer);
  });

  function onKeydown(event: KeyboardEvent) {
    if (!loaded || event.metaKey || event.ctrlKey || event.altKey || isTyping(event)) return;
    if (event.key === "ArrowRight") seek(frame + 1);
    else if (event.key === "ArrowLeft") seek(frame - 1);
    else if (event.key === "ArrowUp") jumpTurn(-1);
    else if (event.key === "ArrowDown") jumpTurn(1);
    else if (event.key === "Home") seek(0);
    else if (event.key === "End") seek(total);
    else if (event.key === " ") playing = !playing;
    else if (event.key === "s" || event.key === "S") cycleSpeed();
    else if (event.key === "t" || event.key === "T") panelOpen = !panelOpen;
    else return;
    event.preventDefault();
  }

  onMount(async () => {
    palette = readPalette();
    loading = true;
    try {
      const list = await replayLibrary.list();
      summaries = [...list].sort((a, b) => b.endedAt - a.endedAt);
      const params = new URLSearchParams(location.search);
      const gameParam = params.get("game");
      const target =
        (gameParam ? summaries.find((s) => s.id === gameParam) : summaries[0]) ?? null;
      if (target) {
        await openSummary(target);
      }
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    } finally {
      loading = false;
    }
  });
</script>

<svelte:head>
  <title>Field Archive — Pandemic Legacy: Season 0</title>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

<div
  class="replay-root"
  class:empty={!loaded}
  {@attach feedback("ReplayViewer", () => ({
    loaded: Boolean(loaded),
    frame,
    total,
    playing,
    speed,
    recordings: summaries.length,
  }))}
>
  {#if loaded && session.view}
    <Game {session} spectator onleave={() => (location.href = "/")} />

    <!-- Compact Nagra III Transport Dock centered cleanly between the bottom 3D leather passports -->
    {#if palette}
      <div class="nagra-dock" data-testid="transport">
        <PaperSheet {palette} stock="reference" elevated tilt={0} seed={31}>
          <footer class="nagra-bar" aria-label="Replay tape transport">
            <div class="nagra-btns">
              <button type="button" class="t-btn" aria-label="Start" onclick={() => seek(0)}>⏮</button>
              <button type="button" class="t-btn" aria-label="Step back" onclick={() => seek(frame - 1)}>◀</button>
              <button
                type="button"
                class="t-btn play"
                aria-label={playing ? "Pause" : "Play"}
                onclick={() => (playing = !playing)}
                data-testid="play"
              >
                {playing ? "❚❚" : "▶"}
              </button>
              <button type="button" class="t-btn" aria-label="Step forward" onclick={() => seek(frame + 1)}>▶</button>
              <button type="button" class="t-btn" aria-label="End" onclick={() => seek(total)}>⏭</button>
              <button type="button" class="t-btn speed" onclick={cycleSpeed}>{speed}×</button>
            </div>

            <input
              class="tape-scrub"
              type="range"
              min="0"
              max={Math.max(1, total)}
              value={frame}
              aria-label="Tape position"
              oninput={(e) => seek(Number(e.currentTarget.value))}
            />

            <span class="tape-counter">
              <strong>{frame}/{total}</strong>
              <span>Turn {currentWorld?.game?.turn ?? 0}</span>
            </span>

            <button
              type="button"
              class="t-btn chip"
              aria-pressed={panelOpen}
              onclick={() => (panelOpen = !panelOpen)}
              data-testid="toggle-panel"
            >
              Tapes
            </button>
          </footer>
        </PaperSheet>
      </div>
    {/if}
  {:else}
    <SituationBackdrop />
  {/if}

  {#if palette && (!loaded || panelOpen)}
    <aside
      class="archive-wrap"
      class:centered={!loaded}
      aria-label="Field tape archive"
      {@attach feedback("ReplayArchivePanel", () => ({ recordings: summaries.length, currentId }))}
    >
      <PaperSheet {palette} stock="manila" elevated tilt={loaded ? 0.35 : -0.45} seed={59}>
        <div class="archive-dossier">
          <header class="archive-head">
            <div class="head-left">
              <span class="stamp">NAGRA III · ARCHIVE N4245</span>
              <h1>FIELD RECORDINGS</h1>
            </div>
            <div class="head-right">
              {#if loaded}
                <button type="button" class="manila-btn" onclick={() => (panelOpen = false)}>
                  Close
                </button>
              {/if}
              <a class="manila-btn" href="/">Lobby</a>
            </div>
          </header>

          {#if !loaded && nagraUrl}
            <div class="nagra-preview">
              <img class="nagra-img" src={nagraUrl} alt="Nagra III field tape recorder" />
            </div>
          {/if}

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

          {#if loading}
            <p class="quiet-copy">Reading magnetic archive…</p>
          {:else if summaries.length === 0}
            <p class="quiet-copy">No recorded missions on file yet.</p>
          {:else}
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
                      {plural(item.steps, "step")} · {plural(item.turns, "turn")} · {item.players.join(", ") || "Solo"}
                    </span>
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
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

  /* Compact Nagra Transport resting cleanly in the center walnut gap between BL and BR 3D passports */
  .nagra-dock {
    position: fixed;
    left: 50%;
    bottom: 0.42rem;
    transform: translateX(-50%);
    z-index: var(--z-host);
    width: min(27.5rem, 37.5vw);
  }

  .nagra-bar {
    display: flex;
    align-items: center;
    gap: 0.42rem;
    padding: 0.3rem 0.52rem;
    color: var(--ink-primary);
  }

  .nagra-btns {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
  }

  .t-btn {
    min-width: 1.9rem;
    height: 1.9rem;
    padding: 0 0.38rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    cursor: pointer;
  }

  .t-btn:hover {
    border-color: var(--signal-attention);
  }

  .t-btn.play {
    background: var(--surface-manila);
    color: var(--ink-paper);
    border-color: var(--surface-manila);
    min-width: 2.3rem;
  }

  .t-btn.speed,
  .t-btn.chip {
    padding: 0 0.55rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .t-btn.chip[aria-pressed="true"] {
    background: var(--signal-attention);
    color: var(--ink-paper);
    border-color: var(--signal-attention);
  }

  .tape-scrub {
    flex: 1 1 3rem;
    min-width: 3rem;
    accent-color: var(--surface-manila);
    cursor: pointer;
  }

  .tape-counter {
    display: grid;
    text-align: right;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .tape-counter span {
    color: var(--ink-muted);
  }

  /* Left-docked manila archive drawer when loaded (never covers the top-right Threat track!) */
  .archive-wrap {
    position: fixed;
    top: 3.4rem;
    left: 0.9rem;
    z-index: var(--z-host);
    width: min(23rem, calc(100vw - 2rem));
    animation: slide-in var(--duration-fast) var(--ease-mechanical) both;
  }

  .archive-wrap.centered {
    position: relative;
    top: auto;
    left: auto;
    width: min(31rem, 92vw);
  }

  .archive-dossier {
    display: grid;
    gap: 0.85rem;
    padding: 1.2rem 1.35rem 1.25rem;
    color: var(--ink-paper);
  }

  .archive-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.6rem;
    border-bottom: 2px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
  }

  .head-left {
    display: grid;
    gap: 0.22rem;
  }

  .head-right {
    display: inline-flex;
    gap: 0.4rem;
  }

  .stamp {
    width: fit-content;
    padding: 0.08rem 0.42rem;
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .archive-head h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.65rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1;
  }

  .nagra-preview {
    display: flex;
    justify-content: center;
    padding: 0.2rem 0;
  }

  .nagra-img {
    width: 11rem;
    height: auto;
    border-radius: 3px;
    box-shadow: var(--shadow-slip);
  }

  .archive-actions {
    display: flex;
    gap: 0.5rem;
  }

  .manila-btn {
    padding: 0.36rem 0.76rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-decoration: none;
    cursor: pointer;
  }

  .manila-btn:hover {
    border-color: var(--ink-paper);
    background: var(--surface-sticker);
  }

  .manila-btn.strong {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    border-color: var(--surface-passport-allied);
  }

  .tape-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.42rem;
  }

  .tape-row {
    width: 100%;
    display: grid;
    gap: 0.14rem;
    text-align: left;
    padding: 0.52rem 0.68rem;
    border: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 76%, transparent);
    color: var(--ink-paper);
    cursor: pointer;
  }

  .tape-row:hover,
  .tape-row[aria-current="true"] {
    border-color: var(--ink-paper);
    background: var(--surface-sticker);
  }

  .tape-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .tape-top strong {
    font-family: var(--font-display);
    font-size: 1rem;
    letter-spacing: 0.03em;
  }

  .tape-eval {
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--surface-passport-allied);
  }

  .tape-meta {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    color: var(--ink-paper-muted);
  }

  .quiet-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.88rem;
    color: var(--ink-paper-muted);
  }

  .error-line {
    margin: 0;
    padding: 0.4rem 0.6rem;
    border-left: 3px solid var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
    color: var(--signal-espionage-deep);
  }

  @keyframes slide-in {
    from {
      opacity: 0;
      transform: translateX(-10px);
    }
  }
</style>
