<script lang="ts">
  import {
    pack,
    type CityId,
    type PassportColor,
    type PlayerView,
  } from "@repo/game";
  import { placeSeats, type SeatCorner } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import {
    getCachedDeskAssets,
    loadDeskAssets,
    type DeskAssetBundle,
  } from "#lib/scene/deskAssets.svelte.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { BoardCityPieces, BoardSatellite } from "#lib/scene/parts/BoardPieces.svelte";
  import { Table } from "#lib/scene/table.svelte.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { describePhase } from "#lib/session/saves.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { passportForSeat } from "./seatHelpers.ts";
  import TableLobby from "./TableLobby.svelte";

  let {
    session,
    spectator = false,
    onleave,
  }: {
    session: SessionView;
    spectator?: boolean;
    onleave?: () => void;
  } = $props();

  let assets = $state.raw<DeskAssetBundle | null>(getCachedDeskAssets());
  let loadError = $state<string | null>(null);
  let chatOpen = $state(false);
  let chatDraft = $state("");
  const table = new Table();

  onMount(() => {
    if (!assets) {
      void loadDeskAssets()
        .then((loaded) => {
          assets = loaded;
        })
        .catch((cause) => {
          loadError = cause instanceof Error ? cause.message : String(cause);
        });
    }
  });

  const view = $derived<PlayerView | null>(session.view);
  const campaign = $derived(view?.campaign ?? null);
  const game = $derived(view?.game ?? null);

  const visibleSeats = $derived.by<PassportColor[]>(() => {
    const seats = view?.table.seats ?? [];
    if (seats.length === 0) return ["black", "green"];
    return seats.map((s) => passportForSeat(view, s.seat));
  });

  const unlockedPassportCount = $derived<1 | 2 | 3>(
    campaign?.openedBoxes.includes("0002") ? 3 : campaign?.openedBoxes.includes("0007") ? 2 : 1,
  );

  const homePassport = $derived.by<PassportColor>(() => {
    const mySeat = view?.table.seats.find((s) => s.player === session.activeLocalPlayer);
    return mySeat ? passportForSeat(view, mySeat.seat) : (visibleSeats[0] ?? "green");
  });

  const cornerByPassport = $derived.by(() => {
    const placed = placeSeats(visibleSeats, homePassport);
    const out: Partial<Record<PassportColor, SeatCorner>> = {};
    for (const [corner, passport] of placed) out[passport] = corner;
    return out;
  });

  const boardPieces = $derived.by<BoardCityPieces[]>(() => {
    if (!game) return [];
    const list: BoardCityPieces[] = [];
    for (const city of pack.cities) {
      const st = game.cities[city.id];
      if (!st) continue;
      const vans = game.teams.filter((tm) => tm.city === city.id).map((tm) => tm.affiliation);
      const safehouse = st.permanentSafehouse ? "permanent" : st.safehouse ? "temporary" : null;
      if (
        st.agents > 0 ||
        st.diseaseCubes > 0 ||
        st.effectiveSurveillance > 0 ||
        safehouse !== null ||
        vans.length > 0
      ) {
        list.push({
          city: city.id,
          agents: st.agents,
          cubes: st.diseaseCubes,
          surveillance: st.effectiveSurveillance,
          safehouse,
          vans,
        });
      }
    }
    return list;
  });

  const boardSatellites = $derived.by<BoardSatellite[]>(() => {
    if (!game) return [];
    return game.satellites.map((region, idx) => ({ region, angle: idx * 0.6 }));
  });

  const crossedMonths = $derived.by<boolean[]>(() => {
    const completed = new Set((campaign?.results ?? []).filter((r) => r.month >= 1).map((r) => r.month));
    return Array.from({ length: 12 }, (_, idx) => completed.has(idx + 1));
  });

  $effect(() => {
    const v = view;
    const count = unlockedPassportCount;
    const corners = cornerByPassport;
    const months = crossedMonths;
    if (!v) return;
    untrack(() => {
      const threatSlot = v.game?.threatLevelIndex ?? 0;
      table.configurePassports(count, corners, { threatSlot });
      const at: Partial<Record<PassportColor, CityId>> = {};
      if (v.game) {
        for (const pl of Object.values(v.game.players)) {
          const pColor = passportForSeat(v, pl.seat);
          at[pColor] = pl.location;
        }
      } else {
        for (const s of SEATS) at[s] = "washington";
      }
      const activeColor = v.game ? passportForSeat(v, v.game.active) : homePassport;
      table.syncFromView({
        at,
        inHand: activeColor,
        crossedMonths: months,
        threatSlot,
        animate: !spectator && v.phase.startsWith("playing"),
      });
    });
  });

  function sendChatSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!chatDraft.trim()) return;
    session.sendChat(chatDraft);
    chatDraft = "";
    soundscape.playFoley("radio-click");
  }

  const activeSeatEntry = $derived.by(() => {
    if (!view || !game) return null;
    return view.table.seats.find((s) => s.seat === game.active) ?? null;
  });

  const pendingTop = $derived(game?.pendingTop ?? null);
