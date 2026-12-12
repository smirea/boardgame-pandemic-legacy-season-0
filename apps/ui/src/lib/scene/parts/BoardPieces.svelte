<script lang="ts">
  import { pack, type Affiliation, type CityId, type RegionId } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { untrack } from "svelte";
  import { DoubleSide } from "three";
  import { CITY_POS, labelOffset, type SheetPoint } from "#lib/board/mapData.ts";
  import { miniatures, type MiniatureId } from "#lib/pieces/inventory.ts";
  import { RESERVE } from "../board.ts";
  import type { Table } from "../table.svelte.ts";
  import { tag3D } from "../feedback3d.ts";
  import { sheetToDesk } from "../layout.ts";
  import type { DeskModels } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import Miniature from "./Miniature.svelte";
  import { createPieceKit } from "./pieceKit.ts";

  export type BoardCityPieces = {
    city: CityId;
    pawns?: number;
    agents?: number;
    cubes?: number;
    surveillance?: number;
    safehouse?: "permanent" | "temporary" | null;
    teamIds?: readonly string[];
    vans?: readonly Affiliation[];
    incidents?: number;
    outbreaks?: number;
    pursuit?: boolean;
    controlCenter?: boolean;
    bugged?: boolean;
    trial?: boolean;
    target?: boolean;
  };

  export type BoardSatellite = {
    region: RegionId;
    angle?: number;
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
    oncityclick?: (city: CityId) => void;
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

  function setHovered(key: string, over: boolean) {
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
      const step = prefersReducedMotion() ? 1 : Math.min(1, delta * 18);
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

  const CUBE_SLOTS = [
    { dx: 28, dy: 1, rot: 0.22 },
    { dx: 48, dy: -2, rot: 0.56 },
    { dx: 36, dy: -20, rot: -0.16 },
  ] as const;

  const VAN_SLOTS = [
    { dx: 26, dy: -26, rot: -0.42 },
    { dx: -28, dy: -26, rot: 0.48 },
    { dx: 0, dy: -33, rot: 0.08 },
  ] as const;

  type Placement = {
    key: string;
    id: MiniatureId;
    spot: ReturnType<typeof sheetToDesk>;
    rotation: number;
    scale?: number;
    location: string;
  };

  function placements(pieces: Props["pieces"], satellites: NonNullable<Props["satellites"]>, checkpoints: NonNullable<Props["checkpoints"]>) {
    const result: Placement[] = [];
    function place(id: MiniatureId, location: string, at: SheetPoint, rotation = 0, lift = 0, index = 0, key = [location, id, index].join(":")) {
      const spot = sheetToDesk(at);
      result.push({ id, location, rotation, key, spot: { ...spot, y: spot.y + lift } });
    }

    for (const item of pieces) {
      const at = CITY_POS[item.city];
      const offset = (x: number, y: number) => ({ x: at.x + x, y: at.y + y });
      const crowded = (item.pawns ?? 0) > 1;
      const west = at.x < 120;
      const eyes = item.surveillance ?? 0;
      for (let i = 0; i < eyes; i++) {
        const dx = i - (eyes - 1) / 2;
        place("surveillance", item.city, offset((crowded ? 72 : 0) + dx * 19, -Math.sign(labelOffset(item.city)) * (28 - 3 * Math.abs(dx))), 0, 0, i);
      }
      if (item.agents) {
        const id = ("agent-" + item.agents) as MiniatureId;
        if (!miniatures[id]) throw new Error("Invalid agent count for " + item.city);
        place(id, item.city, offset(west ? 36 : crowded ? -92 : -53, west && item.cubes ? 28 : 6), 0, 0, 0, "agents:" + item.city);
      }
      for (let i = 0; i < (item.cubes ?? 0); i++) {
        const slot = CUBE_SLOTS[i]!;
        place("cube", item.city, offset(slot.dx, slot.dy), slot.rot, 0, i);
      }
      if (item.safehouse) {
        place(item.safehouse === "permanent" ? "safehouse" : "temporary", item.city, offset(crowded ? -73 : -29, -18));
      }
      item.vans?.forEach((affiliation, i) => {
        const slot = VAN_SLOTS[i % VAN_SLOTS.length]!;
        place(`van-${affiliation}`, item.city, offset(slot.dx, slot.dy), slot.rot, Math.floor(i / VAN_SLOTS.length) * 0.02, i,
          item.teamIds?.[i] ? "team:" + item.teamIds[i] : undefined);
      });
      for (let i = 0; i < (item.incidents ?? 0); i++) place("incident", item.city, offset(-26, 18), 0, i * 0.0032, i);
      for (let i = 0; i < (item.outbreaks ?? 0); i++) place("outbreak", item.city, offset(26, 18), 0, i * 0.0032, i);
      if (item.pursuit) {
        let nearest = Infinity;
        let bearing = 0;
        for (const other of pack.cities) {
          if (other.affiliation !== "soviet" || other.id === item.city) continue;
          const { x, y } = CITY_POS[other.id];
          const distance = Math.hypot(x - at.x, y - at.y);
          if (distance < nearest) {
            nearest = distance;
            bearing = Math.atan2(x - at.x, y - at.y);
          }
        }
        place("pursuit", item.city, offset(-24, -16), bearing);
      }
      if (item.controlCenter) place(item.bugged ? "bugged" : "center", item.city, offset(28, -14));
      if (item.target) place("target", item.city, offset(0, -26), 0, 0.0055);
      else if (item.trial) place("trial", item.city, offset(0, -24), 0, 0.0045);
    }

    for (const satellite of satellites) {
      const center = regionCenter(satellite.region);
      const angle = satellite.angle ?? 0;
      place("satellite", satellite.region, {
        x: center.x + Math.cos(angle) * 46,
        y: center.y + Math.sin(angle) * 46 * 0.72,
      }, Math.PI / 2 - angle, 0.115);
    }

    checkpoints.forEach(([a, b]) => {
      const pa = CITY_POS[a];
      const pb = CITY_POS[b];
      const wrap = Math.abs(pa.x - pb.x) > 900;
      const mid = wrap
        ? { x: pa.x + (pa.x < 400 ? -28 : 28), y: pa.y }
        : { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
      const angle = wrap ? 0 : Math.atan2(-(pb.y - pa.y), pb.x - pa.x);
      place("checkpoint", a + "–" + b, mid, angle + Math.PI / 2);
    });
    return result;
  }

  const supply = sheetToDesk(RESERVE);
  const placed = $derived(placements(pieces, satellites, checkpoints));
  const paths = $derived.by(() => {
    const previous = table.previousBoard;
    if (!previous) return [];
    const old = new Map(placements(previous.pieces, previous.satellites, previous.checkpoints).map((p) => [p.key, p]));
    const moves: { piece: Placement; from: Placement["spot"]; to: Placement["spot"]; returning: boolean }[] = [];
    function travel(piece: Placement, from: Placement["spot"], to: Placement["spot"]) {
      moves.push({ piece, from, to, returning: to === supply });
    }
    for (const piece of placed) {
      const before = old.get(piece.key);
      old.delete(piece.key);
      if (!before) {
        travel(piece, supply, piece.spot);
      } else if (before.id !== piece.id && piece.key.startsWith("agents:")) {
        const from = Number(before.id.at(-1));
        const to = Number(piece.id.at(-1));
        const remaining = from < to ? before : piece;
        travel(remaining, remaining.spot, remaining.spot);
        const delta = { ...piece, key: "moving:" + piece.key, id: ("agent-" + Math.abs(to - from)) as MiniatureId };
        travel(delta, from < to ? supply : piece.spot, from < to ? piece.spot : supply);
      } else {
        travel(piece, before.spot, piece.spot);
      }
    }
    for (const piece of old.values()) travel(piece, piece.spot, supply);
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
      return { ...piece, scale, spot: {
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t + height,
        z: from.z + (to.z - from.z) * t,
      } };
    });
  });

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
      const s = sheetToDesk({ x: CITY_POS[sp.city].x, y: CITY_POS[sp.city].y + 2 });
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
    scale={tokenZoom(key) * (piece.scale ?? 1)}
    userData={tag3D(miniatures[id].label + " · " + piece.location, "src/lib/scene/parts/Miniature.svelte", () => ({
      id, location: piece.location,
    }))}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(key, true);
    }}
    onpointerleave={() => setHovered(key, false)}
  >
    <Miniature {kit} {id} highlighted={hoveredKey === key} onhoverchange={(over) => setHovered(key, over)} />
    {#if id === "satellite"}
      <T.Mesh position.y={-0.056}>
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
      oncityclick?.(lr.city);
    }}
  >
    <T.Mesh position.z={-0.0001}>
      <T.RingGeometry args={[0.011, 0.016, 42]} />
      <T.MeshBasicMaterial color={palette.ink} toneMapped={false}/>
    </T.Mesh>
    <T.RingGeometry args={[0.012, 0.0148, 42]} />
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

<!-- Telemetry hover Risk Spotlights (Incident / Outbreak / Target) -->
{#each renderedSpotlights as sp (sp.city + sp.kind)}
  <T.Mesh position={sp.pos} rotation.x={-Math.PI / 2}>
    <T.RingGeometry args={[0.013, 0.015, 48]} />
    <T.MeshBasicMaterial
      color={sp.kind === "outbreak"
        ? palette.medusa
        : sp.kind === "target"
          ? palette.attention
          : palette.stamp}
      transparent
      opacity={0.92}
      side={DoubleSide}
      depthWrite={false}
      toneMapped={false}
    />
  </T.Mesh>
{/each}
