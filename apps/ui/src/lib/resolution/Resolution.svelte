<script lang="ts">
  import { Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { approvalProgress, canAdvance, narration, type SessionView } from "#lib/session/session.svelte.ts";
  import AnnualReview from "./AnnualReview.svelte";
  import Budget from "./Budget.svelte";
  import MissionReport from "./MissionReport.svelte";

  let { session, palette, onmenu }: { session: SessionView; palette: Palette; onmenu?: () => void } = $props();
  let budget = $state<ReturnType<typeof Budget>>();
  export function upkeepMap() {
    return budget?.upkeepMap();
  }
  const view = $derived(session.view!);
  const close = $derived(view.options.find((o) => o.command.type === "CONTINUE"));
  const approvals = $derived(view.phase === "upkeep" ? approvalProgress(session, "FINISH_UPKEEP") : undefined);
  const moment = $derived(session.moment);
  const advance = $derived(canAdvance(session) && narration(session)?.mine !== false ? next(session.revision) : undefined);
  function next(revision: string) {
    return () => session.advance(revision);
  }
</script>

{#if moment?.kind === "tally"}
  <MissionReport {session} {view} {palette} report={moment.report} onadvance={advance} />
{:else if moment?.kind === "annual"}
  <AnnualReview {view} {palette} score={moment.score} onadvance={advance} />
{:else if view.phase === "over"}
  <MissionReport {session} {view} {palette} onadvance={close ? () => close && session.send(close.command) : undefined} />
{:else if view.phase === "upkeep"}
  {const docked = $derived(!!upkeepMap())}
  <Scrim label="Between games" asideMode="dock-right" aside={docked} modal={!docked}>
    <Budget bind:this={budget} {session} {view} {palette} {approvals} />
  </Scrim>
{:else if view.phase === "finished"}
  <AnnualReview {view} {palette} score={view.campaignStats.projectedScore!} final onadvance={session.readOnly ? undefined : onmenu} />
{/if}
