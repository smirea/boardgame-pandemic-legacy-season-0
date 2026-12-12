<script lang="ts">
  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import type { GameRecording } from "@repo/game";
  import { downloadJson } from "@stefan.inc/boardgame-engine/browser";
  import { provideCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { createPeerId } from "@stefan.inc/game-networking";
  import { onDestroy, onMount, untrack } from "svelte";
  import { online } from "svelte/reactivity/window";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Campaign from "#lib/game/Campaign.svelte";
  import { loadDeskAssets, type DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { loadReplay, type LoadedReplay } from "#lib/session/replay.ts";
  import { describeReplay, replayLibrary } from "#lib/session/replays.ts";
  import { campaignLibrary, saveLibrary } from "#lib/session/saves.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import { readActiveSession, writeActiveSession, type ActiveGameSession } from "#lib/session/stored.ts";
  import { provideSessionGuide } from "#lib/tutorial/guide.svelte.ts";
  import Home from "./Home.svelte";
  import Replay from "./Replay.svelte";
  import SessionMenu from "./SessionMenu.svelte";

  let { isolated = false }: { isolated?: boolean } = $props();
  const library = untrack(() => isolated ? campaignLibrary(true) : saveLibrary);
  const player = untrack(() => isolated ? createPeerId() : undefined);
  const covers = provideCovers();
  const localRecords = new Map<string, GameRecording>();
  let assets = $state.raw<DeskAssetBundle>();
  let session = $state.raw<GameSession>();
  let playback = $state.raw<LoadedReplay>();
  let opening = $state(false);
  let menu = $state(false);
  const guide = provideSessionGuide(() => session, {
    persist: untrack(() => !isolated), suspended: () => menu,
  });
  let problem = $state("");
  let retryOpen = $state<() => void>();
  let closed = false;
  let lastName = $state<string>();
  let invitation = $state(untrack(() => page.url.searchParams.get("join") ?? undefined));
  const fatal = $derived(problem || session?.fatal);

  function route(active: boolean) {
    if (isolated) return;
    replaceState(active ? "/#table" : "/", {});
  }

  async function open(request: ActiveGameSession, fresh: boolean, name?: string) {
    if (opening) return;
    if (name) lastName = name;
    problem = "";
    retryOpen = undefined;
    opening = true;
    try {
      const entry = request.mode === "join" || fresh ? null : await library.get(request.saveId);
      if (!fresh && request.mode !== "join" && !entry) throw new Error("The saved campaign is missing or incompatible. Your original file has been kept.");
      assets = await loadDeskAssets();
      if (closed) return;
      const game = new GameSession({
        ...request, name, player, save: entry?.save ?? null,
        persist: !isolated, temporary: isolated ? { library, replays: localRecords } : undefined,
      });
      guide.open(request.mode === "join" ? `room/${request.room}` : `save/${request.saveId}`);
      session = game;
      if (!isolated) writeActiveSession(request);
      route(true);
    } catch (error) {
      problem = String(error);
      retryOpen = () => void open(request, fresh, name);
    } finally {
      opening = false;
    }
  }

  async function recordings() {
    if (!isolated) return replayLibrary.list();
    return [...localRecords.values()].map((record) => {
      const frames = loadReplay(record).frames;
      return describeReplay(record, frames.at(-1)!.world);
    });
  }

  async function replay(id: string) {
    opening = true;
    try {
      const record = isolated ? localRecords.get(id) : await replayLibrary.get(id);
      assets = await loadDeskAssets();
      playback = loadReplay(record);
    } catch (error) {
      problem = `Could not open this recording. ${String(error)}`;
    } finally {
      opening = false;
    }
  }

  function close() {
    if (session) lastName = session.playerName;
    retryOpen = undefined;
    session?.close();
    session = undefined;
    playback = undefined;
    soundscape.stopVoice();
    soundscape.stopScore();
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
    if (retry) replaceState(`${page.url.pathname}?join=${encodeURIComponent(retry)}`, {});
    else route(false);
  }

  function key(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.repeat || !menu) return;
    covers.closeTop();
    event.stopPropagation();
    event.preventDefault();
  }

  onMount(() => {
    if (!isolated && page.url.hash === "#table") {
      const saved = readActiveSession();
      if (saved) void open(saved, false);
      else route(false);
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

<div class="station">
  {#if fatal}
    <div class="status" role="alert">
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
  {:else if opening || (session && !session.view)}
    <div class="status" role="status">
      {#if session?.mode === "join" && online.current === false}
        <p>Offline · Waiting to reconnect to {session.room}…</p>
      {:else if session?.waitingForHost}
        <p>No host found for {session.room} on the last check. Retrying…</p>
      {:else}
        <p>{session?.room ? `Connecting to ${session.room}…` : "Unfolding the map…"}</p>
      {/if}
      {#if session}<button type="button" onclick={() => leave()}>Return home</button>{/if}
    </div>
  {:else if assets && playback}
    <Replay {assets} replay={playback} onexit={() => leave()} />
  {:else if session && assets}
    <div class="live" inert={menu}>
      <Campaign {session} {assets} paused={menu} onmenu={() => menu = true} />
    </div>
    {#if menu}
      <SessionMenu {session} palette={assets.palette} onclose={() => menu = false} onexit={(force) => leave(force)} />
    {/if}
    {#if !menu && (session.savingError || (session.mode !== "solo" && session.status !== "connected"))}
      <button class="warning" type="button" onclick={() => menu = true}>
        {session.savingError || `${session.mode === "join" && online.current === false ? "Offline" : session.connectionLabel} · ${session.room}`}
      </button>
    {/if}
  {:else}
    <Home {library} {isolated} {invitation} {lastName} onopen={open} {recordings} onreplay={replay} />
  {/if}
</div>

<style>
  .station, .live { position: absolute; inset: 0; isolation: isolate; overflow: hidden; }
  .station { background: var(--surface-desk); }
  .live { animation: light 400ms ease-out both; }
  .status { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--space-4); }
  .status p { max-width: 36rem; font-size: var(--font-size-sheet-title); text-align: center; overflow-wrap: anywhere; }
  button { cursor: pointer; padding: var(--space-2) var(--space-4); background: var(--surface-chrome); }
  button:hover { color: var(--signal-attention); }
  .warning { position: absolute; z-index: var(--z-menu); left: 50%; top: var(--space-3); transform: translateX(-50%); color: var(--signal-warning); }
  @keyframes light { from { opacity: 0; } }
</style>
