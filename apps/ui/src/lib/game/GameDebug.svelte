<script lang="ts">
  import { MILESTONES, type MilestoneId } from "@repo/game";
  import { downloadJson } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import type { GameSession } from "#lib/session/session.svelte.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let {
    session,
    initialOpen = false,
  }: {
    session: GameSession;
    initialOpen?: boolean;
  } = $props();

  let open = $state(untrack(() => initialOpen));
  let playerCount = $state<2 | 3 | 4>(2);
  let checkpointName = $state("snap-1");
  let checkpoints = $state<string[]>([]);
  let importInput = $state<HTMLInputElement>();
  let statusMsg = $state<string | null>(null);

  const view = $derived(session.view);
  const debug = $derived(session.debugApi());

  function refreshCheckpoints() {
    checkpoints = debug.checkpoints();
  }

  $effect(() => {
    if (open) refreshCheckpoints();
  });

  function jump(id: MilestoneId) {
    session.loadMilestone(id, playerCount);
    statusMsg = `Loaded ${id} (${playerCount}P)`;
  }

  function step(n: number) {
    const done = debug.stepBot(n);
    statusMsg = done > 0 ? `Stepped ${done} legal command${done === 1 ? "" : "s"}` : "No legal step available";
  }

  function saveCheckpoint() {
    const name = checkpointName.trim() || `snap-${checkpoints.length + 1}`;
    debug.checkpoint(name);
    refreshCheckpoints();
    statusMsg = `Saved checkpoint "${name}"`;
  }

  function restoreCheckpoint(name: string) {
    const ok = debug.restore(name);
    statusMsg = ok ? `Restored "${name}"` : `Checkpoint "${name}" not found`;
  }

  function exportSaveFile() {
    const save = session.exportSave();
    if (!save) return;
    const month = view?.campaign.month ?? 0;
    downloadJson(`season0-month-${month}.json`, JSON.stringify(save, null, 2));
    statusMsg = "Exported save JSON";
  }

  async function onImportFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      session.importSave(parsed);
      statusMsg = `Imported ${file.name}`;
    } catch (cause) {
      statusMsg = cause instanceof Error ? cause.message : "Failed to import save JSON";
    }
  }
</script>

<aside
  class="debug-shell"
  class:open
  aria-label="Solo debug controls"
  {@attach feedback("GameDebug", () => ({
    open,
    month: view?.campaign.month ?? null,
    phase: view?.phase ?? null,
    playerCount,
  }))}
