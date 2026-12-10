<script lang="ts">
  import { T } from "@threlte/core";
  import type { CanvasTexture } from "three";
  import { tag3D, type Feedback3DTag } from "../feedback3d.ts";
  import type { Palette } from "../palette.ts";

  type Props = {
    position: [number, number, number];
    face: CanvasTexture;
    palette: Palette;
    scale?: number;
    rotationY?: number;
    highlighted?: boolean;
    feedbackTag?: Feedback3DTag;
    onhoverchange?: (hovered: boolean) => void;
  };
  let {
    position,
    face,
    palette,
    scale = 1,
    rotationY = 0,
    highlighted = false,
    feedbackTag,
    onhoverchange,
  }: Props = $props();
</script>

<T.Group
  {position}
  rotation.y={rotationY}
  {scale}
  userData={feedbackTag
    ? { feedback: feedbackTag }
    : tag3D("SurveillanceEye", "src/lib/scene/parts/SurveillanceEyeToken.svelte:29", () => ({ highlighted }))}
  onpointerenter={(event) => {
    event.stopPropagation();
    onhoverchange?.(true);
  }}
  onpointerleave={() => onhoverchange?.(false)}
>
  <!-- Grounded dark contact pad -->
  <T.Mesh position.y={0.0004} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.0067, 0.007, 0.0008, 28]} />
    <T.MeshStandardMaterial color={palette.medallion} roughness={1} />
  </T.Mesh>

  <!-- Crimson enameled Surveillance Eye bezel body -->
  <T.Mesh position.y={0.0019} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.0061, 0.0066, 0.0022, 28]} />
    <T.MeshStandardMaterial color={palette.stampDeep} roughness={0.34} metalness={0.14} />
  </T.Mesh>

  <!-- Glossy crimson Surveillance Eye face -->
  <T.Mesh position.y={0.00315} rotation.x={-Math.PI / 2}>
    <T.CircleGeometry args={[0.00565, 28]} />
    <T.MeshStandardMaterial map={face} roughness={0.22} metalness={0.05} />
  </T.Mesh>

  <!-- Slim raised crimson outer rim -->
  <T.Mesh position.y={0.0031} rotation.x={Math.PI / 2}>
    <T.TorusGeometry args={[0.00575, 0.00042, 10, 28]} />
    <T.MeshStandardMaterial color={palette.stamp} roughness={0.28} metalness={0.18} />
  </T.Mesh>

  <!-- Subtle domed obsidian lens cabochon over the pupil -->
  <T.Mesh position.y={0.0032} scale={[1, 0.45, 1]}>
    <T.SphereGeometry args={[0.00135, 16, 12]} />
    <T.MeshStandardMaterial color={palette.ink} roughness={0.08} metalness={0.18} />
  </T.Mesh>

  {#if highlighted}
    <T.Mesh position.y={0.0005} rotation.x={-Math.PI / 2}>
      <T.RingGeometry args={[0.0078, 0.0096, 32]} />
      <T.MeshBasicMaterial color={palette.attention} transparent opacity={0.94} depthWrite={false} />
    </T.Mesh>
  {/if}
</T.Group>
