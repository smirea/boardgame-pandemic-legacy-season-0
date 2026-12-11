<script lang="ts">
  import { PASSPORT_COLORS, SEAT_IDS, type PassportColor, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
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

  let peekingBoard = $state(false);
  let editingPlayer = $state<string | null>(null);
  let nameDraft = $state("");
  let copiedInvite = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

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
    if (editingPlayer !== playerId) return;
    const cleaned = nameDraft.trim();
    editingPlayer = null;
    if (!cleaned) return;
    session.renameSeat(playerId, cleaned);
    soundscape.playFoley("typewriter");
  }

  function assignPassport(seatId: SeatId, passport: PassportColor) {
    if (spectator) return;
    const err = session.sendAsActive((player) => ({
      type: "ASSIGN_PASSPORT",
      player,
      seat: seatId,
      passport,
    }));
    soundscape.playFoley(err ? "ui-reject" : "paper-slide");
  }

  function takeSeat(seatId: SeatId) {
    if (spectator) return;
    const myCurrent = seats.find((s) => s.player === session.player);
    const occupied = seats.some((s) => s.seat === seatId);
    if (myCurrent) {
      session.send({ type: "SEAT", player: session.player, seat: seatId });
    } else if (occupied) {
      session.send({ type: "TAKE_SEAT", player: session.player, name: storedName(), seat: seatId });
    } else {
      session.send({ type: "JOIN", player: session.player, name: storedName(), seat: seatId });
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

<!-- Effortless step-aside toggle so players can inspect the entire 3D world map before launching -->
{#if peekingBoard}
  <div class="peek-return">
    <PaperSheet {palette} stock="manila" elevated tilt={-0.3} seed={17}>
      <button
        type="button"
        class="peek-btn"
        onclick={() => {
          peekingBoard = false;
          soundscape.playFoley("paper-slide");
        }}
        data-testid="return-to-briefing"
      >
        Return to Briefing
      </button>
    </PaperSheet>
  </div>
{:else}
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
      <PaperSheet {palette} stock="manila" elevated tilt={-0.35} seed={43}>
        <section class="dossier" aria-label="Mission briefing room">
          <header class="dossier-head">
            <div class="head-meta">
              <div class="head-kicker-row">
                <span class="classified-stamp">
                  {campaign.branch === "sabik" ? "ZODIAC DIRECTIVE" : "CIA · 1962"}
                </span>
                <span class="month-pill">{campaign.monthName}</span>
                {#if campaign.month > 0 && campaign.attempt === 2}
                  <span class="attempt-pill">2ND ATTEMPT</span>
                {/if}
                {#if campaign.month > 0}
                  <span class="campaign-tally">
                    Fund {campaign.funding} · {view.campaignStats.succeedingCount}S {view.campaignStats.adequateCount}A {view.campaignStats.failingCount}F
                  </span>
                {/if}
              </div>
              <h1 class="operation-title">{session.roomTitle || "Operation MEDUSA"}</h1>
            </div>

            <div class="head-controls">
              {#if session.room}
                <span class="room-code">{session.room}</span>
                <button type="button" class="util-btn" onclick={copyInviteLink} data-testid="copy-invite">
                  {copiedInvite ? "Copied" : "Copy Invite"}
                </button>
              {/if}
              <button
                type="button"
                class="util-btn"
                onclick={() => {
                  peekingBoard = true;
                  soundscape.playFoley("paper-slide");
                }}
                data-testid="inspect-board-btn"
              >
                Inspect Board
              </button>
              {#if onleave}
                <button type="button" class="util-btn" onclick={onleave} data-testid="leave-to-lobby">
                  Lobby
                </button>
              {/if}
            </div>
          </header>

          <div class="operative-spread" role="list" aria-label="Operatives">
            {#each seats as entry (entry.seat)}
              {@const passport = passportForSeat(view, entry.seat)}
              {@const identity = agentRoster[passport]}
              {@const isSelf = entry.player === session.player}
              {@const canEditName = !spectator && (session.mode === "solo" || isSelf)}
              <article
                class="operative-slip"
                style:--seat-accent={seatColorVar(passport)}
                {@attach feedback("SeatCard", () => ({
                  seat: entry.seat,
                  name: entry.name,
                  passport,
                }))}
              >
                <div class="portrait-standee">
                  <AgentPortrait {palette} seat={passport} size="md" transparent />
                </div>

                <div class="operative-body">
                  <div class="operative-top">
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
                          autocomplete="off"
                          maxlength="24"
                          aria-label="Operative name"
                          onblur={() => commitRename(entry.player)}
                        />
                      </form>
                    {:else}
                      <strong class="operative-name">{entry.name}</strong>
                      {#if canEditName}
                        <button
                          type="button"
                          class="inline-action"
                          onclick={() => startRename(entry.player, entry.name)}
                        >
                          Rename
                        </button>
                      {/if}
                    {/if}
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

                  <span class="codename-line">{identity.surname}</span>

                  <div class="passport-swatches" role="group" aria-label={`Passport for ${entry.name}`}>
                    {#each PASSPORT_COLORS as color (color)}
                      <button
                        type="button"
                        class="passport-badge"
                        data-color={color}
                        data-testid={`assign-passport-${entry.seat}-${color}`}
                        aria-pressed={passport === color}
                        disabled={spectator}
                        onclick={() => assignPassport(entry.seat, color)}
                      >
                        <span class="badge-spine" data-color={color} aria-hidden="true"></span>
                        <span class="badge-label">{color}</span>
                      </button>
                    {/each}
                  </div>
                </div>
              </article>
            {/each}

            {#if seats.length < 4 && !spectator}
              {#if session.canManageSeats}
                <button
                  type="button"
                  class="add-operative-slot"
                  onclick={() => {
                    session.addSoloSeat();
                    soundscape.playFoley("paper-slide");
                  }}
                  data-testid="add-solo-seat"
                >
                  <span>+ Add Operative</span>
                </button>
              {:else}
                {#each SEAT_IDS.filter((id) => !seats.some((s) => s.seat === id)).slice(0, 1) as openId (openId)}
                  <button
                    type="button"
                    class="add-operative-slot"
                    onclick={() => takeSeat(openId)}
                  >
                    <span>Claim Seat {seatNumber(openId)}</span>
                  </button>
                {/each}
              {/if}
            {/if}
          </div>

          {#if campaign.door14State === "ignored"}
            <div class="briefcase-alert" role="alert">
              <div class="briefcase-copy">
                <InlineSymbol id="debrief" size="lg" />
                <strong>UNATTENDED BRIEFCASE · DOOR 14</strong>
              </div>
              <div class="briefcase-actions">
                <button type="button" class="primary-btn" disabled={spectator} onclick={() => resolveBriefcase("open")}>
                  Open (Door 19)
                </button>
                <button type="button" class="danger-btn" disabled={spectator} onclick={() => resolveBriefcase("blow-up")}>
                  Detonate (Door 24)
                </button>
              </div>
            </div>
          {/if}

          <footer class="dossier-foot">
            {#if seats.length < 2}
              <span class="warn-text">Minimum 2 operatives required.</span>
            {:else}
              <span></span>
            {/if}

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
{/if}

<style>
  .peek-return {
    position: fixed;
    top: 0.75rem;
    right: 1rem;
    z-index: var(--z-cover);
    animation: dossier-enter var(--duration-fast) var(--ease-mechanical) both;
  }

  .peek-btn {
    padding: var(--space-2) var(--space-4);
    border: 0;
    background: transparent;
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .table-lobby-overlay {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
    padding: var(--space-5);
    background: color-mix(in srgb, var(--surface-desk) 38%, transparent);
    pointer-events: auto;
  }

  .briefing-frame {
    width: min(53rem, calc(100vw - 2.5rem));
    animation: dossier-enter var(--duration-standard) var(--ease-mechanical) both;
  }

  .dossier {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5) var(--space-6) var(--space-5);
    color: var(--ink-paper);
  }

  .dossier-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
    padding-bottom: var(--space-3);
    border-bottom: 2px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
  }

  .head-meta {
    display: grid;
    gap: var(--space-1);
  }

  .head-kicker-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .classified-stamp {
    padding: var(--space-0-5) var(--space-2);
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .month-pill {
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--surface-blueprint-deep);
  }

  .attempt-pill {
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--signal-classified-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .campaign-tally {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sm);
    color: var(--ink-paper-muted);
  }

  .operation-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-3xl);
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .head-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .room-code {
    padding: var(--space-1) var(--space-2-5);
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sm);
    font-weight: 700;
    letter-spacing: 0.08em;
  }

  .util-btn,
  .secondary-btn {
    padding: var(--space-1-5) var(--space-3);
    border: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  .util-btn:hover,
  .secondary-btn:hover {
    background: var(--surface-sticker);
    border-color: var(--ink-paper);
  }

  .operative-spread {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4) var(--space-3-5);
    padding-top: var(--space-2);
  }

  .operative-slip {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: end;
    gap: var(--space-2-5);
    padding: var(--space-2) var(--space-3) var(--space-2-5) var(--space-2);
    background: color-mix(in srgb, var(--surface-sticker) 86%, transparent);
    border-left: 4px solid var(--seat-accent);
    box-shadow: var(--shadow-slip);
    overflow: visible;
    animation: dossier-enter var(--duration-fast) var(--ease-mechanical) both;
  }

  .portrait-standee {
    margin-top: calc(-1 * var(--space-5));
    margin-bottom: calc(-1 * var(--space-1));
    display: flex;
    align-items: flex-end;
    justify-content: center;
    filter: drop-shadow(0 4px 6px color-mix(in srgb, var(--surface-desk) 42%, transparent));
  }

  .operative-body {
    display: grid;
    gap: var(--space-1);
  }

  .operative-top {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
  }

  .operative-name {
    font-family: var(--font-ui);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    color: var(--ink-paper);
  }

  .codename-line {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-sm);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .inline-action,
  .remove-btn {
    padding: var(--space-0-5) var(--space-1);
    border: 0;
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .remove-btn {
    margin-left: auto;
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
    width: 10rem;
    padding: var(--space-0-5) var(--space-1-5);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-ui);
    font-size: var(--font-size-sm);
    font-weight: 600;
  }

  .passport-swatches {
    display: flex;
    flex-wrap: nowrap;
    gap: var(--space-1);
    padding-top: var(--space-1-5);
  }

  .passport-badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2) var(--space-1) var(--space-1);
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .passport-badge:hover:not(:disabled) {
    transform: translateY(-1px);
    border-color: var(--ink-paper);
  }

  .passport-badge[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    border-color: var(--ink-paper);
    transform: translateY(-1px);
  }

  .passport-badge[aria-pressed="true"][data-color="green"] {
    background: var(--surface-passport-allied);
    border-color: var(--surface-passport-allied);
  }

  .passport-badge[aria-pressed="true"][data-color="pink"] {
    background: color-mix(in srgb, var(--seat-pink) 72%, var(--ink-paper));
    border-color: var(--seat-pink);
  }

  .passport-badge[aria-pressed="true"][data-color="white"] {
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    border-color: var(--ink-paper);
    box-shadow: inset 0 0 0 1.5px var(--ink-paper);
  }

  .badge-spine {
    width: 0.42rem;
    height: 1.05rem;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 45%, transparent);
  }

  .badge-spine[data-color="black"] {
    background: var(--seat-black);
    border-color: var(--seat-black-rim);
  }

  .badge-spine[data-color="green"] {
    background: var(--seat-green);
  }

  .badge-spine[data-color="pink"] {
    background: var(--seat-pink);
  }

  .badge-spine[data-color="white"] {
    background: var(--seat-white);
    border-color: var(--seat-white-rim);
  }

  .add-operative-slot {
    display: grid;
    place-items: center;
    min-height: 5.2rem;
    border: 1.5px dashed color-mix(in srgb, var(--ink-paper) 36%, transparent);
    background: color-mix(in srgb, var(--surface-manila-deep) 40%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  .add-operative-slot:hover {
    background: color-mix(in srgb, var(--surface-sticker) 75%, transparent);
    border-color: var(--ink-paper);
  }

  .briefcase-alert {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-2-5) var(--space-3-5);
    background: color-mix(in srgb, var(--signal-classified) 16%, var(--surface-map-margin));
    border: 1.5px solid var(--signal-classified-deep);
  }

  .briefcase-copy {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    letter-spacing: 0.06em;
    color: var(--signal-espionage-deep);
  }

  .briefcase-actions {
    display: flex;
    gap: var(--space-2);
  }

  .dossier-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding-top: var(--space-3);
    border-top: 2px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
  }

  .warn-text {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--signal-espionage-deep);
    font-weight: 700;
  }

  .foot-actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .primary-btn,
  .danger-btn {
    padding: var(--space-2) var(--space-5);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-base);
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

  @keyframes dossier-enter {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
</style>
