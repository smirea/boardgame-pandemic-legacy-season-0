<script lang="ts">
  import { pack, type Affiliation, type CityId, type RegionId } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { DoubleSide, type Group, type Object3D } from "three";
  import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
  import { CITY_POS, CITY_TILES, type SheetPoint } from "#lib/board/mapData.ts";
  import { makeCanvas, medallion } from "#lib/board/paint.ts";
  import { tag3D } from "../feedback3d.ts";
  import { sheetToDesk } from "../layout.ts";
  import { cloneEnemyAgentModel, cloneTintedModel, type DeskModels } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import { printed } from "../three.ts";
  import { paintSurveillanceEyeFace } from "./surveillanceEye.ts";
  import SurveillanceEyeToken from "./SurveillanceEyeToken.svelte";

  export type BoardCityPieces = {
    city: CityId;
    agents?: number;
    cubes?: number;
    surveillance?: number;
    safehouse?: "permanent" | "temporary" | null;
    vans?: readonly Affiliation[];
  };

  export type BoardSatellite = {
    region: RegionId;
    angle?: number;
  };

  type Props = {
    pieces: readonly BoardCityPieces[];
    satellites?: readonly BoardSatellite[];
    models: DeskModels;
    palette: Palette;
    onhot?: (hot: boolean) => void;
  };
  let { pieces, satellites = [], models, palette, onhot }: Props = $props();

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
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const print = (canvas: HTMLCanvasElement) => printed(canvas, anisotropy);

  // One shared geometry and one pre-tinted template per piece type so rapid scene changes stay zero-allocation on GPU materials.
  const medusaCubeGeo = new RoundedBoxGeometry(0.0112, 0.0112, 0.0112, 3, 0.0018);

  const { vanBadges, eyeFace } = (() => {
    const paintBadge = (aff: Affiliation) => {
      const { canvas, context: paint } = makeCanvas(96, 96, 2);
      const spec = palette.affiliation[aff];
      medallion(paint, spec.icon, 48, 48, 42, { disc: palette.medallion, glyph: spec.color, rim: palette.margin });
      return print(canvas);
    };
    return {
      vanBadges: {
        allied: paintBadge("allied"),
        neutral: paintBadge("neutral"),
        soviet: paintBadge("soviet"),
      },
      eyeFace: print(paintSurveillanceEyeFace(palette)),
    };
  })();

  const templates = $derived({
    agent: cloneEnemyAgentModel(models.pieces.agent, palette),
    safePerm: cloneTintedModel(models.pieces.safehouse, palette.margin),
    safeTemp: cloneTintedModel(models.pieces.safehouse, palette.blueprint, { opacity: 0.68 }),
    satellite: cloneTintedModel(models.pieces.satellite, palette.blueprint),
    van: {
      allied: cloneTintedModel(models.pieces.van, palette.affiliation.allied.color),
      neutral: cloneTintedModel(models.pieces.van, palette.affiliation.neutral.color),
      soviet: cloneTintedModel(models.pieces.van, palette.affiliation.soviet.color),
    },
  });

  $effect(() => {
    const t = templates;
    invalidate();
    return () => {
      t.agent.dispose();
      t.safePerm.dispose();
      t.safeTemp.dispose();
      t.satellite.dispose();
      t.van.allied.dispose();
      t.van.neutral.dispose();
      t.van.soviet.dispose();
    };
  });

  onDestroy(() => {
    medusaCubeGeo.dispose();
    eyeFace.dispose();
    vanBadges.allied.dispose();
    vanBadges.neutral.dispose();
    vanBadges.soviet.dispose();
  });

  /** Light shallow-material clone so multiple board cities can share one GPU material per piece kind cleanly. */
  function instanceOf(template: Group): Object3D {
    return template.clone(true);
  }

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

  const REGION_CENTERS: Record<RegionId, SheetPoint> = {
    "north-america": regionCenter("north-america"),
    "south-america": regionCenter("south-america"),
    europe: regionCenter("europe"),
    africa: regionCenter("africa"),
    asia: regionCenter("asia"),
    "pacific-rim": regionCenter("pacific-rim"),
  };

  // Place enemy agents on the upper-left city-tile flank, MEDUSA cubes on the upper-right flank,
  // and Team Vans high above so the lower crimson Surveillance Eye arc and city nameplate stay 100% unobstructed.
  const AGENT_SLOTS = [
    { dx: -32, dy: -9, rot: 0.25 },
    { dx: -20, dy: -17, rot: -0.18 },
    { dx: -34, dy: -21, rot: 0.42 },
  ] as const;

  const CUBE_SLOTS = [
    { dx: 30, dy: -8, rot: 0.35 },
    { dx: 41, dy: -15, rot: 0.92 },
    { dx: 35, dy: -11, rot: 0.15, lift: 0.0114 },
  ] as const;

  const VAN_SLOTS = [
    { dx: 26, dy: -26, rot: -0.42 },
    { dx: -28, dy: -26, rot: 0.48 },
    { dx: 0, dy: -33, rot: 0.08 },
  ] as const;

  // Distribute 1–3 crimson Surveillance Eyes evenly along a gently curved elliptical arc
  // right where the printed board's three surveillance dots sit, directly underneath the city tokens and above the nameplate.
  const EYE_ARC_ANGLES: Record<1 | 2 | 3, readonly number[]> = {
    1: [0],
    2: [-0.56, 0.56],
    3: [-1.08, 0, 1.08],
  };

  const renderedEyes = $derived.by(() => {
    const out: { key: string; city: CityId; cityName: string; index: number; pos: [number, number, number] }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.surveillance ?? 0)) as 0 | 1 | 2 | 3;
      if (count === 0) continue;
      const cityName = pack.cityById[entry.city].name;
      const tile = CITY_TILES[entry.city];
      const leftSlot = tile.slots[0]!;
      const midSlot = tile.slots[1] ?? leftSlot;
      const rightSlot = tile.slots[2] ?? midSlot;
      const cx = (leftSlot.x + rightSlot.x) / 2;
      // Anchor the curved crimson Surveillance Eye arc directly above the city nameplate and clear of 1-4 standing operatives.
      const cy = tile.plateTop - 9.4;
      const rx = Math.max(19, (rightSlot.x - leftSlot.x) / 2);
      const ry = 3.2;
      const angles = EYE_ARC_ANGLES[count];
      angles.forEach((theta, i) => {
        const spot = sheetToDesk({
          x: cx + Math.sin(theta) * rx,
          y: cy + Math.cos(theta) * ry,
        });
        out.push({
          key: `${entry.city}-eye-${i}`,
          city: entry.city,
          cityName,
          index: i + 1,
          pos: [spot.x, spot.y, spot.z],
        });
      });
    }
    return out;
  });

  const renderedAgents = $derived.by(() => {
    const out: { key: string; city: CityId; cityName: string; index: number; pos: [number, number, number]; rot: number; obj: Object3D }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.agents ?? 0));
      const base = CITY_POS[entry.city];
      const cityName = pack.cityById[entry.city].name;
      for (let i = 0; i < count; i++) {
        const slot = AGENT_SLOTS[i]!;
        const spot = sheetToDesk({ x: base.x + slot.dx, y: base.y + slot.dy });
        out.push({
          key: `${entry.city}-a-${i}`,
          city: entry.city,
          cityName,
          index: i + 1,
          pos: [spot.x, spot.y, spot.z],
          rot: slot.rot,
          obj: instanceOf(templates.agent.object),
        });
      }
    }
    return out;
  });

  const renderedCubes = $derived.by(() => {
    const out: { key: string; city: CityId; cityName: string; index: number; pos: [number, number, number]; rot: number }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.cubes ?? 0));
      const base = CITY_POS[entry.city];
      const cityName = pack.cityById[entry.city].name;
      for (let i = 0; i < count; i++) {
        const slot = CUBE_SLOTS[i]!;
        const spot = sheetToDesk({ x: base.x + slot.dx, y: base.y + slot.dy });
        const lift = "lift" in slot ? slot.lift : 0;
        out.push({
          key: `${entry.city}-c-${i}`,
          city: entry.city,
          cityName,
          index: i + 1,
          pos: [spot.x, spot.y + 0.0056 + lift, spot.z],
          rot: slot.rot,
        });
      }
    }
    return out;
  });

  const renderedSafehouses = $derived.by(() => {
    const out: { key: string; city: CityId; cityName: string; kind: "permanent" | "temporary"; pos: [number, number, number]; obj: Object3D }[] = [];
    for (const entry of pieces) {
      if (!entry.safehouse) continue;
      const base = CITY_POS[entry.city];
      const cityName = pack.cityById[entry.city].name;
      const spot = sheetToDesk({ x: base.x - 28, y: base.y - 6 });
      const tpl = entry.safehouse === "permanent" ? templates.safePerm.object : templates.safeTemp.object;
      out.push({
        key: `${entry.city}-sh-${entry.safehouse}`,
        city: entry.city,
        cityName,
        kind: entry.safehouse,
        pos: [spot.x, spot.y, spot.z],
        obj: instanceOf(tpl),
      });
    }
    return out;
  });

  const renderedVans = $derived.by(() => {
    const out: { key: string; city: CityId; cityName: string; pos: [number, number, number]; rot: number; aff: Affiliation; obj: Object3D }[] = [];
    for (const entry of pieces) {
      if (!entry.vans?.length) continue;
      const base = CITY_POS[entry.city];
      const cityName = pack.cityById[entry.city].name;
      entry.vans.slice(0, 3).forEach((aff, i) => {
        const slot = VAN_SLOTS[i]!;
        const spot = sheetToDesk({ x: base.x + slot.dx, y: base.y + slot.dy });
        out.push({
          key: `${entry.city}-v-${aff}-${i}`,
          city: entry.city,
          cityName,
          pos: [spot.x, spot.y, spot.z],
          rot: slot.rot,
          aff,
          obj: instanceOf(templates.van[aff].object),
        });
      });
    }
    return out;
  });

  const renderedSatellites = $derived.by(() =>
    satellites.map((sat) => {
      const center = REGION_CENTERS[sat.region];
      const angle = sat.angle ?? 0;
      const orbitR = 46;
      const spot = sheetToDesk({
        x: center.x + Math.cos(angle) * orbitR,
        y: center.y + Math.sin(angle) * orbitR * 0.72,
      });
      return {
        key: sat.region,
        pos: [spot.x, spot.y + 0.115, spot.z] as [number, number, number],
        groundY: spot.y,
        rotY: -angle + Math.PI / 2,
        obj: instanceOf(templates.satellite.object),
      };
    }),
  );

  $effect(() => {
    void renderedAgents;
    void renderedCubes;
    void renderedEyes;
    void renderedSafehouses;
    void renderedVans;
    void renderedSatellites;
    invalidate();
  });
