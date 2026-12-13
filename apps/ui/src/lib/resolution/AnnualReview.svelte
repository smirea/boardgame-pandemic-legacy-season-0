<script lang="ts">
  import { pack, scoreEntries, type FinalScoreBreakdown, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { quietArrival } from "#lib/motion/layout.svelte.ts";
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
  let selected = $state(-1);
  const record = $derived(results[selected] ?? results.at(-1));
</script>

<section class:restored {@attach feedback("AnnualReview", () => ({ final, score: score.total }))}>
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
                    <label class:fail={result.evaluation === "FAILING"}>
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
                <p>{record.reason}</p>
                <p>{record.completedObjectives} complete · {record.failedObjectives} failed · {record.turns} {record.turns === 1 ? "turn" : "turns"} · Funding {record.fundingBefore} → {record.fundingAfter}</p>
                <p class="agents">{record.seats.map(s => s.alias).join(" · ")}</p>
              </div>{/key}
            {/if}
          </div>
        </aside>
      </PaperSheet>
    </div>
  {/if}
  <PaperSheet {palette} tilt={final ? 1.35 : -1.1} stock="manila" crease elevated>
    <article class:final>
      <header><h1>Annual review</h1><strong>1962</strong></header>
      {#each scoreEntries(score) as row, i (row.label)}
        <p class="row" style:--order={i}>
          <span>{row.label}</span>
          <span>{row.quantity} × {row.value}</span>
          <b>{row.points > 0 ? "+" : ""}{row.points}</b>
        </p>
      {/each}
      <footer><h2>Final score</h2><strong>{score.total}</strong></footer>
      {#if final}<p class="close">End of campaign</p>{/if}
      {#if onadvance}
        <button type="button" class="go" onclick={onadvance}>{final ? "Table menu" : "Continue"} →</button>
      {/if}
    </article>
  </PaperSheet>
</section>

<style>
  section { display: flex; justify-content: center; align-items: center; font-variant-numeric: tabular-nums; animation: arrive 420ms var(--ease-mechanical) both; }
  .calendar { margin-right: calc(-1 * var(--space-1)); }
  aside, article { width: 38rem; padding: var(--space-8); }
  article { display: flow-root; }
  aside { width: 31rem; }
  h1, h2, footer strong, header strong, h3, .close { font-family: var(--font-display); font-weight: 700; line-height: 1; text-transform: uppercase; }
  header, footer { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 0.25rem solid; padding-bottom: var(--space-4); margin-bottom: var(--space-4); }
  h1, header strong { font-size: var(--font-size-display); }
  h2 { font-size: var(--font-size-overlay-title); }
  h3 { font-size: var(--font-size-body); }
  header strong, footer strong, .fail { color: var(--ink-stamp-soviet); }
  .row { display: grid; grid-template-columns: 1fr 6rem 4rem; gap: var(--space-1); align-items: center; padding: var(--space-2) 0; border-bottom: thin solid var(--border-paper); font-family: var(--font-typewriter); font-size: var(--font-size-body); animation: mark 240ms calc(var(--order) * 90ms) both; }
  .row span:not(:first-child), .row b { text-align: right; }
  .row b { font-size: var(--font-size-sheet-title); }
  footer { padding-top: var(--space-2); border-bottom: 0.24rem double; }
  footer strong { font-size: var(--font-size-poster); animation: mark 350ms 760ms both; }
  .close { float: left; margin-top: var(--space-3); font-size: var(--font-size-card-title); }
  .months { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-2); margin-block: var(--space-4); }
  .months div { border-top: 1px solid currentColor; padding-block: var(--space-2); }
  button, label { cursor: pointer; font-size: var(--font-size-body); font-weight: 700; }
  label { display: inline-block; position: relative; margin-top: var(--space-1-5); }
  input { position: absolute; inset: 0; width: 100%; height: 100%; appearance: none; cursor: pointer; }
  label span { display: block; padding: var(--space-1) var(--space-2); border: 1px solid transparent; }
  label:hover span { border-color: currentColor; }
  input:checked + span { background: var(--ink-paper); color: var(--ink-primary); }
  input:focus-visible, button:focus-visible { outline: 2px solid var(--ink-paper); outline-offset: 2px; }
  .go { display: block; margin-left: auto; padding: var(--space-3) var(--space-5); background: var(--surface-desk); color: var(--ink-primary); }
  .go:hover { color: var(--surface-saffron); }
  .entry { display: grid; align-content: start; gap: var(--space-2); line-height: 1.32; min-height: 10rem; overflow-wrap: anywhere; }
  .agents { font-family: var(--font-typewriter); font-size: var(--font-size-label); border-top: 1px solid var(--border-paper); padding-top: var(--space-2); }
  .restored, .restored .row, .restored footer strong,
  .final .row, .final footer strong { animation: none; }
  @media (prefers-reduced-motion: reduce) {
    .row, footer strong { animation: none; }
  }
  @keyframes arrive { from { transform: translate(1rem, 3rem) rotate(-3deg); opacity: 0; } }
  @keyframes mark { from { transform: translateY(-0.35rem); opacity: 0; } }
</style>
