<script lang="ts">
  import type { Palette } from "#lib/scene/palette.ts";
  import { approvalProgress, canAdvance, narration, type SessionView } from "#lib/session/session.svelte.ts";
  import AnnualReview from "./AnnualReview.svelte";
  import Budget from "./Budget.svelte";
  import MissionReport from "./MissionReport.svelte";

  let { session, palette, onmenu }: { session: SessionView; palette: Palette; onmenu?: () => void } = $props();
  const view = $derived(session.view!);
  const close = $derived(view.options.find((o) => o.command.type === "CONTINUE"));
  const voted = $derived(session.ballots.some(b => b.player === session.player && b.type === "CONTINUE"));
  const approvals = $derived(view.phase === "upkeep" ? approvalProgress(session, "FINISH_UPKEEP") : undefined);
  const moment = $derived(session.moment);
  const advance = $derived(canAdvance(session) && narration(session)?.mine !== false ? next(session.revision) : undefined);
  function next(revision: string) {
    return () => session.advance(revision);
  }
</script>

{#if moment?.kind === "tally"}
  <MissionReport {view} {palette} report={moment.report} onadvance={advance} />
{:else if moment?.kind === "annual"}
  <AnnualReview {view} {palette} score={moment.score} onadvance={advance} />
{:else if view.phase === "over"}
  <MissionReport {view} {palette} {voted} onadvance={close && !voted && canAdvance(session) ? () => close && session.send(close.command) : undefined} />
{:else if view.phase === "upkeep"}
  <Budget {session} {view} {palette} {approvals} />
{:else if view.phase === "finished"}
  <AnnualReview {view} {palette} score={view.campaignStats.projectedScore!} final onadvance={session.readOnly ? undefined : onmenu} />
{/if}
