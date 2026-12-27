<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import TableVote from "#lib/game/TableVote.svelte";
  import { maxPickableEvents, pack, type EventId, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { fundingNote } from "#lib/game/history.ts";
  import TrialCities from "./TrialCities.svelte";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";

  let { view, assets, session }: {
    view: PlayerView;
    assets: DeskAssetBundle;
    session: SessionView;
  } = $props();
  const campaign = $derived(view.campaign);
  const award = $derived(fundingNote(campaign));
  const trials = $derived(view.game!.objectives.flatMap(o => o.status === "active" ? o.trialCities : []));
  const events = $derived(campaign.unlockedEvents);
  const chosen = $derived(view.game!.pickedEvents);
  const boxes = $derived(view.game!.discretionaryCheckedThisGame);
  const limit = $derived(maxPickableEvents(campaign, boxes));
  const returnHintId = $props.id();
  const excess = $derived(boxes ? chosen.length - maxPickableEvents(campaign, boxes - 1) : 0);
  const confirm = $derived(view.options.find((o) => o.command.type === "CONFIRM_EVENTS"));
  const editable = $derived(canAdvance(session));
  const remaining = $derived(limit - chosen.length);
  const voting = $derived(session.mode !== "solo");
  const density = $derived(events.length > 10 ? "large" : events.length > 5 ? "medium" : "compact");

  function update(selection: EventId[], discretionaryBoxes: number) {
    const problem = session.send({ type: "PICK_EVENTS", player: view.viewer, events: selection, discretionaryBoxes });
    if (!problem) soundscape.playFoley("card-deal");
  }
</script>

<section class={{ voting, briefed: trials.length > 0 }}
  aria-label={`Event funding · ${chosen.length} of ${limit} funded`}
  {@attach feedback("Funding", () => ({ limit, boxes, chosen }))}>
  <header data-present>
    <h1 tabindex="-1" data-vote-return><RuleTerm topic="funding" text="Event funding" /></h1>
    {#if award}<p class="award">{award}</p>{/if}
    {#if voting}
      <p class="edit">{#if session.fundingEdit}
        {#key session.fundingEdit.text}
          <span data-response>{session.fundingEdit.text}{session.fundingEdit.reset ? " · Votes reset" : ""}</span>
        {/key}
      {/if}</p>
    {/if}
  </header>
  <div data-present class={['cards', { briefed: trials.length > 0 }]}>
    {#if trials.length}
      <TrialCities cities={trials} {assets} />
    {/if}
    <div class={['pool', { medium: density === "medium", large: density === "large" }]}>
      {#each events as event (event)}
        {const selected = $derived(chosen.includes(event))}
        {const locked = $derived(!editable || (!selected && limit === chosen.length))}
        <button type="button" data-ping={`event:${event}`} aria-pressed={selected} aria-disabled={locked} aria-label={pack.eventById[event].name}
          onclick={() => { if (!locked) update(selected ? chosen.filter((e) => e !== event) : [...chosen, event], boxes); }}>
          <PlayingCard stock={assets} card={getCard(`event/${event}`)} />
          {#if selected}<Beacon shape="box" preset="selected" /><span data-response aria-hidden="true">✓</span>{/if}
        </button>
      {/each}
    </div>
  </div>
  <footer>
    {#if campaign.discretionaryBudgetBoxesLeft}
      <div class="discretionary" data-ping="funding:discretionary">
        <button type="button" aria-label="Return budget box" aria-describedby={editable && excess > 0 ? returnHintId : undefined}
          disabled={!editable || !boxes || excess > 0} onclick={() => update(chosen, boxes - 1)}>−</button>
        <span><RuleTerm topic="discretionary" text="Discretionary" /> · {boxes}/{campaign.discretionaryBudgetBoxesLeft}</span>
        <button type="button" aria-label="Spend budget box" disabled={!editable || boxes === campaign.discretionaryBudgetBoxesLeft || limit === events.length} onclick={() => update(chosen, boxes + 1)}>+</button>
      </div>
      {#if editable && excess > 0}
        <p id={returnHintId} role="status">Deselect {excess} Event{excess === 1 ? "" : "s"} to return a box.</p>
      {/if}
    {/if}
    <TableVote {session} type="CONFIRM_EVENTS" ping="funding:confirm" variant="deal"
      disabled={!confirm} onclick={() => confirm && session.send(confirm.command)} voted="Voted to deal"
      label={remaining ? `Choose ${remaining} more Event${remaining === 1 ? "" : "s"}`
        : !editable ? "Waiting for the table"
        : session.ballots.length ? "Agree to deal →" : "Shuffle and deal →"} />
  </footer>
</section>

<style>
  section {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--space-6);
    width: 100%;
    padding: var(--space-6) var(--space-8);
  }
  section.briefed { gap: var(--space-4); }
  section.voting { padding-bottom: var(--space-24); }
  header { display: grid; justify-items: center; gap: var(--space-1); text-align: center; }
  h1 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; text-transform: uppercase; line-height: 1.08; }
  .edit { min-height: 1lh; font-size: var(--font-size-body); }
  .award { font-family: var(--font-typewriter); font-variant-numeric: tabular-nums; font-size: var(--font-size-body); }
  .cards { display: grid; justify-items: center; gap: var(--space-4); width: 100%; }
  .pool {
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    justify-content: center;
    max-width: 78rem;
    gap: var(--space-5);
  }
  .pool.medium { max-width: 64rem; gap: var(--space-4); }
  .pool.large { max-width: 84rem; gap: var(--space-3); }
  button { position: relative; cursor: pointer; }
  .pool button {
    width: 13rem;
    transition: transform var(--duration-fast) var(--ease-mechanical), opacity var(--duration-fast);
    box-shadow: var(--shadow-slip);
  }
  .pool.medium button { width: 11rem; }
  .pool.large button { width: 8.5rem; }
  .briefed .pool button { width: 11.5rem; }
  .briefed .pool.medium button { width: 9rem; }
  .briefed .pool.large button { width: 8rem; }
  @media (hover: hover) {
    .pool button:hover { transform: translateY(-0.6rem) rotate(-2deg); z-index: 1; }
  }
  button[aria-pressed="true"] { position: relative; border-radius: 0.4rem; }
  button[aria-disabled="true"] { cursor: default; opacity: 0.68; }
  .pool span {
    position: absolute;
    top: -0.75rem;
    right: -0.5rem;
    display: grid;
    place-content: center;
    width: 2rem;
    height: 2rem;
    background: var(--surface-saffron);
    color: var(--ink-paper);
    border-radius: 50%;
    font-weight: 700;
  }
  footer { display: grid; justify-items: center; gap: var(--space-2); text-align: center; }
  footer p { font-size: var(--font-size-label); color: var(--signal-attention); }
  .discretionary {
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    font-variant-numeric: tabular-nums;
  }
  footer button { padding: var(--space-2) var(--space-4); background: var(--surface-chrome); }
  footer button:enabled:hover { background: var(--signal-attention); color: var(--ink-paper); }
  footer button:disabled { cursor: default; background: var(--surface-chrome); color: var(--ink-primary); }
  @container campaign (width < 84rem) or (height < 49rem) {
    section, section.briefed {
      max-height: 100cqh; grid-template-rows: auto minmax(0, 1fr) auto;
      gap: var(--space-2); padding: var(--space-4);
    }
    header { max-width: 55cqw; }
    h1 { font-size: var(--font-size-overlay-title); }
    .cards {
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain; padding: var(--space-4) var(--space-3);
    }
    .pool, .pool.medium, .pool.large { gap: var(--space-3); }
    section .cards .pool button { width: min(13rem, (100cqw - 7rem) / 5); }
    footer { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); }
    footer button { min-height: var(--touch-target, 0rem); min-width: var(--touch-target, 0rem); }
  }
</style>
