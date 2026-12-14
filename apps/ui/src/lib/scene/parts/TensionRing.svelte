<script lang="ts">
  import { T, useTask, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { BufferGeometry, DoubleSide, Float32BufferAttribute } from "three";
  import { CITY_RIM, SHEET_H, SHEET_W, type SheetPoint } from "#lib/board/mapData.ts";
  import { foldHeight, MAP_YAW, SHEET_SCALE } from "../layout.ts";
  import { rad } from "../three.ts";

  let {
    center,
    color,
    kind = "city",
    drawn = 1,
    ambient,
    phase = 0,
    clockSec,
  }: {
    /** Ring center in sheet coordinates so vertices hug FoldedMap's exact fold creases. */
    center: SheetPoint;
    color: string;
    kind?: "city" | "satellite";
    /** 0..1 draw progress animated through Stage/Sequence, matching HoverRing. */
    drawn?: number;
    ambient: boolean;
    phase?: number;
    clockSec?: number;
  } = $props();

  const { invalidate } = useThrelte();
  const FRAME = 1 / 30;
  const SEGMENTS = 96;
  const SWEEP_SEGMENTS = 28;
  const LIFT = 0.0019;

  // Fixed physical hairline width (in sheet units) independent of radius so large sweeps never become fat HUD donuts.
  // svelte-ignore state_referenced_locally
  const rxInner = kind === "satellite" ? 0.118 / SHEET_SCALE : CITY_RIM + 1.5;
  // svelte-ignore state_referenced_locally
  const ryInner = kind === "satellite" ? 0.098 / SHEET_SCALE : CITY_RIM + 1.5;
  // svelte-ignore state_referenced_locally
  const thickness = (kind === "satellite" ? 0.0024 : 0.0016) / SHEET_SCALE;
  const rxOuter = rxInner + thickness;
  const ryOuter = ryInner + thickness;

  /** Builds a ribbon strip in FoldedMap's local space with every vertex seated on `foldHeight() + LIFT`. */
  function buildFoldRibbon(
    point: SheetPoint,
    segments: number,
    startAngle: number,
    arcSpan: number,
    rxi: number,
    ryi: number,
    rxo: number,
    ryo: number,
    lift: number,
  ): BufferGeometry {
    const geo = new BufferGeometry();
    const positions = new Float32Array((segments + 1) * 2 * 3);
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const a = startAngle + (i / segments) * arcSpan;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const ix = Math.max(0, Math.min(SHEET_W, point.x + ca * rxi));
      const iy = Math.max(0, Math.min(SHEET_H, point.y + sa * ryi));
      const ox = Math.max(0, Math.min(SHEET_W, point.x + ca * rxo));
      const oy = Math.max(0, Math.min(SHEET_H, point.y + sa * ryo));

      const base = i * 6;
      positions[base] = (ix - SHEET_W / 2) * SHEET_SCALE;
      positions[base + 1] = foldHeight({ x: ix, y: iy }) + lift;
      positions[base + 2] = (iy - SHEET_H / 2) * SHEET_SCALE;

      positions[base + 3] = (ox - SHEET_W / 2) * SHEET_SCALE;
      positions[base + 4] = foldHeight({ x: ox, y: oy }) + lift;
      positions[base + 5] = (oy - SHEET_H / 2) * SHEET_SCALE;

      if (i < segments) {
        const v0 = i * 2;
        const v1 = v0 + 1;
        const v2 = v0 + 2;
        const v3 = v0 + 3;
        indices.push(v0, v2, v1, v1, v2, v3);
      }
    }

    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    return geo;
  }

  // svelte-ignore state_referenced_locally
  const geometry = buildFoldRibbon(center, SEGMENTS, Math.PI * 0.55, Math.PI * 2, rxInner, ryInner, rxOuter, ryOuter, LIFT);

  // For Satellite passes, a second fold-conforming sweep arc updates its angle along the folded paper.
  const sweepGeo =
    // svelte-ignore state_referenced_locally
    kind === "satellite"
      ? buildFoldRibbon(center, SWEEP_SEGMENTS, 0, Math.PI * 0.36, rxInner - 7, ryInner - 7, rxInner - 5, ryInner - 5, LIFT + 0.0003)
      : null;

  function updateSweep(angle: number) {
    if (!sweepGeo) return;
    const attr = sweepGeo.getAttribute("position") as Float32BufferAttribute;
    const arr = attr.array as Float32Array;
    const span = Math.PI * 0.36;
    const rxi = rxInner - 7;
    const ryi = ryInner - 7;
    const rxo = rxInner - 5;
    const ryo = ryInner - 5;
    for (let i = 0; i <= SWEEP_SEGMENTS; i++) {
      const a = angle + (i / SWEEP_SEGMENTS) * span;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ix = Math.max(0, Math.min(SHEET_W, center.x + ca * rxi));
      const iy = Math.max(0, Math.min(SHEET_H, center.y + sa * ryi));
      const ox = Math.max(0, Math.min(SHEET_W, center.x + ca * rxo));
      const oy = Math.max(0, Math.min(SHEET_H, center.y + sa * ryo));
      const base = i * 6;
      arr[base] = (ix - SHEET_W / 2) * SHEET_SCALE;
      arr[base + 1] = foldHeight({ x: ix, y: iy }) + LIFT + 0.0003;
      arr[base + 2] = (iy - SHEET_H / 2) * SHEET_SCALE;
      arr[base + 3] = (ox - SHEET_W / 2) * SHEET_SCALE;
      arr[base + 4] = foldHeight({ x: ox, y: oy }) + LIFT + 0.0003;
      arr[base + 5] = (oy - SHEET_H / 2) * SHEET_SCALE;
    }
    attr.needsUpdate = true;
  }

  onDestroy(() => {
    geometry.dispose();
    sweepGeo?.dispose();
  });

  $effect(() => {
    const clamped = Math.min(1, Math.max(0, drawn));
    geometry.setDrawRange(0, Math.round(SEGMENTS * clamped) * 6);
    sweepGeo?.setDrawRange(0, Math.round(SWEEP_SEGMENTS * clamped) * 6);
    invalidate();
  });

  let waited = 0;
  let clock = 0;
  let pulse = $state(0.5);

  useTask(
    (delta) => {
      waited += delta;
      if (waited < FRAME * 0.9) return;
      clock += waited;
      waited = 0;
      pulse = 0.5 + 0.5 * Math.sin(clock * 2.2 + phase);
      if (sweepGeo) updateSweep((clock * 0.65) % (Math.PI * 2));
      invalidate();
    },
    { autoInvalidate: false, running: () => ambient && drawn > 0.01 && clockSec === undefined },
  );

  $effect(() => {
    if (clockSec === undefined || drawn <= 0.01) return;
    pulse = 0.5 + 0.5 * Math.sin(clockSec * 2.2 + phase);
    if (sweepGeo) updateSweep((clockSec * 0.65) % (Math.PI * 2));
    invalidate();
  });

  const visible = $derived(drawn > 0.01);
  const baseOpacity = $derived(kind === "satellite" ? 0.5 : 0.72);
  const opacity = $derived((ambient ? baseOpacity * (0.68 + pulse * 0.32) : baseOpacity * 0.88) * drawn);
</script>

{#if visible}
  <T.Group rotation.y={rad(MAP_YAW)} renderOrder={2}>
    <T.Mesh>
      <T is={geometry} dispose={false} />
      <T.MeshBasicMaterial {color} side={DoubleSide} transparent {opacity} depthWrite={false} toneMapped={false} />
    </T.Mesh>

    {#if sweepGeo}
      <T.Mesh>
        <T is={sweepGeo} dispose={false} />
        <T.MeshBasicMaterial {color} side={DoubleSide} transparent opacity={opacity * 0.92} depthWrite={false} toneMapped={false} />
      </T.Mesh>
    {/if}
  </T.Group>
{/if}
