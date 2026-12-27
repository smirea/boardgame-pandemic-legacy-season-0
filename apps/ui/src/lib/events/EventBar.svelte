<script lang="ts">
  import CardPick, { type CardOption } from "#lib/game/CardPick.svelte";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { pack, type EventChoice, type Play, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { agentLabel, atAgentLimit, atCubeLimit, cubeLabel, incidentWarning, outbreakWarning, surveillanceLabel } from "#lib/board/cityInfo.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard } from "#lib/cards/catalog.ts";
  import type { CardStock } from "#lib/cards/print.ts";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import CitySpread from "#lib/game/CitySpread.svelte";
  import { arrivalSymptomText, nameOf, readable } from "#lib/game/orders.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { label, printFor, summary } from "./labels.ts";
  import type { EventSelection } from "./selection.svelte.ts";

  let { selection, stock, standalone = false, onplay, ondiscard, onclose }: {
    selection: EventSelection;
    stock: CardStock;
    standalone?: boolean;
    onplay?: (play: Play) => void;
    ondiscard?: () => void;
    onclose: () => void;
  } = $props();

  const { view, seat, cardId, aim, tokens } = $derived(selection);
  const palette = $derived(stock.palette);
  const owner = $derived(view.game?.players[seat]);
  const turn = $derived.by(() => {
    const { game, phase } = view;
    if (!game) return;
    switch (phase) {
      case "playing.actions": return `${game.actionsLeft} ${game.actionsLeft === 1 ? "action" : "actions"} left`;
      case "playing.draw": return game.pendingTop?.t === "escalation" ? "Escalation" : "Drawing Player cards";
      case "playing.threat": return "Drawing Threats";
      case "playing.surveillance": return "Surveillance";
    }
  });
  let list = $state(false);
  const card = $derived(aim.event && getCard("event/" + aim.event));
  const map = $derived(selection.map);
  const prints = $derived.by((): CardOption[] => aim.groups.flatMap(group => {
    if (!("choices" in group)) return [];
    return group.choices.flatMap(item => {
      const face = printFor(item);
      return face ? [{
        card: face, label: label(view, item), ping: choicePing(item), selected: item.selected,
        group: group.hand && nameOf(view, group.hand), reason: item.reason ? readable(view, item.reason) : undefined,
        pick: () => selection.choose(item.next),
      }] : [];
    });
  }));
  const ready = $derived(!!aim.play && !selection.changed);
  $effect(() => selection.refresh());

  function choicePing(item: EventChoice): string {
    switch (item.kind) {
      case "card": return `card:${item.card.id}`;
      case "pawn": return `seat:${item.seat}`;
      case "team": return `team:${item.team.id}`;
      case "token": return `event-token:${item.token.city}:${item.token.index}`;
      case "threat": return `threat:${item.card.id}`;
      case "restriction": return `restriction:${item.id}`;
      case "satellite": return `satellite:${item.region}`;
    }
  }
</script>

<section aria-label="Event" data-event-bar data-ping-fallback={`card:${cardId}`} {@attach feedback("EventBar", () => ({ seat, cardId, editable: !!onplay }))}>
  <header>
    {#if card}
      {const face = $derived(card)}
      <InspectSlip {palette} headline={face.title} placement="bottom">
        {#snippet trigger()}
          <span class="mini" data-ping={`card:${cardId}`}><PlayingCard {stock} card={face} thumbnail /></span>
        {/snippet}
        <RulesCopy help text={face.text} />
      </InspectSlip>
    {/if}
    <div>
      <h2>{card?.title ?? "Event unavailable"}</h2>
      {#if owner}<small>{nameOf(view, seat)} · Hand {owner.hand.length}/{owner.handLimit}</small>{/if}
    </div>
    {#if view.game && turn}
      {const active = $derived(view.game.active)}
      <div class="turn">
        <strong>{nameOf(view, active)}’s turn</strong>
        <small>{pack.cityById[view.game.players[active].location].name} · {turn}</small>
      </div>
    {/if}
    {#if onplay && map}
      <strong>{map.title}{#if "selected" in map && map.selected} · {pack.cityById[map.selected].name}{/if}</strong>
      {#if !standalone}<button type="button" data-ping="event:list" onclick={() => list = !list}>{list ? "Return to map" : "List cities"}</button>{/if}
    {/if}
    <button type="button" class="close" data-ping="event:cancel" onclick={onclose}>{onplay ? "Cancel · Esc" : "Close"}</button>
  </header>
  {#if card && (!onplay || !aim.groups.length)}
    <p><RulesCopy help text={card.text} /></p>
  {/if}
  {#if onplay}
    {#if selection.paused}<p>Event paused · {selection.paused}</p>{/if}
    {#if prints.length}
      <CardPick {stock} options={prints} prompt={aim.groups[0]!.title} />
    {/if}
    {#if selection.destinations.length > 1 || (tokens && selection.destinations.length)}
      <div class="row">
        {#if tokens}
          <button type="button" data-ping="event:sources" aria-pressed={map === tokens} onclick={() => selection.showMap("tokens")}>Choose Incidents</button>
        {/if}
        {#each selection.destinations as group, i (group.title)}
          <button type="button" data-ping={`event:destination:${i}`} aria-pressed={map === group} onclick={() => selection.showMap(group.title)}>
            {group.title} {group.selected ? pack.cityById[group.selected].name : "…"}
          </button>
        {/each}
      </div>
    {/if}
    {#each aim.groups as group (group.title + ("hand" in group ? group.hand : ""))}
      {#if "choices" in group}
        {const choices = $derived(group.choices.filter(item => !printFor(item) && (item.kind !== "token" || standalone || item.selected)))}
        {#if choices.length}
          <div class="row">
            <strong>{group.title}</strong>
            {#each choices as item (choicePing(item))}
              {const name = $derived(label(view, item))}
              {const reason = $derived(item.reason && readable(view, item.reason))}
              <InspectSlip {palette} headline={name} disabled={!reason} tone="refusal" subtle>
                {#snippet trigger()}
                  <button type="button" data-ping={choicePing(item)} aria-pressed={item.selected}
                    aria-disabled={!!reason} onclick={() => { if (!reason) selection.choose(item.next); }}>
                    {#if item.kind === "team"}<InlineSymbol id={`van-${item.team.affiliation}`} />
                    {:else if item.kind === "satellite"}<CityBadge region={item.region} size="xl" />{/if}
                    {item.selected ? "✓ " : ""}{name}
                    {#if item.kind === "team" && item.to} → {pack.cityById[item.to].name}{/if}
                  </button>
                {/snippet}
                {reason}
              </InspectSlip>
            {/each}
          </div>
        {/if}
      {/if}
    {/each}
    {#if map && (list || standalone)}
      <div class="cities">
        <CitySpread cities={map.cities} selected={"selected" in map ? map.selected : undefined}
          onpick={city => { selection.pickCity(city); list = false; }} />
      </div>
    {/if}
  {/if}
  <footer>
    <div aria-live="polite">
      {#if !onplay}
        Inspection only
        {#if !aim.groups.length && aim.reason} · {readable(view, aim.reason)}{/if}
      {:else if selection.changed}
        The target changed. Choose again.
      {:else if tokens}
        {#if !selection.picked}{aim.groups[0]!.title} · {/if}
        {#key tokens.status}<span data-response>{tokens.status}</span>{/key}
        {#if aim.reason && !aim.groups.some(g => g.title === aim.reason)} · {readable(view, aim.reason)}{/if}
      {:else if aim.play}
        {summary(view, aim.play)}
        {#if aim.arrivals && (aim.play.e === "airlift" || aim.play.e === "weekend-rendezvous")}
          {const state = $derived(view.game!.cities[aim.play.to])}
          {const warnings = $derived([atAgentLimit(state) && incidentWarning, atCubeLimit(state) && outbreakWarning].filter(Boolean).join(" "))}
          <small>{[agentLabel(state), surveillanceLabel(state), state.diseaseCubes && cubeLabel(state), state.contaminated && "Contaminated", warnings].filter(Boolean).join(" · ")}</small>
          {#each aim.arrivals as arrival (arrival.seat)}
            {const symptomNote = $derived(arrivalSymptomText(arrival))}
            {#if symptomNote}
              <small>{#if aim.play.e === "weekend-rendezvous"}{nameOf(view, arrival.seat)} · {/if}{symptomNote}</small>
            {/if}
          {/each}
        {/if}
        {#if aim.pursuit}<small>{aim.pursuit}</small>{/if}
      {:else if aim.reason && aim.reason !== map?.title && !aim.groups.some(group => group.title === aim.reason)}
        {readable(view, aim.reason)}
      {/if}
    </div>
    {#if ondiscard}<button type="button" data-ping="event:discard" onclick={ondiscard}>Discard without playing</button>{/if}
    {#if onplay && card}
      {#if selection.picked || selection.changed}<button type="button" data-ping="event:clear" onclick={() => selection.choose({})}>Clear</button>{/if}
      <button class="play" type="button" data-ping="event:play" disabled={!ready} onclick={() => aim.play && onplay?.(aim.play)}>
        {#if ready}<Beacon shape="box" preset="availableAction" />{/if}
        Play Event →
      </button>
    {/if}
  </footer>
</section>

<style>
  section {
    display: grid; gap: var(--space-2); padding: var(--space-2) var(--space-3);
    background: var(--surface-chrome); color: var(--ink-primary); box-shadow: var(--shadow-document);
    font-variant-numeric: tabular-nums; font-size: var(--font-size-label); line-height: 1.2;
  }
  header, footer, .row { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
  .mini { display: block; width: 2.5rem; }
  .turn { border-left: 1px solid var(--border-strong); padding-left: var(--space-3); }
  h2 { font-weight: 700; font-size: var(--font-size-sheet-title); font-family: var(--font-display); line-height: 1; text-transform: uppercase; }
  small { display: block; font-size: var(--font-size-label); }
  footer div { flex: 1; }
  footer small { color: var(--signal-attention); }
  .close { margin-left: auto; }
  button { position: relative; cursor: pointer; padding: var(--space-1) var(--space-2); background: var(--surface-desk); }
  button:hover { color: var(--signal-attention); }
  button:disabled, button[aria-disabled="true"] { opacity: 0.55; cursor: default; }
  button[aria-pressed="true"], .play:enabled { background: var(--signal-attention); color: var(--ink-paper); font-weight: 600; }
  .cities { max-height: 40vh; overflow: auto; } /* lint-design:allow-scroll */
  @media (any-pointer: coarse) {
    button { min-height: var(--touch-target); min-width: var(--touch-target); }
  }
  @container campaign (width < 84rem) or (height < 49rem) {
    section { padding: var(--space-1) var(--space-2); gap: var(--space-1); }
    header { flex-wrap: nowrap; gap: var(--space-1-5); }
    header > div, header > strong { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .turn { padding-left: var(--space-1-5); }
    .mini { width: 2rem; }
    h2 { font-size: var(--font-size-card-title); }
    button { padding-inline: var(--space-1-5); }
    .cities { max-height: none; overflow: visible; }
    footer { position: sticky; bottom: 0; background: var(--surface-chrome); }
  }
</style>
