<script lang="ts">
  import { PASSPORT_COLORS } from "@repo/game";
  import type { PassportColor, SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { scenePlate } from "#lib/assets/index.ts";
  import SymbolIcon from "#lib/cards/SymbolIcon.svelte";
  import { SEAT_TOKENS, cssVar } from "#lib/design/tokens.ts";
  import { presentFeedback } from "#lib/feedback.ts";
  import type { TableSession } from "#lib/session/session.svelte";

  type Props = {
    session: TableSession;
  };

  let { session }: Props = $props();
  let newAgentName = $state("");
  let importInput = $state<HTMLInputElement>();

  const view = $derived(session.view);
  const seats = $derived(view.table.seats);
  const campaign = $derived(view.campaign);
  const lead = $derived(seats[0]?.player ?? "p1");

  const passportBySeat = $derived.by(() => {
    const map = new Map<SeatId, PassportColor | null>();
    for (const entry of session.world.campaign.seating) {
      map.set(entry.seat, entry.passport);
    }
    return map;
  });

  function addAgent() {
    if (seats.length >= 4) return;
    const nextNum = seats.length + 1;
    let id = `p${nextNum}`;
    while (seats.some((s) => s.player === id)) id = `${id}x`;
    const name = newAgentName.trim() || `Agent ${nextNum}`;
    session.dispatch({ type: "JOIN", player: id, name });
    newAgentName = "";
  }

  function removeAgent(player: string) {
    if (seats.length <= 2) return;
    session.dispatch({ type: "LEAVE", player });
  }

  function assignPassport(seat: SeatId, color: PassportColor) {
    session.dispatch({ type: "ASSIGN_PASSPORT", player: lead, seat, passport: color });
  }

  async function onImportFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    await session.importSave(file);
    input.value = "";
  }

  const startError = $derived(session.check({ type: "START_GAME", player: lead }));
  const janError = $derived(
    campaign.month === 0 ? session.check({ type: "BEGIN_JANUARY", player: lead }) : "Already past Prologue",
  );
</script>

<main
  class="lobby-desk"
  {@attach feedback("Lobby Desk", () => ({
    month: campaign.month,
    seats: seats.length,
    sandbox: session.activeSandbox,
  }))}
