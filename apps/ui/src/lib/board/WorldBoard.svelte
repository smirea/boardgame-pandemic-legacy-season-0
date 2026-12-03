<script lang="ts">
  import { pack } from "@repo/game";
  import type { CityId, InfiltrationSiteId, OptionItem, PlayerView, SeatId } from "@repo/game";
  import type { CursorTool, DrawingLayer, MapPingView, Point2D } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { SketchOverlay2D } from "@stefan.inc/boardgame-engine/svelte";
  import RegionPatternDefs from "#lib/cards/RegionPatternDefs.svelte";
  import SymbolIcon from "#lib/cards/SymbolIcon.svelte";
  import { AFFILIATION_TOKENS, REGION_TOKENS, SEAT_TOKENS, cssVar } from "#lib/design/tokens.ts";
  import { hoverTip } from "#lib/session/hover.svelte";
  import {
    BOARD_EDGES,
    BOARD_H,
    BOARD_W,
    CITY_POS,
    REGION_LABELS,
    SATELLITE_ANCHORS,
    WORLD_LAND_PATH,
    canonicalEdgeKey,
  } from "./mapData";

  type Props = {
    view: PlayerView;
    seatColors: Record<SeatId, keyof typeof SEAT_TOKENS>;
    highlightedCities: ReadonlySet<CityId>;
    selectedCity: CityId | null;
    cityActions: readonly OptionItem[];
    tool: CursorTool | null;
    drawings: readonly DrawingLayer[];
    mapPings: readonly MapPingView[];
    onSelectCity: (city: CityId) => void;
    onClearCity: () => void;
    onExecuteOption: (opt: OptionItem) => void;
    onOpenInfiltration?: (site: InfiltrationSiteId) => void;
    onDrawStart?: (pt: Point2D) => void;
    onDrawMove?: (pt: Point2D) => void;
    onDrawEnd?: () => void;
    onEraseStart?: (pt: Point2D, radius: number) => void;
    onEraseMove?: (pt: Point2D, radius: number) => void;
    onEraseEnd?: () => void;
    onPointerBoard?: (pt: Point2D | null) => void;
    onCancelTool?: () => void;
  };

  let {
    view,
    seatColors,
    highlightedCities,
    selectedCity,
    cityActions,
    tool,
    drawings,
    mapPings,
    onSelectCity,
    onClearCity,
    onExecuteOption,
    onOpenInfiltration,
    onDrawStart,
    onDrawMove,
    onDrawEnd,
    onEraseStart,
    onEraseMove,
    onEraseEnd,
    onPointerBoard,
    onCancelTool,
  }: Props = $props();

  let container = $state<HTMLDivElement>();
  let mapSvg = $state<SVGSVGElement>();
  let zoom = $state(1);
  let pan = $state({ x: 0, y: 0 });
  let panning = $state(false);
  let drawingActive = $state(false);
  let erasingActive = $state(false);
  let eraserPoint = $state<Point2D | null>(null);
  let lastClient: { x: number; y: number } | null = null;
  let panOrigin = { x: 0, y: 0, px: 0, py: 0 };

  const eraserRadius = $derived(Math.round(28 / Math.max(0.85, zoom)));

  export function resetView() {
    zoom = 1;
    pan = { x: 0, y: 0 };
  }

  export function panBy(dx: number, dy: number) {
    pan = { x: pan.x + dx, y: pan.y + dy };
  }

  export function pointerToBoard(client?: { x: number; y: number } | null): Point2D | null {
    const target = client ?? lastClient;
    if (!target || !mapSvg) return null;
    const ctm = mapSvg.getScreenCTM();
    if (ctm) {
      const pt = mapSvg.createSVGPoint();
      pt.x = target.x;
      pt.y = target.y;
      const mapped = pt.matrixTransform(ctm.inverse());
      if (mapped.x >= 0 && mapped.x <= BOARD_W && mapped.y >= 0 && mapped.y <= BOARD_H) {
        return { x: mapped.x, y: mapped.y };
      }
      return null;
    }
    const rect = mapSvg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((target.x - rect.left) / rect.width) * BOARD_W,
      y: ((target.y - rect.top) / rect.height) * BOARD_H,
    };
  }

  const game = $derived(view.game);

  const checkpointKeys = $derived.by(() => {
    const set = new Set<string>();
    if (!game) return set;
    for (const [a, b] of game.checkpoints) {
      set.add(canonicalEdgeKey(a, b));
    }
    return set;
  });

  const targetCitiesSet = $derived.by(() => {
    const known = new Set<CityId>();
    const trial = new Set<CityId>();
    if (!game) return { known, trial };
    for (const obj of game.objectives) {
      if (obj.status !== "active") continue;
      if (obj.targetCities) for (const c of obj.targetCities) known.add(c);
      if (obj.targetRevealed && obj.revealedTargetCity) known.add(obj.revealedTargetCity);
      for (const tc of obj.trialCities) trial.add(tc);
    }
    return { known, trial };
  });

  const siteByCity = $derived.by(() => {
    const map = new Map<CityId, InfiltrationSiteId>();
    if (!game) return map;
    for (const siteId of Object.keys(game.infiltrationSites) as InfiltrationSiteId[]) {
      const def = pack.sites[siteId];
      if (def) map.set(def.city, siteId);
    }
    return map;
  });

  const pawnsByCity = $derived.by(() => {
    const map = new Map<CityId, SeatId[]>();
    if (!game) return map;
    for (const seat of game.seats) {
      const p = game.players[seat];
      if (!p || p.infiltration) continue;
      const list = map.get(p.location) ?? [];
      list.push(seat);
      map.set(p.location, list);
    }
    return map;
  });

  const teamsByCity = $derived.by(() => {
    const map = new Map<CityId, { id: string; affiliation: "allied" | "neutral" | "soviet" }[]>();
    if (!game) return map;
    for (const team of game.teams) {
      if (!team.city) continue;
      const list = map.get(team.city) ?? [];
      list.push({ id: team.id, affiliation: team.affiliation });
      map.set(team.city, list);
    }
    return map;
  });

  const activeSeatLocation = $derived(
    game && !game.players[game.active]?.infiltration ? game.players[game.active]?.location ?? null : null,
  );

  function onWheel(event: WheelEvent) {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.12 : 0.89;
    const next = Math.min(2.6, Math.max(0.85, zoom * factor));
    zoom = next;
    if (next <= 1.01) {
      pan = { x: pan.x * 0.6, y: pan.y * 0.6 };
    }
  }

  function onPointerDown(event: PointerEvent) {
    lastClient = { x: event.clientX, y: event.clientY };
    if (event.button === 2) {
      onCancelTool?.();
      return;
    }
    if (event.button !== 0) return;
    if (tool === "pen" || tool === "eraser") {
      const pt = pointerToBoard(lastClient);
      if (!pt) return;
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      if (tool === "pen") {
        drawingActive = true;
        onDrawStart?.(pt);
      } else {
        erasingActive = true;
        eraserPoint = pt;
        onEraseStart?.(pt, eraserRadius);
      }
      return;
    }
    if ((event.target as HTMLElement)?.closest("[data-city-hit], .city-popover")) return;
    panning = true;
    panOrigin = { x: event.clientX, y: event.clientY, px: pan.x, py: pan.y };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    lastClient = { x: event.clientX, y: event.clientY };
    const pt = pointerToBoard(lastClient);
    onPointerBoard?.(pt);
    eraserPoint = tool === "eraser" ? pt : null;

    if (tool === "pen" && drawingActive && pt) {
      onDrawMove?.(pt);
      return;
    }
    if (tool === "eraser" && erasingActive && pt) {
      onEraseMove?.(pt, eraserRadius);
      return;
    }
    if (!panning) return;
    pan = {
      x: panOrigin.px + (event.clientX - panOrigin.x),
      y: panOrigin.py + (event.clientY - panOrigin.y),
    };
  }

  function onPointerUp(event: PointerEvent) {
    if (drawingActive) {
      drawingActive = false;
      onDrawEnd?.();
      return;
    }
    if (erasingActive) {
      erasingActive = false;
      onEraseEnd?.();
      return;
    }
    if (panning) {
      const moved = Math.hypot(event.clientX - panOrigin.x, event.clientY - panOrigin.y);
      panning = false;
      if (moved < 5) onClearCity();
    }
  }

  function onPointerLeave() {
    lastClient = null;
    eraserPoint = null;
    onPointerBoard?.(null);
    if (drawingActive) {
      drawingActive = false;
      onDrawEnd?.();
    }
    if (erasingActive) {
      erasingActive = false;
      onEraseEnd?.();
    }
  }

  function onContextMenu(event: MouseEvent) {
    event.preventDefault();
    onCancelTool?.();
  }

  function hoverCity(cityId: CityId, event: PointerEvent) {
    const def = pack.cityById[cityId];
    const live = game?.cities[cityId];
    const meta: {
      label: string;
      value: string;
      tone?: "neutral" | "espionage" | "medusa" | "attention" | "positive";
    }[] = [
      { label: "Affiliation", value: AFFILIATION_TOKENS[def.affiliation].label },
      { label: "Keypad", value: `#${def.keypad}`, tone: "attention" },
    ];
    if (live) {
      meta.push({
        label: "Agents",
        value: `${live.agents} / 3`,
        tone: live.agents >= 3 ? "espionage" : "neutral",
      });
      if (live.effectiveSurveillance > 0) {
        meta.push({
          label: "Surveillance",
          value: live.safehouse ? `${live.effectiveSurveillance} (Shielded)` : String(live.effectiveSurveillance),
          tone: live.safehouse ? "positive" : "espionage",
        });
      }
      if (live.diseaseCubes > 0 || live.exposedIntensity !== null) {
        meta.push({
          label: "MEDUSA",
          value: `${live.diseaseCubes} cube${live.diseaseCubes === 1 ? "" : "s"}${live.contaminated ? " · Contaminated" : ""}`,
          tone: "medusa",
        });
      }
      if (live.safehouse) {
        meta.push({
          label: "Safehouse",
          value: live.permanentSafehouse ? "Permanent" : "Active",
          tone: "positive",
        });
      }
      if (live.controlCenter) {
        meta.push({ label: "Control Center", value: live.bugged ? "Bugged" : "Soviet Active", tone: "espionage" });
      }
      if (live.pursuit) {
        meta.push({ label: "Pursuit", value: "Target sighted here", tone: "attention" });
      }
    }
    hoverTip.show(
      {
        title: def.name,
        subtitle: `${def.country} · ${REGION_TOKENS[def.region].label}`,
        body: `Incident (${def.incidentTitle}): ${def.incidentText}`,
        meta,
      },
      event,
    );
  }

  const eraserPreview = $derived(
    tool === "eraser" && eraserPoint ? { x: eraserPoint.x, y: eraserPoint.y, radius: eraserRadius } : null,
  );
  const showSketchLayer = $derived(
    drawings.length > 0 || mapPings.length > 0 || eraserPreview !== null,
  );

  const selectedPos = $derived(selectedCity ? CITY_POS[selectedCity] : null);
