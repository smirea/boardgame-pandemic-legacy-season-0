<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { latestAssessment } from "#lib/files/documents.ts";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import { setPackageRate } from "#lib/packages/motion.svelte.ts";
  import GameBox from "#lib/packages/GameBox.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import type { Moment } from "#lib/session/presentation.ts";
  import { approvalProgress, canAdvance, narration, type SessionView } from "#lib/session/session.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import { cardTopics } from "#lib/tutorial/cards.ts";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { coverMeanings } from "#lib/passports/passportData.ts";
  import PassportDesk from "#lib/passports/PassportDesk.svelte";
  import TrialCities from "./TrialCities.svelte";
  import StoryScene from "#lib/story/StoryScene.svelte";
  import { voterSeats } from "#lib/session/attendance.ts";
  import { describe } from "#lib/game/history.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import TableVote from "#lib/game/TableVote.svelte";

  let { session, assets, moment, paused = false }: {
    paused?: boolean;
    session: SessionView;
    assets: DeskAssetBundle;
    moment: Moment;
  } = $props();

  setPackageRate(() => session.playbackRate);
  const guide = getGuide();
  const view = $derived(session.view!);
  const palette = $derived(assets.palette);
  const approval = $derived(moment.kind === "ready" ? approvalProgress(session, "ADVANCE") : undefined);
  const voted = $derived(approval?.mine);
  const reader = $derived(narration(session));
  const step = $derived(canAdvance(session) && (!reader || reader.mine) ? next(session.revision) : undefined);

  let requested = $state.raw<() => void>();
  const revealing = $derived(!!step && step === requested);

  function next(revision: string) {
    return function advance() {
      if (moment.kind === "scratch") {
        if (requested === advance) return;
        requested = advance;
      }
      session.advance(revision);
    };
  }
</script>

