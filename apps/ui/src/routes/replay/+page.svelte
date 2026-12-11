<script lang="ts">
  import { REPLAY_SPEEDS } from "@stefan.inc/boardgame-engine";
  import { isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { ReplayTransport } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, onMount } from "svelte";
  import Game from "#lib/game/Game.svelte";
  import SituationBackdrop from "#lib/game/SituationBackdrop.svelte";
  import { loadReplay, ReplaySessionView, type LoadedReplay } from "#lib/session/replay.svelte.ts";
  import { replayLibrary, type ReplaySummary } from "#lib/session/replays.ts";
  import { LS } from "#lib/storage.ts";

  const session = new ReplaySessionView();
  type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];
  const saved =
    typeof window !== "undefined"
      ? LS.get("replay", { speed: 1, panel: true, bubbles: true })
      : { speed: 1, panel: true, bubbles: true };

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
  let panelOpen = $state(saved?.panel ?? true);
  let keysOpen = $state(false);
  let error = $state<string | null>(null);
  let loading = $state(false);
  let pageIdx = $state(0);
  let fileInput = $state<HTMLInputElement>();

  const PAGE_SIZE = 7;

  $effect(() => {
    LS.set({ replay: { speed, panel: panelOpen, bubbles: true } });
  });

  const total = $derived(loaded?.record.steps.length ?? 0);
  const currentStep = $derived(frame > 0 ? (loaded?.record.steps[frame - 1] ?? null) : null);
  const currentWorld = $derived(loaded?.frames[frame] ?? null);
  const pageCount = $derived(Math.max(1, Math.ceil(summaries.length / PAGE_SIZE)));
  const visibleSummaries = $derived(
    summaries.slice(pageIdx * PAGE_SIZE, pageIdx * PAGE_SIZE + PAGE_SIZE),
  );

  const turnFrames = $derived([
    0,
    ...(loaded?.markers ?? [])
      .filter((m) => m.kind === "turn")
      .map((m) => m.frame),
  ]);

  function openRaw(raw: unknown, id?: string) {
    error = null;
    try {
      const next = loadReplay(raw);
      loaded = next;
      currentId = id ?? next.record.id;
      const startFrame = next.frames.length > 1 && next.frames[0]?.game === null ? 1 : 0;
      frame = startFrame;
      playing = false;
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
        error = "Recording could not be found in browser storage.";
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
      error = cause instanceof Error ? cause.message : "Invalid replay JSON file";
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
    const baseMs = 680;
    const timer = setTimeout(() => seek(frame + 1), Math.max(120, Math.round(baseMs / speed)));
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
    else if (event.key === "?") keysOpen = !keysOpen;
    else if (event.key === "Escape" && keysOpen) keysOpen = false;
    else return;
    event.preventDefault();
  }

  onMount(async () => {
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

  onDestroy(() => {
    session.dispose();
  });
</script>

<svelte:head>
  <title>Replay Archive — Pandemic Legacy: Season 0</title>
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
    <Game {session} spectator />

    <div class="transport-wrap">
      <ReplayTransport
        {frame}
        {total}
        turn={currentWorld?.game?.turn ?? 0}
        clock={currentStep
          ? new Date(currentStep.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : ""}
        markers={loaded.markers}
        markerColors={{
          incident: "var(--signal-espionage)",
          outbreak: "var(--signal-medusa)",
          outcome: "var(--signal-positive)",
          schism: "var(--signal-classified)",
        }}
        markerShapes={{
          incident: "diamond",
          outbreak: "circle",
          outcome: "star",
          schism: "flag",
        }}
        {playing}
        {speed}
        panel={panelOpen}
        {keysOpen}
        onseek={seek}
        onplay={() => (playing = !playing)}
        onspeed={cycleSpeed}
        onturn={jumpTurn}
        onpanel={() => (panelOpen = !panelOpen)}
        onkeys={() => (keysOpen = !keysOpen)}
      />
    </div>
  {:else}
    <SituationBackdrop />
  {/if}

  {#if !loaded || panelOpen}
    <aside
      class="archive-panel"
      class:floating={!loaded}
      aria-label="Replay archive"
      {@attach feedback("ReplayArchivePanel", () => ({ recordings: summaries.length, currentId }))}
    >
      <header class="archive-head">
        <div>
          <span class="kicker">CIA FIELD ARCHIVES · 1962</span>
          <h1>Operation Replays</h1>
        </div>
        <a class="head-link" href="/">Lobby</a>
      </header>

      <div class="archive-actions">
        <button type="button" class="action-btn" onclick={() => fileInput?.click()}>
          Load Replay JSON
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
        <p class="error-box" role="alert">{error}</p>
      {/if}

      {#if loading}
        <p class="muted">Loading recorded missions…</p>
      {:else if summaries.length === 0}
        <p class="muted">
          No missions recorded in this browser yet. Play a game from the lobby or solo debug table, and every turn is archived automatically.
        </p>
      {:else}
        <ul class="recording-list">
          {#each visibleSummaries as item (item.id)}
            <li>
              <button
                type="button"
                class="rec-row"
                aria-current={currentId === item.id ? "true" : undefined}
                onclick={() => openSummary(item)}
              >
                <span class="rec-top">
                  <strong>{item.monthName}{item.attempt === 2 ? " (2nd)" : ""}</strong>
                  <span class="rec-eval">{item.evaluation ?? "In Progress"}</span>
                </span>
                <span class="rec-meta">
                  {item.steps} steps · {item.turns} turns · {item.players.join(", ") || "Solo"}
                </span>
              </button>
            </li>
          {/each}
        </ul>

        {#if pageCount > 1}
          <div class="pager">
            <button
              type="button"
              class="action-btn"
              disabled={pageIdx <= 0}
              onclick={() => (pageIdx -= 1)}
            >
              Prev
            </button>
            <span class="muted">Page {pageIdx + 1} / {pageCount}</span>
            <button
              type="button"
              class="action-btn"
              disabled={pageIdx >= pageCount - 1}
              onclick={() => (pageIdx += 1)}
            >
              Next
            </button>
          </div>
        {/if}
      {/if}
    </aside>
  {/if}
</div>

<style>
  .replay-root {
    position: fixed;
    inset: 0;
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    overflow: hidden;
  }

  .replay-root.empty {
    display: grid;
    place-items: center;
  }

  .transport-wrap {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3.6rem;
    z-index: var(--z-host);
  }

  .archive-panel {
    position: fixed;
    top: 0.75rem;
    right: 0.75rem;
    z-index: var(--z-host);
    display: grid;
    gap: 0.7rem;
    width: min(21rem, calc(100vw - 1.5rem));
    padding: 1rem 1.1rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-panel-solid);
    box-shadow: var(--shadow-document);
  }

  .archive-panel.floating {
    position: relative;
    top: auto;
    right: auto;
    width: min(30rem, 92vw);
    padding: 1.4rem 1.6rem;
  }

  .archive-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.55rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .kicker {
    display: block;
    font-family: var(--font-display);
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: var(--signal-classified);
  }

  .archive-head h1 {
    margin: 0.1rem 0 0;
    font-family: var(--font-display);
    font-size: 1.55rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .head-link,
  .action-btn {
    padding: 0.28rem 0.62rem;
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-decoration: none;
    cursor: pointer;
  }

  .head-link:hover,
  .action-btn:hover:not(:disabled) {
    border-color: var(--surface-manila);
    background: var(--wash-subtle);
  }

  .action-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .archive-actions {
    display: flex;
    gap: 0.45rem;
  }

  .recording-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.35rem;
  }

  .rec-row {
    width: 100%;
    display: grid;
    gap: 0.14rem;
    text-align: left;
    padding: 0.46rem 0.6rem;
    border: 1px solid var(--border-subtle);
    background: var(--surface-desk);
    color: var(--ink-primary);
    cursor: pointer;
  }

  .rec-row:hover,
  .rec-row[aria-current="true"] {
    border-color: var(--surface-manila);
    background: var(--surface-chrome);
  }

  .rec-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.45rem;
  }

  .rec-top strong {
    font-family: var(--font-display);
    font-size: 0.92rem;
    letter-spacing: 0.03em;
  }

  .rec-eval {
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    color: var(--signal-positive);
  }

  .rec-meta {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    color: var(--ink-muted);
  }

  .pager {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .muted {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    line-height: 1.45;
    color: var(--ink-muted);
  }

  .error-box {
    margin: 0;
    padding: 0.45rem 0.6rem;
    border-left: 2px solid var(--signal-espionage);
    background: var(--wash-subtle);
    color: var(--signal-espionage);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
  }
</style>
