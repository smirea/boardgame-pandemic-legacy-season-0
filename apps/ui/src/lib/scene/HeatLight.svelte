<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { fade } from "svelte/transition";
  import { CITY_POS, CITY_RADIUS } from "#lib/board/mapData.ts";
  import { motionMs } from "#lib/design/tokens.ts";
  import type { BoardRiskSpotlight } from "./citySignals.ts";
  import type { Table } from "./table.svelte.ts";

  // The map glows where the next Threats could land. A likelier city burns wider and brighter.
  let { surface, spots, reduced }: {
    surface: NonNullable<Table["surface"]>;
    spots: readonly BoardRiskSpotlight[];
    reduced: boolean;
  } = $props();

  const id = $props.id();
  const unit = $derived(surface.toScreen({ x: 1, y: 0 }).x - surface.toScreen({ x: 0, y: 0 }).x);
  const heat = $derived([...Map.groupBy(spots, spot => spot.city)].map(([city, risks]) => {
    // The eye reads area, so the square root keeps a 5% city visible beside a 60% one.
    const chance = Math.sqrt(Math.min(1, Math.max(...risks.map(risk => risk.pct)) / 100));
    return { city, d: ring(surface.toScreen(CITY_POS[city]), (44 + 46 * chance) * unit), opacity: 0.5 + 0.5 * chance };
  }));
  /** Lights the ground and leaves the badge its own colors. */
  function ring({ x, y }: { x: number; y: number }, outer: number) {
    return [outer, CITY_RADIUS * unit].map(r => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`).join("");
  }
</script>

<svg aria-hidden="true" width={surface.width} height={surface.height}
  transition:fade={{ duration: reduced ? 0 : motionMs.standard }} {@attach feedback("HeatLight", () => ({ cities: heat.length }))}>
  <defs>
    <radialGradient {id}>
      <stop offset="0.35" class="core" /><stop offset="0.65" class="glow" /><stop offset="1" class="edge" />
    </radialGradient>
  </defs>
  {#each heat as { city, d, opacity } (city)}
    <path {d} {opacity} fill="url(#{id})" fill-rule="evenodd" />
  {/each}
</svg>

<style>
  svg { position: absolute; inset: 0; pointer-events: none; }
  .core { stop-color: var(--signal-espionage); }
  .glow { stop-color: var(--signal-espionage); stop-opacity: 0.55; }
  .edge { stop-color: var(--signal-espionage); stop-opacity: 0; }
</style>