</script>

{#each renderedAgents as agent (agent.key)}
  {@const z = tokenZoom(agent.key)}
  <T.Group
    position={[agent.pos[0], agent.pos[1] + tokenLift(agent.key), agent.pos[2]]}
    rotation.y={agent.rot}
    scale={0.96 * z}
    userData={tag3D(`EnemyAgent · ${agent.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:349", () => ({
      city: agent.city,
      cityName: agent.cityName,
      index: agent.index,
    }))}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(agent.key, true);
    }}
    onpointerleave={() => setHovered(agent.key, false)}
  >
    <!-- Subtle crimson-and-brass contact collar so dark Soviet spy coats pop clearly over any city tile -->
    <T.Mesh position.y={0.0005} castShadow receiveShadow>
      <T.CylinderGeometry args={[0.0072, 0.0076, 0.001, 24]} />
      <T.MeshStandardMaterial color={palette.stampDeep} roughness={0.42} />
    </T.Mesh>
    <T.Mesh position.y={0.0011} rotation.x={Math.PI / 2}>
      <T.TorusGeometry args={[0.0071, 0.00045, 8, 24]} />
      <T.MeshStandardMaterial color={palette.foil} roughness={0.26} metalness={0.78} />
    </T.Mesh>
    <T is={agent.obj} dispose={false} />
  </T.Group>
{/each}

{#each renderedEyes as eye (eye.key)}
  {@const z = tokenZoom(eye.key)}
  <SurveillanceEyeToken
    position={[eye.pos[0], eye.pos[1] + tokenLift(eye.key), eye.pos[2]]}
    face={eyeFace}
    {palette}
    scale={0.78 * z}
    highlighted={hoveredKey === eye.key}
    feedbackTag={{
      name: `SurveillanceEye · ${eye.cityName}`,
      source: "src/lib/scene/parts/SurveillanceEyeToken.svelte:29",
      data: () => ({ city: eye.city, cityName: eye.cityName, index: eye.index }),
    }}
    onhoverchange={(over) => setHovered(eye.key, over)}
  />
{/each}

{#each renderedCubes as cube (cube.key)}
  {@const z = tokenZoom(cube.key)}
  <T.Mesh
    position={[cube.pos[0], cube.pos[1] + tokenLift(cube.key), cube.pos[2]]}
    rotation.y={cube.rot}
    scale={z}
    userData={tag3D(`MedusaCube · ${cube.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:392", () => ({
      city: cube.city,
      cityName: cube.cityName,
      index: cube.index,
    }))}
    castShadow
    receiveShadow
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(cube.key, true);
    }}
    onpointerleave={() => setHovered(cube.key, false)}
  >
    <T is={medusaCubeGeo} dispose={false} />
    <T.MeshStandardMaterial
      color={palette.medusa}
      emissive={palette.medusa}
      emissiveIntensity={hoveredKey === cube.key ? 0.65 : 0.42}
      roughness={0.22}
      metalness={0.08}
      transparent
      opacity={0.9}
    />
  </T.Mesh>
{/each}

