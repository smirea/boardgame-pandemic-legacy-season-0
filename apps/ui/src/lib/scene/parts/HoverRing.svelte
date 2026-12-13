<script lang="ts">
  import { T } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { RingGeometry } from "three";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { CITY_RIM } from "#lib/board/mapData.ts";
  import { SHEET_SCALE } from "../layout.ts";

  type Props = { pose: Channels; color: string };
  let { pose, color }: Props = $props();

  const SEGMENTS = 72;
  const inner = CITY_RIM * SHEET_SCALE;
  const geometry = new RingGeometry(inner, inner + 0.0022, SEGMENTS, 1, Math.PI * 0.6, Math.PI * 2);
  onDestroy(() => geometry.dispose());

  // Six indices per segment, in order round the ring: showing fewer of them is the ring being drawn.
  $effect(() => geometry.setDrawRange(0, Math.round(SEGMENTS * Math.min(1, Math.max(0, pose.drawn!))) * 6));
</script>

<T.Mesh position={[pose.x!, pose.y! + 0.0016, pose.z!]} rotation.x={-Math.PI / 2}  renderOrder={1}>
  <T is={geometry} dispose={false} />
  <T.MeshBasicMaterial {color} transparent opacity={0.92} depthWrite={false} toneMapped={false} />
</T.Mesh>
