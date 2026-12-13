<script lang="ts">
  import { downloadJson } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { tableInspection } from "#lib/game/tableFocus.svelte.ts";
  import Seats from "./Seats.svelte";
  import AudioMixer from "#lib/audio/AudioMixer.svelte";
  import { describePhase } from "#lib/session/saves.ts";
  import type { GameSession } from "#lib/session/session.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  let { session, palette, covered = false, onshortcuts, onclose, onexit }: {
    palette: Palette;
    session: GameSession;
    covered?: boolean;
    onshortcuts: () => void;
    onclose: () => void;
    onexit: (force?: boolean) => Promise<void>;
  } = $props();
  const inspection = tableInspection(() => true);
  const guide = getGuide();
  let status = $state("");
  let confirming = $state(false);
  let saving = $state(false);

  let leaving = $state(false);

  function back() {
    if (!leaving) onclose();
  }

  async function leave(force = false) {
    if (saving || leaving) return;
    leaving = true;
    confirming = false;
    status = "";
    try {
      await onexit(force);
    } finally {
      leaving = false;
    }
  }

  async function save() {
    if (saving || leaving) return;
    saving = true;
    confirming = false;
    status = "";
    try {
      await session.flush();
      status = "Saved to this browser";
    } catch (error) {
      if (!session.savingError) status = String(error);
    } finally {
      saving = false;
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
    <AudioMixer />
    {#if guide}
      <div class="tutorials">
        <button type="button" aria-pressed={guide.enabled} onclick={() => guide.toggle()}>Tutorials {guide.enabled ? "on" : "off"}</button>
        <button type="button" onclick={() => { guide.reset(); status = "This campaign’s tips will appear again."; }}>Reset tips</button>
        <button type="button" class="guide-open" onclick={() => { onclose(); guide.showHandbook(session.view && session.view.campaign.month >= 1 ? "characters" : "concepts"); }}>Field guide</button>
      </div>
    {/if}
    <button type="button" class="keys" aria-keyshortcuts="?" onclick={onshortcuts}>Keyboard shortcuts <kbd>?</kbd></button>
    {#if session.mode !== "join"}
      <div>
        <button type="button" disabled={saving} onclick={save}>{saving ? "Saving…" : "Save now"}</button>
        <button type="button" onclick={() => downloadJson(session.roomTitle + ".json", session.exportSave())}>Download backup</button>
      </div>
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
      <button type="button" disabled={saving || leaving} onclick={() => leave()}>{leaving ? "Leaving…" : session.mode === "join" ? "Leave room" : "Save and leave"}</button>
      <button type="button" class="resume" disabled={leaving} onclick={back}>Back to table →</button>
    </div>
    </section>
  </article>
</Scrim>

<style>
  article { width: 32rem; padding: var(--space-8); background: var(--surface-desk); color: var(--ink-primary); box-shadow: var(--shadow-document); }
  .shared { display: grid; width: 62rem; grid-template-columns: 1fr 1fr; gap: var(--space-8); align-items: center; }
  h1 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; text-transform: uppercase; overflow-wrap: anywhere; }
  p { margin-bottom: var(--space-1); }
  p[role="alert"] { margin-block: var(--space-3); color: var(--signal-warning); }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin-top: var(--space-5); border-top: 1px solid var(--border-strong); padding-top: var(--space-5); }
  button { cursor: pointer; padding: var(--space-2); background: var(--surface-chrome); }
  .guide-open { grid-column: 1 / -1; }
  .keys { display: flex; justify-content: space-between; width: 100%; margin-top: var(--space-5); padding-inline: var(--space-3); }
  .keys:not(:hover) kbd { color: var(--signal-attention); }
  .resume, button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  .resume:hover { background: var(--signal-attention); }
</style>
