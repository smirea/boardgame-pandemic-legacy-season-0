<script lang="ts">
  import { temporaryCard } from "#lib/cards/catalog.ts";
  import { tick } from "svelte";
  import { actionArrival, ASSET_SLOTS, assetForAction, isTeamActive, pack, withPassengers, type Command, type OptionItem, type PlayerView, type RoomId, type TeamId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { agentLabel, atAgentLimit, atCubeLimit, cityContext, cubeLabel, incidentWarning, outbreakWarning, surveillanceLabel } from "#lib/board/cityInfo.ts";
  import { CITY_POS, SHEET_W } from "#lib/board/mapData.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { SITE_LAYOUTS } from "#lib/packages/blueprints.ts";
  import CastPortrait from "#lib/characters/CastPortrait.svelte";
  import { storyLine } from "#lib/story/reading.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import CitySpread from "./CitySpread.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { Mode } from "#lib/session/session.svelte.ts";
  import { actionDescription, contactChoice, changingIdentity, decisionTitles, destination, driveTeamHint, endMopUp, teamArrival, gogglesCandidate, immediate, liabilityTarget, nameOf, orderLabel, orders, routeHint, teamLabel, verb } from "./orders.ts";
  import { pickCard, type Order } from "./orderPlan.ts";

  let { view, palette, mode = "solo", order, room, onchange, onchoose, oncommit, oncancel }: {
    view: PlayerView;
    mode?: Mode;
    palette: Palette;
    order: Order;
    room?: RoomId;
    onchange: (order: Order) => void;
    onchoose: (title: string, options: OptionItem[]) => void;
    oncommit: (command: Command) => void;
    oncancel: () => void;
  } = $props();
  function asset(item: OptionItem) {
    const c = item.command;
    if (c.type !== "DECIDE" || c.answer.t !== "room-choice") return;
    const pick = c.answer.choice;
    if (pick.room === "lg-armory" && !pick.skip) return pack.assetById[pick.asset];
  }

  const left = $derived.by(() => {
    if (!room) return false;
    const layout = SITE_LAYOUTS[pack.roomById[room].site];
    const box = layout.rooms.find(item => item.id === room)!;
    return box.x + box.w / 2 > layout.viewW / 2;
  });
  const plan = $derived(order.plan);
  const picked = $derived(order.picked);
  const first = $derived(order.choices[0]!.command);
  // The engine supplies an arrival preview, including zero symptoms, for every pawn move.
  const destinations = $derived(order.choices.every(item => item.symptomsOnArrival !== undefined) ? view.game!.cities : undefined);
  const teamDestinations = $derived(plan.kind === "cities" && plan.map && order.choices.every(item => item.removesPursuit !== undefined) ? view.game!.cities : undefined);
  const action = $derived.by(() => {
    if (first.type !== "ACTION") return;
    const kind = first.action.a;
    return order.choices.every(o => o.command.type === "ACTION" && o.command.action.a === kind) ? kind : undefined;
  });
  const contacts = $derived(first.type === "DECIDE" && first.answer.t === "kill-contact");
  const temporary = $derived(first.type === "DECIDE" && first.answer.t === "pick-temp-alias" && temporaryCard(first.answer.occupation));
  const offer = $derived(first.type === "DECIDE" && first.answer.t === "sabik-offer" ? storyLine("operations/76", 0) : null);
  const roomChoice = $derived(first.type === "DECIDE" && first.answer.t === "room-choice" ? first.answer.choice.room : undefined);
  const goggles = $derived(first.type === "DECIDE" && first.answer.t === "free-infrared-goggles");
  const discarding = $derived(first.type === "DECIDE" && (first.answer.t === "hand-limit" || first.answer.t === "discard-card"));
  const movePrompt = $derived.by(() => {
    if (plan.kind !== "cities" || (action !== "drive" && action !== "drive-team")) return;
    const moves = [...plan.cities.values()].map(options => immediate(view, options, true));
    if (moves.every(Boolean)) return "Choose a city to move now.";
    if (!moves.some(Boolean)) return "Choose a city to review the move.";
  });
  const issued = $derived(action && assetForAction(action));
  const discard = $derived.by(() => {
    if (plan.kind !== "cities" || (action !== "unrecorded-flight" && action !== "clinic-planner-flight")) return;
    const cards = new Set<string>();
    for (const { command, payment } of order.choices) {
      if (payment) {
        if (payment.reveal || payment.count !== 1) return;
        for (const id of payment.pool) cards.add(id);
      } else if (command.type === "ACTION" && command.action.a === "unrecorded-flight") {
        cards.add(command.action.card);
      } else return;
    }
    if (cards.size > 1) return "1 City card";
    const game = view.game!;
    const card = game.players[game.active].hand.find(item => cards.has(item.id))?.card;
    if (card?.kind === "city") return pack.cityById[card.city].name;
  });
  const heading = $derived.by(() => {
    if (first.type === "DECIDE" && first.answer.t === "place-free-checkpoint") return decisionTitles[first.answer.t];
    return action ? orders[action][0] : order.label;
  });
  let list = $state(false);
  const aiming = $derived(plan.kind === "cities" && plan.map && !list && plan.cities.size > 8);
  const flight = $derived(aiming && !!destinations);
  const spread = $derived(
    (plan.kind === "groups" && plan.groups.length > (contacts ? 4 : 8))
    || (plan.kind === "cards" && plan.cards.size > 8)
    || (plan.kind === "cities" && plan.cities.size > 8 && (!plan.map || list))
  );
  const travelPayment = $derived(!!destinations && plan.kind === "cards" && !spread);
  const placement = $derived.by(() => {
    if (room || spread || aiming) return;
    const xs: number[] = [];
    if (plan.kind === "cities") {
      if (!plan.map) return;
      for (const id of plan.cities.keys()) xs.push(CITY_POS[id].x);
    } else {
      // A chosen city stays in view through alternative costs and passenger selection.
      const id = destination(view, first);
      if (!id || !order.choices.every(item => destination(view, item.command) === id)) return;
      if (travelPayment) return CITY_POS[id].x > SHEET_W / 2 ? "left" : undefined;
      xs.push(CITY_POS[id].x);
    }
    if (Math.max(...xs) < SHEET_W * 0.75) return;
    // Pacific crossings can put destinations on both edges of the map.
    return Math.min(...xs) < SHEET_W * 0.25 ? "center" : "left";
  });
  const promptId = $props.id();
  let sheet: HTMLElement;

  export function focusChoice() {
    if (offer || contacts) {
      sheet.querySelector<HTMLElement>("[data-reply], .choices .choice")?.focus({ preventScroll: true });
      return;
    }
    sheet.querySelector<HTMLButtonElement>(".slip button:enabled:not(header button, footer button, .cancel)")?.focus({ preventScroll: true });
  }

  $effect.pre(() => {
    void list;
    void picked;
    void order.sabikReply;
    const before = document.activeElement;
    const first = !sheet;
    void tick().then(() => {
      if (!sheet?.isConnected || sheet.closest("[inert]")) return;
      if (sheet.contains(document.activeElement) || document.activeElement?.closest('[role="dialog"]')) return;
      if (!first && document.activeElement !== document.body && document.activeElement !== before) return;
      focusChoice();
    });
  });
  function carry(id: TeamId) {
    const selected = order.carry;
    onchange({ ...order, carry: selected.includes(id) ? selected.filter(team => team !== id) : [...selected, id] });
  }
</script>

<section bind:this={sheet} tabindex="-1" data-order-sheet data-ping-fallback="hud:orders" class:offer={!!offer} class:spread class:goggles class:flight class:travelPayment class:routes={destinations && plan.kind === "cities" && !aiming}
  class:temporary={!!temporary} class:contacts
  class:left={(left && !spread) || placement === "left"} class:center={placement === "center"}
  aria-label={offer ? heading : "Choose an order"} {@attach feedback("OrderSheet", () => ({ title: order.label, count: order.choices.length }))}>
  <PaperSheet {palette} seed={9} stock="security" tilt={-0.6} elevated>
    <div class="slip" class:recovery={roomChoice === "pearl-archives" || roomChoice === "pearl-directors-office"}>
      <header>
        <h2>{heading}</h2>
        {#if !flight}<button type="button" onclick={oncancel} aria-label="Cancel order">×</button>{/if}
      </header>
      {#if offer}
        <div class="terms">
          <div class="portrait"><CastPortrait pose={offer.pose!} name={offer.actor.name} /></div>
          <blockquote>“{offer.line.text}”</blockquote>
        </div>
      {/if}
      {#if offer || contacts}
        <p id={promptId} class="agreement">
          <strong>{contacts ? "Cross out one contact permanently." : "The decision is permanent."}</strong>
          {mode === "solo" ? "Confirm once for the table." : "Everyone must agree. Each player votes once and can withdraw until all votes match."}
        </p>
      {:else if temporary}
        <p id={promptId} class="rule">
          <InlineSymbol id={temporary.affiliation} /> <strong>{temporary.label}</strong> · {temporary.cover}
        </p>
      {/if}
      {#if goggles || discarding}
        <p class="rule">{view.decisionOwner ? nameOf(view, view.decisionOwner) + " chooses" : "Shared decision"}</p>
      {/if}
      {#if first.type === "DECIDE" && first.answer.t === "choose-liability"}
        <p class="rule">{liabilityTarget(view)}</p>
      {/if}
      {#if issued && action && plan.kind !== "single"}
        <p class="rule"><RulesCopy help rich text={actionDescription(view, action)} /></p>
      {/if}
      {#if order.sabikReply}
        {@render confirm(order.sabikReply)}
      {:else if plan.kind === "single"}
        {@render confirm(plan.item)}
      {:else if plan.kind === "cards"}
        {@const { item, available, keypad } = plan.match(picked)}
        {@const cards = plan.cards}
        {@const cities = [...cards.keys()]}
        {#if !item && order.choices.length === 1 && !order.choices[0]!.payment?.site}
          {@const option = order.choices[0]!}
          <p>{@render description(option, orderLabel(view, option))}</p>
        {/if}
        {#if item?.passengers?.length}
          <button class="cancel" type="button" onclick={() => onchange({ ...order, picked: [] })}>Change payment</button>
        {:else}
          <p>{plan.prompt}{keypad ? ` · Keypad ${keypad.minimum}+` : ""} · {#key picked.length}<span data-response>{picked.length} selected</span>{/key}</p>
          <CitySpread {cities}
            selected={cities.filter(city => picked.includes(cards.get(city)!))}
            unavailable={new Set(cities.filter(city => !available.has(cards.get(city)!)))}
            onpick={city => onchange(pickCard(order, cards.get(city)!)!)}
          >
            {#snippet marker(id)}
              {#if action === "infiltrate" || action === "unlock-hatchway" || roomChoice === "pearl-directors-office"}<span class="marker">Keypad {pack.cityById[id].keypad}</span>{/if}
            {/snippet}
          </CitySpread>
        {/if}
        {#if item}
          {@render confirm(item)}
        {:else if keypad}
          <p aria-live="polite">{keypad.target} · Keypad {keypad.total}</p>
        {/if}
      {:else if plan.kind === "cities"}
        {@const cities = plan.cities}
        {@const prompt = [plan.prompt, movePrompt].filter(Boolean).join(" · ")}
        {#if aiming}
          <p id={promptId}>
            {#if discard}<strong>Discard {discard}</strong>
            {:else}{prompt || `Choose one of the ${cities.size} marked cities.`}{/if}
          </p>
          <button class="choice" type="button" aria-describedby={promptId} onclick={() => list = true}>List destinations</button>
        {:else}
          {#if discard}<strong>Discard {discard}</strong>{/if}
          {#if prompt}<p>{prompt}</p>{/if}
          <CitySpread cities={[...cities.keys()]} {destinations} {teamDestinations} blockedOnArrival={id => !!cities.get(id)![0]!.blockedOnArrival}
            hint={id => movePrompt ? driveTeamHint(view, cities.get(id)![0]!) : routeHint(view, id, cities.get(id)!)}
            onpick={(id) => onchoose(pack.cityById[id].name, cities.get(id)!)}>
            {#snippet marker(id)}
              {@const item = cities.get(id)![0]!}
              {@const command = item.command}
              {#if roomChoice === "pearl-archives"}
                <span class="marker">Keypad {pack.cityById[id].keypad}</span>
              {:else if command.type === "DECIDE" && command.answer.t === "remove-safehouse" && view.game?.cities[id].permanentSafehouse}
                <span class="marker">Returns next setup</span>
              {/if}
            {/snippet}
          </CitySpread>
        {/if}
      {:else}
        {#if order.choices[0]?.moveCheckpoint && order.choices.length === 1}
          <p>{orderLabel(view, order.choices[0]!)} · Choose a checkpoint to move.</p>
        {/if}
        <div class="choices">
          {#each plan.groups as group (group.choices[0]!.key)}
            {@const item = group.choices[0]!}
            {@const gear = asset(item)}
            {@const contact = item.command.type === "DECIDE" && contactChoice(view, item.command.answer)}
            {@const hint = promptId + item.key}
            {#snippet pick()}
              <button class="choice" type="button" data-ping={`choice:${item.key}`} aria-describedby={contact ? `${promptId} ${hint}` : offer || temporary ? promptId : undefined} onclick={() => offer
                ? onchange({ ...order, previous: order, sabikReply: group.choices[0]! })
                : onchoose(group.choices.length === 1 && !group.choices[0]!.payment?.site ? order.label : group.label, group.choices)}>
                {#if contact}
                  <strong>{contact.title}</strong>
                  <span class="identity">{contact.owner}</span>
                  <span hidden id={hint}>{contact.ability}</span>
                {:else if group.choices.length > 1}
                  {group.label}
                {:else}
                  {@render description(item, order.choices[0]?.moveCheckpoint && order.choices.length === 1 ? group.label : orderLabel(view, item))}
                {/if}
              </button>
            {/snippet}
            {#if contact}
              <InspectSlip {palette} headline={contact.title} placement="left" compact trigger={pick}><RulesCopy text={contact.ability} /></InspectSlip>
            {:else if gear}
              <InspectSlip {palette} headline={gear.name} compact trigger={pick}><RulesCopy text={gear.text} /></InspectSlip>
            {:else}
              {@render pick()}
            {/if}
          {/each}
        </div>
      {/if}
      {#if order.decline}
        {@const decline = order.decline}
        <button class="choice decline" type="button" data-decision data-ping="order:decline" onclick={() => onchoose(order.label, [decline])}>{decline.label}</button>
      {/if}
      <footer>
        {#if order.previous}
          {@const previous = order.previous}
          <button class="cancel" type="button" onclick={() => onchange(previous)}>← Back</button>
        {/if}
        <button class="cancel" type="button" onclick={oncancel}>Cancel</button>
      </footer>
    </div>
  </PaperSheet>
</section>

{#snippet description(item: OptionItem, label: string)}
  {@const identity = changingIdentity(view, item.command)}
  {@const answer = item.command.type === "DECIDE" && item.command.answer}
  {@const candidate = answer && gogglesCandidate(view, answer)}
  {#if candidate}
    {@const { holder, alias, cover } = candidate}
    <strong><InlineSymbol id={alias.affiliation} labeled /> {alias.name}</strong>
    <span class="identity">{holder} · Cover {cover}</span>
    <span class="identity">Asset slots · {alias.assets.length} used · {ASSET_SLOTS - alias.assets.length} free</span>
  {:else if answer && (answer.t === "hand-limit" || answer.t === "discard-card")}
    {@const card = view.game!.players[view.decisionOwner!].hand.find(entry => entry.id === answer.card)!.card}
    {#if card.kind === "city"}<InlineSymbol id={pack.cityById[card.city].affiliation} labeled /> {/if}{label}
  {:else if item.command.type === "DECIDE" && item.command.answer.t === "pick-temp-alias"}
    {@const role = temporaryCard(item.command.answer.occupation)}
    <strong>{role.name}</strong>
    <span class="identity"><RulesCopy text={role.ability} /></span>
  {:else if item.command.type === "ACTION" && item.command.action.a === "commercial-flight"}
    {@const city = destination(view, item.command)!}
    <strong><InlineSymbol id={pack.cityById[city].affiliation} /> {cityContext(city)}</strong>
    <span class="identity">{label}</span>
  {:else if identity}
    <strong><InlineSymbol id={identity.alias.affiliation} /> {[label, identity.occupationStatus].filter(Boolean).join(" · ")}</strong>
    <span class="identity">{identity.specialty ? identity.specialty.name + " · " : ""}Cover {identity.cover}</span>
    {#if identity.handChange}<strong class="identity">{identity.handChange}</strong>{/if}
    {#if identity.assets.length}<span class="identity">{identity.assets.join(" / ")}</span>{/if}
    {#if identity.liabilities.length}<strong class="identity">{identity.liabilities.length === 1 ? "Liability" : "Liabilities"} · {identity.liabilities.join(" / ")}</strong>{/if}
  {:else}
    {label}
  {/if}
{/snippet}

{#snippet confirm(item: OptionItem)}
  {@const gear = asset(item)}
  {@const selected = withPassengers(item, order.carry)}
  {@const contact = item.command.type === "DECIDE" && contactChoice(view, item.command.answer)}
  {#if contact}
    <div tabindex="-1" data-reply data-response aria-describedby={promptId}>
      <strong>{contact.title}</strong>
      <span class="identity" id={promptId + "-owner"}>{contact.owner}</span>
      <RulesCopy text={contact.ability} />
    </div>
  {:else if offer}
    <p tabindex="-1" data-reply data-response aria-describedby={promptId}>Your choice · <strong>{orderLabel(view, item)}</strong></p>
  {:else}
    <p>{@render description(item, orderLabel(view, item))}</p>
  {/if}
  {@const preview = item.command.type === "END_ACTIONS" ? endMopUp(view) : !item.removesPursuit && driveTeamHint(view, item)}
  {#if preview}<p>{preview}</p>{/if}
  {#if destinations}
    {@const to = destination(view, item.command)!}
    {@const state = destinations[to]}
    {@const arrival = actionArrival(view, item, to)!}
    <p class="counts">
      <span><InlineSymbol id="agent" /> {agentLabel(state)}</span>
      <span><InlineSymbol id="surveillance" /> {surveillanceLabel(state)}</span>
      {#if state.diseaseCubes}<span><InlineSymbol id="medusa" /> {cubeLabel(state)}</span>{/if}
      {#if state.contaminated}<span><InlineSymbol id="contaminated" /> Contaminated</span>{/if}
      {#if atAgentLimit(state)}<strong>{incidentWarning}</strong>{/if}
      {#if atCubeLimit(state)}<strong>{outbreakWarning}</strong>{/if}
    </p>
    {#if arrival.symptomsReturned}
      <p>Return {arrival.symptomsReturned} {arrival.symptomsReturned === 1 ? "Symptom" : "Symptoms"} on arrival.</p>
    {:else if arrival.requested}
      <p>Gain {arrival.symptomsGained} {arrival.symptomsGained === 1 ? "Symptom" : "Symptoms"} on arrival.
        {#if arrival.symptomsGained < arrival.requested}Symptom supply exhausted · short {arrival.requested - arrival.symptomsGained}.{/if}
      </p>
    {/if}
  {/if}
  {#if item.blockedOnArrival}
    <p data-response role="status"><strong>{nameOf(view, item.blockedOnArrival.seat)}</strong> · {item.blockedOnArrival.reason}</p>
  {/if}
  {#if gear}<RulesCopy help text={gear.text} />{/if}
  {#if item.passengers?.length}
    {@const to = destination(view, item.command)!}
    <fieldset>
      <legend>Carry teams · {order.carry.length} of {item.passengers.length}</legend>
      <div class="passengers" data-preview>
        {#each item.passengers as id (id)}
          {@const team = view.game!.teams.find(t => t.id === id)!}
          <button class="choice" type="button" data-ping={`team:${id}`} aria-pressed={order.carry.includes(id)} onclick={() => carry(id)}>
            <InlineSymbol id={`van-${team.affiliation}`} /><span>{teamLabel(id)}<br />{isTeamActive(team, to) ? "Active" : "Inactive"}</span>
            {#if order.carry.includes(id)}<span aria-hidden="true">✓</span>{/if}
          </button>
        {/each}
      </div>
    </fieldset>
    {#if selected.removesPursuit && item.passengerPursuit}
      <p data-response role="status">{item.passengerPursuit.text}</p>
    {:else if order.carry.length}
      <p role="status">{teamArrival(view, to, order.carry, item.agentsRemovedOnArrival)}</p>
    {/if}
  {/if}
  <button type="button" data-response class="commit" data-ping="order:confirm"
    aria-describedby={contact ? `${promptId} ${promptId}-owner` : offer || temporary ? promptId : undefined}
    onclick={() => oncommit(selected.command)}>
    {#if offer}Confirm · {orderLabel(view, item)}
    {:else if contact}{mode === "solo" ? "Cross out" : "Vote to cross out"} {contact.title}
    {:else}{verb(item.command)}{/if} →
  </button>
{/snippet}

<style>
  section { position: absolute; right: 17rem; top: 6rem; width: 15.75rem; z-index: var(--z-pick); }
  section.offer { width: 36rem; }
  section.contacts { width: 28rem; }
  section.contacts.spread { width: min(56rem, 100% - 19rem); top: 6rem; }
  .contacts .slip { overflow-wrap: anywhere; }
  .contacts .choices { padding: var(--space-1); }
  .contacts.spread .choices { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .contacts .choice { height: 100%; }
  .contacts :focus-visible, .temporary :focus-visible, .offer :focus-visible { outline-color: var(--ink-paper); }
  .terms { display: grid; grid-template-columns: 10rem 1fr; gap: var(--space-3); align-items: center; }
  .portrait { height: 12rem; align-self: end; }
  blockquote { font-size: var(--font-size-body); line-height: 1.4; }
  .agreement { border-top: 1px solid var(--border-paper); padding-top: var(--space-2); line-height: 1.35; }
  .agreement strong { display: block; }
  .offer .choices { grid-template-columns: repeat(2, 1fr); gap: var(--space-3); }
  .offer .choice { text-align: center; }
  section.left { right: auto; left: 1.25rem; top: 11rem; }
  section.travelPayment, section.temporary { width: 26rem; }
  .travelPayment .slip { gap: var(--space-1); }
  section.center, section.flight { right: auto; left: calc(50% - 8rem); translate: -50%; }
  section.flight { top: 5.65rem; width: max-content; z-index: var(--z-dock); }
  .flight .slip { display: flex; align-items: center; padding: var(--space-1) var(--space-3); }
  .flight header { border: 0; padding: 0; }
  .flight h2 { font-size: var(--font-size-sheet-title); }
  .flight .choice { width: auto; }
  .flight footer { gap: var(--space-3); }
  section.spread { right: 17rem; top: 9rem; width: calc(100% - 19rem); }
  section { animation: open-order var(--duration-fast) var(--ease-mechanical); }
  @keyframes open-order { from { opacity: 0; transform: translate(0.75rem,-1rem) rotate(2deg); } }
  @media (prefers-reduced-motion: reduce) { section { animation: none; } }
  .slip { display: grid; gap: var(--space-3); padding: var(--space-3); }
  .slip.recovery { --city-width: 13rem; }
  .routes .slip { gap: var(--space-1); }
  .spread.routes .slip { --city-width: 11.25rem; grid-template-columns: auto auto 1fr auto; align-items: center; column-gap: var(--space-4); }
  .spread.routes header { display: contents; }
  .spread.routes header button { grid-row: 1; grid-column: -2; }
  .spread.routes footer, .spread.routes .decline { grid-column: 1 / -1; }
  header { display: flex; justify-content: space-between; gap: var(--space-2); border-bottom: 1px solid var(--border-paper); align-items: center; }
  h2 { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; font-weight: 700; line-height: 1.1; }
  button { cursor: pointer; }
  header button { font-size: var(--font-size-overlay-title); }
  .rule { font-size: var(--font-size-label); line-height: 1.3; }
  .counts { display: flex; flex-wrap: wrap; column-gap: var(--space-2); font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .counts span { white-space: nowrap; }
  .counts strong { display: block; color: var(--signal-espionage-deep); }
  .marker { font-variant-numeric: tabular-nums; margin-left: auto; text-align: right; font-size: var(--font-size-label); font-weight: 600; }
  .identity { display: block; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; margin-top: var(--space-1); }
  .choices { display: grid; gap: var(--space-1); }
  .spread .choices { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  section.goggles:not(.spread) { width: 30rem; }
  .goggles .choices { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .goggles.spread .choices { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .goggles .slip { overflow-wrap: anywhere; }
  .choices :global(.inspect-anchor), .choice { width: 100%; }
  .choice, .commit { padding: var(--space-2); background: var(--surface-manila); font-weight: 500; text-align: left; line-height: 1.25; }
  .commit { background: var(--ink-stamp-allied); color: var(--ink-primary); text-align: center; }
  .choice:hover, .commit:hover { color: var(--signal-attention); background: var(--ink-paper); }
  footer { display: flex; justify-content: center; gap: var(--space-6); }
  fieldset { min-width: 0; border-top: 1px solid var(--border-paper); }
  legend { font-size: var(--font-size-label); }
  .passengers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-1); }
  .passengers .choice { display: flex; align-items: center; gap: var(--space-1); font-size: var(--font-size-label); padding: var(--space-1); }
  .passengers .choice[aria-pressed="true"] { color: var(--ink-primary); background: var(--surface-desk); }
  .cancel { text-decoration: underline; font-size: var(--font-size-label); justify-self: center; }
</style>