</script>

<main
  class="game-viewport"
  {@attach feedback("GameScreen", () => ({
    phase: view?.phase ?? "loading",
    month: campaign?.month ?? 0,
    turn: game?.turn ?? 0,
    spectator,
    mode: session.mode,
  }))}
>
  {#if loadError}
    <div class="loading-stage">
      <div class="loading-card">
        <h1>Tabletop Assets Failed to Load</h1>
        <p>{loadError}</p>
        {#if onleave}
          <button type="button" class="strip-btn" onclick={onleave}>Return to Lobby</button>
        {/if}
      </div>
    </div>
  {:else if !assets || !view}
    <div class="loading-stage">
      <div class="loading-card">
        <span class="kicker">CIA SITUATION ROOM · 1962</span>
        <h1>Setting the Tabletop</h1>
        <p>Unfolding the world map and staging 3D dossiers…</p>
      </div>
    </div>
  {:else}
    <Desk
      {table}
      palette={assets.palette}
      models={assets.models}
      mapBase={assets.mapBase}
      ambient="auto"
      {boardPieces}
      satellites={boardSatellites}
      {visibleSeats}
    />

    {#if view.phase === "lobby"}
      <TableLobby {session} palette={assets.palette} {spectator} {onleave} />
    {:else}
      <header
        class="live-top-strip"
        {@attach feedback("TopMissionBar", () => ({
          phase: view.phase,
          month: campaign?.month ?? 0,
          funding: campaign?.funding ?? 0,
        }))}
      >
        <PaperSheet palette={assets.palette} stock="manila" tilt={-0.2} seed={19}>
          <div class="strip-inner">
            <span class="strip-month">{describePhase(view)}</span>
            {#if activeSeatEntry}
              <span class="sep" aria-hidden="true">·</span>
              <span class="strip-active">{activeSeatEntry.name}</span>
            {/if}
            {#if game}
              <span class="sep" aria-hidden="true">·</span>
              <span class="strip-stat">ACT <b>{game.actionsLeft}</b></span>
              <span class="strip-stat">INC <b>{8 - game.supplies.incidentOutbreakTokens}/8</b></span>
              <span class="strip-stat">THREAT <b>{game.threatLevel}</b></span>
            {/if}
            {#if campaign}
              <span class="strip-stat">FUND <b>{campaign.funding}</b></span>
            {/if}
            <span class="sep" aria-hidden="true">|</span>
            {#if view.canUndo && !spectator}
              <button
                type="button"
                class="strip-btn"
                onclick={() => {
                  soundscape.playFoley("paper-slide");
                  session.sendAsActive((player) => ({ type: "UNDO", player }));
                }}
              >
                UNDO
              </button>
            {/if}
            <button
              type="button"
              class="strip-btn"
              aria-pressed={chatOpen}
              onclick={() => (chatOpen = !chatOpen)}
            >
              CHAT ({session.chat.length})
            </button>
            {#if onleave}
              <button type="button" class="strip-btn" onclick={onleave}>LOBBY</button>
            {/if}
          </div>
        </PaperSheet>
      </header>

      <!-- Live phase prompt slip (replaced by full Corner HUD & Ritual Stages in M2/M3) -->
      {#if !spectator}
        <section
          class="phase-slip"
          aria-label="Current operation step"
          {@attach feedback("PhaseSlip", () => ({
            phase: view.phase,
            pending: pendingTop?.t ?? null,
          }))}
        >
          <PaperSheet palette={assets.palette} stock="security" elevated tilt={0.25} seed={53}>
            <div class="phase-slip-inner">
              {#if pendingTop?.t === "pick-temp-alias"}
                <span class="slip-kicker">TEMPORARY COVER · SEAT {pendingTop.seat}</span>
                <h2 class="slip-title">Choose Temporary Alias Occupation</h2>
                <div class="slip-actions-wrap">
                  {#each pack.occupations.filter((o) => o.affiliation === "allied").slice(0, 4) as occ (occ.id)}
                    <button
                      type="button"
                      class="slip-primary"
                      onclick={() => {
                        soundscape.playFoley("stamp-thump");
                        const targetPlayer =
                          view.table.seats.find((s) => s.seat === pendingTop.seat)?.player ??
                          session.activeLocalPlayer;
                        session.send({
                          type: "DECIDE",
                          player: targetPlayer,
                          answer: { t: "pick-temp-alias", occupation: occ.id },
                        });
                      }}
                    >
                      {occ.name}
                    </button>
                  {/each}
                </div>
              {:else if view.phase === "setup.threat"}
                <span class="slip-kicker">OPENING THREAT DEPLOYMENT</span>
                <h2 class="slip-title">Reveal Threat Cards ({game?.openingThreatsLeft ?? 0} remaining)</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="flip-opening-threat"
                    onclick={() => {
                      soundscape.playFoley("paper-slide");
                      session.sendAsActive((player) => ({ type: "FLIP_OPENING_THREAT", player }));
                    }}
                  >
                    Flip Threat Card
                  </button>
                </div>
              {:else if view.phase === "setup.events"}
                <span class="slip-kicker">BRIEFING PREPARATION</span>
                <h2 class="slip-title">Confirm Operations Events</h2>
                <p class="slip-body">
                  {campaign?.unlockedEvents.length ?? 0} unlocked Event cards available. Confirm to shuffle Player Deck.
                </p>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="confirm-events"
                    onclick={() => {
                      soundscape.playFoley("stamp-thump");
                      session.sendAsActive((player) => ({ type: "CONFIRM_EVENTS", player }));
                    }}
                  >
                    Shuffle Player Deck
                  </button>
                </div>
              {:else if view.phase === "playing.surveillance"}
                <span class="slip-kicker">START OF TURN · {activeSeatEntry?.name ?? "OPERATIVE"}</span>
                <h2 class="slip-title">Check Surveillance</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="begin-turn"
                    onclick={() => {
                      soundscape.playFoley("radio-click");
                      session.sendAsActive((player) => ({ type: "BEGIN_TURN", player }));
                    }}
                  >
                    Begin Turn
                  </button>
                </div>
              {:else if view.phase === "playing.actions" && !pendingTop}
                <span class="slip-kicker">TURN {game?.turn ?? 1} · {activeSeatEntry?.name ?? "OPERATIVE"}</span>
                <h2 class="slip-title">{game?.actionsLeft ?? 0} Actions Remaining</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="end-actions"
                    onclick={() => {
                      soundscape.playFoley("paper-slide");
                      session.sendAsActive((player) => ({ type: "END_ACTIONS", player }));
                    }}
                  >
                    End Actions → Draw Cards
                  </button>
                </div>
              {:else if view.phase === "playing.draw" && !pendingTop}
                <span class="slip-kicker">DRAW PHASE</span>
                <h2 class="slip-title">Draw 2 Player Cards</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="draw-player-cards"
                    onclick={() => {
                      soundscape.playFoley("paper-slide");
                      session.sendAsActive((player) => ({ type: "DRAW_PLAYER_CARDS", player }));
                    }}
                  >
                    Draw 2 Cards
                  </button>
                </div>
              {:else if view.phase === "playing.threat" && !pendingTop}
                <span class="slip-kicker">THREAT PHASE</span>
                <h2 class="slip-title">Draw Threat Card ({game?.threatsLeft ?? 0} left)</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="draw-threat"
                    onclick={() => {
                      soundscape.playFoley("paper-slide");
                      session.sendAsActive((player) => ({ type: "DRAW_THREAT", player }));
                    }}
                  >
                    Draw Threat Card
                  </button>
                </div>
              {:else if view.phase === "over"}
                <span class="slip-kicker">OPERATION COMPLETE</span>
                <h2 class="slip-title">{game?.outcome?.evaluation ?? "Mission Debrief"}</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="continue-postgame"
                    onclick={() => {
                      soundscape.playFoley("folder-tuck");
                      session.sendAsActive((player) => ({ type: "CONTINUE", player }));
                    }}
                  >
                    Proceed to Debrief
                  </button>
                </div>
              {:else if view.phase === "upkeep"}
                <span class="slip-kicker">BETWEEN MONTHS · SPEND BUDGET</span>
                <h2 class="slip-title">Funding: {campaign?.funding ?? 0}</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="finish-upkeep"
                    onclick={() => {
                      soundscape.playFoley("stamp-thump");
                      session.sendAsActive((player) => ({ type: "FINISH_UPKEEP", player }));
                    }}
                  >
                    Finish Upkeep
                  </button>
                </div>
              {:else}
                <span class="slip-kicker">{view.phase.toUpperCase()}</span>
                <h2 class="slip-title">
                  {pendingTop ? `Pending Decision: ${pendingTop.t}` : describePhase(view)}
                </h2>
              {/if}
            </div>
          </PaperSheet>
        </section>
      {/if}

      {#if chatOpen}
        <aside class="chat-panel" aria-label="Table radio chat" {@attach feedback("TableChat", () => ({ messages: session.chat.length }))}>
          <PaperSheet palette={assets.palette} stock="manila" elevated seed={67}>
            <div class="chat-inner">
              <div class="chat-head">
                <InlineSymbol id="debrief" size="0.9rem" />
                <strong>SHORTWAVE LOG</strong>
                <button type="button" class="strip-btn" onclick={() => (chatOpen = false)}>Close</button>
              </div>
              <div class="chat-messages">
                {#each session.chat.slice(-8) as msg (msg.id)}
                  <p class="chat-line">
                    <b>{msg.name}:</b> {msg.text}
                  </p>
                {:else}
                  <p class="chat-empty">No transmissions yet.</p>
                {/each}
              </div>
              {#if !spectator}
                <form class="chat-form" onsubmit={sendChatSubmit}>
                  <input
                    class="chat-input"
                    bind:value={chatDraft}
                    maxlength="160"
                    placeholder="Transmit to table…"
                    aria-label="Send message to table"
                  />
                  <button type="submit" class="slip-primary">Send</button>
                </form>
              {/if}
            </div>
          </PaperSheet>
        </aside>
      {/if}
    {/if}

    {#if session.notice}
      <div class="notice-banner" role="status" aria-live="polite">
        {session.notice.text}
      </div>
    {/if}
  {/if}
</main>

<style>
  .game-viewport {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: var(--surface-desk-wood-grain);
    color: var(--ink-primary);
    font-family: var(--font-ui);
  }

  .loading-stage {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: var(--surface-desk);
    padding: 2rem;
  }

  .loading-card {
    display: grid;
    gap: 0.6rem;
    max-width: 28rem;
    padding: 1.5rem 1.8rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-chrome);
    box-shadow: var(--shadow-document);
  }

  .loading-card h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 2rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .loading-card p {
    margin: 0;
    color: var(--ink-muted);
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
  }

  .kicker {
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: var(--signal-classified);
  }

  .live-top-strip {
    position: fixed;
    top: 0.45rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-bar);
  }

  .strip-inner {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.28rem 0.75rem;
    color: var(--ink-paper);
    white-space: nowrap;
  }

  .strip-month {
    font-family: var(--font-display);
    font-size: 0.88rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--surface-blueprint-deep);
    text-transform: uppercase;
  }

  .strip-active {
    font-family: var(--font-ui);
    font-size: 0.82rem;
    font-weight: 700;
  }

  .strip-stat {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    color: var(--ink-paper-muted);
    font-variant-numeric: tabular-nums;
  }

  .strip-stat b {
    color: var(--ink-paper);
  }

  .sep {
    opacity: 0.45;
  }

  .strip-btn {
    padding: 0.12rem 0.38rem;
    border: 1px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 70%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: pointer;
  }

  .strip-btn:hover,
  .strip-btn[aria-pressed="true"] {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .phase-slip {
    position: fixed;
    right: 1rem;
    bottom: 1rem;
    z-index: var(--z-hud);
    width: min(26rem, calc(100vw - 2rem));
  }

  .phase-slip-inner {
    display: grid;
    gap: 0.45rem;
    padding: 0.85rem 1rem;
    color: var(--ink-paper);
  }

  .slip-kicker {
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  .slip-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.2rem;
    font-weight: 800;
    line-height: 1.1;
    color: var(--ink-paper);
  }

  .slip-body {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.42;
    color: var(--ink-paper);
  }

  .slip-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    padding-top: 0.25rem;
  }

  .slip-actions-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    padding-top: 0.25rem;
  }

  .slip-primary {
    padding: 0.4rem 0.85rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .slip-primary:hover {
    background: var(--ink-stamp-allied);
  }

  .chat-panel {
    position: fixed;
    top: 3.1rem;
    right: 0.85rem;
    z-index: var(--z-menu);
    width: 21rem;
  }

  .chat-inner {
    display: grid;
    gap: 0.5rem;
    padding: 0.65rem 0.78rem;
    color: var(--ink-paper);
  }

  .chat-head {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    border-bottom: 1px solid var(--border-paper);
    padding-bottom: 0.35rem;
  }

  .chat-head strong {
    flex: 1;
    font-family: var(--font-display);
    font-size: 0.84rem;
    letter-spacing: 0.08em;
  }

  .chat-messages {
    display: grid;
    gap: 0.26rem;
    min-height: 4.5rem;
  }

  .chat-line {
    margin: 0;
    font-size: 0.8rem;
    line-height: 1.3;
  }

  .chat-empty {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    color: var(--ink-paper-muted);
  }

  .chat-form {
    display: flex;
    gap: 0.35rem;
  }

  .chat-input {
    flex: 1;
    padding: 0.3rem 0.48rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-ui);
    font-size: 0.82rem;
  }

  .notice-banner {
    position: fixed;
    left: 50%;
    bottom: 1rem;
    transform: translateX(-50%);
    z-index: var(--z-ping);
    padding: 0.42rem 0.9rem;
    border: 1.5px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    box-shadow: var(--shadow-lifted);
  }
</style>
