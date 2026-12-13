<script lang="ts">
  import { maxPickableEvents, pack, type EventId, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { fundingNote } from "#lib/game/history.ts";
  import TrialCities from "./TrialCities.svelte";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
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
  const voted = $derived(session.ballots.some(b => b.type === "CONFIRM_EVENTS" && b.player === session.player));
  let hover = $state<EventId>();
  const focus = $derived(hover && events.includes(hover) ? hover : chosen.at(-1) ?? events[0]);

  function update(selection: EventId[], discretionaryBoxes: number) {
    const problem = session.send({ type: "PICK_EVENTS", player: view.viewer, events: selection, discretionaryBoxes });
    if (!problem) soundscape.playFoley("card-deal");
  }
</script>

<section tabindex="-1" data-vote-return aria-label={`Event funding · ${chosen.length} of ${limit} funded`}
  {@attach feedback("Funding", () => ({ limit, boxes, chosen }))}>
  <div data-present class="cards" class:briefed={trials.length > 0}>
    {#if trials.length}
      <TrialCities cities={trials} {assets} />
    {/if}
    <div class="pool" class:large={events.length > 10}>
      {#each events as event (event)}
        {@const selected = chosen.includes(event)}
        {@const locked = !editable || (!selected && limit === chosen.length)}
        <button type="button" aria-pressed={selected} aria-disabled={locked} aria-label={pack.eventById[event].name}
          onpointerenter={() => hover = event} onfocus={() => hover = event}
          onclick={() => { if (!locked) update(selected ? chosen.filter((e) => e !== event) : [...chosen, event], boxes); }}>
          <PlayingCard stock={assets} card={getCard(`event/${event}`)} />
          {#if selected}<span data-response aria-hidden="true">✓</span>{/if}
        </button>
      {/each}
    </div>
  </div>
  <aside class:budget={campaign.discretionaryBudgetBoxesLeft}>
    <h1><RuleTerm topic="funding" text="Event funding" /></h1>
    {#if award}<p>{award}</p>{/if}
    {#if focus}
      {@const card = getCard(`event/${focus}`)}
      {#key focus}<div class="preview" data-preview><PlayingCard stock={assets} {card} /></div><RuleLinks {card} />{/key}
      {#key chosen.length}<p data-ink>{chosen.length} of {limit} funded</p>{/key}
    {/if}
    <footer>
      {#if campaign.discretionaryBudgetBoxesLeft}
        <div>
          <button type="button" aria-label="Return budget box" aria-describedby={editable && excess > 0 ? returnHintId : undefined}
            disabled={!editable || !boxes || excess > 0} onclick={() => update(chosen, boxes - 1)}>−</button>
          <span><RuleTerm topic="discretionary" text="Discretionary" /> · {boxes}/{campaign.discretionaryBudgetBoxesLeft}</span>
          <button type="button" aria-label="Spend budget box" disabled={!editable || boxes === campaign.discretionaryBudgetBoxesLeft || limit === events.length} onclick={() => update(chosen, boxes + 1)}>+</button>
        </div>
        <p id={returnHintId} role="status">
          {#if editable && excess > 0}Deselect {excess} Event{excess === 1 ? "" : "s"} to return a box.{/if}
        </p>
      {/if}
      <button type="button" class="primary" data-vote disabled={!editable || !confirm || voted} onclick={() => confirm && session.send(confirm.command)}>
        {remaining ? `Choose ${remaining} more Event${remaining === 1 ? "" : "s"}`
          : voted || !editable ? "Waiting for the table"
          : session.ballots.length ? "Agree to deal →" : "Shuffle and deal →"}
      </button>
    </footer>
  </aside>
</section>

<style>
  section { display: flex; align-items: center; justify-content: center; gap: var(--space-10); width: 100%; }
  .cards { max-width: 56rem; display: grid; gap: var(--space-5); }
  .briefed { width: 56rem; }
  .briefed .large button { width: 7.6rem; }
  .pool { display: flex; flex-wrap: wrap; align-content: center; justify-content: center; max-width: 56rem; gap: var(--space-4); }
  button { position: relative; cursor: pointer; }
  .pool button { width: 10rem; transition: transform var(--duration-fast) var(--ease-mechanical), opacity var(--duration-fast); box-shadow: var(--shadow-slip); }
  .large button { width: 8.4rem; }
  .pool button:hover, .pool button:focus-visible { transform: translateY(-0.6rem) rotate(-2deg); z-index: 1; }
  button[aria-pressed="true"] { outline: 0.25rem solid var(--surface-saffron); border-radius: 0.4rem; }
  button[aria-disabled="true"] { cursor: default; opacity: 0.68; }
  .pool span { position: absolute; top: -0.75rem; right: -0.5rem; display: grid; place-content: center; width: 2rem; height: 2rem; background: var(--surface-saffron); color: var(--ink-paper); border-radius: 50%; font-weight: 700; }
  aside { flex: none; display: grid; gap: var(--space-3); width: 20rem; text-align: center; }
  h1 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; text-transform: uppercase; }
  .preview { width: 16rem; margin: auto; box-shadow: var(--shadow-lifted); }
  p { font-family: var(--font-typewriter); font-variant-numeric: tabular-nums; }
  footer { display: grid; gap: var(--space-3); }
  .budget { gap: var(--space-2); }
  .budget footer { gap: var(--space-1); }
  footer p { min-height: 1lh; font-family: inherit; font-size: var(--font-size-label); }
  footer div { display: flex; justify-content: space-between; align-items: center; }
  footer button { padding: var(--space-2) var(--space-4); background: var(--surface-chrome); }
  .primary { background: var(--surface-saffron); color: var(--ink-paper); font-size: var(--font-size-sheet-title); font-weight: 700; }
  footer button:enabled:hover { background: var(--signal-attention); color: var(--ink-paper); }
  footer button:disabled { cursor: default; background: var(--surface-chrome); color: var(--ink-primary); }
</style>
