<script lang="ts">
  import { HTML } from "@threlte/extras";
  import { Vector3, type Object3D, type Camera } from "three";
  import { pxToRem } from "#lib/design/tokens.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";

  let { radius, base = false, shape = "ellipse", preset = base ? "activeStand" : "pieceFocus", color, opacity = 1 }: {
    radius: number; base?: boolean; shape?: "box" | "ellipse";
    preset?: "activeStand" | "pieceFocus" | "threatRate" | "shockwave"; color?: string; opacity?: number;
  } = $props();
  let width = $state(0);
  let height = $state(0);
  const center = new Vector3();
  const edge = new Vector3();

  function project(object: Object3D, camera: Camera, size: { width: number; height: number }): [number, number] {
    center.setFromMatrixPosition(object.matrixWorld).project(camera);
    edge.set(radius, 0, 0).applyMatrix4(object.matrixWorld).project(camera);
    width = Math.hypot((edge.x - center.x) * size.width, (edge.y - center.y) * size.height);
    edge.set(0, 0, radius).applyMatrix4(object.matrixWorld).project(camera);
    height = Math.hypot((edge.x - center.x) * size.width, (edge.y - center.y) * size.height);
    return [(center.x + 1) * size.width / 2, (1 - center.y) * size.height / 2];
  }
</script>

<HTML center calculatePosition={project} zIndexRange={[0, 0]} wrapperClass="piece-beacon">
  <div class:base style:opacity style:width={pxToRem(width)} style:height={pxToRem(height)}>
    <Beacon {shape} {preset} {color} />
  </div>
</HTML>

<style>
  :global(.piece-beacon) { pointer-events: none; }
  div { position: relative; }
  .base { clip-path: inset(50% -1rem -1rem); }
</style>
