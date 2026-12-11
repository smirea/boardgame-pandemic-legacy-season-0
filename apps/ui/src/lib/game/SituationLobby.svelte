<script lang="ts">
  import type { Save } from "@repo/game";
  import { normalizeRoomCode, sanitizeLobbyPlayerName } from "@stefan.inc/boardgame-engine";
  import {
    downloadJson,
    type LobbyClient,
    type LobbySnapshot,
    type SaveLibrary,
    type SavedGameEntry,
    type SavedGameSummary,
  } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type {
    LobbyCreateRequest,
    LobbyError,
    LobbyJoinRequest,
  } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, onMount, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import { monthLabel, type CampaignSaveMeta } from "#lib/session/saves.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";


  let {
    playerName,
    onPlayerNameChange,
    connectLobby,
    saveLibrary,
    inviteRoom = null,
    error = null,
    onClearError,
    onCreateGame,
    onJoinGame,
    debugGameHref,
    replayHref,
  }: {
    playerName: string;
    onPlayerNameChange: (name: string) => void;
    connectLobby: (name: string) => LobbyClient<CampaignSaveMeta>;
    saveLibrary: SaveLibrary<Save, CampaignSaveMeta>;
    inviteRoom?: string | null;
    error?: LobbyError | null;
    onClearError?: () => void;
    onCreateGame: (request: LobbyCreateRequest<Save, CampaignSaveMeta>) => void;
    onJoinGame: (request: LobbyJoinRequest) => void;
    debugGameHref: string;
    replayHref: string;
  } = $props();

  let palette = $state.raw<Palette | null>(null);
  onMount(() => {
    palette = readPalette();
  });

  const hasName = $derived(sanitizeLobbyPlayerName(playerName).length > 0);
  let nameDraft = $state(untrack(() => playerName));
  let editingName = $state(false);
  let editNameDraft = $state("");

  let lobbyClient = $state.raw<LobbyClient<CampaignSaveMeta> | null>(null);
  let lobbySnap = $state.raw<LobbySnapshot<CampaignSaveMeta> | null>(null);

  $effect(() => {
    if (!hasName) {
      lobbyClient?.close();
      lobbyClient = null;
      lobbySnap = null;
      return;
    }
    const initial = untrack(() => sanitizeLobbyPlayerName(playerName));
    const client = connectLobby(initial);
    lobbyClient = client;
    lobbySnap = client.snapshot;
    const unsub = client.subscribe((next) => {
      lobbySnap = next;
    });
    return () => {
      unsub();
      client.close();
      if (lobbyClient === client) {
        lobbyClient = null;
        lobbySnap = null;
      }
    };
  });

  $effect(() => {
    const cleaned = sanitizeLobbyPlayerName(playerName);
    if (cleaned && lobbyClient) lobbyClient.setName(cleaned);
  });

  onDestroy(() => lobbyClient?.close());

  let saves = $state.raw<SavedGameSummary<CampaignSaveMeta>[]>([]);
  let selectedSaveId = $state<string | null>(null);
  let renamingSaveId = $state<string | null>(null);
  let renameDraft = $state("");
  let notice = $state<string | null>(null);
  let creating = $state(false);

  let roomTitle = $state("");
  let roomPassword = $state("");
  let codeInput = $state("");
  let passwordPrompt = $state<{ room: string; title: string; error?: string } | null>(null);
  let passwordDraft = $state("");
  let fileInput = $state<HTMLInputElement | null>(null);

  const rooms = $derived(lobbySnap?.rooms ?? []);
  const peers = $derived(lobbySnap?.peers ?? []);

  async function refreshSaves() {
    try {
      saves = await saveLibrary.list();
      if (selectedSaveId && !saves.some((s) => s.id === selectedSaveId)) selectedSaveId = null;
    } catch {
      saves = [];
    }
  }

  $effect(() => {
    void saveLibrary;
    void refreshSaves();
  });

  $effect(() => {
    if (error?.code === "wrong-password" && error.room) {
      const target = error.room;
      const existing = untrack(() => rooms.find((r) => r.room === target));
      passwordPrompt = {
        room: target,
        title: existing?.info.title ?? target,
        error: error.message || "Incorrect cipher.",
      };
      passwordDraft = "";
    }
  });

  function submitName(event: SubmitEvent) {
    event.preventDefault();
    const cleaned = sanitizeLobbyPlayerName(nameDraft);
    if (!cleaned) return;
    soundscape.playFoley("stamp-thump");
    onPlayerNameChange(cleaned);
  }

  function submitEditName(event: SubmitEvent) {
    event.preventDefault();
    const cleaned = sanitizeLobbyPlayerName(editNameDraft);
    editingName = false;
    if (!cleaned) return;
    soundscape.playFoley("typewriter");
    onPlayerNameChange(cleaned);
  }

  async function launch(mode: "host" | "solo", explicitSaveId?: string | null) {
    if (creating) return;
    creating = true;
    notice = null;
    onClearError?.();
    try {
      const targetSaveId = explicitSaveId !== undefined ? explicitSaveId : selectedSaveId;
      let loaded: SavedGameEntry<Save, CampaignSaveMeta> | null = null;
      if (targetSaveId) {
        loaded = await saveLibrary.get(targetSaveId);
        if (!loaded) {
          notice = "Dossier could not be reopened.";
          await refreshSaves();
          return;
        }
      }
      const chosenTitle =
        (explicitSaveId !== undefined && explicitSaveId !== selectedSaveId
          ? loaded?.summary.name
          : roomTitle.trim()) ||
        loaded?.summary.name ||
        `${sanitizeLobbyPlayerName(playerName) || "Operative"}'s Operation`;
      soundscape.playFoley("folder-tuck");
      onCreateGame({
        title: chosenTitle,
        ...(mode === "host" && roomPassword ? { password: roomPassword } : {}),
        save: loaded,
        mode,
      });
    } finally {
      creating = false;
    }
  }

  function joinByListing(room: (typeof rooms)[number]) {
    onClearError?.();
    if (room.locked) {
      passwordPrompt = { room: room.room, title: room.info.title };
      passwordDraft = "";
      return;
    }
    soundscape.playFoley("paper-slide");
    onJoinGame({ room: room.room });
  }

  function submitJoinCode(event: SubmitEvent) {
    event.preventDefault();
    const code = normalizeRoomCode(codeInput);
    if (!code) return;
    onClearError?.();
    const listed = rooms.find((r) => r.room === code);
    if (listed) return joinByListing(listed);
    soundscape.playFoley("paper-slide");
    onJoinGame({ room: code });
  }

  function submitPassword(event: SubmitEvent) {
    event.preventDefault();
    if (!passwordPrompt || !passwordDraft) return;
    const room = passwordPrompt.room;
    const pwd = passwordDraft;
    passwordPrompt = null;
    passwordDraft = "";
    onClearError?.();
    onJoinGame({ room, password: pwd });
  }

  async function commitRename(id: string) {
    if (renamingSaveId !== id) return;
    const cleaned = renameDraft.trim();
    renamingSaveId = null;
    if (!cleaned) return;
    await saveLibrary.rename(id, cleaned);
    await refreshSaves();
  }

  async function exportDossier(summary: SavedGameSummary<CampaignSaveMeta>) {
    const entry = await saveLibrary.get(summary.id);
    if (!entry) return;
    const slug = summary.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    downloadJson(`${slug || "season0"}.json`, JSON.stringify(entry.save));
  }

  async function deleteDossier(id: string) {
    await saveLibrary.delete(id);
    if (selectedSaveId === id) selectedSaveId = null;
    await refreshSaves();
  }

  async function onImportFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const base = file.name.replace(/\.json$/i, "").trim();
      const entry = await saveLibrary.importJson(await file.text(), base || undefined);
      await refreshSaves();
      selectedSaveId = entry.summary.id;
      roomTitle = entry.summary.name;
      soundscape.playFoley("folder-tuck");
    } catch (cause) {
      notice = cause instanceof Error ? cause.message : "Invalid save file.";
    }
  }
