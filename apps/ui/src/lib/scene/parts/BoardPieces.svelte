<script lang="ts">
  import { pack, type Affiliation, type CityId, type RegionId } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { DoubleSide, type Group, type Object3D } from "three";
  import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
  import { CITY_POS, labelOffset, type SheetPoint } from "#lib/board/mapData.ts";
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
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const print = (canvas: HTMLCanvasElement) => printed(canvas, anisotropy);

  // One shared geometry and one pre-tinted template per piece type so rapid scene changes stay zero-allocation on GPU materials.
  const medusaCubeGeo = new RoundedBoxGeometry(0.0112, 0.0112, 0.0112, 3, 0.0018);

  const agentCounts=[1,2,3].map(n=>{
    const {canvas,context}=makeCanvas(96,96,2);
    context.fillStyle=n===3?palette.stampDeep:palette.ink;
    context.fillRect(0,0,96,96);
    context.strokeStyle=n===3?palette.margin:palette.foil;
    context.lineWidth=6;
    context.beginPath();
    context.arc(48,48,44,0,Math.PI*2);
    context.stroke();
    context.fillStyle=palette.margin;
    context.font=`800 87px ${palette.font.display}`;
    context.textAlign="center";
    context.textBaseline="middle";
    context.fillText(String(n),48,53);
    return print(canvas);
  });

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
    agentCounts.forEach(face=>face.dispose());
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

  const renderedEyes = $derived.by(() => {
    const out: { key: string; city: CityId; cityName: string; index: number; pos: [number, number, number] }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.surveillance ?? 0)) as 0 | 1 | 2 | 3;
      if (count === 0) continue;
      const cityName = pack.cityById[entry.city].name;
      const city = CITY_POS[entry.city];
      for(let i=0;i<count;i++){
        const column=i-(count-1)/2;
        const spot=sheetToDesk({
          x:city.x+column*19,
          y:city.y-Math.sign(labelOffset(entry.city))*(25-3*Math.abs(column)),
        });
        out.push({
          key: `${entry.city}-eye-${i}`,
          city: entry.city,
          cityName,
          index: i + 1,
          pos: [spot.x, spot.y, spot.z],
        });
      }
    }
    return out;
  });

  const renderedAgents = $derived.by(() => pieces.flatMap(entry=>{
    const count=entry.agents ?? 0;
    if(!count) return [];
    const face=agentCounts[count-1];
    if(!face) throw new Error("Invalid agent count for "+entry.city);
    const base=CITY_POS[entry.city];
    const spot=sheetToDesk({ x: base.x - 45, y: base.y + 1 });
    return [{
      key:entry.city+"-agents",city:entry.city,cityName:pack.cityById[entry.city].name,
      count,face,spot,obj:instanceOf(templates.agent.object)
    }];
  }));

  const renderedCubes = $derived.by(() => {
    const out: { key: string; city: CityId; cityName: string; index: number; pos: [number, number, number]; rot: number }[] = [];
    for (const entry of pieces) {
      const count = Math.min(3, Math.max(0, entry.cubes ?? 0));
      const base = CITY_POS[entry.city];
      const cityName = pack.cityById[entry.city].name;
      for (let i = 0; i < count; i++) {
        const slot = CUBE_SLOTS[i]!;
        const spot = sheetToDesk({ x: base.x + slot.dx, y: base.y + slot.dy });
        out.push({
          key: `${entry.city}-c-${i}`,
          city: entry.city,
          cityName,
          index: i + 1,
          pos: [spot.x, spot.y + 0.0056, spot.z],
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

  // Roadblock checkpoints straddling exact route midpoints between connected cities.
  const renderedCheckpoints = $derived.by(() =>
    checkpoints.map(([a, b], idx) => {
      const pa = CITY_POS[a];
      const pb = CITY_POS[b];
      const wrap = Math.abs(pa.x - pb.x) > 900;
      const mid: SheetPoint = wrap
        ? { x: pa.x + (pa.x < 400 ? -28 : 28), y: pa.y }
        : { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
      const spot = sheetToDesk(mid);
      const angle = wrap ? 0 : Math.atan2(-(pb.y - pa.y), pb.x - pa.x);
      return {
        key: `cp-${a}-${b}-${idx}`,
        a,
        b,
        pos: [spot.x, spot.y + 0.0045, spot.z] as [number, number, number],
        rotY: angle + Math.PI / 2,
      };
    }),
  );

  // Additional sculpted 3D campaign tokens per city: Incidents, Outbreaks, Pursuit + nearest-Soviet bearing, Control Center, Trial/Target beacons.
  const renderedExtras = $derived.by(() => {
    const incidents: { key: string; city: CityId; cityName: string; pos: [number, number, number] }[] = [];
    const outbreaks: { key: string; city: CityId; cityName: string; pos: [number, number, number] }[] = [];
    const pursuits: { key: string; city: CityId; cityName: string; pos: [number, number, number]; rotY: number }[] = [];
    const controls: { key: string; city: CityId; cityName: string; bugged: boolean; pos: [number, number, number] }[] = [];
    const beacons: { key: string; city: CityId; cityName: string; kind: "target" | "trial"; pos: [number, number, number] }[] = [];

    for (const entry of pieces) {
      const at = CITY_POS[entry.city];
      const cityName = pack.cityById[entry.city].name;
      const incCount = Math.min(3, entry.incidents ?? 0);
      for (let i = 0; i < incCount; i++) {
        const s = sheetToDesk({ x: at.x - 26, y: at.y + 18 });
        incidents.push({
          key: `inc-${entry.city}-${i}`,
          city: entry.city,
          cityName,
          pos: [s.x, s.y + 0.002 + i * 0.0032, s.z],
        });
      }
      const outCount = Math.min(3, entry.outbreaks ?? 0);
      for (let i = 0; i < outCount; i++) {
        const s = sheetToDesk({ x: at.x + 26, y: at.y + 18 });
        outbreaks.push({
          key: `out-${entry.city}-${i}`,
          city: entry.city,
          cityName,
          pos: [s.x, s.y + 0.002 + i * 0.0032, s.z],
        });
      }
      if (entry.pursuit) {
        const s = sheetToDesk({ x: at.x - 24, y: at.y - 16 });
        let bestDist = Infinity;
        let rotY = 0;
        for (const other of pack.cities) {
          if (other.affiliation !== "soviet" || other.id === entry.city) continue;
          const o = CITY_POS[other.id];
          const d = Math.hypot(o.x - at.x, o.y - at.y);
          if (d < bestDist) {
            bestDist = d;
            rotY = Math.atan2(o.x - at.x, o.y - at.y);
          }
        }
        pursuits.push({
          key: `pursuit-${entry.city}`,
          city: entry.city,
          cityName,
          pos: [s.x, s.y + 0.006, s.z],
          rotY,
        });
      }
      if (entry.controlCenter) {
        const s = sheetToDesk({ x: at.x + 28, y: at.y - 14 });
        controls.push({
          key: `cc-${entry.city}`,
          city: entry.city,
          cityName,
          bugged: Boolean(entry.bugged),
          pos: [s.x, s.y + 0.005, s.z],
        });
      }
      if (entry.target) {
        const s = sheetToDesk({ x: at.x, y: at.y - 26 });
        beacons.push({
          key: `target-${entry.city}`,
          city: entry.city,
          cityName,
          kind: "target",
          pos: [s.x, s.y + 0.011, s.z],
        });
      } else if (entry.trial) {
        const s = sheetToDesk({ x: at.x, y: at.y - 24 });
        beacons.push({
          key: `trial-${entry.city}`,
          city: entry.city,
          cityName,
          kind: "trial",
          pos: [s.x, s.y + 0.01, s.z],
        });
      }
    }
    return { incidents, outbreaks, pursuits, controls, beacons };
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
    void renderedAgents;
    void renderedCubes;
    void renderedEyes;
    void renderedSafehouses;
    void renderedVans;
    void renderedSatellites;
    void renderedCheckpoints;
    void renderedExtras;
    void renderedLegalRings;
    void renderedSpotlights;
    invalidate();
  });
</script>

{#each renderedAgents as agent (agent.key)}
  {@const z = tokenZoom(agent.key)}
  <T.Group
    position={[agent.spot.x, agent.spot.y + tokenLift(agent.key), agent.spot.z]}
    scale={z}
    userData={tag3D(`EnemyAgent · ${agent.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:349", () => ({
      city: agent.city,
      cityName: agent.cityName,
      count: agent.count,
    }))}
    onpointerenter={(event) => {
      event.stopPropagation();
      setHovered(agent.key, true);
    }}
    onpointerleave={() => setHovered(agent.key, false)}
  >
    <T.Group scale={1.12} rotation.y={-0.24}>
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
    <T.Group position={[0.011,0.0042,0.0005]}>
      <T.Mesh castShadow>
        <T.CylinderGeometry args={[0.0082,0.0084,0.0035,28]}/>
        <T.MeshStandardMaterial color={palette.ink} roughness={0.53}/>
      </T.Mesh>
      <T.Mesh position.y={0.0018} rotation.x={-Math.PI/2}>
        <T.CircleGeometry args={[0.0082,28]}/>
        <T.MeshBasicMaterial map={agent.face} toneMapped={false}/>
      </T.Mesh>
    </T.Group>
  </T.Group>
{/each}

{#each renderedEyes as eye (eye.key)}
  {@const z = tokenZoom(eye.key)}
  <SurveillanceEyeToken
    position={[eye.pos[0], eye.pos[1] + tokenLift(eye.key), eye.pos[2]]}
    face={eyeFace}
    {palette}
    scale={0.9 * z}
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

<!-- Crimson enamel Incident discs -->
{#each renderedExtras.incidents as inc (inc.key)}
  <T.Mesh
    position={inc.pos}
    castShadow
    receiveShadow
    userData={tag3D(`IncidentToken · ${inc.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:520", () => ({
      city: inc.city,
    }))}
  >
    <T.CylinderGeometry args={[0.0072, 0.0078, 0.0028, 18]} />
    <T.MeshStandardMaterial
      color={palette.stamp}
      emissive={palette.stampDeep}
      emissiveIntensity={0.22}
      roughness={0.34}
      metalness={0.22}
    />
  </T.Mesh>
{/each}

<!-- MEDUSA biohazard Outbreak octagonal tokens -->
{#each renderedExtras.outbreaks as out (out.key)}
  <T.Mesh
    position={out.pos}
    castShadow
    receiveShadow
    userData={tag3D(`OutbreakToken · ${out.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:538", () => ({
      city: out.city,
    }))}
  >
    <T.CylinderGeometry args={[0.0076, 0.0082, 0.003, 8]} />
    <T.MeshStandardMaterial
      color={palette.medusa}
      emissive={palette.medusa}
      emissiveIntensity={0.32}
      roughness={0.28}
      metalness={0.14}
    />
  </T.Mesh>
{/each}

<!-- Amber Pursuit wedge tokens pointing toward the nearest Soviet city -->
{#each renderedExtras.pursuits as p (p.key)}
  <T.Group
    position={p.pos}
    rotation.y={p.rotY}
    userData={tag3D(`PursuitToken · ${p.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:556", () => ({
      city: p.city,
    }))}
  >
    <T.Mesh rotation.x={Math.PI / 2} castShadow>
      <T.ConeGeometry args={[0.0068, 0.015, 4]} />
      <T.MeshStandardMaterial
        color={palette.classified}
        emissive={palette.classifiedDeep}
        emissiveIntensity={0.35}
        roughness={0.32}
        metalness={0.35}
      />
    </T.Mesh>
  </T.Group>
{/each}

<!-- Soviet Control Center bunker domes + optional brass Bug disc -->
{#each renderedExtras.controls as cc (cc.key)}
  <T.Group
    position={cc.pos}
    userData={tag3D(`ControlCenter · ${cc.cityName}`, "src/lib/scene/parts/BoardPieces.svelte:574", () => ({
      city: cc.city,
      bugged: cc.bugged,
    }))}
  >
    <T.Mesh castShadow receiveShadow>
      <T.CylinderGeometry args={[0.006, 0.0095, 0.009, 6]} />
      <T.MeshStandardMaterial color={palette.stampDeep} roughness={0.42} metalness={0.28} />
    </T.Mesh>
    {#if cc.bugged}
      <T.Mesh position.y={0.0056} castShadow>
        <T.CylinderGeometry args={[0.004, 0.004, 0.0022, 16]} />
        <T.MeshStandardMaterial
          color={palette.foil}
          emissive={palette.attention}
          emissiveIntensity={0.38}
          metalness={0.82}
          roughness={0.2}
        />
      </T.Mesh>
    {/if}
  </T.Group>
{/each}

<!-- Target / Trial elevated objective pins -->
{#each renderedExtras.beacons as b (b.key)}
  <T.Group position={b.pos}>
    <T.Mesh castShadow>
      <T.OctahedronGeometry args={[0.0055, 0]} />
      <T.MeshStandardMaterial
        color={b.kind === "target" ? palette.stamp : palette.attention}
        emissive={b.kind === "target" ? palette.stamp : palette.attention}
        emissiveIntensity={0.45}
        roughness={0.26}
        metalness={0.3}
      />
    </T.Mesh>
  </T.Group>
{/each}

<!-- Edge-mounted steel Roadblock Checkpoints straddling routes -->
{#each renderedCheckpoints as cp (cp.key)}
  <T.Group
    position={cp.pos}
    rotation.y={cp.rotY}
    userData={tag3D(`Checkpoint · ${cp.a}–${cp.b}`, "src/lib/scene/parts/BoardPieces.svelte:608", () => ({
      a: cp.a,
      b: cp.b,
    }))}
  >
    <T.Mesh castShadow receiveShadow>
      <T.BoxGeometry args={[0.022, 0.007, 0.0055]} />
      <T.MeshStandardMaterial color={palette.steel} metalness={0.62} roughness={0.34} />
    </T.Mesh>
    <T.Mesh position.y={0.0038}>
      <T.BoxGeometry args={[0.018, 0.0018, 0.0058]} />
      <T.MeshStandardMaterial color={palette.stamp} roughness={0.4} />
    </T.Mesh>
  </T.Group>
{/each}

<!-- Clickable legal destination rings during active turn -->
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
      <T.RingGeometry args={[0.0093, 0.014, 42]} />
      <T.MeshBasicMaterial color={palette.ink} toneMapped={false}/>
    </T.Mesh>
    <T.RingGeometry args={[0.0102, 0.0128, 42]} />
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
