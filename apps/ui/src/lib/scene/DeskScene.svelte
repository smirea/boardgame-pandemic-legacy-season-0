<script lang="ts">
  import type { MapView } from "./mapView.svelte.ts";
  import type { Clearances } from "./framing.ts";
  import type { SupplyGroup } from "./supplyShelf.ts";
  import type { BoardCityPieces, BoardSatellite } from "./board.ts";
  import { restWhenStill } from "@stefan.inc/boardgame-engine/threlte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { interactivity } from "@threlte/extras";
  import { getAbortSignal, onDestroy, onMount, untrack } from "svelte";
  import { Color, PMREMGenerator, RepeatWrapping, Vector3 } from "three";
  import type { CanvasTexture, Object3D, PerspectiveCamera, SpotLight } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
  import { pack } from "@repo/game";
  import type { CityId, PassportColor, RegionId } from "@repo/game";
  import { cityArt } from "#lib/cards/cityArt.ts";
  import { getEditions, getKeypads } from "#lib/cards/editions.ts";
  import { agentRoster, loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { cityAt, mapPrints, CITY_POS, CITY_RIM, SHEET_H, SHEET_W, type SheetPoint } from "#lib/board/mapData.ts";
  import {
    mapStickerKey,
    paintMap,
    type MapStickerState,
  } from "#lib/board/mapTexture.ts";
  import { paintCardBack, paintCityCard } from "#lib/cards/cityCard.ts";
  import { rootFontSizePx } from "#lib/design/tokens.ts";
  import { rehearsal } from "#lib/game/rehearsal.ts";
  import { frameBoard } from "./framing.ts";
  import { paintBlinds, paintWood } from "./art.ts";
  import { IGNORE_3D_BOUNDS, projectSheetRect, registerSceneFeedback, type Feedback3DTag, type ProjectedTarget } from "./feedback3d.ts";
  import {
    agentChannel,
    medusaChannel,
    satChannel,
    TRACKED_AGENT_CITIES,
    TRACKED_MEDUSA_CITIES,
    TRACKED_SAT_REGIONS,
  } from "./dread.ts";
  import { ASHTRAY, CAMERA, CAMPAIGN_MONTHS, CUP, DESK, SEATS, sharedStandSpot, standAnchor, standeeCrownOffset, THREAT_RATES, deskToSheet, foldHeight, sheetToDesk } from "./layout.ts";
  import type { DeskModels } from "./models.ts";
  import type { Palette } from "./palette.ts";
  import Ashtray from "./parts/Ashtray.svelte";
  import BoardPieces, {
    type CityPick,
    type BoardRiskSpotlight,
  } from "./parts/BoardPieces.svelte";
  import CardMesh from "./parts/CardMesh.svelte";
  import CoffeeCup from "./parts/CoffeeCup.svelte";
  import ExplosionBurst, { type ExplosionSpec } from "./parts/ExplosionBurst.svelte";
  import FoldedMap from "./parts/FoldedMap.svelte";
  import GameBox3D from "./parts/GameBox3D.svelte";
  import HoverRing from "./parts/HoverRing.svelte";
  import SupplyShelf from "./parts/SupplyShelf.svelte";
  import { createPieceKit } from "./parts/pieceKit.ts";
  import MonthTrack from "./parts/MonthTrack.svelte";
  import Pawn from "./parts/Pawn.svelte";
  import SharedStandBase from "./parts/SharedStandBase.svelte";
  import TensionRing from "./parts/TensionRing.svelte";
  import ThreatTrack from "./parts/ThreatTrack.svelte";
  import { CITY_DECK } from "./table.svelte.ts";
  import type { Table } from "./table.svelte.ts";
  import { captureOnRead, printed } from "./three.ts";
  import { paintMonthCross, paintMonthTile, paintThreatDisc } from "./tracks.ts";

  type Props = {
    table: Table;
    navigation?: MapView;
    panels?: Clearances;
    palette: Palette;
    models: DeskModels;
    mapBase: HTMLImageElement;
    /** Whether the smoke, the steam and the ember move. Off, an untouched desk draws nothing at all. */
    ambient: boolean;
    onhot: (hot: boolean) => void;
    onhovercallout?: (callout: { seat: PassportColor; x: number; y: number } | null) => void;
    shelf?: readonly SupplyGroup[];
    boardPieces?: readonly BoardCityPieces[];
    satellites?: readonly BoardSatellite[];
    checkpoints?: readonly [CityId, CityId][];
    mapStickers?: MapStickerState;
    legalCities?: ReadonlySet<CityId>;
    riskSpotlights?: readonly BoardRiskSpotlight[];
    explosions?: readonly ExplosionSpec[];
    visibleSeats?: readonly PassportColor[];
    highlightedSeat?: PassportColor | null;
    showGameBox?: boolean;
    openedBoxesCount?: number;
    oncityclick: CityPick;
    oncityhover?: (city: CityId | null, screenPos: { x: number; y: number } | null) => void;
    onpawnclick?: (seat: PassportColor) => void;
    ondeckclick?: () => void;
    onmonth?: (month: number) => void;
    onthreat?: () => void;
    ongameboxclick?: () => void;
    clockSec?: number;
    cameraShake?: readonly [number, number, number];
    onready?: (handle: { renderNow: () => void }) => void;
  };
  let {
    table,
    navigation,
    panels,
    palette,
    models,
    mapBase,
    ambient,
    onhot,
    onhovercallout,
    shelf = [],
    boardPieces = [],
    satellites = [],
    checkpoints = [],
    mapStickers,
    legalCities,
    riskSpotlights = [],
    explosions = [],
    visibleSeats,
    highlightedSeat = null,
    showGameBox = false,
    openedBoxesCount = 0,
    oncityclick: pickCity,
    oncityhover,
    onpawnclick,
    ondeckclick,
    onmonth,
    onthreat,
    ongameboxclick,
    clockSec,
    cameraShake = [0, 0, 0],
    onready,
  }: Props = $props();

  const MAP_RESOLUTION = 2.5;

  const { renderer, scene, camera, size, dpr } = useThrelte();
  onDestroy(restWhenStill(renderer));
  onDestroy(captureOnRead(renderer, scene, camera));
  onDestroy(
    registerSceneFeedback({
      renderer,
      scene,
      camera,
      extra: (activeCamera, width, height, targets) => {
        const piecesByCity = new Map(effectiveBoardPieces.map((entry) => [entry.city, entry]));
        const seatsByCity = new Map<string, PassportColor[]>();
        for (const seat of activeSeats) {
          const cityId = table.at[seat];
          const list = seatsByCity.get(cityId) ?? [];
          list.push(seat);
          seatsByCity.set(cityId, list);
        }
        const cityTargets: ProjectedTarget[] = [];
        const prints = mapPrints(mapStickers);
        for (const city of pack.cities) {
          const entry = piecesByCity.get(city.id);
          const sticker = mapStickers?.[city.id];
          const data = {
            painter: "paintCityMarker" satisfies keyof typeof import("#lib/board/mapTexture.ts"),
            id: city.id,
            name: city.name,
            region: city.region,
            affiliation: city.affiliation,
            surveillance: entry?.surveillance ?? 0,
            agents: entry?.agents ?? 0,
            cubes: entry?.cubes ?? 0,
            safehouse: entry?.safehouse ?? null,
            vans: entry?.vans ?? [],
            operatives: seatsByCity.get(city.id) ?? [],
            ...(sticker?.exposedIntensity != null ? { exposedIntensity: sticker.exposedIntensity } : {}),
            ...(sticker?.controlCenter ? { controlCenter: true, bugged: !!sticker.bugged } : {}),
          };
          function printTarget(part: string, { x, y }: SheetPoint, halfW: number, halfH: number) {
            const rect = projectSheetRect(x - halfW, y - halfH, x + halfW, y + halfH, activeCamera, width, height);
            if (rect) cityTargets.push({ name: `${part} · ${city.name}`, source: "src/lib/board/mapTexture.ts", ...rect, data });
          }
          // Labels can sit beyond another piece. A single enclosing box claims the intervening map.
          const at = CITY_POS[city.id];
          printTarget("City", at, CITY_RIM, CITY_RIM);
          const { label, exposed, center, tags, house, counter } = prints[city.id];
          printTarget("City label", label, label.halfW, label.halfH);
          if (exposed) printTarget("Exposed", exposed, exposed.halfW, exposed.halfH);
          if (center) printTarget("Control center", center, center.halfW, center.halfH);
          for (const tag of tags) printTarget(tag.label, tag, tag.halfW, tag.halfH);
          if (house) printTarget("Printed safehouse", house, house.halfW, house.halfH);
          if (counter) printTarget("Counter-surveillance", counter, counter.halfW, counter.halfH);
        }
        const mapNode = targets.find((node) => node.name === "FoldedMap");
        if (mapNode) {
          mapNode.children = [...(mapNode.children ?? []), ...cityTargets];
        } else {
          targets.push(...cityTargets);
        }
      },
    }),
  );
  // Destructure `invalidate` after `restWhenStill` wraps the scheduler so `moved()` wakes a sleeping renderer.
  const { invalidate } = useThrelte();
  function hasTarget(object: Object3D, flag: "traveling" | "boardTarget") {
    for (let node: Object3D | null = object; node; node = node.parent) {
      if (node.userData[flag]) return true;
    }
    return false;
  }

  interactivity({
    filter(hits) {
      const uv = hits.find(({ object }) => object.name === "FoldedMap")?.uv;
      const point = uv && { x: uv.x * SHEET_W, y: (1 - uv.y) * SHEET_H };
      const city = point && cityAt(point, 0, mapStickers);
      const onDisk = point && city &&
        Math.hypot(point.x - CITY_POS[city].x, point.y - CITY_POS[city].y) <= CITY_RIM;
      const target = city || hits.some(({ object }) => hasTarget(object, "boardTarget"));
      return hits.filter(({ object, uv }) => {
        if (target && hasTarget(object, "traveling")) return false;
        const { standeeCity, sharedStand, feedbackMask } = object.userData;
        if (!standeeCity) return true;
        return (!city || city === standeeCity || (sharedStand && !onDisk)) && feedbackMask(uv);
      });
    },
  });

  // svelte-ignore state_referenced_locally
  const stage = table.stage;
  const poses = stage.poses;

  // Nothing but the pieces casts a moving shadow, so the shadow maps are redrawn only on frames where a piece moved.
  renderer.shadowMap.autoUpdate = false;
  const moved = () => {
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  };
  untrack(() => { table.renderedFrames = () => renderer.info.render.frame; });
  stage.onwake = moved;
  onDestroy(() => {
    table.renderedFrames = undefined;
    stage.onwake = null;
    renderer.shadowMap.autoUpdate = true;
  });
  let wasMoving = false;
  useTask(
    (delta) => {
      if (clockSec !== undefined) return;
      const moving = table.tick(delta * 1000);
      if (moving || wasMoving) {
        // Fire one final shadow-map refresh on the settling tick so Z Undo / closing sequences never leave stale shadows.
        moved();
      }
      wasMoving = moving;
    },
    { autoInvalidate: false },
  );
  $effect(() => {
    void $size;
    void $dpr;
    moved();
  });

  // Painted once, when the desk is laid: static board, cards, and tracks.
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const kit = untrack(() => createPieceKit(palette, models, anisotropy));
  const print = (canvas: HTMLCanvasElement) => printed(canvas, anisotropy);

  const { wood, blinds, monthFaces, monthCross, threatDiscs } = (() => {
    const wood = print(paintWood(palette));
    wood.wrapS = wood.wrapT = RepeatWrapping;
    return {
      wood,
      blinds: print(paintBlinds()),
      monthFaces: CAMPAIGN_MONTHS.map((month) => print(paintMonthTile(palette, month.short, month.stars))),
      monthCross: print(paintMonthCross(palette)),
      threatDiscs: THREAT_RATES.map((rate, index) => print(paintThreatDisc(palette, rate, index, THREAT_RATES.length))),
    };
  })();

  const editions = getEditions();
  const keypads = getKeypads();
  let cardFaces = $state.raw<CanvasTexture[]>([]);
  let cardBack = $state.raw<CanvasTexture>();
  $effect(() => {
    if (ondeckclick) return;
    const edition = editions().player;
    const issued = keypads();
    const signal = getAbortSignal();
    const back = print(paintCardBack(palette, 2, edition));
    const faces: CanvasTexture[] = [];
    void Promise.all(CITY_DECK.map(city => loadImageAsset(cityArt(edition, city)))).then(images => {
      if (signal.aborted) return;
      images.forEach((image, i) => faces.push(print(paintCityCard(palette, image, CITY_DECK[i]!, undefined, 2, edition, issued))));
      cardBack = back;
      cardFaces = faces;
      moved();
    });
    return () => {
      back.dispose();
      for (const face of faces) face.dispose();
    };
  });

  const stickerKey = $derived(mapStickerKey(mapStickers));
  let sheet = $state.raw<CanvasTexture>(
    untrack(() => print(paintMap(palette, mapBase, MAP_RESOLUTION))),
  );
  let paintedStickerKey = "";
  $effect(() => {
    const key = stickerKey;
    if (key === paintedStickerKey) return;
    paintedStickerKey = key;
    const prev = sheet;
    sheet = print(paintMap(palette, mapBase, MAP_RESOLUTION, mapStickers));
    prev.dispose();
    invalidate();
  });

  // Dynamic TensionRing cities & satellite regions from live boardPieces (union with dreadPose demo rings).
  const dynamicAgentRings = $derived.by(() => {
    const out = new Map<CityId, number>();
    for (const c of TRACKED_AGENT_CITIES) {
      const v = dreadPose[agentChannel(c)] ?? 0;
      if (v > 0.001) out.set(c, v);
    }
    for (const p of effectiveBoardPieces) {
      if ((p.agents ?? 0) >= 3) out.set(p.city, Math.max(out.get(p.city) ?? 0, 1));
    }
    return [...out.entries()];
  });

  const dynamicMedusaRings = $derived.by(() => {
    const out = new Map<CityId, number>();
    for (const c of TRACKED_MEDUSA_CITIES) {
      const v = dreadPose[medusaChannel(c)] ?? 0;
      if (v > 0.001) out.set(c, v);
    }
    for (const p of effectiveBoardPieces) {
      if ((p.cubes ?? 0) >= 3) out.set(p.city, Math.max(out.get(p.city) ?? 0, 1));
    }
    return [...out.entries()];
  });

  const dynamicSatRings = $derived.by(() => {
    const out = new Map<RegionId, number>();
    for (const r of TRACKED_SAT_REGIONS) {
      const v = dreadPose[satChannel(r)] ?? 0;
      if (v > 0.001) out.set(r, v);
    }
    for (const s of satellites) {
      out.set(s.region, Math.max(out.get(s.region) ?? 0, 1));
    }
    return [...out.entries()];
  });

  const activeSeats = $derived(visibleSeats ?? SEATS);

  // Default starting 3D Surveillance Eye tokens when a boardPieces snapshot does not specify explicit surveillance counts.
  const DEFAULT_SURVEILLANCE_PIECES: readonly BoardCityPieces[] = pack.cities
    .filter((city) => city.startingSurveillance > 0)
    .map((city) => ({ city: city.id, surveillance: city.startingSurveillance }));

  const effectiveBoardPieces = $derived.by(() => {
    if (ondeckclick) return boardPieces;
    if (boardPieces.length === 0) return DEFAULT_SURVEILLANCE_PIECES;
    if (boardPieces.some((p) => p.surveillance !== undefined)) return boardPieces;
    const byCity = new Map<string, BoardCityPieces>(boardPieces.map((p) => [p.city, { ...p }]));
    for (const def of DEFAULT_SURVEILLANCE_PIECES) {
      const existing = byCity.get(def.city);
      if (existing) existing.surveillance = def.surveillance;
      else byCity.set(def.city, { ...def });
    }
    return [...byCity.values()];
  });

  // Co-located standing operatives share ONE unified multicolor stand base.
  const sharedCityStands = $derived.by(() => {
    const candidates = new Map<string, PassportColor[]>();
    for (const seat of activeSeats) {
      const pose = poses[`pawn-${seat}`];
      const morph = Math.max(pose?.car ?? 0, pose?.ferry ?? 0, pose?.plane ?? 0);
      if (morph > 0.25) continue;
      const city = table.at[seat];
      const list = candidates.get(city) ?? [];
      list.push(seat);
      candidates.set(city, list);
    }
    const groups: { city: (typeof pack.cities)[number]["id"]; seats: PassportColor[]; pos: [number, number, number] }[] = [];
    for (const [city, seats] of candidates) {
      if (seats.length < 2) continue;
      const cid = city as (typeof pack.cities)[number]["id"];
      const spot = sharedStandSpot(cid, seats.length);
      const standing = seats.filter((seat) => {
        const pose = poses[`pawn-${seat}`];
        return !pose || Math.hypot(pose.x! - spot.x, pose.z! - spot.z) <= 0.032;
      });
      if (standing.length < 2) continue;
      const finalSpot = standing.length === seats.length ? spot : sharedStandSpot(cid, standing.length);
      groups.push({ city: cid, seats: standing, pos: [finalSpot.x, finalSpot.y, finalSpot.z] });
    }
    return groups;
  });

  const seatsOnSharedStand = $derived(new Set(sharedCityStands.flatMap((g) => g.seats)));
  function cardFeedbackTag(index: number): Feedback3DTag | undefined {
    const source = "src/lib/scene/parts/CardMesh.svelte";
    const cityId = CITY_DECK[index]!;
    if (table.held === index) {
      if (poses[`card-${index}`]!.rz !== 0) return { name: "HeldCard", source };
      const cityName = pack.cityById[cityId].name;
      return {
        name: `HeldCard · ${cityName}`,
        source,
        data: () => ({ city: cityId, cityName, location: "held" }),
      };
    }
    if (table.deck.at(-1) === index) {
      return {
        name: "PlayerDeck",
        source,
        data: () => ({ count: table.deck.length, location: "deck" }),
      };
    }
    if (table.pile.at(-1) === index) {
      return {
        name: "DiscardPile",
        source,
        data: () => ({
          count: table.pile.length,
          location: "discard",
          ...(poses[`card-${index}`]!.rz === 0 ? { topCity: cityId } : {}),
        }),
      };
    }
    return undefined;
  }
  $effect(() => {
    void activeSeats;
    void shelf;
    void table.previousBoard?.shelf;
    moved();
  });

  const pmrem = new PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = room.texture;
  scene.environmentIntensity = 0.07;

  onDestroy(() => {
    scene.environment = null;
    room.dispose();
    sheet.dispose();
    for (const texture of [wood, blinds, ...monthFaces, monthCross, ...threatDiscs]) {
      texture.dispose();
    }
  });

  let lens = $state<PerspectiveCamera>();
  onDestroy(() => { table.surface = undefined; });
  $effect(() => {
    const city = table.hovered;
    oncityhover?.(city, city && table.surface ? table.surface.toScreen(CITY_POS[city]) : null);
  });
  let hoveredSeat = $state<PassportColor | null>(null);
  let hoveredGroup = $state.raw<(typeof sharedCityStands)[number]>();
  const hoveredGroupCity = $derived(hoveredGroup?.city);
  let bridgeCity: CityId | null = null;
  let groupLeaveTimer: ReturnType<typeof setTimeout> | null = null;
  const projectVec = new Vector3();

  $effect(() => {
    table.pawnAnchor = seat => {
      const pose = poses[`pawn-${seat}`];
      const offset = seatHoverAnim[seat];
      if (pose) return deskToSheet(pose.x + offset.dx, pose.z + offset.dz);
    };
    return () => { table.pawnAnchor = undefined; };
  });

  // Smooth hover-zoom state for solo standees and fanned co-located player groups (zero idle GPU frames once settled).
  type HoverAnim = { zoom: number; dx: number; dy: number; dz: number; upright: number };
  let seatHoverAnim = $state<Record<PassportColor, HoverAnim>>({
    black: { zoom: 1, dx: 0, dy: 0, dz: 0, upright: 0 },
    green: { zoom: 1, dx: 0, dy: 0, dz: 0, upright: 0 },
    pink: { zoom: 1, dx: 0, dy: 0, dz: 0, upright: 0 },
    white: { zoom: 1, dx: 0, dy: 0, dz: 0, upright: 0 },
  });
  let groupExpand = $state<Record<string, number>>({});

  function fanStep(count: number) {
    return count <= 2 ? 0.044 : count === 3 ? 0.042 : 0.04;
  }

  function fanCenterX(x: number, count: number) {
    const half = ((count - 1) * fanStep(count)) / 2 + 0.024;
    const limit = 0.495 - half;
    return Math.max(-limit, Math.min(limit, x));
  }

  function clearGroupTimer() {
    if (groupLeaveTimer) {
      clearTimeout(groupLeaveTimer);
      groupLeaveTimer = null;
    }
  }

  function scheduleGroupLeave(city: CityId) {
    clearGroupTimer();
    groupLeaveTimer = setTimeout(() => {
      if ((hoveredSeat === null || table.at[hoveredSeat] !== city) && bridgeCity !== city) {
        if (hoveredGroupCity === city) hoveredGroup = undefined;
        invalidate();
      }
    }, 240);
  }

  let hoveredSeatCity: CityId | null = null;

  function handleSeatHover(seat: PassportColor, over: boolean) {
    const city = over ? table.at[seat] : (hoveredSeat === seat ? hoveredSeatCity : null) ?? table.at[seat];
    const inShared = seatsOnSharedStand.has(seat);
    if (over) {
      hoveredSeatCity = city;
      table.hover(city);
      clearGroupTimer();
      hoveredSeat = seat;
      hoveredGroup = sharedCityStands.find(group => group.seats.includes(seat));
      invalidate();
      return;
    }
    if (table.hovered === city) table.hover(null);
    if (hoveredSeat === seat) {
      hoveredSeat = null;
      hoveredSeatCity = null;
    }
    if (inShared && hoveredGroupCity === city) scheduleGroupLeave(city);
    invalidate();
  }

  function handleSharedStandHover(city: CityId, over: boolean) {
    if (over || table.hovered === city) table.hover(over ? city : null);
    if (over) {
      clearGroupTimer();
      hoveredGroup = sharedCityStands.find(group => group.city === city);
      onhot(true);
      invalidate();
      return;
    }
    if (!hoveredSeat) onhot(false);
    if (hoveredGroupCity === city) scheduleGroupLeave(city);
    invalidate();
  }

  function closeFan() {
    clearGroupTimer();
    bridgeCity = null;
    hoveredGroup = undefined;
    invalidate();
  }

  const oncityclick: CityPick = (city, ...piece) => {
    if (hoveredGroup && city !== hoveredGroup.city) closeFan();
    pickCity(city, ...piece);
  };

  $effect(() => {
    if (bridgeCity !== hoveredGroupCity) bridgeCity = null;
    if (!hoveredGroup) return;
    // A stationary pointer gets no leave event when the stand shrinks beneath it.
    const current = sharedCityStands.find(group => group.city === hoveredGroupCity);
    if (current?.seats.join() !== hoveredGroup.seats.join()) closeFan();
  });

  onDestroy(clearGroupTimer);

  const activeHoveredSeat = $derived(hoveredSeat ?? highlightedSeat ?? null);
  const activeGroupCity = $derived(
    hoveredGroupCity ??
      (highlightedSeat ? sharedCityStands.find((group) => group.seats.includes(highlightedSeat))?.city : undefined),
  );
  $effect(() => {
    void highlightedSeat;
    invalidate();
  });

  useTask(
    (delta) => {
      const step = table.reduced ? 1 : Math.min(1, delta * 17);
      let dirty = false;
      const nextSeats: Record<PassportColor, HoverAnim> = { ...seatHoverAnim };
      const groupByCity = new Map(sharedCityStands.map((g) => [g.city, g]));

      for (const seat of SEATS) {
        const cur = seatHoverAnim[seat];
        const pose = poses[`pawn-${seat}`];
        const morph = Math.max(pose?.car ?? 0, pose?.ferry ?? 0, pose?.plane ?? 0);
        const city = table.at[seat];
        const group = groupByCity.get(city);
        const inActiveGroup = Boolean(group && activeGroupCity === city && morph < 0.08);
        const isSelf = activeHoveredSeat === seat && morph < 0.08;

        let tZoom = 1;
        let tDx = 0;
        let tDy = 0;
        let tDz = 0;
        let tUpright = 0;

        if (inActiveGroup && group && pose) {
          const count = group.seats.length;
          const idx = Math.max(0, group.seats.indexOf(seat));
          const spanStep = fanStep(count);
          const centerOffset = (idx - (count - 1) / 2) * spanStep;
          const targetWorldX = fanCenterX(group.pos[0], count) + centerOffset;
          const targetWorldZ = group.pos[2] - 0.0085 + (isSelf ? 0.003 : 0);
          tDx = targetWorldX - (pose.x ?? group.pos[0]);
          tDz = targetWorldZ - (pose.z ?? group.pos[2]);
          tZoom = isSelf ? 1.44 : 1.24;
          tDy = isSelf ? 0.0065 : 0.0028;
          tUpright = 1;
        } else if (isSelf) {
          tZoom = 1.38;
          tDy = 0.0044;
          tDz = -0.0042;
          tUpright = 1;
        }

        const lerp = (c: number, t: number) => (Math.abs(t - c) < 0.0008 ? t : c + (t - c) * step);
        const nz = lerp(cur.zoom, tZoom);
        const ndx = lerp(cur.dx, tDx);
        const ndy = lerp(cur.dy, tDy);
        const ndz = lerp(cur.dz, tDz);
        const nu = lerp(cur.upright, tUpright);
        if (nz !== cur.zoom || ndx !== cur.dx || ndy !== cur.dy || ndz !== cur.dz || nu !== cur.upright) {
          nextSeats[seat] = { zoom: nz, dx: ndx, dy: ndy, dz: ndz, upright: nu };
          dirty = true;
        }
      }

      const nextExpand: Record<string, number> = {};
      for (const g of sharedCityStands) {
        const cur = groupExpand[g.city] ?? 0;
        const target = activeGroupCity === g.city ? 1 : 0;
        const val = Math.abs(target - cur) < 0.004 ? target : cur + (target - cur) * step;
        if (val !== cur) dirty = true;
        if (val > 0.001 || activeGroupCity === g.city) nextExpand[g.city] = val;
      }
      if (Object.keys(nextExpand).length !== Object.keys(groupExpand).length) dirty = true;

      if (dirty) {
        seatHoverAnim = nextSeats;
        groupExpand = nextExpand;
        invalidate();
      }
    },
    { autoInvalidate: false },
  );

  const focus = rehearsal();
  let frame = $state.raw<ReturnType<typeof frameBoard>>();
  let viewport = $state.raw(untrack(() => $size));
  $effect(() => {
    const bounds = $size;
    const camera = lens;
    const fit = !!ondeckclick;
    const clearances = panels;
    const controls = navigation;
    const city = focus?.city;
    if (!camera) return;
    const measure = () => {
      const { width, height } = bounds;
      const next = fit && width && height ? frameBoard(camera, width, height, rootFontSizePx(), city, clearances) : undefined;
      frame = next;
      if (controls) controls.frame = next;
      viewport = { ...bounds };
    };
    // Reduced motion's 1ms root transition can leave rem-based targets at the old scale.
    const resize = document.documentElement.getAnimations().find(
      animation => animation instanceof CSSTransition && animation.transitionProperty === "font-size",
    );
    if (!resize) return measure();
    const signal = getAbortSignal();
    resize.addEventListener("finish", measure, { signal });
    resize.addEventListener("cancel", measure, { signal });
  });

  $effect(() => {
    const pose = poses.camera!;
    if (!lens) return;
    const [sx, sy, sz] = cameraShake;
    lens.position.set(pose.x! + sx, pose.y! + sy, pose.z! + sz);
    lens.lookAt(pose.tx! + sx * 0.45, pose.ty! + sy * 0.45, pose.tz! + sz * 0.45);
    const { width, height } = viewport;
    if (frame) {
      const crop = navigation?.pose;
      const zoom = crop?.zoom ?? 1;
      lens.zoom = frame.zoom * zoom;
      lens.setViewOffset(
        width, height,
        width / 2 - frame.midX + (frame.midX - frame.cx + (crop?.x ?? 0) * frame.spanX) * zoom,
        height / 2 - frame.midY + (frame.midY - frame.cy - (crop?.y ?? 0) * frame.spanY) * zoom,
        width, height,
      );
    }
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
    const camera = lens;
    table.surface = width && height ? {
      width, height,
      toScreen(point) {
        const { x, y, z } = sheetToDesk(point);
        const projected = new Vector3(x, y, z).project(camera);
        return { x: (1 + projected.x) * width / 2, y: (1 - projected.y) * height / 2 };
      },
      toMap({ x, y }) {
        const eye = camera.position;
        const ray = new Vector3(2 * x / width - 1, 1 - 2 * y / height, 0.5).unproject(camera).sub(eye);
        function atHeight(h: number) {
          const t = (h - eye.y) / ray.y;
          return deskToSheet(eye.x + t * ray.x, eye.z + t * ray.z);
        }
        // Intersect the folded paper, which can sit a full centimetre above the desk.
        let point = atHeight(0);
        for (let i = 0; i < 3; i++) point = atHeight(foldHeight(point));
        return point;
      },
    } : undefined;
    invalidate();
  });

  $effect(() => {
    if (!onhovercallout) return;
    if (!hoveredSeat || !lens || !table.surface) {
      onhovercallout(null);
      return;
    }
    const p = poses[`pawn-${hoveredSeat}`];
    if (!p) {
      onhovercallout(null);
      return;
    }
    const morph = Math.max(p.car ?? 0, p.ferry ?? 0, p.plane ?? 0);
    if (morph >= 0.25) {
      onhovercallout(null);
      return;
    }
    // Project the actual tilted top edge of the hovered standee cutout so the callout clears the head cleanly.
    const h = seatHoverAnim[hoveredSeat];
    const crown = standeeCrownOffset(
      (p.scale ?? 1) * h.zoom,
      seatsOnSharedStand.has(hoveredSeat),
      (p.ry ?? 0) * (1 - h.upright),
      (p.rz ?? 0) * (1 - h.upright),
    );
    projectVec.set(
      (p.x ?? 0) + h.dx + crown.x,
      (p.y ?? 0) + h.dy + crown.y,
      (p.z ?? 0) + h.dz + crown.z,
    );
    projectVec.project(lens);
    const x = ((projectVec.x + 1) / 2) * $size.width;
    const y = ((1 - projectVec.y) / 2) * $size.height;
    onhovercallout({ seat: hoveredSeat, x, y });
  });

  $effect(() => {
    if (!lens || !onready) return;
    const activeLens = lens;
    onready({
      renderNow: () => {
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, activeLens);
      },
    });
  });

  $effect(() => {
    if (clockSec === undefined) return;
    moved();
  });

  const aim = (light: SpotLight, target: Object3D | undefined) => {
    if (target) light.target = target;
  };
  let lampTarget = $state<Object3D>();
  let windowTarget = $state<Object3D>();

  // Dread channels come directly from Stage poses so every light & ring shift interpolates smoothly.
  const dreadPose = $derived(poses.dread!);
  const lampIntensity = $derived(dreadPose.lampIntensity!);
  const lampAngle = $derived(dreadPose.lampAngle!);
  const windowIntensity = $derived(dreadPose.windowIntensity!);
  const hemiIntensity = $derived(dreadPose.hemiIntensity!);
  const hemiSky = $derived.by(() => {
    const base = new Color(palette.window);
    const cast = Math.min(1, Math.max(0, dreadPose.medusaCast ?? 0));
    if (cast > 0.001) base.lerp(new Color(palette.medusa), cast * 0.55);
    return `#${base.getHexString()}`;
  });

  function regionCenter(region: RegionId): SheetPoint {
    const regionCities = pack.cities.filter((c) => c.region === region);
    let sx = 0;
    let sy = 0;
    for (const c of regionCities) {
      sx += CITY_POS[c.id].x;
      sy += CITY_POS[c.id].y;
    }
    return { x: sx / regionCities.length, y: sy / regionCities.length };
  }

  const SAT_CENTERS: Record<RegionId, SheetPoint> = {
    "north-america": regionCenter("north-america"),
    "south-america": regionCenter("south-america"),
    europe: regionCenter("europe"),
    africa: regionCenter("africa"),
    asia: regionCenter("asia"),
    "pacific-rim": regionCenter("pacific-rim"),
  };

  onMount(() => {
    let frames = renderer.info.render.frame;
    let at = performance.now();
    if (ondeckclick) return;
    const timer = setInterval(() => {
      const now = performance.now();
      const drawn = renderer.info.render.frame - frames;
      table.stats = {
        fps: Math.round((drawn * 1000) / (now - at)),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      };
      frames = renderer.info.render.frame;
      at = now;
    }, 500);
    return () => clearInterval(timer);
  });
