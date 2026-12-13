<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { latestAssessment } from "#lib/files/documents.ts";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { setPackageRate } from "#lib/packages/motion.svelte.ts";
  import GameBox from "#lib/packages/GameBox.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import type { Moment } from "#lib/session/presentation.ts";
  import { approvalProgress, canAdvance, type SessionView } from "#lib/session/session.svelte.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { coverMeanings } from "#lib/passports/passportData.ts";
  import PassportDesk from "#lib/passports/PassportDesk.svelte";
  import TrialCities from "./TrialCities.svelte";
  import StoryScene from "#lib/story/StoryScene.svelte";
  import { voterSeats } from "#lib/session/attendance.ts";
  import { describe } from "#lib/game/history.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";

  let { session, assets, moment }: {
    session: SessionView;
    assets: DeskAssetBundle;
    moment: Moment;
  } = $props();

  setPackageRate(() => session.playbackRate);
  const view = $derived(session.view!);
  const palette = $derived(assets.palette);
  const approval = $derived(moment.kind === "ready" ? approvalProgress(session, "ADVANCE") : undefined);
  const voted = $derived(approval?.mine);
  const step = $derived(canAdvance(session) ? next(session.revision) : undefined);

  let requested = $state.raw<() => void>();
  const revealing = $derived(!!step && step === requested);

  function next(revision: string) {
    return function advance() {
      if (moment.kind === "scratch") {
        if (requested === advance) return;
        requested = advance;
      }
      if (moment.kind === "draw") soundscape.playFoley("card-deal");
      session.advance(revision);
    };
  }
</script>

