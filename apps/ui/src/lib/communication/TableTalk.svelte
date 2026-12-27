<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { assetLabel, contacts } from "#lib/audio/contacts.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { teams } from "#lib/audio/teams.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { contactPhoto } from "#lib/passports/prints.ts";
  import type { Point2D } from "@stefan.inc/boardgame-engine";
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

  let { session, palette, surface, hidden, onreset, onmenu, seatStatus, children, writing = true }: {
    children?: Snippet<[Snippet]>;
    session: SessionView;
    palette: Palette;
    surface: Table["surface"];
    hidden: boolean;
    onreset?: () => void;
    onmenu?: (event: MouseEvent & { currentTarget: HTMLButtonElement }) => void;
    /** Someone is away or asking for a seat. The menu button says so. */
    seatStatus?: string | null;
    writing?: boolean;
  } = $props();

  const guide = getGuide();
  const online = $derived(session.mode !== "solo");
  let covered = $state(false);
  const canPing = $derived(!covered && !session.readOnly && (!online || tableConnected(session)));
  let raised = $state(false);
  const visible = $derived(!hidden && !raised && canPing);
  const enabled = $derived(visible && !!surface && writing);
  let layer: HTMLDivElement;
  let layerRect: { left: number; top: number; width: number; height: number } | null = null;
  let scope: HTMLDivElement;
  let rail = $state<HTMLElement>();
  let pinging = $state(false);
  let point = $state.raw<Point2D | null>(null);
  let pointer: { x: number; y: number } | null = null;
  let capture: number | null = null;
  const own = $derived(session.sketch.drawings[session.player]);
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
  const canErase = $derived(enabled && tools.hasOwnDrawings);
  const radius = 16;
  const eraser = $derived(point && surface && tools.tool === "eraser" ? { ...surface.toScreen(point), radius } : null);

  function locateClient(clientX: number, clientY: number) {
    if (!surface || !layer) return null;
    const rect = layerRect ?? layer.getBoundingClientRect();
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

  function indicate(next: Point2D | null) {
    if (!next && !point) return;
    point = next;
    tools.pointer(next);
  }

  function mark(p: Point2D, start: boolean) {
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
    if (capture === null) return;
    if (layer.hasPointerCapture(capture)) layer.releasePointerCapture(capture);
    capture = null;
    tools.drawEnd();
    tools.eraseEnd();
    session.sketch.flush();
  }

  function release() {
    pinging = false;
    finish();
    tools.letGo();
    tools.dropEraser();
  }

  function cancel() {
    release();
    indicate(null);
  }

  // The rail leaves focus on the table. The mixer it opens is a descendant and needs its own sliders.
  function keepFocus(event: MouseEvent) {
    if (!(event.target instanceof Element && event.target.closest("[popover]"))) event.preventDefault();
  }

  function select(tool: "pen" | "eraser") {
    const togglingOff = tools.tool === tool;
    release();
    if (togglingOff) return;
    if (tool === "pen") tools.holdPen();
    else tools.toggleEraser();
  }

  function togglePing() {
    const activate = !pinging;
    cancel();
    pinging = activate;
  }

  // An armed ping owns the next tap, including taps on a live card or a story control.
  $effect(() => {
    if (!pinging) return;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    window.addEventListener("pointerdown", event => {
      if (event.target instanceof Node && rail?.contains(event.target)) return;
      event.stopImmediatePropagation();
    }, options);
    window.addEventListener("click", event => {
      if (!event.detail || (event.target instanceof Node && rail?.contains(event.target))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      pinging = false;
      pingAtPoint(event.clientX, event.clientY);
    }, options);
    return () => controller.abort();
  });

  function down(event: PointerEvent) {
    if (!enabled || !tools.tool || event.button !== 0 || !event.isPrimary || capture !== null) return;
    const p = locate(event);
    if (!p) return;
    event.preventDefault();
    indicate(p);
    capture = event.pointerId;
    layer.setPointerCapture(capture);
    mark(p, true);
  }

  function move(event: PointerEvent) {
    if (!event.isPrimary) return;
    pointer = { x: event.clientX, y: event.clientY };
    if (!enabled || (capture !== null && capture !== event.pointerId)) return;
    // In solo mode without an active ink tool, skip per-move board ray-projection; Tab pings read `pointer` on demand.
    if (!online && !tools.tool && capture === null) {
      if (point) indicate(null);
      return;
    }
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
    if (event.key === "Escape" && (pinging || tools.tool || capture !== null)) {
      release();
    } else if (isTyping(event)) return;
    else {
      if (event.repeat || event.shiftKey || capture !== null) return;
      if (event.target instanceof Node && !event.target.contains(scope) && !scope.parentElement?.contains(event.target)) return;
      if (event.key === "Tab") {
        if (pointer) pingAtPoint(pointer.x, pointer.y);
      } else if (enabled && !isModalOpen()) {
        const key = event.key.toUpperCase();
        if (key === "F") select("pen");
        else if (key === "E" && canErase) select("eraser");
        else return;
      } else return;
    }
    event.preventDefault();
  }

  function suspend() {
    cancel();
    pointer = null;
  }

  $effect(() => {
    void canPing;
    void enabled;
    untrack(cancel);
  });
  onMount(() => {
    const check = () => covered = !!scope.closest("[inert]");
    const observer = new MutationObserver(check);
    for (let el = scope.parentElement; el; el = el.parentElement) observer.observe(el, { attributeFilter: ["inert"] });
    check();
    const syncLayer = () => {
      if (!layer) return;
      const r = layer.getBoundingClientRect();
      layerRect = { left: r.left, top: r.top, width: r.width, height: r.height };
    };
    const ro = new ResizeObserver(syncLayer);
    if (layer) ro.observe(layer);
    window.addEventListener("resize", syncLayer, { passive: true });
    syncLayer();
    return () => {
      observer.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", syncLayer);
      suspend();
    };
  });
</script>

<svelte:window onpointermove={move} onpointerout={(e) => { if (!e.relatedTarget) { pointer = null; if (capture === null) indicate(null); } }}
  onblur={suspend} onpagehide={suspend} />
<svelte:document onkeydown={key} onvisibilitychange={() => { if (document.hidden) suspend(); }} />

{#snippet marks()}
  <div class={['map-ink', { working: enabled && (tools.tool === "pen" || tools.tool === "eraser"), erase: eraser }]} data-inking={enabled && tools.tool ? "" : undefined} bind:this={layer}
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
  <UiPings pings={uiPings} domOptions={PING_VIEW_OPTIONS}>
    {#snippet border(color, radius)}
      <Beacon preset="interfacePing" {color} shape="box" radius={radius.endsWith("%") ? 999 : parseFloat(radius)} />
    {/snippet}
  </UiPings>
{/if}
{#if onmenu || canPing}
  <nav bind:this={rail} aria-label="Table tools" onmousedown={keepFocus} {@attach guide?.mark("tools")} {@attach feedback("TableTalk", () => ({ tool: tools.tool }))}>
    {#if onmenu}
      <button type="button" class={['menu', { attention: !!seatStatus }]} data-table-menu data-seat-menu
        aria-label={seatStatus ? seatStatus + " · Table menu" : "Table menu"} onclick={onmenu}>☰{#if seatStatus}<span data-preview>{seatStatus}</span>{/if}</button>
    {/if}
    <SoundControl rail onopen={cancel} />
    {#if canErase}
      {const clearing = $derived(tools.tool === "eraser")}
      <button type="button" data-tool="eraser" aria-label={clearing ? "Clear my drawings" : "Erase mine"} aria-keyshortcuts={clearing ? undefined : "E"}
        aria-pressed={clearing} onclick={() => clearing ? tools.clear() : select("eraser")}>{clearing ? "Clear" : "Erase"}</button>
    {/if}
    {#if canPing}
      <button class="touch" type="button" data-tool="ping" aria-pressed={pinging} aria-keyshortcuts="Tab" onclick={togglePing}>Ping</button>
    {/if}
    {#if enabled}
      <button class="touch" type="button" data-tool="pen" aria-pressed={tools.tool === "pen"} aria-keyshortcuts="F"
        onclick={() => tools.tool ? cancel() : select("pen")}>{tools.tool ? "Done" : "Draw"}</button>
    {/if}
    {#if visible && onreset}
      <button type="button" data-map-reset aria-keyshortcuts="R" data-ping="hud:fit" onclick={() => { pinging = false; onreset?.(); }}>Reset view<span> · R</span></button>
    {/if}
    {#if soundscape.speakingContact}
      {const take = $derived(soundscape.speakingContact)}
      <div class="speaker" role="status">
        <img src={contactPhoto(take.contact)} alt="" />
        <div><strong>{assetLabel(take.contact)}</strong>{contacts[take.contact].lines[take.reaction]}</div>
      </div>
    {:else if soundscape.speakingTeam}
      {const take = $derived(soundscape.speakingTeam)}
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
  .map-ink { position: absolute; inset: 0; pointer-events: none; isolation: isolate; }
  .working { pointer-events: auto; touch-action: none; cursor: crosshair; }
  .erase { cursor: none; }
  /* The same corner on every screen, above whatever covers the table. */
  nav {
    position: absolute; top: var(--space-2); left: var(--space-3); z-index: var(--z-ping); display: flex;
    background: var(--surface-chrome); box-shadow: var(--shadow-slip); color: var(--surface-manila);
  }
  button {
    height: 2.5rem; width: auto; padding-inline: var(--space-2-5); white-space: nowrap;
    font-size: var(--font-size-label); cursor: pointer;
  }
  .menu { position: relative; width: var(--tool-width); padding: 0; font-size: var(--font-size-body); line-height: 1; }
  .menu.attention, .menu.attention:enabled:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  .menu span {
    position: absolute; top: 100%; left: 0; padding: var(--space-1) var(--space-2); background: inherit; box-shadow: var(--shadow-slip);
    font-size: var(--font-size-label); font-weight: 700; line-height: 1.25;
  }
  [data-map-reset], [data-tool="eraser"] { border-left: 1px solid var(--border-strong); }
  .touch { display: none; }
  @media (any-pointer: coarse) {
    /* Start a stroke on a deck or supply as well as on the map. The hand and rails still sit above it. */
    .working { z-index: var(--z-hud); }
    .touch { display: block; }
    button { min-width: var(--touch-target); height: var(--touch-target); }
    [data-map-reset] span { display: none; }
  }
  button:enabled:not([aria-pressed="true"]):hover { color: var(--signal-attention); }
  button[aria-pressed="true"] { background: var(--surface-saffron); color: var(--ink-paper); }
</style>
