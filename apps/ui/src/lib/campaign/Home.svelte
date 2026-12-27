<script module lang="ts">
  // Station remounts Home after playback. Keep the return point local to that Station.
  const lastReplay = new WeakMap<(id: string) => void, string>();
</script>

<script lang="ts">
  import { hashSeed, normalizeRoomCode, parseLobbyRoomInfo, sanitizeLobbyPlayerName, type OpenRoomListing } from "@stefan.inc/boardgame-engine";
  import { downloadJson, readJsonFile, type SavedGameSummary } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { createRoomCode, createWebRtcTransport } from "@stefan.inc/game-networking";
  import { getAbortSignal, onMount, tick, untrack } from "svelte";
  import { online } from "svelte/reactivity/window";
  import { readPalette } from "#lib/scene/palette.ts";
  import type { ReplaySummary } from "#lib/session/replays.ts";
  import type { CampaignSaveMeta, saveLibrary } from "#lib/session/saves.ts";
  import { clearStoredCampaignExtras, storedName, type TableSessionRequest } from "#lib/session/stored.ts";
  import { LS } from "#lib/storage.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  type Page = "new" | "host" | "join" | "resume" | "replay";
  type Summary = SavedGameSummary<CampaignSaveMeta>;

  let { library, isolated = false, invitation, lastName, returnToJoin, onopen, recordings, onreplay }: {
    library: typeof saveLibrary;
    isolated?: boolean;
    invitation?: string;
    lastName?: string;
    returnToJoin?: boolean;
    onopen: (request: TableSessionRequest, fresh: boolean, name: string) => Promise<void>;
    recordings: () => Promise<ReplaySummary[]>;
    onreplay: (id: string) => void;
  } = $props();

  const palette = readPalette();
  const guide = getGuide();
  const headings: Record<Page, string> = {
    new: "New campaign", host: "Host a table", join: "Join a table",
    resume: "Saved campaigns", replay: "Recordings",
  };
  let page = $state<Page | null>(untrack(() => invitation ? "join" : null));
  let name = $state(untrack(() => lastName ?? (isolated ? "Player" : storedName())));
  let title = $state("Operation Medusa");
  let password = $state("");
  let code = $state(untrack(() => invitation ?? ""));
  let problem = $state("");
  let busy = $state(false);
  let selected = $state.raw<Summary>();
  let refresh = $state(0);
  let discovery = $state<"checking" | "ready" | "unavailable">("checking");
  let rooms = $state.raw<OpenRoomListing[]>([]);
  let saves = $state.raw<Summary[]>([]);
  let records = $state.raw<ReplaySummary[]>([]);
  let offset = $state(0);
  let renamingId = $state<string | null>(null);
  let renameDraft = $state("");
  let confirmingDeleteId = $state<string | null>(null);
  let joinButton: HTMLButtonElement;
  let replayButton: HTMLButtonElement;
  let resumeButton: HTMLButtonElement;
  let folder = $state<HTMLDivElement>();
  let request = 0;
  const size = $derived(page === "join" ? 3 : 5);
  const length = $derived(page === "join" ? rooms.length : page === "replay" ? records.length : saves.length);
  const clock = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "medium" });

  function timestamp(start: number, end = start) {
    if (Number.isNaN(new Date(start).getTime())) return "Unknown date";
    return end > start && Number.isFinite(new Date(end).getTime()) ? clock.formatRange(start, end) : clock.format(start);
  }

  function stamps<T extends { id: string }>(items: T[], time: (item: T) => string, label: string) {
    const groups = Map.groupBy(items, time);
    const result = new Map<string, string>();
    for (const [stamp, group] of groups) {
      const used = new Set<number>();
      for (const { id } of group.toSorted((a, b) => a.id.localeCompare(b.id))) {
        let number = hashSeed(id) % 10000;
        while (used.has(number)) number++;
        used.add(number);
        result.set(id, group.length === 1 ? stamp : `${stamp} · ${label} ${number}`);
      }
    }
    return result;
  }

  const replayTimes = $derived(stamps(records, (record) => timestamp(record.startedAt, record.endedAt), "Reel"));
  const saveTimes = $derived(stamps(saves, (save) => timestamp(save.updatedAt), "Copy"));

  const returningTo = untrack(() => lastReplay.get(onreplay));
  onMount(() => {
    lastReplay.delete(onreplay);
    if (page === "join") folder?.querySelector("input")?.focus();
    else if (!page && returningTo) replayButton.focus();
    else if (!page && returnToJoin) joinButton.focus();
  });

  function replay(id: string) {
    if (busy) return;
    busy = true;
    lastReplay.set(onreplay, id);
    onreplay(id);
  }

  async function showRows(start: number, index = start) {
    offset = start;
    await tick();
    const rows = folder?.querySelectorAll<HTMLButtonElement>("button.item, .item > button:first-child");
    (rows?.[index - start] ?? folder?.querySelector<HTMLButtonElement>(".close"))?.focus();
  }

  $effect(() => {
    if (page !== "join") return;
    void refresh;
    const signal = getAbortSignal();
    rooms = [];
    offset = 0;
    if (online.current === false) {
      discovery = "unavailable";
      return;
    }
    discovery = "checking";
    // watchRooms reports snapshots only. Keep listening past the maximum reconnect delay.
    const timer = setTimeout(() => discovery = "unavailable", 5_000);
    let stop: () => void;
    try {
      const transport = createWebRtcTransport({ signalUrl: new URL(__SIGNAL_URL__, location.href).href });
      stop = transport.watchRooms((listing) => {
        if (signal.aborted) return;
        clearTimeout(timer);
        discovery = "ready";
        rooms = listing.flatMap((room) => {
          if (room.room.startsWith("LAB-") !== isolated) return [];
          const info = parseLobbyRoomInfo(room.info);
          return info ? [{ ...room, info }] : [];
        });
        if (offset >= rooms.length) offset = 0;
      });
    } catch {
      clearTimeout(timer);
      discovery = "unavailable";
      return;
    }
    return () => {
      clearTimeout(timer);
      stop();
    };
  });

  async function open(next: Page | null, save?: Summary) {
    if (busy) return;
    const current = ++request;
    const previous = selected ? "resume" : page;
    page = next;
    offset = 0;
    selected = save;
    renamingId = null;
    renameDraft = "";
    confirmingDeleteId = null;
    title = save?.name ?? "Operation Medusa";
    problem = "";
    password = "";
    try {
      if (next === "resume") {
        const list = await library.list();
        if (current !== request) return;
        saves = list;
        await showRows(0);
      } else if (next === "replay") {
        const list = await recordings();
        if (current !== request) return;
        records = list.toSorted((a, b) => b.endedAt - a.endedAt || a.id.localeCompare(b.id));
        const index = Math.max(0, records.findIndex(record => record.id === returningTo));
        await showRows(index - index % size, index);
      } else if (!next) {
        if (previous === "join") joinButton.focus();
        if (previous === "replay") replayButton.focus();
        if (previous === "resume") resumeButton.focus();
      } else if (next === "join") {
        await tick();
        folder?.querySelector("input")?.focus();
      } else if (save) {
        await tick();
        folder?.querySelector<HTMLButtonElement>(".action")?.focus();
      }
    } catch (error) {
      if (current === request) problem = String(error);
    }
  }

  async function enter() {
    const player = sanitizeLobbyPlayerName(name);
    if (!player || busy) return;
    if (!isolated) LS.set({ name: player });
    busy = true;
    problem = "";
    try {
      if (page === "join") {
        const room = normalizeRoomCode(code);
        if (!room || room.startsWith("LAB-") !== isolated) throw new Error("Enter a valid room code.");
        await onopen({ mode: "join", room, password }, false, player);
      } else {
        const base = { title: title.trim(), saveId: selected?.id ?? crypto.randomUUID() };
        if (!base.title) throw new Error("Enter a campaign name.");
        const room = (isolated ? "LAB-" : "") + createRoomCode();
        await onopen(page === "host" ? { ...base, mode: "host", room, password } : { ...base, mode: "solo" }, !selected, player);
      }
    } catch (error) {
      problem = String(error);
    } finally {
      busy = false;
    }
  }

  async function restore(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const entry = await library.importJson(await readJsonFile(file), file.name.replace(/\.json$/i, ""));
      await open("new", entry.summary);
    } catch (error) {
      problem = `Could not read this save. ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      input.value = "";
    }
  }

  async function backup(id: string) {
    const saved = await library.get(id);
    if (!saved) { problem = "This save is missing or incompatible."; return; }
    downloadJson(saved.summary.name + ".json", saved.save);
  }

  async function startRename(saved: Summary) {
    if (busy) return;
    problem = "";
    confirmingDeleteId = null;
    renamingId = saved.id;
    renameDraft = saved.name;
    await tick();
    folder?.querySelector<HTMLInputElement>("form.rename input")?.focus();
  }

  async function commitRename(id: string) {
    if (busy) return;
    const cleaned = renameDraft.trim();
    if (!cleaned) {
      renamingId = null;
      return;
    }
    busy = true;
    problem = "";
    try {
      await library.rename(id, cleaned);
      saves = await library.list();
      renamingId = null;
    } catch (error) {
      problem = String(error);
    } finally {
      busy = false;
    }
  }

  async function removeSave(id: string) {
    if (busy) return;
    busy = true;
    problem = "";
    try {
      await library.delete(id);
      if (!isolated) clearStoredCampaignExtras(id);
      const list = await library.list();
      saves = list;
      confirmingDeleteId = null;
      const nextOffset = offset >= list.length ? Math.max(0, Math.floor((list.length - 1) / size) * size) : offset;
      await showRows(nextOffset);
    } catch (error) {
      problem = String(error);
    } finally {
      busy = false;
    }
  }
</script>

<svelte:window onkeydown={(event) => {
  if (!page || event.key !== "Escape" || event.defaultPrevented) return;
  if (renamingId || confirmingDeleteId) {
    renamingId = null;
    confirmingDeleteId = null;
    return;
  }
  void open(null);
}} />

<main {@attach feedback("Home")}>
  <div class="poster" aria-hidden="true"></div>
  <section>
    <header>
      <span>1962 &nbsp; / &nbsp; Cold War</span>
      <h1>Project<br /><em>Medusa</em></h1>
    </header>
    <nav>
      <button type="button" onclick={() => open("new")}>New campaign <span aria-hidden="true">→</span></button>
      <button bind:this={resumeButton} type="button" onclick={() => open("resume")}>Continue <span aria-hidden="true">→</span></button>
      <button type="button" onclick={() => open("host")}>Host a table <span aria-hidden="true">→</span></button>
      <button bind:this={joinButton} type="button" onclick={() => open("join")}>Join a table <span aria-hidden="true">→</span></button>
      <div class="links">
        <button bind:this={replayButton} type="button" onclick={() => open("replay")}>Replays</button>
        <a href="/character-builder">Character builder</a>
        <a href="/debug">Debug</a>
      </div>
    </nav>
  </section>
  {#if page}
    {#key page}
      <aside>
        <PaperSheet {palette} stock="manila" crease elevated tilt={1.2}>
          <div class={['folder', { joining: page === "join" }]} bind:this={folder}>
            <div class="line">
              <h2>{selected ? "Resume campaign" : headings[page]}</h2>
              <button type="button" class="close" aria-label="Close" onclick={() => open(null)}>×</button>
            </div>
            {#if page === "resume"}
              {#each saves.slice(offset, offset + size) as saved (saved.id)}
                <div class="line item" data-response>
                  {#if renamingId === saved.id}
                    <form class="rename" onsubmit={(event) => { event.preventDefault(); void commitRename(saved.id); }}>
                      <input
                        bind:value={renameDraft}
                        required
                        autocomplete="off"
                        maxlength="48"
                        aria-label={`Rename ${saved.name}`}
                      />
                      <button type="submit" disabled={busy || !renameDraft.trim()}>Save</button>
                      <button type="button" disabled={busy} onclick={() => renamingId = null}>Cancel</button>
                    </form>
                  {:else if confirmingDeleteId === saved.id}
                    <div class="confirm">
                      <strong>Delete “{saved.name}”?</strong>
                      <div class="tools">
                        <button type="button" class="danger" disabled={busy} onclick={() => void removeSave(saved.id)}>Delete</button>
                        <button type="button" disabled={busy} onclick={() => confirmingDeleteId = null}>Cancel</button>
                      </div>
                    </div>
                  {:else}
                    <button type="button" class="select" onclick={() => open("new", saved)}>
                      <strong>{saved.name}</strong>
                      <small>{saved.subtitle} · {saveTimes.get(saved.id)}</small>
                    </button>
                    <div class="tools">
                      <button type="button" aria-label={`Download ${saved.name} · ${saveTimes.get(saved.id)}`} onclick={() => backup(saved.id)}>↓</button>
                      <button type="button" aria-label={`Rename ${saved.name} · ${saveTimes.get(saved.id)}`} onclick={() => void startRename(saved)}>✎</button>
                      <button type="button" class="remove" aria-label={`Delete ${saved.name} · ${saveTimes.get(saved.id)}`} onclick={() => { renamingId = null; confirmingDeleteId = saved.id; }}>×</button>
                    </div>
                  {/if}
                </div>
              {:else}<p>No campaigns on this browser yet.</p>{/each}
              {@render pages()}
              <label class="file">Import a backup
                <input type="file" autocomplete="off" accept="application/json,.json" onchange={(e) => restore(e.currentTarget)} />
              </label>
            {:else if page === "replay"}
              {#each records.slice(offset, offset + size) as record (record.id)}
                <button data-response class="item" type="button" onclick={() => replay(record.id)}>
                  <strong>{record.monthName} · {record.occasion ?? `Attempt ${record.attempt} · ${record.evaluation ? "Complete" : "In progress"}`}</strong>
                  <small>{replayTimes.get(record.id)}{record.occasion ? "" : ` · ${record.turns} ${record.turns === 1 ? "turn" : "turns"}`}</small>
                  <small>{record.players.join(", ")}</small>
                </button>
              {:else}<p>Recorded missions will appear here.</p>{/each}
              {@render pages()}
            {:else}
              <form onsubmit={(event) => { event.preventDefault(); void enter(); }}>
                {#if page === "join"}
                  <div class="line discovery">
                    <span role="status">
                      {#if online.current === false}Offline · Room list unavailable
                      {:else if discovery === "checking"}Looking for tables…
                      {:else if discovery === "unavailable"}Room list unavailable · Enter a code or retry
                      {:else if !rooms.length}No tables listed
                      {/if}
                    </span>
                    <button type="button" onclick={() => refresh++}>Refresh list</button>
                  </div>
                  {#each rooms.slice(offset, offset + size) as listing (listing.room)}
                    <button data-response class="item" type="button" aria-pressed={code === listing.room} onclick={() => code = listing.room}>
                      <strong>{listing.info.title} · {listing.room}</strong>
                      <small>{listing.info.hostName} · {listing.info.status} {listing.locked ? "· Password required" : ""}</small>
                    </button>
                  {/each}
                  {@render pages()}
                  <label>Room code <input bind:value={code} required autocomplete="off" maxlength="64" /></label>
                {:else}
                  {#if selected}
                    {#key selected.id}
                      <p data-response>{selected.subtitle} · {saveTimes.get(selected.id) ?? timestamp(selected.updatedAt)}</p>
                    {/key}
                    <div class="line modes">
                      <button type="button" aria-pressed={page === "new"} onclick={() => page = "new"}>One screen</button>
                      <button type="button" aria-pressed={page === "host"} onclick={() => page = "host"}>Host online</button>
                    </div>
                  {/if}
                  <label>Campaign name <input bind:value={title} required autocomplete="off" maxlength="48" /></label>
                {/if}
                {#if page !== "new"}
                  <label>Your name <input bind:value={name} required autocomplete="off" maxlength="24" /></label>
                  <label>Room password · optional <input type="password" bind:value={password} autocomplete="new-password" maxlength="64" /></label>
                {/if}
                {#if guide}
                  <label class="guide"><input type="checkbox" checked={guide.enabled} onchange={() => guide.toggle()} />Show tutorials on this device</label>
                {/if}
                <button type="submit" class="action" disabled={busy || !name.trim() || (page === "join" && !code.trim())}>
                  {busy ? "Opening…" : page === "join" ? "Join table →" : page === "host" ? "Host online →" : selected ? "Continue →" : "Play on one screen →"}
                </button>
              </form>
            {/if}
            {#if problem}<p data-preview class="problem" role="alert">{problem}</p>{/if}
          </div>
        </PaperSheet>
      </aside>
    {/key}
  {/if}
</main>

{#snippet pages()}
  {#if length > size}
    <div class="line">
      <button type="button" disabled={offset === 0} onclick={() => showRows(offset - size)}>← Previous</button>
      <span>{1 + offset}–{Math.min(offset + size, length)} / {length}</span>
      <button type="button" disabled={offset + size >= length} onclick={() => showRows(offset + size)}>Next →</button>
    </div>
  {/if}
{/snippet}

<style>
  main {
    position: absolute;
    inset: 0;
    display: grid;
    container: home / size;
    align-items: center;
    overflow: hidden;
    font-family: var(--font-display);
    color: var(--surface-manila);
  }
  .poster {
    position: absolute;
    inset: 0;
    background: url("../game/art/riviera.webp") center / cover;
    animation: establish 2.4s var(--ease-mechanical) both;
  }
  /* lint-perf:allow-paint-animation */
  @keyframes establish { from { transform: scale(1.055); filter: brightness(0.62); } }
  @media (prefers-reduced-motion: reduce) { .poster, main aside { animation: none; } }
  section {
    position: relative;
    left: 6vw;
    width: max-content;
    display: grid;
    gap: var(--space-10);
  }
  header {
    font-weight: 800;
    text-transform: uppercase;
    transform: skewY(-5deg);
    letter-spacing: 0.28em;
    font-size: var(--font-size-card-title);
  }
  h1 {
    margin: var(--space-3) 0 0;
    font-size: 7rem; /* lint-design:allow-display-size */
    font-style: italic;
    letter-spacing: -0.045em;
    line-height: 0.88;
    text-shadow: 0.05em 0.07em var(--surface-desk);
  }
  em { color: var(--surface-saffron); }
  nav { width: clamp(16.5rem, 24cqw, 22rem); display: grid; gap: var(--space-3); }
  nav > button {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: var(--space-2) var(--space-4);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    font-style: italic;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
  }
  button:enabled, .file { cursor: pointer; }
  button:disabled { opacity: 0.55; }
  nav > button:first-child { background: var(--surface-saffron); }
  nav > button:hover { background: var(--signal-attention); }
  .links { display: flex; align-items: center; justify-content: space-between; background: var(--surface-desk); padding: var(--space-2) var(--space-3); font-weight: 600; font-size: var(--font-size-card-title); }
  .links :is(a, button):hover { color: var(--surface-saffron); }
  aside { position: absolute; right: 8vw; width: 31rem; animation: open 380ms var(--ease-mechanical); }
  @keyframes open { from { opacity: 0; transform: translate(4rem, 1rem) rotate(4deg); } }
  .folder { display: grid; padding: var(--space-8); gap: var(--space-3); font-family: var(--font-ui); font-variant-numeric: tabular-nums; }
  .joining { padding-block: var(--space-5); gap: var(--space-2); }
  .joining form { gap: var(--space-3); }
  .line { display: flex; justify-content: space-between; gap: var(--space-3); align-items: center; }
  h2, .close, .action { font-family: var(--font-display); font-size: var(--font-size-display); font-style: italic; font-weight: 800; line-height: 1.1; text-transform: uppercase; }
  .close { font-size: var(--font-size-hero); padding: 0 var(--space-1); }
  .close:hover, .problem { color: var(--ink-stamp-soviet); }
  form, label, .modes button { display: grid; gap: var(--space-2); font-weight: 600; }
  form { gap: var(--space-4); padding-top: var(--space-2); }
  input { width: 100%; background: var(--surface-sticker); padding: var(--space-2) var(--space-3); font-family: var(--font-typewriter); font-size: var(--font-size-card-title); }
  .guide { display: flex; align-items: center; cursor: pointer; }
  .guide input { width: 1.1rem; height: 1.1rem; padding: 0; accent-color: var(--surface-lagoon); }
  input[type="file"] { font-size: var(--font-size-label); }
  .action { margin-top: var(--space-2); padding: var(--space-3) var(--space-4); background: var(--surface-desk); color: var(--surface-map-margin); font-size: var(--font-size-overlay-title); }
  .action:enabled:hover { color: var(--surface-saffron); }
  .modes button { flex: 1; padding: var(--space-1) var(--space-2); border: 1px solid var(--border-paper); }
  .discovery { font-size: var(--font-size-label); }
  .discovery button { white-space: nowrap; text-decoration: underline; }
  .item { border-top: 1px solid var(--border-paper); padding: var(--space-1) var(--space-2); }
  .item, .item button { text-align: left; line-height: 1.3; }
  .item .select { flex: 1; min-width: 0; }
  .tools { display: flex; align-items: center; gap: var(--space-1); flex-shrink: 0; }
  .tools button { padding: var(--space-1); font-size: var(--font-size-control); line-height: 1; }
  .remove:hover, .danger { color: var(--ink-stamp-soviet); font-weight: 700; }
  .rename { display: flex; flex: 1; align-items: center; gap: var(--space-2); padding-top: 0; }
  .rename input { flex: 1; min-width: 0; padding: var(--space-1) var(--space-2); font-size: var(--font-size-body); }
  .rename button { font-size: var(--font-size-label); white-space: nowrap; }
  .confirm { display: flex; flex: 1; justify-content: space-between; align-items: center; gap: var(--space-2); font-size: var(--font-size-label); }
  .item:hover, [aria-pressed="true"] { background: var(--surface-manila-deep); }
  strong, small { display: block; overflow-wrap: anywhere; }
  small { font-size: var(--font-size-label); color: var(--ink-paper-muted); }
  .file { margin-top: var(--space-2); font-size: var(--font-size-label); }
  @container home (width < 76rem) or (height < 42rem) {
    section { left: 5cqw; gap: var(--space-6); }
    nav { gap: var(--space-2); }
    aside { right: 4cqw; width: min(31rem, 100cqw - 23rem); }
    .folder {
      max-height: calc(100cqh - var(--space-10)); padding: var(--space-5);
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain;
    }
    .line { flex-wrap: wrap; }
    .line.item { flex-wrap: nowrap; }
    .close, .tools button { min-width: var(--touch-target, 0rem); min-height: var(--touch-target, 0rem); }
  }
  @container home (height < 40rem) {
    h1 { font-size: 5.25rem; /* lint-design:allow-display-size */ }
  }
  @container home (height < 34rem) {
    h1 { font-size: 4rem; /* lint-design:allow-display-size */ }
    section { gap: var(--space-4); }
    nav > button { padding-block: var(--space-1); }
  }
  @media (any-pointer: coarse) {
    .links { padding-block: 0; }
    .links > * { display: flex; align-items: center; min-height: var(--touch-target); }
    .guide { min-height: var(--touch-target); }
  }
</style>
