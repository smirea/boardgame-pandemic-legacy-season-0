<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { setPackageRate } from "#lib/packages/motion.svelte.ts";
  import GameBox from "#lib/packages/GameBox.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import type { Moment } from "#lib/session/presentation.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { coverMeanings } from "#lib/passports/passportData.ts";
  import PassportDesk from "#lib/passports/PassportDesk.svelte";
  import StoryScene from "#lib/story/StoryScene.svelte";
  import { voterSeats } from "#lib/session/attendance.ts";
  import { describe } from "#lib/game/history.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";

  let { session, assets, moment, paused = false }: {
    paused?: boolean;
    session: SessionView;
    assets: DeskAssetBundle;
    moment: Moment;
  } = $props();

  setPackageRate(() => session.playbackRate);
  const view = $derived(session.view!);
  const palette = $derived(assets.palette);
  const voted = $derived(session.ballots.some((b) => b.player === session.player));
  const step = $derived(canAdvance(session) ? next(session.revision) : undefined);

  function next(revision: string) {
    return () => session.advance(revision);
  }
</script>

<div class="briefing" {@attach feedback("Briefing", () => ({ kind: moment.kind }))}>
  {#if moment.kind === "handling"}
    <GameBox {view} {palette} task={moment.task} step={moment.step} oncomplete={step} />
  {:else if moment.kind === "reading"}
    <StoryScene reading={moment.reading} line={moment.line} sheet={moment.sheet} assessment={moment.assessment} {paused}
      speed={session.playbackRate} onadvance={step} autoplayVoice={!session.readOnly} />
  {:else if moment.kind === "scratch" || moment.kind === "mark"}
    {@const seat = seatForPassport(view, moment.color)}
    {@const mine = session.mode === "solo" || !seat || view.viewerSeat === seat}
    {#key moment.color + moment.affiliation}
      <PassportDesk {view} {palette} color={moment.color} initial={moment.affiliation}
        scratch={moment.kind === "scratch" && step && mine ? { ...moment, onreveal: step } : undefined} />
    {/key}
    {#if moment.kind === "mark"}
      {@const pip = view.campaign.passports[moment.color].aliases[moment.affiliation].revealedCoverTrack[moment.index]}
      <button type="button" class="go stamp" disabled={!step} onclick={step}>{coverMeanings[pip!]} · Continue →</button>
    {:else}
      {@const owner = voterSeats(view.table.seats, session.attendance).find(person => person.seat === seat)}
      <p class="go stamp" class:needed={mine && !!step} role="status">
        {#if moment.cause}<span>{describe(view, moment.cause)}</span>{/if}
        {#if mine && step}{session.mode === "solo" ? "Scratch the marked circle" : "Waiting on you · Scratch the marked circle"}
        {:else if owner}Waiting for {owner.name} to scratch
        {:else}Passport scratch{/if}
      </p>
    {/if}
  {:else if moment.kind === "ready"}
    {@const setup = moment.destination === "setup"}
    <article class:awards={!!moment.events?.length}>
      {#if moment.events?.length}
        <section aria-label="New Events">
          <h2>New <RuleTerm topic="funding" text="Events" /></h2>
          <div class="events">
            {#each moment.events as event (event)}
              {@const card = getCard(`event/${event}`)}
              <div class="reward">
                <PlayingCard stock={assets} {card} />
                <RuleLinks {card} />
              </div>
            {/each}
          </div>
        </section>
      {/if}
      <PaperSheet {palette} stock="manila" tilt={-1} crease elevated>
        <div class="ready">
          <h1>{view.campaign.monthName}</h1>
          <p>{setup ? "Briefing complete" : "Debrief complete"}</p>
          <button type="button" class="go" disabled={!step || voted} onclick={step}>
            {voted ? "Ready ✓" : setup ? "Set up the board →" : "Review the budget →"}
          </button>
        </div>
      </PaperSheet>
    </article>
  {/if}
</div>

<style>
  .briefing { position: absolute; inset: 0; display: grid; place-items: center; }
  button:enabled { cursor: pointer; }
  article { width: 30rem; animation: arrive 450ms var(--ease-mechanical); }
  .awards { width: auto; display: grid; justify-items: center; gap: var(--space-6); }
  .awards .ready { width: 30rem; padding: var(--space-5); gap: var(--space-2); }
  .awards h1 { font-size: var(--font-size-hero); }
  h2 { margin-bottom: var(--space-3); font-weight: 700; font-size: var(--font-size-display); font-family: var(--font-display); color: var(--ink-primary); text-align: center; }
  .events { display: flex; align-items: start; justify-content: center; gap: var(--space-5); }
  .reward { width: 17rem; display: grid; gap: var(--space-2); justify-items: center; }
  .reward :global(.playing-card) { width: 100%; }
  .ready { padding: var(--space-10); display: grid; justify-items: center; gap: var(--space-4); }
  .ready p { font-family: var(--font-typewriter); }
  h1 { font-family: var(--font-display); font-size: var(--font-size-poster); font-style: italic; font-weight: 800; line-height: 1; text-transform: uppercase; }
  .go { background: var(--surface-desk); padding: var(--space-3) var(--space-8); color: var(--ink-primary); font-weight: 600; }
  .stamp { position: absolute; bottom: var(--space-4); right: var(--space-8); }
  .stamp span { display: block; font-size: var(--font-size-body); margin-bottom: var(--space-1); color: var(--ink-primary); }
  .needed { border-left: 0.25rem solid var(--signal-attention); color: var(--signal-attention); }
  .go:enabled:hover { color: var(--signal-attention); }
  @keyframes arrive { from { opacity: 0; transform: translateY(3rem) rotate(-10deg) scale(0.92); } }
</style>