</script>

<T.PerspectiveCamera bind:ref={lens} makeDefault fov={CAMERA.fov} near={0.05} far={12} />

<T.HemisphereLight color={hemiSky} groundColor={palette.room} intensity={hemiIntensity} />

<T.Object3D bind:ref={lampTarget} position={[0.04, 0, 0.02]} />
{#if lampTarget}
  <T.SpotLight
    position={[-0.62, 1.2, 0.34]}
    color={palette.lamp}
    intensity={lampIntensity}
    angle={lampAngle}
    penumbra={1}
    castShadow
    shadow.mapSize={[2048, 2048]}
    shadow.bias={-0.0004}
    shadow.normalBias={0.004}
    shadow.camera.near={0.4}
    shadow.camera.far={3}
    oncreate={(light) => aim(light, lampTarget)}
  />
{/if}

<T.Object3D bind:ref={windowTarget} position={[0.1, 0, -0.1]} />
{#if windowTarget}
  <!-- three only shines a spot light through a texture when the light also casts shadows. -->
  <T.SpotLight
    position={[2.1, 1.3, -1.1]}
    color={palette.window}
    intensity={windowIntensity}
    angle={0.36}
    penumbra={0.25}
    map={blinds}
    castShadow
    shadow.mapSize={[1024, 1024]}
    shadow.bias={-0.0006}
    shadow.camera.near={0.6}
    shadow.camera.far={5}
    oncreate={(light) => aim(light, windowTarget)}
  />
{/if}

<T.Mesh rotation.x={-Math.PI / 2} receiveShadow>
  <T.PlaneGeometry args={[DESK.width, DESK.depth]} />
  <T.MeshStandardMaterial map={wood} roughness={0.5} />
</T.Mesh>

<FoldedMap
  stickers={mapStickers}
  {sheet}
  onhover={(city) => table.hover(city)}
  oncity={oncityclick}
/>
<HoverRing pose={poses.ring!} color={palette.attention} />

{#each dynamicAgentRings as [city, drawn], index (city)}
  <TensionRing center={CITY_POS[city]} color={palette.stamp} kind="city" {drawn} {ambient} phase={index * 1.1} {clockSec} />
{/each}

{#each dynamicMedusaRings as [city, drawn], index (city)}
  <TensionRing center={CITY_POS[city]} color={palette.medusa} kind="city" {drawn} {ambient} phase={index * 1.4 + 0.5} {clockSec} />
{/each}

{#each dynamicSatRings as [region, drawn], index (region)}
  <TensionRing center={SAT_CENTERS[region]} color={palette.blueprint} kind="satellite" {drawn} {ambient} phase={0.3 + index} {clockSec} />
{/each}

{#if effectiveBoardPieces.length > 0 || satellites.length > 0 || checkpoints.length > 0 || (legalCities && legalCities.size > 0) || riskSpotlights.length > 0}
  <BoardPieces
    {table}
    pieces={effectiveBoardPieces}
    stickers={mapStickers}
    {satellites}
    {checkpoints}
    {legalCities}
    {riskSpotlights}
    {kit}
    {shelf}
    {palette}
    {onhot}
    {oncityclick}
  />
{/if}

{#if showGameBox}
  <GameBox3D
    {palette}
    openedCount={openedBoxesCount}
    onopen={ongameboxclick}
    {onhot}
  />
{/if}

{#each explosions as spec (spec.id)}
  <ExplosionBurst {spec} {palette} />
{/each}

<SupplyShelf {kit} groups={shelf} previous={table.previousBoard?.shelf} progress={table.previousBoard ? table.stage.poses.transfer!.p! : 1} />
<MonthTrack faces={monthFaces} cross={monthCross} {poses} edge={palette.manilaDeep} ontoggle={(index) => onmonth ? onmonth(index + 1) : table.toggleMonth(index)} {onhot} />
<ThreatTrack discs={threatDiscs} marker={poses["threat-marker"]!} {palette} onselect={(index) => onthreat ? onthreat() : table.selectThreat(index)} {onhot} />

{#if !ondeckclick}
  <CoffeeCup position={[CUP.x, CUP.y, CUP.z]} turn={CUP.turn} model={models.cup} {palette} {ambient} {clockSec} />
  <Ashtray position={[ASHTRAY.x, ASHTRAY.y, ASHTRAY.z]} turn={ASHTRAY.turn} model={models.ashtray} {palette} {ambient} {clockSec} />
{/if}

{#each sharedCityStands as group (group.city)}
  {@const ex = groupExpand[group.city] ?? 0}
  {@const span = group.seats.length === 4 ? 1.88 : group.seats.length === 3 ? 1.55 : 1.29}
  {@const { spread, scale } = standAnchor(group.city, group.seats.length)}
  {@const grow = group.seats.length === 4 ? 0.86 : group.seats.length === 3 ? 0.78 : 0.62}
  {@const centerX = fanCenterX(group.pos[0], group.seats.length)}
  {@const standX = group.pos[0] + (centerX - group.pos[0]) * ex}
  <T.Group userData={{ boardTarget: true }} onclick={(event) => {
    event.stopPropagation();
    oncityclick(group.city);
  }}>
    <SharedStandBase
      position={[standX, group.pos[1], group.pos[2] - ex * 0.0085]}
      seats={group.seats}
      city={group.city}
      {palette}
      scale={[span * (spread + ex * (1 + grow - spread)), 1, 0.55 * scale]}
      selected={group.seats.includes(table.inHand)}
      onhoverchange={(over) => handleSharedStandHover(group.city, over)}
    />
  </T.Group>
  {#if hoveredGroupCity === group.city}
    <!-- Keep the fan open between heads without claiming the map or pieces below. -->
    <T.Mesh
      position={[standX, group.pos[1] + 0.0005, group.pos[2] - 0.024]}
      rotation.x={-Math.PI / 2}
      userData={IGNORE_3D_BOUNDS}
      onpointerenter={() => {
        clearGroupTimer();
        bridgeCity = group.city;
      }}
      onpointerleave={() => {
        if (bridgeCity === group.city) bridgeCity = null;
        if (hoveredGroupCity === group.city) scheduleGroupLeave(group.city);
      }}
    >
      <T.PlaneGeometry args={[(group.seats.length - 1) * fanStep(group.seats.length) + 0.064, 0.074]} />
      <T.MeshBasicMaterial transparent opacity={0} depthWrite={false} depthTest={false} />
    </T.Mesh>
  {/if}
{/each}

{#each activeSeats as seat (seat)}
  {@const h = seatHoverAnim[seat]}
  <Pawn
    pose={poses[`pawn-${seat}`]!}
    traveling={table.pawnTraveling(seat)}
    {seat}
    affiliation={agentRoster[seat].affiliation}
    {palette}
    {models}
    label={agentRoster[seat].surname}
    city={table.at[seat]}
    selected={table.inHand === seat}
    hovered={activeHoveredSeat === seat}
    hideBase={seatsOnSharedStand.has(seat)}
    hoverScale={h.zoom}
    hoverOffset={[h.dx, h.dy, h.dz]}
    upright={h.upright}
    onpick={() => (onpawnclick ? onpawnclick(seat) : table.pickPawn(seat))}
    onhoverchange={(over) => handleSeatHover(seat, over)}
    {onhot}
  />
{/each}

{#each cardFaces as face, index (index)}
  <CardMesh
    pose={poses[`card-${index}`]!}
    {face}
    back={cardBack!}
    edge={palette.margin}
    glow={palette.lamp}
    feedbackTag={cardFeedbackTag(index)}
    onpick={() => table.clickCard(index)}
    {onhot}
  />
{/each}
