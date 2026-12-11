<script lang="ts">
  import type { Save } from "@repo/game";
  import { normalizeRoomCode, sanitizeLobbyPlayerName } from "@stefan.inc/boardgame-engine";
  import { createLobbyClient } from "@stefan.inc/boardgame-engine/browser";
  import { CrashScreen, GameLobby } from "@stefan.inc/boardgame-engine/svelte";
  import type {
    LobbyCreateRequest,
    LobbyError,
    LobbyJoinRequest,
  } from "@stefan.inc/boardgame-engine/svelte";
  import {
    createPeerId,
    createRoomCode,
    createWebRtcTransport,
    joinRoom,
    peerId,
  } from "@stefan.inc/game-networking";
  import { onDestroy } from "svelte";
  import Game from "#lib/game/Game.svelte";
  import SituationBackdrop from "#lib/game/SituationBackdrop.svelte";
  import { monthLabel, saveLibrary, type CampaignSaveMeta } from "#lib/session/saves.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import {
    readActiveSession,
    writeActiveSession,
    type ActiveGameSession,
  } from "#lib/session/stored.ts";
  import { DEBUG_ID, LS } from "#lib/storage.ts";

  const browser = typeof window !== "undefined";

  let playerName = $state(browser ? LS.get("name", "") : "");
  let session = $state<GameSession | null>(null);
  let resuming = $state(false);
  let lobbyError = $state<LobbyError | null>(null);
  let inviteRoom = $state<string | null>(
    browser
      ? normalizeRoomCode(new URLSearchParams(location.search).get("room") ?? "") || null
      : null,
  );

  function setUrlRoom(room: string | null) {
    if (!browser) return;
    const url = new URL(location.href);
    if (room) url.searchParams.set("room", room);
    else url.searchParams.delete("room");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  function updatePlayerName(next: string) {
    const cleaned = sanitizeLobbyPlayerName(next);
    playerName = cleaned;
    LS.set({ name: cleaned });
  }

  function connectLobby(name: string) {
    const transport = createWebRtcTransport({
      signalUrl: new URL(__SIGNAL_URL__, location.href).href,
    });
    const lobbyPeerId = createPeerId();
    return createLobbyClient<CampaignSaveMeta>({
      selfId: lobbyPeerId,
      name,
      transport,
      joinCanvasRoom: (opts) =>
        joinRoom({
          room: opts.room,
          selfId: peerId(opts.selfId),
          name: opts.name,
          transport,
          parseMsg: opts.parseMsg,
          parsePresence: opts.parsePresence,
          parseState: opts.parseState,
        }),
    });
  }

  function openSession(next: ActiveGameSession, initialSave: Save | null = null) {
    lobbyError = null;
    session?.close();
    writeActiveSession(next);
    setUrlRoom(next.mode === "solo" ? null : next.room);
    try {
      session = new GameSession(
        next.mode === "join"
          ? {
              mode: "join",
              room: next.room,
              ...(next.password ? { password: next.password } : {}),
              persist: true,
            }
          : {
              mode: next.mode,
              ...(next.mode === "host" ? { room: next.room } : {}),
              ...(next.mode === "host" && next.password ? { password: next.password } : {}),
              saveId: next.saveId,
              title: next.title,
              save: initialSave,
              persist: true,
            },
      );
      window.DEBUG = session.debugApi();
    } catch (cause) {
      lobbyError = {
        ...(next.mode !== "solo" ? { room: next.room } : {}),
        message: cause instanceof Error ? cause.message : String(cause),
      };
      writeActiveSession(null);
      setUrlRoom(null);
    }
  }

  function handleCreateGame(request: LobbyCreateRequest<Save, CampaignSaveMeta>) {
    const saveId = request.save?.summary.id ?? crypto.randomUUID();
    const initialSave = request.save?.save ?? null;
    if (request.mode === "solo") {
      openSession({ mode: "solo", saveId, title: request.title }, initialSave);
    } else {
      const room = createRoomCode();
      openSession(
        {
          mode: "host",
          room,
          saveId,
          title: request.title,
          ...(request.password ? { password: request.password } : {}),
        },
        initialSave,
      );
    }
  }

  function handleJoinGame(request: LobbyJoinRequest) {
    const room = normalizeRoomCode(request.room);
    if (!room) return;
    openSession({
      mode: "join",
      room,
      ...(request.password ? { password: request.password } : {}),
    });
  }

  function leaveToLobby(nextError: LobbyError | null = null) {
    const replaced = session?.replaced;
    session?.close();
    session = null;
    if (!replaced) {
      writeActiveSession(null);
      setUrlRoom(null);
    }
    if (browser) delete window.DEBUG;
    inviteRoom = null;
    lobbyError = nextError;
  }

  // Return peers straight to the lobby password prompt on an incorrect room password.
  $effect(() => {
    if (session?.errorCode === "wrong-password" && session.room) {
      const targetRoom = session.room;
      leaveToLobby({
        room: targetRoom,
        code: "wrong-password",
        message: "Wrong password. Try again.",
      });
    }
  });

  // Resume an active browser-tab session cleanly across page reloads.
  if (browser) {
    const pendingActive = readActiveSession();
    if (pendingActive) {
      resuming = true;
      void (async () => {
        try {
          if (pendingActive.mode === "join") {
            openSession(pendingActive);
          } else {
            const existing = await saveLibrary.get(pendingActive.saveId);
            openSession(pendingActive, existing?.save ?? null);
          }
        } finally {
          resuming = false;
        }
      })();
    }
  }

  onDestroy(() => {
    session?.close();
    if (browser) delete window.DEBUG;
  });

  const replayHref = `/replay?src=library${DEBUG_ID ? `&DEBUG_ID=${DEBUG_ID}` : ""}`;
  const debugGameHref = `/debug/game${DEBUG_ID ? `?DEBUG_ID=${DEBUG_ID}` : ""}`;
</script>

<svelte:head>
  <title>Pandemic Legacy: Season 0</title>
</svelte:head>

{#if session?.fatal}
  <main class="landing">
    <SituationBackdrop mood="tense" />
    <section class="status-card">
      <span class="stamp">CONNECTION TERMINATED</span>
      <h1>Disconnected</h1>
      <p>{session.fatal}</p>
      <button type="button" class="primary" onclick={() => leaveToLobby()}>Back to Lobby</button>
    </section>
  </main>
{:else if session?.view}
  <svelte:boundary>
    <Game {session} onleave={() => leaveToLobby()} />
    {#snippet failed(error)}
      <CrashScreen
        {error}
        title="Situation Room Interrupted"
        message="Your 1962 campaign is safely stored in this browser. Reload to restore the tabletop, or export the save first."
        exportSave={session?.mode !== "join"
          ? () => JSON.stringify(session?.exportSave() ?? {}, null, 2)
          : undefined}
        saveFilename={`season0-recovery-${new Date().toISOString().slice(0, 10)}.json`}
      />
    {/snippet}
  </svelte:boundary>
{:else if session || resuming}
  <main class="landing">
    <SituationBackdrop />
    <section class="status-card">
      <span class="stamp">CIA SITUATION ROOM · 1962</span>
      <h1>{resuming ? "Restoring Tabletop" : `Joining ${session?.room ?? "Room"}`}</h1>
      <p>
        {#if resuming}
          Loading your saved 1962 campaign dossier from this browser…
        {:else}
          Status: {session?.status}. Waiting for the host table to respond.
        {/if}
      </p>
      <button type="button" onclick={() => leaveToLobby()}>Back to Lobby</button>
    </section>
  </main>
{:else}
  <GameLobby
    title="Season 0"
    description="1962 Cold War co-op campaign for two to four operatives. Set your callsign to join an open table, host a room, play solo multi-hand, or resume a saved dossier."
    {playerName}
    onPlayerNameChange={updatePlayerName}
    {connectLobby}
    {saveLibrary}
    {inviteRoom}
    error={lobbyError}
    onClearError={() => (lobbyError = null)}
    onCreateGame={handleCreateGame}
    onJoinGame={handleJoinGame}
    labels={{
      newGame: "campaign",
      createOnline: "Host campaign",
      playSolo: "Play solo",
      savedGames: "Saved dossiers",
      openGames: "Open tables",
    }}
  >
    {#snippet background()}
      <SituationBackdrop />
    {/snippet}

    {#snippet saveMeta(summary)}
      {#if summary.meta}
        <span class="meta-badges">
          <span class="meta-pill">{monthLabel(summary.meta.month)}</span>
          {#if summary.meta.branch === "sabik"}
            <span class="meta-pill sabik">ZODIAC</span>
          {/if}
          {#if summary.meta.succeeding + summary.meta.adequate + summary.meta.failing > 0}
            <span class="meta-pill">
              {summary.meta.succeeding}S · {summary.meta.adequate}A · {summary.meta.failing}F
            </span>
          {/if}
        </span>
      {/if}
    {/snippet}

    {#snippet roomMeta(room)}
      {#if room.info.meta}
        <span class="meta-badges">
          <span class="meta-pill">{monthLabel(room.info.meta.month)}</span>
          {#if room.info.meta.branch === "sabik"}
            <span class="meta-pill sabik">ZODIAC</span>
          {/if}
        </span>
      {/if}
    {/snippet}

    {#snippet footer()}
      <nav class="lobby-links" aria-label="Additional tools">
        <a class="footer-link" href={debugGameHref} data-testid="lobby-debug-game">Solo Debug</a>
        <a class="footer-link" href={replayHref} data-testid="lobby-replays">Replays</a>
        <a class="footer-link" href="/debug" data-testid="lobby-design-bench">Design Bench</a>
      </nav>
    {/snippet}
  </GameLobby>
{/if}

<style>
  .landing {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    overflow: hidden;
  }

  .status-card {
    position: relative;
    z-index: 1;
    display: grid;
    gap: 0.75rem;
    width: min(28rem, 90vw);
    padding: 1.5rem 1.8rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-panel);
    box-shadow: var(--shadow-document);
  }

  .stamp {
    width: fit-content;
    padding: 0.12rem 0.45rem;
    border: 1px solid var(--signal-classified);
    color: var(--signal-classified);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.12em;
  }

  .status-card h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 2.4rem;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .status-card p {
    margin: 0;
    color: var(--ink-muted);
    font-family: var(--font-typewriter);
    font-size: 0.88rem;
    line-height: 1.5;
  }

  .status-card button {
    justify-self: start;
    padding: 0.5rem 0.95rem;
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.9rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .status-card button:hover {
    border-color: var(--surface-manila);
    background: var(--wash-subtle);
  }

  .status-card .primary {
    border-color: var(--surface-manila);
    background: var(--surface-manila);
    color: var(--ink-paper);
  }

  .meta-badges {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-top: 0.2rem;
  }

  .meta-pill {
    padding: 0.06rem 0.34rem;
    border: 1px solid var(--border-subtle);
    background: var(--wash-subtle);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    letter-spacing: 0.04em;
  }

  .meta-pill.sabik {
    border-color: var(--signal-espionage);
    color: var(--signal-espionage);
  }

  .lobby-links {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .footer-link {
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--border-subtle);
    background: var(--surface-panel);
    color: var(--ink-muted);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-decoration: none;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .footer-link:hover {
    border-color: var(--surface-manila);
    color: var(--ink-primary);
  }
</style>