</script>

<div
  class="desk-lobby"
  data-testid="game-lobby"
  {@attach feedback("SituationLobby", () => ({
    hasName,
    playerName,
    openRooms: rooms.length,
    savedCount: saves.length,
  }))}
>
  <div class="poster" aria-hidden="true"></div>

  {#if palette}
    {#if !hasName}
      <main class="stage-center">
        <div class="clearance-wrap">
            <section class="clearance-slip" data-testid="lobby-name-gate">
              <div class="slip-header">
                <span>1962 &nbsp; / &nbsp; Cold War</span>
                <h1 class="clearance-title">Project<br/><em>Medusa</em></h1>
              </div>
              {#if inviteRoom}
                <p class="invite-line">Dispatch waiting for room <strong>{inviteRoom}</strong></p>
              {/if}
              <form class="clearance-form" onsubmit={submitName}>
                <!-- svelte-ignore a11y_autofocus -->
                <input
                  class="type-input"
                  bind:value={nameDraft}
                  autofocus
                  maxlength="24"
                  autocomplete="off"
                  spellcheck="false"
                  aria-label="Operative callsign"
                  placeholder="Your callsign"
                  data-testid="lobby-player-name-input"
                />
                <button
                  type="submit"
                  class="stamp-btn primary"
                  disabled={!sanitizeLobbyPlayerName(nameDraft)}
                  data-testid="lobby-name-submit"
                >
                  {inviteRoom ? "Report to Room" : "Take a seat   →"}
                </button>
              </form>
            </section>
        </div>
      </main>
    {:else}
      <main class="stage-center">

        <div class="portfolio-stack">
          <PaperSheet {palette} stock="manila" elevated tilt={0} seed={23}>
            <section class="portfolio-sheet" aria-label="Mission dispatch portfolio">
              <header class="portfolio-head">
                <div class="head-brand">
                  <InlineSymbol id="allied" size="lg" />
                  <h1>Project Medusa</h1>
                  {#if lobbySnap}
                    <span class="signal-pip" class:live={lobbySnap.status === "connected"}>
                      {lobbySnap.status === "connected" ? "Shortwave live" : lobbySnap.status}
                    </span>
                  {/if}
                </div>

                <div class="head-callsign" data-testid="lobby-self-name">
                  {#if editingName}
                    <form class="inline-form" onsubmit={submitEditName}>
                      <!-- svelte-ignore a11y_autofocus -->
                      <input
                        class="type-input compact"
                        bind:value={editNameDraft}
                        autofocus
                        autocomplete="off"
                        maxlength="24"
                        aria-label="Operative callsign"
                      />
                      <button type="submit" class="ink-btn strong">Save</button>
                      <button type="button" class="ink-btn" onclick={() => (editingName = false)}>Cancel</button>
                    </form>
                  {:else}
                    <strong class="callsign-name">{playerName}</strong>
                    <button
                      type="button"
                      class="ink-btn"
                      onclick={() => {
                        editNameDraft = playerName;
                        editingName = true;
                      }}
                    >
                      Rename
                    </button>
                  {/if}
                </div>
              </header>

              {#if inviteRoom}
                <div class="invite-band">
                  <span>Dispatched to room <strong>{inviteRoom}</strong></span>
                  <button
                    type="button"
                    class="stamp-btn primary"
                    onclick={() => onJoinGame({ room: inviteRoom })}
                  >
                    Join Table
                  </button>
                </div>
              {/if}

              <!-- New Dispatch controls -->
              <section
                class="portfolio-block"
                aria-label="Start a campaign"
                {@attach feedback("DispatchCard", () => ({ roomTitle, selectedSaveId }))}
              >
                <div class="block-head">
                  <h2>New campaign</h2>
                  <button type="button" class="ink-btn" onclick={() => fileInput?.click()}>
                    Import save
                  </button>
                  <input
                    bind:this={fileInput}
                    type="file"
                    accept=".json,application/json"
                    hidden
                    onchange={onImportFile}
                  />
                </div>

                <div class="dispatch-row">
                  <input
                    class="type-input"
                    bind:value={roomTitle}
                    autocomplete="off"
                    maxlength="40"
                    placeholder="Operation title"
                    aria-label="Operation title"
                    data-testid="lobby-room-title"
                  />
                  <input
                    class="type-input cipher-input"
                    type="password"
                    autocomplete="new-password"
                    bind:value={roomPassword}
                    maxlength="32"
                    placeholder="Room cipher"
                    aria-label="Optional room password"
                  />
                </div>

                <div class="dispatch-actions">
                  <button
                    type="button"
                    class="stamp-btn primary"
                    disabled={creating}
                    onclick={() => void launch("host")}
                    data-testid="lobby-host-campaign"
                  >
                    Host Campaign
                  </button>
                  <button
                    type="button"
                    class="stamp-btn"
                    disabled={creating}
                    onclick={() => void launch("solo")}
                    data-testid="lobby-play-solo"
                  >
                    Play Solo
                  </button>
                  <form class="code-join-inline" onsubmit={submitJoinCode}>
                    <input
                      class="type-input code-input"
                      bind:value={codeInput}
                      autocomplete="off"
                      maxlength="8"
                      placeholder="Room code"
                      aria-label="Room code"
                      data-testid="lobby-room-code"
                    />
                    <button type="submit" class="stamp-btn" disabled={!normalizeRoomCode(codeInput)}>
                      Join
                    </button>
                  </form>
                </div>
              </section>

              <!-- Open shortwave tables (only takes vertical space when rooms actually exist!) -->
              {#if rooms.length > 0}
                <section
                  class="portfolio-block"
                  aria-label="Open tables"
                  {@attach feedback("OpenTablesFolder", () => ({ rooms: rooms.length, peers: peers.length }))}
                >
                  <div class="block-head">
                    <h2>OPEN TABLES</h2>
                    {#if peers.length > 1}
                      <span class="peer-tally">{peers.map((p) => p.name).join(" · ")}</span>
                    {/if}
                  </div>
                  <ul class="paper-list">
                    {#each rooms.slice(0, 4) as room (room.room)}
                      <li>
                        <button type="button" class="dossier-row" onclick={() => joinByListing(room)}>
                          <span class="row-main">
                            <strong>{room.info.title}</strong>
                            <span class="row-code">{room.room}{room.locked ? " · LOCKED" : ""}</span>
                          </span>
                          <span class="row-sub">
                            {#if room.info.meta}
                              {monthLabel(room.info.meta.month)}
                              {#if room.info.meta.branch === "sabik"} · ZODIAC{/if} ·
                            {/if}
                            {room.info.players.join(", ") || room.info.hostName}
                          </span>
                        </button>
                      </li>
                    {/each}
                  </ul>
                </section>
              {/if}

              <!-- Saved Campaign Dossiers -->
              {#if saves.length > 0}
                <section
                  class="portfolio-block"
                  aria-label="Saved dossiers"
                  {@attach feedback("SavedDossiersFolder", () => ({ count: saves.length }))}
                >
                  <div class="block-head">
                    <h2>SAVED DOSSIERS</h2>
                  </div>
                  <ul class="paper-list">
                    {#each saves.slice(0, 4) as summary (summary.id)}
                      <li>
                        {#if renamingSaveId === summary.id}
                          <form
                            class="inline-form save-edit"
                            onsubmit={(e) => {
                              e.preventDefault();
                              void commitRename(summary.id);
                            }}
                          >
                            <!-- svelte-ignore a11y_autofocus -->
                            <input
                              class="type-input compact"
                              bind:value={renameDraft}
                              autofocus
                              autocomplete="off"
                              maxlength="40"
                              aria-label="Campaign name"
                              onblur={() => void commitRename(summary.id)}
                            />
                            <button type="submit" class="ink-btn strong">Save</button>
                          </form>
                        {:else}
                          <div class="save-entry" class:selected={selectedSaveId === summary.id}>
                            <button
                              type="button"
                              class="save-pick"
                              onclick={() => {
                                selectedSaveId = selectedSaveId === summary.id ? null : summary.id;
                                soundscape.playFoley("radio-click");
                              }}
                            >
                              <strong>{summary.name}</strong>
                              <span class="row-sub">
                                {summary.subtitle}{#if summary.meta?.branch === "sabik"} · ZODIAC{/if}
                              </span>
                            </button>
                            <div class="save-actions">
                              <button
                                type="button"
                                class="ink-btn strong"
                                onclick={() => void launch("solo", summary.id)}
                              >
                                Resume
                              </button>
                              <button
                                type="button"
                                class="ink-btn"
                                onclick={() => {
                                  renamingSaveId = summary.id;
                                  renameDraft = summary.name;
                                }}
                              >
                                Rename
                              </button>
                              <button type="button" class="ink-btn" onclick={() => void exportDossier(summary)}>
                                Export
                              </button>
                              <button type="button" class="ink-btn danger" onclick={() => void deleteDossier(summary.id)}>
                                Burn
                              </button>
                            </div>
                          </div>
                        {/if}
                      </li>
                    {/each}
                  </ul>
                </section>
              {/if}

              {#if error || notice}
                <div class="error-strip" role="alert">
                  <span>{error?.message ?? notice}</span>
                  <button
                    type="button"
                    class="ink-btn"
                    onclick={() => {
                      notice = null;
                      onClearError?.();
                    }}
                  >
                    Dismiss
                  </button>
                </div>
              {/if}
            </section>
          </PaperSheet>

          <!-- Physical manila divider tabs protruding directly from the bottom edge of the portfolio -->
          <nav class="folder-divider-tabs" aria-label="Archive and developer tools">
            <a class="divider-tab" href={debugGameHref} data-testid="lobby-debug-game">Solo Debug</a>
            <a class="divider-tab" href={replayHref} data-testid="lobby-replays">Replays</a>
            <a class="divider-tab" href="/debug" data-testid="lobby-design-bench">Design Bench</a>
          </nav>
        </div>
      </main>
    {/if}

    {#if passwordPrompt}
      <div class="cipher-backdrop" role="dialog" aria-modal="true" aria-label="Room cipher">
        <div class="cipher-frame">
          <PaperSheet {palette} stock="security" elevated tilt={-0.3} seed={91}>
            <form class="cipher-slip" onsubmit={submitPassword}>
              <h2>CIPHER REQUIRED · {passwordPrompt.title}</h2>
              {#if passwordPrompt.error}
                <p class="cipher-err">{passwordPrompt.error}</p>
              {/if}
              <!-- svelte-ignore a11y_autofocus -->
              <input
                class="type-input"
                type="password"
                autocomplete="new-password"
                bind:value={passwordDraft}
                autofocus
                placeholder="Enter room cipher"
                aria-label="Room password"
              />
              <div class="dispatch-actions">
                <button type="submit" class="stamp-btn primary" disabled={!passwordDraft}>Unlock</button>
                <button
                  type="button"
                  class="stamp-btn"
                  onclick={() => {
                    passwordPrompt = null;
                    passwordDraft = "";
                    onClearError?.();
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </PaperSheet>
        </div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .desk-lobby {
    position: fixed;
    inset: 0;
    overflow: hidden;
    font-family: var(--font-ui);
    color: var(--ink-paper);
  }

  .stage-center {
    position: relative;
    z-index: 1;
    height: 100%;
    display: grid;
    align-items:center; justify-items:start;
    padding: var(--space-6) var(--space-16);
    animation: desk-settle var(--duration-standard) var(--ease-mechanical) both;
  }

  .poster {
    position:absolute;
    inset:0;
    background:url("./art/riviera.webp") center center / cover;
    animation:establish 2.4s var(--ease-mechanical) both;
  }

  @keyframes establish { from { transform:scale(1.055); filter:brightness(0.62); } }
  @media (prefers-reduced-motion: reduce) { .poster { animation:none; } }

  .clearance-wrap {
    width: 30vw;
    position:absolute;
    left:6vw;
  }

  .clearance-slip {
    display:grid;
    gap:var(--space-10);
    color:var(--surface-manila);
  }
  .slip-header {
    font-family:var(--font-display);
    font-weight:800;
    text-transform:uppercase;
    transform:skewY(-5deg);
    letter-spacing:0.28em;
    font-size:var(--font-size-card-title);
  }
  .clearance-title {
    margin:var(--space-3) 0 0;
    font-size: 7rem; /* lint-design:allow-display-size */
    font-style:italic;
    letter-spacing:-0.045em;
    line-height:0.88;
    text-shadow:0.05em 0.07em var(--surface-desk);
  }
  .clearance-title em {color:var(--surface-saffron);}
  .clearance-form { width:min(24vw,22rem); }
  .clearance-form .type-input {background:var(--surface-map-margin);font-size:var(--font-size-sheet-title);padding:var(--space-3);}
  .clearance-form .stamp-btn {font-size:var(--font-size-overlay-title);font-style:italic;}
  .invite-line {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-primary);
  }

  .clearance-form {
    display: grid;
    gap: var(--space-3);
  }

  .portfolio-stack {
    width: min(44rem, calc(100vw - 3rem));
    display: flex;
    flex-direction: column;
    align-items: stretch;
    transform: rotate(-0.35deg);
  }

  .portfolio-sheet {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5) var(--space-6) var(--space-5);
    color: var(--ink-paper);
  }

  .portfolio-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3-5);
    padding-bottom: var(--space-2-5);
    border-bottom: 2px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .head-brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }

  .head-brand h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .signal-pip {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .signal-pip.live {
    color: var(--surface-vermilion);
  }

  .head-callsign {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }

  .callsign-name {
    font-family: var(--font-ui);
    font-size: var(--font-size-card-title);
    font-weight: 700;
  }

  .invite-band {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    background: color-mix(in srgb, var(--surface-sticker) 75%, transparent);
    border-left: 3.5px solid var(--surface-passport-allied);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
  }

  .portfolio-block {
    display: grid;
    gap: var(--space-2);
  }

  .portfolio-block + .portfolio-block {
    padding-top: var(--space-3);
    border-top: 1.5px solid color-mix(in srgb, var(--ink-paper) 16%, transparent);
  }

  .block-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .block-head h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.07em;
    color: var(--ink-paper);
  }

  .peer-tally {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
  }

  .dispatch-row {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.85fr);
    gap: var(--space-2);
  }

  .dispatch-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .code-join-inline {
    margin-left: auto;
    display: inline-flex;
    align-items: stretch;
    gap: var(--space-1-5);
  }

  .code-input {
    width: 7.4rem;
    text-transform: uppercase;
  }

  .paper-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: var(--space-1-5);
  }

  .dossier-row,
  .save-entry {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2-5);
    padding: var(--space-2) var(--space-2-5);
    background: color-mix(in srgb, var(--surface-sticker) 78%, transparent);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 18%, transparent);
    border-left: 3px solid var(--surface-passport-allied);
    color: var(--ink-paper);
    text-align: left;
  }

  .dossier-row {
    flex-direction: column;
    align-items: flex-start;
    cursor: pointer;
  }

  .dossier-row:hover,
  .save-entry.selected {
    background: var(--surface-sticker);
    border-color: var(--ink-paper);
  }

  .row-main {
    width: 100%;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    font-size: var(--font-size-body);
  }

  .row-code {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .row-sub {
    display: block;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }

  .save-pick {
    flex: 1;
    display: grid;
    gap: var(--space-0-5);
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    text-align: left;
    cursor: pointer;
    font-size: var(--font-size-body);
  }

  .save-actions {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
  }

  .save-edit {
    padding: var(--space-1-5) var(--space-2);
    background: var(--surface-sticker);
  }

  .type-input {
    width: 100%;
    padding: var(--space-2) var(--space-2-5);
    border: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-bottom-color: var(--ink-paper);
    background: color-mix(in srgb, var(--surface-sticker) 88%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
  }

  .type-input:focus {
    outline: none;
    border-color: var(--surface-vermilion);
    background: var(--surface-sticker);
  }

  .type-input.compact {
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-body);
    width: 10.5rem;
  }

  .stamp-btn {
    padding: var(--space-2) var(--space-3-5);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .stamp-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    background: var(--surface-sticker);
  }

  .stamp-btn.primary {
    background: var(--surface-vermilion);
    color: var(--surface-map-margin);
    border-color: var(--surface-vermilion);
  }

  .stamp-btn.primary:hover:not(:disabled) {
    background: var(--ink-stamp-allied);
  }

  .stamp-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ink-btn {
    padding: var(--space-0-5) var(--space-1);
    border: 0;
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .ink-btn:hover,
  .ink-btn.strong {
    color: var(--ink-paper);
    border-bottom-color: var(--ink-paper);
  }

  .ink-btn.danger:hover {
    color: var(--signal-espionage-deep);
    border-bottom-color: var(--signal-espionage-deep);
  }

  .inline-form {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }

  .error-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    background: var(--surface-manila);
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
  }

  /* Attached manila folder divider tabs extending directly from the bottom edge of the dispatch portfolio */
  .folder-divider-tabs {
    display: inline-flex;
    gap: var(--space-1-5);
    padding-left: var(--space-6);
    margin-top: calc(-1 * var(--space-0-5));
  }

  .divider-tab {
    padding: var(--space-1-5) var(--space-3-5) var(--space-1-5);
    background: var(--surface-manila-deep);
    border: 1.5px solid var(--border-paper);
    border-top: 0;
    border-radius: 0 0 4px 4px;
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-decoration: none;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .divider-tab:hover {
    background: var(--surface-manila);
    transform: translateY(2px);
  }

  .cipher-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 64%, transparent);
  }

  .cipher-frame {
    width: min(26rem, 90vw);
  }

  .cipher-slip {
    display: grid;
    gap: var(--space-3-5);
    padding: var(--space-5) var(--space-6);
    color: var(--ink-paper);
  }

  .cipher-slip h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    letter-spacing: 0.06em;
  }

  .cipher-err {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--signal-espionage-deep);
  }

  @keyframes desk-settle {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
</style>
