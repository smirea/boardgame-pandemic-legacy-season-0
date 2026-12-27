<script lang="ts">
  import { downloadJson } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CloseButton, modalFocus, Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { tick } from "svelte";
  import { buildPeerSnapshotBundle, presentFeedbackForPeerSnapshot } from "#lib/feedback.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import Seats from "./Seats.svelte";
  import type { GameSession, PeerFeedbackSnapshot } from "#lib/session/session.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  let { session, palette, covered = false, onclose, onexit }: {
    palette: Palette;
    session: GameSession;
    covered?: boolean;
    onclose: () => void;
    onexit: (force?: boolean) => Promise<void>;
  } = $props();
  const inspection = modalFocus(() => true);
  const guide = getGuide();
  let status = $state("");
  let confirming = $state(false);
  let leaving = $state(false);
  const latestPeerSnapshot = $derived(session.mode === "host" ? (session.peerFeedbackSnapshots[0] ?? null) : null);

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
    if (!leaving) onclose();
  }

  async function leave(force = false) {
    if (leaving) return;
    leaving = true;
    confirming = false;
    status = "";
    try {
      await onexit(force);
    } finally {
      leaving = false;
    }
  }
</script>

<Scrim bind:element={inspection.element} label="Table menu" kind="top" onclose={back} clickaway rise>
  <article inert={leaving || covered} class={{ shared: !!session.attendance }} {@attach feedback("SessionMenu")}>
    <CloseButton label="Close" disabled={leaving} onclick={back} style="position: absolute; top: var(--space-3); right: var(--space-3);" />
    {#if session.attendance && session.view}<Seats {session} {palette} />{/if}
    <section>
      <h2>{session.roomTitle}</h2>
      {#if session.room}<p>{session.locked ? "Private room" : "Room"} · {session.room} · {session.connectionLabel}</p>{/if}
      <p class="gestures">Hold to inspect. Pinch to zoom, then drag the map. Tap a city to see its orders. For a ping, tap Ping and then your target.</p>
      {#if guide}
        <div class="tutorials">
          <button type="button" aria-pressed={guide.enabled} onclick={() => guide.toggle()}>Tutorials {guide.enabled ? "on" : "off"}</button>
          <button type="button" onclick={() => { guide.reset(); status = "This campaign’s tips will appear again."; }}>Reset tips</button>
          <button type="button" class="guide-open" onclick={() => { onclose(); guide.showHandbook(session.view && session.view.campaign.month >= 1 ? "characters" : "concepts"); }}>Field guide</button>
        </div>
      {/if}
      {#if session.mode !== "join"}
        <div>
          <button type="button" class="backup" onclick={() => downloadJson(session.roomTitle + ".json", session.exportSave())}>Download backup</button>
        </div>
      {/if}
      {#if latestPeerSnapshot}
        {const older = $derived(session.peerFeedbackSnapshots.length - 1)}
        <div class="peer-snapshot">
          <p class="snapshot-meta">
            Peer feedback · {latestPeerSnapshot.requestedBy.name} · {latestPeerSnapshot.id.slice(0, 8)}{older > 0 ? ` · +${older} earlier` : ""}
          </p>
          <button type="button" disabled={leaving} onclick={() => void sendPeerSnapshot(latestPeerSnapshot)}>
            Attach to Feedback
          </button>
          <button type="button" disabled={leaving} onclick={() => void downloadPeerSnapshot(latestPeerSnapshot)}>
            Download snapshot
          </button>
          <button type="button" class="snapshot-dismiss" disabled={leaving} onclick={() => session.dismissPeerFeedbackSnapshot(latestPeerSnapshot.id)}>
            Dismiss snapshot
          </button>
        </div>
      {/if}
      {#if session.savingError}
        <p data-response role="alert">{session.savingError}</p>
        {#if confirming}
          <p data-preview>Leave this table without saving your latest progress?</p>
          <div>
            <button type="button" onclick={() => confirming = false}>Cancel</button>
            <button type="button" onclick={() => leave(true)}>Leave without saving</button>
          </div>
        {:else}
          <button type="button" onclick={() => confirming = true}>Leave without saving…</button>
        {/if}
      {:else if status}
        {#key status}<p data-response role="status">{status}</p>{/key}
      {/if}
      <div class="exit">
        <button type="button" disabled={leaving} onclick={() => leave()}>{leaving ? "Leaving…" : session.mode === "join" ? "Leave room" : "Save and leave"}</button>
      </div>
    </section>
  </article>
</Scrim>

<style>
  article { position: relative; /* lint-design:allow-scroll */ overflow-y: auto; max-height: calc(var(--screen-height) - 2rem); width: 24rem; padding: var(--space-5); background: var(--surface-desk); color: var(--ink-primary); box-shadow: var(--shadow-document); }
  .shared { display: grid; width: min(62rem, var(--screen-width) - 2rem); grid-template-columns: repeat(auto-fit, minmax(min(22rem, 100%), 1fr)); gap: var(--space-8); align-items: center; }
  p { margin-bottom: var(--space-1); }
  .gestures { display: none; }
  @media (any-pointer: coarse) {
    .gestures { display: block; margin-top: var(--space-3); color: var(--ink-muted); }
  }
  p[role="alert"] { margin-block: var(--space-3); color: var(--signal-warning); }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); margin-top: var(--space-2); }
  button { cursor: pointer; padding: var(--space-2); background: var(--surface-chrome); }
  .guide-open, .backup, .snapshot-meta, .snapshot-dismiss { grid-column: 1 / -1; }
  .snapshot-meta { margin-bottom: 0; font-size: var(--font-size-label); color: var(--ink-muted); }
  h2 { margin: 0 var(--space-12) var(--space-3) 0; font-family: var(--font-display); font-size: var(--font-size-overlay-title); font-weight: 700; line-height: 1.1; overflow-wrap: anywhere; }
  .exit { grid-template-columns: 1fr; }
  button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
</style>