{#each renderedSafehouses as house (house.key)}
  {@const z = tokenZoom(house.key)}
  <T.Group
    position={[house.pos[0], house.pos[1] + tokenLift(house.key), house.pos[2]]}
    rotation.y={-0.3}
    scale={0.92 * z}
    userData={tag3D(`Safehouse · ${house.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:421", () => ({
      city: house.city,
      cityName: house.cityName,
      kind: house.kind,
    }))}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(house.key, true);
    }}
    onpointerleave={() => setHovered(house.key, false)}
  >
    <T is={house.obj} dispose={false} />
  </T.Group>
{/each}

{#each renderedVans as van (van.key)}
  {@const z = tokenZoom(van.key)}
  <T.Group
    position={[van.pos[0], van.pos[1] + tokenLift(van.key), van.pos[2]]}
    rotation.y={van.rot}
    scale={0.9 * z}
    userData={tag3D(`TeamVan · ${van.aff} (${van.cityName})`, "src/lib/scene/parts/BoardPieces.svelte:441", () => ({
      city: van.city,
      cityName: van.cityName,
      affiliation: van.aff,
    }))}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(van.key, true);
    }}
    onpointerleave={() => setHovered(van.key, false)}
  >
    <T is={van.obj} dispose={false} />
    <T.Mesh position={[-0.002, 0.0095, 0.0079]}>
      <T.CircleGeometry args={[0.0038, 20]} />
      <T.MeshStandardMaterial map={vanBadges[van.aff]} roughness={0.4} side={DoubleSide} />
    </T.Mesh>
    <T.Mesh position={[-0.002, 0.0095, -0.0079]} rotation.y={Math.PI}>
      <T.CircleGeometry args={[0.0038, 20]} />
      <T.MeshStandardMaterial map={vanBadges[van.aff]} roughness={0.4} side={DoubleSide} />
    </T.Mesh>
  </T.Group>
{/each}

{#each renderedSatellites as sat (sat.key)}
  {@const z = tokenZoom(sat.key)}
  <T.Group
    position={[sat.pos[0], sat.pos[1] + tokenLift(sat.key), sat.pos[2]]}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(sat.key, true);
    }}
    onpointerleave={() => setHovered(sat.key, false)}
  >
    <T.Group
      rotation={[0.24, sat.rotY, -0.18]}
      scale={1.15 * z}
      userData={tag3D(`ReconSatellite · ${sat.key}`, "src/lib/scene/parts/BoardPieces.svelte:473", () => ({
        region: sat.key,
      }))}
    >
      <T is={sat.obj} dispose={false} />
    </T.Group>
    <!-- Translucent cyan orbital reconnaissance beam reaching from satellite down to folded paper -->
    <T.Mesh position.y={-0.056}>
      <T.ConeGeometry args={[0.044, 0.112, 28, 1, true]} />
      <T.MeshBasicMaterial
        color={palette.blueprint}
        transparent
        opacity={0.14}
        side={DoubleSide}
        depthWrite={false}
        toneMapped={false}
      />
    </T.Mesh>
  </T.Group>
{/each}
