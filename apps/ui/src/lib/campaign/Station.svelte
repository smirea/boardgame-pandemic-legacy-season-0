<script lang="ts">
  import { replaceState } from "$app/navigation";
  import type { GameRecording } from "@repo/game";
  import { normalizeRoomCode } from "@stefan.inc/boardgame-engine";
  import { createTabletopKeyHandler, DEFAULT_MODAL_SELECTOR, downloadJson, pressShortcut } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { provideCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { createPeerId } from "@stefan.inc/game-networking";
  import { onDestroy, onMount, untrack } from "svelte";
  import { online } from "svelte/reactivity/window";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { registerSessionFeedback } from "#lib/feedback.ts";
  import Campaign from "#lib/game/Campaign.svelte";
  import { loadDeskAssets, type DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { loadReplay, type LoadedReplay } from "#lib/session/replay.ts";
  import { describeReplay, replayLibrary } from "#lib/session/replays.ts";
  import { campaignLibrary, saveLibrary } from "#lib/session/saves.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import { readActiveSession, writeActiveSession, type TableSessionRequest } from "#lib/session/stored.ts";
  import { provideSessionGuide } from "#lib/tutorial/guide.svelte.ts";
  import Home from "./Home.svelte";
  import Replay from "./Replay.svelte";
  import { tableRoot } from "./tableRoot.ts";
  import SessionMenu from "./SessionMenu.svelte";
  import Shortcuts from "./Shortcuts.svelte";

  let { isolated = false }: { isolated?: boolean } = $props();
  const library = untrack(() => isolated ? campaignLibrary(true) : saveLibrary);
  const player = untrack(() => isolated ? createPeerId() : undefined);
  const covers = provideCovers();
  const mountTable = tableRoot(table);
  const localRecords = new Map<string, GameRecording>();
  let assets = $state.raw<DeskAssetBundle>();
  let session = $state.raw<GameSession>();
  let playback = $state.raw<{ id: string; loaded: LoadedReplay; initialFrame: number }>();
  type Entry = { id: string; frame?: number } | { request: TableSessionRequest; fresh: boolean; name?: string };
  let opening = $state.raw<Entry>();
  let returnToJoin = $state(false);
  let stalled = $state(false);
  let menu = $state(false);
  let shortcuts = $state(false);
  let shortcutSheet = $state<ReturnType<typeof Shortcuts>>();
  let railSelector = $state<string>();
  const guide = provideSessionGuide(() => session, {
    persist: untrack(() => !isolated), suspended: () => menu || shortcuts,
  });
  let live = $state<HTMLElement>();
  let problem = $state("");
  let retryOpen = $state<() => void>();
  let closed = false;
  let lastName = $state<string>();
  const initialInvite = untrack(() => {
    if (typeof window === "undefined") return undefined;
    const params = new URLSearchParams(location.search);
    return normalizeRoomCode(params.get("join") ?? params.get("room") ?? "") || undefined;
  });
  const initialActive = untrack(() => {
    if (isolated || typeof window === "undefined") return null;
    const active = readActiveSession();
    if (!active) return null;
    const params = new URLSearchParams(location.search);
    const explicitJoin = normalizeRoomCode(params.get("join") ?? "") || null;
    if (explicitJoin && (active.mode === "solo" || active.mode === "replay" || active.room !== explicitJoin)) {
      return null;
    }
    const urlRoom = normalizeRoomCode(params.get("room") ?? "") || null;
    if (urlRoom && (active.mode === "solo" || active.mode === "replay" || active.room !== urlRoom)) {
      return null;
    }
    return active;
  });
  let resuming = $state(Boolean(initialActive));
  let invitation = $state<string | undefined>(initialActive ? undefined : initialInvite);
  const fatal = $derived(problem || session?.fatal);

  function updateUrl(params: { room?: string | null; join?: string | null }) {
    if (isolated || typeof window === "undefined") return;
    const url = new URL(location.href);
    if ("room" in params) {
      if (params.room) url.searchParams.set("room", params.room);
      else url.searchParams.delete("room");
    }
    if ("join" in params) {
      if (params.join) url.searchParams.set("join", params.join);
      else url.searchParams.delete("join");
    }
    url.hash = "";
    const next = url.pathname + url.search;
    if (next !== location.pathname + location.search + location.hash) {
      replaceState(next, {});
    }
  }

  $effect(() => {
    const active = session;
    if (!active) return;
    return registerSessionFeedback(isolated ? "debug-campaign" : "campaign", () => active);
  });

  $effect(() => {
    stalled = false;
    if (session?.mode !== "join" || session.view || fatal || session.waitingForHost || online.current === false) return;
    // The transport retries failed signaling and ICE silently. Allow one full negotiation.
    const timer = setTimeout(() => stalled = true, 15_000);
    return () => clearTimeout(timer);
  });

  function enterAlert(alert: HTMLElement) {
    untrack(() => soundscape.endSession());
    menu = false;
    shortcuts = false;
    alert.querySelector("button")?.focus();
  }

  function open(request: TableSessionRequest, fresh: boolean, name?: string) {
    return begin({ request, fresh, name });
  }

  function replay(id: string, frame?: number) {
    return begin({ id, frame });
  }

  async function begin(entry: Entry) {
    if (closed || opening || session || playback) return;
    returnToJoin = "request" in entry && entry.request.mode === "join";
    problem = "";
    retryOpen = undefined;
    opening = entry;
    try {
      if ("id" in entry) {
        const record = isolated ? localRecords.get(entry.id) : await replayLibrary.get(entry.id);
        if (opening !== entry) return;
        if (!record) throw new Error(`Replay recording "${entry.id}" not found`);
        const initialFrame = entry.frame ?? 0;
        const bundle = await loadDeskAssets();
        if (opening !== entry) return;
        const loaded = loadReplay(record);
        if (!isolated) writeActiveSession({ mode: "replay", replayId: entry.id, frame: initialFrame });
        updateUrl({ room: null, join: null });
        playback = { id: entry.id, loaded, initialFrame };
        assets = bundle;
        return;
      }
      const { request, fresh, name } = entry;
      if (name) lastName = name;
      const saved = request.mode === "join" || fresh ? null : await library.get(request.saveId);
      if (opening !== entry) return;
      if (!fresh && request.mode !== "join" && !saved) throw new Error("The saved campaign is missing or incompatible. Your original file has been kept.");
      const bundle = await loadDeskAssets();
      if (opening !== entry) return;
      assets = bundle;
      const next = new GameSession({
        ...request, name, player, save: saved?.save ?? null, local: saved?.local,
        persist: !isolated, temporary: isolated ? { library, replays: localRecords } : undefined,
      });
      if (!isolated && fresh && request.mode !== "join") {
        try {
          await next.flush();
        } catch (error) {
          next.close();
          throw error;
        }
        if (opening !== entry) {
          next.close();
          return;
        }
      }
      if (!isolated) writeActiveSession(request);
      updateUrl({ room: request.mode === "solo" ? null : request.room, join: null });
      session = next;
      guide.open(request.mode === "join" ? `room/${request.room}` : `save/${request.saveId}`);
    } catch (error) {
      if (opening !== entry) return;
      problem = "id" in entry ? `Could not open this recording. ${String(error)}` : String(error);
      retryOpen = () => void begin(entry);
    } finally {
      if (opening === entry) opening = undefined;
    }
  }

  async function recordings() {
    if (!isolated) return replayLibrary.list();
    return [...localRecords.values()].map((record) => {
      const frames = loadReplay(record).frames;
      return describeReplay(record, frames.at(-1)!.world);
    });
  }

  function close() {
    resuming = false;
    opening = undefined;
    shortcuts = false;
    if (session) lastName = session.playerName;
    retryOpen = undefined;
    session?.close();
    session = undefined;
    playback = undefined;
    soundscape.endSession();
  }

  async function leave(force = false, retry?: string) {
    if (!force && session && !session.replaced) {
      try {
        await session.flush();
      } catch (error) {
        if (session.savingError) menu = true;
        else problem = String(error);
        return;
      }
    }
    menu = false;
    problem = "";
    if (!isolated) writeActiveSession(null);
    invitation = retry;
    close();
    updateUrl({ room: null, join: retry ?? null });
  }

  function key(event: KeyboardEvent) {
    if (event.repeat && event.key === "Enter" && (opening || fatal || (session && !session.view))) {
      event.preventDefault();
      return;
    }
    if (event.key !== "Escape" || event.repeat || !(menu || shortcuts) || !covers.closeTop()) return;
    event.stopPropagation();
    event.preventDefault();
  }

  function railTrigger() {
    const focus = document.activeElement;
    const heading = focus === document.body || focus?.matches("[role=region][tabindex='-1']");
    if (focus?.closest("[data-room-chat]") || (heading && live?.querySelector("[data-room-chat]:not([inert])"))) {
      return "[aria-keyshortcuts='/']";
    }
    const button = focus?.matches("[role=application]") && live?.contains(focus)
      ? live.querySelector("[data-tool][aria-pressed=true]")
      : focus?.closest("nav[aria-label='Table talk'] > button");
    const key = button?.getAttribute("aria-keyshortcuts");
    if (key) return `[aria-keyshortcuts="${CSS.escape(key)}"]`;
    const label = button?.getAttribute("aria-label");
    return label ? `[aria-label="${CSS.escape(label)}"]` : undefined;
  }

  function toggleShortcuts() {
    if (!shortcuts) {
      live?.querySelector<HTMLElement>("[data-table-modal]:popover-open")?.hidePopover();
      // Reversing the scrim's outro resumes the same inspection and its original trigger.
      if (shortcutSheet) shortcutSheet.refocus();
      else railSelector = railTrigger();
    }
    shortcuts = !shortcuts;
  }

  // Space and Z press the control on screen that declares them, so it stays the only path to its command.
  const keys = createTabletopKeyHandler({
    // Orders still allow map aiming, and TableTalk owns Escape and / while chat is open.
    modalSelector: `${DEFAULT_MODAL_SELECTOR}, [data-order-sheet], [data-room-chat]:not([inert])`,
    onToggleHotkeys: toggleShortcuts,
    onUndo: () => pressShortcut(live!, "Z"),
    onAdvance: () => pressShortcut(live!, "Space"),
  });

  function hotkey(event: KeyboardEvent) {
    if (event.repeat && event.key === "?") return;
    if (live?.isConnected) keys.onkeydown(event);
  }

  onMount(() => {
    if (initialActive) {
      const boot = initialActive.mode === "replay"
        ? replay(initialActive.replayId, initialActive.frame)
        : open(initialActive, false);
      void boot.finally(() => { resuming = false; });
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  onDestroy(() => {
    closed = true;
    close();
    if (isolated) library.dispose();
  });
</script>

{#snippet table()}
  {#if session && assets}
    <div class="live" bind:this={live} inert={menu || shortcuts}>
      <Campaign {session} {assets} paused={menu || shortcuts} onmenu={() => menu = true} />
    </div>
    {#if menu}
      <SessionMenu {session} {library} palette={assets.palette} covered={shortcuts} onshortcuts={toggleShortcuts}
        onclose={() => menu = false} onexit={(force) => leave(force)} />
    {/if}
    {#if shortcuts}
      <Shortcuts bind:this={shortcutSheet} {live} {railSelector} onclose={() => shortcuts = false} />
    {/if}
  {/if}
{/snippet}

<svelte:window onkeydown={hotkey} />
<div class="station" {@attach feedback("Station", () => ({ mode: session?.mode, menu, shortcuts }))}>
  {#if fatal}
    <div data-preview class="status" role="alert" {@attach enterAlert}>
      <p>{fatal}</p>
      {#if session && session.mode !== "join"}
        <button type="button" onclick={() => downloadJson(session!.roomTitle + ".json", session!.exportSave())}>Download backup</button>
      {/if}
      {#if retryOpen}
        <button type="button" onclick={retryOpen}>Retry opening</button>
      {:else if session?.errorCode === "invalid-state"}
        <button type="button" onclick={() => location.reload()}>Reload game</button>
      {:else if session?.room && session.mode === "join"}
        <button type="button" onclick={() => leave(true, session!.room!)}>Try this room again</button>
      {/if}
      <button type="button" onclick={() => leave(true)}>Return home</button>
    </div>
  {:else if resuming || opening || (session && !session.view)}
    <div data-preview class="status" role="status">
      {#if session?.mode === "join" && online.current === false}
        <p>Offline · Waiting to reconnect to {session.room}…</p>
      {:else if session?.waitingForHost}
        <p>No host found for {session.room} on the last check. Retrying…</p>
      {:else if stalled}
        <p>Still trying to reach {session?.room}. The room service or the connection to the host may be unavailable.</p>
      {:else if resuming && !session}
        <p>{initialActive?.mode === "join" ? `Connecting to ${initialActive.room}…` : initialActive?.mode === "replay" ? "Opening recording…" : "Restoring table…"}</p>
      {:else}
        <p>{session?.room ? `Connecting to ${session.room}…` : "Unfolding the map…"}</p>
      {/if}
      {#if session?.mode === "join"}
        <button type="button" {@attach (button) => { button.focus(); }} onclick={() => leave(true, session!.room!)}>Edit room details</button>
      {/if}
      <button type="button" onclick={() => leave()}>Return home</button>
    </div>
  {:else if assets && playback}
    <Replay
      {assets}
      replay={playback.loaded}
      initialFrame={playback.initialFrame}
      persist={!isolated}
      onframe={(frame) => {
        if (!isolated && playback) writeActiveSession({ mode: "replay", replayId: playback.id, frame });
      }}
      onexit={() => leave()}
    />
  {:else if session && assets}
    <div class="surface" {@attach mountTable}></div>
    {#if !menu && (session.savingError || (session.mode !== "solo" && session.status !== "connected"))}
      <button data-preview class="warning" type="button" onclick={() => menu = true}>
        {session.savingError || `${session.mode === "join" && online.current === false ? "Offline" : session.connectionLabel} · ${session.room}`}
      </button>
    {/if}
  {:else}
    <Home {library} {isolated} {invitation} {lastName} {returnToJoin} onopen={open} {recordings} onreplay={replay} />
  {/if}
</div>

<style>
  .station, .surface, .live { position: absolute; inset: 0; isolation: isolate; overflow: hidden; }
  .station { background: var(--surface-desk); }
  .status { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--space-4); }
  .status p { max-width: 36rem; font-size: var(--font-size-sheet-title); text-align: center; overflow-wrap: anywhere; }
  button { cursor: pointer; padding: var(--space-2) var(--space-4); background: var(--surface-chrome); }
  button:hover { color: var(--signal-attention); }
  .warning { position: absolute; z-index: var(--z-menu); left: 50%; top: var(--space-3); transform: translateX(-50%); color: var(--signal-warning); }
</style>
