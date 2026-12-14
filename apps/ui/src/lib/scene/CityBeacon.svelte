<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { cityOutline } from "#lib/board/cityBadge.ts";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { pxToRem } from "#lib/design/tokens.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import type { CitySignal } from "#lib/symbols/beacon.ts";
  import type { Table } from "./table.svelte.ts";

  let { city, signal, intensity, opacity, progress, surface, piece, reduced, drop = 0, covered = false, occupied = false }: {
    city: CityId;
    signal: CitySignal;
    intensity?: number;
    opacity: number;
    progress: number;
    surface: NonNullable<Table["surface"]>;
    piece: Table["hoveredPiece"];
    reduced: boolean;
    drop?: number;
    covered?: boolean;
    occupied?: boolean;
  } = $props();

  const base = $derived(CITY_POS[city]);
  const point = $derived(drop ? { x: base.x, y: base.y + drop } : base);
  const center = $derived(surface.toScreen(point));
  const scale = $derived((surface.toScreen({ ...point, x: point.x + 28 }).x - center.x) / 28);
  const shape = $derived(cityOutline(pack.cityById[city].region));
  const eye = $derived(signal === "hover" && piece?.city === city && piece.id === "surveillance" && piece.position());
  let badge = $state<HTMLSpanElement>();
  let token = $state<HTMLSpanElement>();
  const targets = $derived(eye && badge && token ? [{ element: badge, shape }, token] : undefined);
</script>

<span bind:this={badge} class:occupied data-city-cue={city} data-signal={signal} style:opacity
  style:visibility={covered ? "hidden" : undefined}
  style:left={pxToRem(center.x)} style:top={pxToRem(center.y)} style:width={pxToRem(56 * scale)}>
  <Beacon {shape} {targets} preset={signal} {intensity} motion={reduced ? "still" : undefined} {progress} />
</span>
{#if eye}
  <span bind:this={token} class="eye" style:left={pxToRem(eye.x)} style:top={pxToRem(eye.y)} style:width={pxToRem(24 * scale)}></span>
{/if}

<style>
  span { position: absolute; aspect-ratio: 1; translate: -50% -50%; pointer-events: none; }
  .occupied { clip-path: inset(50% -1rem -1rem); }
  .eye { border-radius: 50%; }
</style>
