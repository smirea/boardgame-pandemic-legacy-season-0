<script lang="ts">
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import AnnualReview from "./AnnualReview.svelte";
  import Budget from "./Budget.svelte";
  import MissionReport from "./MissionReport.svelte";

  let { session, palette, onmenu }: { session: SessionView; palette: Palette; onmenu: () => void } = $props();
  const view = $derived(session.view!);
  const close = $derived(view.options.find((o) => o.command.type === "CONTINUE"));
  const moment = $derived(session.moment);
  const advance = $derived(view.viewerSeat && !session.readOnly ? next(session.revision) : undefined);
  function next(revision: string) {
    return () => session.advance(revision);
  }
</script>

{#if moment?.kind === "tally"}
  <MissionReport {view} {palette} report={moment.report} onadvance={advance} />
{:else if moment?.kind === "annual"}
  <AnnualReview {view} {palette} score={moment.score} onadvance={advance} />
{:else if view.phase === "over"}
  <MissionReport {view} {palette} onadvance={close && !session.readOnly ? () => close && session.send(close.command) : undefined} />
{:else if view.phase === "upkeep"}
  <Budget {view} {palette} oncommand={(cmd) => session.send(cmd)} />
{:else if view.phase === "finished"}
  <AnnualReview {view} {palette} score={view.campaignStats.projectedScore!} final onadvance={session.readOnly ? undefined : onmenu} />
{/if}
