<script lang="ts">
  import { PASSPORT_COLORS, SEAT_IDS, type PassportColor, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { storedName } from "#lib/session/stored.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { passportForSeat } from "./seatHelpers.ts";

  let {
    session,
    palette,
    spectator = false,
    onleave,
  }: {
    session: SessionView;
    palette: Palette;
    spectator?: boolean;
    onleave?: () => void;
  } = $props();

  const view = $derived(session.view!);
  const campaign = $derived(view.campaign);
  const seats = $derived(view.table.seats);
  const canStart = $derived(!spectator && seats.length >= 2 && campaign.door14State !== "ignored");

  let editingPlayer = $state<string | null>(null);
  let nameDraft = $state("");
  let copiedInvite = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  const connectedPeerIds = $derived(new Set(session.peers.filter((p) => p.connected).map((p) => p.id)));

  const seatNumber = (seatId: SeatId) => seatId.replace(/^seat-/, "");

  const seatColorVar = (color: PassportColor) =>
    color === "black"
      ? "var(--seat-black-rim)"
      : color === "white"
        ? "var(--seat-white-rim)"
        : `var(--seat-${color})`;

  function startRename(playerId: string, currentName: string) {
    editingPlayer = playerId;
    nameDraft = currentName;
  }

  function commitRename(playerId: string) {
    const cleaned = nameDraft.trim();
    editingPlayer = null;
    if (!cleaned) return;
    session.renameSeat(playerId, cleaned);
    soundscape.playFoley("typewriter");
  }

  function assignPassport(seatId: SeatId, passport: PassportColor) {
    if (spectator) return;
    session.sendAsActive((player) => ({
      type: "ASSIGN_PASSPORT",
      player,
      seat: seatId,
      passport,
    }));
    soundscape.playFoley("paper-slide");
  }

  function takeSeat(seatId: SeatId) {
    if (spectator) return;
    const myCurrent = seats.find((s) => s.player === session.player);
    if (myCurrent) {
      session.send({ type: "SEAT", player: session.player, seat: seatId });
    } else {
      session.send({ type: "TAKE_SEAT", player: session.player, name: storedName(), seat: seatId });
    }
    soundscape.playFoley("paper-slide");
  }

  function startMission() {
    if (!canStart) return;
    soundscape.playFoley("stamp-thump");
    session.sendAsActive((player) => ({ type: "START_GAME", player }));
  }

  function skipToJanuary() {
    if (spectator || campaign.month !== 0) return;
    soundscape.playFoley("folder-tuck");
    session.sendAsActive((player) => ({ type: "BEGIN_JANUARY", player }));
  }

  function resolveBriefcase(choice: "open" | "blow-up") {
    if (spectator) return;
    soundscape.playFoley(choice === "blow-up" ? "briefcase-blast" : "briefcase-clasp");
    session.sendAsActive((player) => ({ type: "RESOLVE_DOOR_14", player, choice }));
  }

  async function copyInviteLink() {
    if (!session.room || typeof navigator === "undefined" || !navigator.clipboard) return;
    const url = new URL(location.href);
    url.searchParams.set("room", session.room);
    await navigator.clipboard.writeText(url.toString()).catch(() => {});
    copiedInvite = true;
    soundscape.playFoley("radio-click");
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copiedInvite = false;
    }, 2000);
  }
</script>

<div
  class="table-lobby-overlay"
  {@attach feedback("TableLobby", () => ({
    month: campaign.month,
    monthName: campaign.monthName,
    seats: seats.length,
    mode: session.mode,
    branch: campaign.branch,
  }))}
