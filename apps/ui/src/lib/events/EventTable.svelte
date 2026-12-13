<script lang="ts">
  import { tick } from "svelte";
  import { pack, type EventChoice, type EventDraft, type Play, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentLabel, atAgentLimit, atCubeLimit, cubeLabel, incidentWarning, outbreakWarning, surveillanceLabel } from "#lib/board/cityInfo.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { getCard, type Card } from "#lib/cards/catalog.ts";
  import type { CardStock } from "#lib/cards/print.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { REGION_TOKENS } from "#lib/design/tokens.ts";
  import CitySpread from "#lib/game/CitySpread.svelte";
  import { nameOf, readable } from "#lib/game/orders.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import { label, printFor, summary } from "./labels.ts";
  import type { EventSelection } from "./selection.svelte.ts";

  let { selection, stock, allowMap = false, shared = false, onplay, ondiscard, onrequest, requested = false, onclose }: {
    selection: EventSelection;
    stock: CardStock;
    allowMap?: boolean;
    shared?: boolean;
    onplay?: (play: Play) => void;
    ondiscard?: () => void;
    onrequest?: () => void;
    requested?: boolean;
    onclose: () => void;
  } = $props();

  const { view, seat, cardId, aim, tokens } = $derived(selection);
  const tokenSymbols = { diseaseCubes: "medusa", incidents: "incident", agents: "agent" } as const;
  const prefix = $props.id();
  let targets = $state<HTMLDivElement>();
  let status = $state<HTMLDivElement>();
  const palette = $derived(stock.palette);
  const proposing = $derived(shared && aim.event === "encoded-messages");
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
  const movesPawn = $derived(aim.event === "weekend-rendezvous" || (aim.event === "airlift" &&
    aim.groups.some(group => "choices" in group && group.choices.some(item => item.kind === "pawn" && item.selected))));
  const movesTeam = $derived(aim.event === "scramble-teams" || (aim.event === "airlift" && !movesPawn));
  let choosingCity = $state(false);
  let inspecting = $derived.by((): Card | null => { void view; return null; });
  $effect(() => selection.refresh());
  const card = $derived(aim.event && getCard("event/" + aim.event));
  const large = $derived(aim.groups.find(g => "cities" in g && g.cities.length > 8));
  const showCities = $derived(large && (choosingCity || aim.groups.length === 1));
  const groups = $derived(showCities ? [large!] : aim.groups.filter(g => g !== large));

  $effect(() => {
    if (selection.changed || !large) choosingCity = false;
  });

  $effect.pre(() => {
    const unavailable = !aim.groups.length && !!aim.reason;
    const focus = document.activeElement;
    const play = targets?.closest("section")?.querySelector<HTMLButtonElement>(".play");
    if (!targets || !focus || !(targets.contains(focus) || focus === play || focus === status)) return;
    void tick().then(() => {
      if (!targets?.isConnected || (document.activeElement !== document.body &&
        !(document.activeElement === focus && (focus === status || focus.matches(":disabled"))))) return;
      const next = unavailable ? targets.querySelector<HTMLElement>(".held") ?? status
        : targets.querySelector<HTMLElement>('button[aria-pressed="true"]') ??
          targets.querySelector<HTMLElement>("button") ?? (play?.disabled ? status : play);
      next?.focus({ preventScroll: true });
    });
  });

  async function cityList(open: boolean) {
    choosingCity = open;
    await tick();
    const preferred = open ? 'button[aria-pressed="true"]' : ".destination:enabled";
    const first = open ? "button[aria-pressed]" : 'button:not([aria-disabled="true"])';
    (targets?.querySelector<HTMLButtonElement>(preferred) ?? targets?.querySelector<HTMLButtonElement>(first))?.focus();
  }

  function choose(next: EventDraft) {
    selection.choose(next);
    inspecting = null;
    if (choosingCity || !Object.keys(next).length) void cityList(false);
  }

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

