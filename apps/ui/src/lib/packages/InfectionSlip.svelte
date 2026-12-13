<script lang="ts">
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { getCard, infection, infectionSource, originalSide } from "#lib/cards/catalog.ts";
  import type { PackageTask } from "#lib/game/surfaces.ts";

  let { task, written = false }: {
    task: Extract<PackageTask, { kind: "expose" } | { item: "blanks" | "infection" }>;
    written?: boolean;
  } = $props();

  const card = $derived("city" in task
    ? infection(task.city, task.intensity)
    : getCard(infectionSource(task.intensity, task.trialMonth)));
  const front = $derived(originalSide(card, false));
  const name = $derived(written && "city" in task ? card.title : "");
</script>

<span class="slip" class:numbered={task.intensity > 0} role="img"
  aria-label={`${name || "Blank"} Infection card${task.intensity ? " · Starting intensity " + task.intensity : ""}`}>
  <ArchivePrint src={front.url} label="" />
  {#if name}<b>{name}</b>{/if}
</span>

<style>
  .slip {
    display: block; position: relative; width: 100%; aspect-ratio: 1022 / 725;
    border-radius: 3% / 4%; overflow: hidden; box-shadow: var(--shadow-slip);
  }
  b {
    position: absolute; left: 5%; top: 78%; width: 59%; height: 14%;
    display: grid; place-content: center; color: var(--ink-stamp-allied);
    font-size: var(--font-size-overlay-title); line-height: 1; font-family: var(--font-typewriter);
    transform: rotate(-2deg); white-space: nowrap;
  }
  .numbered b { top: 73%; }
</style>
