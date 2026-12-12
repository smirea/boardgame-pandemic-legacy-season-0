<script lang="ts">
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { getCard, infection, originalSide } from "#lib/cards/catalog.ts";
  import type { PackageTask } from "#lib/game/surfaces.ts";

  let { task, written = false }: {
    task: Extract<PackageTask, { kind: "expose" } | { item: "blanks" }>;
    written?: boolean;
  } = $props();

  // A blank has no city. Use the first original print of each stock, without exposing the later Outbreak rules.
  const blanks = ["legacy/02-06", "legacy/06-09", "legacy/08-05", "legacy/09-06"];
  const card = $derived.by(() => {
    if (task.kind === "expose") return infection(task.city, task.intensity);
    const id = blanks[task.intensity];
    if (!id) throw new Error(`Missing blank Infection print for intensity ${task.intensity}`);
    return getCard(id);
  });
  const front = $derived(originalSide(card, false));
  const name = $derived(written && task.kind === "expose" ? card.title : "");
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
