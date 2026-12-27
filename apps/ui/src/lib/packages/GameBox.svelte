<script lang="ts">
  import { actor } from "#lib/motion/layout.svelte.ts";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { GameBoxProps } from "#lib/game/surfaces.ts";
  import { handlingSteps, settled } from "./handling.ts";
  import { packageRate } from "./motion.svelte.ts";
  import OpeningDesk from "./OpeningDesk.svelte";
  import Destroy from "./Destroy.svelte";
  import Exposure from "./Exposure.svelte";

  let { view, task, palette, step, oncomplete }: GameBoxProps = $props();
  const rate = packageRate();
  const speed = $derived(rate());
  const key = $derived.by(() => {
    switch (task.kind) {
      case "inventory": return task.kind;
      case "box": case "door": return task.kind + task.id;
      case "quarantine": case "expose": return `${task.kind}/${task.city}/${task.intensity}`;
      case "mark": return `mark/${task.city}/${task.sticker}`;
      case "destroy":
        if (task.item === "restrictions" || task.item === "objectives") return `${task.item}/${task.cards.join("-")}`;
        if (task.item === "infection") return `infection/${task.city}`;
        if (task.item === "blanks") return `blanks/${task.count}/${task.intensity}`;
        return task.item === "card" ? task.ref : task.item;
    }
  });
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

{#key key}
  <div class={['vault', { still: !speed }]} style:--time-scale={speed ? 1 / speed : 0}
    data-motion={task.kind === "destroy" ? actor("loss", key) : actor("slot", "package/" + key)}
    data-withdrawal={complete && (task.kind === "box" || task.kind === "door") ? "" : undefined}
    {@attach feedback("GameBox")}>
    {#if task.kind === "destroy"}
      <Destroy {view} {palette} {task} done={complete} oncomplete={advance} />
    {:else if task.kind === "expose" || task.kind === "quarantine" || task.kind === "mark"}
      <Exposure {view} {palette} {task} done={complete} oncomplete={advance} />
    {:else}
      <OpeningDesk {view} {task} {palette} step={position} oncomplete={advance} />
    {/if}
  </div>
{/key}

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
  .still :global(*) { transition: none; }
</style>
