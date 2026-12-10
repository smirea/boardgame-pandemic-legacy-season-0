<script lang="ts">
  import { T } from "@threlte/core";
  import type { CanvasTexture } from "three";
  import type { Palette } from "../palette.ts";

  type Props = {
    position: [number, number, number];
    face: CanvasTexture;
    palette: Palette;
    scale?: number;
    rotationY?: number;
    highlighted?: boolean;
  };
  let { position, face, palette, scale = 1, rotationY = 0, highlighted = false }: Props = $props();
</script>

<T.Group {position} rotation.y={rotationY} {scale}>
  <!-- Grounded dark felt contact pad -->
  <T.Mesh position.y={0.0004} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.0067, 0.007, 0.0008, 28]} />
    <T.MeshStandardMaterial color={palette.medallion} roughness={1} />
  </T.Mesh>

  <!-- Turned brass bezel body -->
  <T.Mesh position.y={0.002} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.006, 0.0066, 0.0024, 28]} />
    <T.MeshStandardMaterial color={palette.foil} roughness={0.26} metalness={0.78} />
  </T.Mesh>

  <!-- Glossy enamel Surveillance Eye face -->
  <T.Mesh position.y={0.0033} rotation.x={-Math.PI / 2}>
    <T.CircleGeometry args={[0.0055, 28]} />
    <T.MeshStandardMaterial map={face} roughness={0.2} metalness={0.08} />
  </T.Mesh>

  <!-- Sculpted raised brass outer ring catching the desk lamp -->
  <T.Mesh position.y={0.00325} rotation.x={Math.PI / 2}>
    <T.TorusGeometry args={[0.00565, 0.00048, 10, 28]} />
    <T.MeshStandardMaterial color={palette.foil} roughness={0.22} metalness={0.82} />
  </T.Mesh>

  <!-- Subtle domed obsidian lens cabochon over the pupil -->
  <T.Mesh position.y={0.00335} scale={[1, 0.45, 1]}>
    <T.SphereGeometry args={[0.00145, 16, 12]} />
    <T.MeshStandardMaterial color={palette.ink} roughness={0.08} metalness={0.18} />
  </T.Mesh>

  {#if highlighted}
    <T.Mesh position.y={0.0005} rotation.x={-Math.PI / 2}>
      <T.RingGeometry args={[0.0078, 0.0096, 32]} />
      <T.MeshBasicMaterial color={palette.attention} transparent opacity={0.94} depthWrite={false} />
    </T.Mesh>
  {/if}
</T.Group>