<div class="briefing" {@attach feedback("Briefing", () => ({ kind: moment.kind }))}>
  {#if moment.kind === "trials"}
    {const cities = $derived(view.game!.objectives.flatMap(objective => objective.trialCities))}
    <div class="spread">
      <TrialCities {cities} {assets} deal />
      <RuleLinks topics={["trial", "teams"]} />
      {#if step}
        <button type="button" class="go" data-motion={actor("dialogue", "trial-continue")} data-briefing-step aria-keyshortcuts="Space"
          onclick={step}>Continue →</button>
      {/if}
    </div>
  {:else if moment.kind === "handling"}
    <GameBox {view} {palette} task={moment.task} step={moment.step} oncomplete={step} />
  {:else if moment.kind === "reading"}
    <StoryScene reading={moment.reading} line={moment.line} sheet={moment.sheet} assessment={moment.assessment} {paused}
      speed={session.playbackRate} narrator={reader?.label} onadvance={step} autoplayVoice={!session.readOnly} />
  {:else if moment.kind === "scratch" || moment.kind === "mark"}
    {const seat = $derived(seatForPassport(view, moment.color))}
    {const mine = $derived(session.mode === "solo" || !seat || view.viewerSeat === seat)}
    {const owner = $derived(voterSeats(view.table.seats, session.attendance).find(person => person.seat === seat))}
    {const progress = $derived(moment.progress && `${moment.progress.current} of ${moment.progress.total}`)}
    {#key moment.color + moment.affiliation}
      <PassportDesk {view} {palette} color={moment.color} initial={moment.affiliation}
        scratch={{ ...moment, submitted: revealing, revealed: moment.kind === "mark",
          onreveal: mine && moment.kind === "scratch" ? step : undefined }} />
    {/key}
    {#if moment.kind === "mark"}
      {const pip = $derived(view.campaign.passports[moment.color].aliases[moment.affiliation].revealedCoverTrack[moment.index])}
      {#snippet result()}
        {#if pip === "burned"}
          <strong>Alias burned permanently</strong>
          {#if view.phase.startsWith("playing.")}
            <span>Discard the hand and lose any remaining actions. Move to Washington.<br />Return the passport. Choose a temporary alias next turn.</span>
          {/if}
        {:else}
          {[coverMeanings[pip!], progress].filter(Boolean).join(" · ")}
        {/if}
      {/snippet}
      {#if mine && step}
        <button type="button" class="go stamp" data-present data-scratch-next
          aria-keyshortcuts="Space" onclick={step}>
          {@render result()}{pip === "burned" ? "" : " · "}Continue →
        </button>
      {:else}
        <p class="go stamp" data-present data-scratch-status tabindex="-1" role="status">
          {@render result()}
          {#if owner && !session.readOnly}<span>Waiting for {owner.name} to continue</span>{/if}
        </p>
      {/if}
    {:else}
      <p class={['go stamp', { needed: mine && !!step && !revealing }]} data-ink data-scratch-status tabindex="-1" role="status">
        {#if moment.cause}<span>{[describe(view, moment.cause), progress].filter(Boolean).join(" · ")}</span>{/if}
        {#if mine && revealing}Revealing the marked circle…
        {:else if !seat && session.mode !== "solo"}Reserve passport · Any seated player can scratch
        {:else if mine && step}{session.mode === "solo" ? "Scratch the marked circle" : "Waiting on you · Scratch the marked circle"}
        {:else if owner}Waiting for {owner.name} to scratch
        {:else}Passport scratch{/if}
      </p>
    {/if}
  {:else if moment.kind === "ready"}
    {const setup = $derived(moment.destination === "setup")}
    {const answers = $derived(setup ? latestAssessment(view.campaign) : [])}
    <article data-motion={actor("paper", moment.destination)} class={{ awards: !!moment.events?.length }}>
      {#if moment.events?.length}
        <section aria-label="New Events">
          <h2>New <RuleTerm topic="funding" text="Events" /></h2>
          <div class="events">
            {#each moment.events as event (event)}
              {const card = $derived(getCard(`event/${event}`))}
              <div class="reward" data-ping={`event:${event}`}>
                <PlayingCard stock={assets} {card} />
                <RuleLinks topics={cardTopics(card, false).filter(topic => topic !== "events")} />
              </div>
            {/each}
          </div>
        </section>
      {/if}
      <PaperSheet {palette} stock="manila" tilt={-1} crease elevated>
        <div class="ready">
          <h1 tabindex="-1" data-vote-return>{view.campaign.monthName}</h1>
          <p>{setup ? "Briefing complete" : "Debrief complete"}</p>
          {#if answers.length}
            <section class="filed" aria-label="Filed answers">
              <h2>Filed in Personnel</h2>
              {#each answers as q (q.number)}
                <p data-ping={`assessment:q${q.number}`}><span>Q{q.number} · {q.prompt}</span><strong>{q.answer}</strong></p>
              {/each}
            </section>
          {/if}
          {#if approval && approval.total > 1}
            <p class="count" role="status">
              {#key approval.count}<span data-ink>{approval.count} of {approval.total} ready</span>{/key}
              {#if step && !voted && approval.count + 1 === approval.total}<strong data-ink> · Waiting on you</strong>{/if}
            </p>
          {/if}
          <div class="ready-actions">
            {#if guide && setup && view.campaign.month <= 1}
              <button type="button" class="guide-open" data-ping="hud:guide" onclick={() => guide.showHandbook(view.campaign.month >= 1 ? "characters" : "concepts")}>
                Field guide
              </button>
            {/if}
            <TableVote {session} type="ADVANCE" ping="briefing:ready" variant="ready" step
              disabled={!step} onclick={step}
              label={setup ? "Set up the board →" : "Review the budget →"} voted="Ready" />
          </div>
        </div>
      </PaperSheet>
    </article>
  {/if}
</div>

<style>
  .briefing { position: absolute; inset: 0; display: grid; place-items: center; }
  button:enabled { cursor: pointer; }
  .spread { display: grid; justify-items: center; gap: var(--space-10); }
  article { width: 30rem; }
  .awards { width: auto; display: grid; justify-items: center; gap: var(--space-6); }
  .awards .ready { width: 30rem; padding: var(--space-5); gap: var(--space-2); }
  .awards h1 { font-size: var(--font-size-hero); }
  .awards h2 { margin-bottom: var(--space-3); font-weight: 700; font-size: var(--font-size-display); font-family: var(--font-display); color: var(--ink-primary); text-align: center; }
  .events { display: flex; align-items: start; justify-content: center; gap: var(--space-5); }
  .reward { width: 17rem; display: grid; gap: var(--space-2); justify-items: center; }
  .reward :global(.playing-card) { width: 100%; }
  .ready { padding: var(--space-10); display: grid; justify-items: center; gap: var(--space-4); }
  .ready p { font-family: var(--font-typewriter); }
  .count { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .count strong { color: var(--ink-stamp-allied); font-weight: 700; }
  .filed { width: 100%; border-block: 1px solid var(--border-paper); padding-block: var(--space-3); font-variant-numeric: tabular-nums; }
  .filed h2 { color: var(--ink-stamp-allied); font-weight: 700; }
  .filed p { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-3); margin-top: var(--space-3); font-size: var(--font-size-label); line-height: 1.35; }
  .filed strong { color: var(--ink-stamp-allied); font-size: var(--font-size-body); }
  h1 { font-family: var(--font-display); font-size: var(--font-size-poster); font-style: italic; font-weight: 800; line-height: 1; text-transform: uppercase; }
  .go { background: var(--surface-desk); padding: var(--space-3) var(--space-8); color: var(--ink-primary); font-weight: 600; }
  .ready-actions { display: flex; align-items: center; justify-content: center; gap: var(--space-3); flex-wrap: wrap; }
  .guide-open { background: var(--surface-chrome); padding: var(--space-3) var(--space-5); color: var(--ink-primary); font-weight: 600; }
  .guide-open:hover { color: var(--signal-attention); }
  .stamp { position: absolute; bottom: var(--space-4); right: var(--space-8); }
  .stamp strong { display: block; color: var(--signal-attention); font-size: var(--font-size-card-title); }
  .stamp span { display: block; font-size: var(--font-size-body); margin-bottom: var(--space-1); color: var(--ink-primary); }
  .needed { border-left: 0.25rem solid var(--signal-attention); color: var(--signal-attention); }
  @container campaign (width < 84rem) or (height < 49rem) {
    .stamp { max-width: 42%; padding: var(--space-2) var(--space-3); min-height: var(--touch-target, 0rem); }
    .awards { max-height: calc(100cqh - var(--space-8)); gap: var(--space-3); }
    .ready { padding: var(--space-4); gap: var(--space-2); }
    .reward { width: min(17rem, 26cqw, 31cqh); }
  }
  .go:enabled:hover { color: var(--signal-attention); }
</style>
