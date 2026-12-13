<script lang="ts">
  import type { Point2D, Stroke } from "@stefan.inc/boardgame-engine";
  import { isModalOpen, isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { MapTools } from "@stefan.inc/boardgame-engine/svelte";
  import { onMount, untrack, type Snippet } from "svelte";
  import { SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { tableConnected, type SessionView } from "#lib/session/session.svelte.ts";
  import MapInk from "./MapInk.svelte";
  import RoomChat, { chatParts, messageCount } from "./RoomChat.svelte";

  let { session, palette, surface, hidden, children, writing = true, sequence = false }: {
    children?: Snippet<[Snippet]>;
    session: SessionView;
    palette: Palette;
    surface: Table["surface"];
    hidden: boolean;
    writing?: boolean;
    sequence?: boolean;
  } = $props();

  const guide = getGuide();
  const buttons = [
    { tool: "ping", label: "Ping", key: "G", path: "M12 2v5m0 10v5M2 12h5m10 0h5M12 4a8 8 0 1 0 .01 0M12 11v2" },
    { tool: "pen", label: "Draw", key: "D", path: "M3 21l1-5L17 3a3 3 0 0 1 4 4L8 20zM14 6l4 4M4 16l4 4" },
    { tool: "eraser", label: "Erase mine", key: "E", path: "M7 20l-5-5L14 3l7 7-10 10H7zm0-10 7 7m-3 3h10" },
  ] as const;
  type Tool = typeof buttons[number]["tool"];
  const online = $derived(session.mode !== "solo");
  let covered = $state(false);
  const visible = $derived(!hidden && !covered && !session.readOnly && (!online || tableConnected(session)));
  const enabled = $derived(visible && !!surface && writing);
  let layer: HTMLDivElement;
  let scope: HTMLDivElement;
  let rail = $state<HTMLElement>();
  let chatButton = $state<HTMLButtonElement>();
  let roomChat = $state<ReturnType<typeof RoomChat>>();
  let chat = $state(false);
  let draft = $state("");
  const unsent = $derived(!chat && !!draft.trim());
  let seen = $state.raw(new Set<string>());
  const messages = $derived(session.chat.flatMap(chatParts));
  const unread = $derived(messages.filter(m => m.entry.from !== session.player && !seen.has(m.id)));
  const count = $derived(messageCount(unread));
  const latest = $derived(unread.at(-1)?.entry);
  const notice = $derived(!chat && latest
    ? `${count} unread ${count === 1 ? "message" : "messages"}, latest from ${latest.name}. Press / to read`
    : "");
  const closing = $derived(session.moment?.kind === "annual" ||
    (session.moment?.kind === "reading" && /^legacy\/(sealed-)?12-08$/.test(session.moment.reading.ref)) ||
    (!!session.moment && session.view?.campaign.finalScore != null));
  const report = $derived(closing || (sequence && (session.moment?.kind === "tally" ||
    (session.view?.phase === "over" && !session.moment))));
  const finalSurface = $derived(session.view?.phase === "finished" && !session.moment
    ? sequence ? "review" : "board"
    : null);
  let arrival = $state<string>();
  let ping = $state(false);
  let point = $state.raw<Point2D | null>(null);
  let keyboard = $state(false);
  let capture: number | null = null;
  const own = $derived(session.sketch.drawings[session.player]);
  let before: readonly Stroke[] | undefined;
  let undo = $state.raw<{ before: readonly Stroke[]; after: readonly Stroke[] | undefined }>();
  const canUndo = $derived(undo && undo.after === own);

  const tools = new MapTools({
    enabled: () => enabled,
    pointerToBoard: () => point,
    sink: () => ({
      selfId: session.player,
      // Replacing another author's layer would lose their concurrent strokes.
      drawings: own ? { [session.player]: own } : {},
      pointer: (p) => {
        if (online) session.pointer(p && enabled ? { x: p.x, z: p.y, tool: p.tool } : null);
      },
      stroke: (id, p) => session.sketch.stroke(id, p),
      redraw: (owner, strokes) => session.sketch.redraw(owner, strokes),
      clearMyDrawings: () => session.sketch.clearMine(),
      ping: (p) => session.sketch.ping(p),
      pingUi: (targets) => session.sketch.pingUi(targets),
    }),
  });
  const active = $derived(ping ? "ping" : tools.tool);
  const aim = $derived(point && surface ? surface.toScreen(point) : null);
  const radius = 16;
  const eraser = $derived(aim && tools.tool === "eraser" ? { ...aim, radius } : null);

  function locate(event: PointerEvent) {
    if (!surface) return null;
    const rect = layer.getBoundingClientRect();
    const p = surface.toMap({
      x: (event.clientX - rect.left) * surface.width / rect.width,
      y: (event.clientY - rect.top) * surface.height / rect.height,
    });
    return p.x >= 0 && p.y >= 0 && p.x <= SHEET_W && p.y <= SHEET_H ? p : null;
  }

  function indicate(next: Point2D | null) {
    if (!next && !point) return;
    point = next;
    tools.pointer(next);
  }

  function mark(p: Point2D, start: boolean) {
    if (start) before = own ?? [];
    if (tools.tool === "pen") {
      if (start) tools.drawStart(p);
      else tools.drawMove(p);
    } else if (tools.tool === "eraser" && surface) {
      const screen = surface.toScreen(p);
      const edge = surface.toMap({ x: screen.x + radius, y: screen.y });
      const size = Math.hypot(edge.x - p.x, edge.y - p.y);
      if (start) tools.eraseStart(p, size);
      else tools.eraseMove(p, size);
    }
  }

  function finish() {
    if (capture !== null && layer.hasPointerCapture(capture)) layer.releasePointerCapture(capture);
    capture = null;
    if (!before) return;
    tools.drawEnd();
    tools.eraseEnd();
    session.sketch.flush();
    if (before !== own) undo = { before, after: own };
    before = undefined;
  }

  function cancel() {
    finish();
    indicate(null);
    tools.letGo();
    tools.dropEraser();
    ping = keyboard = false;
  }

  function putAway() {
    const current = active;
    cancel();
    rail?.querySelector<HTMLButtonElement>(`[data-tool="${current}"]:enabled`)?.focus();
  }

  function undoMark() {
    if (!enabled || !undo || !canUndo || before) return;
    session.sketch.redraw(session.player, [...undo.before]);
    session.sketch.flush();
    undo = undefined;
  }

  function select(tool: Tool, keys: boolean) {
    if (!enabled || (tool === "eraser" && !own)) return;
    if (active === tool) return putAway();
    cancel();
    chat = false;
    if (tool === "pen") tools.holdPen();
    else if (tool === "eraser") tools.toggleEraser();
    else ping = true;
    if (keys) {
      keyboard = true;
      indicate({ x: SHEET_W / 2, y: SHEET_H / 2 });
      layer.focus({ preventScroll: true });
    }
  }

  function down(event: PointerEvent) {
    if (!enabled || !active || event.button !== 0 || !event.isPrimary || capture !== null) return;
    const p = locate(event);
    if (!p) return;
    event.preventDefault();
    finish();
    keyboard = false;
    indicate(p);
    if (ping) {
      tools.ping();
      putAway();
    } else {
      capture = event.pointerId;
      layer.setPointerCapture(capture);
      mark(p, true);
    }
  }

  function move(event: PointerEvent) {
    if (!enabled || !event.isPrimary || (capture !== null && capture !== event.pointerId)) return;
    const target = event.target;
    const overMap = target === layer || (target instanceof HTMLCanvasElement && target.matches(".desk canvas") && layer.parentElement?.contains(target));
    if (keyboard && before) return;
    keyboard = false;
    const p = overMap ? locate(event) : null;
    indicate(p);
    if (capture === null) return;
    if (!p || !(event.buttons & 1)) finish();
    else mark(p, false);
  }

  function end(event: PointerEvent) {
    if (event.pointerId !== capture) return;
    const p = enabled && event.type === "pointerup" ? locate(event) : null;
    if (p) mark(p, false);
    finish();
    if (!p || event.pointerType !== "mouse") indicate(null);
  }

  function toggleChat() {
    cancel();
    arrival = undefined;
    chat = !chat;
    if (!chat) chatButton?.focus();
  }

  function key(event: KeyboardEvent) {
    if (!visible || event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || isModalOpen()) return;
    if (event.key === "Escape" && (chat || active || before)) {
      if (chat) toggleChat();
      else putAway();
    } else if (isTyping(event)) return;
    else if (event.target === layer && active && capture === null && (event.key.startsWith("Arrow") || event.key === " " || event.key === "Enter")) {
      keyboard = true;
      const { x, y } = point ?? { x: SHEET_W / 2, y: SHEET_H / 2 };
      const step = event.shiftKey ? 3 : 24;
      if (event.key.startsWith("Arrow")) {
        const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
        const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
        indicate({ x: Math.min(SHEET_W, Math.max(0, x + dx)), y: Math.min(SHEET_H, Math.max(0, y + dy)) });
        if (before) mark(point!, false);
      } else if (!event.repeat) {
        indicate({ x, y });
        if (ping) { tools.ping(); putAway(); }
        else mark({ x, y }, true);
      }
    } else {
      if (event.repeat || event.shiftKey || before) return;
      if (event.target !== document.body && !scope.parentElement?.contains(event.target as Node)) return;
      const choice = buttons.find((b) => b.key === event.key.toUpperCase());
      if (choice && enabled) select(choice.tool, true);
      else if (event.key === "/" && online) toggleChat();
      else return;
    }
    event.preventDefault();
  }

  function suspend() {
    cancel();
    arrival = undefined;
    chat = false;
  }

  $effect.pre(() => {
    if (!report && !finalSurface) return;
    if (untrack(() => rail?.querySelector("section:focus-within"))) chatButton?.focus({ preventScroll: true });
    chat = false;
  });
  $effect.pre(() => {
    const last = session.chat.at(-1);
    arrival = untrack(() => visible && chatButton && !chat && !document.hidden) ? last?.id : undefined;
  });
  $effect(() => {
    if (chat) roomChat?.focusDraft();
  });
  $effect(() => {
    if (!chat || !visible || !roomChat || !count) return;
    const page = roomChat.page();
    if (!page.some(m => unread.includes(m))) return;
    const frame = requestAnimationFrame(() => {
      if (!document.hidden) seen = new Set(messages.filter(m => seen.has(m.id) || page.includes(m)).map(m => m.id));
    });
    return () => cancelAnimationFrame(frame);
  });
  $effect(() => {
    if (!visible) untrack(suspend);
    else if (!enabled) untrack(cancel);
  });
  $effect.pre(() => {
    if ((enabled && active) || document.activeElement !== layer) return;
    untrack(cancel);
    if (enabled) rail?.querySelector<HTMLButtonElement>("[data-tool=pen]")?.focus();
    else layer.blur();
  });

  onMount(() => {
    const check = () => covered = !!scope.closest("[inert]");
    const observer = new MutationObserver(check);
    for (let el = scope.parentElement; el; el = el.parentElement) observer.observe(el, { attributeFilter: ["inert"] });
    check();
    return () => {
      observer.disconnect();
      suspend();
    };
  });
</script>

<svelte:window onpointermove={move} onpointerout={(e) => { if (!e.relatedTarget && capture === null) indicate(null); }}
  onblur={suspend} onpagehide={suspend}
  onkeyup={(e) => { if (keyboard && (e.key === " " || e.key === "Enter")) finish(); }} />
<svelte:document onkeydown={key} onvisibilitychange={() => { if (document.hidden) suspend(); }} />

{#snippet marks()}
  <div class="map-ink" bind:this={layer} class:working={enabled && active} class:erase={eraser}
    role="application" aria-label="Map marks. Use arrows to aim, Shift for fine steps, hold Space to mark, Escape to stop."
    tabindex={active ? 0 : -1} aria-hidden={!active} onblur={() => { if (keyboard) cancel(); }}
    onpointerdown={down} onpointerup={end} onpointercancel={end} onlostpointercapture={end}>
    {#if enabled && surface}
      <MapInk {session} {palette} {surface} {eraser} aim={keyboard ? aim : null} />
    {/if}
  </div>
{/snippet}
<div bind:this={scope} class="scope">
  {#if children}
    {@render children(marks)}
  {:else}
    {@render marks()}
  {/if}
</div>
{#if visible && (enabled || online)}
  <nav class:sequence bind:this={rail} aria-label="Table talk" {@attach guide?.mark("tools")} {@attach feedback("TableTalk", () => ({ tool: active }))}>
    {#if online}
      <button type="button" class="chat" bind:this={chatButton}
        aria-label={["Room chat", unsent && "unsent draft", notice].filter(Boolean).join(", ")}
        aria-keyshortcuts="/" aria-expanded={chat} class:unread={!!notice} onclick={toggleChat}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h6" /></svg>
        {#key notice && latest?.id}
          <b aria-hidden="true" data-response={notice && arrival === latest?.id ? "" : undefined}>
            {#if sequence && notice && !unsent}<small>Chat /</small>{/if}
            {#if notice}{count} new{:else if !unsent}Chat{/if}
            {#if unsent}<em>Draft</em>{/if}
          </b>
        {/key}
        <kbd aria-hidden="true">/</kbd>
      </button>
      <span aria-hidden="true">{unsent ? "Chat · Unsent draft" : "Chat"} <kbd>/</kbd></span>
      <div class="sr-only" role="status">{notice ? `Room chat, ${notice}` : ""}</div>
    {/if}
    {#if enabled}
    {#each buttons as item (item.tool)}
      <button type="button" data-tool={item.tool} aria-label={item.label} aria-keyshortcuts={item.key}
        aria-pressed={active === item.tool} disabled={item.tool === "eraser" && !own}
        onclick={(e) => select(item.tool, e.detail === 0)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={item.path} /></svg>
      </button>
      <span aria-hidden="true">{item.label} <kbd>{item.key}</kbd></span>
    {/each}
    <button type="button" aria-label="Undo last mark" disabled={!canUndo} onclick={undoMark}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3" /></svg>
    </button>
    <span aria-hidden="true">Undo mark</span>
    {/if}
    {#if chat}
      <RoomChat bind:this={roomChat} {report} finished={finalSurface === "review"} {session} {palette} {messages} {unread} bind:draft onclose={toggleChat} />
    {/if}
  </nav>
{/if}

<style>
  .scope { display: contents; }
  .map-ink { position: absolute; inset: 0; pointer-events: none; isolation: isolate; outline: none; }
  .working { pointer-events: auto; touch-action: none; cursor: crosshair; }
  .erase { cursor: none; }
  nav {
    position: absolute; top: var(--space-2); left: 3.625rem; z-index: var(--z-hud); display: flex;
    background: var(--surface-chrome); box-shadow: var(--shadow-slip); color: var(--surface-manila);
  }
  nav.sequence { top: var(--space-3); left: var(--space-3); z-index: var(--z-menu); --chat-top: 7.875rem; }
  @media (prefers-reduced-motion: no-preference) {
    nav { transition: top var(--duration-standard) var(--ease-mechanical), left var(--duration-standard) var(--ease-mechanical); }
  }
  button { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; position: relative; cursor: pointer; }
  button ~ button { border-left: 1px solid var(--border-strong); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:enabled:not(.unread, [aria-pressed="true"], [aria-expanded="true"]):is(:hover, :focus-visible) { color: var(--signal-attention); }
  button[aria-pressed="true"], button[aria-expanded="true"] { background: var(--surface-saffron); color: var(--ink-paper); }
  button[aria-pressed="true"] svg { stroke-width: 2.5; }
  .chat { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; line-height: 1.1; }
  nav:not(.sequence) .chat { width: 4.75rem; display: flex; justify-content: space-evenly; }
  .chat :is(em, small) { display: block; font-style: normal; font-size: inherit; }
  .chat:has(em) { color: var(--signal-attention); }
  .chat.unread { background: var(--signal-attention); color: var(--ink-paper); }
  .sequence .chat { width: 2.75rem; }
  .sequence .chat :is(kbd, b), .sequence .chat:is(.unread, :has(em)) svg { display: none; }
  .sequence .chat:is(.unread, :has(em)) b { display: block; font-family: var(--font-display); }
  .chat kbd { color: inherit; margin: 0; }
  svg { width: 1.25rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  span { display: none; position: absolute; top: 100%; left: 0; white-space: nowrap; padding: var(--space-1) var(--space-2); font-size: var(--font-size-label); background: var(--ink-paper); color: var(--surface-manila); pointer-events: none; }
  nav:not(:has(section)) button:hover + span,
  nav:not(:has(section, button:hover)) button:focus-visible + span { display: block; }
  kbd { color: var(--signal-attention); margin-left: var(--space-1); }
</style>
