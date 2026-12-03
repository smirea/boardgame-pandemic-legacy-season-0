<script lang="ts">
  import { T, useTask } from "@threlte/core";
  import type { MeshBasicMaterial, PointLight } from "three";
  import type { DeskModels } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import Wisp from "./Wisp.svelte";

  type Props = { position: [number, number, number]; model: DeskModels["ashtray"]; palette: Palette; ambient: boolean };
  let { position, model, palette, ambient }: Props = $props();

  const [x, y, z] = $derived(model.litEnd);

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
  <T is={model.object} dispose={false} />
  <T.Mesh position={[x, y, z]}>
    <T.SphereGeometry args={[0.0042, 12, 8]} />
    <T.MeshBasicMaterial bind:ref={ember} color={palette.ember} toneMapped={false} />
  </T.Mesh>
  <T.PointLight bind:ref={light} position={[x, y + 0.012, z]} color={palette.ember} intensity={0.012} distance={0.3} />
  <Wisp position={[x, y + 0.004, z]} width={0.12} height={0.34} color={palette.vapor} strength={0.42} seed={4.3} spread={[0.025, 0.2]} running={ambient} />
</T.Group>
