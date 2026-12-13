<script lang="ts">
  import { pack, type PlayerView } from "@repo/game";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { campaignMarks } from "#lib/cards/tally.ts";

  let { view, initialMonth }: { view: PlayerView; initialMonth: number } = $props();

  const group = $props.id();
  const campaign = $derived(view.campaign);
  const game = $derived(view.game!);
  const totals = $derived(view.campaignStats);
  const marks = $derived(campaignMarks(totals));
  const months = $derived([...new Set([...campaign.results.map(r => r.month), campaign.month])]);
  let picked = $state<number>();
  const requested = $derived(picked ?? initialMonth);
  const month = $derived(months.includes(requested) ? requested : campaign.month);
  const results = $derived(campaign.results.filter(r => r.month === month).reverse());
  let training = $state(0);
  const records = $derived(month ? results : results.slice(training, training + 1));
  const live = $derived(month === campaign.month && !game.outcome?.evaluation);
</script>

{#snippet counts(turns: number, incidents: number, escalations: number, outbreaks: number)}
  <p class="counts">
    <span><b>{turns}</b> {turns === 1 ? "turn" : "turns"}</span>
    <span><b>{incidents}</b> {incidents === 1 ? "incident" : "incidents"}</span>
    <span><b>{escalations}</b> {escalations === 1 ? "escalation" : "escalations"}</span>
    {#if outbreaks}<span><b>{outbreaks}</b> {outbreaks === 1 ? "outbreak" : "outbreaks"}</span>{/if}
  </p>
{/snippet}

<section {@attach feedback("MissionCalendar", () => ({ month }))}>
  <h2>{pack.monthNames[month]} 1962</h2>
  {#if months.length > 1}
    <div class="months" role="radiogroup" aria-label="Mission calendar">
      {#each months as id (id)}
        {@const name = pack.monthNames[id]!}
        <label data-ping={`calendar-month:${id}`}>
          <input type="radio" name={group} checked={id === month} data-table-focus={id === month ? "" : undefined}
            aria-label={name} aria-current={id === campaign.month ? "date" : undefined} onchange={() => picked = id} />
          <span>{id ? name.slice(0, 3) : name}</span>
        </label>
      {/each}
    </div>
  {/if}
  <div aria-live="polite">
    {#key month}
      <div class="records" class:browsing={months.length > 1} data-response={picked === undefined ? undefined : ""}>
        {#if live}
          <h3>{month ? `Attempt ${campaign.attempt}` : `Training ${results.length + 1}`} · {game.outcome ? "Mission ended" : "In progress"}</h3>
          {@render counts(game.turn, game.stats.incidents, game.stats.escalations, game.stats.outbreaks)}
        {/if}
        {#each records as result, i (i)}
          <h3>
            {#if !month && results.length > 1}
              <button type="button" aria-label="Previous training report" onclick={() => training = (training + 1) % results.length}>←</button>
              Training {results.length - training} of {results.length}
              <button type="button" aria-label="Next training report" onclick={() => training = (training + results.length - 1) % results.length}>→</button>
            {:else}
              {month ? `Attempt ${result.attempt}` : "Training 1"}
            {/if}
            · {result.evaluation}
            {#if month}<span class="funding"><RuleTerm topic="funding" text="Funding" /> {result.fundingBefore} → {result.fundingAfter}</span>{/if}
          </h3>
          {#key training}
            <div data-response={!month && results.length > 1 ? "" : undefined}>
              <p>{result.reason}</p>
              {@render counts(result.turns, result.incidents, result.escalations, result.outbreaks)}
            </div>
          {/key}
        {/each}
      </div>
    {/key}
  </div>
  {#if totals.totalGames}
    <footer data-ping="calendar:totals">
      <h3>Campaign · {totals.totalGames} {totals.totalGames === 1 ? "mission" : "missions"} on file</h3>
      <p>{totals.succeedingCount} succeeding · {totals.adequateCount} adequate · {totals.failingCount} failing</p>
      {@render counts(totals.totalTurns, totals.totalIncidents, totals.totalEscalations, totals.totalOutbreaks)}
      {#if marks.length}
        <p class="counts" aria-label="Permanent marks">
          {#each marks as mark (mark.label)}<span><b>{mark.count}</b> {mark.label}</span>{/each}
        </p>
      {/if}
    </footer>
  {/if}
</section>

<style>
  h2, h3, label { font-family: var(--font-display); font-weight: 700; text-transform: uppercase; }
  h2 { font-size: var(--font-size-display); line-height: 1.08; }
  h3 { font-size: var(--font-size-sheet-title); margin-bottom: var(--space-1); }
  .months { display: flex; gap: var(--space-1); margin-top: var(--space-3); }
  label { display: grid; position: relative; flex: auto; text-align: center; }
  input { position: absolute; inset: 0; width: 100%; height: 100%; appearance: none; cursor: pointer; }
  label span { padding: var(--space-1); border-bottom: 2px solid var(--border-paper); }
  label:hover span { background: var(--surface-sticker); }
  input:checked + span { background: var(--ink-paper); color: var(--surface-manila); border-color: currentColor; text-decoration: underline; }
  input:focus-visible { outline-color: var(--ink-paper); outline-offset: 1px; }
  button { border: 1px solid; padding-inline: var(--space-2); cursor: pointer; }
  button:hover { background: var(--surface-sticker); }
  button:focus-visible { outline-color: var(--ink-paper); }
  .funding { float: right; font-size: var(--font-size-card-title); color: var(--ink-paper); }
  .browsing { min-height: 16rem; }
  .records h3 { margin-top: var(--space-4); color: var(--ink-stamp-allied); }
  .counts { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-5); margin-top: var(--space-1); }
  footer { margin-top: var(--space-4); padding-top: var(--space-3); border-top: 2px solid; }
</style>
