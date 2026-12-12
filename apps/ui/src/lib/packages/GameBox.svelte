<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { GameBoxProps } from "#lib/game/surfaces.ts";
  import { handlingSteps, settled } from "./handling.ts";
  import OpeningDesk from "./OpeningDesk.svelte";
  import Destroy from "./Destroy.svelte";

  let { view, task, palette, step, oncomplete }: GameBoxProps = $props();
  const key = $derived(task.kind === "destroy" ? (task.item === "card" ? task.ref : task.item) :
    task.kind === "inventory" ? task.kind : task.kind + task.id);
  const steps = $derived(handlingSteps(task));
  let local = $state({ key: "", index: 0 });
  const index = $derived(local.key === key ? local.index : 0);
  const position = $derived(step ?? steps[index]!);
  const complete = $derived(settled(position));
  const advance = $derived(oncomplete && !complete ? next : undefined);

  function next() {
    if (!oncomplete || complete) return;
    if (step) return oncomplete();
    local = { key, index: index + 1 };
    if (settled(steps[local.index]!)) oncomplete();
  }
</script>

<div class="vault" {@attach feedback("GameBox")}>
  {#key key}
    {#if task.kind === "destroy"}
      <Destroy {view} {palette} {task} done={complete} oncomplete={advance} />
    {:else}
      <OpeningDesk {view} {task} {palette} step={position} oncomplete={advance} />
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
