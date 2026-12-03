<script lang="ts">
  import { pack } from "@repo/game";
  import type { OptionItem, PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { TableSession } from "#lib/session/session.svelte";

  type Props = {
    session: TableSession;
    view: PlayerView;
  };

  let { session, view }: Props = $props();
  let peekingBoard = $state(false);

  const game = $derived(view.game);
  const upkeep = $derived(game?.upkeep ?? null);
  const phase = $derived(view.phase);
  const lead = $derived(view.table.seats[0]?.player ?? session.viewer);

  const allOptions = $derived.by(() => {
    const out: OptionItem[] = [];
    const seen = new Set<string>();
    for (const s of view.table.seats) {
      for (const opt of session.optionsForPlayer(s.player)) {
        if (!seen.has(opt.key)) {
          seen.add(opt.key);
          out.push(opt);
        }
      }
    }
    return out;
  });

  const purchaseOptions = $derived(allOptions.filter((o) => o.command.type === "PURCHASE"));
  const finishOptions = $derived(allOptions.filter((o) => o.command.type === "FINISH_UPKEEP"));
</script>

{#if peekingBoard}
  <button type="button" class="return-pill" onclick={() => (peekingBoard = false)}>
    Return to {phase === "over" ? "Mission Debrief" : "Spend Budget"}
  </button>
{:else if game && (phase === "over" || phase === "upkeep" || phase === "finished")}
  <div class="upkeep-layer">
    <section
      class="upkeep-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Mission Evaluation and Upkeep"
      {@attach feedback(`Mission ${phase}`, () => ({
        phase,
        month: view.campaign.month,
        evaluation: game.outcome?.evaluation ?? null,
        budgetLeft: upkeep ? upkeep.budget - upkeep.spent : null,
      }))}
    >
      <header class="upkeep-head">
        <div>
          <span class="eyebrow">
            {view.campaign.monthName.toUpperCase()} · ATTEMPT {view.campaign.attempt}
          </span>
          <h2>
            {#if phase === "finished"}
              1962 CAMPAIGN COMPLETE
            {:else if phase === "over"}
              MISSION {game.outcome?.evaluation ?? "COMPLETE"}
            {:else}
              SPEND BUDGET & UPKEEP
            {/if}
          </h2>
        </div>
        <button type="button" class="peek-btn" onclick={() => (peekingBoard = true)}>
          Peek Board
        </button>
      </header>

      {#if phase === "over" && game.outcome}
        <p class="reason">{game.outcome.reason}</p>
        <div class="obj-summary">
          {#each game.objectives as obj (obj.id)}
            <div class="obj-line" class:ok={obj.status === "completed"}>
              <span>{obj.title}</span>
              <strong>{obj.status.toUpperCase()}</strong>
            </div>
          {/each}
        </div>
        <footer class="sheet-foot">
          <button
            type="button"
            class="primary-btn"
            onclick={() => session.dispatch({ type: "CONTINUE", player: lead })}
          >
            Proceed to Game End Steps
          </button>
        </footer>
      {:else if phase === "upkeep" && upkeep}
        <div class="budget-bar">
          <div>
            <span>Budget Remaining</span>
            <strong>{upkeep.budget - upkeep.spent} / {upkeep.budget}</strong>
          </div>
          <div>
            <span>Surveillance Added</span>
            <strong>{upkeep.surveillanceAdded.map((c) => pack.cityById[c].name).join(", ") || "None"}</strong>
          </div>
          <div>
            <span>Contamination Added</span>
            <strong>{upkeep.contaminationAdded.map((c) => pack.cityById[c].name).join(", ") || "None"}</strong>
          </div>
        </div>

        {#if upkeep.bought.length > 0}
          <div class="bought-strip">
            <span class="lbl">PURCHASED THIS MONTH</span>
            <div class="bought-chips">
              {#each upkeep.bought as entry, idx (idx)}
                <button
                  type="button"
                  class="bought-chip"
                  onclick={() => session.dispatch({ type: "REFUND", player: lead, index: idx })}
                >
                  {entry.purchase.t} (−{entry.cost}) · Refund ×
                </button>
              {/each}
            </div>
          </div>
        {/if}

        <div class="shop-list">
          {#if purchaseOptions.length === 0}
            <p class="empty">No affordable upgrades remaining.</p>
          {:else}
            {#each purchaseOptions.slice(0, 24) as opt (opt.key)}
              <button
                type="button"
                class="buy-btn"
                onclick={() => session.dispatch(opt.command)}
              >
                {opt.label}
              </button>
            {/each}
          {/if}
        </div>

        <footer class="sheet-foot">
          <span class="done-note">
            Ready: {upkeep.done.length} / {view.table.seats.length} agents
          </span>
          <div class="finish-btns">
            {#each finishOptions as opt (opt.key)}
              <button
                type="button"
                class="primary-btn"
                onclick={() => session.dispatch(opt.command)}
              >
                {opt.label}
              </button>
            {/each}
          </div>
        </footer>
      {:else if phase === "finished"}
        <div class="finale-box">
          <p class="reason">
            Annual Review Final Score: <strong>{view.campaign.finalScore ?? 0}</strong>
          </p>
          <p class="sub-note">
            Branch: {view.campaign.branch.toUpperCase()} · Evaluation Debrief: {view.campaign.finalEvaluationDebrief ?? "—"}
          </p>
          <footer class="sheet-foot">
            <button type="button" class="peek-btn" onclick={() => session.exportSave()}>
              Export Completed Campaign
            </button>
            <button type="button" class="primary-btn" onclick={() => session.resetCampaign(3)}>
              Start New 1962 Campaign
            </button>
          </footer>
        </div>
      {/if}
    </section>
  </div>
{/if}

<style>
  .upkeep-layer {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 74%, transparent);
    padding: 1.5rem;
  }

  .upkeep-sheet {
    width: min(94vw, 54rem);
    max-height: 84dvh;
    display: grid;
    grid-template-rows: auto auto 1fr auto;
    gap: 0.9rem;
    padding: 1.35rem 1.6rem;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1.5px solid var(--border-paper);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .upkeep-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid var(--ink-paper);
    padding-bottom: 0.65rem;
  }

  .eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  h2 {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    font-size: 1.85rem;
    line-height: 1;
  }

  .peek-btn {
    padding: 0.35rem 0.7rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    cursor: pointer;
  }

  .reason {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.95rem;
  }

  .obj-summary {
    display: grid;
    gap: 0.4rem;
  }

  .obj-line {
    display: flex;
    justify-content: space-between;
    padding: 0.5rem 0.7rem;
    background: var(--surface-security-paper);
    border-left: 4px solid var(--signal-espionage);
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
  }

  .obj-line.ok {
    border-left-color: var(--signal-positive);
  }

  .budget-bar {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }

  .budget-bar div {
    padding: 0.5rem 0.7rem;
    background: var(--surface-manila-deep);
    border: 1px solid var(--border-paper);
  }

  .budget-bar span {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    color: var(--ink-paper-muted);
    text-transform: uppercase;
  }

  .budget-bar strong {
    font-family: var(--font-display);
    font-size: 1.05rem;
  }

  .bought-strip {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .lbl {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .bought-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .bought-chip {
    padding: 0.25rem 0.55rem;
    border: 1px solid var(--ink-paper);
    background: var(--surface-security-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    cursor: pointer;
  }

  .shop-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 0.45rem;
    overflow-y: auto;
    padding-right: 0.2rem;
  }

  .buy-btn {
    padding: 0.45rem 0.65rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-security-paper);
    color: var(--ink-paper);
    text-align: left;
    font-size: 0.78rem;
    cursor: pointer;
  }

  .buy-btn:hover {
    border-color: var(--ink-paper);
    background: var(--surface-manila-deep);
  }

  .sheet-foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding-top: 0.75rem;
    border-top: 1px dashed var(--border-paper);
  }

  .done-note,
  .sub-note,
  .empty {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-paper-muted);
  }

  .finish-btns {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .primary-btn {
    padding: 0.55rem 1.05rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .primary-btn:hover {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }

  .return-pill {
    position: fixed;
    top: 4.2rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-cover);
    padding: 0.5rem 1.1rem;
    border: 2px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--signal-attention);
    font-family: var(--font-display);
    text-transform: uppercase;
    cursor: pointer;
  }
</style>
