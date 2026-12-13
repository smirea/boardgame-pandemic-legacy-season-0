<script lang="ts">
  import type { Affiliation, CityId, RegionId, TeamId } from "@repo/game";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { untrack } from "svelte";
  import { DoubleSide } from "three";
  import { CITY_POS, CITY_RIM, labelOffset, type SheetPoint } from "#lib/board/mapData.ts";
  import { miniatures, type MiniatureId } from "#lib/pieces/inventory.ts";
  import { RESERVE } from "../board.ts";
  import type { Table } from "../table.svelte.ts";
  import { IGNORE_3D_BOUNDS, tag3D } from "../feedback3d.ts";
  import { SHEET_SCALE, sheetToDesk } from "../layout.ts";
  import type { DeskModels } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import { tokenLayout } from "../tokenLayout.ts";
  import Miniature from "./Miniature.svelte";
  import { createPieceKit, CUBE_BADGE_WIDTH } from "./pieceKit.ts";

  export type CityPick = (city: CityId, team?: TeamId) => void;

  export type BoardCityPieces = {
    city: CityId;
    pawns?: number;
    agents?: number;
    cubes?: number;
    surveillance?: number;
    safehouse?: "permanent" | "temporary" | null;
    teamIds?: readonly TeamId[];
    vans?: readonly Affiliation[];
    incidents?: number;
    outbreaks?: number;
    pursuit?: boolean;
    exposedIntensity?: number | null;
    controlCenter?: boolean;
    bugged?: boolean;
    trial?: boolean;
    target?: boolean;
  };

  export type BoardSatellite = {
    region: RegionId;
  };

  export type BoardRiskSpotlight = {
    city: CityId;
    pct: number;
    kind: "incident" | "outbreak" | "target";
  };

  type Props = {
    table: Table;
    pieces: readonly BoardCityPieces[];
    satellites?: readonly BoardSatellite[];
    checkpoints?: readonly [CityId, CityId][];
    legalCities?: ReadonlySet<CityId>;
    riskSpotlights?: readonly BoardRiskSpotlight[];
    models: DeskModels;
    palette: Palette;
    onhot?: (hot: boolean) => void;
    oncityclick: CityPick;
  };
  let {
    table,
    pieces,
    satellites = [],
    checkpoints = [],
    legalCities,
    riskSpotlights = [],
    models,
    palette,
    onhot,
    oncityclick,
  }: Props = $props();

  let hoveredKey = $state<string | null>(null);
  let hoverZoom = $state<Record<string, number>>({});

  function setHovered(piece: Placement, over: boolean) {
    const { key, city } = piece;
    if (city && piece.scale === undefined && (over || table.hovered === city)) table.hover(over ? city : null);
    if (over) {
      hoveredKey = key;
      if (hoverZoom[key] === undefined) hoverZoom = { ...hoverZoom, [key]: 1 };
      onhot?.(true);
      invalidate();
    } else {
      if (hoveredKey === key) hoveredKey = null;
      onhot?.(false);
      invalidate();
    }
  }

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

  const { renderer, invalidate } = useThrelte();
  const kit = untrack(() => createPieceKit(palette, models, renderer.capabilities.getMaxAnisotropy()));

  // At this altitude the camera projects each satellite north of its footprint on the folded sheet.
  const satellitePositions: Record<RegionId, SheetPoint> = {
    "north-america": { x: 336, y: 282 },
    "south-america": { x: 432, y: 693 },
    europe: { x: 745, y: 183 },
    africa: { x: 850, y: 604 },
    asia: { x: 1162, y: 420 },
    "pacific-rim": { x: 1465, y: 628 },
  };

  const AGENT_SLOTS = [
    [{ dx: 0, dy: 0, rot: 0 }],
    [
      { dx: -11, dy: 2, rot: -0.18 },
      { dx: 11, dy: -2, rot: 0.24 },
    ],
    [
      { dx: -13, dy: -9, rot: -0.26 },
      { dx: 13, dy: -9, rot: 0.22 },
      { dx: 0, dy: 12, rot: 0.04 },
    ],
  ] as const;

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
    scale?: number;
    cubeCount?: number;
    location: string;
    city?: CityId;
    team?: TeamId;
  };

  function placements(pieces: Props["pieces"], satellites: NonNullable<Props["satellites"]>, checkpoints: NonNullable<Props["checkpoints"]>) {
    const result: Placement[] = [];
    function place(id: MiniatureId, location: string, at: SheetPoint & { size?: number }, rotation = 0, lift = 0, index = 0, identity?: { key?: string; team?: TeamId; cubeCount?: number }) {
      const key = identity?.key ?? [location, id, index].join(":");
      const spot = sheetToDesk(at);
      const city = Object.hasOwn(CITY_POS, location) ? location as CityId : undefined;
      result.push({ id, location, city, ...identity, rotation, key, spot: { ...spot, size: at.size, y: spot.y + lift } });
    }

    const { slot, parkVans, safehouse: houseSpot } = tokenLayout(pieces);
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
      const at = CITY_POS[item.city];
      const west = at.x < 120;
      if (item.agents) {
        const formation = AGENT_SLOTS[item.agents - 1];
        if (!formation) throw new Error("Invalid agent count for " + item.city);
        const halfW = item.agents === 1 ? 13 : 24;
        const halfH = item.agents === 3 ? 22 : item.agents === 2 ? 15 : 13;
        const cluster = slot(item.city, [west ? 45 : -45, 2], halfW, halfH, 0, -2, "agent");
        for (let i = 0; i < formation.length; i++) {
          const { dx, dy, rot } = formation[i]!;
          place("agent", item.city, { x: cluster.x + dx, y: cluster.y + dy }, rot, 0, i);
        }
      }
      const eyes = item.surveillance ?? 0;
      if (eyes) {
        const row = slot(item.city, [0, -Math.sign(labelOffset(item.city)) * (CITY_RIM + 10)], eyes * 10, 10, 0, 0, "eyes");
        for (let i = 0; i < eyes; i++) {
          const dx = i - (eyes - 1) / 2;
          place("surveillance", item.city, { x: row.x + dx * 20, y: row.y }, 0, 0, i);
        }
      }
      if (item.cubes) {
        const halfW = cubeRadius + (item.cubes > 1 ? 10 : 0);
        const halfH = cubeRadius + (item.cubes > 2 ? 10 : 0);
        // The van and Exposed sticker occupy the right edge. Keep the badge below them as the cluster shrinks.
        const cluster = slot(item.city, item.vans?.length && item.exposedIntensity != null
          ? [32, 66] : [20 + halfW, 10 - halfH], halfW, halfH, 0, -3);
        for (let i = 0; i < item.cubes; i++) {
          const { dx, dy, rot } = CUBE_SLOTS[i]!;
          const x = cluster.x + (item.cubes === 1 ? 0 : dx);
          const y = cluster.y + (item.cubes === 3 ? 10 : 0) + dy;
          place("cube", item.city, { x, y }, rot, 0, i, i === 0 ? { cubeCount: item.cubes } : undefined);
        }
      }
      for (let i = 0; i < (item.incidents ?? 0); i++) place("incident", item.city, slot(item.city, [-34, 10], 13, 13), 0, 0, i);
      for (let i = 0; i < (item.outbreaks ?? 0); i++) place("outbreak", item.city, slot(item.city, [34, 10], 13, 13), 0, 0, i);
      if (item.controlCenter) place(item.bugged ? "bugged" : "center", item.city, slot(item.city, [36, -14], 16, 16));
      if (item.target) place("target", item.city, slot(item.city, [0, -28], 10, 10), 0, 0.0055);
      else if (item.trial) place("trial", item.city, slot(item.city, [0, -28], 10, 10), 0, 0.0045);
    }

    for (const satellite of satellites) {
      place("satellite", satellite.region, satellitePositions[satellite.region], Math.PI / 2, 0.115);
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

  const supply = sheetToDesk(RESERVE);
  const placed = $derived(placements(pieces, satellites, checkpoints));
  const paths = $derived.by(() => {
    const previous = table.previousBoard;
    if (!previous) return [];
    const old = new Map(placements(previous.pieces, previous.satellites, previous.checkpoints).map((p) => [p.key, p]));
    const destinations = new Set(placed.map(p => p.key));
    const transfers = [...old.values()].filter(p => !destinations.has(p.key) &&
      (p.id === "checkpoint" || p.id === "temporary" || p.id === "incident"));
    const moves: { piece: Placement; from: Placement["spot"]; to: Placement["spot"]; returning: boolean }[] = [];
    function travel(piece: Placement, from: Placement["spot"], to: Placement["spot"]) {
      moves.push({ piece, from, to, returning: to === supply });
    }
    for (const piece of placed) {
      const before = old.get(piece.key) ?? transfers.find(p => p.id === piece.id && old.has(p.key));
      if (before) old.delete(before.key);
      if (piece.cubeCount) {
        // Only count the cubes still together while the others travel.
        travel({ ...piece, cubeCount: Math.min(before?.cubeCount ?? 0, piece.cubeCount) }, before?.spot ?? supply, piece.spot);
      } else if (!before) {
        travel(piece, supply, piece.spot);
      } else {
        travel(piece, before.spot, piece.spot);
      }
    }
    for (const piece of old.values()) travel(piece.cubeCount ? { ...piece, cubeCount: 0 } : piece, piece.spot, supply);
    return moves;
  });

  const visible = $derived.by(() => {
    if (!paths.length) return placed;
    const p = table.stage.poses.transfer!.p!;
    let stagger = 0;
    return paths.map(({ piece, from, to, returning }) => {
      const distance = Math.hypot(from.x - to.x, from.z - to.z);
      if (!distance) return piece;
      const delay = Math.min(0.24, stagger++ * 0.06);
      const u = Math.min(1, Math.max(0, (p - delay) / (1 - delay)));
      const t = u * u * (3 - 2 * u);
      const height = Math.sin(t * Math.PI) * Math.min(0.092, 0.012 + distance * 0.15);
      const scale = returning ? Math.min(1, (1 - t) * 5) : from === supply ? Math.min(1, t * 5) : 1;
      const size = from.size ?? to.size ?? 1;
      return { ...piece, scale, spot: {
        size: size + ((to.size ?? size) - size) * t,
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t + height,
        z: from.z + (to.z - from.z) * t,
      } };
    });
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
    rotation.y={piece.rotation}
    scale={tokenZoom(key) * (spot.size ?? 1) * (piece.scale ?? 1) * (miniatures[id].kind === "van" ? 0.9 : 1)}
    userData={{ boardTarget: !!piece.city && piece.scale === undefined, ...tag3D(miniatures[id].label + " · " + piece.location, "src/lib/scene/parts/Miniature.svelte", () => ({
      id, location: piece.location,
      ...(piece.cubeCount ? { cubeCount: piece.cubeCount } : {}),
      ...(piece.team ? { team: piece.team } : {}),
    })) }}
    onclick={(event) => {
      if (!piece.city || piece.scale !== undefined) return;
      event.stopPropagation();
      oncityclick(piece.city, piece.team);
    }}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(piece, true);
    }}
    onpointerleave={() => setHovered(piece, false)}
  >
    <Miniature {kit} {id} cubeCount={piece.cubeCount} highlighted={hoveredKey === key} onhoverchange={(over) => setHovered(piece, over)} />
    {#if id === "satellite"}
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
    <T.Mesh position.z={-0.0001}>
      <T.RingGeometry args={[ringRadius, ringRadius + 0.004, 42]} />
      <T.MeshBasicMaterial color={palette.ink} toneMapped={false}/>
    </T.Mesh>
    <T.RingGeometry args={[ringRadius + 0.0008, ringRadius + 0.0032, 42]} />
    <T.MeshBasicMaterial
      color={palette.attention}
      transparent
      opacity={1}
      side={DoubleSide}
      depthWrite={false}
      toneMapped={false}
    />
  </T.Mesh>
{/each}

{#each renderedSpotlights as sp (sp.city + sp.kind)}
  {@const start = Math.PI * (labelOffset(sp.city) < 0 ? 0.75 : -0.25)}
  <T.Mesh position={sp.pos} rotation.x={-Math.PI / 2}>
    {#if sp.kind === "target"}
      <T.Mesh position.z={-0.0001}>
        <T.RingGeometry args={[ringRadius, ringRadius + 0.004, 48, 1, start, 1.5 * Math.PI]} />
        <T.MeshBasicMaterial color={palette.ink} opacity={sp.pct} transparent depthWrite={false} toneMapped={false} />
      </T.Mesh>
      {#each [-1, 1] as side (side)}
        <T.Mesh position.x={side * 0.0175}>
          <T.PlaneGeometry args={[0.008, 0.0025]} />
          <T.MeshBasicMaterial color={palette.ink} opacity={sp.pct} transparent depthWrite={false} toneMapped={false} />
        </T.Mesh>
      {/each}
      <T.RingGeometry args={[ringRadius + 0.0008, ringRadius + 0.0032, 48, 1, start, 1.5 * Math.PI]} />
    {:else}
      <T.RingGeometry args={[ringRadius + 0.0008, ringRadius + 0.0028, 48]} />
    {/if}
    <T.MeshBasicMaterial
      color={sp.kind === "outbreak"
        ? palette.medusa
        : sp.kind === "target"
          ? palette.attention
          : palette.stamp}
      transparent
      opacity={sp.kind === "target" ? sp.pct : 0.92}
      side={DoubleSide}
      depthWrite={false}
      toneMapped={false}
    />
  </T.Mesh>
{/each}
