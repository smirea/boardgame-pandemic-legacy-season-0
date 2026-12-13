<script lang="ts">
  import { pack } from "@repo/game";
  import type { PackageTask } from "#lib/game/surfaces.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let { task, written = false }: {
    task: Extract<PackageTask, { kind: "expose" } | { item: "blanks" | "infection" }>;
    written?: boolean;
  } = $props();

  const name = $derived(written && "city" in task ? pack.cityById[task.city].name : "");
  const intensity = $derived(task.intensity);
</script>

<span class="slip" role="img"
  aria-label={`${name || "Blank"} Infection card${intensity ? " · Starting intensity " + intensity : ""}`}>
  <strong>Infection <InlineSymbol id="medusa" /></strong>
  {#if intensity}
    <span class="cubes">
      {#each Array(intensity) as _, i (i)}<InlineSymbol id="medusa" />{/each}
    </span>
    <span>Starting intensity {intensity}</span>
    <span>During setup, put {intensity} disease {intensity === 1 ? "cube" : "cubes"} into this city.</span>
  {/if}
  <span class="city"><b>{name}</b>City name</span>
</span>

<style>
  .slip {
    display: flex; position: relative; width: 100%; aspect-ratio: 1022 / 725;
    flex-direction: column; align-items: center; justify-content: space-between;
    border-radius: 3% / 4%; overflow: hidden; box-shadow: var(--shadow-slip); text-align: center;
    background: var(--surface-map-margin); color: var(--ink-paper); border: 0.4rem solid var(--ink-paper);
    font-size: var(--font-size-label); font-weight: 600; padding-bottom: var(--space-2);
  }
  strong {
    width: 100%; background: var(--ink-paper); color: var(--surface-map-margin); text-transform: uppercase;
    font-size: var(--font-size-overlay-title); font-family: var(--font-display); padding: var(--space-1);
    display: flex; align-items: center; justify-content: center; gap: var(--space-2);
  }
  .cubes { display: flex; font-size: var(--font-size-sheet-title); }
  .city { width: 85%; font-size: var(--font-size-label); text-transform: uppercase; }
  b {
    display: block; min-height: 1.2em; border-bottom: 0.125rem solid var(--ink-paper);
    color: var(--ink-stamp-allied); font-size: var(--font-size-overlay-title); line-height: 1.1;
    font-family: var(--font-typewriter); white-space: nowrap; text-transform: none;
  }
</style>
