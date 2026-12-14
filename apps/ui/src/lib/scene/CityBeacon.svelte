<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { cityOutline } from "#lib/board/cityBadge.ts";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { pxToRem } from "#lib/design/tokens.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { citySignals, type CitySignal } from "./citySignals.ts";
  import type { Table } from "./table.svelte.ts";

  let { city, signal, opacity, progress, surface, piece, reduced }: {
    city: CityId;
    signal: CitySignal;
    opacity: number;
    progress: number;
    surface: NonNullable<Table["surface"]>;
    piece: Table["hoveredPiece"];
    reduced: boolean;
  } = $props();

  const point = $derived(CITY_POS[city]);
  const center = $derived(surface.toScreen(point));
  const scale = $derived((surface.toScreen({ ...point, x: point.x + 28 }).x - center.x) / 28);
  const shape = $derived(cityOutline(pack.cityById[city].region));
  const eye = $derived(signal === "hover" && piece?.city === city && piece.id === "surveillance" && piece.position());
  let badge = $state<HTMLSpanElement>();
  let token = $state<HTMLSpanElement>();
  const targets = $derived(eye && badge && token ? [{ element: badge, shape }, token] : undefined);
</script>

<span bind:this={badge} data-city-cue={city} data-signal={signal} style:opacity
  style:left={pxToRem(center.x)} style:top={pxToRem(center.y)} style:width={pxToRem(56 * scale)}>
  <Beacon {shape} {targets} {...citySignals[signal]} motion={reduced || signal === "hover" ? "still" : undefined} {progress} />
</span>
{#if eye}
  <span bind:this={token} class="eye" style:left={pxToRem(eye.x)} style:top={pxToRem(eye.y)} style:width={pxToRem(24 * scale)}></span>
{/if}

<style>
  span { position: absolute; aspect-ratio: 1; translate: -50% -50%; pointer-events: none; }
  .eye { border-radius: 50%; }
</style>
