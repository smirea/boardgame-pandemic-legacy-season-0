<script lang="ts">
  import { cityMarks, type BoardRiskSpotlight } from "./citySignals.ts";
  import CityBeacon from "./CityBeacon.svelte";
  import { SEATS } from "./layout.ts";
  import type { MapView } from "./mapView.svelte.ts";
  import type { Clearances } from "./framing.ts";
  import type { SupplyGroup } from "./supplyShelf.ts";
  import type { BoardCityPieces, BoardSatellite } from "./board.ts";
  import type { CityId, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { Canvas } from "@threlte/core";
  import { onMount } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { BasicShadowMap, NeutralToneMapping, PCFShadowMap, WebGLRenderer } from "three";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import type { PublicCities } from "#lib/board/cityInfo.ts";
  import type { HoverCardFact } from "#lib/cards/tally.ts";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import { prewarmMaterials } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { CITY_POS, CITY_RIM } from "#lib/board/mapData.ts";
  import CityAim from "./CityAim.svelte";
  import AimLight from "./AimLight.svelte";
  import HeatLight from "./HeatLight.svelte";
  import DeskScene from "./DeskScene.svelte";
  import type { DeskModels } from "./models.ts";
  import type { Palette } from "./palette.ts";
  import type { CityPick } from "./parts/BoardPieces.svelte";
  import type { ExplosionSpec } from "./parts/ExplosionBurst.svelte";
  import type { Table } from "./table.svelte.ts";

  type Props = {
    table: Table;
    navigation?: MapView;
    showReset?: boolean;
    panels?: Clearances;
    palette: Palette;
    models: DeskModels;
    mapBase: HTMLImageElement;
    /** `auto` moves the smoke and steam only while this window is focused and visible, and never under reduced motion. */
    ambient: "auto" | "on" | "off";
    onambient?: (moving: boolean) => void;
    shelf?: readonly SupplyGroup[];
    boardPieces?: readonly BoardCityPieces[];
    satellites?: readonly BoardSatellite[];
    inspectionSatellites?: readonly BoardSatellite[];
    checkpoints?: readonly [CityId, CityId][];
    mapStickers?: MapStickerState;
    cities?: PublicCities;
    cityHint?: (city: CityId) => string | undefined;
    ringLeft?: boolean;
    cityTelemetry?: (city: CityId) => readonly HoverCardFact[];
    cityOnly?: boolean;
    legalCities?: ReadonlySet<CityId>;
    /** Where the piece being aimed stands. Its roads light up with the cities they reach. */
    routesFrom?: CityId;
    riskSpotlights?: readonly BoardRiskSpotlight[];
    explosions?: readonly ExplosionSpec[];
    visibleSeats?: readonly PassportColor[];
    highlightedSeat?: PassportColor | null;
    showGameBox?: boolean;
    openedBoxesCount?: number;
    oncityclick?: CityPick;
    oncityhover?: (city: CityId | null, screenPos: { x: number; y: number } | null) => void;
    onpawnclick?: (seat: PassportColor) => void;
    ondeckclick?: () => void;
    onmonth?: (month: number) => void;
    onthreat?: () => void;
    ongameboxclick?: () => void;
    clockSec?: number;
    cameraShake?: readonly [number, number, number];
    preserveDrawingBuffer?: boolean;
    onready?: (handle: { renderNow: () => void }) => void;
  };
  let {
    table,
    navigation,
    showReset = true,
    panels,
    palette,
    models,
    mapBase,
    ambient,
    onambient,
    shelf,
    boardPieces,
    satellites,
    inspectionSatellites,
    checkpoints,
    mapStickers,
    cities,
    cityHint,
    cityTelemetry,
    ringLeft,
    cityOnly = false,
    legalCities,
    routesFrom,
    riskSpotlights,
    explosions,
    visibleSeats,
    highlightedSeat = null,
    showGameBox,
    openedBoxesCount,
    oncityclick,
    oncityhover,
    onpawnclick,
    ondeckclick,
    onmonth,
    onthreat,
    ongameboxclick,
    clockSec,
    cameraShake,
    preserveDrawingBuffer = false,
    onready,
  }: Props = $props();

  const marks = $derived(cityMarks(boardPieces ?? [], legalCities, riskSpotlights ?? [], table.overlay.poses.ring!));
  const heat = $derived(riskSpotlights?.filter(spot => spot.kind !== "card" && spot.kind !== "target") ?? []);
  const selectCity: CityPick = (city, ...piece) => {
    if (oncityclick) oncityclick(city, ...piece);
    else table.clickCity(city);
  };

  let hot = $state(false);
  let attended = $state(false);
  let hoverCallout = $state<{ seat: PassportColor; x: number; y: number } | null>(null);
  let deskEl = $state<HTMLElement | null>(null);
  let calloutEl = $state<HTMLElement | null>(null);
  let deskBox = $state.raw({ left: 0, top: 0, vw: 1440, vh: 900 });

  $effect(() => {
    const el = deskEl;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      deskBox = { left: rect.left, top: rect.top, vw: window.innerWidth, vh: window.innerHeight };
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  });

  const clampedCallout = $derived.by(() => {
    if (!hoverCallout) return null;
    const { left, top, vw, vh } = deskBox;
    const rawX = left + hoverCallout.x;
    const rawY = top + hoverCallout.y;
    const padX = remToPx(6);
    const padTop = remToPx(4.5);
    const padBottom = remToPx(1);
    const x = Math.max(padX, Math.min(vw - padX, rawX));
    const y = Math.max(padTop, Math.min(vh - padBottom, rawY));
    const arrowShift = Math.max(-remToPx(3), Math.min(remToPx(3), rawX - x));
    return { seat: hoverCallout.seat, x, y, arrowShift, identity: agentRoster[hoverCallout.seat] };
  });

  $effect(() => {
    const el = calloutEl;
    if (!el) return;
    if (clampedCallout) {
      if (!el.matches(":popover-open")) {
        try {
          el.showPopover();
        } catch {
          // Ignore when detached mid-transition
        }
      }
    } else if (el.matches(":popover-open")) {
      try {
        el.hidePopover();
      } catch {
        // Ignore when detached
      }
    }
  });
  onMount(() => {
    const look = () => (attended = document.hasFocus() && !document.hidden && !prefersReducedMotion());
    look();
    window.addEventListener("focus", look);
    window.addEventListener("blur", look);
    document.addEventListener("visibilitychange", look);
    const stopPrewarm = prewarmMaterials(palette);
    return () => {
      stopPrewarm();
      window.removeEventListener("focus", look);
      window.removeEventListener("blur", look);
      document.removeEventListener("visibilitychange", look);
    };
  });
  let software = $state(false);
  const touchDisplay = new MediaQuery("(pointer: coarse)");
  const moving = $derived(ambient === "on" || (ambient === "auto" && attended && !software));
  $effect(() => onambient?.(moving));

  const createRenderer = (canvas: HTMLCanvasElement) => {
    const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer });
    const gl = renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    // On a CPU rasterizer, redrawing the desk for smoke can queue seconds of work ahead of a move.
    software = !!info && /swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
    return renderer;
  };
