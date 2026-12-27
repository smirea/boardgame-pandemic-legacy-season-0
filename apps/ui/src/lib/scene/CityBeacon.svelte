<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { cityOutline } from "#lib/board/cityBadge.ts";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { rootFontSizePx } from "#lib/design/tokens.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import type { CitySignal } from "#lib/symbols/beacon.ts";
  import type { Table } from "./table.svelte.ts";

  let { city, signal, intensity, opacity, progress, surface, reduced, drop = 0, covered = false, occupied = false }: {
    city: CityId;
    signal: CitySignal;
    intensity?: number;
    opacity: number;
    progress: number;
    surface: NonNullable<Table["surface"]>;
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
  const visualScale = $derived((56 * scale) / (3.5 * rootFontSizePx()));
</script>

<span class={{ occupied }} data-city-cue={city} data-signal={signal} style:opacity
  style:visibility={covered ? "hidden" : undefined}
  style:transform={`translate3d(${center.x}px, ${center.y}px, 0) translate(-50%, -50%) scale(${visualScale})`}>
  <Beacon {shape} fixedSize={56} preset={signal} {intensity} motion={reduced ? "still" : undefined} {progress} />
</span>

<style>
  span { position: absolute; left: 0; top: 0; width: 3.5rem; aspect-ratio: 1; pointer-events: none; }
  .occupied { clip-path: inset(50% -1rem -1rem); }
</style>
