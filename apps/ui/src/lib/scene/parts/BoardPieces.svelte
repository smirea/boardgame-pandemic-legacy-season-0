<script lang="ts">
  import type { CityId, RegionId, TeamId } from "@repo/game";
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy, untrack } from "svelte";
  import { BoxGeometry, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three";
  import { CITY_POS, CITY_RIM, labelOffset, type SheetPoint } from "#lib/board/mapData.ts";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import { miniatures, type MiniatureId } from "#lib/pieces/inventory.ts";
  import { RESERVE, type BoardCityPieces, type BoardSatellite } from "../board.ts";
  import type { Table } from "../table.svelte.ts";
  import { IGNORE_3D_BOUNDS, projectWorldPoints } from "../feedback3d.ts";
  import { deskToSheet, foldHeight, SHEET_SCALE, sheetToDesk } from "../layout.ts";
  import { supplyAnchor, type SupplyGroup, type SupplySlot } from "../supplyShelf.ts";
  import type { Palette } from "../palette.ts";
  import { tokenLayout } from "../tokenLayout.ts";
  import { type PieceKit, CUBE_BADGE_WIDTH } from "./pieceKit.ts";
  import { boxCornersWorld, PieceInstanceRenderer, type PieceInstanceItem } from "./pieceInstances.ts";

  export type CityPick = (city: CityId, team?: TeamId, piece?: MiniatureId) => void;

  type Props = {
    table: Table;
    pieces: readonly BoardCityPieces[];
    stickers?: MapStickerState;
    satellites?: readonly BoardSatellite[];
    checkpoints?: readonly [CityId, CityId][];
    legalCities?: ReadonlySet<CityId>;
    kit: PieceKit;
    shelf: readonly SupplyGroup[];
    palette: Palette;
    onhot?: (hot: boolean) => void;
    oncityclick: CityPick;
  };
  let {
    table,
    pieces,
    stickers,
    satellites = [],
    checkpoints = [],
    kit,
    shelf,
    onhot,
    oncityclick,
  }: Props = $props();

  let hoveredKey = $state<string | null>(null);
  let hoveredSpot: { x: number; y: number; z: number } | null = null;
  const projectScratch = new Vector3();

  function clearHovered(key: string) {
    if (hoveredKey === key) {
      hoveredKey = null;
      hoveredSpot = null;
      onhot?.(false);
      invalidate();
    }
    if (table.hoveredPiece?.key === key) table.hover(null);
  }

  function setHovered(piece: Placement, over: boolean) {
    const { key, city } = piece;
    if (over && piece.scale === undefined && (city || piece.region)) {
      table.hover(city ?? null);
      table.hoveredPiece = {
        key, id: piece.id, city, region: piece.region,
        position: () => {
          const { width, height } = table.surface!;
          const { x, y, z } = piece.spot;
          projectScratch.set(x, y, z).project(camera.current);
          return { x: (1 + projectScratch.x) * width / 2, y: (1 - projectScratch.y) * height / 2 };
        },
      };
    } else if (!over && table.hoveredPiece?.key === key) table.hover(null);
    if (over) {
      hoveredKey = key;
      hoveredSpot = { x: piece.spot.x, y: piece.spot.y, z: piece.spot.z };
      onhot?.(true);
      invalidate();
    } else {
      if (hoveredKey === key) {
        hoveredKey = null;
        hoveredSpot = null;
      }
      onhot?.(false);
      invalidate();
    }
  }

  $effect(() => {
    const key = hoveredKey ?? table.hoveredPiece?.key;
    if (!key) return;
    const match = visible.find(p => p.key === key && p.scale === undefined);
    const active = table.hoveredPiece?.key === key ? table.hoveredPiece : null;
    const movedSpot = !match || (hoveredSpot && (
      match.spot.x !== hoveredSpot.x || match.spot.y !== hoveredSpot.y || match.spot.z !== hoveredSpot.z
    ));
    const movedTarget = !match || (active && (match.city !== active.city || match.region !== active.region));
    if (movedSpot || movedTarget) clearHovered(key);
  });

  onDestroy(() => {
    const key = hoveredKey ?? table.hoveredPiece?.key;
    if (key) clearHovered(key);
  });

  const { camera, renderer, invalidate } = useThrelte();

  // At this altitude the camera projects each satellite north of its footprint on the folded sheet.
  const satellitePositions: Record<RegionId, SheetPoint> = {
    "north-america": { x: 336, y: 282 },
    "south-america": { x: 432, y: 693 },
    europe: { x: 745, y: 183 },
    africa: { x: 850, y: 604 },
    asia: { x: 1162, y: 420 },
    "pacific-rim": { x: 1465, y: 628 },
  };

  const cubeRadius = Math.ceil(CUBE_BADGE_WIDTH / (2 * SHEET_SCALE));
  const CUBE_SLOTS = [
    { dx: -10, dy: 0, rot: 0 },
    { dx: 10, dy: 0, rot: 0.56 },
    { dx: 0, dy: -20, rot: -0.16 },
  ] as const;

  type Placement = {
    key: string;
    id: MiniatureId;
    spot: ReturnType<typeof sheetToDesk> & { size?: number };
    rotation: number;
    rx?: number;
    rz?: number;
    scale?: number;
    cubeCount?: number;
    location: string;
    city?: CityId;
    team?: TeamId;
    region?: RegionId;
  };

  // Memoize recent layout calculations so transfer paths reuse previousBoard's layout in 0ms.
  type LayoutCacheEntry = {
    pieces: Props["pieces"];
    stickers: Props["stickers"];
    satellites: NonNullable<Props["satellites"]>;
    checkpoints: NonNullable<Props["checkpoints"]>;
    groups: readonly SupplyGroup[];
    result: Placement[];
  };
  const layoutCache: LayoutCacheEntry[] = [];

  function placements(pieces: Props["pieces"], stickers: Props["stickers"], satellites: NonNullable<Props["satellites"]>, checkpoints: NonNullable<Props["checkpoints"]>, groups: readonly SupplyGroup[]) {
    for (let i = layoutCache.length - 1; i >= 0; i--) {
      const entry = layoutCache[i]!;
      if (entry.pieces === pieces && entry.stickers === stickers && entry.satellites === satellites &&
          entry.checkpoints === checkpoints && entry.groups === groups) {
        return entry.result;
      }
    }
    const result: Placement[] = [];
    function place(id: MiniatureId, location: string, at: SheetPoint & { size?: number }, rotation = 0, lift = 0, index = 0, identity?: { region?: RegionId; key?: string; team?: TeamId; cubeCount?: number }) {
      const key = identity?.key ?? [location, id, index].join(":");
      const spot = sheetToDesk(at);
      const city = Object.hasOwn(CITY_POS, location) ? location as CityId : undefined;
      result.push({ id, location, city, ...identity, rotation, key, spot: { ...spot, size: at.size, y: spot.y + lift } });
    }

    const { slot, reserve, placeEyes, placeAgents, parkVans, safehouse: houseSpot } = tokenLayout(pieces, stickers, groups);
    const byFleet = pieces.toSorted((a, b) => (b.vans?.length ?? 0) - (a.vans?.length ?? 0));
    for (const { city, vans, teamIds } of byFleet) {
      if (!vans?.length) continue;
      const parking = parkVans(city, vans.length);
      vans.forEach((affiliation, i) => {
        const team = teamIds?.[i];
        place(`van-${affiliation}`, city, parking[i]!, -0.06, 0, i, team ? { key: "team:" + team, team } : undefined);
      });
    }
    for (const item of byFleet) {
      const { city, safehouse } = item;
      if (item.pursuit) place("pursuit", item.city, slot(item.city, [-32, -16], 16, 16, 0, 0, "pursuit"));
      if (safehouse) {
        place(safehouse === "permanent" ? "safehouse" : "temporary", city, houseSpot(city));
      }
      const eyes = item.surveillance ?? 0;
      if (eyes) {
        const positions = placeEyes(city, eyes, -Math.sign(labelOffset(city)) * (CITY_RIM + 10));
        positions.forEach((at, i) => place("surveillance", city, at, 0, 0, i));
      }
      if (item.agents) {
        const agents = placeAgents(item.city, item.agents);
        agents.forEach((at, i) => place("agent", item.city, { x: at.x, y: at.y }, at.rot, 0, i));
      }
      if (item.cubes) {
        const halfW = cubeRadius + (item.cubes > 1 ? 10 : 0);
        const halfH = cubeRadius + (item.cubes > 2 ? 10 : 0);
        // The van and Exposed sticker occupy the right edge. Keep the badge below them as the cluster shrinks.
        const cluster = reserve(item.city, item.vans?.length && item.exposedIntensity != null
          ? [32, 66] : [20 + halfW, 10 - halfH], halfW, halfH, 0, -3);
        for (let i = 0; i < item.cubes; i++) {
          const { dx, dy, rot } = CUBE_SLOTS[i]!;
          const at = cluster ? {
            x: cluster.x + (item.cubes === 1 ? 0 : dx),
            y: cluster.y + (item.cubes === 3 ? 10 : 0) + dy,
          } : slot(city, [40 + dx, dy], cubeRadius, cubeRadius, 0, -3);
          place("cube", item.city, at, rot, 0, i, cluster && i === 0 ? { cubeCount: item.cubes } : undefined);
        }
      }
      for (let i = 0; i < (item.incidents ?? 0); i++) place("incident", item.city, slot(item.city, [-34, 10], 13, 13), 0, 0, i);
      for (let i = 0; i < (item.outbreaks ?? 0); i++) place("outbreak", item.city, slot(item.city, [34, 10], 13, 13), 0, 0, i);
      if (item.controlCenter) place(item.bugged ? "bugged" : "center", item.city, slot(item.city, [36, -14], 16, 16));
    }

    for (const satellite of satellites) {
      place("satellite", satellite.region, satellitePositions[satellite.region], Math.PI / 2, 0.115, 0, { region: satellite.region });
    }

    checkpoints.forEach(([a, b]) => {
      const pa = CITY_POS[a];
      const pb = CITY_POS[b];
      const wrap = Math.abs(pa.x - pb.x) > 900;
      const mid = wrap
        ? { x: pa.x + (pa.x < 400 ? -28 : 28), y: pa.y }
        : { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
      const angle = wrap ? 0 : Math.atan2(-(pb.y - pa.y), pb.x - pa.x);
      place("checkpoint", `${a}–${b}`, mid, angle + Math.PI / 2);
    });

    layoutCache.push({ pieces, stickers, satellites, checkpoints, groups, result });
    if (layoutCache.length > 4) layoutCache.shift();
    return result;
  }

  const tracker = sheetToDesk(RESERVE);
  const boardScale = (id: MiniatureId) => miniatures[id].kind === "van" ? 0.9 : 1;
  const placed = $derived(placements(pieces, stickers, satellites, checkpoints, shelf));
  const paths = $derived.by(() => {
    const previous = table.previousBoard;
    if (!previous) return [];
    const old = new Map(placements(previous.pieces, previous.stickers, previous.satellites, previous.checkpoints, previous.shelf).map((p) => [p.key, p]));
    const destinations = new Set(placed.map(p => p.key));
    const transfers = [...old.values()].filter(p => !destinations.has(p.key) &&
      (p.id === "checkpoint" || p.id === "temporary" || p.id === "safehouse" || p.id === "incident"));
    const moves: { piece: Placement; from: Placement["spot"]; to: Placement["spot"]; returning: boolean; slot?: SupplySlot; fade?: boolean }[] = [];
    const sourceShelf = previous.shelf;
    const departures = new Map<MiniatureId, number>();
    const arrivals = new Map<MiniatureId, number>();
    const shelfCount = (groups: readonly SupplyGroup[], id: MiniatureId) =>
      groups.find(g => g.item.miniature === id)?.item.count ?? 0;
    function transfer(piece: Placement, returning: boolean) {
      const offsets = returning ? arrivals : departures;
      const id = piece.id === "safehouse" ? "temporary" : piece.id;
      const offset = offsets.get(id) ?? 0;
      offsets.set(id, offset + 1);
      const tracked = sourceShelf.some(g => g.item.miniature === id) || shelf.some(g => g.item.miniature === id);
      if (returning && tracked && offset >= Math.max(0, shelfCount(shelf, id) - shelfCount(sourceShelf, id))) {
        moves.push({ piece, from: piece.spot, to: piece.spot, returning: true, fade: true });
        return;
      }
      const slot = returning
        ? supplyAnchor(shelf, id, offset, shelfCount(sourceShelf, id))
        : supplyAnchor(sourceShelf, id, offset);
      const anchor = slot ? { ...sheetToDesk(slot), size: slot.size / boardScale(id) } : tracker;
      moves.push({ piece, from: returning ? piece.spot : anchor, to: returning ? anchor : piece.spot,
        returning, slot });
    }
    for (const piece of placed) {
      const before = old.get(piece.key) ?? transfers.find(p => p.id === piece.id && old.has(p.key));
      const moving = piece.cubeCount ? { ...piece, cubeCount: Math.min(before?.cubeCount ?? 0, piece.cubeCount) } : piece;
      if (before) {
        old.delete(before.key);
        moves.push({ piece: moving, from: before.spot, to: piece.spot, returning: false });
      } else transfer(moving, false);
    }
    for (const piece of old.values()) transfer(piece.cubeCount ? { ...piece, cubeCount: 0 } : piece, true);
    return moves;
  });

  function smooth(value: number) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  }

  function turn(from: number, to: number, t: number) {
    const delta = to - from;
    return from + Math.atan2(Math.sin(delta), Math.cos(delta)) * t;
  }

  const visible = $derived.by(() => {
    if (!paths.length) return placed;
    const p = table.stage.poses.transfer!.p!;
    let stagger = 0;
    return paths.map(({ piece, from, to, returning, slot, fade }) => {
      const distance = Math.hypot(from.x - to.x, from.z - to.z);
      if (!distance && !fade) return piece;
      const delay = Math.min(0.24, stagger++ * 0.06);
      const u = Math.min(1, Math.max(0, (p - delay) / (1 - delay)));
      const away = returning ? 1 - u : u;
      if (slot && miniatures[piece.id].kind === "van") {
        const tipped = 1 - smooth(away / 0.19);
        const drive = smooth((away - 0.28) / 0.72);
        const t = returning ? 1 - drive : drive;
        const x = from.x + (to.x - from.x) * t;
        const z = from.z + (to.z - from.z) * t;
        const heading = Math.atan2(from.z - to.z, to.x - from.x);
        const steering = turn(slot.ry, heading, smooth((away - 0.19) / 0.13));
        const rotation = turn(steering, piece.rotation, smooth((away - 0.83) / 0.17));
        const lift = slot.lift * Math.sin(tipped * Math.PI / 2);
        return { ...piece, scale: 1, rotation, rx: slot.rx * tipped, rz: slot.rz * tipped, spot: {
          x, z, y: foldHeight(deskToSheet(x, z)) + lift,
          size: slot.size / boardScale(piece.id) * (1 - drive) + (piece.spot.size ?? 1) * drive,
        } };
      }
      const t = smooth(u);
      const height = fade ? t * 0.02 : Math.sin(t * Math.PI) * Math.min(0.092, 0.012 + distance * 0.15);
      const scale = fade ? Math.max(0, 1 - t) : to === tracker ? Math.min(1, (1 - t) * 5) : from === tracker ? Math.min(1, t * 5) : 1;
      const size = from.size ?? 1;
      const tipped = 1 - smooth(slot && piece.id === "agent" ? away / 0.38 : away);
      const rotation = turn(piece.rotation, slot?.ry ?? piece.rotation, tipped);
      return { ...piece, scale, rotation, rx: (slot?.rx ?? 0) * tipped, rz: (slot?.rz ?? 0) * tipped, spot: {
        size: size + ((to.size ?? 1) - size) * t,
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t + height + (slot?.lift ?? 0) * tipped,
        z: from.z + (to.z - from.z) * t,
      } };
    });
  });

  // GPU-instanced visual pools + two lightweight 12-triangle-box proxy meshes for fast raycasting.
  const rendererBatch = new PieceInstanceRenderer(untrack(() => kit), "BoardPiecesInstanced");
  const hitBoxGeo = new BoxGeometry(1, 1, 1);
  const hitBoxMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  function makeProxy(capacity: number) {
    const mesh = new InstancedMesh(hitBoxGeo, hitBoxMat, capacity);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    return mesh;
  }
  let hitCityMesh = $state.raw(makeProxy(192));
  let hitOtherMesh = $state.raw(makeProxy(32));
  let hitCityList: Placement[] = [];
  let hitOtherList: Placement[] = [];
  let hoverProxy: "city" | "other" | null = null;

  const tmpPos = new Vector3();
  const tmpEuler = new Euler();
  const tmpQuat = new Quaternion();
  const tmpScale = new Vector3();
  const tmpPieceMat = new Matrix4();
  const tmpBoxCenter = new Vector3();
  const tmpBoxSize = new Vector3();
  const tmpBoxMat = new Matrix4();
  const tmpHitMat = new Matrix4();

  function pieceScale(piece: Placement) {
    return (piece.spot.size ?? 1) * (piece.scale ?? 1) * boardScale(piece.id);
  }

  $effect(() => {
    const list = visible;
    const items: PieceInstanceItem[] = [];
    const cityPieces: Placement[] = [];
    const otherPieces: Placement[] = [];

    for (let i = 0; i < list.length; i++) {
      const piece = list[i]!;
      const scale = pieceScale(piece);
      items.push({
        id: piece.id,
        cubeCount: piece.cubeCount,
        x: piece.spot.x,
        y: piece.spot.y,
        z: piece.spot.z,
        rx: piece.rx ?? 0,
        ry: piece.rotation,
        rz: piece.rz ?? 0,
        scale,
      });
      if (piece.scale === undefined && scale > 1e-4) {
        if (piece.city) cityPieces.push(piece);
        else otherPieces.push(piece);
      }
    }

    rendererBatch.sync(items);

    if (cityPieces.length > hitCityMesh.instanceMatrix.count) {
      hitCityMesh.dispose();
      hitCityMesh = makeProxy(Math.max(cityPieces.length * 2, 192));
    }
    if (otherPieces.length > hitOtherMesh.instanceMatrix.count) {
      hitOtherMesh.dispose();
      hitOtherMesh = makeProxy(Math.max(otherPieces.length * 2, 32));
    }

    const writeProxy = (mesh: InstancedMesh, entries: Placement[]) => {
      for (let i = 0; i < entries.length; i++) {
        const piece = entries[i]!;
        const scale = pieceScale(piece);
        tmpPos.set(piece.spot.x, piece.spot.y, piece.spot.z);
        tmpEuler.set(piece.rx ?? 0, piece.rotation, piece.rz ?? 0, "XYZ");
        tmpQuat.setFromEuler(tmpEuler);
        tmpScale.setScalar(scale);
        tmpPieceMat.compose(tmpPos, tmpQuat, tmpScale);

        const bounds = kit.boundsFor(piece.id);
        bounds.getCenter(tmpBoxCenter);
        bounds.getSize(tmpBoxSize);
        tmpBoxSize.set(
          Math.max(tmpBoxSize.x, 0.008),
          Math.max(tmpBoxSize.y, 0.004),
          Math.max(tmpBoxSize.z, 0.008),
        );
        tmpBoxMat.compose(tmpBoxCenter, tmpQuat.identity(), tmpBoxSize);
        tmpHitMat.multiplyMatrices(tmpPieceMat, tmpBoxMat);
        mesh.setMatrixAt(i, tmpHitMat);
      }
      mesh.count = entries.length;
      mesh.visible = entries.length > 0;
      mesh.boundingSphere = null;
      if (entries.length > 0) mesh.instanceMatrix.needsUpdate = true;
    };

    writeProxy(hitCityMesh, cityPieces);
    writeProxy(hitOtherMesh, otherPieces);
    hitCityList = cityPieces;
    hitOtherList = otherPieces;
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  });

  // Project instanced board pieces into Feedback Engine strictly during capture (0ms during play).
  $effect(() => {
    const collector: Parameters<typeof table.feedbackCollectors.add>[0] = (activeCamera, width, height, targets) => {
      const mat = new Matrix4();
      const pos = new Vector3();
      const euler = new Euler();
      const quat = new Quaternion();
      const scl = new Vector3();
      for (const piece of visible) {
        const scale = pieceScale(piece);
        if (scale <= 1e-4) continue;
        pos.set(piece.spot.x, piece.spot.y, piece.spot.z);
        euler.set(piece.rx ?? 0, piece.rotation, piece.rz ?? 0, "XYZ");
        quat.setFromEuler(euler);
        scl.setScalar(scale);
        mat.compose(pos, quat, scl);
        const b = kit.boundsFor(piece.id);
        const rect = projectWorldPoints(
          boxCornersWorld(b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z, mat),
          activeCamera,
          width,
          height,
        );
        if (!rect) continue;
        targets.push({
          name: miniatures[piece.id].label + " · " + piece.location,
          source: "src/lib/scene/parts/Miniature.svelte",
          ...rect,
          data: {
            id: piece.id,
            location: piece.location,
            ...(piece.cubeCount ? { cubeCount: piece.cubeCount } : {}),
            ...(piece.team ? { team: piece.team } : {}),
          },
        });
      }
    };
    table.feedbackCollectors.add(collector);
    return () => { table.feedbackCollectors.delete(collector); };
  });

  onDestroy(() => {
    rendererBatch.dispose();
    hitCityMesh.dispose();
    hitOtherMesh.dispose();
    hitBoxGeo.dispose();
    hitBoxMat.dispose();
  });

  $effect(() => {
    table.teamAnchor = team => {
      const piece = visible.find(item => item.team === team && item.city);
      if (piece) return deskToSheet(piece.spot.x, piece.spot.z);
    };
    return () => { table.teamAnchor = undefined; };
  });

  const satelliteCones = $derived(visible.filter(p => p.id === "satellite" && p.scale === undefined));

  function handleProxyHover(proxy: "city" | "other", list: Placement[], instanceId: number | undefined) {
    const piece = instanceId !== undefined ? list[instanceId] : undefined;
    if (!piece) return;
    hoverProxy = proxy;
    if (hoveredKey !== piece.key) setHovered(piece, true);
  }

  function handleProxyLeave(proxy: "city" | "other") {
    if (hoverProxy !== proxy) return;
    hoverProxy = null;
    if (hoveredKey) clearHovered(hoveredKey);
  }
</script>

<T is={rendererBatch.group} dispose={false} />

<T
  is={hitCityMesh}
  dispose={false}
  userData={{ boardTarget: true, ...IGNORE_3D_BOUNDS }}
  onclick={(event) => {
    const piece = event.instanceId !== undefined ? hitCityList[event.instanceId] : undefined;
    if (!piece?.city || piece.scale !== undefined) return;
    event.stopPropagation();
    oncityclick(piece.city, piece.team, piece.id);
  }}
  onpointerenter={(event) => {
    event.stopPropagation();
    handleProxyHover("city", hitCityList, event.instanceId);
  }}
  onpointermove={(event) => {
    event.stopPropagation();
    handleProxyHover("city", hitCityList, event.instanceId);
  }}
  onpointerleave={() => handleProxyLeave("city")}
/>

<T
  is={hitOtherMesh}
  dispose={false}
  userData={IGNORE_3D_BOUNDS}
  onpointerenter={(event) => {
    event.stopPropagation();
    handleProxyHover("other", hitOtherList, event.instanceId);
  }}
  onpointermove={(event) => {
    event.stopPropagation();
    handleProxyHover("other", hitOtherList, event.instanceId);
  }}
  onpointerleave={() => handleProxyLeave("other")}
/>

{#each satelliteCones as sat (sat.key)}
  <T.Mesh
    raycast={() => {}}
    position={[sat.spot.x, sat.spot.y - 0.056 * pieceScale(sat), sat.spot.z]}
    scale={pieceScale(sat)}
    userData={IGNORE_3D_BOUNDS}
    material={kit.satelliteConeMat}
  >
    <T is={kit.satelliteConeGeo} dispose={false} />
  </T.Mesh>
{/each}
