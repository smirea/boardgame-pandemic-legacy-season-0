<script lang="ts">
  import { Canvas } from "@threlte/core";
  import { NeutralToneMapping, WebGLRenderer } from "three";
  import PieceTrayScene, { type TrayProps } from "./PieceTrayScene.svelte";

  let props: TrayProps = $props();

  const createRenderer = (canvas: HTMLCanvasElement) =>
    new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
</script>

<Canvas toneMapping={NeutralToneMapping} {createRenderer}>
  <div hidden><PieceTrayScene {...props} /></div>
</Canvas>
