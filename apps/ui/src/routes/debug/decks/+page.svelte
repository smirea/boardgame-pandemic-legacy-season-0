<script lang="ts">
  import { tick } from "svelte";
  import { createMilestoneScenario, MILESTONES, type MilestoneId, viewFor, type World } from "@repo/game";
  import DeckTally from "#lib/cards/DeckTally.svelte";
  import ThreatSpread from "#lib/cards/ThreatSpread.svelte";
  import { draw, intensify, send, spreadScenario, tallyScenario, type TallyScenarioKind } from "./threat.ts";
  import DrawPile from "#lib/cards/DrawPile.svelte";
  import PlayingCard, { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { drawPiles, inspectionCopy, stacks, type CardGroup } from "#lib/cards/catalog.ts";
  import { loadCardStock, PrintFailures } from "#lib/cards/print.ts";
  import { isEditableTarget } from "#lib/debug/keys.ts";
  import { stockOf } from "#lib/scene/cardMoves.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { deckTally } from "#lib/cards/tally.ts";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";

  const failures = new PrintFailures();
  const assets = loadCardStock(failures);
  let milestone = $state<MilestoneId>("october-play");
  let players = $state<2 | 3 | 4>(3);
  let seed = $state(42);
  let active = $state("");
  let selected = $state.raw<CardGroup>();
  let count = $state(0);
  let flipped = $state(false);
  let dealing = $state(false);
  let pile = $state<DrawPile>();
  let dialog = $state<HTMLDialogElement>();
  let gallery = $state<HTMLElement>();
  const campaign = $derived(drawPiles(createMilestoneScenario(milestone, { playerCount: players, seed }).state.world));
  const lists = $derived([{ title: "Campaign", decks: campaign }, { title: "Physical decks", decks: stacks }]);
  const held = $derived(selected?.cards[count - 1]);

  let experiment = $state<HTMLDialogElement>();
  let tallyDialog = $state<HTMLDialogElement>();
  let tallyNotice = $state("");
  let switching = false;
  let world = $state.raw<World>();
  let viewer = $state("p1");
  const view = $derived(world && viewFor(world, viewer));
  provideGuide(() => view?.campaign);
  const paused = $derived(!!view?.game?.pendingTop || !!view?.game?.outcome);

  async function reset(kind: Parameters<typeof spreadScenario>[0]) {
    world = spreadScenario(kind);
    viewer = kind === "Tracking" ? "p2" : "p1";
    await tick();
    experiment?.showModal();
  }

  async function openTally(kind: TallyScenarioKind) {
    world = tallyScenario(kind);
    viewer = "p1";
    tallyNotice = "";
    await tick();
    if (!tallyDialog?.open) tallyDialog?.showModal();
  }

  async function openKnownFromTally() {
    switching = true;
    tallyDialog?.close();
    await tick();
    switching = false;
    experiment?.showModal();
  }

  function order(order: string[]) {
    world = send(world!, { type: "DECIDE", player: viewer, answer: { t: "forecast", order } });
  }

  function jump(id: string) {
    active = id;
    gallery?.querySelector(`[data-deck="${id}"]`)?.scrollIntoView({ block: "start" });
  }

  async function play(deck: CardGroup, index?: number) {
    selected = deck;
    count = index ?? 0;
    flipped = false;
    dealing = false;
    await tick();
    dialog?.showModal();
    if (index !== undefined) pile!.draw();
  }

  function keydown(event: KeyboardEvent) {
    if (!dialog?.open || !pile || event.ctrlKey || event.altKey || event.metaKey || isEditableTarget(event.target)) return;
    if (event.key === "ArrowRight" && !event.repeat) pile.draw();
    else if (event.key.toLowerCase() === "f" && !event.repeat) pile.turn();
    else return;
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={keydown} />

<main>
  <div class="status">{@render printNotice(failures, "header select")}</div>
  <nav aria-label="Decks">
    {#each lists as list (list.title)}
      <h2>{list.title}</h2>
      {#each list.decks as group (group.id)}
        <button type="button" aria-current={active === group.id ? "location" : undefined} onclick={() => jump(group.id)}>
          {group.name} <span>{group.cards.length}</span>
        </button>
      {/each}
    {/each}
  </nav>

  {#await assets}
    <p>Loading decks…</p>
  {:then stock}
    <div class="work">
      <header>
        <select aria-label="Campaign point" bind:value={milestone}>
          {#each MILESTONES as point (point.id)}<option value={point.id}>{point.label}</option>{/each}
        </select>
        <select aria-label="Player count" bind:value={players}>
          {#each [2, 3, 4] as n (n)}<option value={n}>{n} players</option>{/each}
        </select>
        <button type="button" onclick={() => seed++}>New deal · {seed}</button>
        <button class="play" type="button" onclick={() => openTally("Intensified")}>Deck tooltips</button>
        <button class="play" type="button" onclick={() => reset("Forecast")}>Threat spread</button>
        <span>Choose a card to draw from that position</span>
      </header>
      <div class="gallery" bind:this={gallery}>
        {#each lists as list (list.title)}
          {#each list.decks as deck (deck.id)}
            <section data-deck={deck.id}>
              <div class="heading">
                <h2>{list.title} / {deck.name} <span>{deck.cards.length}</span></h2>
                {#if deck.cards.length}
                  <button type="button" class="play" onclick={() => play(deck)}>Play draw sequence</button>
                {/if}
              </div>
              {#if deck.id === "operations"}
                <p>In play, retrieve Operations cards by number.</p>
              {:else if deck.id === "incident"}
                <p>Incidents draw from the bottom of the Threat deck.</p>
              {/if}
              {#if deck.cards.length}
                <ol>
                  {#each deck.cards as card, i (i)}
                    <li>
                      <button type="button" class="tile" onclick={() => play(deck, i)}>
                        <PlayingCard {stock} {card} thumbnail="gallery" />
                        <span><b>{i + 1}</b> {card.title}</span>
                      </button>
                    </li>
                  {/each}
                </ol>
              {:else}
                <p>No cards here at this point in the campaign.</p>
              {/if}
            </section>
          {/each}
        {/each}
      </div>
    </div>

    <dialog class="experiment" bind:this={experiment} aria-label="Threat spread" onbeforetoggle={event => {
      if (event.newState === "closed" && !tallyDialog?.open) world = undefined;
    }}>
      {#if view && world}
        <div class="controls">
          {#each ["Forecast", "Tracking", "Infection", "Last card"] as const as kind (kind)}
            <button type="button" onclick={() => reset(kind)}>{kind}</button>
          {/each}
          <select aria-label="Viewer" bind:value={viewer}>
            {#each view.table.seats as seat (seat.player)}
              <option value={seat.player}>{seat.name}</option>
            {/each}
            <option value="spectator">Spectator</option>
          </select>
          <button type="button" onclick={() => world = structuredClone(world!)}>Refresh view</button>
          <button type="button" disabled={paused || !view.game?.threatDiscard.length} onclick={() => world = intensify(world!)}>Intensify</button>
          <button type="button" disabled={paused || !view.game?.threatDeckCount} onclick={() => world = draw(world!)}>Draw threat</button>
          {#if view.game}
            <output>Deck {view.game.threatDeckCount} · Discard {view.game.threatDiscard.length}</output>
          {/if}
        </div>
        {#if view.game?.outcome}<p>{view.game.outcome.reason}</p>{/if}
        {@render printNotice(failures, ".spread header button")}
        <div class="spread">
          <ThreatSpread {view} {stock} onorder={order} onclose={() => experiment?.close()} />
        </div>
      {/if}
    </dialog>

    <dialog class="tally-dialog" bind:this={tallyDialog} aria-label="Deck tooltips" onbeforetoggle={event => {
      if (event.newState === "closed" && !switching && !experiment?.open) world = undefined;
    }}>
      {#if view?.game && world}
        <div class="controls">
          {#each ["Prologue", "Intensified", "Forecast", "Low supplies", "Hidden objective"] as const as kind (kind)}
            <button type="button" onclick={() => openTally(kind)}>{kind}</button>
          {/each}
          <select aria-label="Viewer" bind:value={viewer}>
            {#each view.table.seats as seat (seat.player)}
              <option value={seat.player}>{seat.name}</option>
            {/each}
            <option value="spectator">Spectator</option>
          </select>
          <button type="button" disabled={paused || !view.game.threatDiscard.length} onclick={() => world = intensify(world!)}>Intensify</button>
          <button type="button" disabled={paused || !view.game.threatDeckCount} onclick={() => world = draw(world!)}>Draw threat</button>
          <button type="button" onclick={() => tallyDialog?.close()}>Close</button>
        </div>
        {#if tallyNotice}<p class="tally-note" role="status">{tallyNotice}</p>{/if}
        {@const tally = deckTally(view.game)}
        <div class="tips">
          {#each [
            ["player", "Player deck", tally.player.count],
            ["playerDiscard", "Player discard", tally.player.discard],
            ["threat", "Threat deck", tally.threat.count],
            ["threatDiscard", "Threat discard", tally.threat.discard.length],
          ] as const as [pile, label, total] (pile)}
            <InspectSlip palette={stock.palette} headline={`${label} · ${total}`} placement="top" align={pile.startsWith("player") ? "right" : "left"} interactive wide>
              {#snippet trigger()}<span>{label}</span>{/snippet}
              <DeckTally assets={stock} {pile} {tally} game={view.game} stock={stockOf(view.game)} live={view.game}
                onfiles={pile => tallyNotice = `Opened ${pile} pile folder`} onknown={openKnownFromTally} />
            </InspectSlip>
          {/each}
        </div>
      {/if}
    </dialog>

    <dialog bind:this={dialog} aria-label="Draw sequence" onbeforetoggle={event => {
      if (event.newState === "closed") selected = undefined;
    }}>
      {#if selected}
        <div class="heading">
          <h2>{selected.name} <span>{count} / {selected.cards.length}</span></h2>
          <button type="button" onclick={() => dialog?.close()}>Close</button>
        </div>
        {@render printNotice(failures, ".heading button")}
        <div class="stage">
          <DrawPile cards={selected.cards} {stock} bind:this={pile} bind:count bind:flipped bind:dealing />
          <div aria-live="polite">
            {#if held && !dealing}
              {#key flipped}
                <div class="copy" tabindex="0">
                  <h2>{held.title}{flipped ? " · Reverse" : ""}</h2>
                  <p>{inspectionCopy(held, flipped)}</p>
                </div>
              {/key}
            {:else if !held}
              <p>Draw the top card. Click the drawn card to flip it.</p>
            {/if}
          </div>
        </div>
        <div class="controls">
          <button type="button" disabled={!count} onclick={() => pile?.seek(0)}>Reset</button>
          <button type="button" class="play" disabled={dealing || count === selected.cards.length} onclick={() => pile?.draw()}>Draw one →</button>
          <button type="button" disabled={dealing || !held?.back} onclick={() => pile?.turn()}>Flip (F)</button>
          <button type="button" disabled={count >= selected.cards.length - 1} onclick={() => pile?.seek(selected!.cards.length - 1)}>Leave one</button>
        </div>
      {/if}
    </dialog>
  {/await}
</main>

<style>
  .status { grid-column: 1 / -1; }
  main { grid-template-rows: auto minmax(0, 1fr); height: 100%; display: grid; grid-template-columns: 15rem minmax(0, 1fr); font-variant-numeric: tabular-nums; }
  nav { overflow: auto; padding: var(--space-2) var(--space-3); background: var(--surface-chrome); }
  nav button { width: 100%; display: flex; justify-content: space-between; padding: var(--space-1) var(--space-2); }
  nav span, h2 span, header span, section p { color: var(--ink-muted); }
  nav button[aria-current] { color: var(--signal-attention); background: var(--surface-desk); }
  h2 { font-weight: 600; font-size: var(--font-size-card-title); }
  h2 span { margin-left: var(--space-3); font-weight: 400; }
  nav h2 { padding: var(--space-2); }
  .work { min-width: 0; min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  .gallery { overflow: auto; padding: 0 var(--space-5) var(--space-8); }
  section { scroll-margin-top: var(--space-2); }
  section + section { border-top: 1px solid var(--border-strong); margin-top: var(--space-6); }
  header, .controls, .heading { display: flex; align-items: center; gap: var(--space-3); }
  header { padding: var(--space-3) var(--space-5); border-bottom: 1px solid var(--border-strong); }
  header span { margin-left: auto; font-size: var(--font-size-control); }
  .heading { justify-content: space-between; padding: var(--space-3) 0; }
  button, select { cursor: pointer; }
  button:disabled { cursor: default; opacity: 0.45; }
  button:enabled:hover { color: var(--signal-attention); }
  select, .controls button, header button, .heading button { padding: var(--space-1-5) var(--space-3); background: var(--surface-chrome); }
  .controls { justify-content: center; }
  button.play { background: var(--surface-saffron); color: var(--ink-paper); font-weight: 600; }
  button.play:enabled:hover { background: var(--signal-attention); color: var(--ink-paper); }
  ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(7.75rem, 1fr));
    gap: var(--space-4) var(--space-3);
  }
  .tile { width: 100%; display: grid; gap: var(--space-2); text-align: left; line-height: 1.15; }
  .tile span { font-size: var(--font-size-control); }
  .tile b { margin-right: var(--space-1); color: var(--surface-saffron); }
  section p { margin-bottom: var(--space-2); }
  dialog { margin: auto; padding: var(--space-3) var(--space-6) var(--space-6); background: var(--surface-desk); color: var(--ink-primary); }
  dialog::backdrop { background: var(--signal-attention-halo); }
  .experiment { width: 94vw; }
  .experiment .controls { margin-bottom: var(--space-3); flex-wrap: wrap; }
  .tally-dialog { width: min(76rem, 94vw); }
  .tally-dialog .controls { margin-bottom: var(--space-3); flex-wrap: wrap; }
  .tally-note { margin-bottom: var(--space-2); color: var(--signal-attention); font-size: var(--font-size-body); }
  .tips { display: flex; justify-content: center; gap: var(--space-6); align-items: end; height: 64vh; }
  .tips span { padding: var(--space-3); background: var(--surface-manila); color: var(--ink-paper); }
  .spread { height: 66vh; }
  .stage { display: grid; grid-template-columns: min(58vw, 94vh) 21rem; align-items: center; gap: var(--space-6); padding: var(--space-6) 0 var(--space-10); }
  .copy { max-height: 56vh; overflow: auto; line-height: 1.35; }
  .copy p { margin-top: var(--space-2); white-space: pre-line; }
</style>
