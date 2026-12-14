<script module lang="ts">
  import { getContext, setContext } from "svelte";

  const key = Symbol("MonthTrack");
  type Preview = (month: number | null) => void;
  export function provideMonthHover(preview: Preview) {
    setContext(key, preview);
  }
</script>

<script lang="ts">
  import { T } from "@threlte/core";
  import type { Texture } from "three";
  import { SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { tag3D } from "../feedback3d.ts";
  import { CAMPAIGN_MONTHS, MAP_YAW, MONTH_TRACK, monthTileCenter, SHEET_SCALE, tileOnSheet } from "../layout.ts";
  import { rad } from "../three.ts";

  type Props = {
    faces: readonly Texture[];
    cross: Texture;
    poses: Record<string, Channels>;
    edge: string;
    ontoggle: (index: number) => void;
    onhot: (hot: boolean) => void;
  };
  let { faces, cross, poses, edge, ontoggle, onhot }: Props = $props();

  const preview = getContext<Preview | undefined>(key);
  const w = MONTH_TRACK.cellW * SHEET_SCALE;
  const h = MONTH_TRACK.cellH * SHEET_SCALE;
  const thickness = MONTH_TRACK.thickness;
  const flat = -Math.PI / 2;

  const tiles = CAMPAIGN_MONTHS.map((month, index) => {
    const center = monthTileCenter(index);
    const pose = tileOnSheet(center, MONTH_TRACK.cellW, MONTH_TRACK.cellH);
    return {
      index,
      short: month.short,
      name: month.name,
      stars: month.stars,
      localX: (center.x - SHEET_W / 2) * SHEET_SCALE,
      localZ: (center.y - SHEET_H / 2) * SHEET_SCALE,
      y: pose.y,
      rx: pose.rx,
      rz: pose.rz,
    };
  });
</script>

<T.Group rotation.y={rad(MAP_YAW)} userData={tag3D("MonthTrack", "src/lib/scene/parts/MonthTrack.svelte")}>
  {#each tiles as tile (tile.short)}
    {@const crossed = poses[`month-${tile.index}`]?.crossed ?? 0}
    <T.Group
      position={[tile.localX, tile.y, tile.localZ]}
      rotation.x={tile.rx}
      rotation.z={tile.rz}
      userData={tag3D(`Month · ${tile.short}`, "src/lib/scene/parts/MonthTrack.svelte", () => ({
        month: tile.name,
        short: tile.short,
        stars: tile.stars,
        crossed: (poses[`month-${tile.index}`]?.crossed ?? 0) > 0.5,
      }))}
      onclick={(event) => {
        event.stopPropagation();
        preview?.(null);
        ontoggle(tile.index);
      }}
      onpointerenter={() => { onhot(true); preview?.(tile.index + 1); }}
      onpointerleave={() => { onhot(false); preview?.(null); }}
    >
      <T.Mesh position.y={thickness / 2} castShadow receiveShadow>
        <T.BoxGeometry args={[w, thickness, h]} />
        <T.MeshStandardMaterial color={edge} roughness={0.86} />
      </T.Mesh>
      <T.Mesh position.y={thickness + 0.00015} rotation.x={flat} receiveShadow>
        <T.PlaneGeometry args={[w, h]} />
        <T.MeshStandardMaterial map={faces[tile.index]} roughness={0.84} />
      </T.Mesh>
      {#if crossed > 0.01}
        <T.Mesh position.y={thickness + 0.0004} rotation.x={flat} scale={0.84 + 0.16 * crossed}>
          <T.PlaneGeometry args={[w, h]} />
          <T.MeshStandardMaterial map={cross} transparent opacity={crossed} depthWrite={false} roughness={0.7} />
        </T.Mesh>
      {/if}
    </T.Group>
  {/each}
</T.Group>
