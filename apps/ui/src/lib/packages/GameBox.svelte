<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { GameBoxProps } from "#lib/game/surfaces.ts";
  import OpeningDesk from "./OpeningDesk.svelte";
  import Destroy from "./Destroy.svelte";

  let { view, task, palette, oncomplete }: GameBoxProps = $props();
  const key = $derived(task.kind === "destroy" ? [task.item, task.label].join("/") :
    task.kind === "inventory" ? task.kind : task.kind + task.id);
</script>

<div class="vault" {@attach feedback("GameBox")}>
  {#key key}
    {#if task.kind === "destroy"}
      <Destroy {palette} {task} {oncomplete} />
    {:else}
      <OpeningDesk {view} {task} {palette} {oncomplete} />
    {/if}
  {/key}
</div>

<style>
  .vault {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    font-variant-numeric: tabular-nums;
    color: var(--ink-primary);
    font-size: var(--font-size-body);
    isolation: isolate;
    container-type: size;
  }
</style>
