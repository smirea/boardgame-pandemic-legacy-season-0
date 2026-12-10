<script lang="ts">
  import { T, useTask } from "@threlte/core";
  import type { PointLight } from "three";
  import { tag3D } from "../feedback3d.ts";
  import type { DeskModels } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import Wisp from "./Wisp.svelte";

  type Props = {
    position: [number, number, number];
    turn?: number;
    model: DeskModels["ashtray"];
    palette: Palette;
    ambient: boolean;
    clockSec?: number;
  };
  let { position, turn = 0, model, palette, ambient, clockSec }: Props = $props();

  const [x, y, z] = $derived(model.litEnd);

  let light = $state<PointLight>();
  let clock = 0;
  useTask(
    (delta) => {
      clock += delta;
      const breath = 0.72 + 0.2 * Math.sin(clock * 1.3) + 0.08 * Math.sin(clock * 5.1);
      if (light) light.intensity = 0.012 * breath;
    },
    { autoInvalidate: false, running: () => ambient && clockSec === undefined },
  );
  $effect(() => {
    if (clockSec === undefined || !light) return;
    const breath = 0.72 + 0.2 * Math.sin(clockSec * 1.3) + 0.08 * Math.sin(clockSec * 5.1);
    light.intensity = 0.012 * breath;
  });
</script>

<T.Group {position} rotation.y={turn}>
  <T.Group userData={tag3D("Ashtray", "src/lib/scene/parts/Ashtray.svelte:38")}>
    <T is={model.object} dispose={false} />
  </T.Group>
  <T.PointLight bind:ref={light} position={[x, y + 0.012, z]} color={palette.ember} intensity={0.012} distance={0.3} />
  <Wisp position={[x, y + 0.004, z]} width={0.12} height={0.34} color={palette.vapor} strength={0.42} seed={4.3} spread={[0.025, 0.2]} running={ambient} {clockSec} />
</T.Group>
