<script lang="ts" module>
  let preview = $state<string>();
  let lastStack = $state<string>();
</script>

<script lang="ts">
  import { getKeypads } from "#lib/cards/editions.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { AFFILIATIONS, pack, type CityId, type Affiliation, type PlayerView, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack, type Snippet } from "svelte";
  import { actor, liveMotion } from "#lib/motion/layout.svelte.ts";
  import { cityCardContext } from "#lib/board/cityInfo.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { playerCard, sortHand, temporaryCard, type Card } from "#lib/cards/catalog.ts";
  import { NO_MARKS } from "#lib/cards/cityCard.ts";
  import type { CardStock } from "#lib/cards/print.ts";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { prefersReducedMotion } from "svelte/motion";
  import { scale } from "svelte/transition";
  import { anchoredTopLayer, hasActiveTopLayer, holdToInspect } from "@stefan.inc/boardgame-engine/browser";
  import PassportBook from "#lib/passports/PassportBook.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { turnActions } from "./history.ts";
  import { cardOrders } from "./orderPlan.ts";
  import { nameOf, orderName } from "./orders.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { view, seat, cards, stock, motion, small = false, choosing = false, passive = false, targeted = false, spreadUp = false, position = 0, handPick, selected = [], actions, onportrait, oncard, onseathover, oncardhover }: {
    view: PlayerView;
    cards?: NonNullable<PlayerView["game"]>["players"][SeatId]["hand"];
    seat: SeatId;
    stock: CardStock;
    motion?: {
      held: boolean;
      arriving?: string;
      queued: readonly string[];
      passing: readonly { id: string; print: Card; lifted: boolean }[];
    };
    small?: boolean;
    choosing?: boolean;
    passive?: boolean;
    targeted?: boolean;
    spreadUp?: boolean;
    position?: number;
    handPick?: ReadonlySet<string>;
    selected?: readonly string[];
    actions?: Snippet<[string, SeatId]>;
    onseathover?: (seat: SeatId, active: boolean) => void;
    oncardhover?: (city: CityId, active: boolean) => void;
    onportrait: (id: SeatId) => void;
    oncard: (card: Card, id: string, owner: SeatId, inspect?: boolean) => void;
  } = $props();
  const handId = $props.id();
  const guide = getGuide();
  const keypads = getKeypads();

  let handRoot: HTMLElement;

  const game = $derived(view.game!);
  const owner = $derived(game.players[seat]);
  const location = $derived(pack.cityById[owner.location]);
  const color = $derived(passportForSeat(view, seat));
  const operative = $derived(agentRoster[color]);
  const active = $derived(game.active === seat);
  const remaining = $derived(active && view.phase === "playing.actions" ? game.actionsLeft : null);
  const last = $derived(turnActions(view, seat).at(-1));
  const actionLabel = $derived(last && orderName(last.action));
  const name = $derived(nameOf(view, seat));
  const turn = $derived((game.seats.indexOf(seat) - game.seats.indexOf(game.active) + game.seats.length) % game.seats.length);
  const duty = $derived(view.phase.startsWith("playing.") && !game.outcome
    ? ["On duty", "Next", "3rd", "4th"][turn] : null);
  const passport = $derived(view.campaign.passports[color]);
  const issued = $derived(AFFILIATIONS.filter(id => passport.aliases[id].created));
  const temporary = $derived(owner.tempAlias && temporaryCard(owner.tempAlias));
  const alias = $derived.by(() => {
    if (temporary) return temporary;
    if (!owner.activeAlias || owner.needsTempAlias) return;
    const current = passport.aliases[owner.activeAlias];
    return current.created && current.name.trim() ? current : undefined;
  });
  const title = $derived(alias?.name ?? name);
  let chosen = $state<Affiliation | "temporary">();
  const activeTab = $derived.by((): Affiliation | "temporary" | undefined => {
    if (chosen === "temporary" && temporary) return "temporary";
    if (chosen && chosen !== "temporary" && issued.includes(chosen)) return chosen;
    if (owner.activeAlias && issued.includes(owner.activeAlias)) return owner.activeAlias;
    if (temporary) return "temporary";
    return issued[0];
  });
  const booklet = $derived(activeTab && activeTab !== "temporary" ? activeTab : undefined);
  const showTabs = $derived(issued.length + (temporary ? 1 : 0) > 1);
  const status = $derived(owner.needsTempAlias || (owner.activeAlias && passport.aliases[owner.activeAlias].burned)
    ? "Burned" : null);
  const recentAction = $derived(alias && !status && active ? actionLabel : null);
  const role = $derived(status ?? (temporary ? null : operative.trade));
  const discarding = $derived((game.pendingTop?.t === "hand-limit" || game.pendingTop?.t === "discard-card")
    && game.pendingTop.seat === seat);
  const hand = $derived(sortHand(cards ?? owner.hand).map(({ id, card }) => {
    const city = card.kind === "city" ? card.city : null;
    const order = selected.indexOf(id);
    return {
      id, card: playerCard(card), marks: {
        ...NO_MARKS,
        locked: discarding && card.kind === "symptom",
        here: city === owner.location ? color : null,
        ruledOut: !!city && game.objectives.some((o) => o.status === "active" && o.eliminatedCities.includes(city)),
        target: !!city && game.objectives.some((o) => o.revealedTargetCity === city),
        counted: order >= 0 ? { place: order + 1, of: selected.length } : null,
      },
    };
  }));

  const campaign = liveMotion();
  const row = $derived.by(() => {
    const ids = hand.map(item => item.id).filter(id => !motion?.queued.includes(id));
    for (const move of motion?.passing ?? []) if (!ids.includes(move.id)) ids.push(move.id);
    return ids;
  });
  let layout = $state.raw<{ seat: SeatId; ids: string[]; moving: boolean }>();
  $effect.pre(() => {
    const previous = untrack(() => layout);
    const held = !!motion?.held;
    if (previous?.moving) campaign?.prepare();
    layout = { seat, ids: held && previous?.seat === seat ? previous.ids : row, moving: !!motion };
  });

  // Leave measured departures in place. A simultaneous trade
  // shares the last occupied run of slots or lands beside a completely outgoing hand.
  const fanPlan = $derived.by(() => {
    const ids = layout?.ids ?? row;
    const extra = row.filter(id => !ids.includes(id));
    const occupied = ids.map(id => row.includes(id));
    const end = occupied.lastIndexOf(true) + 1;
    const start = occupied.slice(0, end).lastIndexOf(false) + 1;
    const separate = !end && extra.length > 0;
    const share = end ? (end - start) / (end - start + extra.length) : 1;
    const order = separate ? extra : [...ids.slice(0, end), ...extra, ...ids.slice(end)];
    const count = separate ? extra.length : ids.length;
    const mixed = hand.some(item => row.includes(item.id) && "effect" in item.card.face);
    const slots = order.map((id, i) => {
      const item = row.includes(id) ? hand.find(item => item.id === id) : undefined;
      const portion = i >= start && i < end + extra.length ? share : 1;
      return {
        id, item, share: portion,
        passing: motion?.passing.find(move => move.id === id),
        stackable: mixed && portion === 1 && i < order.length - 1 && item?.card.face.kind === "city" && !item.marks.counted,
      };
    });
    const overlap = slots.filter(slot => slot.stackable).length;
    return { count, slots, separate, overlap };
  });

  const groups = $derived(AFFILIATIONS.filter(id => owner.assembly.cards[id].length));
  const tokens = $derived(view.campaign.rules.includes("E")
    ? `${owner.actionTokens} Action token${owner.actionTokens === 1 ? "" : "s"}` : null);
  const description = $derived([
    alias && `${stock.palette.affiliation[alias.affiliation].label} alias`,
    small && `In ${location.name}`,
    ...groups.map(id => `${owner.assembly.cards[id].length} ${stock.palette.affiliation[id].label} City cards`),
    remaining !== null && `${remaining} ${remaining === 1 ? "action" : "actions"} left`, recentAction,
    tokens, duty && (active ? duty : `${duty} in turn order`),
    `${owner.hand.length} of ${owner.handLimit} cards`,
    status ? `${status} alias` : temporary ? `Temporary alias · ${operative.trade}` : operative.trade,
  ].filter(Boolean).join(". "));

  const browsing = $derived(small && hand.length > 0 && (lastStack === handId || hand.some(item => handPick?.has(item.id))));
  let dismissed = $state<string>();
  let held = $state<string>();
  let litCard = $state<CityId | null>(null);
  let litSeat = false;

  function enterCard(city: CityId) {
    if (small && !browsing) return;
    if (litCard && litCard !== city) oncardhover?.(litCard, false);
    litCard = city;
    oncardhover?.(city, true);
  }

  function leaveCard(city: CityId) {
    if (litCard !== city) return;
    litCard = null;
    oncardhover?.(city, false);
  }

  function previewCard(id: string, card: Card) {
    if (small && !browsing) {
      lastStack = handId;
    } else if (card.face.kind === "city" && !choosing) {
      held = id;
      dismissed = undefined;
      enterCard(card.face.city);
    } else {
      oncard(card, id, seat, true);
    }
  }

  function clearHeld() {
    if (!held) return;
    held = undefined;
    if (litCard) leaveCard(litCard);
  }

  $effect(() => {
    if (!held) return;
    if (choosing || !row.includes(held) || (small && !browsing)) return clearHeld();
    const outside = (event: PointerEvent) => {
      if (event.type === "pointermove" && event.pointerType === "touch") return;
      if (!(event.target instanceof Element && handRoot.contains(event.target) && event.target.closest(".inspecting"))) clearHeld();
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("pointermove", outside, true);
    window.addEventListener("click", clearHeld);
    window.addEventListener("blur", clearHeld);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("pointermove", outside, true);
      window.removeEventListener("click", clearHeld);
      window.removeEventListener("blur", clearHeld);
    };
  });

  function enterSeat() {
    if (litSeat) return;
    litSeat = true;
    onseathover?.(seat, true);
  }

  function leaveSeat() {
    if (!litSeat) return;
    litSeat = false;
    onseathover?.(seat, false);
  }

  $effect(() => {
    const activeCity = litCard;
    if (!activeCity) return;
    const stillVisible = (!small || browsing) &&
      hand.some(item => item.card.face.kind === "city" && item.card.face.city === activeCity);
    if (!stillVisible) {
      litCard = null;
      oncardhover?.(activeCity, false);
    }
  });

  onDestroy(() => {
    if (litCard) {
      oncardhover?.(litCard, false);
      litCard = null;
    }
    leaveSeat();
  });

  $effect(() => {
    if (!dismissed || !actions) return;
    const onMove = (event: PointerEvent) => {
      if (!event.movementX && !event.movementY) return;
      if (!(event.target instanceof Element && handRoot.contains(event.target) && event.target.closest(".held-card.dismissed"))) {
        dismissed = undefined;
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  });

  function dismissActions(event: KeyboardEvent) {
    if (!actions || event.key !== "Escape" || event.defaultPrevented || handRoot.closest("[inert]")) return;
    const menu = Array.from(handRoot.querySelectorAll<HTMLElement>(".card-actions")).find(node => node.offsetHeight);
    const card = menu?.previousElementSibling;
    if (!(card instanceof HTMLElement)) return;
    event.preventDefault();
    clearHeld();
    dismissed = card.dataset.handCard;
  }

  let departureY: number | undefined;
  const towardFan = (y: number) => spreadUp ? -y : y;

  let person: HTMLButtonElement;
  let slot: HTMLElement;
  const expanded = $derived(preview === handId);
  let closing: ReturnType<typeof setTimeout> | undefined;
  let pointerInside = false;

  function inspect() {
    clearTimeout(closing);
    if (choosing || targeted || document.querySelector("[data-turn-intro]")) return false;
    lastStack = undefined;
    if (!expanded) chosen = undefined;
    preview = handId;
    return true;
  }

  function dismiss(resetPointer = false) {
    clearTimeout(closing);
    if (resetPointer) pointerInside = false;
    if (preview === handId) preview = undefined;
  }

  onDestroy(() => dismiss(true));

  function leaveProfile(event: PointerEvent | FocusEvent) {
    if (event instanceof PointerEvent && event.pointerType === "touch") return;
    if (event.relatedTarget instanceof Node && slot.contains(event.relatedTarget)) return;
    if (event.type === "pointerleave") pointerInside = false;
    else if (!event.relatedTarget && slot.matches(":hover")) return;
    clearTimeout(closing);
    if (expanded) closing = setTimeout(() => dismiss(), 220);
  }

  function followProfile(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    clearTimeout(closing);
    // Removing a cover can fire pointerenter without pointer movement.
    if (!pointerInside && inspect()) pointerInside = true;
  }

  function activate() {
    person.focus({ preventScroll: true });
    if (!targeted && !issued.length) {
      inspect();
      return;
    }
    dismiss(true);
    onportrait(seat);
  }

  $effect(() => {
    if (!expanded) return;
    if (choosing || targeted || slot.closest("[inert]")) return dismiss(true);
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || hasActiveTopLayer()) return;
      event.preventDefault();
      event.stopPropagation();
      if (slot.contains(document.activeElement)) person.focus({ preventScroll: true });
      dismiss(!person.matches(":hover"));
    }
    const onBlur = () => dismiss(true);
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !slot.contains(event.target)) dismiss(true);
    };
    const observer = new MutationObserver(() => {
      if (slot.closest("[inert]") || document.querySelector("[data-turn-intro]")) dismiss(true);
    });
    for (let el = slot.parentElement; el; el = el.parentElement) {
      observer.observe(el, { attributeFilter: ["inert"] });
    }
    const tableHost = slot.closest(".table");
    if (tableHost) observer.observe(tableHost, { childList: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape, true);
      clearTimeout(closing);
    };
  });

  $effect(() => {
    if (choosing) dismiss(true);
  });

  function browse(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    pointerInside = false;
    preview = undefined;
    if (!small) return;
    if (!browsing || event.target === event.currentTarget) {
      const y = towardFan(event.clientY);
      departureY = browsing && departureY !== undefined ? Math.min(departureY, y) : y;
    } else {
      departureY = undefined;
    }
    lastStack = handId;
  }

  function closeStack() {
    if (lastStack === handId) lastStack = undefined;
  }

  function trackStack(cards: HTMLElement) {
    const fan = cards.querySelector<HTMLElement>(".fan")!;
    function leave() {
      closeStack();
      const focus = document.activeElement;
      if (focus instanceof HTMLElement && cards.contains(focus)) focus.blur();
    }
    function followPointer(event: PointerEvent) {
      if (event.target instanceof Node && cards.contains(event.target)) return;
      // Allow diagonal travel to the spread without intercepting clicks on the portraits in between.
      if (event.type === "pointermove" && departureY !== undefined && towardFan(event.clientY) > departureY) {
        const row = fan.getBoundingClientRect();
        const between = spreadUp ? event.clientY > row.bottom : event.clientY < row.top;
        if (between && event.clientX >= row.left && event.clientX <= row.right) return;
      }
      leave();
    }
    $effect(() => {
      if (!browsing) return;
      const controller = new AbortController();
      const options = { signal: controller.signal, capture: true };
      window.addEventListener("pointermove", followPointer, options);
      window.addEventListener("pointerdown", followPointer, options);
      document.documentElement.addEventListener("pointerleave", event => {
        if (event.pointerType !== "touch") leave();
      }, { signal: controller.signal });
      window.addEventListener("blur", leave, { signal: controller.signal });
      return () => controller.abort();
    });
    return closeStack;
  }