<div class="briefing" {@attach feedback("Briefing", () => ({ kind: moment.kind }))}>
  {#if moment.kind === "draw"}
    <div class="stack" data-motion={actor("deck", moment.source)}>
      <button type="button" class="deck" data-briefing-step data-story-advance class:ops={moment.source === "operations"} style:background-image={`url(${paperTextureUrl(palette, "security")})`} disabled={!step} onclick={step}>
        <svg viewBox="0 0 250 350" preserveAspectRatio="none" aria-hidden="true">
          <circle cx="166" cy="120" r="70" fill="var(--surface-saffron)" />
          <path d="M-5 176 L130 -5 H176 L-5 250 Z M50 355 L255 50 V355 Z" fill="var(--surface-desk)" />
        </svg>
        <span class="band">1962</span>
        <strong>{moment.source === "legacy" ? "Legacy" : "Operations"}</strong>
        <span class="edge">{step ? "Draw card ↗" : "Waiting for draw"}</span>
      </button>
    </div>
  {:else if moment.kind === "trials"}
    {@const cities = view.game!.objectives.flatMap(objective => objective.trialCities)}
    <div class="spread">
      <TrialCities {cities} {assets} deal />
      <button type="button" class="go" data-motion={actor("dialogue", "trial-continue")} data-briefing-step
        disabled={!step} onclick={step}>Continue →</button>
    </div>
  {:else if moment.kind === "handling"}
    <GameBox {view} {palette} task={moment.task} step={moment.step} oncomplete={step} />
  {:else if moment.kind === "reading"}
    <StoryScene reading={moment.reading} line={moment.line} sheet={moment.sheet} assessment={moment.assessment}
      speed={session.playbackRate} onadvance={step} autoplayVoice={!session.readOnly} />
  {:else if moment.kind === "scratch" || moment.kind === "mark"}
    {@const seat = seatForPassport(view, moment.color)}
    {@const mine = session.mode === "solo" || !seat || view.viewerSeat === seat}
    {@const progress = moment.progress && `${moment.progress.current} of ${moment.progress.total}`}
    {#key moment.color + moment.affiliation}
      <PassportDesk {view} {palette} color={moment.color} initial={moment.affiliation}
        scratch={{ ...moment, submitted: revealing, revealed: moment.kind === "mark",
          onreveal: mine && moment.kind === "scratch" ? step : undefined }} />
    {/key}
    {#if moment.kind === "mark"}
      {@const pip = view.campaign.passports[moment.color].aliases[moment.affiliation].revealedCoverTrack[moment.index]}
      <button type="button" class="go stamp" data-present data-scratch-next disabled={!step}
        onkeydown={e => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); }} onclick={step}>
        {#if pip === "burned"}
          <strong>Alias burned permanently</strong>
          {#if view.phase.startsWith("playing.")}
            <span>Discard the hand and lose any remaining actions. Move to Washington.<br />Return the passport. Choose a temporary alias next turn.</span>
          {/if}
          Continue →
        {:else}
          {[coverMeanings[pip!], progress, "Continue →"].filter(Boolean).join(" · ")}
        {/if}
      </button>
    {:else}
      {@const owner = voterSeats(view.table.seats, session.attendance).find(person => person.seat === seat)}
      <p class="go stamp" data-ink data-scratch-status tabindex="-1" class:needed={mine && !!step && !revealing} role="status">
        {#if moment.cause}<span>{[describe(view, moment.cause), progress].filter(Boolean).join(" · ")}</span>{/if}
        {#if mine && revealing}Revealing the marked circle…
        {:else if !seat && session.mode !== "solo"}Reserve passport · Any seated player can scratch
        {:else if mine && step}{session.mode === "solo" ? "Scratch the marked circle" : "Waiting on you · Scratch the marked circle"}
        {:else if owner}Waiting for {owner.name} to scratch
        {:else}Passport scratch{/if}
      </p>
    {/if}
  {:else if moment.kind === "ready"}
    {@const setup = moment.destination === "setup"}
    {@const answers = setup ? latestAssessment(view.campaign) : []}
    <article data-motion={actor("paper", moment.destination)}>
      <PaperSheet {palette} stock="manila" tilt={-1} crease elevated>
        <div class="ready">
          <h1 tabindex="-1" data-vote-return>{view.campaign.monthName}</h1>
          <p>{setup ? "Briefing complete" : "Debrief complete"}</p>
          {#if answers.length}
            <section class="filed" aria-label="Filed answers">
              <h2>Filed in Personnel</h2>
              {#each answers as q (q.number)}
                <p><span>Q{q.number} · {q.prompt}</span><strong>{q.answer}</strong></p>
              {/each}
            </section>
          {/if}
          {#if approval && approval.total > 1}
            <p class="count" role="status">
              {#key approval.count}<span data-ink>{approval.count} of {approval.total} ready</span>{/key}
              {#if step && !voted && approval.count + 1 === approval.total}<strong data-ink> · Waiting on you</strong>{/if}
            </p>
          {/if}
          <button type="button" class="go" data-briefing-step data-vote disabled={!step || voted} onclick={step}>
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
  .spread { display: grid; justify-items: center; gap: var(--space-10); }
  .stack { width: 18rem; }
  .deck {
    width: 100%; aspect-ratio: 5/7; position: relative; border-radius: 0.7rem;
    background-color: var(--surface-vermilion); background-size: cover; background-blend-mode: multiply; overflow: hidden;
    border: 0.45rem solid var(--surface-sticker); color: var(--surface-sticker); transform: rotate(-5deg);
    box-shadow: 0 0.25rem var(--surface-manila-deep), 0 0.4rem var(--surface-security-paper), 0 0.65rem var(--surface-manila-deep), 0 1rem var(--surface-security-paper), 0 1.15rem var(--surface-manila-deep), var(--shadow-document);
    transition: transform 300ms var(--ease-mechanical);
  }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .ops { background-color: var(--surface-lagoon); }
  .deck:enabled:hover { transform: rotate(-2deg) translateY(-0.5rem); }
  .deck strong { display: inline-block; transform: skewY(-8deg); text-transform: uppercase; font-family: var(--font-display); font-size: var(--font-size-hero); font-style: italic; font-weight: 800; line-height: 1; padding: var(--space-1) var(--space-4); background: var(--surface-desk); }
  .band, .edge { position: absolute; font-weight: 700; }
  .band { top: var(--space-4); left: var(--space-4); letter-spacing: 0.2em; }
  .edge { bottom: var(--space-6); right: var(--space-6); color: var(--surface-saffron); font-size: var(--font-size-card-title); }
  article { width: 30rem; }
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
  .stamp { position: absolute; bottom: var(--space-4); right: var(--space-8); }
  .stamp strong { display: block; color: var(--signal-attention); font-size: var(--font-size-card-title); }
  .stamp span { display: block; font-size: var(--font-size-body); margin-bottom: var(--space-1); color: var(--ink-primary); }
  .needed { border-left: 0.25rem solid var(--signal-attention); color: var(--signal-attention); }
  .go:enabled:hover { color: var(--signal-attention); }
</style>
