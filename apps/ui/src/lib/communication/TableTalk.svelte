<script lang="ts">
  import type { Point2D, Stroke } from "@stefan.inc/boardgame-engine";
  import { isModalOpen, isTyping, targetsAt } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { MapTools, UiPings } from "@stefan.inc/boardgame-engine/svelte";
  import { onMount, untrack, type Snippet } from "svelte";
  import { SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { roomAuthor, tableConnected, type SessionView } from "#lib/session/session.svelte.ts";
  import MapInk from "./MapInk.svelte";
  import { PING_DOM_OPTIONS, PING_VIEW_OPTIONS, targetsForElement } from "./ping.ts";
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
  const canPing = $derived(!covered && !session.readOnly && (!online || tableConnected(session)));
  let raised = $state(false);
  const visible = $derived(!hidden && !raised && canPing);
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
  let pointer: { x: number; y: number } | null = null;
  let keyboard = $state(false);
  let capture: number | null = null;
  let suppressedPointer: number | null = null;
  let suppressedClick = false;
  let suppressTimer: ReturnType<typeof setTimeout> | undefined;
  const own = $derived(session.sketch.drawings[session.player]);
  let before: readonly Stroke[] | undefined;
  let undo = $state.raw<{ before: readonly Stroke[]; after: readonly Stroke[] | undefined }>();
  const canUndo = $derived(undo && undo.after === own);

  function pingAuthor(id: string) {
    const { name, seat } = roomAuthor(session, id);
    const passport = seat ? passportForSeat(session.view, seat) : null;
    const color = passport
      ? passport === "black" ? (palette.seat.black.rim ?? palette.seat.black.color) : palette.seat[passport].color
      : palette.attention;
    return { name: online ? name : null, color };
  }

  const uiPings = $derived(
    covered
      ? []
      : session.sketch.uiPings.map((entry) => ({
          id: entry.id,
          targets: entry.targets,
          ...pingAuthor(entry.player),
          createdAt: entry.createdAt,
          duration: entry.duration,
        })),
  );

  const tools = new MapTools({
    enabled: () => enabled,
    pointerToBoard: () => point,
    pingDom: PING_DOM_OPTIONS,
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

  function locateClient(clientX: number, clientY: number) {
    if (!surface || !layer) return null;
    const rect = layer.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const p = surface.toMap({
      x: (clientX - rect.left) * surface.width / rect.width,
      y: (clientY - rect.top) * surface.height / rect.height,
    });
    return p.x >= 0 && p.y >= 0 && p.x <= SHEET_W && p.y <= SHEET_H ? p : null;
  }

  function locate(event: PointerEvent) {
    return locateClient(event.clientX, event.clientY);
  }

  function pingUiAtPoint(clientX: number, clientY: number): boolean {
    if (!canPing) return false;
    const el = document.elementFromPoint(clientX, clientY);
    if (el && (el.closest("[inert]") || rail?.contains(el))) return false;
    const hit = targetsAt(clientX, clientY, PING_DOM_OPTIONS);
    if (hit.kind !== "ui") return false;
    session.sketch.pingUi(hit.targets);
    return true;
  }

  function pingBoardAtPoint(clientX: number, clientY: number): boolean {
    if (!canPing || !enabled) return false;
    const el = document.elementFromPoint(clientX, clientY);
    if (el && (el.closest("[inert]") || rail?.contains(el))) return false;
    const hit = targetsAt(clientX, clientY, PING_DOM_OPTIONS);
    if (hit.kind !== "board") return false;
    const p = locateClient(clientX, clientY);
    if (!p) return false;
    session.sketch.ping(p);
    return true;
  }

  function pingAtPoint(clientX: number, clientY: number): boolean {
    return pingUiAtPoint(clientX, clientY) || pingBoardAtPoint(clientX, clientY);
  }

  function pingFocused(visibleOnly = false): boolean {
    if (!canPing) return false;
    const el = document.activeElement;
    if (!(el instanceof HTMLElement) || el === document.body || el === layer || rail?.contains(el)) return false;
    if (visibleOnly && !el.matches(":focus-visible")) return false;
    const targets = targetsForElement(el, PING_DOM_OPTIONS);
    if (!targets.length) return false;
    session.sketch.pingUi(targets);
    return true;
  }

  function clearSuppression() {
    suppressedPointer = null;
    suppressedClick = false;
    if (suppressTimer) {
      clearTimeout(suppressTimer);
      suppressTimer = undefined;
    }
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
    if (current !== "ping" || document.activeElement === layer) {
      rail?.querySelector<HTMLButtonElement>(`[data-tool="${current}"]:enabled`)?.focus();
    }
  }

  function undoMark() {
    if (!enabled || !undo || !canUndo || before) return;
    session.sketch.redraw(session.player, [...undo.before]);
    session.sketch.flush();
    undo = undefined;
  }

  function select(tool: Tool, keys: boolean) {
    if (tool === "ping") {
      if (!canPing) return;
      if (active === "ping") return putAway();
      cancel();
      chat = false;
      ping = true;
      if (keys && enabled) {
        keyboard = true;
        indicate({ x: SHEET_W / 2, y: SHEET_H / 2 });
        layer.focus({ preventScroll: true });
      }
      return;
    }
    if (!enabled || (tool === "eraser" && !own)) return;
    if (active === tool) return putAway();
    cancel();
    chat = false;
    if (tool === "pen") tools.holdPen();
    else tools.toggleEraser();
    if (keys) {
      keyboard = true;
      indicate({ x: SHEET_W / 2, y: SHEET_H / 2 });
      layer.focus({ preventScroll: true });
    }
  }

  function down(event: PointerEvent) {
    if (!enabled || !tools.tool || event.button !== 0 || !event.isPrimary || capture !== null) return;
    const p = locate(event);
    if (!p) return;
    event.preventDefault();
    finish();
    keyboard = false;
    indicate(p);
    capture = event.pointerId;
    layer.setPointerCapture(capture);
    mark(p, true);
  }

  function interceptPingDown(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0) return;
    clearSuppression();
    if (!ping || !canPing) return;
    if (event.target instanceof Node && rail?.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressedPointer = event.pointerId;
    suppressedClick = true;
    pointer = { x: event.clientX, y: event.clientY };
    keyboard = false;
    pingAtPoint(event.clientX, event.clientY);
    putAway();
  }

  function interceptPingEnd(event: PointerEvent) {
    if (suppressedPointer === null || event.pointerId !== suppressedPointer) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressedPointer = null;
    suppressTimer = setTimeout(clearSuppression, 400);
  }

  function interceptPingClick(event: MouseEvent) {
    if (!suppressedClick || event.detail === 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    clearSuppression();
  }

  function move(event: PointerEvent) {
    if (!event.isPrimary) return;
    if (canPing) {
      pointer = { x: event.clientX, y: event.clientY };
      tools.trackPointer(event);
    }
    if (!enabled || (capture !== null && capture !== event.pointerId)) return;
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
    if (!canPing || event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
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
        if (ping) { session.sketch.ping({ x, y }); putAway(); }
        else mark({ x, y }, true);
      }
    } else {
      if (event.repeat || event.shiftKey || before) return;
      if (event.target !== document.body && !scope.parentElement?.contains(event.target as Node)) return;
      if (event.key.toUpperCase() === "G") {
        if (ping) putAway();
        else if (
          !(pointer && pingUiAtPoint(pointer.x, pointer.y)) &&
          !pingFocused(true) &&
          !(pointer && pingBoardAtPoint(pointer.x, pointer.y)) &&
          !pingFocused(false)
        ) {
          select("ping", enabled && !isModalOpen());
        }
      } else if (visible && !isModalOpen()) {
        const choice = buttons.find((b) => b.tool !== "ping" && b.key === event.key.toUpperCase());
        if (choice && enabled) select(choice.tool, true);
        else if (event.key === "/" && online) toggleChat();
        else return;
      } else return;
    }
    event.preventDefault();
  }

  function cancelPing(event: KeyboardEvent) {
    if (ping && event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      event.stopImmediatePropagation();
      putAway();
    }
  }

  function suspend() {
    cancel();
    clearSuppression();
    pointer = null;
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
    if (!canPing) untrack(suspend);
    else {
      void sequence;
      void enabled;
      untrack(cancel);
      if (!visible) { arrival = undefined; chat = false; }
    }
  });
  $effect(() => {
    const host = scope?.parentElement;
    if (!host) return;
    host.toggleAttribute("data-ping-armed", ping);
    return () => host.removeAttribute("data-ping-armed");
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
    window.addEventListener("keydown", cancelPing, true);
    window.addEventListener("pointerdown", interceptPingDown, true);
    window.addEventListener("pointerup", interceptPingEnd, true);
    window.addEventListener("pointercancel", interceptPingEnd, true);
    window.addEventListener("click", interceptPingClick, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", cancelPing, true);
      window.removeEventListener("pointerdown", interceptPingDown, true);
      window.removeEventListener("pointerup", interceptPingEnd, true);
      window.removeEventListener("pointercancel", interceptPingEnd, true);
      window.removeEventListener("click", interceptPingClick, true);
      suspend();
    };
  });
</script>

<svelte:window onpointermove={move} onpointerout={(e) => { if (!e.relatedTarget) { pointer = null; if (capture === null) indicate(null); } }}
  onblur={suspend} onpagehide={suspend}
  onkeyup={(e) => { if (keyboard && (e.key === " " || e.key === "Enter")) finish(); }} />
<svelte:document onkeydown={key} onvisibilitychange={() => { if (document.hidden) suspend(); }} />

{#snippet marks()}
  <div class="map-ink" bind:this={layer} class:working={enabled && (tools.tool === "pen" || tools.tool === "eraser")} class:erase={eraser}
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
<div class="signals" data-ping-layer onbeforetoggle={event => raised = event.newState === "open"}>
{#if uiPings.length}
  <UiPings pings={uiPings} domOptions={PING_VIEW_OPTIONS} />
{/if}
{#if canPing}
  <nav class:sequence class:inspection={!visible} bind:this={rail} aria-label="Table talk" {@attach guide?.mark("tools")} {@attach feedback("TableTalk", () => ({ tool: active }))}>
    {#if visible && online}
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
    {#each enabled ? buttons : [buttons[0]] as item (item.tool)}
      <button type="button" data-tool={item.tool} aria-label={item.label} aria-keyshortcuts={item.key}
        aria-pressed={active === item.tool} disabled={item.tool === "eraser" && !own}
        onmousedown={(event) => { if (item.tool === "ping") event.preventDefault(); }}
        onclick={(e) => select(item.tool, e.detail === 0)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={item.path} /></svg>
      </button>
      <span aria-hidden="true">{item.label} <kbd>{item.key}</kbd></span>
    {/each}
    {#if enabled}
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
</div>

<style>
  .scope, .signals { display: contents; }
  .signals:popover-open {
    display: block; position: fixed; inset: 0; width: 100%; height: 100%; margin: 0;
    border: none; padding: 0; background: transparent; pointer-events: none;
  }
  .signals:popover-open nav { pointer-events: auto; }
  nav.sequence { flex-direction: column; }
  .signals:has(nav.sequence .chat) ~ :global(.attendance) { left: var(--space-16); }
  :global(.campaign:has(> .cover :is([data-lobby-menu], .paperwork))) nav.sequence:not(:has(.chat), .inspection) { top: var(--space-16); }
  .scope:has(:global(section.aim)) + .signals nav.inspection { display: none; }
  .sequence button { width: 2.75rem; }
  .sequence button ~ button { border-left: none; border-top: 1px solid var(--border-strong); }
  :global([data-ping-armed]), :global([data-ping-armed] *) { cursor: crosshair; }
  :global([data-ping-armed] nav[aria-label="Table talk"] button:enabled) { cursor: pointer; }
  .map-ink { position: absolute; inset: 0; pointer-events: none; isolation: isolate; outline: none; }
  .working { pointer-events: auto; touch-action: none; cursor: crosshair; }
  .erase { cursor: none; }
  nav {
    position: absolute; top: var(--space-2); left: 3.625rem; z-index: var(--z-hud); display: flex;
    background: var(--surface-chrome); box-shadow: var(--shadow-slip); color: var(--surface-manila);
  }
  nav.sequence { top: var(--space-3); left: var(--space-3); z-index: var(--z-menu); --chat-top: 7.875rem; }
  nav.inspection { top: var(--space-2); left: var(--space-2); z-index: var(--z-ping); }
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
  .sequence .chat :is(kbd, b), .sequence .chat:is(.unread, :has(em)) svg { display: none; }
  .sequence .chat:is(.unread, :has(em)) b { display: block; font-family: var(--font-display); }
  .chat kbd { color: inherit; margin: 0; }
  svg { width: 1.25rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  span { display: none; position: absolute; top: 100%; left: 0; white-space: nowrap; padding: var(--space-1) var(--space-2); font-size: var(--font-size-label); background: var(--ink-paper); color: var(--surface-manila); pointer-events: none; }
  nav:not(:has(section)) button:hover + span,
  nav:not(:has(section, button:hover)) button:focus-visible + span { display: block; }
  kbd { color: var(--signal-attention); margin-left: var(--space-1); }
</style>
