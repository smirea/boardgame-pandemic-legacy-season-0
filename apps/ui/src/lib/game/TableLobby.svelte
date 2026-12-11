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
    color === "black" ? "var(--seat-black-rim)" : color === "white" ? "var(--seat-white-rim)" : `var(--seat-${color})`;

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
      <section class="dossier" aria-label="Mission briefing room">
        <header class="dossier-head">
          <div class="head-meta">
            <div class="head-kicker-row">
              {#if campaign.branch === "sabik"}
                <span class="classified-stamp">ZODIAC DIRECTIVE</span>
              {/if}
              <span class="month-pill">{campaign.monthName}</span>
              {#if campaign.month > 0 && campaign.attempt === 2}
                <span class="attempt-pill">2ND ATTEMPT</span>
              {/if}
              {#if campaign.month > 0}
                <span class="campaign-tally">
                  Funding {campaign.funding} · {view.campaignStats.succeedingCount} successful · {view.campaignStats
                    .adequateCount} adequate · {view.campaignStats.failingCount} failed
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
              <button type="button" class="util-btn" onclick={onleave} data-testid="leave-to-lobby"> Lobby </button>
            {/if}
          </div>
        </header>

        <div class="operative-spread" role="list" aria-label="Operatives">
          {#each seats as entry, index (entry.seat)}
            {@const passport = passportForSeat(view, entry.seat)}
            {@const identity = agentRoster[passport]}
            {@const isSelf = entry.player === session.player}
            {@const canEditName = !spectator && (session.mode === "solo" || isSelf)}
            <article
              class="operative-slip"
              style:--position={index}
              style:--seat-accent={seatColorVar(passport)}
              {@attach feedback("SeatCard", () => ({
                seat: entry.seat,
                name: entry.name,
                passport,
              }))}
            >
              <div class="portrait-standee">
                <AgentPortrait {palette} seat={passport} size="lg" fill transparent />
              </div>

              <strong class="codename-line">{identity.surname}</strong>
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
                      <button type="button" class="inline-action" onclick={() => startRename(entry.player, entry.name)}>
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

                <div class="passport-swatches" role="group" aria-label={`Passport for ${entry.name}`}>
                  <span>Passport</span>
                  {#each PASSPORT_COLORS as color (color)}
                    <button
                      type="button"
                      class="passport-badge"
                      data-color={color}
                      data-testid={`assign-passport-${entry.seat}-${color}`}
                      aria-label={`${color} passport`}
                      aria-pressed={passport === color}
                      disabled={spectator || session.mode === "join"}
                      onclick={() => assignPassport(entry.seat, color)}
                    >
                      <span class="badge-spine" data-color={color} aria-hidden="true"></span>
                    </button>
                  {/each}
                </div>
              </div>
            </article>
          {/each}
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
          <div class="roster">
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
                  <button type="button" class="add-operative-slot" onclick={() => takeSeat(openId)}>
                    <span>Claim Seat {seatNumber(openId)}</span>
                  </button>
                {/each}
              {/if}
            {/if}

            {#if seats.length < 2}
              <span class="warn-text">Minimum 2 operatives required.</span>
            {/if}
          </div>

          <div class="foot-actions">
            {#if campaign.month === 0 && !spectator}
              <button type="button" class="secondary-btn" onclick={skipToJanuary} data-testid="skip-to-january">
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
    font-size: var(--font-size-button);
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
    background: color-mix(in srgb, var(--surface-desk) 56%, transparent);
    pointer-events: auto;
  }

  .briefing-frame {
    width: min(68rem, 90vw);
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
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-5);
    background: var(--surface-manila) url("./art/grain.svg");
    box-shadow: var(--shadow-lifted);
    transform: rotate(-0.6deg);
    align-items: center;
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
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .month-pill {
    font-family: var(--font-display);
    font-size: var(--font-size-control);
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
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
  }

  .operation-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-hero);
    font-style: italic;
    overflow-wrap: anywhere;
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
    font-size: var(--font-size-label);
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
    display: flex;
    align-items: end;
    justify-content: center;
    gap: var(--space-4);
    padding: var(--space-3) 0;
  }
  .operative-slip {
    --paper: var(--surface-lagoon);
    --angle: -2.5deg;
    position: relative;
    width: min(23%, 31vh);
    background: var(--surface-map-margin) url("./art/grain.svg");
    padding: var(--space-2);
    box-shadow:
      0 0.2rem var(--surface-manila-deep),
      var(--shadow-lifted);
    transform: rotate(var(--angle));
    animation: deal-in 500ms var(--ease-mechanical) calc(var(--position) * 86ms) backwards;
    transition: transform var(--duration-standard) var(--ease-mechanical);
  }
  .operative-slip:nth-child(even) {
    --angle: 2.4deg;
    --paper: var(--surface-vermilion);
  }
  .operative-slip:nth-child(3) {
    --angle: -1.4deg;
    --paper: var(--surface-saffron);
  }
  .operative-slip:nth-child(4) {
    --paper: var(--surface-blueprint-deep);
  }
  .operative-slip:hover,
  .operative-slip:focus-within {
    transform: translateY(-0.3rem) rotate(0deg);
    z-index: 1;
  }
  .portrait-standee {
    height: min(31vh, 17rem);
    display: grid;
    justify-items: center;
    align-items: start;
    overflow: hidden;
    background: var(--paper) url("./art/grain.svg");
    padding-top: var(--space-2);
  }
  .portrait-standee :global(.agent-portrait) {
    filter: contrast(1.09) saturate(1.15)
      drop-shadow(0.38rem 0.26rem 0 color-mix(in srgb, var(--ink-paper) 34%, transparent));
    height: min(35vh, 19rem);
    width: auto !important;
    max-width: none;
  }
  .operative-body {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-1) var(--space-1);
  }
  .operative-top {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-1);
  }
  .operative-name {
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--ink-paper);
    overflow-wrap: anywhere;
  }
  .codename-line {
    display: block;
    font-family: var(--font-display);
    font-weight: 800;
    font-size: var(--font-size-overlay-title);
    line-height: 1.1;
    text-transform: uppercase;
    color: var(--surface-map-margin);
    background: var(--ink-paper) url("./art/grain.svg");
    padding: var(--space-1) var(--space-2);
    border-left: 0.6rem solid var(--seat-accent);
    font-style: italic;
    overflow-wrap: anywhere;
  }
  @keyframes deal-in {
    from {
      transform: translate(-12vw, 15vh) rotate(-17deg) scale(0.74);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .operative-slip,
    .briefing-frame {
      animation: none;
      transition: none;
    }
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
    font-size: var(--font-size-control);
    font-weight: 600;
  }

  .passport-swatches {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    font: inherit;
  }
  .passport-swatches > span {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: var(--font-size-label);
    text-transform: uppercase;
    margin-right: auto;
  }
  .passport-badge {
    width: 1.6rem;
    height: 2rem;
    padding: 0;
    transition: transform var(--duration-fast) var(--ease-mechanical);
    cursor: pointer;
  }
  .passport-badge:hover:enabled {
    transform: rotate(6deg) translateY(-0.2rem);
  }
  .passport-badge[aria-pressed="true"] {
    transform: rotate(-6deg) translateY(-0.15rem);
    outline: 2px solid var(--surface-vermilion);
    outline-offset: 0.09rem;
  }
  .badge-spine {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    box-shadow:
      inset 0.25rem 0 color-mix(in srgb, var(--ink-paper) 17%, transparent),
      var(--shadow-slip);
    border-radius: 0 0.2rem 0.2rem 0;
    border: 1px solid var(--ink-paper);
    color: var(--surface-map-margin);
  }
  .badge-spine::after {
    content: "✦";
  }
  .badge-spine[data-color="white"] {
    color: var(--ink-paper);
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
    padding: var(--space-2) var(--space-4);
    border: 1.5px dashed color-mix(in srgb, var(--ink-paper) 36%, transparent);
    background: color-mix(in srgb, var(--surface-manila-deep) 40%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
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
    padding: var(--space-2) var(--space-4);
    background: var(--surface-manila) url("./art/grain.svg");
    box-shadow: var(--shadow-lifted);
    transform: rotate(0.45deg);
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
    background: var(--surface-vermilion);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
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
    background: var(--signal-espionage-deep);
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
