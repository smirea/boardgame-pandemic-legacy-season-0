<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { Canvas } from "@threlte/core";
  import { onMount } from "svelte";
  import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from "three";
  import DeskScene from "./DeskScene.svelte";
  import type { DeskModels } from "./models.ts";
  import type { Palette } from "./palette.ts";
  import type { BoardCityPieces, BoardSatellite } from "./parts/BoardPieces.svelte";
  import type { ExplosionSpec } from "./parts/ExplosionBurst.svelte";
  import type { Table } from "./table.svelte.ts";

  type Props = {
    table: Table;
    palette: Palette;
    models: DeskModels;
    mapBase: HTMLImageElement;
    /** `auto` moves the smoke and steam only while this window is focused and visible, and never under reduced motion. */
    ambient: "auto" | "on" | "off";
    onambient?: (moving: boolean) => void;
    boardPieces?: readonly BoardCityPieces[];
    satellites?: readonly BoardSatellite[];
    explosions?: readonly ExplosionSpec[];
    visibleSeats?: readonly PassportColor[];
    clockSec?: number;
    cameraShake?: readonly [number, number, number];
    preserveDrawingBuffer?: boolean;
    onready?: (handle: { renderNow: () => void }) => void;
  };
  let {
    table,
    palette,
    models,
    mapBase,
    ambient,
    onambient,
    boardPieces,
    satellites,
    explosions,
    visibleSeats,
    clockSec,
    cameraShake,
    preserveDrawingBuffer = false,
    onready,
  }: Props = $props();

  let hot = $state(false);
  let attended = $state(false);
  onMount(() => {
    const look = () => (attended = document.hasFocus() && !document.hidden && !prefersReducedMotion());
    look();
    window.addEventListener("focus", look);
    window.addEventListener("blur", look);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.removeEventListener("focus", look);
      window.removeEventListener("blur", look);
      document.removeEventListener("visibilitychange", look);
    };
  });
  const moving = $derived(ambient === "on" || (ambient === "auto" && attended));
  $effect(() => onambient?.(moving));

  const createRenderer = (canvas: HTMLCanvasElement) =>
    new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer });
</script>

<div
  class="desk"
  class:hot={hot || table.hovered !== null}
  {@attach feedback("Desk", () => ({
    at: table.at,
    inHand: table.inHand,
    open: table.open,
    held: table.held,
    hovered: table.hovered,
    threatSlot: table.threatSlot,
    crossedMonths: table.crossedMonths,
  }))}
>
  <!-- Threlte's own default shadow map is one three no longer has, which it says in the console on every load. -->
  <Canvas toneMapping={NeutralToneMapping} shadows={PCFShadowMap} {createRenderer}>
    <!-- Svelte's marker nodes for the scene are far cheaper to add and remove inside an element than straight under the canvas. -->
    <div hidden>
      <DeskScene
        {table}
        {palette}
        {models}
        {mapBase}
        ambient={moving}
        onhot={(next) => (hot = next)}
        {boardPieces}
        {satellites}
        {explosions}
        {visibleSeats}
        {clockSec}
        {cameraShake}
        {onready}
      />
    </div>
  </Canvas>
</div>

<style>
  .desk {
    width: 100%;
    height: 100%;
    background: var(--surface-desk-wood-grain);
  }

  .desk.hot {
    cursor: pointer;
  }
</style>
