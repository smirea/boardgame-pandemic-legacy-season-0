<script lang="ts">
  import type { CityId } from "@repo/game";
  import { T } from "@threlte/core";
  import { onDestroy, untrack } from "svelte";
  import { BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, MeshStandardMaterial } from "three";
  import type { Texture } from "three";
  import { cityAt, SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import { tag3D } from "../feedback3d.ts";
  import { foldHeight, MAP_YAW, PUCK_DROP, SHEET_SCALE } from "../layout.ts";
  import { cityPucks } from "./cityPucks.ts";
  import { rad } from "../three.ts";

  type Props = {
    sheet: Texture;
    puckSheet: Texture;
    puckShift: Partial<Record<CityId, number>>;
    stickers?: MapStickerState;
    onhover: (city: CityId | null) => void;
    oncity: (city: CityId) => void;
  };

  let { sheet, puckSheet, puckShift, stickers, onhover, oncity }: Props = $props();

  // Multiples of four and two, so a row of vertices lies exactly along every fold.
  const COLUMNS = 96;
  const ROWS = 32;
  const SLACK = 5;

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
  onDestroy(() => {
    geometry.dispose();
    for (const puck of pucks) puck.geometry.dispose();
    face.dispose();
    edge.dispose();
  });

  const cityUnder = (uv: { x: number; y: number } | undefined) =>
    uv ? cityAt({ x: uv.x * SHEET_W, y: (1 - uv.y) * SHEET_H }, SLACK, stickers) : null;
</script>

<T.Group
  rotation.y={rad(MAP_YAW)}
  onpointermove={(event) => onhover(event.object.userData.puckCity ?? cityUnder(event.uv))}
  onpointerleave={() => onhover(null)}
  onclick={(event) => {
    const city = event.object.userData.puckCity ?? cityUnder(event.uv);
    if (city) oncity(city);
  }}
>
  <T.Mesh
    name="FoldedMap"
    userData={tag3D("FoldedMap", "src/lib/scene/parts/FoldedMap.svelte", undefined, { occludes: false })}
    castShadow
    receiveShadow
  >
    <T is={geometry} dispose={false} />
    <T.MeshStandardMaterial map={sheet} roughness={0.94} flatShading />
  </T.Mesh>
  {#each pucks as { id, geometry: puck, spot } (id)}
    {@const shift = puckShift[id] ?? 0}
    <T.Mesh
      userData={{ puckCity: id }}
      position={[spot.x, spot.y + shift * 0.001, spot.z + shift * PUCK_DROP]}
      material={[face, edge]}
      castShadow
      receiveShadow
    >
      <T is={puck} dispose={false} />
    </T.Mesh>
  {/each}
</T.Group>
