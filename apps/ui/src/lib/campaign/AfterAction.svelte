<script lang="ts">
  import { evaluateMonth, getsLateAttempt, pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import CityCard from "#lib/cards/CityCard.svelte";
  import { CAST_ROSTER, characterBustFor } from "#lib/characters/cast.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import type { CampaignDesk } from "./campaign.ts";
  import EvaluationStamp from "./EvaluationStamp.svelte";

  let { view, game, palette, mapBase, session, inspect }: CampaignDesk = $props();
  const campaign = $derived(view.campaign);
  const misses = $derived(game.objectives.filter((o) => o.status !== "completed").length);
  const result = $derived(evaluateMonth(misses));
  const tier = $derived(game.outcome!.evaluation ?? result.evaluation);
  const reason = $derived(game.outcome!.reason);
  const next = $derived(getsLateAttempt(campaign, tier) ? "Late " + campaign.monthName : pack.monthNames[campaign.month + 1]);
  const success = $derived(tier === "SUCCEEDING");
  const handler = $derived(campaign.month < 5 ? "coop" : "morris");
  const portrait = $derived(characterBustFor(CAST_ROSTER.find((m) => m.id === handler)!,
    handler === "coop" ? success ? "warm" : "grim" : success ? "impressed" : "stern"));
  const location = $derived(pack.cities.find((ct) => reason.includes(` in ${ct.name} but`)));
  const summary = $derived.by(() => {
    if (/Incident token/i.test(reason) && location) return `The incident in ${location.name} exhausted our reserves.`;
    if (/player deck/i.test(reason)) return "Time ran out. The player deck is exhausted.";
    if (/all objectives/i.test(reason)) return success ? "Every objective was met." : "All objectives have been resolved.";
    return reason;
  });
  const proceed = $derived(view.options.find(({ command }) => command.type === "CONTINUE")?.command);
</script>

<section
  aria-label="After-action evaluation"
  {@attach feedback("PostgameDossier", () => ({ month: campaign.month, tier, funding: campaign.funding }))}
>
  <div class="handler deal-in"><img src={portrait} alt="" /></div>
  <div class="file">
    <PaperSheet {palette} stock="manila" elevated crease tilt={-1.2} seed={209}>
      <article>
        <div class="type">
          {campaign.monthName}{campaign.attempt === 2 ? " · Late" : ""} / After action
        </div>
        <h2 class="headline">{tier === "FAILING" ? "Operation compromised" : "Operation complete"}</h2>
        <p>{summary}</p>
        <div class="objectives">
          {#each game.objectives as obj (obj.id)}
            {@const done = obj.status === "completed"}
            <div class="objective" class:done {@attach feedback("PostgameObjective", () => ({ id: obj.id, status: obj.status }))}>
              <span aria-label={done ? "Completed" : "Failed"}>{done ? "✓" : "✕"}</span>
              {obj.title}
            </div>
          {/each}
        </div>
        <div class="result" {@attach feedback("PostgameStamp", () => ({ tier }))}>
          <div>
            {#if campaign.month === 0}
              <strong>Training complete</strong>
              <span>No permanent changes</span>
            {:else if campaign.month === 12}
              <strong>Annual review</strong>
              <span>Final mission of 1962</span>
            {:else}
              <strong>{next}</strong>
              <span>Funding adjustment {result.fundingDelta > 0 ? "+" : "−"}{Math.abs(result.fundingDelta)}</span>
            {/if}
          </div>
          <div class="imprint">
            <EvaluationStamp
              {palette}
              title={tier}
              subtitle={`${campaign.monthName.toUpperCase()} 1962`}
              color={success ? palette.stampInk.allied : tier === "ADEQUATE" ? palette.classifiedDeep : palette.stampDeep}
              seed={campaign.month * 31 + campaign.attempt * 7 + 11}
            />
          </div>
        </div>
        <footer {@attach feedback("PostgameActions")}>
          <button type="button" class="action quiet" onclick={inspect} data-testid="campaign-step-aside">Inspect board</button>
          <button
            type="button"
            class="action primary"
            data-testid="continue-postgame"
            disabled={!proceed}
            onclick={() => {
              if (proceed && !session.send(proceed)) soundscape.playFoley("folder-tuck");
            }}
          >Proceed to debrief →</button>
        </footer>
      </article>
    </PaperSheet>
  </div>
  {#if location}
    <div class="city deal-in">
      <CityCard {palette} {mapBase} city={location.id} fill />
    </div>
  {/if}
</section>

<style>
  section {
    display: flex;
    justify-content: center;
    align-items: center;
  }
  .file {
    width: 35rem;
    position: relative;
    margin-left: calc(-1 * var(--space-14));
    rotate: 1deg;
    padding: var(--space-2);
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    box-shadow: var(--shadow-lifted);
  }
  .handler {
    width: 24rem;
    align-self: end;
    margin-bottom: var(--space-4);
    filter: drop-shadow(0 0.65rem 0.9rem var(--surface-desk));
  }
  .handler img { width: 100%; }
  .city {
    width: 13rem;
    margin-left: calc(-1 * var(--space-3));
    rotate: 8deg;
    --delay: 160ms;
  }
  article { padding: var(--space-6) var(--space-7); }
  .type {
    font-weight: 700;
    color: var(--signal-espionage-deep);
    padding-bottom: var(--space-2);
    border-bottom: 0.2rem solid var(--ink-paper);
  }
  h2 { margin: var(--space-3) 0 var(--space-2); }
  p {
    font-family: var(--font-print);
    font-style: italic;
    font-size: var(--font-size-sheet-title);
    font-weight: 600;
    line-height: 1.16;
  }
  .objectives { margin-top: var(--space-5); border-bottom: 1px solid var(--border-paper); }
  .objective {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    font-weight: 600;
    font-size: var(--font-size-card-title);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--border-paper);
  }
  .objective span {
    color: var(--ink-stamp-soviet);
    font-size: var(--font-size-overlay-title);
    rotate: -7deg;
  }
  .done span { color: var(--surface-lagoon); }
  .result, footer { display: flex; justify-content: space-between; align-items: center; }
  .result { margin: var(--space-4) 0; }
  .result strong {
    display: block;
    color: var(--ink-stamp-allied);
    font-family: var(--font-display);
    font-weight: 800;
    font-size: var(--font-size-overlay-title);
    text-transform: uppercase;
  }
  .imprint { width: 14rem; }
</style>
