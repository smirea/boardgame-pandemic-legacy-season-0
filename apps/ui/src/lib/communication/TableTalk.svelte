<script lang="ts">
  import { assetLabel, contacts } from "#lib/audio/contacts.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { teams } from "#lib/audio/teams.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { contactPhoto } from "#lib/passports/prints.ts";
  import type { Point2D, Stroke } from "@stefan.inc/boardgame-engine";
  import { isModalOpen, isTyping, targetsAt } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { MapTools, UiPings } from "@stefan.inc/boardgame-engine/svelte";
  import { onMount, untrack, type Snippet } from "svelte";
  import SoundControl from "#lib/audio/SoundControl.svelte";
  import { SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { roomAuthor, tableConnected, type SessionView } from "#lib/session/session.svelte.ts";
  import MapInk from "./MapInk.svelte";
  import { PING_DOM_OPTIONS, PING_VIEW_OPTIONS } from "./ping.ts";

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
    { tool: "ping", label: "Ping", key: "Tab", path: "M12 2v5m0 10v5M2 12h5m10 0h5M12 4a8 8 0 1 0 .01 0M12 11v2" },
    { tool: "pen", label: "Draw", key: "F", path: "M3 21l1-5L17 3a3 3 0 0 1 4 4L8 20zM14 6l4 4M4 16l4 4" },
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
  let ping = $state(false);
  let point = $state.raw<Point2D | null>(null);
  let pointer: { x: number; y: number } | null = null;
  let capture: number | null = null;
  let suppressedPointer: number | null = null;
  let suppressedClick = false;
  let suppressTimer: ReturnType<typeof setTimeout> | undefined;
  const own = $derived(session.sketch.drawings[session.player]);
  const ownPings = $derived(session.sketch.pings.some(p => p.player === session.player)
    || session.sketch.uiPings.some(p => p.player === session.player));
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
    sink: () => ({
      selfId: session.player,
      hasOwnPings: ownPings,
      // Replacing another author's layer would lose their concurrent strokes.
      drawings: own ? { [session.player]: own } : {},
      pointer: (p) => {
        if (online) session.pointer(p && enabled ? { x: p.x, z: p.y, tool: p.tool } : null);
      },
      stroke: (id, p) => session.sketch.stroke(id, p),
      redraw: (owner, strokes) => session.sketch.redraw(owner, strokes),
      clearMyDrawings: () => session.sketch.clearMine({ pings: true }),
      ping: (p) => session.sketch.ping(p),
      pingUi: (targets) => session.sketch.pingUi(targets),
    }),
  });
  const active = $derived(ping ? "ping" : tools.tool);
  const radius = 16;
  const eraser = $derived(point && surface && tools.tool === "eraser" ? { ...surface.toScreen(point), radius } : null);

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

  function pingAtPoint(clientX: number, clientY: number) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el || el.closest("[inert]") || rail?.contains(el)) return;
    const hit = targetsAt(clientX, clientY, PING_DOM_OPTIONS);
    if (hit.kind === "ui") session.sketch.pingUi(hit.targets);
    else if (hit.kind === "board" && enabled) {
      const p = locateClient(clientX, clientY);
      if (p) session.sketch.ping(p);
    }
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

  function release() {
    finish();
    tools.letGo();
    tools.dropEraser();
    ping = false;
  }

  function cancel() {
    release();
    indicate(null);
  }

  // The rail leaves focus on the table. The mixer it opens is a descendant and needs its own sliders.
  function keepFocus(event: MouseEvent) {
    if (!(event.target instanceof Element && event.target.closest("[popover]"))) event.preventDefault();
  }

  function undoMark() {
    if (!enabled || !undo || !canUndo || before) return;
    session.sketch.redraw(session.player, [...undo.before]);
    session.sketch.flush();
    undo = undefined;
  }

  function clickTool(tool: Tool) {
    if (tool !== "eraser" || active !== "eraser") return select(tool);
    release();
    const strokes = own;
    tools.clear();
    if (strokes) undo = { before: strokes, after: own };
  }

  function select(tool: Tool) {
    if (tool !== "ping" && (!enabled || (tool === "eraser" && !tools.canErase))) return;
    const togglingOff = active === tool;
    release();
    if (togglingOff) return;
    if (tool === "ping") ping = true;
    else if (tool === "pen") tools.holdPen();
    else tools.toggleEraser();
  }

  function down(event: PointerEvent) {
    if (!enabled || !tools.tool || event.button !== 0 || !event.isPrimary || capture !== null) return;
    const p = locate(event);
    if (!p) return;
    event.preventDefault();
    finish();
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
    pingAtPoint(event.clientX, event.clientY);
    release();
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
    pointer = { x: event.clientX, y: event.clientY };
    if (!enabled || (capture !== null && capture !== event.pointerId)) return;
    const target = event.target;
    const overMap = target === layer || (target instanceof HTMLCanvasElement && target.matches(".desk canvas") && layer.parentElement?.contains(target));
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

  function key(event: KeyboardEvent) {
    if (!canPing || event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape" && (active || before)) {
      release();
    } else if (isTyping(event)) return;
    else {
      if (event.repeat || event.shiftKey || before) return;
      if (event.target instanceof Node && !event.target.contains(scope) && !scope.parentElement?.contains(event.target)) return;
      if (event.key === buttons[0].key) {
        if (pointer) pingAtPoint(pointer.x, pointer.y);
        ping = false;
      } else if (visible && !isModalOpen()) {
        const choice = buttons.find((b) => b.tool !== "ping" && b.key === event.key.toUpperCase());
        if (choice && enabled) select(choice.tool);
        else return;
      } else return;
    }
    event.preventDefault();
  }

  function cancelPing(event: KeyboardEvent) {
    if (ping && event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      event.stopImmediatePropagation();
      release();
    }
  }

  function suspend() {
    cancel();
    clearSuppression();
    pointer = null;
  }

  $effect(() => {
    if (!canPing) {
      untrack(cancel);
      clearSuppression();
    } else {
      void sequence;
      void enabled;
      untrack(cancel);
    }
  });
  $effect(() => {
    const host = scope?.parentElement;
    if (!host) return;
    host.toggleAttribute("data-ping-armed", ping);
    return () => host.removeAttribute("data-ping-armed");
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
  onblur={suspend} onpagehide={suspend} />
<svelte:document onkeydown={key} onvisibilitychange={() => { if (document.hidden) suspend(); }} />

{#snippet marks()}
  <div class="map-ink" data-inking={enabled && tools.tool ? "" : undefined} bind:this={layer} class:working={enabled && (tools.tool === "pen" || tools.tool === "eraser")} class:erase={eraser}
    aria-hidden="true"
    onpointerdown={down} onpointerup={end} onpointercancel={end} onlostpointercapture={end}>
    {#if enabled && surface}
      <MapInk {session} {palette} {surface} {eraser} />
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
  <nav class:sequence class:inspection={!visible} bind:this={rail} aria-label="Table talk" onmousedown={keepFocus} {@attach guide?.mark("tools")} {@attach feedback("TableTalk", () => ({ tool: active }))}>
    {#each enabled ? buttons : [buttons[0]] as item (item.tool)}
      {@const clearing = item.tool === "eraser" && active === "eraser"}
      {@const label = clearing ? "Clear my marks and pings" : item.label}
      <button type="button" data-tool={item.tool} aria-label={label} aria-keyshortcuts={clearing ? undefined : item.key}
        aria-pressed={active === item.tool} disabled={item.tool === "eraser" && !tools.canErase}
        onclick={() => clickTool(item.tool)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={item.path} /></svg>
      </button>
      <span aria-hidden="true">{label}{#if !clearing} <kbd>{item.key}</kbd>{/if}</span>
    {/each}
    {#if enabled}
      <button type="button" aria-label="Undo last mark" disabled={!canUndo} onclick={undoMark}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3" /></svg>
      </button>
      <span aria-hidden="true">Undo mark</span>
    {/if}
    <SoundControl rail onopen={cancel} />
    {#if soundscape.speakingContact}
      {@const take = soundscape.speakingContact}
      <div class="speaker" role="status">
        <img src={contactPhoto(take.contact)} alt="" />
        <div><strong>{assetLabel(take.contact)}</strong>{contacts[take.contact].lines[take.reaction]}</div>
      </div>
    {:else if soundscape.speakingTeam}
      {@const take = soundscape.speakingTeam}
      <div class="speaker" role="status">
        <InlineSymbol id={`van-${take.team}`} size="lg" {palette} />
        <div><strong>{teams[take.team].name}</strong>{teams[take.team].lines[take.reaction]}</div>
      </div>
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
  .speaker {
    position: absolute; top: calc(100% + var(--space-2)); left: 0; pointer-events: none;
    display: flex; align-items: center; gap: var(--space-2); width: 19rem; padding: var(--space-2);
    font-size: var(--font-size-label); background: var(--surface-chrome); box-shadow: var(--shadow-slip);
  }
  .speaker img { width: 3rem; height: 3rem; object-fit: cover; }
  .speaker strong { display: block; color: var(--signal-attention); }
  nav.sequence { --tool-width: 2.75rem; }
  :global(.campaign:has(> .cover :is([data-lobby-menu], .paperwork))) nav.sequence:not(.inspection) { top: var(--space-16); }
  :global(.campaign:has(> .cover :is([data-lobby-menu], .paperwork)):has(> .attendance)) nav.sequence:not(.inspection) { top: 7rem; }
  .scope:has(:global(section.aim)) + .signals nav.inspection { display: none; }
  nav:not(.sequence) { --tool-width: 2rem; }
  :global([data-ping-armed]), :global([data-ping-armed] *) { cursor: crosshair; }
  :global([data-ping-armed] nav[aria-label="Table talk"] button:enabled) { cursor: pointer; }
  .map-ink { position: absolute; inset: 0; pointer-events: none; isolation: isolate; }
  .working { pointer-events: auto; touch-action: none; cursor: crosshair; }
  .erase { cursor: none; }
  nav {
    position: absolute; top: var(--space-2); left: 3.625rem; z-index: var(--z-hud); display: flex;
    background: var(--surface-chrome); box-shadow: var(--shadow-slip); color: var(--surface-manila);
  }
  nav.sequence { top: var(--space-3); left: var(--space-3); z-index: var(--z-menu); }
  nav.inspection { top: var(--space-2); left: var(--space-2); z-index: var(--z-ping); }
  @media (prefers-reduced-motion: no-preference) {
    nav { transition: top var(--duration-standard) var(--ease-mechanical), left var(--duration-standard) var(--ease-mechanical); }
  }
  button { display: grid; place-items: center; width: var(--tool-width); height: 2.5rem; position: relative; cursor: pointer; }
  button ~ button { border-left: 1px solid var(--border-strong); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:enabled:not([aria-pressed="true"]):hover { color: var(--signal-attention); }
  button[aria-pressed="true"] { background: var(--surface-saffron); color: var(--ink-paper); }
  button[aria-pressed="true"] svg { stroke-width: 2.5; }
  svg { width: 1.25rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  span { display: none; position: absolute; top: 100%; left: 0; white-space: nowrap; padding: var(--space-1) var(--space-2); font-size: var(--font-size-label); background: var(--ink-paper); color: var(--surface-manila); pointer-events: none; }
  button:hover + span { display: block; }
  kbd { color: var(--signal-attention); margin-left: var(--space-1); }
</style>
