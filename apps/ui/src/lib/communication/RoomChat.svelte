<script module lang="ts">
  import type { ChatEntry } from "#lib/session/protocol.ts";

  export function chatParts(entry: ChatEntry) {
    // A single legal message can have 359 lines. Leave room for wrapping beside a portrait.
    const lines = entry.text.split(/\r\n?|\n/);
    const perPage = 6;
    const total = Math.ceil(lines.length / perPage);
    return Array.from({ length: total }, (_, i) => ({
      entry, id: `${entry.id}:${i}`, part: total > 1 ? ` ${i + 1}/${total}` : "",
      text: lines.slice(i * perPage, (i + 1) * perPage).join("\n"),
    }));
  }

  type Part = ReturnType<typeof chatParts>[number];

  export function messageCount(parts: readonly Part[]) {
    return new Set(parts.map(m => m.entry.id)).size;
  }
</script>

<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { fly } from "svelte/transition";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { CHAT_LIMIT } from "#lib/session/protocol.ts";
  import { tableConnected, type SessionView } from "#lib/session/session.svelte.ts";

  let { session, palette, report, finished, messages, unread, draft = $bindable(""), onclose }: {
    session: SessionView;
    report: boolean;
    finished: boolean;
    palette: Palette;
    messages: readonly Part[];
    unread: readonly Part[];
    draft: string;
    onclose: () => void;
  } = $props();
  let field: HTMLTextAreaElement;
  let through = $state<string>();
  let viewport = $state(932);
  const heights = $state<Record<string, number>>({});
  const index = $derived(messages.findIndex((m) => m.id === through));
  const end = $derived(index < 0 ? messages.length : index + 1);
  const capacity = 7;
  const offset = $derived(Math.max(0, end - capacity));
  const start = $derived(boundary(end, -1));
  const displayed = $derived(messages.slice(start, end));
  const later = $derived(messageCount(messages.slice(end)));
  const measured = $derived(messages.slice(offset, end).every(m => heights[m.id]));
  const elsewhere = $derived(measured ? unread.filter(m => !displayed.includes(m)) : []);
  const hint = $props.id();
  const count = $derived(draft.trim().length);
  const excess = $derived(count - CHAT_LIMIT);
  const ready = $derived(count > 0 && tableConnected(session));
  let refusals = $state(0);

  export function page() {
    return measured ? displayed : [];
  }

  function readUnread() {
    const target = elsewhere.at(-1);
    through = target === messages.at(-1) ? undefined : target?.id;
    field.focus();
  }

  function boundary(cursor: number, direction: -1 | 1) {
    let room = viewport * 0.41;
    for (let i = 0; i < capacity; i++) {
      const message = messages[direction === -1 ? cursor - 1 : cursor];
      if (!message) break;
      const height = heights[message.id] ?? room;
      if (i && (height > room || message.part)) break;
      room -= height;
      cursor += direction;
      if (message.part) break;
    }
    return cursor;
  }

  function newer() {
    const next = boundary(end, 1);
    through = next === messages.length ? undefined : messages[next - 1]?.id;
  }

  function submitLine(event: KeyboardEvent) {
    if (event.key !== "Enter" || event.isComposing || event.shiftKey) return;
    event.preventDefault();
    if (!event.repeat) field.form?.requestSubmit();
  }

  export function focusDraft() {
    refusals = 0;
    through = undefined;
    field.focus();
  }

  function send(event: SubmitEvent) {
    event.preventDefault();
    if (!ready) return;
    if (excess > 0) {
      refusals++;
      field.focus();
      return;
    }
    session.sendChat(draft);
    draft = "";
    through = undefined;
    field.focus();
  }
</script>

<svelte:window bind:innerHeight={viewport} />