</script>

<svelte:window onkeydown={dismissActions} />

<section bind:this={handRoot}
  class:small class:spreadUp class:active class:browsing data-seat={seat}
  data-ping-fallback={`seat:${seat}`}
  style:anchor-name={`--${handId}-hand`}
  style:--color={stock.palette.seat[color].color}
  style:--count={Math.max(1, fanPlan.count)}
  style:--overlap={fanPlan.overlap}
  style:--anchor={`${Math.max(15, position * 50)}%`}
  aria-label={`${name}'s hand`}
  {@attach feedback("PlayerHand", () => ({ seat, small, color, count: owner.hand.length }))}
>
  <span hidden id={handId}>{description}</span>
  <div class="profile-slot" bind:this={slot} data-ping={`seat:${seat}`}
    onpointerleave={leaveProfile} onpointercancel={() => dismiss(true)} onpointermove={followProfile}
    onfocusout={leaveProfile} onfocusin={() => clearTimeout(closing)}>
    <button bind:this={person} class="person" class:targeted type="button" {@attach !small ? guide?.mark("passport") : undefined}
      {@attach holdToInspect(inspect)}
      onpointerenter={enterSeat} onpointerleave={leaveSeat} onpointercancel={leaveSeat}
      onfocus={event => { if (event.currentTarget.matches(":focus-visible")) enterSeat(); }} onblur={leaveSeat}
      onclick={activate} aria-expanded={expanded} aria-controls={expanded ? handId + "-profile" : undefined}
      aria-label={`${targeted ? "Choose" : "Inspect"} ${alias ? `${title} (${name})` : name}`} aria-describedby={handId}>
      {#if targeted && !passive}<Beacon shape="box" preset="nextAction" />{/if}
      <span class="portrait">
        <AgentPortrait label={name} palette={stock.palette} seat={color} transparent fill />
        {#if tokens}
          <span class="coins" class:empty={!owner.actionTokens} aria-hidden="true">
            <InlineSymbol id="action-token" />{#key owner.actionTokens}<span data-ink>{owner.actionTokens}</span>{/key}
          </span>
        {/if}
      </span>
      <span class="identity">
        <strong class:long={title.length > 10}>
          {#if alias}<InlineSymbol id={alias.affiliation} />{/if}
          <span>{title}</span>
        </strong>
        {#if recentAction && last}
          {#key last.seq}<span class="role" data-ink>{recentAction}</span>{/key}
        {:else if role}
          <span class="role">{role}</span>
        {/if}
        <span class="count">
          {#if small}
            <span class="where"><CityBadge city={location.id} size="sm" />{location.name}</span>
          {/if}
          <span class="numbers">
            {#if duty}{#key duty}<b data-ink class:next={turn === 1}>{duty}</b>{/key}{/if}
            {#key owner.hand.length}
              <span data-ink class:over={owner.hand.length > owner.handLimit}>
                <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M6 16 2 5l8-3 1 3" /><rect x="8" y="5" width="10" height="13" rx="1.5" />
                </svg>{owner.hand.length}
              </span>
            {/key}
          </span>
        </span>
        {#if groups.length}
          <span class="groups" aria-hidden="true">
            {#each groups as id (id)}
              <span><InlineSymbol {id} size={small ? "sm" : "inline"} />{owner.assembly.cards[id].length}</span>
            {/each}
          </span>
        {/if}
      </span>
    </button>
    {#if expanded}
      <div class="preview" id={handId + "-profile"} class:up={!small || spreadUp}
        {@attach anchoredTopLayer(() => person, { placement: !small || spreadUp ? "top" : "bottom", align: "center", gap: 0 })}>
        <div class="sheet" in:scale={{ start: 0.94, duration: prefersReducedMotion.current ? 0 : 150 }}>
          {#if showTabs}
            <div class="tabs">
              {#each issued as id (id)}
                <button type="button" aria-pressed={activeTab === id} data-ping={`passport:${color}:${id}`} onclick={() => chosen = id}>
                  <InlineSymbol {id} />{stock.palette.affiliation[id].label}
                </button>
              {/each}
              {#if temporary}
                <button type="button" aria-pressed={activeTab === "temporary"} data-ping={`temp-alias:${owner.tempAlias}`} onclick={() => chosen = "temporary"}>
                  <InlineSymbol id={temporary.affiliation} />Temporary · {temporary.name}
                </button>
              {/if}
            </div>
          {/if}
          {#if booklet}
            {#key booklet}
              <div class="booklet" data-ping-fallback={`passport:${color}:${booklet}`} data-ping={showTabs ? undefined : `passport:${color}:${booklet}`}>
                <PassportBook palette={stock.palette} {color} wardrobe={view.campaign.wardrobe} alias={passport.aliases[booklet]}
                  infections={passport.chronicInfections} used={active ? owner.usedThisTurn : []} />
              </div>
            {/key}
          {:else if temporary}
            <div class="temporary" data-ping-fallback={showTabs ? `temp-alias:${owner.tempAlias}` : undefined} data-ping={showTabs ? undefined : `temp-alias:${owner.tempAlias}`}>
              <PlayingCard {stock} card={temporary.card} />
              <div>
                <strong><InlineSymbol id={temporary.affiliation} /> {temporary.name}</strong>
                <p><RulesCopy help text={temporary.ability} /></p>
                <p><InlineSymbol id="cover" /> <RulesCopy help text={temporary.cover} /></p>
              </div>
            </div>
          {:else}
            <div class="tabs">No passport issued</div>
          {/if}
        </div>
      </div>
    {/if}
  </div>
  {#if fanPlan.slots.length}
    <div class="cards" style:anchor-name={browsing ? `--${handId}-stack` : undefined} inert={!row.length} {@attach small && row.length ? trackStack : undefined} onpointermove={browse}>
      <div class="fan" style:position-anchor={browsing ? `--${handId}-stack` : undefined} class:holding={!!motion} class:separate={fanPlan.separate}
        data-ping-group={small && !browsing && row.length ? row.map((id) => `card:${id}`).join(" ") : undefined}>
        {#each fanPlan.slots as { id, item, passing, share, stackable }, i (id)}
          {@const d = i - (fanPlan.count - 1) / 2}
          {@const arriving = motion?.arriving === id}
          {@const tilt = Math.max(-5, Math.min(5, d * 2)) + "deg"}
          {@const rise = Math.min(0.25, d * d * 0.025) + "rem"}
          {#if passing}
            <span class="card" data-motion={actor("slot", seat + "/" + id)} data-hand-slot={id}
              class:vacancy={passing.lifted} data-arriving={arriving ? "" : undefined} data-waiting={arriving || passing.lifted ? undefined : id}
              style:--share={share} aria-hidden="true" inert
              style:--tilt={tilt} style:--rise={rise}>
              <PlayingCard {stock} card={passing.print} />
            </span>
          {:else if !item}
            <span class="card vacancy" aria-hidden="true"></span>
          {:else}
            {@const cardCity = item.card.face.kind === "city" ? item.card.face.city : undefined}
            {@const eligible = !passive && handPick?.has(item.id)}
            <div class="held-card" class:dismissed={item.id === dismissed} class:inspecting={held === item.id}>
              <button
                style:anchor-name={actions || active ? `--${handId}-card-${i}` : undefined}
                type="button" class="card" data-motion={actor("slot", seat + "/" + item.id)} data-hand-card={item.id}
                data-ping={!small || browsing ? `card:${item.id}` : undefined}
                class:chosen={selected.includes(item.id)}
                class:stackable
                aria-pressed={handPick ? selected.includes(item.id) : undefined}
                aria-disabled={handPick ? !eligible : undefined}
                data-hand-shared={share < 1 || fanPlan.separate ? "" : undefined} data-arriving={arriving ? "" : undefined} inert={arriving}
                style:--share={share}
                aria-label={`${item.card.title} · ${name}${"effect" in item.card.face ? " · " + item.card.face.effect : ""}`}
                aria-describedby={cardCity ? `${handId}-${i}` : undefined}
                style:--tilt={tilt} style:--rise={rise}
                {@attach holdToInspect(() => previewCard(item.id, item.card))}
                onpointerenter={cardCity ? e => { if (e.pointerType !== "touch") enterCard(cardCity); } : undefined}
                onpointerleave={cardCity ? e => { if (e.pointerType !== "touch") leaveCard(cardCity); } : undefined}
                onpointercancel={cardCity ? () => leaveCard(cardCity) : undefined}
                onfocus={cardCity ? event => { if (event.currentTarget.matches(":focus-visible")) enterCard(cardCity); } : undefined}
                onblur={cardCity ? () => leaveCard(cardCity) : undefined}
                onclick={() => {
                  if (small && !browsing) lastStack = handId;
                  else if (!handPick || eligible) oncard(item.card, item.id, seat);
                }}
              >
                <PlayingCard {stock} card={item.card} thumbnail={small && !browsing} marks={item.marks} />
                {#if handPick && selected.includes(item.id)}
                  <Beacon shape="box" preset="selected" />
                {:else if eligible || discarding && !passive && !choosing && seat === view.viewerSeat && view.decisionOwner === seat && cardOrders(view, item.id).some(o => o.command.type === "DECIDE")}
                  <Beacon shape="box" preset="nextAction" />
                {/if}
                {#if !small || browsing}
                  <span class="loading" aria-hidden="true">{item.card.title}</span>
                {/if}
                {#if item.card.face.kind === "city"}
                  <span hidden id={`${handId}-${i}`}>{cityCardContext(item.card.face.city, keypads())}</span>
                {/if}
              </button>
              {#if actions && (!small || browsing) && !motion && item.card.face.kind === "city"}
                <div class="card-actions" style:position-anchor={`--${handId}-card-${i}`}>
                  {@render actions(item.id, seat)}
                </div>
              {/if}
            </div>
          {/if}
        {/each}
      </div>
    </div>
  {/if}
  {#if active}
    <div class="turn" style:position-anchor={`--${handId}-hand`}
      style:right={!small && fanPlan.slots.length ? `anchor(--${handId}-card-${fanPlan.slots.length - 1} right, anchor(right))` : undefined}>
      <Beacon preset="activePlayer" />
    </div>
  {/if}
</section>

<style>
  section { display: flex; align-items: center; min-width: 0; gap: var(--space-4); isolation: isolate; }
  section.active:not(:has(.cards)) { flex: none; }
  .turn { position: absolute; inset: auto 0 0; pointer-events: none; z-index: 1; }
  @supports (position-anchor: --hand) {
    .turn { left: anchor(left); right: anchor(right); bottom: anchor(bottom); }
  }
  @supports not (position-anchor: --hand) {
    section { position: relative; }
  }
  .person { display: flex; align-items: center; flex: none; text-align: left; position: relative; cursor: pointer; border-bottom: 0.3rem solid var(--color); }
  .person.targeted { background: var(--surface-chrome); border-color: var(--signal-attention); }
  .person.targeted strong::before { content: "→ "; color: var(--signal-attention); }
  .person:hover strong { color: var(--signal-attention); }
  .portrait {
    display: block;
    position: relative;
    align-self: flex-end; width: 8.25rem;
    filter: drop-shadow(0 0.25rem 0.25rem var(--signal-attention-halo));
  }
  .profile-slot, .cards { pointer-events: auto; }
  .profile-slot { position: relative; flex: none; }
  .preview {
    position: fixed; inset: auto; padding: 0; margin: 0; border: none; overflow: visible;
    background: transparent; color: var(--ink-primary); pointer-events: auto;
  }
  .sheet { transform-origin: top center; }
  .up .sheet { transform-origin: bottom center; }
  .booklet { width: min(60rem, 86vw, calc((var(--screen-height) - 19rem) * 96 / 65)); aspect-ratio: 96 / 65; }
  .tabs, .temporary {
    display: flex; align-items: center; gap: var(--space-3); width: fit-content; margin-inline: auto;
    background: var(--surface-chrome); box-shadow: var(--shadow-slip); padding: var(--space-2);
    font-size: var(--font-size-body);
  }
  .tabs button { display: flex; align-items: center; gap: var(--space-1); padding: var(--space-1); cursor: pointer; }
  .tabs button:is(:hover, [aria-pressed="true"]) { color: var(--signal-attention); }
  .temporary { display: grid; grid-template-columns: 14rem 19rem; padding: var(--space-4); }
  .temporary p { margin-top: var(--space-3); }
  .coins {
    display: inline-flex; align-items: center; gap: var(--space-0-5);
    position: absolute; right: var(--space-1); bottom: var(--space-1);
    padding: var(--space-0-5) var(--space-1); border-radius: 1rem;
    background: var(--surface-chrome); color: var(--signal-attention);
    font-size: var(--font-size-body); font-weight: 700; font-variant-numeric: tabular-nums;
  }
  .coins.empty { color: var(--ink-primary); }
  .small .coins { font-size: var(--font-size-label); right: 0; }
  .identity {
    display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-1); line-height: 1.05; width: 10.5rem;
    font-size: var(--font-size-body); text-shadow: var(--shadow-slip);
    padding: var(--space-1) var(--space-2);
  }
  .identity strong { display: flex; gap: var(--space-1); align-items: center; overflow-wrap: anywhere; }
  .identity strong > span:last-child { min-width: 0; }
  strong { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; }
  .role { font-size: var(--font-size-label); }
  .count { display: flex; gap: var(--space-1-5); align-items: center; font-variant-numeric: tabular-nums; font-size: var(--font-size-label); }
  b { font-weight: 500; }
  .active b, b.next { font-weight: 700; }
  .active .person:not(.targeted) { border-color: transparent; }
  .count span { display: inline-flex; align-items: center; gap: var(--space-0-5); }
  .count .numbers { gap: inherit; white-space: nowrap; }
  .count svg { width: 1em; height: 1em; }
  .over { color: var(--signal-attention); font-weight: 700; }
  .groups, .groups span { display: flex; align-items: center; gap: var(--space-1); }
  .groups { font-size: var(--font-size-label); font-weight: 700; font-variant-numeric: tabular-nums; }
  .groups span { gap: var(--space-0-5); }
  .cards { flex: 1; min-width: 0; position: relative; height: var(--table-hand, 10.25rem); }
  .fan {
    display: flex; justify-content: center; align-items: flex-end; gap: var(--space-1);
    position: absolute; width: 100%; bottom: var(--space-1);
  }
  .card {
    flex: var(--share, 1) 1 0; min-width: 0; cursor: pointer; position: relative; container-type: inline-size;
    max-width: calc((var(--card-limit, 7.25rem) + var(--space-1)) * var(--share, 1) - var(--space-1));
    transform-origin: bottom center;
    transform: translateY(calc(var(--rise) + var(--chosen-lift, 0rem))) rotate(calc(var(--tilt) * 0.2));
    transition-property: transform, opacity;
    transition-duration: var(--duration-standard); transition-timing-function: var(--ease-mechanical);
  }
  .small.browsing:not(.spreadUp) .card { transform-origin: top center; }
  .card[aria-disabled="true"]:not(.chosen) { opacity: 0.42; cursor: default; }
  /* Preserve the exposed City edge while giving effects the full card width. */
  section:is(:not(.small), .browsing) .card.stackable {
    /* lint-design:allow-layout-math */
    margin-right: clamp(-5.25rem, (100% + var(--space-1) - var(--count) * 7.5rem) / var(--overlap), 0rem);
  }
  .holding .card { transition: none; }
  .vacancy { visibility: hidden; }
  /* The layout stage must measure a landing before the next arrival changes the fan. */
  .card[data-arriving] > :global(*) { visibility: hidden; }
  .fan.separate { bottom: 100%; }
  .small .fan.separate { top: 100%; bottom: auto; }
  .browsing .fan.separate { top: calc(100% + 6.25rem); }
  .loading {
    position: absolute; inset: 0; display: grid; place-items: center; padding: var(--space-1);
    font-size: var(--font-size-label); color: var(--ink-primary); overflow-wrap: anywhere;
  }
  .card:has(:global(canvas), :global(img)) .loading { display: none; }
  .fan:not(.holding) .card.chosen { --chosen-lift: -0.6rem; }
  .small:not(.spreadUp) .fan:not(.holding) .card.chosen { --chosen-lift: 0.6rem; }
  .held-card { display: contents; }
  .card-actions { display: none; }
  @supports (position-anchor: --card) {
    .card-actions {
      position: absolute; bottom: anchor(top); left: anchor(center); translate: -50% -1.25rem;
      padding-bottom: var(--space-5); margin-bottom: calc(-1 * var(--space-5));
      z-index: var(--z-hover); width: max-content;
    }
    .small.browsing:not(.spreadUp) .card-actions {
      top: anchor(bottom); bottom: auto; translate: -50% 1.25rem;
      padding-bottom: 0; margin-bottom: 0;
      padding-top: var(--space-5); margin-top: calc(-1 * var(--space-5));
    }
    .held-card.inspecting .card-actions { display: block; }
    @media (hover: hover) {
      .held-card:not(.dismissed):hover .card-actions { display: block; }
    }
  }
  .inspecting .card { z-index: var(--z-hover); transform: translateY(-12%) scale(1.35); }
  .small .inspecting .card { transform: translateY(12%) scale(1.35); }
  @media (hover: hover) {
    section:is(:not(.small), .browsing) .fan:not(.holding) .card:is(:hover, :has(+ .card-actions:hover)) {
      z-index: var(--z-hover);
      transform: translateY(calc(var(--chosen-lift, 0rem) - 0.5rem)) scale(1.16);
    }
    section.small.browsing:not(.spreadUp) .fan:not(.holding) .card:is(:hover, :has(+ .card-actions:hover)) {
      transform: translateY(calc(var(--chosen-lift, 0rem) + 0.5rem)) scale(1.16);
    }
  }
  .small { gap: var(--space-1); }
  .browsing { z-index: var(--z-hover); }
  .small .person { border-bottom-width: 0.25rem; }
  .small .portrait { width: 3.25rem; }
  .small .identity {
    grid-template-columns: minmax(0, 1fr); align-items: center; gap: 0;
    width: clamp(12rem, 13.25vw, 13.5rem); line-height: 1; padding: 0 var(--space-1); font-size: var(--font-size-label);
  }
  .small strong { font-size: var(--font-size-body); }
  .small .count { gap: var(--space-1); white-space: nowrap; min-width: 0; }
  .small .where { gap: var(--space-0-5); margin-right: auto; white-space: nowrap; }
  .small .role { font-family: var(--font-display); font-weight: 600; }
  .small .groups, .small .groups span { gap: var(--space-0-5); }
  strong.long { font-size: var(--font-size-body); }
  .small strong.long { font-size: var(--font-size-label); }
  .small .long, .small .long ~ .role { line-height: 0.9; }
  .small .cards { width: 4.5rem; height: 4.125rem; }
  .small:where(:not(.browsing)) .fan {
    align-items: flex-start; gap: 0; padding-inline: var(--space-3-5);
    top: 0; bottom: auto; left: var(--anchor); translate: calc(0% - var(--anchor)) 0;
    width: min(100%, calc(var(--count) * 1.125rem + 1.75rem));
  }
  .small:not(.browsing) .card {
    margin-inline: calc(-1 * var(--space-3-5));
    transform: translateY(var(--rise)) rotate(var(--tilt));
    transition: none;
    /* Only divide the exposed strip. The overlapping edges must keep their full width. */
    flex-basis: calc(2 * var(--space-3-5));
    max-width: none;
  }
  .browsing .fan {
    --width: min(55.75rem, calc(var(--count) * 7.5rem + 3.25rem));
    width: var(--width);
    left: var(--anchor); translate: calc(0% - var(--anchor)) 0;
    top: 100%; bottom: auto; align-items: flex-start;
  }
  .browsing.spreadUp .fan {
    top: auto; bottom: 100%; align-items: flex-end; --entry-shift: 0.5rem;
  }
  @supports (position-anchor: --card) {
    .browsing .cards { position: static; }
    .browsing .fan {
      left: clamp(0rem, calc(anchor(center, 50%) - var(--width) / 2), 100% - var(--width));
      translate: none;
      top: anchor(bottom, 100%);
    }
    .browsing.spreadUp .fan {
      top: auto; bottom: anchor(top, 100%);
    }
    .browsing .fan.separate {
      top: calc(anchor(bottom, 100%) + 6.25rem);
    }
  }
  .browsing .card {
    @media (prefers-reduced-motion: no-preference) {
      animation: spread var(--duration-standard) var(--ease-mechanical);
    }
  }
  @container table (width < 84rem) or (height < 49rem) {
    section { gap: var(--space-1); --card-limit: calc((var(--table-hand) - var(--space-2)) * 5 / 7); }
    .portrait { flex: none; width: clamp(3.5rem, 8cqw, 5.75rem); }
    .identity { width: clamp(8.25rem, 13cqw, 10rem); padding-inline: var(--space-1); }
    .identity strong { display: block; }
    .identity strong > :global(.sym) { margin-right: var(--space-1); vertical-align: middle; }
    strong { font-size: var(--font-size-card-title); }
    .count { flex-wrap: wrap; row-gap: 0; }
    .small { flex: 1 1 0; max-width: 21rem; }
    .small .profile-slot { flex: 1; min-width: 0; }
    .small .person { width: 100%; }
    .small .portrait { width: 2.75rem; }
    .small .identity { flex: 1; min-width: 0; width: auto; }
    .small .where { white-space: normal; }
    .small .count { row-gap: 0; }
    .small .cards { flex: none; width: 2.75rem; height: 3.25rem; }
    .small.browsing { position: static; --card-limit: 6rem; }
    .small.browsing .cards { position: static; }
    .small.browsing .fan {
      --width: min(100% - var(--space-4), var(--count) * 6.25rem);
      left: 50%; translate: -50% 0; top: 100%; bottom: auto;
    }
    section:is(:not(.small), .browsing) .card.stackable { margin-right: 0; }
    .card-actions { left: clamp(7rem, anchor(center, 50%), 100% - 7rem); }
    .booklet { width: min(92cqw, calc((var(--screen-height) - 12rem) * 96 / 65)); }
    .tabs { gap: var(--space-1); flex-wrap: wrap; }
    .tabs button { min-height: var(--touch-target, 0rem); }
    .sheet { max-height: calc(var(--screen-height) - 2rem); overflow-y: auto; /* lint-design:allow-scroll */ }
  }
  @supports not (position-anchor: --card) {
    .inspecting .card-actions { display: block; position: absolute; bottom: 100%; z-index: var(--z-hover); }
    .small .inspecting .card-actions { top: 100%; bottom: auto; }
  }
  @keyframes spread { from { transform: translateY(var(--entry-shift, -0.5rem)) rotate(var(--tilt)); } }
</style>
