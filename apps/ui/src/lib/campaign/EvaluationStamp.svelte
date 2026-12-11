<script lang="ts">
  import { onMount } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintRubberStamp } from "#lib/passports/passportData.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  let { palette, title, subtitle, color, seed }: {
    palette: Palette;
    title: string;
    subtitle: string;
    color: string;
    seed: number;
  } = $props();

  let canvas: HTMLCanvasElement;
  const stage = new Stage();
  stage.add("stamp", { drop: 0 });
  const drop = $derived(stage.poses.stamp!.drop!);

  onMount(() => {
    const detach = attachStageRaf(stage);
    const ctx = canvas.getContext("2d")!;
    ctx.scale(2, 2);
    paintRubberStamp(ctx, palette, {
      width: 260, height: 88, color, shape: "box", title, subtitle, seed,
    });
    soundscape.playFoley("stamp-thump");
    stage.play({
      name: "Stamp the evaluation",
      steps: [{ move: "stamp", to: { drop: 1 }, ms: 210, ease: "drop" }],
    });
    return detach;
  });
</script>

<canvas
  bind:this={canvas}
  width="520"
  height="176"
  aria-label={`${title} · ${subtitle}`}
  style:transform={`rotate(-6deg) scale(${1.4 - drop * 0.4})`}
  style:opacity={drop}
></canvas>

<style>
  canvas { display: block; width: 100%; mix-blend-mode: multiply; }
</style>
