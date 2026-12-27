<script lang="ts">
  import TableVote from "#lib/game/TableVote.svelte";
  import { evaluateMonth, getsLateAttempt, pack, visibleResult, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { actor, quietArrival } from "#lib/motion/layout.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { untrack } from "svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import type { Tally } from "#lib/session/presentation.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";

  let { view, palette, report, session, onadvance }: {
    view: PlayerView;
    palette: Palette;
    report?: Tally;
    session: SessionView;
    onadvance?: () => void;
  } = $props();
  const campaign = $derived(view.campaign);
  const game = $derived(view.game!);
  const result = $derived(report && visibleResult(report.result));
  const retry = $derived(result && getsLateAttempt(result, result.evaluation));
  const complete = $derived(game.objectives.filter(o => o.status === "completed").length);
  const accomplished = $derived(complete > 0 && complete === game.objectives.length);
  const reason = $derived(result?.reason ?? game.outcome?.reason);
  const stats = $derived(result ?? game.stats);
  // The sheet stays on the table through the debrief, so only a report already filled in at mount rests.
  const restored = quietArrival() && untrack(() => !!report);
  let beside = $state<HTMLElement>();
  const training = $derived(campaign.month === 0);
</script>

<section bind:this={beside} class={{ restored }} data-motion={actor("sheet", "mission-report")} {@attach feedback("MissionReport", () => ({ month: campaign.month, evaluation: result?.evaluation }))}>
  <PaperSheet {palette} stock="security" elevated crease tilt={-1.2}>
    <article>
      <header>
        <p>{training ? "Training exercise" : `1962  /  Attempt ${result?.attempt ?? campaign.attempt}`}</p>
        <p>Turn {result?.turns ?? game.turn}</p>
      </header>
      <h1 tabindex="-1" data-vote-return>{campaign.monthName}</h1>
      <h2>{accomplished ? "Mission accomplished" : "Mission ended"}</h2>
      {#if result}
        <strong class={['stamp', { poor: result.evaluation === "FAILING", good: result.evaluation === "SUCCEEDING" }]} data-ping="report:evaluation"
          onanimationstart={() => soundscape.playFoley("stamp-thump")}>{result.evaluation}</strong>
      {/if}
      {#if !accomplished || reason !== "All objectives resolved"}<p class="reason">{reason}</p>{/if}
      <div class="objectives">
        {#each game.objectives as o (o.id)}
          {const completed = $derived(o.status === "completed")}
          {const failed = $derived(o.status === "failed" || (!completed && !!result))}
          <p data-ping={`objective:${o.id}`}>
            <span>{o.title}</span>
            <b class={{ good: completed, poor: failed }}>
              {#key failed}<span data-ink>{completed ? "✓ Complete" : failed ? "× Failed" : ""}{completed && retry ? " · carries over" : ""}</span>{/key}
            </b>
          </p>
        {/each}
      </div>
      {#if result && report}
        {#if training}
          <p data-present>Training leaves no permanent marks. Repeat this exercise or go on to January.</p>
        {:else}
          {const { fundingDelta } = $derived(evaluateMonth(result.failedObjectives))}
          {const total = $derived(result.fundingBefore + fundingDelta)}
          <div class="ledger" data-present data-ping="report:ledger">
            <p>
              <RuleTerm {beside} topic="funding" text="Event funding" /> · <b class="sum">{result.fundingBefore} {fundingDelta < 0 ? "−" : "+"} {Math.abs(fundingDelta)} = {total}</b>
              {#if total < result.fundingAfter}
                · minimum <b>{result.fundingAfter}</b>
              {:else if total > result.fundingAfter}
                · capped at <b>{result.fundingAfter}</b>
              {/if}
            </p>
            {#if campaign.month === 12}
              <p>Read the Legacy deck for your next orders.</p>
            {:else if retry}
              <p>Standing orders · Repeat {campaign.monthName}.</p>
            {:else}
              <p>Next mission · <b>{pack.monthNames[campaign.month + 1]}</b></p>
            {/if}
            {#if report.surveillance.length}
              <p><RuleTerm {beside} topic="surveillance" city={report.surveillance[0]} symbol="surveillance" text="+1 surveillance" />{report.surveillance.length > 1 ? " each" : ""} · {report.surveillance.map((id) => pack.cityById[id].name).join(", ")}</p>
            {/if}
            {#if report.contamination.length}
              <p><RuleTerm {beside} topic="contamination" city={report.contamination[0]} symbol="medusa" text="Contaminated" /> · {report.contamination.map((id) => pack.cityById[id].name).join(", ")}</p>
            {/if}
          </div>
        {/if}
      {/if}
      <footer>
        <span><RuleTerm {beside} topic="incident" symbol="incident" text={`${stats.incidents} incident${stats.incidents === 1 ? "" : "s"}`} /></span>
        {#if stats.outbreaks}<span><RuleTerm {beside} topic="outbreak" symbol="medusa" text={`${stats.outbreaks} outbreak${stats.outbreaks === 1 ? "" : "s"}`} /></span>{/if}
        {#if !report}
          <TableVote {session} type="CONTINUE" ping="report:debrief" step story
            label="Begin debrief →" voted="Voted to debrief" onclick={onadvance} />
        {:else if onadvance}
          <button type="button" data-briefing-step data-story-advance aria-keyshortcuts="Space" onclick={onadvance}>Continue →</button>
        {/if}
      </footer>
    </article>
  </PaperSheet>
</section>

<style>
  section {
    --report-width: 44rem;
    --rule-tip-width: min(29rem, (100vw - var(--report-width)) / 2 - var(--space-8));
    width: var(--report-width);
    font-variant-numeric: tabular-nums;
  }
  /* Tall enough for a filled-in report, so the sheet holds still while the debrief writes on it. */
  article { min-height: min(39rem, 100dvh - var(--space-16)); padding: var(--space-8) var(--space-10); display: flex; flex-direction: column; gap: var(--space-3); position: relative; font-size: var(--font-size-card-title); }
  header, h1, h2, button, b, .stamp { font-family: var(--font-display); font-weight: 700; text-transform: uppercase; line-height: 1.05; }
  header, .objectives p, footer { display: flex; justify-content: space-between; align-items: center; gap: var(--space-4); }
  header { border-bottom: 0.25rem solid currentColor; padding-bottom: var(--space-2); font-size: var(--font-size-label); letter-spacing: 0.11em; }
  h1 { font-size: var(--font-size-poster); }
  h2 { margin-top: calc(-1 * var(--space-2)); font-size: var(--font-size-overlay-title); }
  .stamp { position: absolute; right: var(--space-10); top: 5.2rem; border: 0.32rem double; font-size: var(--font-size-display); transform: rotate(-9deg); padding: var(--space-2) var(--space-3); mix-blend-mode: multiply; color: var(--ink-stamp-allied); animation: stamp var(--duration-standard) var(--ease-mechanical) var(--duration-deliberate) both; }
  .poor { color: var(--ink-stamp-soviet); }
  .good { color: var(--ink-stamp-neutral); }
  .reason { font-family: var(--font-typewriter); line-height: 1.35; }
  .reason, .objectives p > span { overflow-wrap: anywhere; }
  .objectives { margin: var(--space-2) 0; border-top: 1px solid var(--border-paper); }
  .objectives p { border-bottom: 1px solid var(--border-paper); padding: var(--space-2) 0; }
  b { white-space: nowrap; }
  .sum { font-family: var(--font-ui); }
  .ledger { display: grid; gap: var(--space-2); }
  footer { margin-top: auto; padding-top: var(--space-3); font-size: var(--font-size-body); }
  button { margin-left: auto; color: var(--ink-primary); background: var(--surface-desk); padding: var(--space-3) var(--space-6); font-size: var(--font-size-card-title); }
  button:enabled { cursor: pointer; }
  button:enabled:hover { color: var(--surface-saffron); }
  button:disabled { opacity: 0.5; }
  @media (prefers-reduced-motion: reduce) {
    .stamp { animation-delay: 0ms; }
  }
  .restored .stamp { animation: none; }
  @keyframes stamp { from { opacity: 0; transform: scale(1.55) rotate(-12deg); } 65% { transform: scale(0.95) rotate(-9deg); } }
</style>