>
  <div class="briefing-frame">
    <PaperSheet {palette} stock="manila" coffeeRing elevated tilt={-0.35} seed={43}>
      <section class="dossier" aria-label="Mission briefing room">
        <header class="dossier-head">
          <div class="head-meta">
            <span class="classified-stamp">
              {#if campaign.branch === "sabik"}
                ZODIAC DIRECTIVE
              {:else}
                CIA SITUATION ROOM · 1962
              {/if}
            </span>
            <h1 class="operation-title">{session.roomTitle || "Operation MEDUSA"}</h1>
            <p class="operation-sub">
              <strong>{campaign.monthName}</strong>
              {#if campaign.month > 0 && campaign.attempt === 2}
                <span class="attempt-pill">2ND ATTEMPT</span>
              {/if}
              <span class="sep" aria-hidden="true">·</span>
              {#if campaign.month === 0}
                Training Mission (non-permanent warm-up before January)
              {:else}
                Funding {campaign.funding} · {view.campaignStats.succeedingCount} Succeeding ·
                {view.campaignStats.adequateCount} Adequate · {view.campaignStats.failingCount} Failing
              {/if}
            </p>
          </div>

          <div class="head-controls">
            {#if session.mode === "solo"}
              <span class="mode-badge">SOLO TABLE</span>
            {:else if session.room}
              <span class="mode-badge">
                {session.mode === "host" ? "HOST" : "GUEST"} · {session.room}
              </span>
              <button type="button" class="util-btn" onclick={copyInviteLink} data-testid="copy-invite">
                {copiedInvite ? "Copied Link" : "Copy Invite"}
              </button>
            {/if}
            {#if onleave}
              <button type="button" class="util-btn" onclick={onleave} data-testid="leave-to-lobby">
                Lobby
              </button>
            {/if}
          </div>
        </header>

        <div class="roster-header">
          <h2 class="section-label">OPERATIVE ROSTER ({seats.length} / 4 SEATS)</h2>
          {#if session.canManageSeats && !spectator && seats.length < 4}
            <button
              type="button"
              class="add-seat-btn"
              onclick={() => {
                session.addSoloSeat();
                soundscape.playFoley("paper-slide");
              }}
              data-testid="add-solo-seat"
            >
              + Add Operative
            </button>
          {/if}
        </div>

        <div class="seat-grid" role="list" aria-label="Operative seats">
          {#each SEAT_IDS as seatId (seatId)}
            {@const entry = seats.find((s) => s.seat === seatId) ?? null}
            {#if entry}
              {@const passport = passportForSeat(view, seatId)}
              {@const identity = agentRoster[passport]}
              {@const isSelf = entry.player === session.player}
              {@const canEditName = !spectator && (session.mode === "solo" || isSelf)}
              {@const isOnline =
                session.mode === "solo" ||
                isSelf ||
                connectedPeerIds.has(entry.player as unknown as typeof session.peers[number]["id"])}
              <article
                class="seat-card"
                class:self={isSelf}
                style:--seat-accent={seatColorVar(passport)}
                {@attach feedback("SeatCard", () => ({
                  seat: seatId,
                  name: entry.name,
                  passport,
                }))}
              >
                <div class="seat-top">
                  <div class="seat-identity">
                    <span class="seat-swatch" data-color={passport} aria-hidden="true"></span>
                    <div class="seat-names">
                      {#if editingPlayer === entry.player}
                        <form
                          class="rename-form"
                          onsubmit={(e) => {
                            e.preventDefault();
                            commitRename(entry.player);
                          }}
                        >
                          <!-- svelte-ignore a11y_autofocus -->
                          <input
                            class="rename-input"
                            bind:value={nameDraft}
                            autofocus
                            maxlength="24"
                            aria-label="Operative name"
                            onblur={() => commitRename(entry.player)}
                          />
                        </form>
                      {:else}
                        <div class="seat-name-row">
                          <strong class="seat-player-name">{entry.name}</strong>
                          {#if canEditName}
                            <button
                              type="button"
                              class="inline-action"
                              onclick={() => startRename(entry.player, entry.name)}
                            >
                              Rename
                            </button>
                          {/if}
                        </div>
                      {/if}
                      <span class="seat-meta">
                        Seat {seatNumber(seatId)} · {identity.surname} · {isOnline ? "Ready" : "Offline"}
                      </span>
                    </div>
                  </div>

                  {#if session.canManageSeats && !spectator && seats.length > 2}
                    <button
                      type="button"
                      class="remove-btn"
                      aria-label={`Remove ${entry.name}`}
                      onclick={() => {
                        session.removeSoloSeat(entry.player);
                        soundscape.playFoley("paper-slide");
                      }}
                    >
                      Remove
                    </button>
                  {/if}
                </div>

                <div class="passport-row" role="group" aria-label={`Passport color for ${entry.name}`}>
                  <span class="passport-label">PASSPORT</span>
                  <div class="passport-chips">
                    {#each PASSPORT_COLORS as color (color)}
                      {@const takenBy = seats.find((s) => s.seat !== seatId && passportForSeat(view, s.seat) === color)}
                      <button
                        type="button"
                        class="passport-chip"
                        data-color={color}
                        aria-pressed={passport === color}
                        disabled={spectator}
                        onclick={() => assignPassport(seatId, color)}
                      >
                        <span class="chip-dot" data-color={color} aria-hidden="true"></span>
                        <span>{color}{takenBy ? " ⇄" : ""}</span>
                      </button>
                    {/each}
                  </div>
                </div>
              </article>
            {:else}
              <article class="seat-card empty">
                <div class="empty-inner">
                  <span class="empty-seat-id">OPEN SEAT {seatNumber(seatId)}</span>
                  {#if !spectator && session.mode !== "solo"}
                    <button type="button" class="util-btn" onclick={() => takeSeat(seatId)}>
                      Sit Here
                    </button>
                  {:else}
                    <span class="empty-hint">
                      {session.mode === "solo" ? "Optional operative slot" : "Waiting for peer"}
                    </span>
                  {/if}
                </div>
              </article>
            {/if}
          {/each}
        </div>

        {#if campaign.door14State === "ignored"}
          <div class="briefcase-alert" role="alert">
            <div class="briefcase-copy">
              <InlineSymbol id="debrief" size="1.1rem" />
              <div>
                <strong>UNATTENDED BRIEFCASE (DOOR 14)</strong>
                <p>The black New Zealand briefcase still sits on the desk. Decide before beginning the month.</p>
              </div>
            </div>
            <div class="briefcase-actions">
              <button type="button" class="primary-btn" disabled={spectator} onclick={() => resolveBriefcase("open")}>
                Open Briefcase (Door 19)
              </button>
              <button type="button" class="danger-btn" disabled={spectator} onclick={() => resolveBriefcase("blow-up")}>
                Blow It Up (Door 24)
              </button>
            </div>
          </div>
        {/if}

        <footer class="dossier-foot">
          <div class="foot-note">
            {#if seats.length < 2}
              <span class="warn-text">At least 2 operatives must be seated to launch.</span>
            {:else if campaign.month === 0}
              <span>Play the Prologue training mission first, or skip straight to January.</span>
            {:else}
              <span>All operatives stationed at the table. Review dossiers and launch when ready.</span>
            {/if}
          </div>

          <div class="foot-actions">
            {#if campaign.month === 0 && !spectator}
              <button
                type="button"
                class="secondary-btn"
                onclick={skipToJanuary}
                data-testid="skip-to-january"
              >
                Skip to January
              </button>
            {/if}
            <button
              type="button"
              class="primary-btn"
              disabled={!canStart}
              onclick={startMission}
              data-testid="start-mission"
            >
              {campaign.month === 0 ? "Begin Prologue" : `Begin ${campaign.monthName}`}
            </button>
          </div>
        </footer>
      </section>
    </PaperSheet>
  </div>
</div>

<style>
  .table-lobby-overlay {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
    padding: 1.25rem;
    background: color-mix(in srgb, var(--surface-desk) 56%, transparent);
    pointer-events: auto;
  }

  .briefing-frame {
    width: min(52rem, calc(100vw - 2.5rem));
  }

  .dossier {
    display: grid;
    gap: 0.9rem;
    padding: 1.25rem 1.45rem 1.2rem;
    color: var(--ink-paper);
  }

  .dossier-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 2px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .head-meta {
    display: grid;
    gap: 0.22rem;
  }

  .classified-stamp {
    display: inline-block;
    width: fit-content;
    padding: 0.1rem 0.42rem;
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .operation-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.95rem;
    font-weight: 800;
    line-height: 1.02;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .operation-sub {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    color: var(--ink-paper-muted);
  }

  .operation-sub strong {
    color: var(--ink-paper);
  }

  .attempt-pill {
    padding: 0.06rem 0.36rem;
    background: var(--signal-classified-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .sep {
    opacity: 0.5;
  }

  .head-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0.4rem;
  }

  .mode-badge {
    padding: 0.24rem 0.56rem;
    background: var(--surface-desk);
    color: var(--surface-manila);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .util-btn,
  .add-seat-btn,
  .secondary-btn {
    padding: 0.34rem 0.72rem;
    border: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 70%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .util-btn:hover,
  .add-seat-btn:hover,
  .secondary-btn:hover {
    background: var(--surface-map-margin);
    border-color: var(--ink-paper);
  }

  .roster-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .section-label {
    margin: 0;
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  .seat-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }

  .seat-card {
    display: grid;
    gap: 0.52rem;
    padding: 0.68rem 0.78rem;
    background: color-mix(in srgb, var(--surface-map-margin) 82%, transparent);
    border: 1.5px solid var(--border-paper);
    border-left: 4px solid var(--seat-accent);
  }

  .seat-card.self {
    background: var(--surface-sticker);
    border-color: color-mix(in srgb, var(--ink-paper) 42%, transparent);
    border-left: 4px solid var(--seat-accent);
  }

  .seat-card.empty {
    border-style: dashed;
    border-left-style: dashed;
    border-left-width: 1.5px;
    background: color-mix(in srgb, var(--surface-manila-deep) 44%, transparent);
    align-content: center;
  }

  .empty-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    min-height: 3.4rem;
  }

  .empty-seat-id {
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .empty-hint {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    color: var(--ink-paper-muted);
  }

  .seat-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .seat-identity {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .seat-swatch {
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    flex: none;
    border: 2px solid var(--ink-paper);
  }

  .seat-swatch[data-color="black"],
  .chip-dot[data-color="black"] {
    background: var(--seat-black);
    border-color: var(--seat-black-rim);
  }

  .seat-swatch[data-color="green"],
  .chip-dot[data-color="green"] {
    background: var(--seat-green);
  }

  .seat-swatch[data-color="pink"],
  .chip-dot[data-color="pink"] {
    background: var(--seat-pink);
  }

  .seat-swatch[data-color="white"],
  .chip-dot[data-color="white"] {
    background: var(--seat-white);
    border-color: var(--seat-white-rim);
  }

  .seat-names {
    display: grid;
    gap: 0.1rem;
  }

  .seat-name-row {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
  }

  .seat-player-name {
    font-family: var(--font-ui);
    font-size: 0.96rem;
    font-weight: 700;
    color: var(--ink-paper);
  }

  .seat-meta {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    color: var(--ink-paper-muted);
  }

  .inline-action,
  .remove-btn {
    padding: 0.1rem 0.34rem;
    border: 0;
    border-bottom: 1px solid color-mix(in srgb, var(--ink-paper) 35%, transparent);
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .inline-action:hover {
    color: var(--ink-paper);
    border-bottom-color: var(--ink-paper);
  }

  .remove-btn:hover {
    color: var(--signal-espionage-deep);
    border-bottom-color: var(--signal-espionage-deep);
  }

  .rename-form {
    display: flex;
  }

  .rename-input {
    width: 10.5rem;
    padding: 0.14rem 0.35rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-ui);
    font-size: 0.9rem;
    font-weight: 600;
  }

  .passport-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding-top: 0.36rem;
    border-top: 1px solid color-mix(in srgb, var(--ink-paper) 14%, transparent);
  }

  .passport-label {
    font-family: var(--font-display);
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .passport-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }

  .passport-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    padding: 0.16rem 0.42rem;
    border: 1px solid var(--border-paper);
    background: transparent;
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: capitalize;
    cursor: pointer;
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  .passport-chip[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-manila);
    border-color: var(--ink-paper);
  }

  .chip-dot {
    width: 0.58rem;
    height: 0.58rem;
    border-radius: 50%;
    border: 1px solid var(--ink-paper);
  }

  .briefcase-alert {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.68rem 0.85rem;
    background: color-mix(in srgb, var(--signal-classified) 16%, var(--surface-map-margin));
    border: 1.5px solid var(--signal-classified-deep);
  }

  .briefcase-copy {
    display: flex;
    align-items: flex-start;
    gap: 0.55rem;
  }

  .briefcase-copy strong {
    display: block;
    font-family: var(--font-display);
    font-size: 0.86rem;
    letter-spacing: 0.06em;
    color: var(--signal-espionage-deep);
  }

  .briefcase-copy p {
    margin: 0.12rem 0 0;
    font-size: 0.82rem;
    color: var(--ink-paper);
  }

  .briefcase-actions {
    display: flex;
    gap: 0.45rem;
    flex: none;
  }

  .dossier-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-top: 0.75rem;
    border-top: 2px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .foot-note {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-paper-muted);
  }

  .warn-text {
    color: var(--signal-espionage-deep);
    font-weight: 700;
  }

  .foot-actions {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    flex: none;
  }

  .primary-btn,
  .danger-btn {
    padding: 0.5rem 1.1rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.94rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .primary-btn:hover:not(:disabled) {
    background: var(--ink-stamp-allied);
    transform: translateY(-1px);
  }

  .primary-btn:disabled,
  .danger-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .danger-btn {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }

  .danger-btn:hover:not(:disabled) {
    background: var(--signal-espionage);
  }
</style>
