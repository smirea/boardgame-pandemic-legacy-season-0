<script lang="ts">
  import type { Palette } from "#lib/scene/palette.ts";
  import { paintSingleVisaStamp, type TravelStamp } from "./passportData.ts";
  let { palette, stamp, seed }: { palette: Palette; stamp: TravelStamp; seed: number } = $props();

  function imprint(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot print entry stamp");
    ctx.setTransform(3, 0, 0, 3, 0, 0);
    paintSingleVisaStamp(ctx, palette, stamp, seed);
  }
</script>

<canvas
  aria-label={stamp.city + " " + stamp.date}
  width="504"
  height="312"
  style:rotate={stamp.tilt + "rad"}
  {@attach imprint}
></canvas>

<style>
  canvas {
    max-width: 100%;
    max-height: 100%;
    height: 100%;
    width: 100%;
    object-fit: contain;
    mix-blend-mode: multiply;
    scale: 1.11;
  }
</style>
