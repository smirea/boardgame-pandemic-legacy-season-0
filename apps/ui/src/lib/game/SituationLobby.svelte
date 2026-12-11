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
  import SituationBackdrop from "./SituationBackdrop.svelte";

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
  let roomTitle = $state("");
  let roomPassword = $state("");
  let codeInput = $state("");
  let passwordPrompt = $state<{ room: string; title: string; error: string | null } | null>(null);
  let passwordDraft = $state("");
  let notice = $state<string | null>(null);
  let creating = $state(false);
  let importInput = $state<HTMLInputElement>();

  const rooms = $derived(lobbySnap?.rooms ?? []);
  const peers = $derived(lobbySnap?.peers ?? []);

  $effect(() => {
    if (error?.code === "wrong-password" && error.room) {
      const target = error.room;
      const listed = untrack(() => rooms.find((r) => r.room === target));
      passwordPrompt = {
        room: target,
        title: listed?.info.title ?? target,
        error: error.message || "Incorrect cipher.",
      };
      passwordDraft = "";
    }
  });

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
    if (!cleaned) return;
    editingName = false;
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
      passwordPrompt = { room: room.room, title: room.info.title, error: null };
      passwordDraft = "";
    } else {
      soundscape.playFoley("paper-slide");
      onJoinGame({ room: room.room });
    }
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
    const cleaned = renameDraft.trim();
    renamingSaveId = null;
    if (!cleaned) return;
    await saveLibrary.rename(id, cleaned);
    await refreshSaves();
  }

  async function exportDossier(summary: SavedGameSummary<CampaignSaveMeta>) {
    const entry = await saveLibrary.get(summary.id);
    if (!entry) return;
    const slug = summary.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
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
  <SituationBackdrop />

  {#if palette}
    {#if !hasName}
      <main class="clearance-stage">
        <div class="clearance-wrap">
          <PaperSheet {palette} stock="security" elevated tilt={-0.65} seed={19}>
            <section class="clearance-slip" data-testid="lobby-name-gate">
              <div class="slip-header">
                <span class="file-stamp">CIA · FORM N4245</span>
                <InlineSymbol id="allied" size="1.45rem" />
              </div>
              <h1 class="clearance-title">PANDEMIC LEGACY: SEASON 0</h1>
              {#if inviteRoom}
                <p class="invite-line">Dispatch waiting for room <strong>{inviteRoom}</strong></p>
              {/if}
              <form class="clearance-form" onsubmit={submitName}>
                <label class="field">
                  <span class="field-caption">OPERATIVE CALLSIGN</span>
                  <!-- svelte-ignore a11y_autofocus -->
                  <input
                    class="type-input"
                    bind:value={nameDraft}
                    autofocus
                    maxlength="24"
                    autocomplete="off"
                    spellcheck="false"
                    placeholder="Agent Carter"
                    data-testid="lobby-player-name-input"
                  />
                </label>
                <button
                  type="submit"
                  class="stamp-btn primary"
                  disabled={!sanitizeLobbyPlayerName(nameDraft)}
                  data-testid="lobby-name-submit"
                >
                  {inviteRoom ? "Report to Room" : "Enter Situation Room"}
                </button>
              </form>
            </section>
          </PaperSheet>
        </div>
      </main>
    {:else}
      <main class="desk-spread">
        <!-- Upper desk bar: stamped title slip + single operative callsign tag -->
        <header class="desk-top">
          <div class="title-tag">
            <PaperSheet {palette} stock="manila" tilt={-0.6} seed={13}>
              <div class="title-tag-inner">
                <InlineSymbol id="allied" size="1.25rem" />
                <h1>SEASON 0 · 1962</h1>
                {#if lobbySnap}
                  <span class="signal-pip" class:live={lobbySnap.status === "connected"}>
                    {lobbySnap.status === "connected" ? "Lobby online" : lobbySnap.status}
                  </span>
                {/if}
              </div>
            </PaperSheet>
          </div>

          <div class="callsign-tag" data-testid="lobby-self-name">
            <PaperSheet {palette} stock="security" tilt={0.55} seed={37}>
              <div class="callsign-inner">
                {#if editingName}
                  <form class="inline-form" onsubmit={submitEditName}>
                    <!-- svelte-ignore a11y_autofocus -->
                    <input
                      class="type-input compact"
                      bind:value={editNameDraft}
                      autofocus
                      maxlength="24"
                      aria-label="Operative callsign"
                    />
                    <button type="submit" class="ink-btn">Save</button>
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
            </PaperSheet>
          </div>
        </header>

        {#if inviteRoom}
          <div class="invite-strip">
            <PaperSheet {palette} stock="manila" elevated tilt={0.2} seed={83}>
              <div class="invite-inner">
                <span>Dispatched to room <strong>{inviteRoom}</strong></span>
                <button
                  type="button"
                  class="stamp-btn primary"
                  onclick={() => onJoinGame({ room: inviteRoom })}
                >
                  Join Table
                </button>
              </div>
            </PaperSheet>
          </div>
        {/if}

        <!-- Organic two-column 1962 paper spread resting directly on the lit walnut desk -->
        <div class="artifact-grid">
          <!-- LEFT: Manila Operations Folder — Open Tables & Room Code -->
          <div class="artifact-col">
            <PaperSheet {palette} stock="manila" elevated tilt={-0.55} seed={23}>
              <section
                class="folder-sheet"
                aria-label="Open tables"
                {@attach feedback("OpenTablesFolder", () => ({ rooms: rooms.length, peers: peers.length }))}
              >
                <div class="sheet-head">
                  <h2>OPEN TABLES</h2>
                  {#if peers.length > 1}
                    <span class="peer-tally">{peers.map((p) => p.name).join(" · ")}</span>
                  {/if}
                </div>

                {#if rooms.length > 0}
                  <ul class="paper-list">
                    {#each rooms as room (room.room)}
                      <li>
                        <button type="button" class="dossier-row" onclick={() => joinByListing(room)}>
                          <span class="row-main">
                            <strong>{room.info.title}</strong>
                            <span class="row-code">{room.room}{room.locked ? " · LOCKED" : ""}</span>
                          </span>
                          <span class="row-sub">
                            {#if room.info.meta}
                              {monthLabel(room.info.meta.month)}
                              {#if room.info.meta.branch === "sabik"} · ZODIAC{/if}
                              ·
                            {/if}
                            {room.info.players.join(", ") || room.info.hostName}
                          </span>
                        </button>
                      </li>
                    {/each}
                  </ul>
                {:else}
                  <p class="quiet-line">No active briefings on shortwave.</p>
                {/if}

                <form class="code-form" onsubmit={submitJoinCode}>
                  <input
                    class="type-input"
                    bind:value={codeInput}
                    maxlength="12"
                    placeholder="ROOM CODE"
                    aria-label="Room code"
                  />
                  <button type="submit" class="stamp-btn" disabled={!normalizeRoomCode(codeInput)}>
                    Join
                  </button>
                </form>
              </section>
            </PaperSheet>
          </div>

          <!-- RIGHT: Stacked Security Dispatch Slip (Start) + Manila Archive (Saved Dossiers) -->
          <div class="artifact-col stacked">
            <PaperSheet {palette} stock="security" elevated tilt={0.45} seed={53}>
              <section
                class="dispatch-sheet"
                aria-label="Start operation"
                {@attach feedback("StartOperationSlip", () => ({ selectedSaveId }))}
              >
                <div class="sheet-head">
                  <h2>NEW DISPATCH</h2>
                  <button type="button" class="ink-btn" onclick={() => importInput?.click()}>
                    Import JSON
                  </button>
                  <input
                    bind:this={importInput}
                    type="file"
                    accept=".json,application/json"
                    hidden
                    onchange={onImportFile}
                  />
                </div>

                <div class="dispatch-fields">
                  <input
                    class="type-input"
                    bind:value={roomTitle}
                    maxlength="36"
                    placeholder={`${playerName}'s Operation`}
                    aria-label="Operation name"
                  />
                  <input
                    class="type-input"
                    bind:value={roomPassword}
                    maxlength="24"
                    type="password"
                    placeholder="Room cipher (blank for open)"
                    aria-label="Room password"
                  />
                </div>

                <div class="dispatch-actions">
                  <button
                    type="button"
                    class="stamp-btn primary"
                    disabled={creating}
                    onclick={() => launch("host")}
                    data-testid="lobby-host-game"
                  >
                    Host Campaign
                  </button>
                  <button
                    type="button"
                    class="stamp-btn"
                    disabled={creating}
                    onclick={() => launch("solo")}
                    data-testid="lobby-play-solo"
                  >
                    Play solo
                  </button>
                </div>
              </section>
            </PaperSheet>

            <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.35} seed={71}>
              <section
                class="archive-sheet"
                aria-label="Saved dossiers"
                {@attach feedback("SavedDossiersStack", () => ({ count: saves.length }))}
              >
                <div class="sheet-head">
                  <h2>SAVED DOSSIERS</h2>
                </div>

                {#if saves.length > 0}
                  <ul class="paper-list">
                    {#each saves.slice(0, 5) as summary (summary.id)}
                      {@const selected = selectedSaveId === summary.id}
                      <li class="save-entry" class:selected>
                        {#if renamingSaveId === summary.id}
                          <form
                            class="inline-form"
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
                              maxlength="36"
                              aria-label="Dossier name"
                            />
                            <button type="submit" class="ink-btn">Save</button>
                          </form>
                        {:else}
                          <div class="save-row-top">
                            <button
                              type="button"
                              class="save-select"
                              onclick={() => {
                                selectedSaveId = selected ? null : summary.id;
                                if (!selected) roomTitle = summary.name;
                              }}
                            >
                              <strong>{summary.name}</strong>
                              <span class="row-sub">
                                {summary.subtitle}
                                {#if summary.meta && summary.meta.succeeding + summary.meta.adequate + summary.meta.failing > 0}
                                  · {summary.meta.succeeding}S {summary.meta.adequate}A {summary.meta.failing}F
                                {/if}
                                {#if summary.meta?.branch === "sabik"} · ZODIAC{/if}
                              </span>
                            </button>
                            <div class="save-tools">
                              <button type="button" class="ink-btn strong" onclick={() => launch("solo", summary.id)}>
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
                              <button type="button" class="ink-btn" onclick={() => exportDossier(summary)}>
                                Export
                              </button>
                              <button type="button" class="ink-btn danger" onclick={() => deleteDossier(summary.id)}>
                                Burn
                              </button>
                            </div>
                          </div>
                        {/if}
                      </li>
                    {/each}
                  </ul>
                {:else}
                  <p class="quiet-line">Campaign dossiers file here automatically once begun.</p>
                {/if}
              </section>
            </PaperSheet>
          </div>
        </div>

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

        <!-- Desk-edge archival index tabs -->
        <footer class="desk-tabs">
          <nav class="tab-rail" aria-label="Archive and developer tools">
            <a class="index-tab" href={debugGameHref} data-testid="lobby-debug-game">Solo Debug</a>
            <a class="index-tab" href={replayHref} data-testid="lobby-replays">Replays</a>
            <a class="index-tab" href="/debug" data-testid="lobby-design-bench">Design Bench</a>
          </nav>
        </footer>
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

  .clearance-stage {
    position: relative;
    z-index: 1;
    height: 100%;
    display: grid;
    place-items: center;
    padding: 2rem;
    animation: desk-settle var(--duration-standard) var(--ease-mechanical) both;
  }

  .clearance-wrap {
    width: min(31rem, calc(100vw - 3rem));
  }

  .clearance-slip {
    display: grid;
    gap: 1rem;
    padding: 1.65rem 1.85rem 1.75rem;
    color: var(--ink-paper);
  }

  .slip-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .file-stamp {
    padding: 0.14rem 0.5rem;
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .clearance-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 2.35rem;
    font-weight: 800;
    line-height: 0.98;
    letter-spacing: 0.03em;
    color: var(--ink-paper);
  }

  .invite-line {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.9rem;
    color: var(--surface-blueprint-deep);
  }

  .clearance-form {
    display: grid;
    gap: 0.85rem;
  }

  .field {
    display: grid;
    gap: 0.3rem;
  }

  .field-caption {
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .desk-spread {
    position: relative;
    z-index: 1;
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 1.05rem;
    padding: 1.25rem 1.85rem 1.15rem;
    max-width: 78rem;
    margin: 0 auto;
    animation: desk-settle var(--duration-standard) var(--ease-mechanical) both;
  }

  .desk-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  .title-tag-inner,
  .callsign-inner {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.42rem 0.85rem;
    color: var(--ink-paper);
  }

  .title-tag-inner h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.38rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .signal-pip {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    color: var(--ink-paper-muted);
  }

  .signal-pip.live {
    color: var(--surface-passport-allied);
    font-weight: 700;
  }

  .callsign-name {
    font-family: var(--font-ui);
    font-size: 0.95rem;
    font-weight: 700;
  }

  .invite-strip {
    justify-self: center;
  }

  .invite-inner {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    padding: 0.5rem 0.9rem;
    font-family: var(--font-typewriter);
    font-size: 0.88rem;
  }

  .artifact-grid {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
    gap: 1.55rem;
    align-items: start;
    align-content: center;
  }

  .artifact-col {
    display: grid;
  }

  .artifact-col.stacked {
    gap: 1.1rem;
  }

  .folder-sheet,
  .dispatch-sheet,
  .archive-sheet {
    display: grid;
    gap: 0.8rem;
    padding: 1.15rem 1.35rem 1.2rem;
    color: var(--ink-paper);
  }

  .folder-sheet {
    min-height: 22rem;
    grid-template-rows: auto minmax(0, 1fr) auto;
  }

  .sheet-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.6rem;
    padding-bottom: 0.42rem;
    border-bottom: 2px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
  }

  .sheet-head h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--ink-paper);
  }

  .peer-tally {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    color: var(--ink-paper-muted);
  }

  .paper-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.42rem;
    align-content: start;
  }

  .dossier-row {
    width: 100%;
    display: grid;
    gap: 0.14rem;
    text-align: left;
    padding: 0.52rem 0.68rem;
    border: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
    color: var(--ink-paper);
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      transform var(--duration-fast) var(--ease-mechanical);
  }

  .dossier-row:hover {
    border-color: var(--ink-paper);
    transform: translateX(2px);
  }

  .row-main {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .row-main strong,
  .save-select strong {
    font-family: var(--font-ui);
    font-size: 0.96rem;
    font-weight: 700;
    color: var(--ink-paper);
  }

  .row-code {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--surface-blueprint-deep);
  }

  .row-sub {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    color: var(--ink-paper-muted);
  }

  .save-entry {
    padding: 0.46rem 0.64rem;
    border: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 72%, transparent);
  }

  .save-entry.selected {
    border-color: var(--surface-passport-allied);
    background: var(--surface-sticker);
  }

  .save-row-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
  }

  .save-select {
    display: grid;
    gap: 0.1rem;
    text-align: left;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    flex: 1;
  }

  .save-tools {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    flex: none;
  }

  .quiet-line {
    margin: 0.4rem 0;
    font-family: var(--font-typewriter);
    font-size: 0.88rem;
    color: var(--ink-paper-muted);
  }

  .dispatch-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }

  .code-form {
    display: flex;
    gap: 0.5rem;
    padding-top: 0.55rem;
    border-top: 1px solid color-mix(in srgb, var(--ink-paper) 16%, transparent);
  }

  .type-input {
    flex: 1;
    width: 100%;
    padding: 0.44rem 0.58rem;
    border: 0;
    border-bottom: 2px solid color-mix(in srgb, var(--ink-paper) 42%, transparent);
    background: color-mix(in srgb, var(--surface-sticker) 75%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.92rem;
    font-weight: 700;
  }

  .type-input:focus {
    outline: none;
    border-bottom-color: var(--surface-passport-allied);
    background: var(--surface-sticker);
  }

  .type-input.compact {
    padding: 0.22rem 0.42rem;
    font-size: 0.86rem;
    width: 10.5rem;
  }

  .dispatch-actions {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .stamp-btn {
    padding: 0.48rem 1rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.92rem;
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
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    border-color: var(--surface-passport-allied);
  }

  .stamp-btn.primary:hover:not(:disabled) {
    background: var(--ink-stamp-allied);
  }

  .stamp-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .ink-btn {
    padding: 0.14rem 0.3rem;
    border: 0;
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-display);
    font-size: 0.82rem;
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
    gap: 0.45rem;
  }

  .error-strip {
    justify-self: center;
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.42rem 0.85rem;
    background: var(--surface-manila);
    border: 1.5px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    font-weight: 700;
  }

  .desk-tabs {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    flex: 0 0 auto;
  }

  .tab-rail {
    display: inline-flex;
    gap: 0.5rem;
  }

  .index-tab {
    padding: 0.34rem 0.82rem;
    background: var(--surface-manila-deep);
    border: 1.5px solid var(--border-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-decoration: none;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .index-tab:hover {
    background: var(--surface-manila);
    transform: translateY(-2px);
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
    gap: 0.85rem;
    padding: 1.25rem 1.4rem;
    color: var(--ink-paper);
  }

  .cipher-slip h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.1rem;
    letter-spacing: 0.06em;
  }

  .cipher-err {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    color: var(--signal-espionage-deep);
  }

  @keyframes desk-settle {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
</style>