<section data-room-chat class:compact={report || finished} class:finished aria-label="Room chat" transition:fly={{ y: -10, duration: prefersReducedMotion() ? 0 : 170 }} {@attach feedback("RoomChat")}>
  <header>
    <h2>Room chat</h2>
    <div aria-live="polite">
      {#if elsewhere.length}
        <button type="button" class="unread" onclick={readUnread}>
          {#key elsewhere.at(-1)?.id}<b data-response>{messageCount(elsewhere)} unread</b>{/key}
        </button>
      {/if}
    </div>
    <button type="button" aria-label="Close room chat" onclick={onclose}>×</button>
  </header>
  <form onsubmit={send}>
    <textarea bind:this={field} bind:value={draft} rows="2" onkeydown={submitLine} oninput={() => refusals = 0} aria-label="Message to this room"
      aria-invalid={excess > 0} aria-describedby={count > CHAT_LIMIT * 0.75 ? hint : undefined} placeholder="Message the table" autocomplete="off"></textarea>
    <button type="submit" disabled={!ready} aria-describedby={excess > 0 ? hint : undefined}>Send</button>
  </form>
  <p id={hint} class="limit" class:over={excess > 0} role="status">
    {#if count > CHAT_LIMIT * 0.75}
      {#if excess > 0}
        {#if refusals}
          {#key refusals}<b data-response>Not sent.</b>{/key}
        {:else}
          Too long.
        {/if}
        Remove {excess} {excess === 1 ? "character" : "characters"}.
      {/if}
      {count}/{CHAT_LIMIT}
    {/if}
  </p>
  <div role="log" aria-label="Messages">
    {#each messages.slice(offset, end + capacity) as message, i (message.id)}
      {@const { name, seat } = message.entry}
      {@const color = seat && passportForSeat(session.view, seat)}
      {@const hidden = i + offset < start || i + offset >= end}
      <article data-response={!hidden ? "" : undefined} bind:offsetHeight={heights[message.id]} class:measuring={hidden} aria-hidden={hidden}>
        {#if color}
          <span style:border-color={palette.seat[color].color}><AgentPortrait label={name} {palette} seat={color} size="xs" transparent /></span>
        {/if}
        <p><strong>{name}{message.part}</strong> {message.text}</p>
      </article>
    {:else}
      <p>Messages stay in this room.</p>
    {/each}
  </div>
  {#if start || end < messages.length}
    <footer>
      <button type="button" disabled={!start} onclick={() => through = messages[start - 1]?.id}>← Older</button>
      <button type="button" disabled={end === messages.length} onclick={newer}>Newer →</button>
      {#if later}<button type="button" onclick={() => through = undefined}>Latest ({later})</button>{/if}
    </footer>
  {/if}
</section>

<style>
  section {
    position: absolute; left: 0; top: var(--chat-top, calc(100% + var(--space-2))); width: 28rem;
    background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-document);
    padding: var(--space-3); font-size: var(--font-size-body); line-height: 1.2;
  }
  .compact { width: 21rem; }
  .finished { left: calc(50vw - 2rem); }
  @media (prefers-reduced-motion: no-preference) {
    section { transition: top var(--duration-standard) var(--ease-mechanical); }
  }
  header, article, form, footer { display: flex; align-items: center; gap: var(--space-2); }
  header { justify-content: space-between; }
  h2, header button:last-child { font-family: var(--font-display); font-size: var(--font-size-sheet-title); font-weight: 700; text-transform: uppercase; }
  .unread { background: var(--signal-attention); font-size: var(--font-size-control); font-variant-numeric: tabular-nums; }
  .unread b { display: block; }
  button { cursor: pointer; padding: var(--space-1) var(--space-2); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:enabled:hover { text-decoration: underline; }
  .measuring { position: absolute; visibility: hidden; top: 0; inset-inline: var(--space-3); }
  article { border-top: 1px solid var(--border-paper); padding-block: var(--space-1-5); }
  span { flex: none; border-bottom: 0.25rem solid; }
  p { overflow-wrap: anywhere; }
  article p { white-space: pre-wrap; }
  strong { font-family: var(--font-typewriter); }
  footer { font-size: var(--font-size-control); }
  form { margin-block: var(--space-2); }
  .limit { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; text-align: right; }
  .over { margin-bottom: var(--space-2); text-align: left; color: var(--ink-stamp-soviet); font-weight: 700; }
  .over b { display: inline-block; padding-inline: var(--space-1); background: var(--ink-stamp-soviet); color: var(--surface-manila); }
  textarea[aria-invalid=true] { outline: 2px solid var(--ink-stamp-soviet); }
  textarea { resize: none; flex: 1; min-width: 0; padding: var(--space-2); background: var(--surface-sticker); }
  form button { background: var(--ink-paper); color: var(--surface-manila); padding: var(--space-2) var(--space-3); }
</style>