</script>

<div
  class={['desk', { hot: hot || table.hovered !== null }]}
  bind:this={deskEl}
  {@attach feedback("Desk", () => ({
    at: table.at,
    inHand: table.inHand,
    held: table.held,
    hovered: table.hovered,
    threatSlot: table.threatSlot,
    crossedMonths: table.crossedMonths,
  }))}
>
  <!-- On the unfolded Duo, Safari's filtered shadows darken the entire map. -->
  <Canvas dpr={touchDisplay.current ? [1, 2] : undefined} toneMapping={NeutralToneMapping}
    shadows={software || touchDisplay.current ? BasicShadowMap : PCFShadowMap} {createRenderer}>
    <!-- Svelte's marker nodes for the scene are far cheaper to add and remove inside an element than straight under the canvas. -->
    <div hidden>
      <DeskScene
        {table}
        {navigation}
        {panels}
        {palette}
        {models}
        {mapBase}
        ambient={moving}
        onhot={(next) => (hot = next)}
        onhovercallout={(next) => (hoverCallout = next)}
        {shelf}
        {boardPieces}
        {satellites}
        {checkpoints}
        {mapStickers}
        {legalCities}
        {explosions}
        {visibleSeats}
        {highlightedSeat}
        {showGameBox}
        {openedBoxesCount}
        oncityclick={selectCity}
        {oncityhover}
        {onpawnclick}
        {ondeckclick} {onmonth} {onthreat}
        {ongameboxclick}
        {clockSec}
        {cameraShake}
        {onready}
      />
    </div>
  </Canvas>
  {#if showReset && navigation?.away}
    <button type="button" data-map-reset aria-keyshortcuts="R" data-ping="hud:fit" onclick={navigation.reset}
      style:top={pxToRem((panels?.top ?? 0) + remToPx(0.5))}>Reset view · R</button>
  {/if}
  {#if table.surface}
    {const surface = $derived(table.surface)}
    {const fan = $derived(table.standBounds)}
    {#if legalCities?.size}
      <AimLight {surface} cities={legalCities} from={routesFrom} stand={fan} hovered={table.hovered} reduced={table.reduced} />
    {/if}
    {#if heat.length}<HeatLight {surface} spots={heat} reduced={table.reduced} />{/if}
    {#each marks as [city, mark] (city)}
      {const base = $derived(CITY_POS[city])}
      {const covered = $derived(Boolean(mark.signal !== "resolved" && fan && fan.city !== city &&
        base.x + CITY_RIM > fan.west && base.x - CITY_RIM < fan.east &&
        base.y + CITY_RIM > fan.north && base.y - CITY_RIM < fan.south))}
      {const drop = $derived(table.puckDrop[city] ?? 0)}
      {const occupied = $derived(Boolean(mark.signal !== "resolved" && !drop && fan?.city !== city && (visibleSeats ?? SEATS).some(seat => !table.pawnTraveling(seat) && table.at[seat] === city)))}
      <CityBeacon {city} {...mark} {surface} reduced={table.reduced} {drop} {covered} {occupied} />
    {/each}
  {/if}
  <CityAim {table} {panels} {mapStickers} {ringLeft} {cities} {cityHint} {cityTelemetry} satellites={inspectionSatellites ?? satellites} {cityOnly} {legalCities} desk={deskEl} />

  <div
    bind:this={calloutEl}
    popover="manual"
    class="standee-callout"
    role="status"
    aria-live="polite"
    style:transform={clampedCallout ? `translate3d(${clampedCallout.x}px, ${clampedCallout.y}px, 0) translate(-50%, calc(-100% - 0.875rem))` : undefined}
    style:--arrow-shift={clampedCallout ? pxToRem(clampedCallout.arrowShift) : "0"}
    style:--seat-col={clampedCallout
      ? clampedCallout.seat === "white"
        ? "var(--seat-white-rim)"
        : clampedCallout.seat === "black"
          ? "var(--seat-black-rim)"
          : `var(--seat-${clampedCallout.seat})`
      : "var(--seat-black-rim)"}
  >
    {#if clampedCallout}
      <InlineSymbol id={clampedCallout.identity.affiliation} size="lg" />
      <span class="callout-name">{clampedCallout.identity.surname}</span>
    {/if}
  </div>
</div>

<style>
  .desk {
    position: relative;
    width: 100%;
    height: 100%;
    background: var(--surface-desk-wood-grain);
  }

  [data-map-reset] {
    position: absolute;
    left: var(--space-3);
    z-index: var(--z-hud);
    background: var(--surface-chrome);
    color: var(--surface-manila);
    font-size: var(--font-size-label);
    padding: var(--space-1) var(--space-2);
    box-shadow: var(--shadow-slip);
  }
  [data-map-reset]:hover { color: var(--signal-attention); }

  .desk.hot {
    cursor: pointer;
  }

  .standee-callout {
    position: fixed;
    inset: 0 auto auto 0;
    margin: 0;
    overflow: visible;
    pointer-events: none;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-2-5) var(--space-1) var(--space-2);
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    border: 2.5px solid var(--seat-col);
    outline: 1px solid color-mix(in srgb, var(--ink-passport-foil) 65%, transparent);
    outline-offset: -4px;
    border-radius: 5px;
    box-shadow: var(--shadow-lifted);
    white-space: nowrap;
  }

  .standee-callout:not(:popover-open) {
    display: none;
  }

  .standee-callout::after {
    content: "";
    position: absolute;
    left: calc(50% + var(--arrow-shift, 0rem));
    top: 100%;
    transform: translateX(-50%);
    border-width: 6px 6px 0 6px;
    border-style: solid;
    border-color: var(--seat-col) transparent transparent transparent;
  }

  .callout-name {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.08em;
    line-height: 1;
    text-transform: uppercase;
  }
</style>
