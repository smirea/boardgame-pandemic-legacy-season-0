<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";

  let { session, palette, draft = $bindable(""), onclose }: {
    session: SessionView;
    palette: Palette;
    draft: string;
    onclose: () => void;
  } = $props();
  let field: HTMLInputElement;
  let through = $state<string>();
  const messages = $derived(session.chat);
  const pageSize = 2;
  const index = $derived(messages.findIndex((m) => m.id === through));
  const end = $derived(index < 0 ? messages.length : index + 1);
  const start = $derived(Math.max(0, end - pageSize));

  onMount(() => field.focus());

  function send(event: SubmitEvent) {
    event.preventDefault();
    if (!draft.trim() || session.status !== "connected") return;
    session.sendChat(draft);
    draft = "";
    through = undefined;
    field.focus();
  }
</script>

<section aria-label="Room chat" {@attach feedback("RoomChat")}>
  <header>
    <h2>Room chat</h2>
    <button type="button" aria-label="Close room chat" onclick={onclose}>×</button>
  </header>
  <div role="log" aria-label="Messages">
    {#each messages.slice(start, end) as message (message.id)}
      {@const seat = session.view!.table.seats.find((s) => s.player === message.from)}
      {@const color = seat && passportForSeat(session.view, seat.seat)}
      <article>
        {#if color}
          <span style:border-color={palette.seat[color].color}><AgentPortrait {palette} seat={color} size="xs" transparent /></span>
        {/if}
        <p><strong>{seat?.name ?? message.name}</strong> {message.text}</p>
      </article>
    {:else}
      <p>Messages stay in this room.</p>
    {/each}
  </div>
  {#if messages.length > pageSize}
    <footer>
      <button type="button" disabled={!start} onclick={() => through = messages[start - 1]?.id}>← Older</button>
      <button type="button" disabled={end === messages.length}
        onclick={() => through = end + pageSize >= messages.length ? undefined : messages[end + pageSize - 1]?.id}>Newer →</button>
      {#if end < messages.length}<button type="button" onclick={() => through = undefined}>Latest ({messages.length - end})</button>{/if}
    </footer>
  {/if}
  <form onsubmit={send}>
    <input bind:this={field} bind:value={draft} aria-label="Message to this room" placeholder="Message the table" autocomplete="off" maxlength="120" />
    <button type="submit" disabled={!draft.trim() || session.status !== "connected"}>Send</button>
  </form>
</section>

<style>
  section {
    position: absolute; left: 0; top: calc(100% + var(--space-2)); width: 24rem;
    background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-document);
    padding: var(--space-3); font-size: var(--font-size-body); line-height: 1.2;
  }
  header, article, form, footer { display: flex; align-items: center; gap: var(--space-2); }
  header { justify-content: space-between; }
  h2, header button { font-family: var(--font-display); font-size: var(--font-size-sheet-title); font-weight: 700; text-transform: uppercase; }
  button { cursor: pointer; padding: var(--space-1) var(--space-2); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:enabled:hover { text-decoration: underline; }
  article { border-top: 1px solid var(--border-paper); padding-block: var(--space-1-5); }
  span { flex: none; border-bottom: 0.25rem solid; }
  p { overflow-wrap: anywhere; }
  strong { font-family: var(--font-typewriter); }
  footer { font-size: var(--font-size-control); }
  form { margin-top: var(--space-2); }
  input { flex: 1; min-width: 0; padding: var(--space-2); background: var(--surface-sticker); }
  form button { background: var(--ink-paper); color: var(--surface-manila); padding: var(--space-2) var(--space-3); }
</style>
