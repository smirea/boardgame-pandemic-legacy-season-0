<script lang="ts">
  import type { CityId, RegionId, TeamId } from "@repo/game";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { DoubleSide, Vector3 } from "three";
  import { CITY_POS, CITY_RIM, labelOffset, type SheetPoint } from "#lib/board/mapData.ts";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import { miniatures, type MiniatureId } from "#lib/pieces/inventory.ts";
  import { RESERVE, type BoardCityPieces, type BoardSatellite } from "../board.ts";
  import type { Table } from "../table.svelte.ts";
  import { IGNORE_3D_BOUNDS, tag3D } from "../feedback3d.ts";
  import { deskToSheet, foldHeight, SHEET_SCALE, sheetToDesk } from "../layout.ts";
  import { supplyAnchor, type SupplyGroup, type SupplySlot } from "../supplyShelf.ts";
  import type { Palette } from "../palette.ts";
  import { tokenLayout } from "../tokenLayout.ts";
  import Miniature from "./Miniature.svelte";
  import { type PieceKit, CUBE_BADGE_WIDTH } from "./pieceKit.ts";

  export type CityPick = (city: CityId, team?: TeamId, piece?: MiniatureId) => void;

  export type BoardRiskSpotlight = {
    city: CityId;
    pct: number;
    kind: "incident" | "outbreak" | "target" | "chance-high" | "chance-mid" | "chance-low" | "card";
  };

  type Props = {
    table: Table;
    pieces: readonly BoardCityPieces[];
    stickers?: MapStickerState;
    satellites?: readonly BoardSatellite[];
    checkpoints?: readonly [CityId, CityId][];
    legalCities?: ReadonlySet<CityId>;
    riskSpotlights?: readonly BoardRiskSpotlight[];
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
    legalCities,
    riskSpotlights = [],
    kit,
    shelf,
    palette,
    onhot,
    oncityclick,
  }: Props = $props();

  let hoveredKey = $state<string | null>(null);
  let hoveredSpot: { x: number; y: number; z: number } | null = null;
  let hoverZoom = $state<Record<string, number>>({});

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
          const point = new Vector3(x, y, z).project(camera.current);
          return { x: (1 + point.x) * width / 2, y: (1 - point.y) * height / 2 };
        },
      };
    } else if (!over && table.hoveredPiece?.key === key) table.hover(null);
    if (over) {
      hoveredKey = key;
      hoveredSpot = { x: piece.spot.x, y: piece.spot.y, z: piece.spot.z };
      if (hoverZoom[key] === undefined) hoverZoom = { ...hoverZoom, [key]: 1 };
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

  function tokenZoom(key: string): number {
    return hoverZoom[key] ?? 1;
  }

  function tokenLift(key: string): number {
    return Math.max(0, (tokenZoom(key) - 1) / 0.38) * 0.0042;
  }

  useTask(
    (delta) => {
      const keys = Object.keys(hoverZoom);
      if (keys.length === 0) return;
      const step = table.reduced ? 1 : Math.min(1, delta * 18);
      let changed = false;
      const next: Record<string, number> = {};
      for (const k of keys) {
        const cur = hoverZoom[k] ?? 1;
        const target = hoveredKey === k ? 1.38 : 1;
        const updated = Math.abs(target - cur) < 0.004 ? target : cur + (target - cur) * step;
        if (updated !== cur) changed = true;
        if (updated > 1.001 || hoveredKey === k) next[k] = updated;
      }
      if (changed || Object.keys(next).length !== keys.length) {
        hoverZoom = next;
        invalidate();
      }
    },
    { autoInvalidate: false },
  );

  const { camera, invalidate } = useThrelte();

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

  function placements(pieces: Props["pieces"], stickers: Props["stickers"], satellites: NonNullable<Props["satellites"]>, checkpoints: NonNullable<Props["checkpoints"]>, groups: readonly SupplyGroup[]) {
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

  $effect(() => {
    table.teamAnchor = team => {
      const piece = visible.find(item => item.team === team && item.city);
      if (piece) return deskToSheet(piece.spot.x, piece.spot.z);
    };
    return () => { table.teamAnchor = undefined; };
  });

  const ringRadius = CITY_RIM * SHEET_SCALE;
  const renderedLegalRings = $derived.by(() => {
    if (!legalCities || legalCities.size === 0) return [];
    const list: { city: CityId; pos: [number, number, number] }[] = [];
    for (const cid of legalCities) {
      const s = sheetToDesk(CITY_POS[cid]);
      list.push({ city: cid, pos: [s.x, s.y + 0.0022, s.z] });
    }
    return list;
  });

  const dualRisks = $derived(new Set(riskSpotlights.filter(r => r.kind === "outbreak" &&
    riskSpotlights.some(other => other.city === r.city && other.kind === "incident")).map(r => r.city)));
  const renderedSpotlights = $derived.by(() =>
    riskSpotlights.map((sp) => {
      const s = sheetToDesk(CITY_POS[sp.city]);
      return {
        ...sp,
        pos: [s.x, s.y + 0.0032, s.z] as [number, number, number],
      };
    }),
  );

  $effect(() => {
    void placed;
    void renderedLegalRings;
    void renderedSpotlights;
    invalidate();
  });
</script>

{#each visible as piece (piece.key)}
  {@const { id, spot, key } = piece}
  <T.Group
    position={[spot.x, spot.y + tokenLift(key), spot.z]}
    rotation={[piece.rx ?? 0, piece.rotation, piece.rz ?? 0]}
    scale={tokenZoom(key) * (spot.size ?? 1) * (piece.scale ?? 1) * boardScale(id)}
    userData={{ boardTarget: !!piece.city && piece.scale === undefined, ...tag3D(miniatures[id].label + " · " + piece.location, "src/lib/scene/parts/Miniature.svelte", () => ({
      id, location: piece.location,
      ...(piece.cubeCount ? { cubeCount: piece.cubeCount } : {}),
      ...(piece.team ? { team: piece.team } : {}),
    })) }}
    onclick={(event) => {
      if (!piece.city || piece.scale !== undefined) return;
      event.stopPropagation();
      oncityclick(piece.city, piece.team, id);
    }}
    onpointermove={(event) => event.stopPropagation()}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(piece, true);
    }}
    onpointerleave={() => setHovered(piece, false)}
  >
    <Miniature {kit} {id} cubeCount={piece.cubeCount} highlighted={hoveredKey === key} onhoverchange={(over) => setHovered(piece, over)} />
    {#if id === "satellite" && piece.scale === undefined}
      <T.Mesh raycast={() => {}} position.y={-0.056} userData={IGNORE_3D_BOUNDS}>
        <T.ConeGeometry args={[0.044, 0.112, 28, 1, true]} />
        <T.MeshBasicMaterial color={palette.blueprint} transparent opacity={0.14} side={DoubleSide} depthWrite={false} toneMapped={false} />
      </T.Mesh>
    {/if}
  </T.Group>
{/each}

{#each renderedLegalRings as lr (lr.city)}
  <T.Mesh
    position={lr.pos}
    rotation.x={-Math.PI / 2}
    onclick={(event) => {
      event.stopPropagation();
      oncityclick(lr.city);
    }}
  >
    <T.RingGeometry args={[ringRadius, ringRadius + 0.004, 42]} />
    <T.MeshBasicMaterial transparent opacity={0} side={DoubleSide} depthWrite={false} />
  </T.Mesh>
{/each}

{#each renderedSpotlights as sp (sp.city + sp.kind)}
  {@const start = Math.PI * (labelOffset(sp.city) < 0 ? 0.75 : -0.25)}
  {@const flashpoint = sp.kind === "outbreak" || sp.kind === "incident"}
  {@const split = flashpoint && dualRisks.has(sp.city)}
  {@const arcStart = split && sp.kind === "outbreak" ? Math.PI : 0}
  {@const arcLength = split ? Math.PI : 2 * Math.PI}
  {@const stroke = flashpoint ? 0.005 : sp.kind === "chance-high" ? 0.004 : sp.kind === "chance-mid" ? 0.003 : 0.002}
  <T.Mesh position={sp.pos} rotation.x={-Math.PI / 2}>
    {#if sp.kind === "target"}
      <T.Mesh position.z={-0.0001}>
        <T.RingGeometry args={[ringRadius, ringRadius + 0.004, 48, 1, start, 1.5 * Math.PI]} />
        <T.MeshBasicMaterial color={palette.ink} opacity={sp.pct} transparent depthWrite={false} toneMapped={false} />
      </T.Mesh>
      {#each [-1, 1] as side (side)}
        <T.Mesh position.x={side * (ringRadius + 0.004)}>
          <T.PlaneGeometry args={[0.008, 0.0025]} />
          <T.MeshBasicMaterial color={palette.ink} opacity={sp.pct} transparent depthWrite={false} toneMapped={false} />
        </T.Mesh>
      {/each}
      <T.RingGeometry args={[ringRadius + 0.0008, ringRadius + 0.0032, 48, 1, start, 1.5 * Math.PI]} />
    {:else}
      {#if flashpoint}
        <T.Mesh position.z={-0.0001}>
          <T.RingGeometry args={[ringRadius, ringRadius + stroke + 0.002, 48, 1, arcStart, arcLength]} />
          <T.MeshBasicMaterial color={palette.ink} toneMapped={false} />
        </T.Mesh>
      {/if}
      <T.RingGeometry args={[ringRadius + 0.0008, ringRadius + 0.0008 + stroke, 48, 1, arcStart, arcLength]} />
    {/if}
    <T.MeshBasicMaterial
      color={sp.kind === "outbreak"
        ? palette.medusa
        : sp.kind === "target" || sp.kind === "card"
          ? palette.attention
          : sp.kind === "chance-high"
            ? palette.stampDeep
            : sp.kind === "chance-mid"
              ? palette.warning
              : sp.kind === "chance-low"
                ? palette.inkMuted
                : palette.stamp}
      transparent
      opacity={sp.kind === "target" ? sp.pct : sp.kind === "chance-low" ? 0.7 : 0.92}
      side={DoubleSide}
      depthWrite={false}
      toneMapped={false}
    />
  </T.Mesh>
{/each}
