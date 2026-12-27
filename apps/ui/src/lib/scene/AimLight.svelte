<script lang="ts">
  import type { CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { fade } from "svelte/transition";
  import { CITY_POS, CITY_RIM, routeBetween, type SheetPoint } from "#lib/board/mapData.ts";
  import { motionMs } from "#lib/design/tokens.ts";
  import type { Table } from "./table.svelte.ts";

  // The lamp narrows to the cities in reach. Roads run out from the piece that will travel them.
  let { surface, cities, from, stand, hovered, reduced }: {
    surface: NonNullable<Table["surface"]>;
    cities: ReadonlySet<CityId>;
    from?: CityId;
    /** The fan of pawns in the city being left. Roads pass behind it. */
    stand?: NonNullable<Table["standBounds"]>;
    hovered: CityId | null;
    reduced: boolean;
  } = $props();

  const id = $props.id();
  const pools = $derived([...cities, ...(from && !cities.has(from) ? [from] : [])]);
  const unit = $derived(surface.toScreen({ x: 1, y: 0 }).x - surface.toScreen({ x: 0, y: 0 }).x);
  const fan = $derived.by(() => {
    if (!stand || stand.city !== from) return;
    const start = surface.toScreen({ x: stand.west, y: stand.north });
    const end = surface.toScreen({ x: stand.east, y: stand.south });
    return { x: start.x, y: start.y, width: end.x - start.x, height: end.y - start.y };
  });
  function trace(points: readonly SheetPoint[]) {
    return points.map((point, i) => {
      const { x, y } = surface.toScreen(point);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join("");
  }
  const roads = $derived(from ? [...cities].flatMap(city => routeBetween(from, city).map((points, i) => ({
    city, key: city + i, d: trace(points),
  }))) : []);
</script>

<svg aria-hidden="true" width={surface.width} height={surface.height} class={{ reduced }}
  transition:fade={{ duration: reduced ? 0 : motionMs.standard }} {@attach feedback("AimLight", () => ({ from, cities: [...cities] }))}>
  <defs>
    <radialGradient id={id + "-pool"}>
      <stop offset="0.45" stop-color="black" /><stop offset="1" stop-color="black" stop-opacity="0" />
    </radialGradient>
    <mask {id}>
      <rect width="100%" height="100%" fill="white" />
      {#each roads as road (road.key)}<path d={road.d} class="clear" />{/each}
      {#each pools as city (city)}
        {const at = $derived(surface.toScreen(CITY_POS[city]))}
        <circle cx={at.x} cy={at.y} r={62 * unit} fill="url(#{id}-pool)" />
      {/each}
    </mask>
    <mask id={id + "-clear"}>
      <rect width="100%" height="100%" fill="white" />
      {#each pools as city (city)}
        {const at = $derived(surface.toScreen(CITY_POS[city]))}
        <circle cx={at.x} cy={at.y} r={(CITY_RIM + 3) * unit} fill="black" />
      {/each}
      {#if fan}<rect {...fan} fill="black" />{/if}
    </mask>
  </defs>
  <rect class="dusk" width="100%" height="100%" mask="url(#{id})" />
  <g mask="url(#{id}-clear)">
  {#each roads as road (road.key)}
    <g class={{ hot: hovered === road.city }}>
      <path d={road.d} class="edge" pathLength="1" />
      <path d={road.d} class="road" pathLength="1" />
    </g>
  {/each}
  </g>
</svg>

<style>
  svg { position: absolute; inset: 0; pointer-events: none; fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .dusk { fill: var(--surface-chrome); opacity: 0.5; }
  .clear { stroke: black; stroke-opacity: 0.8; stroke-width: 1.1rem; }
  .edge { stroke: var(--ink-paper); stroke-width: 0.5rem; }
  .road { stroke: var(--surface-saffron); stroke-width: 0.25rem; }
  .hot .edge { stroke-width: 0.75rem; }
  .hot .road { stroke-width: 0.45rem; }
  @media (prefers-reduced-motion: no-preference) {
    svg:not(.reduced) g path {
      stroke-dasharray: 1; animation: reach var(--duration-deliberate) var(--ease-mechanical) backwards;
    }
  }
  /* lint-perf:allow-paint-animation */
  @keyframes reach { from { stroke-dashoffset: 1; } }
</style>
