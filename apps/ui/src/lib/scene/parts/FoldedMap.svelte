<script lang="ts">
  import type { CityId } from "@repo/game";
  import { T } from "@threlte/core";
  import { onDestroy, untrack } from "svelte";
  import { BufferGeometry, Float32BufferAttribute, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Ray, Vector2, Vector3 } from "three";
  import type { Intersection, Mesh, Raycaster, Texture } from "three";
  import { cityAt, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import { tag3D } from "../feedback3d.ts";
  import { foldHeight, MAP_YAW, SHEET_SCALE } from "../layout.ts";
  import { cityPucks } from "./cityPucks.ts";
  import { rad } from "../three.ts";

  type Props = {
    sheet: Texture;
    puckSheet: Texture;
    puckShift: Partial<Record<CityId, number>>;
    stickers?: MapStickerState;
    legalCities?: ReadonlySet<CityId>;
    onhover: (city: CityId | null) => void;
    oncity: (city: CityId) => void;
  };

  let { sheet, puckSheet, puckShift, stickers, legalCities, onhover, oncity }: Props = $props();

  // Multiples of four and two, so a row of vertices lies exactly along every fold.
  const COLUMNS = 96;
  const ROWS = 32;
  const SLACK = 5;
  const LEGAL_SLACK = 15;

  const geometry = new BufferGeometry();
  {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let row = 0; row <= ROWS; row++) {
      for (let column = 0; column <= COLUMNS; column++) {
        const x = (column / COLUMNS) * SHEET_W;
        const y = (row / ROWS) * SHEET_H;
        positions.push((x - SHEET_W / 2) * SHEET_SCALE, foldHeight({ x, y }), (y - SHEET_H / 2) * SHEET_SCALE);
        uvs.push(column / COLUMNS, 1 - row / ROWS);
        if (row === ROWS || column === COLUMNS) continue;
        const a = row * (COLUMNS + 1) + column;
        const below = a + COLUMNS + 1;
        indices.push(a, below, a + 1, a + 1, below, below + 1);
      }
    }
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
  }
  const pucks = cityPucks();
  const face = new MeshBasicMaterial({ map: untrack(() => puckSheet), toneMapped: false });
  const edge = new MeshStandardMaterial({ map: untrack(() => puckSheet), vertexColors: true, roughness: 0.5 });
  $effect(() => {
    face.map = edge.map = puckSheet;
    face.needsUpdate = edge.needsUpdate = true;
  });
  $effect(() => {
    pucks.syncShifts(puckShift);
  });
  onDestroy(() => {
    geometry.dispose();
    pucks.dispose();
    face.dispose();
    edge.dispose();
  });

  const rcInv = new Matrix4();
  const rcRay = new Ray();
  const rcWorld = new Vector3();

  // Analytical ray-to-folded-sheet intersection avoids brute-forcing 6,144 map triangles on every pointermove.
  function raycastSheet(this: Mesh, raycaster: Raycaster, intersects: Intersection[]) {
    rcInv.copy(this.matrixWorld).invert();
    rcRay.copy(raycaster.ray).applyMatrix4(rcInv);
    if (Math.abs(rcRay.direction.y) < 1e-6) return;
    let h = 0;
    let lx = 0;
    let lz = 0;
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < 3; i++) {
      const t = (h - rcRay.origin.y) / rcRay.direction.y;
      if (t < 0) return;
      lx = rcRay.origin.x + t * rcRay.direction.x;
      lz = rcRay.origin.z + t * rcRay.direction.z;
      sx = lx / SHEET_SCALE + SHEET_W / 2;
      sy = lz / SHEET_SCALE + SHEET_H / 2;
      h = foldHeight({ x: sx, y: sy });
    }
    if (sx < 0 || sx > SHEET_W || sy < 0 || sy > SHEET_H) return;
    rcWorld.set(lx, h, lz).applyMatrix4(this.matrixWorld);
    const distance = raycaster.ray.origin.distanceTo(rcWorld);
    if (distance < raycaster.near || distance > raycaster.far) return;
    intersects.push({
      distance,
      point: rcWorld.clone(),
      uv: new Vector2(sx / SHEET_W, 1 - sy / SHEET_H),
      object: this,
    });
  }

  function raycastPucks(this: Mesh, raycaster: Raycaster, intersects: Intersection[]) {
    pucks.raycast(this, raycaster, intersects);
  }

  const cityUnder = (uv: { x: number; y: number } | undefined, allowLegalSlack = false) => {
    if (!uv) return null;
    const pt = { x: uv.x * SHEET_W, y: (1 - uv.y) * SHEET_H };
    const hit = cityAt(pt, SLACK, stickers);
    if (hit || !allowLegalSlack || !legalCities?.size) return hit;
    const wide = cityAt(pt, LEGAL_SLACK, stickers);
    return wide && legalCities.has(wide) ? wide : null;
  };
</script>

<T.Group
  rotation.y={rad(MAP_YAW)}
  onpointermove={(event) => onhover(event.object.userData.puckCityAt?.(event.faceIndex) ?? cityUnder(event.uv))}
  onpointerleave={() => onhover(null)}
  onclick={(event) => {
    const city = event.object.userData.puckCityAt?.(event.faceIndex) ?? cityUnder(event.uv, true);
    if (city) oncity(city);
  }}
>
  <T.Mesh
    name="FoldedMap"
    userData={tag3D("FoldedMap", "src/lib/scene/parts/FoldedMap.svelte", undefined, { occludes: false })}
    raycast={raycastSheet}
    castShadow
    receiveShadow
  >
    <T is={geometry} dispose={false} />
    <T.MeshStandardMaterial map={sheet} roughness={0.94} flatShading />
  </T.Mesh>
  <T.Mesh
    name="CityPucks"
    userData={{ puckCityAt: pucks.cityAtFace }}
    raycast={raycastPucks}
    material={[face, edge]}
    castShadow
    receiveShadow
  >
    <T is={pucks.geometry} dispose={false} />
  </T.Mesh>
</T.Group>