</script>

<div
  class="board-viewport"
  class:is-panning={panning}
  class:is-drawing={tool === "pen"}
  class:is-erasing={tool === "eraser"}
  data-board
  bind:this={container}
  {@attach feedback("World Map", () => ({
    zoom: Number(zoom.toFixed(2)),
    selectedCity,
    tool,
    strokeCount: drawings.reduce((sum, layer) => sum + layer.strokes.length, 0),
  }))}
  onwheel={onWheel}
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onpointerleave={onPointerLeave}
  oncontextmenu={onContextMenu}
  ondblclick={resetView}
>
  <div
    class="board-plane"
    style:transform={`translate(${pan.x}px, ${pan.y}px) scale(${zoom})`}
  >
    <svg
      bind:this={mapSvg}
      class="map-svg"
      viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Pandemic Legacy Season 0 World Map"
    >
      <defs>
        <RegionPatternDefs prefix="map" />
        <filter id="tile-shadow" x="-15%" y="-15%" width="135%" height="145%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-opacity="0.38" />
        </filter>
        <linearGradient id="crease-v" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stop-color="var(--ink-paper)" stop-opacity="0" />
          <stop offset="48%" stop-color="var(--ink-paper)" stop-opacity="0.16" />
          <stop offset="52%" stop-color="var(--surface-map-margin)" stop-opacity="0.38" />
          <stop offset="100%" stop-color="var(--surface-map-margin)" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="crease-h" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="var(--ink-paper)" stop-opacity="0" />
          <stop offset="48%" stop-color="var(--ink-paper)" stop-opacity="0.16" />
          <stop offset="52%" stop-color="var(--surface-map-margin)" stop-opacity="0.36" />
          <stop offset="100%" stop-color="var(--surface-map-margin)" stop-opacity="0" />
        </linearGradient>
      </defs>

      <!-- Tactile folded paper ocean & outer margin -->
      <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="var(--surface-map-ocean)" />
      <rect
        x="10"
        y="10"
        width={BOARD_W - 20}
        height={BOARD_H - 20}
        fill="none"
        stroke="var(--surface-map-margin)"
        stroke-width="2"
        opacity="0.55"
      />

      <!-- Subtle geographic graticule -->
      <g class="graticule" stroke="var(--line-map-crease)" stroke-width="0.7" opacity="0.4">
        {#each [200, 400, 600, 800, 1000, 1200, 1400] as gx}
          <line x1={gx} y1="16" x2={gx} y2={BOARD_H - 16} />
        {/each}
        {#each [180, 340, 500, 660, 820] as gy}
          <line x1="16" y1={gy} x2={BOARD_W - 16} y2={gy} />
        {/each}
      </g>

      <!-- World landmasses -->
      {#if WORLD_LAND_PATH}
        <path
          d={WORLD_LAND_PATH}
          fill="var(--surface-map-land)"
          stroke="var(--surface-map-margin)"
          stroke-width="1.2"
          opacity="0.92"
        />
      {/if}

      <!-- Vintage 1962 Region Watermarks -->
      {#each Object.entries(REGION_LABELS) as [regionId, lbl] (regionId)}
        <text
          x={lbl.x}
          y={lbl.y}
          class="region-watermark"
          text-anchor="middle"
        >
          {#each lbl.lines as line, idx}
            <tspan x={lbl.x} dy={idx === 0 ? 0 : 28}>{line}</tspan>
          {/each}
        </text>
      {/each}

      <!-- 3x2 Folded Paper Map Crease Seams -->
      <rect x={BOARD_W / 3 - 5} y="0" width="10" height={BOARD_H} fill="url(#crease-v)" pointer-events="none" />
      <rect x={(BOARD_W * 2) / 3 - 5} y="0" width="10" height={BOARD_H} fill="url(#crease-v)" pointer-events="none" />
      <rect x="0" y={BOARD_H / 2 - 5} width={BOARD_W} height="10" fill="url(#crease-h)" pointer-events="none" />

      <!-- City Connections (Dual-Tone Vintage Print Routes + Trans-Pacific Wraps) -->
      <g class="routes">
        {#each BOARD_EDGES as edge (edge.key)}
          {@const pA = CITY_POS[edge.a]}
          {@const pB = CITY_POS[edge.b]}
          {@const isCk = checkpointKeys.has(edge.key)}
          {@const isPursuitRoute =
            Boolean(game?.cities[edge.a]?.pursuit) || Boolean(game?.cities[edge.b]?.pursuit)}
          {#if edge.wrap}
            {@const west = pA.x < pB.x ? { id: edge.a, p: pA } : { id: edge.b, p: pB }}
            {@const east = pA.x < pB.x ? { id: edge.b, p: pB } : { id: edge.a, p: pA }}
            <line
              x1={west.p.x}
              y1={west.p.y}
              x2="12"
              y2={west.p.y + (east.p.y - west.p.y) * 0.12}
              class="route-outer"
              class:pursuit={isPursuitRoute}
            />
            <line
              x1={west.p.x}
              y1={west.p.y}
              x2="12"
              y2={west.p.y + (east.p.y - west.p.y) * 0.12}
              class="route-inner"
            />
            <text x="16" y={west.p.y - 6} class="wrap-tag">&lt; {pack.cityById[east.id].name.toUpperCase()}</text>

            <line
              x1={east.p.x}
              y1={east.p.y}
              x2={BOARD_W - 12}
              y2={east.p.y + (west.p.y - east.p.y) * 0.12}
              class="route-outer"
              class:pursuit={isPursuitRoute}
            />
            <line
              x1={east.p.x}
              y1={east.p.y}
              x2={BOARD_W - 12}
              y2={east.p.y + (west.p.y - east.p.y) * 0.12}
              class="route-inner"
            />
            <text x={BOARD_W - 16} y={east.p.y - 6} text-anchor="end" class="wrap-tag">
              {pack.cityById[west.id].name.toUpperCase()} &gt;
            </text>
          {:else}
            <line
              x1={pA.x}
              y1={pA.y}
              x2={pB.x}
              y2={pB.y}
              class="route-outer"
              class:pursuit={isPursuitRoute}
            />
            <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} class="route-inner" />
            {#if isCk}
              {@const mx = (pA.x + pB.x) / 2}
              {@const my = (pA.y + pB.y) / 2}
              <g transform={`translate(${mx - 10}, ${my - 8})`}>
                <rect width="20" height="14" rx="2" fill="var(--signal-warning)" stroke="var(--ink-paper)" stroke-width="1.5" />
                <line x1="4" y1="0" x2="8" y2="14" stroke="var(--ink-paper)" stroke-width="2" />
                <line x1="11" y1="0" x2="15" y2="14" stroke="var(--ink-paper)" stroke-width="2" />
              </g>
            {/if}
          {/if}
        {/each}
      </g>

      <!-- Regional Satellites Overhead -->
      {#if game && game.satellites.length > 0}
        {#each game.satellites as satRegion (satRegion)}
          {@const anchor = SATELLITE_ANCHORS[satRegion]}
          <g transform={`translate(${anchor.x}, ${anchor.y})`} class="satellite-marker" data-ambient-animation>
            <circle r="24" fill="none" stroke="var(--signal-espionage)" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.7" />
            <circle r="13" fill="var(--surface-panel-solid)" stroke="var(--signal-espionage)" stroke-width="1.6" />
            <text y="4" text-anchor="middle" class="sat-label">SAT</text>
          </g>
        {/each}
      {/if}

      <!-- 48 Patterned City Tiles & Board Pieces -->
      {#each pack.cities as city (city.id)}
        {@const pos = CITY_POS[city.id]}
        {@const live = game?.cities[city.id]}
        {@const regionToken = REGION_TOKENS[city.region]}
        {@const affToken = AFFILIATION_TOKENS[city.affiliation]}
        {@const isHighlighted = highlightedCities.has(city.id)}
        {@const isSelected = selectedCity === city.id}
        {@const isActiveSeatHere = activeSeatLocation === city.id}
        {@const isPrimedAgent = (live?.agents ?? 0) >= 3}
        {@const isPrimedDisease = (live?.diseaseCubes ?? 0) >= 3}
        {@const cityPawns = pawnsByCity.get(city.id) ?? []}
        {@const cityTeams = teamsByCity.get(city.id) ?? []}
        {@const siteId = siteByCity.get(city.id) ?? null}
        {@const isTarget = targetCitiesSet.known.has(city.id)}
        {@const isTrial = targetCitiesSet.trial.has(city.id)}

        <g
          transform={`translate(${pos.x}, ${pos.y})`}
          class="city-node"
          class:highlighted={isHighlighted}
          class:selected={isSelected}
          data-city-hit={city.id}
          role="button"
          tabindex="0"
          aria-label={city.name}
          {@attach feedback(`City: ${city.name}`, () => ({
            id: city.id,
            region: city.region,
            affiliation: city.affiliation,
            agents: live?.agents ?? 0,
            surveillance: live?.effectiveSurveillance ?? city.startingSurveillance,
            diseaseCubes: live?.diseaseCubes ?? 0,
            safehouse: Boolean(live?.safehouse),
          }))}
          onclick={(e) => {
            e.stopPropagation();
            if (!tool) onSelectCity(city.id);
          }}
          onkeydown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectCity(city.id);
            }
          }}
          onpointerenter={(e) => hoverCity(city.id, e)}
          onpointermove={(e) => hoverTip.move(e)}
          onpointerleave={() => hoverTip.hide()}
        >
          <!-- Focus-gated crisis halo for primed 3-stack cities -->
          {#if isPrimedAgent}
            <rect
              x="-42"
              y="-31"
              width="84"
              height="62"
              rx="10"
              class="tension-halo espionage-halo"
              data-ambient-animation
            />
          {/if}
          {#if isPrimedDisease}
            <rect
              x="-44"
              y="-33"
              width="88"
              height="66"
              rx="11"
              class="tension-halo medusa-halo"
              data-ambient-animation
            />
          {/if}

          <!-- Unified Interactive Attention Reticle -->
          {#if isHighlighted || isSelected}
            <rect
              x="-40"
              y="-29"
              width="80"
              height="58"
              rx="8"
              class="attention-reticle"
              class:is-selected={isSelected}
              data-ambient-animation
            />
          {/if}

          <!-- Patterned City Tile matching 1962 printed board -->
          <rect
            x="-34"
            y="-23"
            width="68"
            height="46"
            rx="6"
            fill={`url(#map-${regionToken.patternId})`}
            stroke={isActiveSeatHere ? "var(--signal-attention)" : "var(--ink-paper)"}
            stroke-width={isActiveSeatHere ? 2.4 : 1.5}
            filter="url(#tile-shadow)"
          />

          <!-- 3 Agent / Surveillance Slots inside tile -->
          {#each [0, 1, 2] as slotIdx}
            {@const sx = -20 + slotIdx * 20}
            {@const hasAgent = (live?.agents ?? 0) > slotIdx}
            {@const hasSurv = (live?.effectiveSurveillance ?? city.startingSurveillance) > slotIdx}
            <circle
              cx={sx}
              cy="4"
              r="7.4"
              fill="var(--surface-manila)"
              fill-opacity="0.88"
              stroke="var(--ink-paper)"
              stroke-width="0.9"
            />
            {#if hasSurv && !hasAgent}
              <ellipse
                cx={sx}
                cy="4"
                rx="5.2"
                ry="3.2"
                fill="none"
                stroke="var(--signal-espionage)"
                stroke-width="1.3"
                opacity={live?.safehouse ? 0.32 : 0.95}
              />
              <circle
                cx={sx}
                cy="4"
                r="1.9"
                fill="var(--signal-espionage)"
                opacity={live?.safehouse ? 0.32 : 0.95}
              />
            {/if}
            {#if hasAgent}
              <!-- Iconic red fedora Soviet Agent piece -->
              <path
                d={`M${sx - 5.8} 6.2 C${sx - 5} 0.4, ${sx - 2.5} -1.4, ${sx} -1.4 C${sx + 2.5} -1.4, ${sx + 5} 0.4, ${sx + 5.8} 6.2 Z`}
                fill="var(--signal-espionage)"
                stroke="var(--ink-paper)"
                stroke-width="0.9"
              />
              <ellipse cx={sx} cy="6.4" rx="7.2" ry="1.9" fill="var(--signal-espionage-deep)" stroke="var(--ink-paper)" stroke-width="0.8" />
            {/if}
          {/each}

          <!-- Affiliation Medallion (top-left, overlapping corner like physical tile) -->
          <g transform="translate(-31, -21)">
            <circle r="10.5" fill="var(--affiliation-medallion)" stroke={cssVar(affToken.colorToken)} stroke-width="1.4" />
            {#if city.affiliation === "allied"}
              <path
                d="M0 -6.4 L1.8 -1.8 L6.4 0 L1.8 1.8 L0 6.4 L-1.8 1.8 L-6.4 0 L-1.8 -1.8 Z"
                fill={cssVar(affToken.colorToken)}
              />
            {:else if city.affiliation === "neutral"}
              <circle r="5.2" fill="none" stroke={cssVar(affToken.colorToken)} stroke-width="1.3" />
              <ellipse rx="2.5" ry="5.2" fill="none" stroke={cssVar(affToken.colorToken)} stroke-width="1.1" />
              <line x1="-5.2" y1="0" x2="5.2" y2="0" stroke={cssVar(affToken.colorToken)} stroke-width="1.1" />
            {:else}
              <path
                d="M0.4 -4.8 A4.8 4.8 0 1 1 -4.1 2.4 L-2.6 1.6 A3.3 3.3 0 1 0 0.5 -3.3 Z"
                fill={cssVar(affToken.colorToken)}
              />
              <line x1="-3.4" y1="-1.5" x2="3.4" y2="4.4" stroke={cssVar(affToken.colorToken)} stroke-width="1.8" />
            {/if}
          </g>

          <!-- Safehouse badge (top-right) -->
          {#if live?.safehouse || (!game && city.printedSafehouse)}
            <g transform="translate(29, -22)">
              <rect x="-9" y="-9" width="18" height="18" rx="3" fill="var(--surface-manila)" stroke="var(--ink-paper)" stroke-width="1.3" />
              <path d="M-6 0 L0 -6 L6 0 V6 H-6 Z" fill={live?.permanentSafehouse ? "var(--signal-positive)" : "var(--ink-paper)"} />
              <rect x="-2" y="1" width="4" height="5" fill="var(--surface-manila)" />
            </g>
          {/if}

          <!-- Soviet Control Center badge -->
          {#if live?.controlCenter}
            <g transform="translate(41, -8)">
              <polygon points="0,-8 7,-4 7,4 0,8 -7,4 -7,-4" fill="var(--affiliation-soviet)" stroke="var(--ink-paper)" stroke-width="1.2" />
              {#if live.bugged}
                <circle r="3" fill="var(--signal-positive)" />
              {:else}
                <circle r="2.5" fill="var(--ink-paper)" />
              {/if}
            </g>
          {/if}

          <!-- MEDUSA Disease Cubes (left flank of city tile) -->
          {#if (live?.diseaseCubes ?? 0) > 0}
            <g transform="translate(-43, 0)">
              {#each Array.from({ length: Math.min(live!.diseaseCubes, 4) }) as _, cIdx}
                <rect
                  x="-6"
                  y={-12 + cIdx * 10}
                  width="11"
                  height="9"
                  rx="1.5"
                  fill="var(--signal-medusa)"
                  stroke="var(--ink-paper)"
                  stroke-width="1.1"
                />
              {/each}
            </g>
          {/if}

          <!-- Exposed / Contaminated indicator -->
          {#if live?.contaminated || (live?.exposedIntensity !== null && live?.exposedIntensity !== undefined)}
            <g transform="translate(33, 8)">
              <circle
                r="9.2"
                fill={live.contaminated ? "var(--signal-medusa)" : "var(--surface-chrome)"}
                stroke="var(--signal-medusa)"
                stroke-width="1.6"
              />
              <text y="3.5" text-anchor="middle" class="mini-badge" fill={live.contaminated ? "var(--ink-paper)" : "var(--signal-medusa)"}>
                {live.contaminated ? "C" : `E${live.exposedIntensity}`}
              </text>
            </g>
          {/if}

          <!-- Objective Target / Trial / Pursuit pins (top edge) -->
          {#if isTarget || isTrial || live?.pursuit}
            <g transform="translate(0, -29)">
              <rect
                x="-19"
                y="-8"
                width="38"
                height="13"
                rx="2"
                fill={live?.pursuit ? "var(--signal-espionage)" : isTrial ? "var(--signal-medusa)" : "var(--signal-attention)"}
                stroke="var(--ink-paper)"
                stroke-width="1"
              />
              <text y="1.5" text-anchor="middle" class="pin-text">
                {live?.pursuit ? "PURSUIT" : isTrial ? "TRIAL" : "TARGET"}
              </text>
            </g>
          {/if}

          <!-- Infiltration Site Entry Chip -->
          {#if siteId}
            <g
              transform="translate(0, 35)"
              class="infil-chip"
              onclick={(e) => {
                e.stopPropagation();
                onOpenInfiltration?.(siteId);
              }}
            >
              <rect x="-32" y="-7" width="64" height="14" rx="2" fill="var(--surface-blueprint)" stroke="var(--ink-blueprint)" stroke-width="1.1" />
              <text y="3" text-anchor="middle" class="infil-text">COMPOUND</text>
            </g>
          {/if}

          <!-- Incident / Outbreak markers -->
          {#if (live?.incidents ?? 0) > 0 || (live?.outbreaks ?? 0) > 0}
            <g transform="translate(-32, 18)">
              <polygon points="0,-8 8,6 -8,6" fill="var(--signal-espionage)" stroke="var(--ink-primary)" stroke-width="1" />
              <text y="4" text-anchor="middle" class="mini-badge" fill="var(--ink-primary)">
                {(live?.incidents ?? 0) + (live?.outbreaks ?? 0)}
              </text>
            </g>
          {/if}

          <!-- City Name Ribbon -->
          <rect
            x="-36"
            y="14"
            width="72"
            height="14"
            rx="2"
            fill="var(--surface-chrome)"
            stroke="var(--ink-paper)"
            stroke-width="0.9"
          />
          <text y="24" text-anchor="middle" class="city-name">{city.name.toUpperCase()}</text>

          <!-- Active Team Vans parked beside the city -->
          {#if cityTeams.length > 0}
            <g transform="translate(40, 14)">
              {#each cityTeams as team, tIdx (team.id)}
                <g transform={`translate(${tIdx * 13}, 0)`}>
                  <rect
                    x="-7"
                    y="-5"
                    width="14"
                    height="9"
                    rx="2"
                    fill={cssVar(AFFILIATION_TOKENS[team.affiliation].colorToken)}
                    stroke="var(--ink-paper)"
                    stroke-width="1.1"
                  />
                  <circle cx="-3.5" cy="4.8" r="1.8" fill="var(--ink-paper)" />
                  <circle cx="3.5" cy="4.8" r="1.8" fill="var(--ink-paper)" />
                </g>
              {/each}
            </g>
          {/if}

          <!-- Player Pawns standing in city -->
          {#if cityPawns.length > 0}
            <g transform={`translate(${-(cityPawns.length - 1) * 9}, -16)`}>
              {#each cityPawns as seat, pIdx (seat)}
                {@const pColor = seatColors[seat] ?? "black"}
                {@const sToken = SEAT_TOKENS[pColor]}
                {@const isActive = game?.active === seat}
                <g transform={`translate(${pIdx * 18}, 0)`} class="pawn-figure" class:is-active={isActive}>
                  {#if isActive}
                    <circle cy="-3" r="11" fill="none" stroke="var(--signal-attention)" stroke-width="1.8" data-ambient-animation />
                  {/if}
                  <path
                    d="M-6 7 L-3.5 -5 Q0 -8.5 3.5 -5 L6 7 Z"
                    fill={cssVar(sToken.colorToken)}
                    stroke={sToken.rimToken ? cssVar(sToken.rimToken) : "var(--ink-paper)"}
                    stroke-width="1.4"
                  />
                  <circle
                    cy="-9"
                    r="4.2"
                    fill={cssVar(sToken.colorToken)}
                    stroke={sToken.rimToken ? cssVar(sToken.rimToken) : "var(--ink-paper)"}
                    stroke-width="1.4"
                  />
                </g>
              {/each}
            </g>
          {/if}
        </g>
      {/each}
    </svg>

    <!-- Persisted Player Map Drawings, Map Pings & Live Eraser Preview (boardgame-engine SketchOverlay2D) -->
    {#if showSketchLayer}
      <div class="sketch-layer">
        <SketchOverlay2D
          viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
          {drawings}
          pings={mapPings}
          {eraserPreview}
          strokeWidth={4}
          outlineWidth={6.5}
        />
      </div>
    {/if}

    <!-- Anchored City Quick-Action Popover -->
    {#if selectedCity && selectedPos && cityActions.length > 0}
      {@const cityDef = pack.cityById[selectedCity]}
      {@const leftPct = (selectedPos.x / BOARD_W) * 100}
      {@const topPct = (selectedPos.y / BOARD_H) * 100}
      <div
        class="city-popover"
        class:flip-left={leftPct > 72}
        class:flip-up={topPct > 68}
        data-no-board-ping
        style:left={`${leftPct}%`}
        style:top={`${topPct}%`}
        role="menu"
        aria-label={`Actions in ${cityDef.name}`}
        {@attach feedback(`City Actions: ${cityDef.name}`, () => ({
          city: cityDef.id,
          actions: cityActions.map((o) => o.label),
        }))}
      >
        <header class="pop-head">
          <SymbolIcon kind={cityDef.affiliation} size={16} />
          <strong>{cityDef.name}</strong>
          <button type="button" class="pop-close" onclick={onClearCity} aria-label="Close city menu">×</button>
        </header>
        <div class="pop-actions">
          {#each cityActions.slice(0, 8) as opt (opt.key)}
            <button
              type="button"
              class="pop-action-btn"
              onclick={() => {
                onExecuteOption(opt);
                onClearCity();
              }}
            >
              {opt.label}
            </button>
          {/each}
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
  .board-viewport {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--surface-desk);
    cursor: grab;
    user-select: none;
  }

  .board-viewport.is-panning {
    cursor: grabbing;
  }

  .board-viewport.is-drawing {
    cursor: crosshair;
  }

  .board-viewport.is-erasing {
    cursor: cell;
  }

  .board-plane {
    position: relative;
    width: 100%;
    height: 100%;
    transform-origin: center center;
    will-change: transform;
  }

  .map-svg {
    width: 100%;
    height: 100%;
    display: block;
  }

  .sketch-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: var(--z-draw);
  }

  .region-watermark {
    font-family: var(--font-display);
    font-size: 27px;
    font-weight: 800;
    letter-spacing: 0.14em;
    fill: var(--ink-paper);
    opacity: 0.22;
    pointer-events: none;
  }

  .route-outer {
    stroke: var(--ink-paper);
    stroke-width: 3.4;
    stroke-linecap: round;
    opacity: 0.85;
  }

  .route-outer.pursuit {
    stroke: var(--signal-espionage);
    stroke-width: 5;
  }

  .route-inner {
    stroke: var(--surface-map-margin);
    stroke-width: 1.4;
    stroke-linecap: round;
    opacity: 0.9;
  }

  .wrap-tag {
    font-family: var(--font-typewriter);
    font-size: 10px;
    font-weight: 700;
    fill: var(--ink-paper);
    opacity: 0.85;
  }

  .city-node {
    cursor: pointer;
    outline: none;
  }

  .city-name {
    font-family: var(--font-display);
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.04em;
    fill: var(--ink-primary);
    pointer-events: none;
  }

  .mini-badge {
    font-family: var(--font-typewriter);
    font-size: 9px;
    font-weight: 700;
    pointer-events: none;
  }

  .pin-text {
    font-family: var(--font-typewriter);
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.06em;
    fill: var(--ink-paper);
    pointer-events: none;
  }

  .infil-chip {
    cursor: pointer;
  }

  .infil-text {
    font-family: var(--font-typewriter);
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.08em;
    fill: var(--ink-blueprint);
    pointer-events: none;
  }

  .sat-label {
    font-family: var(--font-typewriter);
    font-size: 9px;
    font-weight: 700;
    fill: var(--signal-espionage);
  }

  .attention-reticle {
    fill: none;
    stroke: var(--signal-attention);
    stroke-width: 2.8;
    stroke-dasharray: 7 4;
    animation: reticle-pulse 1.8s ease-in-out infinite;
  }

  .attention-reticle.is-selected {
    stroke-dasharray: none;
    stroke-width: 3.4;
    animation: none;
  }

  .tension-halo {
    fill: none;
    stroke-width: 2.6;
    animation: tension-throb 2.2s ease-in-out infinite;
  }

  .espionage-halo {
    stroke: var(--signal-espionage);
  }

  .medusa-halo {
    stroke: var(--signal-medusa);
  }

  .satellite-marker {
    animation: sat-drift 4.5s ease-in-out infinite;
  }

  @keyframes reticle-pulse {
    0%,
    100% {
      opacity: 0.95;
    }
    50% {
      opacity: 0.48;
    }
  }

  @keyframes tension-throb {
    0%,
    100% {
      opacity: 0.85;
    }
    50% {
      opacity: 0.25;
    }
  }

  @keyframes sat-drift {
    0%,
    100% {
      opacity: 0.92;
    }
    50% {
      opacity: 0.55;
    }
  }

  .city-popover {
    position: absolute;
    z-index: var(--z-ring);
    transform: translate(1.6rem, -50%);
    min-width: 14rem;
    max-width: 20rem;
    padding: 0.55rem;
    background: var(--surface-panel);
    color: var(--ink-primary);
    border: 1px solid var(--signal-attention);
    box-shadow: var(--shadow-lifted);
    backdrop-filter: blur(8px);
  }

  .city-popover.flip-left {
    transform: translate(calc(-100% - 1.6rem), -50%);
  }

  .city-popover.flip-up {
    transform: translate(1.6rem, -100%);
  }

  .city-popover.flip-left.flip-up {
    transform: translate(calc(-100% - 1.6rem), -100%);
  }

  .pop-head {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    border-bottom: 1px solid var(--border-subtle);
    padding-bottom: 0.35rem;
    margin-bottom: 0.4rem;
  }

  .pop-head strong {
    font-family: var(--font-display);
    font-size: 1rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .pop-close {
    margin-left: auto;
    border: 0;
    background: transparent;
    color: var(--ink-muted);
    font-size: 1.1rem;
    line-height: 1;
    cursor: pointer;
  }

  .pop-actions {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .pop-action-btn {
    padding: 0.38rem 0.55rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-size: 0.78rem;
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .pop-action-btn:hover {
    border-color: var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 16%, var(--surface-chrome));
  }
</style>
