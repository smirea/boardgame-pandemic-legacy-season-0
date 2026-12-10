<script lang="ts">
  import { T } from "@threlte/core";
  import { tag3D } from "../feedback3d.ts";
  import type { DeskModels } from "../models.ts";
  import type { Palette } from "../palette.ts";
  import Wisp from "./Wisp.svelte";

  type Props = {
    position: [number, number, number];
    turn: number;
    model: DeskModels["cup"];
    palette: Palette;
    ambient: boolean;
    clockSec?: number;
  };
  let { position, turn, model, palette, ambient, clockSec }: Props = $props();
</script>

<T.Group {position}>
  <T.Group userData={tag3D("CoffeeCup", "src/lib/scene/parts/CoffeeCup.svelte:19")}>
    <T is={model.object} rotation.y={turn} dispose={false} />
  </T.Group>
  <Wisp
    position={[model.steamFrom[0], model.steamFrom[1] + 0.004, model.steamFrom[2]]}
    width={0.16}
    height={0.24}
    color={palette.vapor}
    strength={0.5}
    seed={1.7}
    running={ambient}
    {clockSec}
  />
</T.Group>
