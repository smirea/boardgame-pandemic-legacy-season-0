<script lang="ts" module>
  import { LatheGeometry, Vector2 } from "three";

  const lathe = (profile: [number, number][]) =>
    new LatheGeometry(
      profile.map(([radius, height]) => new Vector2(radius, height)),
      56,
    );

  const saucer = lathe([
    [0, 0],
    [0.034, 0],
    [0.07, 0.009],
    [0.073, 0.011],
    [0.07, 0.0125],
    [0.036, 0.005],
    [0, 0.005],
  ]);
  const cup = lathe([
    [0, 0.005],
    [0.025, 0.005],
    [0.029, 0.009],
    [0.039, 0.058],
    [0.0405, 0.06],
    [0.037, 0.059],
    [0.0275, 0.013],
    [0, 0.011],
  ]);
  const COFFEE = { height: 0.05, radius: 0.0352 };
</script>

<script lang="ts">
  import { T } from "@threlte/core";
  import type { Palette } from "../palette.ts";
  import Wisp from "./Wisp.svelte";

  type Props = { position: [number, number, number]; palette: Palette; ambient: boolean };
  let { position, palette, ambient }: Props = $props();
</script>

<T.Group {position}>
  <T.Mesh castShadow receiveShadow>
    <T is={saucer} dispose={false} />
    <T.MeshStandardMaterial color={palette.ceramic} roughness={0.22} />
  </T.Mesh>
  <T.Mesh castShadow receiveShadow>
    <T is={cup} dispose={false} />
    <T.MeshStandardMaterial color={palette.ceramic} roughness={0.22} />
  </T.Mesh>
  <T.Mesh position={[0.046, 0.034, 0.012]} rotation={[0, -0.25, 0]} castShadow>
    <T.TorusGeometry args={[0.014, 0.0042, 12, 28, Math.PI * 1.25]} oncreate={(handle) => {
        handle.rotateZ(-Math.PI * 0.62);
      }} />
    <T.MeshStandardMaterial color={palette.ceramic} roughness={0.22} />
  </T.Mesh>
  <T.Mesh position.y={COFFEE.height} rotation.x={-Math.PI / 2}>
    <T.CircleGeometry args={[COFFEE.radius, 48]} />
    <T.MeshStandardMaterial color={palette.coffee} roughness={0.06} />
  </T.Mesh>
  <Wisp position={[0, COFFEE.height + 0.004, 0]} width={0.16} height={0.24} color={palette.vapor} strength={0.5} seed={1.7} running={ambient} />
</T.Group>
