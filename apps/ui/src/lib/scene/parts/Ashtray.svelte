<script lang="ts" module>
  import { LatheGeometry, Vector2 } from "three";

  const dish = new LatheGeometry(
    (
      [
        [0, 0],
        [0.058, 0],
        [0.064, 0.004],
        [0.064, 0.017],
        [0.061, 0.02],
        [0.05, 0.02],
        [0.046, 0.016],
        [0.041, 0.006],
        [0, 0.005],
      ] as const
    ).map(([radius, height]) => new Vector2(radius, height)),
    64,
  );
  const CIGAR = { length: 0.118, radius: 0.0078, ash: 0.02 };
</script>

<script lang="ts">
  import { T, useTask } from "@threlte/core";
  import type { MeshBasicMaterial, PointLight } from "three";
  import type { Palette } from "../palette.ts";
  import Wisp from "./Wisp.svelte";

  type Props = { position: [number, number, number]; palette: Palette; ambient: boolean };
  let { position, palette, ambient }: Props = $props();

  // The cigar leans on the rim, its lit end out over the dish.
  const tilt = 0.19;
  const tip = { x: -0.018, y: 0.021 + Math.sin(tilt) * 0.03, z: 0.006 };

  let ember = $state<MeshBasicMaterial>();
  let light = $state<PointLight>();
  let clock = 0;
  useTask(
    (delta) => {
      clock += delta;
      const breath = 0.72 + 0.2 * Math.sin(clock * 1.3) + 0.08 * Math.sin(clock * 5.1);
      if (ember) ember.color.set(palette.ember).multiplyScalar(0.7 + breath);
      if (light) light.intensity = 0.012 * breath;
    },
    { autoInvalidate: false, running: () => ambient },
  );
</script>

<T.Group {position}>
  <T.Mesh castShadow receiveShadow>
    <T is={dish} dispose={false} />
    <T.MeshStandardMaterial color={palette.ashtray} roughness={0.3} metalness={0.85} />
  </T.Mesh>
  <T.Mesh position.y={0.0062} rotation.x={-Math.PI / 2}>
    <T.CircleGeometry args={[0.04, 40]} />
    <T.MeshStandardMaterial color={palette.ash} roughness={1} />
  </T.Mesh>

  <T.Group position={[0.03, 0.0285, 0.008]} rotation={[0, 0.5, tilt]}>
    <T.Mesh rotation.z={Math.PI / 2} castShadow>
      <T.CylinderGeometry args={[CIGAR.radius, CIGAR.radius * 0.92, CIGAR.length, 20]} />
      <T.MeshStandardMaterial color={palette.cigar} roughness={0.85} />
    </T.Mesh>
    <T.Mesh position.x={CIGAR.length * 0.22} rotation.z={Math.PI / 2}>
      <T.CylinderGeometry args={[CIGAR.radius * 1.04, CIGAR.radius * 1.04, 0.012, 20]} />
      <T.MeshStandardMaterial color={palette.cigarBand} roughness={0.5} />
    </T.Mesh>
    <T.Mesh position.x={-CIGAR.length / 2 - CIGAR.ash / 2} rotation.z={Math.PI / 2} castShadow>
      <T.CylinderGeometry args={[CIGAR.radius * 0.8, CIGAR.radius * 0.9, CIGAR.ash, 14]} />
      <T.MeshStandardMaterial color={palette.ash} roughness={1} />
    </T.Mesh>
    <T.Mesh position.x={-CIGAR.length / 2} rotation.z={Math.PI / 2}>
      <T.CylinderGeometry args={[CIGAR.radius * 0.97, CIGAR.radius * 0.97, 0.0035, 20]} />
      <T.MeshBasicMaterial bind:ref={ember} color={palette.ember} toneMapped={false} />
    </T.Mesh>
    <T.PointLight bind:ref={light} position={[-CIGAR.length / 2, 0.012, 0]} color={palette.ember} intensity={0.012} distance={0.3} />
  </T.Group>

  <Wisp position={[tip.x - 0.022, tip.y, tip.z - 0.02]} width={0.12} height={0.34} color={palette.vapor} strength={0.42} seed={4.3} spread={[0.025, 0.2]} running={ambient} />
</T.Group>