{#snippet portrait(id: SeatId)}
  <span class="portrait"><AgentPortrait label={nameOf(view, id)} {palette} seat={passportForSeat(view, id)} headOnly /></span>
{/snippet}

{#snippet mapButton(title: string, source = false)}
  {#if allowMap}
    <button type="button" data-table-focus={!aim.play && (!source || !large) ? "" : undefined}
      onclick={() => selection.showMap(title)}>
      {source ? title : tokens ? "Choose destination" : "Choose"} on map
    </button>
  {/if}
{/snippet}

{#snippet pick(item: EventChoice)}
  {@const art = printFor(item)}
  {@const name = label(view, item)}
  {@const origin = item.kind === "pawn" ? view.game!.players[item.seat].location : item.kind === "team" ? item.team.city : null}
  {@const location = origin && pack.cityById[origin].name}
  {@const destination = item.kind === "team" && item.to && pack.cityById[item.to].name}
  {@const reason = item.reason && readable(view, item.reason)}
  <InspectSlip {palette} headline={name} disabled={!reason} tone="refusal" compact>
    {#snippet trigger()}
      <button type="button" class="pick" class:picture={!!art}
        data-ping={choicePing(item)}
        aria-label={[item.kind === "card" && nameOf(view, item.seat), item.kind === "team" && item.passenger && "Carry", name, location, destination && "to " + destination, reason].filter(Boolean).join(" · ")}
        aria-pressed={item.selected} aria-disabled={!!reason}
        aria-current={item.kind === "team" && item.editing ? "true" : undefined}
        onpointerenter={() => inspecting = art} onpointerleave={() => inspecting = null}
        onfocus={() => inspecting = art} onblur={() => inspecting = null}
        onclick={() => { if (!reason) choose(item.next); }}
      >
        {#if art}
          <span class="mini"><span><PlayingCard {stock} card={art} thumbnail /></span></span>
        {:else if item.kind === "pawn"}
          {@render portrait(item.seat)}
        {:else if item.kind === "team"}
          <InlineSymbol id={`van-${item.team.affiliation}`} size="2xl" />
        {:else if item.kind === "token"}
          <InlineSymbol id={tokenSymbols[item.piece]} size="xl" />
        {:else if item.kind === "satellite"}
          <svg width="16" height="32" aria-hidden="true">
            <rect width="100%" height="100%" fill={`url(#${prefix}-${REGION_TOKENS[item.region].patternId})`} />
          </svg>
          <InlineSymbol id="satellite" size="xl" />
        {/if}
        <span>
          {#if item.kind === "threat" && item.card.kind === "infection"}
            {pack.cityById[item.card.city].name}<small>Infection</small>
          {:else}
            {name}
          {/if}
          {#if location}<small>{location}{destination ? " → " + destination : ""}</small>{/if}
        </span>
        {#if item.selected}<b data-response aria-hidden="true">✓</b>{/if}
      </button>
    {/snippet}
    {reason}
  </InspectSlip>
{/snippet}

<section aria-label="Event" data-ping-fallback={`card:${cardId}`} {@attach feedback("EventTable", () => ({ seat, cardId, editable: !!onplay }))}
  onkeydowncapture={event => { if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault(); }}>
  <svg class="defs" width="0" height="0" aria-hidden="true"><defs><RegionPatternDefs {prefix} /></defs></svg>
  <header>
    {#if owner}{@render portrait(seat)}{/if}
    <div>
      <h2>{card?.title ?? "Event unavailable"}</h2>
      {#if owner}
        <p>{nameOf(view, seat)} · Hand {owner.hand.length}/{owner.handLimit}</p>
      {/if}
    </div>
    {#if view.game && turn}
      {@const active = view.game.active}
      <div class="turn" role="status" aria-atomic="true">
        <strong>{nameOf(view, active)}’s turn</strong>
        <p>{pack.cityById[view.game.players[active].location].name} · {turn}</p>
      </div>
    {/if}
    <button type="button" onclick={onclose}>{onplay ? "Cancel" : "Close"}</button>
  </header>
  <div class="work">
    {#if card}
      <aside>
        {#key inspecting ?? card}<div class="face" data-preview data-ping={`card:${cardId}`}><PlayingCard {stock} card={inspecting ?? card} /></div>{/key}
        {#if inspecting}<strong>{inspecting.title}</strong>{/if}
        {#key inspecting ?? card}<RuleLinks card={inspecting ?? card} />{/key}
      </aside>
      <div class="targets" bind:this={targets} class:hands={groups.length > 1 && groups.every(g => "hand" in g)} style:--hands={groups.length}>
        {#if onplay && selection.paused}
          <div data-preview class="rule held" tabindex="-1" role="status">
            <h3>Event paused</h3>
            <p>{selection.paused}</p>
            <small>Your selection will return if the targets are still available.</small>
          </div>
        {:else if !onplay || !groups.length}
          <div class="rule"><RulesCopy help text={card.text} /></div>
        {:else}
          {#each groups as group, i (i)}
            {#if "cities" in group}
              <div class="row">
                <h3>{group.title}</h3>
                {#if group.cities.length}{@render mapButton(group.title)}{/if}
                {#if showCities && aim.groups.length > 1}
                  <button type="button" onclick={() => cityList(false)}>Back</button>
                {/if}
              </div>
              <CitySpread cities={group.cities} selected={group.selected} destinations={movesPawn ? view.game!.cities : undefined}
                teamDestinations={movesTeam ? view.game!.cities : undefined}
                onpick={(city) => choose(group.pick(city))} />
            {:else}
              {@const kind = group.choices[0]?.kind}
              {@const printed = kind === "threat" || kind === "restriction"}
              {@const count = group.choices.length}
              {@const columns = kind === "restriction" ? 5 : Math.min(7, Math.ceil(Math.sqrt(count * 2.4)))}
              <div class:hand={!!group.hand} class:collection={printed}>
                {#if kind === "token" && tokens}
                  <div class="row">
                    <h3>{group.title}</h3>
                    {@render mapButton(tokens.title, true)}
                  </div>
                {:else if group.hand}
                  <h3>{@render portrait(group.hand)}{nameOf(view, group.hand)}</h3>
                {:else}
                  <h3>{group.title}</h3>
                {/if}
                <div class="pieces" class:printed class:dense={kind === "threat" && count > 35} class:tokens={kind === "token"}
                  style:--columns={columns} style:--rows={Math.ceil(count / columns)}>
                  {#each group.choices as item, j (item.kind === "token" ? item.token.city + "/" + item.token.index : j)}
                    {@render pick(item)}
                  {/each}
                </div>
              </div>
            {/if}
          {/each}
          {#if !showCities && (large || (tokens && aim.event === "diversion"))}
            <div class="row">
              <button class="destination" type="button" disabled={!large} onclick={() => cityList(true)}>
                {#if large && "cities" in large}
                  {large.title} → {large.selected ? pack.cityById[large.selected].name : "Choose city"}
                {:else}
                  Choose destination
                {/if}
              </button>
              {#if large}{@render mapButton(large.title)}{/if}
            </div>
          {/if}
        {/if}
      </div>
    {/if}
  </div>
  <footer>
    <div bind:this={status} tabindex="-1" aria-live="polite">
      {#if onplay && card}<small>{proposing ? "Each player can change their card before agreeing." : "Discard Event · No action"}</small>{/if}
      {#if !onplay}
        {#if requested}Asked in room chat. The card stays with {nameOf(view, seat)}.
        {:else if onrequest}Only the holder can play this Event.
        {:else}Inspection only{/if}
        {#if !aim.groups.length && aim.reason} · {readable(view, aim.reason)}{/if}
      {:else if selection.changed}
        The target changed. Choose again.
      {:else if tokens}
        {#key tokens.status}<span data-response>{tokens.status}</span>{/key}
        {#if aim.reason && !aim.groups.some(g => g.title === aim.reason)} · {readable(view, aim.reason)}{/if}
      {:else if aim.play}
        {summary(view, aim.play)}
        {#if !showCities && aim.arrivals && (aim.play.e === "airlift" || aim.play.e === "weekend-rendezvous")}
          {@const state = view.game!.cities[aim.play.to]}
          {@const warnings = [atAgentLimit(state) && incidentWarning, atCubeLimit(state) && outbreakWarning].filter(Boolean).join(" ")}
          <small>{[agentLabel(state), surveillanceLabel(state), state.diseaseCubes && cubeLabel(state), state.contaminated && "Contaminated", warnings].filter(Boolean).join(" · ")}</small>
          {#each aim.arrivals as arrival (arrival.seat)}
            {#if arrival.symptomsReturned || arrival.requested}
              <small>
                {#if aim.play.e === "weekend-rendezvous"}{nameOf(view, arrival.seat)} · {/if}
                {#if arrival.symptomsReturned}
                  Return {arrival.symptomsReturned} {arrival.symptomsReturned === 1 ? "Symptom" : "Symptoms"} on arrival.
                {:else}
                  Gain {arrival.symptomsGained} {arrival.symptomsGained === 1 ? "Symptom" : "Symptoms"} on arrival.
                  {#if arrival.symptomsGained < arrival.requested}Symptom supply exhausted · short {arrival.requested - arrival.symptomsGained}.{/if}
                {/if}
              </small>
            {/if}
          {/each}
        {/if}
        {#if aim.pursuit}<small>{aim.pursuit}</small>{/if}
      {:else if aim.reason}
        {readable(view, aim.reason)}
      {/if}
    </div>
    {#if onrequest && card}
      <button type="button" class="play" aria-disabled={requested} onclick={() => !requested && onrequest?.()}>
        {requested ? "Request sent" : `Ask ${nameOf(view, seat)} to play`}
      </button>
    {/if}
    {#if ondiscard}<button type="button" onclick={ondiscard}>Discard without playing</button>{/if}
    {#if onplay && card}
      {#if selection.picked || selection.changed}<button type="button" onclick={() => choose({})}>Clear</button>{/if}
      <button class="play" type="button" data-table-focus={selection.picked ? "" : undefined} disabled={!aim.play || choosingCity || selection.changed} onclick={() => aim.play && onplay?.(aim.play)}>{proposing ? "Propose swap" : "Play Event"}</button>
    {/if}
  </footer>
</section>

<style>
  section {
    container-type: size; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; width: 100%; height: 100%;
    background: var(--surface-chrome); color: var(--ink-primary); padding: var(--space-3) var(--space-5);
    font-variant-numeric: tabular-nums; gap: var(--space-2); box-shadow: var(--shadow-document);
  }
  .portrait { display: block; width: var(--portrait-width-xs); flex: none; }
  .defs { position: absolute; }
  header, footer, .row { display: flex; align-items: center; gap: var(--space-3); }
  header { border-bottom: 1px solid var(--border-strong); padding-bottom: var(--space-3); }
  footer { border-top: 1px solid var(--border-strong); padding-top: var(--space-3); }
  .turn { border-left: 1px solid var(--border-strong); padding-left: var(--space-4); margin-left: var(--space-2); }
  .turn strong { font-size: var(--font-size-card-title); }
  header button, .row button:first-of-type:not(.destination) { margin-left: auto; }
  footer div { flex: 1; font-size: var(--font-size-card-title); line-height: 1.25; }
  h2, h3 { font-family: var(--font-display); font-weight: 700; line-height: 1.1; text-transform: uppercase; }
  h2 { font-size: var(--font-size-display); }
  h3 { font-size: var(--font-size-sheet-title); margin-bottom: var(--space-2); }
  small { display: block; font-size: var(--font-size-label); font-weight: 400; }
  footer small { color: var(--signal-attention); }
  footer span { display: inline-block; }
  .row h3 { margin-bottom: 0; }
  .row:has(+ .tokens) { margin-bottom: var(--space-2); }
  .work { display: grid; grid-template-columns: minmax(0, 25%) minmax(0, 1fr); gap: var(--space-5); }
  aside { display: grid; align-content: center; justify-items: center; container-type: size; gap: var(--space-2); }
  .face { width: min(100%, 62cqh); transform: rotate(-2deg); }
  .targets { min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: var(--space-3); }
  .rule { font-size: var(--font-size-overlay-title); max-width: 32em; line-height: 1.35; }
  button { cursor: pointer; background: var(--surface-desk); padding: var(--space-2) var(--space-4); font-weight: 500; }
  button:hover, button:focus-visible { color: var(--signal-attention); }
  .play, .destination { background: var(--signal-attention); color: var(--ink-paper); font-weight: 600; }
  .destination { align-self: start; }
  .play:hover, .destination:hover, .play:focus-visible, .destination:focus-visible { background: var(--surface-sticker); color: var(--ink-paper); }
  .pieces { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: var(--space-2); }
  .pieces :global(.inspect-anchor) { min-width: 0; align-items: stretch; }
  .pick {
    width: 100%; position: relative; display: flex; align-items: center; padding: var(--space-2);
    text-align: left; gap: var(--space-2); line-height: 1.1; overflow-wrap: anywhere;
  }
  .pick[aria-current="true"] { background: var(--ink-stamp-allied); }
  .pick b { position: absolute; top: 0; right: 0; padding: var(--space-0-5) var(--space-1); background: var(--signal-attention); color: var(--ink-paper); }
  .pick[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--signal-attention); }
  button:disabled, button[aria-disabled="true"] { opacity: 0.58; cursor: default; }
  .tokens { gap: var(--space-1); }
  .tokens .pick { padding-block: var(--space-1); padding-right: var(--space-5); }
  .collection { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .printed { flex: 1; min-height: 0; grid-template-columns: repeat(var(--columns), minmax(0, 1fr)); grid-template-rows: repeat(var(--rows), minmax(0, 1fr)); }
  .picture {
    flex-direction: column; justify-content: center; text-align: center; font-size: var(--font-size-label);
    gap: var(--space-1); padding: var(--space-1); overflow-wrap: normal; font-family: var(--font-display); font-weight: 600;
  }
  .mini { flex: 1; align-self: stretch; display: grid; place-items: center; container-type: size; }
  .mini > span { width: min(100cqw, 71cqh, var(--card-width-md)); }
  .dense { grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr)); grid-template-rows: none; grid-auto-rows: 1fr; gap: var(--space-1); }
  .dense .picture { flex-direction: row; padding-block: 0; line-height: 1; }
  .dense .mini { order: 1; }
  .dense small { font-weight: 600; }
  .dense .picture b { padding: 0; }
  .hands { display: grid; grid-template-rows: repeat(var(--hands), minmax(0, 1fr)); grid-template-columns: minmax(0, 1fr); }
  .hand { display: grid; grid-template-columns: 6rem minmax(0, 1fr); align-items: stretch; gap: var(--space-2); }
  .hand h3 { display: grid; align-content: center; justify-items: center; text-align: center; font-size: var(--font-size-card-title); }
  .hand .pieces { display: flex; gap: var(--space-1); }
  .hand .pieces :global(.inspect-anchor) { flex: 1; min-width: min-content; max-width: var(--card-width-sm); }
  @container (height < 40rem) {
    header, footer { padding-block: 0; }
    h2 { font-size: var(--font-size-overlay-title); }
    .targets, .pieces { gap: var(--space-1); }
    .pick:not(.picture) { padding-block: var(--space-1); }
    .dense { row-gap: var(--space-0-5); }
  }
</style>
