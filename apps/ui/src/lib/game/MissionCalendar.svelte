<script lang="ts">
  import { pack, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { campaignMarks } from "#lib/cards/tally.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";

  let { view, initialMonth, oninspect }: {
    view: PlayerView;
    initialMonth: number;
    oninspect?: (month: number) => void;
  } = $props();

  const campaign = $derived(view.campaign);
  const totals = $derived(view.campaignStats);
  const marks = $derived(campaignMarks(totals));
  const game = $derived(view.game!);
  const months = $derived(pack.monthNames.map((name, id) => {
    const reports = campaign.results.filter(r => r.month === id);
    return { name, id, reports, last: reports.at(-1), current: id === campaign.month };
  }));
  const latest = $derived(campaign.results.at(-1));
  const hasFundingHistory = $derived(campaign.results.some(result => result.month > 0));
  const outbreaksKnown = $derived(campaign.rules.includes("Y") || totals.totalOutbreaks > 0);
  let picked = $state<number>();
  let hovered = $state<number>();
  const month = $derived(months[(oninspect ? hovered : picked) ?? initialMonth]!);
  const live = $derived(month.current && !game.outcome?.evaluation);
  const reports = $derived(oninspect ? month.reports.slice(-1) : month.reports);
</script>

{#snippet counts(turns: number, incidents: number, escalations: number, outbreaks: number)}
  <p class="counts">
    <span><b>{turns}</b> {turns === 1 ? "turn" : "turns"}</span>
    <span><InlineSymbol id="incident" /> <b>{incidents}</b> {incidents === 1 ? "incident" : "incidents"}</span>
    {#if outbreaksKnown || outbreaks}
      <span><InlineSymbol id="outbreak" /> <b>{outbreaks}</b> {outbreaks === 1 ? "outbreak" : "outbreaks"}</span>
    {/if}
    <span><b>{escalations}</b> {escalations === 1 ? "escalation" : "escalations"}</span>
  </p>
{/snippet}

<section class={{ preview: !!oninspect }} data-ping-group="calendar" data-ping-fallback="hud:calendar"
  {@attach feedback("MissionCalendar", () => ({ month: month.id, preview: !!oninspect }))}>
  <h2>{oninspect ? pack.monthNames[campaign.month] : month.name} 1962</h2>
  <div class="months" role="group" aria-label="Mission calendar">
    {#each months as entry (entry.id)}
      <button type="button" data-ping={`calendar-month:${entry.id}`} data-ping-fallback="hud:calendar"
        aria-label={entry.name} aria-current={entry.current ? "date" : undefined}
        aria-pressed={entry === month} data-table-focus={!oninspect && entry === month ? "" : undefined}
        onpointerenter={() => hovered = entry.id} onpointerleave={() => hovered = undefined}
        onclick={() => { if (oninspect) oninspect(entry.id); else picked = entry.id; }}>
        {entry.id ? entry.name.slice(0, 3) : entry.name}
        <small data-grade={entry.last?.evaluation}>
          {entry.current && !game.outcome?.evaluation ? "Now" : entry.last?.evaluation.slice(0, 1) ?? "—"}
        </small>
      </button>
    {/each}
    {#if hasFundingHistory}
      <b>Funding</b>
      {#each months.slice(1) as entry (entry.id)}
        <span>{entry.last?.fundingAfter ?? "—"}</span>
      {/each}
    {/if}
  </div>
  <div class="grades">
    <span data-grade="SUCCEEDING">{totals.succeedingCount} Succeeding</span>
    <span data-grade="ADEQUATE">{totals.adequateCount} Adequate</span>
    <span data-grade="FAILING">{totals.failingCount} Failing</span>
    <span>Funding {campaign.funding}</span>
  </div>
  {#key month.id}
    <div class="records" aria-live="polite" data-response={picked === undefined ? undefined : ""}>
      {#if live}
        <h3>{month.name} · {month.id ? `Attempt ${campaign.attempt}` : `Training ${month.reports.length + 1}`} · {game.outcome ? "Mission ended" : "In progress"}</h3>
        {@render counts(game.turn, game.stats.incidents, game.stats.escalations, game.stats.outbreaks)}
      {/if}
      {#each reports as result, i (i)}
        {const delta = $derived(result.fundingAfter - result.fundingBefore)}
        <article>
          <h3>
            {month.name} · {month.id ? `Attempt ${result.attempt}` : `Training ${month.reports.length - reports.length + i + 1}`}
            <span class="badge" data-grade={result.evaluation}>{result.evaluation}</span>
            {#if month.id}
              <span class="funding">
                {#if oninspect}Funding{:else}<RuleTerm topic="funding" text="Funding" />{/if}
                {result.fundingBefore} → {result.fundingAfter} ({delta > 0 ? "+" : ""}{delta})
              </span>
            {/if}
          </h3>
          <p>Objectives · <b>{result.completedObjectives}</b> completed · <b>{result.failedObjectives}</b> failed</p>
          {@render counts(result.turns, result.incidents, result.escalations, result.outbreaks)}
          {#if !oninspect}
            <p class="counts">
              {#each result.seats as seat (seat.seat)}
                <span><b>{seat.seat.replace("seat-", "Seat ")}</b> {seat.alias}
                  {#if seat.burned}<strong data-grade="FAILING"> · {seat.burned.alias} burned</strong>{/if}
                </span>
              {/each}
            </p>
            {#if result.reason}<p>{result.reason}</p>{/if}
          {/if}
        </article>
      {:else}
        {#if !live}<h3>{month.name} · No report on file</h3>{/if}
        {#if oninspect && latest}
          <p>Last filed · {pack.monthNames[latest.month]} · {latest.evaluation}
            {#if latest.month} · Funding {latest.fundingBefore} → {latest.fundingAfter}{/if}
          </p>
        {/if}
      {/each}
    </div>
  {/key}
  <footer data-ping="calendar:totals">
    <h3>
      Campaign · {totals.totalGames} {totals.totalGames === 1 ? "mission" : "missions"}
      {#if oninspect || !totals.burnedAliases}
        <span>· {totals.burnedAliases} {totals.burnedAliases === 1 ? "burn" : "burns"}</span>
      {/if}
    </h3>
    {@render counts(totals.totalTurns, totals.totalIncidents, totals.totalEscalations, totals.totalOutbreaks)}
    {#if !oninspect && marks.length}
      <p class="counts" aria-label="Permanent marks">
        {#each marks as mark (mark.label)}<span><b>{mark.count}</b> {mark.label}</span>{/each}
      </p>
    {/if}
  </footer>
</section>

<style>
  section { font-variant-numeric: tabular-nums; font-size: var(--font-size-body); white-space: normal; line-height: 1.35; }
  .preview { width: 35rem; padding: var(--space-4); pointer-events: auto; }
  h2, h3, button, .grades { font-family: var(--font-display); font-weight: 700; text-transform: uppercase; }
  h2 { font-size: var(--font-size-display); line-height: 1.08; }
  .preview h2 { font-size: var(--font-size-sheet-title); }
  h3 { font-size: var(--font-size-card-title); display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
  .months { display: grid; grid-template-columns: auto repeat(12, 1fr); margin-block: var(--space-2); text-align: center; font-size: var(--font-size-label); }
  button { font-size: var(--font-size-label); cursor: pointer; padding: var(--space-1); border-bottom: 0.125rem solid var(--border-paper); }
  small { display: block; font-size: inherit; }
  button[aria-current] { background: var(--surface-saffron); border-color: currentColor; }
  button:hover, button[aria-pressed="true"] { background: var(--ink-paper); color: var(--surface-manila); }
  button:is(:hover, [aria-pressed="true"]) small { color: inherit; }
  .grades, .counts { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-3); }
  .grades { justify-content: space-between; }
  [data-grade="SUCCEEDING"] { color: var(--ink-stamp-neutral); }
  [data-grade="ADEQUATE"] { color: var(--ink-stamp-allied); }
  [data-grade="FAILING"] { color: var(--ink-stamp-soviet); }
  .badge { border: 0.1rem solid; padding-inline: var(--space-1); font-size: var(--font-size-label); }
  .funding { margin-left: auto; }
  .records, footer, article + article, .records > h3 ~ article { margin-top: var(--space-3); padding-top: var(--space-2); border-top: 0.0625rem solid var(--border-paper); }
  .records { max-height: 46vh; overflow-y: auto; /* lint-design:allow-scroll */ }
  p { margin-top: var(--space-1); }
  .counts span { overflow-wrap: anywhere; }
</style>
