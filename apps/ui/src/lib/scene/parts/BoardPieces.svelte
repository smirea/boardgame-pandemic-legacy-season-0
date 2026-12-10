<script lang="ts">
  import { pack, type Affiliation, type CityId, type RegionId } from "@repo/game";
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { DoubleSide, type Group, type Object3D } from "three";
  import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
  import { CITY_POS, type SheetPoint } from "#lib/board/mapData.ts";
  import { makeCanvas, medallion } from "#lib/board/paint.ts";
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
    sharedStandCounts?: Readonly<Record<string, number>>;
    models: DeskModels;
    palette: Palette;
  };
  let { pieces, satellites = [], sharedStandCounts = {}, models, palette }: Props = $props();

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

  // Offsets in sheet pixels relative to CITY_POS so pieces cluster crisply around each city's name strip without colliding with standees.
  const AGENT_SLOTS = [
    { dx: -24, dy: 14, rot: 0.25 },
    { dx: -11, dy: 19, rot: -0.18 },
    { dx: 3, dy: 15, rot: 0.42 },
  ] as const;

  const CUBE_SLOTS = [
    { dx: 22, dy: 12, rot: 0.35 },
    { dx: 34, dy: 17, rot: 0.92 },
    { dx: 27, dy: 14, rot: 0.15, lift: 0.0114 },
  ] as const;

  const VAN_SLOTS = [
    { dx: 26, dy: -16, rot: -0.42 },
    { dx: -28, dy: -16, rot: 0.48 },
    { dx: 0, dy: -26, rot: 0.08 },
  ] as const;

  // Upper-right flank slots strictly above every city nameplate (dy <= 0) and clear of the top-left medallion;
  // cities hosting a 2–4 seat shared stand push Eyes further east so the plinth & attention ring never touch an Eye.
  const EYE_SLOTS: Record<1 | 2 | 3, readonly { dx: number; dy: number }[]> = {
    1: [{ dx: 27, dy: -6 }],
    2: [
      { dx: 24, dy: -20 },
      { dx: 33, dy: -1 },
    ],
    3: [
      { dx: 24, dy: -29 },
      { dx: 41, dy: -18 },
      { dx: 37, dy: 0 },
    ],
  };

  const renderedEyes = $derived.by(() => {
    const out: { key: string; pos: [number, number, number] }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.surveillance ?? 0)) as 0 | 1 | 2 | 3;
      if (count === 0) continue;
      const base = CITY_POS[entry.city];
      const sharing = sharedStandCounts[entry.city] ?? 0;
      const extraX = sharing >= 4 ? 22 : sharing === 3 ? 18 : sharing === 2 ? 14 : 0;
      const slots = EYE_SLOTS[count];
      slots.forEach((slot, i) => {
        const dropTop = sharing >= 3 && count === 3 && i === 0;
        const spot = sheetToDesk({
          x: base.x + slot.dx + extraX - (dropTop ? 2 : 0),
          y: base.y + slot.dy + (dropTop ? 7 : 0),
        });
        out.push({
          key: `${entry.city}-eye-${i}`,
          pos: [spot.x, spot.y, spot.z],
        });
      });
    }
    return out;
  });

  const renderedAgents = $derived.by(() => {
    const out: { key: string; pos: [number, number, number]; rot: number; obj: Object3D }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.agents ?? 0));
      const base = CITY_POS[entry.city];
      for (let i = 0; i < count; i++) {
        const slot = AGENT_SLOTS[i]!;
        const spot = sheetToDesk({ x: base.x + slot.dx, y: base.y + slot.dy });
        out.push({
          key: `${entry.city}-a-${i}`,
          pos: [spot.x, spot.y, spot.z],
          rot: slot.rot,
          obj: instanceOf(templates.agent.object),
        });
      }
    }
    return out;
  });

  const renderedCubes = $derived.by(() => {
    const out: { key: string; pos: [number, number, number]; rot: number }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.cubes ?? 0));
      const base = CITY_POS[entry.city];
      for (let i = 0; i < count; i++) {
        const slot = CUBE_SLOTS[i]!;
        const spot = sheetToDesk({ x: base.x + slot.dx, y: base.y + slot.dy });
        const lift = "lift" in slot ? slot.lift : 0;
        out.push({
          key: `${entry.city}-c-${i}`,
          pos: [spot.x, spot.y + 0.0056 + lift, spot.z],
          rot: slot.rot,
        });
      }
    }
    return out;
  });

  const renderedSafehouses = $derived.by(() => {
    const out: { key: string; pos: [number, number, number]; obj: Object3D }[] = [];
    for (const entry of pieces) {
      if (!entry.safehouse) continue;
      const base = CITY_POS[entry.city];
      const spot = sheetToDesk({ x: base.x - 28, y: base.y - 6 });
      const tpl = entry.safehouse === "permanent" ? templates.safePerm.object : templates.safeTemp.object;
      out.push({
        key: `${entry.city}-sh-${entry.safehouse}`,
        pos: [spot.x, spot.y, spot.z],
        obj: instanceOf(tpl),
      });
    }
    return out;
  });

  const renderedVans = $derived.by(() => {
    const out: { key: string; pos: [number, number, number]; rot: number; aff: Affiliation; obj: Object3D }[] = [];
    for (const entry of pieces) {
      if (!entry.vans?.length) continue;
      const base = CITY_POS[entry.city];
      entry.vans.slice(0, 3).forEach((aff, i) => {
        const slot = VAN_SLOTS[i]!;
        const spot = sheetToDesk({ x: base.x + slot.dx, y: base.y + slot.dy });
        out.push({
          key: `${entry.city}-v-${aff}-${i}`,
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
  <T.Group position={agent.pos} rotation.y={agent.rot} scale={0.96}>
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
  <SurveillanceEyeToken position={eye.pos} face={eyeFace} {palette} scale={0.86} />
{/each}

{#each renderedCubes as cube (cube.key)}
  <T.Mesh position={cube.pos} rotation.y={cube.rot} castShadow receiveShadow>
    <T is={medusaCubeGeo} dispose={false} />
    <T.MeshStandardMaterial
      color={palette.medusa}
      emissive={palette.medusa}
      emissiveIntensity={0.42}
      roughness={0.22}
      metalness={0.08}
      transparent
      opacity={0.9}
    />
  </T.Mesh>
{/each}

{#each renderedSafehouses as house (house.key)}
  <T.Group position={house.pos} rotation.y={-0.3} scale={0.92}>
    <T is={house.obj} dispose={false} />
  </T.Group>
{/each}

{#each renderedVans as van (van.key)}
  <T.Group position={van.pos} rotation.y={van.rot} scale={0.9}>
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
  <T.Group position={sat.pos}>
    <T.Group rotation={[0.24, sat.rotY, -0.18]} scale={1.15}>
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