>
  <button
    type="button"
    class="debug-toggle"
    aria-expanded={open}
    onclick={() => (open = !open)}
    data-testid="debug-drawer-toggle"
  >
    <span class="dot" aria-hidden="true"></span>
    <strong>DEBUG</strong>
    {#if view}
      <span class="pill-meta">{view.campaign.monthName} · {view.phase}</span>
    {/if}
  </button>

  {#if open}
    <div class="debug-panel" data-testid="debug-drawer-panel">
      <div class="row">
        <span class="label">Seats</span>
        <div class="btn-group" role="group" aria-label="Debug player count">
          {#each ([2, 3, 4] as const) as count (count)}
            <button
              type="button"
              class="chip"
              aria-pressed={playerCount === count}
              onclick={() => (playerCount = count)}
            >
              {count}P
            </button>
          {/each}
        </div>
        <button type="button" class="chip" onclick={() => step(1)} data-testid="debug-step-1">
          Bot +1
        </button>
        <button type="button" class="chip" onclick={() => step(10)} data-testid="debug-step-10">
          Bot +10
        </button>
        <button type="button" class="chip" onclick={() => session.newCampaign()}>Reset</button>
      </div>

      {#if view && view.table.seats.length > 0 && session.mode === "solo"}
        <div class="row">
          <span class="label">Control Seat</span>
          <div class="btn-group">
            {#each view.table.seats as seat (seat.seat)}
              <button
                type="button"
                class="chip"
                aria-pressed={session.activeLocalPlayer === seat.player}
                onclick={() => session.selectLocalPlayer(seat.player)}
              >
                {seat.seat} ({passportForSeat(view, seat.seat)})
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <div class="row">
        <span class="label">Save / Checkpoints</span>
        <div class="btn-group">
          <button type="button" class="chip" onclick={exportSaveFile}>Export JSON</button>
          <button type="button" class="chip" onclick={() => importInput?.click()}>Import JSON</button>
          <input
            bind:this={importInput}
            type="file"
            accept=".json,application/json"
            hidden
            onchange={onImportFile}
          />
        </div>
      </div>

      <div class="row checkpoint-row">
        <input
          class="cp-input"
          bind:value={checkpointName}
          maxlength="24"
          aria-label="Checkpoint name"
          placeholder="Checkpoint name"
        />
        <button type="button" class="chip" onclick={saveCheckpoint}>Save Slot</button>
        {#each checkpoints as cp (cp)}
          <button type="button" class="chip" onclick={() => restoreCheckpoint(cp)}>
            ↺ {cp}
          </button>
        {/each}
      </div>

      <div class="milestones-block">
        <span class="label">Jump to Milestone ({MILESTONES.length})</span>
        <div class="milestone-grid">
          {#each MILESTONES as ms (ms.id)}
            <button
              type="button"
              class="ms-btn"
              onclick={() => jump(ms.id)}
              data-testid={`milestone-${ms.id}`}
            >
              <strong>{ms.label}</strong>
              <span>{ms.summary}</span>
            </button>
          {/each}
        </div>
      </div>

      {#if statusMsg}
        <p class="status-line">{statusMsg}</p>
      {/if}
    </div>
  {/if}
</aside>

<style>
  .debug-shell {
    position: fixed;
    right: 0.7rem;
    top: 34%;
    z-index: var(--z-host);
    display: grid;
    justify-items: end;
    gap: 0.45rem;
    max-width: min(34rem, calc(100vw - 1.5rem));
  }

  .debug-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    width: fit-content;
    padding: 0.34rem 0.68rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    cursor: pointer;
    box-shadow: var(--shadow-lifted);
  }

  .debug-toggle:hover {
    border-color: var(--signal-attention);
  }

  .dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--signal-attention);
  }

  .pill-meta {
    color: var(--ink-muted);
  }

  .debug-panel {
    display: grid;
    gap: 0.6rem;
    padding: 0.75rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    box-shadow: var(--shadow-document);
    max-height: min(32rem, calc(100vh - 5rem));
    overflow-y: auto;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .label {
    font-family: var(--font-display);
    font-size: var(--font-size-xs);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-muted);
    margin-right: 0.25rem;
  }

  .btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: 0.28rem;
  }

  .chip {
    padding: 0.22rem 0.5rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    cursor: pointer;
  }

  .chip[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--ink-paper);
    font-weight: 700;
  }

  .chip:hover:not([aria-pressed="true"]) {
    border-color: var(--surface-manila);
  }

  .cp-input {
    width: 8rem;
    padding: 0.22rem 0.42rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
  }

  .milestones-block {
    display: grid;
    gap: 0.35rem;
  }

  .milestone-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.32rem;
  }

  .ms-btn {
    display: grid;
    gap: 0.1rem;
    text-align: left;
    padding: 0.35rem 0.48rem;
    border: 1px solid var(--border-subtle);
    background: var(--surface-desk);
    color: var(--ink-primary);
    cursor: pointer;
  }

  .ms-btn:hover {
    border-color: var(--signal-attention);
    background: var(--surface-chrome);
  }

  .ms-btn strong {
    font-family: var(--font-display);
    font-size: var(--font-size-xs);
    letter-spacing: 0.03em;
  }

  .ms-btn span {
    font-family: var(--font-ui);
    font-size: var(--font-size-xs);
    color: var(--ink-muted);
  }

  .status-line {
    margin: 0;
    padding-top: 0.35rem;
    border-top: 1px solid var(--border-subtle);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    color: var(--signal-positive);
  }
</style>
