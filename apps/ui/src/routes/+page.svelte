<script lang="ts">
  import type { Save } from "@repo/game";
  import { normalizeRoomCode, sanitizeLobbyPlayerName } from "@stefan.inc/boardgame-engine";
  import { createLobbyClient } from "@stefan.inc/boardgame-engine/browser";
  import { CrashScreen } from "@stefan.inc/boardgame-engine/svelte";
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
  import { onDestroy, onMount } from "svelte";
  import Game from "#lib/game/Game.svelte";
  import SituationBackdrop from "#lib/game/SituationBackdrop.svelte";
  import SituationLobby from "#lib/game/SituationLobby.svelte";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import { saveLibrary, type CampaignSaveMeta } from "#lib/session/saves.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import {
    readActiveSession,
    writeActiveSession,
    type ActiveGameSession,
  } from "#lib/session/stored.ts";
  import { DEBUG_ID, LS } from "#lib/storage.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

  const browser = typeof window !== "undefined";

  let palette = $state.raw<Palette | null>(null);
  let playerName = $state(browser ? LS.get("name", "") : "");
  let session = $state<GameSession | null>(null);
  let resuming = $state(false);
  let lobbyError = $state<LobbyError | null>(null);
  let inviteRoom = $state<string | null>(
    browser
      ? normalizeRoomCode(new URLSearchParams(location.search).get("room") ?? "") || null
      : null,
  );

  onMount(() => {
    palette = readPalette();
  });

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

  $effect(() => {
    if (session?.errorCode === "wrong-password" && session.room) {
      const targetRoom = session.room;
      leaveToLobby({
        room: targetRoom,
        code: "wrong-password",
        message: "Incorrect cipher. Try again.",
      });
    }
  });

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
    {#if palette}
      <div class="slip-wrap">
        <PaperSheet {palette} stock="manila" elevated tilt={-0.4} seed={29}>
          <section class="status-slip">
            <span class="stamp">CONNECTION TERMINATED</span>
            <h1>Disconnected</h1>
            <p>{session.fatal}</p>
            <button type="button" class="primary" onclick={() => leaveToLobby()}>Back to Lobby</button>
          </section>
        </PaperSheet>
      </div>
    {/if}
  </main>
{:else if session?.view}
  <svelte:boundary>
    <Game {session} onleave={() => leaveToLobby()} />
    {#snippet failed(error)}
      <CrashScreen
        {error}
        title="Situation Room Interrupted"
        message="Your 1962 campaign is saved in this browser. Reload to restore the tabletop or export the save first."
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
    {#if palette}
      <div class="slip-wrap">
        <PaperSheet {palette} stock="manila" elevated tilt={-0.3} seed={47}>
          <section class="status-slip">
            <span class="stamp">CIA SITUATION ROOM · 1962</span>
            <h1>{resuming ? "Restoring Tabletop" : `Joining ${session?.room ?? "Room"}`}</h1>
            <p>
              {#if resuming}
                Opening saved dossier…
              {:else}
                {session?.status} — awaiting host response.
              {/if}
            </p>
            <button type="button" onclick={() => leaveToLobby()}>Back to Lobby</button>
          </section>
        </PaperSheet>
      </div>
    {/if}
  </main>
{:else}
  <SituationLobby
    {playerName}
    onPlayerNameChange={updatePlayerName}
    {connectLobby}
    {saveLibrary}
    {inviteRoom}
    error={lobbyError}
    onClearError={() => (lobbyError = null)}
    onCreateGame={handleCreateGame}
    onJoinGame={handleJoinGame}
    {debugGameHref}
    {replayHref}
  />
{/if}

<style>
  .landing {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: var(--surface-desk-wood-grain);
    overflow: hidden;
  }

  .slip-wrap {
    position: relative;
    z-index: 1;
    width: min(29rem, 90vw);
  }

  .status-slip {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-7);
    color: var(--ink-paper);
  }

  .stamp {
    width: fit-content;
    padding: var(--space-0-5) var(--space-2);
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .status-slip h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-display);
    font-weight: 800;
    line-height: 1;
    text-transform: uppercase;
  }

  .status-slip p {
    margin: 0;
    color: var(--ink-paper-muted);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.45;
  }

  .status-slip button {
    justify-self: start;
    padding: var(--space-2) var(--space-4);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .status-slip .primary {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    border-color: var(--surface-passport-allied);
  }
</style>