>
  <img
    class="lobby-backdrop"
    src={scenePlate("langley-1962").src}
    alt=""
    aria-hidden="true"
  />
  <div class="dossier-sheet">
    {#if session.activeSandbox}
      <div class="sandbox-banner" role="status">
        <span>DEBUG SANDBOX ACTIVE ({session.activeSandbox}) — your persisted campaign save is untouched.</span>
        <button type="button" class="sandbox-exit" onclick={() => session.exitSandbox()}>
          Exit Sandbox
        </button>
      </div>
    {/if}
    <header class="dossier-head">
      <div>
        <p class="eyebrow">DEPARTMENT OF SABOTAGE · FIELD MANUAL N4245.3 · 1962</p>
        <h1>PANDEMIC LEGACY: SEASON 0</h1>
      </div>
      <div class="month-stamp">
        <span>{campaign.monthName.toUpperCase()}</span>
        {#if campaign.month > 0}
          <small>ATTEMPT {campaign.attempt} · FUNDING {campaign.funding}</small>
        {:else}
          <small>TRAINING BRIEFING</small>
        {/if}
      </div>
    </header>

    <div class="lobby-grid">
      <section class="roster-col">
        <div class="col-head">
          <h2>OPERATIVE ROSTER ({seats.length}/4)</h2>
          <span class="hint">2–4 Agents · Passports locked at briefing</span>
        </div>

        <ul class="seat-list">
          {#each seats as s (s.seat)}
            {@const currentColor = passportBySeat.get(s.seat) ?? session.seatColor(s.seat)}
            <li class="seat-row">
              <div class="seat-id">
                <span
                  class="pawn-dot"
                  style:background={cssVar(SEAT_TOKENS[currentColor].colorToken)}
                  style:border-color={SEAT_TOKENS[currentColor].rimToken
                    ? cssVar(SEAT_TOKENS[currentColor].rimToken)
                    : "var(--ink-paper)"}
                ></span>
                <div>
                  <strong>{s.name}</strong>
                  <span class="seat-tag">{s.seat.toUpperCase()}</span>
                </div>
              </div>

              <div class="passport-swatches" role="group" aria-label={`Passport color for ${s.name}`}>
                {#each PASSPORT_COLORS as color (color)}
                  {@const token = SEAT_TOKENS[color]}
                  <button
                    type="button"
                    class="swatch"
                    class:active={currentColor === color}
                    style:background={cssVar(token.colorToken)}
                    aria-label={token.label}
                    onclick={() => assignPassport(s.seat, color)}
                  ></button>
                {/each}
              </div>

              {#if seats.length > 2}
                <button type="button" class="remove-btn" onclick={() => removeAgent(s.player)}>
                  Remove
                </button>
              {/if}
            </li>
          {/each}
        </ul>

        {#if seats.length < 4}
          <form
            class="add-row"
            onsubmit={(e) => {
              e.preventDefault();
              addAgent();
            }}
          >
            <input
              type="text"
              bind:value={newAgentName}
              placeholder="Recruit agent codename..."
              autocomplete="off"
            />
            <button type="submit" class="secondary-btn">Add Agent</button>
          </form>
        {/if}
      </section>

      <section class="campaign-col">
        <div class="col-head">
          <h2>MISSION DISPATCH</h2>
          <span class="hint">Branch: {campaign.branch.toUpperCase()}</span>
        </div>

        <div class="status-ledger">
          <div>
            <span>Month</span>
            <strong>{campaign.monthName}</strong>
          </div>
          <div>
            <span>Funding</span>
            <strong>{campaign.funding}</strong>
          </div>
          <div>
            <span>Boxes Opened</span>
            <strong>{campaign.openedBoxes.length} / 8</strong>
          </div>
          <div>
            <span>Completed Months</span>
            <strong>{campaign.results.length}</strong>
          </div>
        </div>

        <div class="launch-actions">
          <button
            type="button"
            class="primary-btn"
            disabled={startError !== null}
            onclick={() => session.dispatch({ type: "START_GAME", player: lead })}
          >
            <SymbolIcon kind="allied" size={18} />
            {campaign.month === 0 ? "Launch Prologue Mission" : `Start ${campaign.monthName}`}
          </button>

          {#if campaign.month === 0 && janError === null}
            <button
              type="button"
              class="secondary-btn"
              onclick={() => session.dispatch({ type: "BEGIN_JANUARY", player: lead })}
            >
              Skip Prologue → Begin January 1962
            </button>
          {/if}
        </div>

        <div class="utility-row">
          <button type="button" class="ghost-btn" onclick={() => session.exportSave()}>
            Export Save
          </button>
          <button type="button" class="ghost-btn" onclick={() => importInput?.click()}>
            Import Save
          </button>
          <input
            bind:this={importInput}
            type="file"
            accept="application/json"
            class="sr-input"
            onchange={onImportFile}
          />
          <button type="button" class="ghost-btn" onclick={() => session.resetCampaign(3)}>
            New Campaign
          </button>
          <button type="button" class="ghost-btn" onclick={() => void presentFeedback()}>
            Feedback
          </button>
          <a href="/debug" class="ghost-btn">Debug Scenarios</a>
        </div>
      </section>
    </div>
  </div>
</main>

<style>
  .lobby-desk {
    position: relative;
    width: 100vw;
    height: 100dvh;
    overflow: hidden;
    display: grid;
    place-items: center;
    padding: 1.5rem;
    background:
      radial-gradient(ellipse 75% 65% at 50% 45%, color-mix(in srgb, var(--surface-map-ocean) 22%, transparent), transparent 72%),
      var(--surface-desk);
  }

  .lobby-backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.22;
    pointer-events: none;
  }

  .dossier-sheet {
    position: relative;
    z-index: 1;
    width: min(100%, 60rem);
    padding: 1.75rem 2rem;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1px solid var(--border-paper);
    box-shadow: var(--shadow-document);
    display: grid;
    gap: 1.35rem;
  }

  .dossier-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    border-bottom: 2px solid var(--ink-paper);
    padding-bottom: 0.9rem;
  }

  .sandbox-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.5rem 0.75rem;
    border: 1.5px solid var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 16%, var(--surface-desk));
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
  }

  .sandbox-exit {
    padding: 0.25rem 0.65rem;
    border: 1px solid var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    cursor: pointer;
    flex-shrink: 0;
  }

  .eyebrow {
    margin: 0 0 0.25rem;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    letter-spacing: 0.12em;
    color: var(--ink-paper-muted);
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2rem, 4vw, 3rem);
    font-weight: 800;
    letter-spacing: 0.03em;
    line-height: 0.95;
  }

  .month-stamp {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    padding: 0.35rem 0.75rem;
    border: 2px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    transform: rotate(-2deg);
  }

  .month-stamp span {
    font-size: 0.95rem;
    font-weight: 700;
    letter-spacing: 0.1em;
  }

  .month-stamp small {
    font-size: 0.66rem;
    letter-spacing: 0.08em;
  }

  .lobby-grid {
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 1.6rem;
  }

  .col-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 1px dashed var(--border-paper);
    padding-bottom: 0.35rem;
    margin-bottom: 0.75rem;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.05rem;
    letter-spacing: 0.05em;
  }

  .hint {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-paper-muted);
  }

  .seat-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }

  .seat-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.55rem 0.7rem;
    background: var(--surface-security-paper);
    border: 1px solid var(--border-paper);
  }

  .seat-id {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .pawn-dot {
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
    border: 2px solid var(--ink-paper);
    flex-shrink: 0;
  }

  .seat-id strong {
    display: block;
    font-size: 0.92rem;
    line-height: 1.1;
  }

  .seat-tag {
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    color: var(--ink-paper-muted);
  }

  .passport-swatches {
    display: flex;
    gap: 0.3rem;
  }

  .swatch {
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 50%;
    border: 1.5px solid var(--ink-paper);
    cursor: pointer;
    opacity: 0.5;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .swatch.active {
    opacity: 1;
    transform: scale(1.16);
    box-shadow: 0 0 0 2px var(--signal-classified);
  }

  .remove-btn {
    border: 1px solid var(--border-paper);
    background: transparent;
    color: var(--ink-paper-muted);
    padding: 0.2rem 0.45rem;
    font-size: 0.72rem;
    cursor: pointer;
  }

  .remove-btn:hover {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .add-row {
    margin-top: 0.7rem;
    display: flex;
    gap: 0.5rem;
  }

  .add-row input {
    flex: 1;
    padding: 0.45rem 0.65rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-security-paper);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.85rem;
  }

  .status-ledger {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.55rem;
    margin-bottom: 1rem;
  }

  .status-ledger div {
    padding: 0.55rem 0.7rem;
    background: var(--surface-manila-deep);
    border: 1px solid var(--border-paper);
  }

  .status-ledger span {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    color: var(--ink-paper-muted);
    text-transform: uppercase;
  }

  .status-ledger strong {
    font-family: var(--font-display);
    font-size: 1.2rem;
    letter-spacing: 0.03em;
  }

  .launch-actions {
    display: grid;
    gap: 0.6rem;
    margin-bottom: 1rem;
  }

  .primary-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    padding: 0.75rem 1.1rem;
    border: 2px solid var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .primary-btn:hover:not(:disabled) {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }

  .primary-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .secondary-btn {
    padding: 0.5rem 0.9rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    font-weight: 600;
    font-size: 0.85rem;
    cursor: pointer;
  }

  .secondary-btn:hover {
    background: var(--surface-security-paper);
  }

  .utility-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    padding-top: 0.75rem;
    border-top: 1px dashed var(--border-paper);
  }

  .ghost-btn {
    padding: 0.3rem 0.6rem;
    border: 1px solid var(--border-paper);
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    text-decoration: none;
    cursor: pointer;
  }

  .ghost-btn:hover {
    color: var(--ink-paper);
    border-color: var(--ink-paper);
  }

  .sr-input {
    display: none;
  }

  @media (max-width: 720px) {
    .lobby-desk {
      height: auto;
      min-height: 100dvh;
      overflow-y: auto;
      overflow-x: hidden;
      place-items: start center;
      padding: 0.75rem;
    }

    .dossier-sheet {
      width: 100%;
      max-width: 100%;
      padding: 1rem;
      gap: 1rem;
    }

    .dossier-head {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.55rem;
    }

    .month-stamp {
      align-items: flex-start;
      transform: none;
    }

    .lobby-grid {
      grid-template-columns: 1fr;
      gap: 1.15rem;
    }

    .seat-row {
      flex-wrap: wrap;
      gap: 0.45rem;
    }

    .add-row {
      flex-direction: column;
    }
  }
</style>
