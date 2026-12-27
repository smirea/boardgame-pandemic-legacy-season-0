<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { chooseAnchorSide } from "@stefan.inc/boardgame-engine";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import { miniatures, type MiniatureId } from "#lib/pieces/inventory.ts";
  import { mechanicIndex, type MechanicId } from "#lib/tutorial/mechanics.ts";
  import { CITY_POS, CITY_RIM, cityLabel, labelOffset } from "#lib/board/mapData.ts";
  import { remToPx } from "#lib/design/tokens.ts";
  import { cityContext, cityFacts, type PublicCities } from "#lib/board/cityInfo.ts";
  import type { HoverCardFact } from "#lib/cards/tally.ts";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { BoardSatellite } from "./board.ts";
  import type { Clearances } from "./framing.ts";
  import { PUCK_DROP, SHEET_SCALE } from "./layout.ts";
  import type { Table } from "./table.svelte.ts";

  let { table, cities, satellites, legalCities, cityOnly, cityHint, cityTelemetry, mapStickers, ringLeft, desk, panels }: {
    table: Table;
    cities?: PublicCities;
    satellites?: readonly BoardSatellite[];
    legalCities?: ReadonlySet<CityId>;
    cityOnly: boolean;
    cityHint?: (city: CityId) => string | undefined;
    cityTelemetry?: (city: CityId) => readonly HoverCardFact[];
    ringLeft?: boolean;
    mapStickers?: MapStickerState;
    desk: HTMLElement | null;
    panels?: Clearances;
  } = $props();

  const mechanics: Partial<Record<MiniatureId, MechanicId>> = {
    agent: "agents", surveillance: "surveillance", safehouse: "safehouse", temporary: "safehouse",
    cube: "disease", satellite: "satellite", incident: "incident", outbreak: "disease",
    "van-allied": "teams", "van-neutral": "teams", "van-soviet": "teams",
  };
  let width = $state(0);
  let height = $state(0);
  let fallbackFrame = $state.raw<{ right: number; top: number; bottom: number } | null>(null);
  const piece = $derived(table.hoveredPiece);
  const city = $derived(piece?.city ?? table.hovered);
  const explanation = $derived(piece?.id === "pursuit"
    ? "Spreads one connection on Escalation. An active team clears it."
    : piece && mechanicIndex.find(entry => entry.id === mechanics[piece.id])?.summary);

  // Measure rail bounds only when `panels` clearances aren't supplied (e.g. standalone debug routes).
  $effect(() => {
    if (panels || !desk) {
      fallbackFrame = null;
      return;
    }
    const measure = () => {
      const bounds = desk.getBoundingClientRect();
      const frame = desk.closest(".table");
      const rail = (name: string) => frame?.querySelector(":scope > ." + name)?.getBoundingClientRect();
      const docked = desk.closest(".campaign")?.querySelector<HTMLElement>(":scope > .cover.docked")?.getBoundingClientRect();
      fallbackFrame = {
        right: Math.min(bounds.right, rail("right")?.left ?? bounds.right, docked?.left ?? bounds.right) - bounds.left,
        top: Math.max(bounds.top, rail("top")?.bottom ?? bounds.top) - bounds.top,
        bottom: Math.min(bounds.bottom, rail("bottom")?.top ?? bounds.bottom) - bounds.top,
      };
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(desk);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  });

  const place = $derived.by(() => {
    const surface = table.surface;
    // The slip would cover the arrival. It returns once every pawn is standing.
    if (!surface || !desk || (!city && !piece) || table.activeSeats.some(seat => table.pawnTraveling(seat))) return;
    const { toScreen } = surface;
    const point = piece?.position();
    const anchor = city ? toScreen(CITY_POS[city]) : point!;
    const label = city && cityLabel(city, mapStickers?.[city]);
    const gap = remToPx(0.5);
    const left = gap;
    const right = (panels ? Math.min(surface.width, panels.right) : (fallbackFrame?.right ?? surface.width)) - gap;
    const top = (panels ? Math.max(0, panels.top) : (fallbackFrame?.top ?? 0)) + gap;
    const bottom = (panels ? Math.min(surface.height, panels.bottom) : (fallbackFrame?.bottom ?? surface.height)) - gap;
    const boxW = width || remToPx(20);
    const boxH = height || remToPx(5);
    const rim = city ? toScreen({ ...CITY_POS[city], x: CITY_POS[city].x + CITY_RIM }).x - anchor.x : 0;
    const clearance = remToPx(1.5);
    const fan = city && table.standBounds?.city === city ? table.standBounds : undefined;
    const start = fan && toScreen({ x: fan.west, y: fan.north });
    const end = fan && toScreen({ x: fan.east, y: CITY_POS[city!].y + PUCK_DROP / SHEET_SCALE + CITY_RIM });
    const west = Math.min(start?.x ?? Infinity, anchor.x - rim, label ? toScreen({ ...label, x: label.x - label.halfW }).x : anchor.x, point ? point.x - clearance : Infinity);
    const east = Math.max(end?.x ?? -Infinity, anchor.x + rim, label ? toScreen({ ...label, x: label.x + label.halfW }).x : anchor.x, point ? point.x + clearance : -Infinity);
    const north = Math.min(start?.y ?? Infinity, anchor.y - rim, label ? toScreen({ ...label, y: label.y - label.halfH }).y : anchor.y, point ? point.y - clearance : Infinity);
    const south = Math.max(end?.y ?? -Infinity, anchor.y + rim, label ? toScreen({ ...label, y: label.y + label.halfH }).y : anchor.y, point ? point.y + clearance : -Infinity);
    const side = chooseAnchorSide({ x: anchor.x - left, y: anchor.y - top }, { width: right - left, height: bottom - top }, {
      marginX: boxW + gap + Math.max(east - anchor.x, anchor.x - west),
      marginY: boxH + gap + Math.max(south - anchor.y, anchor.y - north),
      avoid: { y: city ? labelOffset(city) : 0 },
      oppositeOfLeft: ringLeft,
    });
    const x = side.left ? west - gap - boxW : east + gap;
    // A companion ring can force the slip toward an edge. Clear the whole plate vertically in that case.
    const beside = x >= left && x + boxW <= right;
    const y = side.up
      ? (beside ? anchor.y + gap : north - gap) - boxH
      : (beside ? anchor.y - gap : south + gap);
    return {
      x: Math.max(left, Math.min(right - boxW, x)),
      y: Math.max(top, Math.min(bottom - boxH, y)),
    };
  });
</script>

{#if place}
  <div bind:offsetWidth={width} bind:offsetHeight={height} class={['place', { paired: ringLeft !== undefined, unmeasured: !width || !height }]} {@attach feedback("CityAim", () => ({ city, piece: piece?.id }))} style:transform={`translate3d(${place.x}px, ${place.y}px, 0)`}>
    {#if piece}
      <div class="piece"><strong>{miniatures[piece.id].label}{piece.region ? " · " + pack.regionNames[piece.region] : ""}</strong>{explanation ? " · " + explanation : ""}</div>
    {/if}
    {#if city}
      {const target = $derived(pack.cityById[city])}
      {const marked = $derived(legalCities?.has(city))}
      {const hint = $derived(cityHint?.(city) ?? (marked ? "Marked" : cityOnly ? "Unavailable" : ""))}
      {const facts = $derived(cities ? cityFacts(cities[city], satellites?.some(s => s.region === target.region)) : [])}
      {const cardFacts = $derived(cityTelemetry?.(city) ?? [])}
      <div class="title"><CityBadge {city} size="lg" />
        {[target.name, cityContext(city), hint].filter(Boolean).join(" · ")}
      </div>
      {#if facts.length}
        <div class="facts">
          {#each facts as fact (fact.icon)}
            <span><InlineSymbol id={fact.icon} />{fact.text}</span>
          {/each}
        </div>
      {/if}
      {#if cardFacts.length}
        <div class="facts cards">
          {#each cardFacts as fact (fact.key)}
            <span class={{ warn: fact.warn }}>{#if fact.icon}<InlineSymbol id={fact.icon} />{/if}{fact.text}</span>
          {/each}
        </div>
      {/if}
    {/if}
  </div>
{/if}

<style>
  .place {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    z-index: var(--z-bar);
    width: max-content;
    max-width: 23rem;
    padding: var(--space-1) var(--space-2);
    border-radius: 4px;
    color: var(--surface-map-margin);
    background: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    font-size: var(--font-size-body);
    font-weight: 600;
    line-height: 1.2;
  }
  .place.paired { max-width: 15rem; }
  .place.unmeasured { visibility: hidden; }
  .piece { font-size: var(--font-size-label); font-weight: 500; margin-block: var(--space-1); }
  .piece strong { color: var(--signal-attention); text-transform: capitalize; }
  .title { display: flex; align-items: center; gap: var(--space-1); }
  .facts { display: flex; gap: var(--space-1) var(--space-3); flex-wrap: wrap; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; margin-block: var(--space-1); }
  .facts span { display: flex; gap: var(--space-1); align-items: center; min-width: 0; }
  .cards { margin-top: 0; padding-top: var(--space-0-5); border-top: 1px solid color-mix(in srgb, var(--surface-map-margin) 25%, transparent); font-weight: 500; }
  .cards .warn { color: var(--signal-attention); font-weight: 700; }
</style>
