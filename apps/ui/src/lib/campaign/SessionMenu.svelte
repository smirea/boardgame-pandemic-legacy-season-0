<script lang="ts">
  import { downloadJson, readJsonFile } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { modalFocus, Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, tick } from "svelte";
  import { buildPeerSnapshotBundle, presentFeedback, presentFeedbackForPeerSnapshot } from "#lib/feedback.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import Seats from "./Seats.svelte";
  import DeckSettings from "#lib/cards/DeckSettings.svelte";
  import AudioMixer from "#lib/audio/AudioMixer.svelte";
  import { describePhase, type saveLibrary } from "#lib/session/saves.ts";
  import type { GameSession, PeerFeedbackSnapshot } from "#lib/session/session.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  let { session, library, palette, covered = false, onshortcuts, onclose, onexit }: {
    palette: Palette;
    session: GameSession;
    library: typeof saveLibrary;
    covered?: boolean;
    onshortcuts: () => void;
    onclose: () => void;
    onexit: (force?: boolean) => Promise<void>;
  } = $props();
  const inspection = modalFocus(() => true);
  const guide = getGuide();
  let status = $state("");
  let importError = $state("");
  let confirming = $state(false);
  let saving = $state(false);
  let importing = $state(false);
  let leaving = $state(false);
  let fileInput = $state<HTMLInputElement>();
  const latestPeerSnapshot = $derived(session.mode === "host" ? (session.peerFeedbackSnapshots[0] ?? null) : null);

  let requestedFeedback = false;
  onDestroy(() => {
    if (requestedFeedback) void presentFeedback();
  });

  async function downloadPeerSnapshot(snapshot: PeerFeedbackSnapshot) {
    const bundle = await buildPeerSnapshotBundle(snapshot, session);
    downloadJson(`feedback-snapshot-${snapshot.id.slice(0, 8)}.json`, bundle);
  }

  async function sendPeerSnapshot(snapshot: PeerFeedbackSnapshot) {
    onclose();
    await tick();
    await presentFeedbackForPeerSnapshot(snapshot, session);
  }

  function back() {
    if (!leaving && !importing) onclose();
  }

  async function leave(force = false) {
    if (saving || leaving || importing) return;
    leaving = true;
    confirming = false;
    status = "";
    importError = "";
    try {
      await onexit(force);
    } finally {
      leaving = false;
    }
  }

  async function save() {
    if (saving || leaving || importing) return;
    saving = true;
    confirming = false;
    status = "";
    importError = "";
    try {
      await session.flush();
      status = "Saved to this browser";
    } catch (error) {
      if (!session.savingError) status = String(error);
    } finally {
      saving = false;
    }
  }

  async function importBackup(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file || saving || leaving || importing) return;
    importing = true;
    confirming = false;
    status = "";
    importError = "";
    try {
      await library.importJson(await readJsonFile(file), file.name.replace(/\.json$/i, "") + " · Copy");
      status = "Saved a separate copy. Open it from Continue on the home screen.";
    } catch (error) {
      importError = `Could not import backup. ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      input.value = "";
      importing = false;
    }
  }
</script>

<Scrim bind:element={inspection.element} label="Table menu" kind="top" onclose={back} clickaway rise>
  <article inert={leaving || covered} class:shared={!!session.attendance} {@attach feedback("SessionMenu")}>
    {#if session.attendance && session.view}<Seats {session} {palette} />{/if}
    <section>
    <h1>{session.roomTitle}</h1>
    {#if session.room}<p>{session.locked ? "Private room" : "Room"} · {session.room} · {session.connectionLabel}</p>{/if}
    {#if session.view}<p>{describePhase(session.view)}</p>{/if}
    <DeckSettings />
    <AudioMixer />
    {#if guide}
      <div class="tutorials">
        <button type="button" aria-pressed={guide.enabled} onclick={() => guide.toggle()}>Tutorials {guide.enabled ? "on" : "off"}</button>
        <button type="button" onclick={() => { guide.reset(); status = "This campaign’s tips will appear again."; }}>Reset tips</button>
        <button type="button" class="guide-open" onclick={() => { onclose(); guide.showHandbook(session.view && session.view.campaign.month >= 1 ? "characters" : "concepts"); }}>Field guide</button>
      </div>
    {/if}
    <div>
      <button type="button" class="keys" aria-keyshortcuts="?" onclick={onshortcuts}>Keyboard shortcuts <kbd>?</kbd></button>
      <button type="button" disabled={leaving || importing} onclick={() => { requestedFeedback = true; onclose(); }}>Give feedback</button>
    </div>
    {#if session.mode !== "join"}
      <div>
        <button type="button" disabled={saving || importing} onclick={save}>{saving ? "Saving…" : "Save now"}</button>
        <button type="button" disabled={importing} onclick={() => downloadJson(session.roomTitle + ".json", session.exportSave())}>Download backup</button>
        <button type="button" class="import-backup" disabled={saving || leaving || importing} onclick={() => fileInput?.click()}>
          {importing ? "Importing…" : "Import backup as copy"}
        </button>
        <input
          bind:this={fileInput}
          hidden
          type="file"
          autocomplete="off"
          accept="application/json,.json"
          onchange={(e) => void importBackup(e.currentTarget)}
        />
      </div>
    {/if}
    {#if latestPeerSnapshot}
      {@const older = session.peerFeedbackSnapshots.length - 1}
      <div class="peer-snapshot">
        <p class="snapshot-meta">
          Peer feedback · {latestPeerSnapshot.requestedBy.name} · {latestPeerSnapshot.id.slice(0, 8)}{older > 0 ? ` · +${older} earlier` : ""}
        </p>
        <button type="button" disabled={leaving || importing} onclick={() => void sendPeerSnapshot(latestPeerSnapshot)}>
          Attach to Feedback
        </button>
        <button type="button" disabled={leaving || importing} onclick={() => void downloadPeerSnapshot(latestPeerSnapshot)}>
          Download snapshot
        </button>
        <button type="button" class="snapshot-dismiss" disabled={leaving || importing} onclick={() => session.dismissPeerFeedbackSnapshot(latestPeerSnapshot.id)}>
          Dismiss snapshot
        </button>
      </div>
    {/if}
    {#if importError}
      <p data-response role="alert">{importError}</p>
    {/if}
    {#if session.savingError}
      <p data-response role="alert">{session.savingError}</p>
      {#if confirming}
        <p data-preview>Leave this table without saving your latest progress?</p>
        <div>
          <button type="button" onclick={() => confirming = false}>Cancel</button>
          <button type="button" disabled={saving} onclick={() => leave(true)}>Leave without saving</button>
        </div>
      {:else}
        <button type="button" onclick={() => confirming = true}>Leave without saving…</button>
      {/if}
    {:else if status}
      {#key status}<p data-response role="status">{status}</p>{/key}
    {/if}
    <div>
      <button type="button" disabled={saving || leaving || importing} onclick={() => leave()}>{leaving ? "Leaving…" : session.mode === "join" ? "Leave room" : "Save and leave"}</button>
      <button type="button" class="resume" disabled={leaving || importing} onclick={back}>Back to table →</button>
    </div>
    </section>
  </article>
</Scrim>

<style>
  article { /* lint-design:allow-scroll */ overflow-y: auto; max-height: calc(100dvh - 2rem); width: 32rem; padding: var(--space-5); background: var(--surface-desk); color: var(--ink-primary); box-shadow: var(--shadow-document); }
  .shared { display: grid; width: 62rem; grid-template-columns: 1fr 1fr; gap: var(--space-8); align-items: center; }
  h1 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; text-transform: uppercase; overflow-wrap: anywhere; }
  p { margin-bottom: var(--space-1); }
  p[role="alert"] { margin-block: var(--space-3); color: var(--signal-warning); }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); margin-top: var(--space-3); border-top: 1px solid var(--border-strong); padding-top: var(--space-3); }
  button { cursor: pointer; padding: var(--space-2); background: var(--surface-chrome); }
  .guide-open, .import-backup, .snapshot-meta, .snapshot-dismiss { grid-column: 1 / -1; }
  .snapshot-meta { margin-bottom: 0; font-size: var(--font-size-label); color: var(--ink-muted); }
  .keys { display: flex; justify-content: space-between; padding-inline: var(--space-3); }
  .keys:not(:hover) kbd { color: var(--signal-attention); }
  .resume, button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  .resume:hover { background: var(--signal-attention); }
</style>
