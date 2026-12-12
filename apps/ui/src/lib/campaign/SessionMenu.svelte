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

  let { session, palette, onclose, onexit }: {
    palette: Palette;
    session: GameSession;
    onclose: () => void;
    onexit: () => void;
  } = $props();
  const inspection = tableInspection(() => true);
  let status = $state("");

  async function save() {
    try {
      await session.flush();
      status = "Saved to this browser";
    } catch (error) {
      status = String(error);
    }
  }
</script>

<Scrim bind:element={inspection.element} label="Table menu" kind="top" {onclose} clickaway rise>
  <article class:shared={!!session.attendance} {@attach feedback("SessionMenu")}>
    {#if session.attendance && session.view}<Seats {session} {palette} />{/if}
    <section>
    <h1>{session.roomTitle}</h1>
    {#if session.room}<p>{session.locked ? "Private room" : "Room"} · {session.room} · {session.connectionLabel}</p>{/if}
    {#if session.view}<p>{describePhase(session.view)}</p>{/if}
    <AudioMixer />
    {#if session.mode !== "join"}
      <div>
        <button type="button" onclick={save}>Save now</button>
        <button type="button" onclick={() => downloadJson(session.roomTitle + ".json", session.exportSave())}>Download backup</button>
      </div>
    {/if}
    {#if status}<p role="status">{status}</p>{/if}
    <div>
      <button type="button" onclick={onexit}>{session.mode === "join" ? "Leave room" : "Save and leave"}</button>
      <button type="button" class="resume" onclick={onclose}>Back to table →</button>
    </div>
    </section>
  </article>
</Scrim>

<style>
  article { width: 32rem; padding: var(--space-8); background: var(--surface-desk); color: var(--ink-primary); box-shadow: var(--shadow-document); }
  .shared { display: grid; width: 62rem; grid-template-columns: 1fr 1fr; gap: var(--space-8); align-items: center; }
  h1 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; text-transform: uppercase; overflow-wrap: anywhere; }
  p { margin-bottom: var(--space-1); }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin-top: var(--space-5); border-top: 1px solid var(--border-strong); padding-top: var(--space-5); }
  button { cursor: pointer; padding: var(--space-2); background: var(--surface-chrome); }
  .resume, button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  .resume:hover { background: var(--signal-attention); }
</style>
