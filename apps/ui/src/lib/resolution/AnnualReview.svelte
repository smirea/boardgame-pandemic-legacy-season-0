<script lang="ts">
  import { pack, scoreEntries, visibleResult, type FinalScoreBreakdown, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { actor, quietArrival } from "#lib/motion/layout.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

  let { score, view, palette, final = false, onadvance }: {
    score: FinalScoreBreakdown;
    view: PlayerView;
    palette: Palette;
    final?: boolean;
    onadvance?: () => void;
  } = $props();
  const restored = quietArrival();
  const calendar = $props.id();
  const results = $derived(view.campaign.results.filter((r) => r.month > 0));
  const failures = $derived(results.filter(result => result.evaluation === "FAILING"));
  function failedMonths(attempt: number) {
    return failures.filter(result => result.attempt === attempt).map(result => pack.monthNames[result.month]).join(", ");
  }
  const retries = $derived(failedMonths(2));
  const evaluation = $derived.by(() => {
    const number = view.campaign.finalEvaluationDebrief;
    if (!final || number == null) return null;
    const tier = pack.debriefArchive[number]?.fullText.match(/^CIA Evaluation \(Dec\. 1962\)\. ([^.]+)\./)?.[1];
    if (!tier) throw new Error(`Missing CIA evaluation in debrief ${number}`);
    return { number, tier };
  });
  let selected = $state(-1);
  const record = $derived(results[selected] ?? results.at(-1));
</script>

<section class={{ restored }} data-motion={actor("sheet", final ? "final-file" : "annual-review")} {@attach feedback("AnnualReview", () => ({ final, score: score.total }))}>
  {#if final}
    <div class="calendar">
      <PaperSheet {palette} tilt={-2.1} stock="security" seed={13} coffeeRing elevated>
        <aside>
          <h2>Operations</h2>
          <div class="months" role="radiogroup" aria-label="Mission attempts">
            {#each Array.from({ length: 12 }, (_, index) => index + 1) as month (month)}
              <div>
                <h3>{pack.monthNames[month]}</h3>
                {#each results as result, i (i)}
                  {#if result.month === month}
                    <label class={{ fail: result.evaluation === "FAILING" }} data-ping={`review-attempt:${result.month}:${result.attempt}`}>
                      <input type="radio" name={calendar} checked={record === result}
                        aria-label={`${pack.monthNames[month]}, attempt ${result.attempt}, ${result.evaluation}`}
                        onchange={() => { selected = i; soundscape.playFoley("paper-slide"); }} />
                      <span>{result.evaluation === "SUCCEEDING" ? "✓" : result.evaluation === "FAILING" ? "×" : "≈"} {result.attempt}</span>
                    </label>
                  {/if}
                {/each}
              </div>
            {/each}
          </div>
          <div aria-live="polite" aria-atomic="true">
            {#if record}
              {#key selected}<div class="entry" data-response={selected < 0 ? undefined : ""}>
                <h3>{pack.monthNames[record.month]} · Attempt {record.attempt} · {record.evaluation}</h3>
                <p>{visibleResult(record).reason}</p>
                <p>{record.completedObjectives} complete · {record.failedObjectives} failed · {record.turns} {record.turns === 1 ? "turn" : "turns"} · Funding {record.fundingBefore} → {record.fundingAfter}</p>
                <table>
                  <thead><tr><th>Seat</th><th>Passport</th><th>Alias</th></tr></thead>
                  <tbody>
                    {#each record.seats as { seat, passport, alias, burned } (seat)}
                      {const booklet = $derived(passport ?? burned?.passport)}
                      <tr>
                        <th scope="row">{seat.slice(-1)}</th>
                        {#if booklet}
                          {const cover = $derived(palette.seat[booklet])}
                          <td><span class="cover" style:--cover={cover.color}>{cover.label}</span></td>
                          <td>
                            {#if burned}
                              {burned.alias} · Burned
                              {#if alias !== "Burned"}<div>Temporary · {alias}</div>{/if}
                            {:else}
                              {alias}
                            {/if}
                          </td>
                        {:else}
                          <td>None</td>
                          <td>{alias === "Burned" ? "Burned · name unrecorded" : `Temporary · ${alias}`}</td>
                        {/if}
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>{/key}
            {/if}
          </div>
        </aside>
      </PaperSheet>
    </div>
  {/if}
  <PaperSheet {palette} tilt={final ? 1.35 : -1.1} stock="manila" crease elevated>
    <article class={{ final }}>
      <header><h1><RuleTerm topic="annual" text="Annual review" /></h1><strong>1962</strong></header>
      {#each scoreEntries(score) as row, i (row.label)}
        <p class="row" data-ping={`review-score:${i}`} style:--order={i}>
          <span>{row.label}</span>
          <span>{row.quantity} × {row.value}</span>
          <b>{row.points > 0 ? "+" : ""}{row.points}</b>
          {#if row.label === "Failed first attempts" && failures.length}
            <span class="detail">{failedMonths(1)}</span>
            {#if retries}
              <span class="detail">Failed retries · 0 points — {retries}</span>
            {/if}
          {/if}
        </p>
      {/each}
      <footer data-ping="review:total"><h2>Final score</h2><strong>{score.total}</strong></footer>
      {#if evaluation}
        <div class="grade" data-ping="review:grade">
          <h2>{evaluation.tier}</h2>
          <p>CIA evaluation · Debrief {evaluation.number}</p>
        </div>
      {/if}
      {#if onadvance}
        <button type="button" class="go" data-briefing-step data-story-advance aria-keyshortcuts="Space" onclick={onadvance}>Continue →</button>
      {/if}
    </article>
  </PaperSheet>
</section>

<style>
  section { display: flex; justify-content: center; align-items: center; font-variant-numeric: tabular-nums; }
  .calendar { margin-right: calc(-1 * var(--space-1)); }
  aside, article { width: 38rem; padding: var(--space-8); }
  article { display: flow-root; }
  aside { width: 36rem; }
  h1, h2, footer strong, header strong, h3 { font-family: var(--font-display); font-weight: 700; line-height: 1; text-transform: uppercase; }
  header, footer { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 0.25rem solid; padding-bottom: var(--space-4); margin-bottom: var(--space-4); }
  h1, header strong { font-size: var(--font-size-display); }
  h2 { font-size: var(--font-size-overlay-title); }
  h3 { font-size: var(--font-size-body); }
  header strong, footer strong, .fail { color: var(--ink-stamp-soviet); }
  .row { display: grid; grid-template-columns: 1fr 6rem 4rem; gap: var(--space-1); align-items: center; padding: var(--space-2) 0; border-bottom: thin solid var(--border-paper); font-family: var(--font-typewriter); font-size: var(--font-size-body); animation: mark var(--duration-standard) calc(var(--order) * var(--duration-fast) / 2) both; }
  .row span:nth-child(2), .row b { text-align: right; }
  .row b { font-size: var(--font-size-sheet-title); }
  footer { padding-top: var(--space-2); border-bottom: 0.24rem double; }
  footer strong { font-size: var(--font-size-poster); animation: mark var(--duration-deliberate) calc(2 * var(--duration-deliberate)) both; }
  .detail { grid-column: 1 / -1; font-size: var(--font-size-label); line-height: 1.25; }
  .grade { float: left; }
  .grade h2 { color: var(--ink-stamp-soviet); }
  .grade p, thead, .cover { font-weight: 700; font-size: var(--font-size-label); line-height: 1.4; font-family: var(--font-display); text-transform: uppercase; letter-spacing: 0.06em; }
  .months { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-2); margin-block: var(--space-4); }
  .months div { border-top: 1px solid currentColor; padding-block: var(--space-2); }
  button, label { cursor: pointer; font-size: var(--font-size-body); font-weight: 700; }
  label { display: inline-block; position: relative; margin-top: var(--space-1-5); }
  input { position: absolute; inset: 0; width: 100%; height: 100%; appearance: none; cursor: pointer; }
  label span { display: block; padding: var(--space-1) var(--space-2); border: 1px solid transparent; }
  label:hover span { border-color: currentColor; }
  input:checked + span { background: var(--ink-paper); color: var(--ink-primary); }
  .go { display: block; margin-left: auto; padding: var(--space-3) var(--space-5); background: var(--surface-desk); color: var(--ink-primary); }
  .go:hover { color: var(--surface-saffron); }
  .entry { display: grid; align-content: start; gap: var(--space-2); line-height: 1.32; min-height: 16rem; overflow-wrap: anywhere; }
  table { border-collapse: collapse; text-align: left; font-size: var(--font-size-body); line-height: 1.25; font-family: var(--font-typewriter); }
  th, td { border-top: 1px solid var(--border-paper); padding-block: var(--space-1); vertical-align: top; }
  th:first-child { width: 3rem; }
  th:nth-child(2) { width: 7rem; }
  .cover { display: inline-block; padding-inline: var(--space-2); background: color-mix(in srgb, var(--cover) 25%, var(--surface-manila)); border: 1px solid var(--ink-paper); box-shadow: inset var(--space-1) 0 var(--cover); }
  .restored .row, .restored footer strong,
  .final .row, .final footer strong { animation: none; }
  @media (prefers-reduced-motion: reduce) {
    .row, footer strong { animation: none; }
  }
  @keyframes mark { from { transform: translateY(-0.35rem); opacity: 0; } }
</style>
