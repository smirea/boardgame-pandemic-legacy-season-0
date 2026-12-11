<script lang="ts">
  import { maxPickableEvents, pack, type EventId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import { splitEventCopy } from "#lib/cards/deckCards.ts";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import type { CampaignDesk } from "./campaign.ts";

  let { view, game, session, palette, mapBase, inspect }: CampaignDesk = $props();
  const campaign = $derived(view.campaign);
  const events = $derived(campaign.unlockedEvents);
  const boxes = $derived(campaign.discretionaryBudgetBoxesLeft ?? 0);
  let selected = $state<EventId[]>(untrack(() => [...game.pickedEvents]));
  let extra = $state(untrack(() => game.discretionaryCheckedThisGame));
  let reading = $state<EventId>();
  let blocked = $state(false);
  const limit = $derived(maxPickableEvents(campaign, extra));
  const remaining = $derived(limit - selected.length);
  const eventId = $derived(reading ?? events[0]!);
  const card = $derived(pack.eventById[eventId]);
  const copy = $derived(splitEventCopy(card.text));
  const columns = $derived(events.length > 12 ? 6 : Math.ceil(events.length / 2));
  const rows = $derived(Math.ceil(events.length / columns));

  function toggle(id: EventId) {
    reading = id;
    blocked = false;
    if (selected.includes(id)) {
      selected = selected.filter((item) => item !== id);
      soundscape.playFoley("paper-slide");
    } else if (remaining > 0) {
      selected = [...selected, id];
      soundscape.playFoley("card-deal");
    } else {
      blocked = true;
      soundscape.playFoley("ui-reject");
    }
  }

  function changeBudget(box: number) {
    extra = extra === box ? box - 1 : box;
    selected = selected.slice(0, maxPickableEvents(campaign, extra));
    blocked = false;
    soundscape.playFoley("stamp-thump");
  }

  function shuffle() {
    const changed = extra !== game.discretionaryCheckedThisGame ||
      selected.length !== game.pickedEvents.length || selected.some((id) => !game.pickedEvents.includes(id));
    if (changed && session.sendAsActive((player) => ({
      type: "PICK_EVENTS", player, events: [...selected], discretionaryBoxes: extra,
    }))) return;
    if (!session.sendAsActive((player) => ({ type: "CONFIRM_EVENTS", player }))) {
      soundscape.playFoley("deck-shuffle");
    }
  }
</script>

<section
  class="events"
  aria-label="Funded Operations Events"
  {@attach feedback("EventDraftSpread", () => ({ selected: selected.length, cap: limit, discretionary: extra }))}
>
  <div class="orders" {@attach feedback("EventDraftControls", () => ({ funding: campaign.funding, extra, boxes }))}>
    <article>
      <header>
        <span class="type">{campaign.monthName} · Funding {campaign.funding}</span>
        <h2 class="headline">Operations events</h2>
      </header>
      {#key eventId}
        <div class="proof">
          <img src={getCardArtUrl("event", eventId)} alt="" />
          <h3>{card.name}</h3>
          <p><RulesCopy text={copy.body} /></p>
          <strong>{copy.timing}</strong>
        </div>
      {/key}
      {#if boxes}
        <div class="discretionary" role="group" aria-label="Coop's Discretionary Budget">
          <span>Discretionary<br /><i>+1 event per box</i></span>
          {#each Array.from({ length: boxes }, (_, i) => i + 1) as box (box)}
            <button
              type="button"
              aria-pressed={extra >= box}
              aria-label={`Discretionary box ${box}`}
              onclick={() => changeBudget(box)}
              data-testid={`discretionary-box-${box}`}
            >{extra >= box ? "✓" : "+1"}</button>
          {/each}
        </div>
      {/if}
      <div class="count" class:blocked aria-live="polite">
        <b>{selected.length} / {limit}</b>
        <span>
          {#if remaining}
            Choose {remaining} more
          {:else if blocked}
            Remove a card first
          {:else}
            Funded · Click to swap
          {/if}
        </span>
      </div>
    </article>
    <footer>
      <button type="button" class="action" onclick={inspect} data-testid="campaign-step-aside">Inspect board</button>
      <button type="button" class="action primary" disabled={remaining !== 0} onclick={shuffle} data-testid="confirm-events">
        Shuffle deck →
      </button>
    </footer>
  </div>

  <div class="cards" style:--columns={columns} style:--rows={rows} role="group" aria-label="Unlocked Operations Events">
    {#each events as id, i (id)}
      {@const def = pack.eventById[id]}
      {@const picked = selected.includes(id)}
      <button
        class="event deal-in"
        type="button"
        style:--delay={`${i * 17}ms`}
        style:rotate={`${((i * 3) % 7 - 3) * 0.5}deg`}
        aria-pressed={picked}
        aria-label={def.name}
        onpointerenter={() => (reading = id)}
        onfocus={() => (reading = id)}
        onclick={() => toggle(id)}
        data-testid={`event-pick-${id}`}
        {@attach feedback("EventDraftCard", () => ({ id, picked }))}
      >
        <DeckCard {palette} {mapBase} kind="event" fill artUrl={getCardArtUrl("event", id)} title={def.name} body={def.text} />
        {#if picked}<span aria-hidden="true">✓</span>{/if}
      </button>
    {/each}
  </div>
</section>

<style>
  .events {
    width: 100%;
    display: grid;
    grid-template-columns: 21rem minmax(0, 1fr);
    gap: var(--space-8);
    align-items: center;
  }
  .orders {
    display: grid;
    gap: var(--space-5);
    rotate: -1.6deg;
  }
  article {
    background: var(--stock) center/cover;
    box-shadow: var(--shadow-document);
    padding: var(--space-3);
  }
  header {
    color: var(--ink-primary);
    background: var(--ink-paper) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-3) var(--space-4);
  }
  .type { color: var(--surface-saffron); }
  h2 { margin-top: var(--space-1); }
  .proof {
    padding: var(--space-3) var(--space-2);
    font-size: var(--font-size-card-title);
    line-height: 1.18;
    min-height: min(24.5rem, 42dvh);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  img {
    width: 100%;
    height: min(10rem, 14dvh);
    object-fit: cover;
    mix-blend-mode: multiply;
  }
  h3 {
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    line-height: 1;
    color: var(--signal-espionage-deep);
  }
  strong {
    margin-top: auto;
    font-family: var(--font-print);
    font-style: italic;
  }
  .discretionary, .count, footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .discretionary {
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-2) var(--space-3);
    box-shadow: var(--shadow-slip);
    rotate: 2.5deg;
    margin: var(--space-1) 0 var(--space-3);
    font-weight: 700;
  }
  .discretionary span { margin-right: auto; }
  .discretionary i { font-size: var(--font-size-label); font-weight: 500; }
  .discretionary button {
    border: 0.12rem solid;
    width: 2.1rem;
    aspect-ratio: 1;
    line-height: 1;
  }
  .discretionary button:is(:hover, [aria-pressed="true"]) {
    background: var(--ink-paper);
    color: var(--ink-primary);
  }
  .count {
    padding: var(--space-2) var(--space-2) 0;
    border-top: 0.15rem solid var(--ink-paper);
    font-weight: 600;
  }
  b { font-size: var(--font-size-overlay-title); font-weight: 800; }
  .blocked { color: var(--signal-espionage-deep); }
  .cards {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-5) var(--space-3);
  }
  .event {
    width: min(calc((100% + 0.75rem) / var(--columns) - 0.75rem), calc((94dvh / var(--rows) - 1.6rem) / 1.4), 15.5rem);
    position: relative;
    aspect-ratio: 5/7;
    transition: translate var(--duration-fast), scale var(--duration-fast), filter var(--duration-fast);
    filter: brightness(0.84) saturate(0.85);
  }
  .event[aria-pressed="true"] { translate: 0 -0.3rem; filter: none; }
  .event:is(:hover, :focus-visible) {
    translate: 0 -0.55rem;
    scale: 1.035;
    z-index: 1;
    filter: none;
  }
  .event span {
    position: absolute;
    top: -0.65rem;
    right: -0.38rem;
    width: 2rem;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    font-size: var(--font-size-sheet-title);
    border-radius: 50%;
    background: var(--surface-lagoon);
    color: var(--surface-sticker);
    border: 0.13rem solid;
    box-shadow: var(--shadow-slip);
    rotate: 10deg;
    animation: mark var(--duration-fast) var(--ease-mechanical);
  }
  @keyframes mark { from { scale: 1.5; opacity: 0; } }
</style>
