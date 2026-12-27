<script lang="ts">
  import type { MapView } from "./mapView.svelte.ts";
  import type { Clearances } from "./framing.ts";
  import type { SupplyGroup } from "./supplyShelf.ts";
  import type { BoardCityPieces, BoardSatellite } from "./board.ts";
  import { restWhenStill } from "@stefan.inc/boardgame-engine/threlte";
  import { holdToInspect } from "@stefan.inc/boardgame-engine/browser";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { interactivity } from "@threlte/extras";
  import { getAbortSignal, onDestroy, onMount, untrack } from "svelte";
  import { Color, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, RepeatWrapping, Vector3 } from "three";
  import type { CanvasTexture, Object3D, PerspectiveCamera, SpotLight } from "three";
  import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
  import { pack } from "@repo/game";
  import type { CityId, PassportColor } from "@repo/game";
  import { cityArt } from "#lib/cards/cityArt.ts";
  import { getEditions, getKeypads } from "#lib/cards/editions.ts";
  import { agentRoster, loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { labelOffset, cityAt, mapPrints, CITY_POS, CITY_RIM, SHEET_H, SHEET_W, type SheetPoint } from "#lib/board/mapData.ts";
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
  import { ASHTRAY, CAMERA, CAMPAIGN_MONTHS, CUP, DESK, MAP_W, PUCK_DROP, SEATS, SHEET_SCALE, sharedStandSpot, standAnchor, standeeCrownOffset, THREAT_RATES, deskToSheet, foldHeight, sheetToDesk } from "./layout.ts";
  import type { DeskModels } from "./models.ts";
  import type { Palette } from "./palette.ts";
  import Ashtray from "./parts/Ashtray.svelte";
  import BoardPieces, {
    type CityPick,
  } from "./parts/BoardPieces.svelte";
  import CardMesh from "./parts/CardMesh.svelte";
  import CoffeeCup from "./parts/CoffeeCup.svelte";
  import ExplosionBurst, { type ExplosionSpec } from "./parts/ExplosionBurst.svelte";
  import FoldedMap from "./parts/FoldedMap.svelte";
  import GameBox3D from "./parts/GameBox3D.svelte";
  import SupplyShelf from "./parts/SupplyShelf.svelte";
  import { createPieceKit } from "./parts/pieceKit.ts";
  import MonthTrack from "./parts/MonthTrack.svelte";
  import Pawn from "./parts/Pawn.svelte";
  import SharedStandBase from "./parts/SharedStandBase.svelte";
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
  onMount(() => {
    const canvas = renderer.domElement;
    // Threlte runs its hover raycast only on movement. A stationary hold needs one
    // sample of the very same hit stack, including standee masks and shared stands.
    const detach = holdToInspect(press => {
      if (navigation?.dragging) return false;
      canvas.dispatchEvent(new PointerEvent("pointermove", {
        bubbles: true, pointerType: "touch", pointerId: press.pointerId, isPrimary: true,
        clientX: press.clientX, clientY: press.clientY, buttons: 1,
      }));
      return true;
    })(canvas);
    // Native finger motion belongs to the camera, never to a hover preview.
    function motion(event: PointerEvent) {
      if (event.isTrusted && event.pointerType === "touch") event.stopPropagation();
    }
    canvas.addEventListener("pointermove", motion);
    return () => {
      canvas.removeEventListener("pointermove", motion);
      detach();
    };
  });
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
        for (const collect of table.feedbackCollectors) {
          collect(activeCamera, width, height, targets);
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
      const puckCityOf = (hit: (typeof hits)[number]) =>
        hit.object.userData.puckCity ?? hit.object.userData.puckCityAt?.(hit.faceIndex);
      const puck = hits.find((hit) => puckCityOf(hit));
      const uv = hits.find(({ object }) => object.name === "FoldedMap")?.uv;
      const point = uv && { x: uv.x * SHEET_W, y: (1 - uv.y) * SHEET_H };
      const target = puck || (point && cityAt(point, 0, mapStickers)) || hits.some(({ object }) => hasTarget(object, "boardTarget"));
      const visible = hits.filter(({ object, uv }) => {
        if (puck && object.name === "FoldedMap") return false;
        if (target && hasTarget(object, "traveling")) return false;
        const { standeeCity, feedbackMask } = object.userData;
        if (!standeeCity) return true;
        return feedbackMask(uv);
      });
      // Observe the bridge before a foreground hit can stop propagation. Never give it a click.
      // Keep camera-distance order among foreground 3D objects (Satellites, HeldCards, miniatures, active standees)
      // while keeping active standees above neighboring resting standees and both above the map and pucks.
      const priority = (object: Object3D) => {
        if (object.userData.bridge) return 3;
        if (object.name === "FoldedMap" || object.userData.puckCity || object.userData.puckCityAt) return 0;
        const city = object.userData.standeeCity;
        if (city && city !== activeStand?.city) return 1;
        return 2;
      };
      return visible.sort((a, b) => priority(b.object) - priority(a.object));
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
  let wasShadowMoving = false;
  let wasViewMoving = false;
  useTask(
    (delta) => {
      if (clockSec !== undefined) return;
      const motion = table.tick(delta * 1000);
      if (motion === "shadow" || wasShadowMoving) {
        // Fire one final shadow-map refresh on the settling tick so Z Undo / closing sequences never leave stale shadows.
        moved();
      } else if (motion === "view" || wasViewMoving) {
        invalidate();
      }
      wasShadowMoving = motion === "shadow";
      wasViewMoving = motion === "view";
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
    const back = print(paintCardBack(2, edition));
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
  function printMap() {
    const { sheet, pucks } = paintMap(palette, mapBase, MAP_RESOLUTION, mapStickers);
    return { sheet: print(sheet), puckSheet: print(pucks) };
  }
  let map = $state.raw(untrack(printMap));
  let paintedStickerKey = untrack(() => stickerKey);
  $effect(() => {
    const key = stickerKey;
    if (key === paintedStickerKey) return;
    paintedStickerKey = key;
    const prev = map;
    map = printMap();
    prev.sheet.dispose();
    prev.puckSheet.dispose();
    invalidate();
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

  const stands = $derived.by(() => {
    const cities = new Map<CityId, PassportColor[]>();
    for (const seat of activeSeats) {
      if (table.pawnTraveling(seat)) continue;
      const city = table.at[seat];
      const seats = cities.get(city) ?? [];
      seats.push(seat);
      cities.set(city, seats);
    }
    return [...cities].map(([city, seats]) => {
      const spot = sharedStandSpot(city);
      const count = seats.length;
      const step = 0.037;
      const halfSpan = (count - 1) * step / 2;
      const limit = MAP_W / 2 - halfSpan - 0.026;
      const center = Math.max(-limit, Math.min(limit, spot.x));
      const room = CITY_POS[city].y * SHEET_SCALE;
      const lift = Math.min((labelOffset(city) < 0 ? 66 : 37) * SHEET_SCALE, room - 0.039);
      const zoom = Math.min(1.16, (room - lift) / 0.046);
      const north = lift + 0.059 * zoom;
      const width = halfSpan + 0.027;
      const bounds = {
        city,
        west: deskToSheet(center - width, spot.z).x,
        east: deskToSheet(center + width, spot.z).x,
        north: deskToSheet(center, spot.z - north).y,
        south: deskToSheet(center, spot.z - lift + 0.012).y,
      };
      return { city, seats, spot, center, step, halfSpan, lift, zoom, north, bounds };
    });
  });

  const seatsOnSharedStand = $derived(new Set(stands.filter(g => g.seats.length > 1).flatMap(g => g.seats)));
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
    map.sheet.dispose();
    map.puckSheet.dispose();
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
  let openStand = $state.raw<(typeof stands)[number]>();
  let bridgeCity: CityId | null = null;
  type HoverSource = "map" | "stand" | PassportColor;
  let owner: HoverSource | null = null;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;
  const projectVec = new Vector3();
  const bridgeGeo = new PlaneGeometry(1, 1);
  const bridgeMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  onDestroy(() => {
    bridgeGeo.dispose();
    bridgeMat.dispose();
  });
  const screenVec = new Vector3();
  const rayVec = new Vector3();
  const skyColor = new Color();
  const medusaColor = new Color();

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
  let puckShift = $state<Partial<Record<CityId, number>>>({});

  function cancelLeave() {
    clearTimeout(leaveTimer);
    leaveTimer = undefined;
  }

  function closeStand() {
    cancelLeave();
    bridgeCity = null;
    openStand = undefined;
    invalidate();
  }

  function hoveringOtherCity(city: CityId) {
    return Boolean(
      (owner && table.hovered && table.hovered !== city) ||
      (table.hoveredPiece?.city && table.hoveredPiece.city !== city),
    );
  }

  function checkLeave() {
    if (!openStand) return;
    const hoveredOther = hoveringOtherCity(openStand.city);
    if (leaveTimer || (!hoveredOther && bridgeCity === openStand.city) || (owner && table.hovered === openStand.city)) return;
    leaveTimer = setTimeout(closeStand, hoveredOther ? 80 : 200);
  }

  function hover(source: HoverSource, city: CityId | null) {
    if (city) {
      owner = source;
      table.hover(city);
      const stand = stands.find(group => group.city === city);
      if (stand) {
        cancelLeave();
        if (openStand?.city !== city) {
          bridgeCity = null;
          openStand = stand;
          invalidate();
        }
      }
    } else if (owner === source) {
      const was = table.hovered;
      owner = null;
      if (!table.hoveredPiece) table.hover(was === bridgeCity ? bridgeCity : null);
    }
    checkLeave();
  }

  function handleSeatHover(seat: PassportColor, over: boolean) {
    if (over && table.pawnTraveling(seat)) return;
    if (over) hoveredSeat = seat;
    else if (hoveredSeat === seat) hoveredSeat = null;
    hover(seat, over ? table.at[seat] : null);
  }

  const oncityclick: CityPick = (city, ...piece) => {
    if (openStand && city !== openStand.city) closeStand();
    pickCity(city, ...piece);
  };

  $effect(() => {
    if (hoveredSeat && (!activeSeats.includes(hoveredSeat) || table.pawnTraveling(hoveredSeat))) hoveredSeat = null;
    if (!openStand) return;
    const current = stands.find(group => group.city === openStand?.city);
    if (current?.seats.join() !== openStand.seats.join()) {
      if (table.hovered === openStand.city && !table.hoveredPiece) table.hover(null);
      owner = null;
      closeStand();
    }
  });
  onDestroy(() => clearTimeout(leaveTimer));

  const activeHoveredSeat = $derived(hoveredSeat ?? highlightedSeat);
  const activeStand = $derived(
    highlightedSeat ? stands.find(g => g.seats.includes(highlightedSeat)) : openStand,
  );
  $effect(() => {
    const piece = table.hoveredPiece;
    const stand = openStand;
    const hovered = table.hovered;
    if (piece && stand && piece.city && piece.city !== stand.city) {
      untrack(checkLeave);
    } else if (!piece && !owner && bridgeCity && stand?.city === bridgeCity && hovered === null) {
      untrack(() => table.hover(bridgeCity));
    }
  });
  $effect(() => {
    const stand = activeStand;
    table.standBounds = stand?.bounds;
    moved();
    return () => {
      table.standBounds = undefined;
    };
  });
  onDestroy(() => {
    table.puckDrop = {};
  });

  useTask(
    (delta) => {
      const step = table.reduced ? 1 : 1 - Math.exp(-20 * Math.min(delta, 0.05));
      const approach = (from: number, to: number, epsilon = 0.001) =>
        Math.abs(to - from) < epsilon || step === 1 ? to : from + (to - from) * step;
      let dirty = false;
      const group = activeStand;
      if (group && !puckShift[group.city]) puckShift[group.city] = 0;
      const dropScale = PUCK_DROP / SHEET_SCALE;
      for (const city of Object.keys(puckShift) as CityId[]) {
        const current = puckShift[city]!;
        const next = approach(current, group?.city === city ? 1 : 0);
        if (next === current) continue;
        if (next === 0) {
          delete puckShift[city];
          delete table.puckDrop[city];
        } else {
          puckShift[city] = next;
          table.puckDrop[city] = next * dropScale;
        }
        dirty = true;
      }
      for (const seat of SEATS) {
        const cur = seatHoverAnim[seat];
        const pose = poses[`pawn-${seat}`]!;
        const index = group?.seats.indexOf(seat) ?? -1;
        const lifted = group && index >= 0;
        if (!lifted && cur.upright === 0 && !cur.dx && !cur.dy && !cur.dz && cur.zoom === 1) continue;
        const center = lifted ? group.center + index * group.step - group.halfSpan : 0;
        const dx = approach(cur.dx, lifted ? center - pose.x! : 0, 0.00005);
        const dy = approach(cur.dy, lifted ? 0.003 : 0, 0.00005);
        const dz = approach(cur.dz, lifted ? -group.lift : 0, 0.00005);
        const zoom = approach(cur.zoom, lifted ? group.zoom / (pose.scale ?? 1) : 1);
        const upright = approach(cur.upright, lifted ? 1 : 0);
        if (dx === cur.dx && dy === cur.dy && dz === cur.dz && zoom === cur.zoom && upright === cur.upright) continue;
        seatHoverAnim[seat] = { dx, dy, dz, zoom, upright };
        dirty = true;
      }
      if (dirty) moved();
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
        screenVec.set(x, y, z).project(camera);
        return { x: (1 + screenVec.x) * width / 2, y: (1 - screenVec.y) * height / 2 };
      },
      toMap({ x, y }) {
        const eye = camera.position;
        rayVec.set(2 * x / width - 1, 1 - 2 * y / height, 0.5).unproject(camera).sub(eye);
        function atHeight(h: number) {
          const t = (h - eye.y) / rayVec.y;
          return deskToSheet(eye.x + t * rayVec.x, eye.z + t * rayVec.z);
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
    if (morph >= 0.08) {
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
    skyColor.set(palette.window);
    const cast = Math.min(1, Math.max(0, dreadPose.medusaCast ?? 0));
    if (cast > 0.001) {
      medusaColor.set(palette.medusa);
      skyColor.lerp(medusaColor, cast * 0.55);
    }
    return `#${skyColor.getHexString()}`;
  });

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
  <!-- Three.js projects SpotLight.map without castShadow, avoiding a redundant 1024px shadow pass every moving frame. -->
  <T.SpotLight
    position={[2.1, 1.3, -1.1]}
    color={palette.window}
    intensity={windowIntensity}
    angle={0.36}
    penumbra={0.25}
    map={blinds}
    oncreate={(light) => aim(light, windowTarget)}
  />
{/if}

<T.Mesh rotation.x={-Math.PI / 2} receiveShadow>
  <T.PlaneGeometry args={[DESK.width, DESK.depth]} />
  <T.MeshStandardMaterial map={wood} roughness={0.5} />
</T.Mesh>

<FoldedMap
  stickers={mapStickers}
  {legalCities}
  {...map}
  {puckShift}
  onhover={(city) => hover("map", city)}
  oncity={oncityclick}
/>
{#if effectiveBoardPieces.length > 0 || satellites.length > 0 || checkpoints.length > 0 || (legalCities && legalCities.size > 0)}
  <BoardPieces
    {table}
    pieces={effectiveBoardPieces}
    stickers={mapStickers}
    {satellites}
    {checkpoints}
    {legalCities}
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

<SupplyShelf {kit} {table} groups={shelf} previous={table.previousBoard?.shelf} progress={table.previousBoard ? table.stage.poses.transfer!.p! : 1} />
<MonthTrack faces={monthFaces} cross={monthCross} {poses} edge={palette.manilaDeep} ontoggle={(index) => onmonth ? onmonth(index + 1) : table.toggleMonth(index)} {onhot} />
<ThreatTrack discs={threatDiscs} marker={poses["threat-marker"]!} {palette} onselect={(index) => onthreat ? onthreat() : table.selectThreat(index)} {onhot} />

{#if !ondeckclick}
  <CoffeeCup position={[CUP.x, CUP.y, CUP.z]} turn={CUP.turn} model={models.cup} {palette} {ambient} {clockSec} />
  <Ashtray position={[ASHTRAY.x, ASHTRAY.y, ASHTRAY.z]} turn={ASHTRAY.turn} model={models.ashtray} {palette} {ambient} {clockSec} />
{/if}

{#each stands as group (group.city)}
  {const { city, seats, spot, center, lift, halfSpan } = $derived(group)}
  {const ex = $derived(puckShift[city] ?? 0)}
  {#if seats.length > 1}
    <T.Group userData={{ boardTarget: true }} onclick={(event) => {
      event.stopPropagation();
      oncityclick(city);
    }}>
      <SharedStandBase
        position={[spot.x + (center - spot.x) * ex, spot.y + ex * 0.003, spot.z - ex * lift]}
        {seats}
        {city}
        {palette}
        halfWidth={0.0135 + ex * halfSpan}
        scaleY={standAnchor(city, seats.length).scale * (1 - ex) + group.zoom * ex}
        onhoverchange={(over) => hover("stand", over ? city : null)}
      />
    </T.Group>
  {/if}
  {#if openStand?.city === city}
    {const north = $derived(group.north)}
    {const south = $derived(CITY_RIM * SHEET_SCALE + PUCK_DROP)}
    <T.Mesh
      position={[center, spot.y, spot.z + (south - north) / 2]}
      rotation.x={-Math.PI / 2}
      scale={[2 * (halfSpan + 0.032), north + south, 1]}
      userData={{ ...IGNORE_3D_BOUNDS, bridge: true }}
      material={bridgeMat}
      onpointerenter={() => {
        bridgeCity = city;
        if (hoveringOtherCity(city)) return;
        cancelLeave();
        if (!owner && !table.hoveredPiece) table.hover(city);
      }}
      onpointerleave={() => {
        if (bridgeCity !== city) return;
        bridgeCity = null;
        if (!owner && !table.hoveredPiece) table.hover(null);
        checkLeave();
      }}
    >
      <T is={bridgeGeo} dispose={false} />
    </T.Mesh>
  {/if}
{/each}

{#each activeSeats as seat (seat)}
  {const h = $derived(seatHoverAnim[seat])}
  <Pawn
    pose={poses[`pawn-${seat}`]!}
    traveling={table.pawnTraveling(seat)}
    {seat}
    affiliation={agentRoster[seat].affiliation}
    {palette}
    {models}
    label={agentRoster[seat].surname}
    city={table.at[seat]}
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
