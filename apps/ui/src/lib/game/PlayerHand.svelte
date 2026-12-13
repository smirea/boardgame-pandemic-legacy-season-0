<script lang="ts" module>
  let lastStack = $state<string>();
</script>

<script lang="ts">
  import { AFFILIATIONS, pack, type PlayerView, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { tick, untrack, type Snippet } from "svelte";
  import { actor, liveMotion } from "#lib/motion/layout.svelte.ts";
  import { cityCardContext } from "#lib/board/cityInfo.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { playerCard, type Card } from "#lib/cards/catalog.ts";
  import { NO_MARKS } from "#lib/cards/cityCard.ts";
  import type { ChatEntry } from "#lib/session/protocol.ts";
  import type { CardStock } from "#lib/cards/print.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { restoreTrigger } from "./tableFocus.svelte.ts";
  import { prefersReducedMotion } from "svelte/motion";
  import { scale } from "svelte/transition";
  import { claimActiveSlip, releaseActiveSlip } from "#lib/surfaces/portal.ts";
  import OperativeProfile from "./OperativeProfile.svelte";
  import { turnActions } from "./history.ts";
  import { nameOf, orders } from "./orders.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { view, seat, cards, stock, requests, motion, small = false, choosing = false, targeted = false, spreadUp = false, position = 0, selected = [], actions, onportrait, oncard }: {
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
    targeted?: boolean;
    spreadUp?: boolean;
    requests?: ReadonlyMap<string, ChatEntry>;
    position?: number;
    selected?: readonly string[];
    actions?: Snippet<[string, SeatId]>;
    onportrait: (id: SeatId) => void;
    oncard: (card: Card, id: string, owner: SeatId) => void;
  } = $props();
  const handId = $props.id();
  const guide = getGuide();

  let handRoot: HTMLElement;

  const game = $derived(view.game!);
  const owner = $derived(game.players[seat]);
  const color = $derived(passportForSeat(view, seat));
  const operative = $derived(agentRoster[color]);
  const active = $derived(game.active === seat);
  const remaining = $derived(active && view.phase === "playing.actions" ? game.actionsLeft : null);
  const last = $derived(turnActions(view, seat).at(-1));
  const actionLabel = $derived(last && Object.hasOwn(orders, last.action) ? orders[last.action as keyof typeof orders][0] : undefined);
  const name = $derived(nameOf(view, seat));
  const cityName = $derived(pack.cityById[owner.location].name);
  const turn = $derived((game.seats.indexOf(seat) - game.seats.indexOf(game.active) + game.seats.length) % game.seats.length);
  const duty = $derived(view.phase.startsWith("playing.") && !game.outcome
    ? ["On duty", "Next", "3rd", "4th"][turn] : null);
  const alias = $derived(owner.passport && owner.activeAlias
    ? view.campaign.passports[owner.passport].aliases[owner.activeAlias] : null);
  const status = $derived(owner.needsTempAlias || alias?.burned ? "Burned" : owner.tempAlias ? "Temporary" : null);
  const cover = $derived(!status && alias?.created ? alias : null);
  const discarding = $derived((game.pendingTop?.t === "hand-limit" || game.pendingTop?.t === "discard-card")
    && game.pendingTop.seat === seat);
  const hand = $derived((cards ?? owner.hand).map(({ id, card }) => {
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
  let movingFocus: Element | null = null;
  let layout = $state.raw<{ seat: SeatId; ids: string[]; moving: boolean }>();
  $effect.pre(() => {
    const previous = untrack(() => layout);
    const held = !!motion?.held;
    if (previous?.moving) {
      const focus = handRoot.querySelector("[data-hand-card]:focus");
      // Moving the retained keyed button in the DOM blurs it before the fan settles.
      if (focus) {
        movingFocus = focus;
        void tick().then(() => {
          movingFocus = null;
          restoreTrigger(focus);
          if (document.activeElement !== focus) closeStack();
        });
      }
      campaign?.prepare();
    }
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
    const slots = order.map((id, i) => ({
      id,
      item: row.includes(id) ? hand.find(item => item.id === id) : undefined,
      passing: motion?.passing.find(move => move.id === id),
      share: i >= start && i < end + extra.length ? share : 1,
    }));
    return { count, slots, separate };
  });

  const groups = $derived(AFFILIATIONS.filter(id => owner.assembly.cards[id].length));
  const tokens = $derived(view.campaign.rules.includes("E")
    ? `${owner.actionTokens} Action token${owner.actionTokens === 1 ? "" : "s"}` : null);
  const description = $derived([
    ...groups.map(id => `${owner.assembly.cards[id].length} ${stock.palette.affiliation[id].label} City cards`),
    remaining !== null && `${remaining} actions left`, actionLabel,
    cityName, tokens, duty && (active ? duty : `${duty} in turn order`),
    `${owner.hand.length} of ${owner.handLimit} cards`, status && `${status} alias`,
    cover && `Cover: ${cover.coverScratched} of ${cover.coverTrackLength} marks scratched`,
  ].filter(Boolean).join(". "));

  const browsing = $derived(small && lastStack === handId && hand.length > 0);
  let keyboard = $state(false);
  let dismissed = $state<string>();
  let keyboardCard = $state<string>();

  function followHandPointer(event: PointerEvent) {
    if (!actions || (!event.movementX && !event.movementY)) return;
    if (dismissed && !(event.target instanceof Element && handRoot.contains(event.target) && event.target.closest(".held-card.dismissed"))) {
      dismissed = undefined;
    }
    if (!keyboardCard) return;
    const focus = document.activeElement;
    if (focus instanceof HTMLElement && handRoot.contains(focus) &&
        !focus.closest(".held-card")?.contains(event.target as Node)) focus.blur();
  }

  function dismissActions(event: KeyboardEvent) {
    if (!actions || event.key !== "Escape" || event.defaultPrevented || handRoot.closest("[inert]")) return;
    const menu = Array.from(handRoot.querySelectorAll<HTMLElement>(".card-actions")).find(node => node.offsetHeight);
    const card = menu?.previousElementSibling;
    if (!(card instanceof HTMLElement)) return;
    event.preventDefault();
    if (menu?.contains(document.activeElement)) card.focus({ preventScroll: true });
    dismissed = card.dataset.handCard;
  }

  let departureY: number | undefined;
  const towardFan = (y: number) => spreadUp ? -y : y;

  let person: HTMLButtonElement;
  let dossier = $state<HTMLElement>();
  let profile = $state<"open" | "closing" | "closed">("closed");
  const expanded = $derived(profile === "open");
  let closing: ReturnType<typeof setTimeout> | undefined;
  let restoring = false;
  let pointerInside = false;

  function inspect() {
    clearTimeout(closing);
    if (choosing || document.querySelector("[data-turn-intro]")) return false;
    lastStack = undefined;
    profile = "open";
    return true;
  }

  function dismiss() {
    clearTimeout(closing);
    profile = "closed";
  }

  function leaveProfile() {
    pointerInside = false;
    clearTimeout(closing);
    if (!expanded) return;
    closing = setTimeout(() => {
      profile = "closing";
    }, 160);
  }

  function activate() {
    person.focus({ preventScroll: true });
    dismiss();
    restoring = true;
    onportrait(seat);
    void tick().then(() => {
      if (document.activeElement === person) restoring = false;
    });
  }

  $effect(() => {
    if (profile === "closed" || !dossier) return;
    claimActiveSlip(dismiss, dossier);
    const observer = new MutationObserver(() => {
      if (document.querySelector("[data-turn-intro]")) dismiss();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("blur", dismiss);
    return () => {
      observer.disconnect();
      window.removeEventListener("blur", dismiss);
      clearTimeout(closing);
      releaseActiveSlip(dismiss);
    };
  });

  $effect(() => {
    if (choosing) dismiss();
  });

  function followProfile(event: PointerEvent) {
    // Removing a cover fires pointerenter even when the pointer stayed still.
    if (!pointerInside && inspect()) pointerInside = true;
    if (!small || !expanded || position === 2) return;
    const stack = handRoot.querySelector(".cards:not([inert])")?.getBoundingClientRect();
    if (stack && event.clientX >= stack.left && event.clientX <= stack.right &&
        event.clientY >= stack.top && event.clientY <= stack.bottom) browse(event);
  }

  function browse(event: FocusEvent | PointerEvent) {
    pointerInside = false;
    if (profile !== "closed") dismiss();
    if (!small) {
      if (actions && event instanceof FocusEvent && event.target instanceof HTMLElement) {
        dismissed = undefined;
        keyboardCard = event.target.matches(":focus-visible")
          ? event.target.closest(".held-card")?.querySelector<HTMLElement>(".card")?.dataset.handCard : undefined;
      }
      return;
    }
    if (event instanceof PointerEvent && (!browsing || event.target === event.currentTarget)) {
      const y = towardFan(event.clientY);
      departureY = browsing && departureY !== undefined ? Math.min(departureY, y) : y;
    } else {
      departureY = undefined;
    }
    lastStack = handId;
    keyboard = event.type === "focusin";
  }

  function closeStack() {
    if (lastStack === handId) lastStack = undefined;
  }

  function leaveStack(event: FocusEvent & { currentTarget: HTMLElement }) {
    if (event.target === movingFocus && !event.relatedTarget) return;
    if (!small && event.target instanceof Element && !(event.relatedTarget instanceof Node && event.target.closest(".held-card")?.contains(event.relatedTarget))) keyboardCard = undefined;
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) closeStack();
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
      document.documentElement.addEventListener("pointerleave", leave, { signal: controller.signal });
      window.addEventListener("blur", leave, { signal: controller.signal });
      return () => controller.abort();
    });
    return closeStack;
  }
</script>

<svelte:window onkeydown={dismissActions} onpointermove={followHandPointer} />

<section bind:this={handRoot}
  class:small class:spreadUp class:active class:browsing class:keyboard data-seat={seat}
  data-ping-fallback={`seat:${seat}`}
  style:--color={stock.palette.seat[color].color}
  style:--count={Math.max(1, fanPlan.count)}
  style:--anchor={`${browsing && !spreadUp ? 30 + position * 35 : Math.max(15, position * 50)}%`}
  aria-label={`${name}'s hand`}
  {@attach feedback("PlayerHand", () => ({ seat, small, color, count: owner.hand.length }))}
>
  <span hidden id={handId}>{description}</span>
  <div class="profile-slot" class:previewing={profile !== "closed"} data-ping={`seat:${seat}`} onpointerleave={leaveProfile} onpointermove={followProfile}>
    <button bind:this={person} class="person" class:targeted type="button" {@attach !small ? guide?.mark("passport") : undefined}
      onfocus={(event) => {
        if (!restoring && event.currentTarget.matches(":focus-visible")) inspect();
        restoring = false;
      }}
      onblur={dismiss} onclick={activate}
      aria-label={`${targeted ? "Choose" : "Inspect"} ${name}`} aria-describedby={expanded ? handId + "-profile" : handId}>
      <span class="portrait">
        <AgentPortrait label={name} palette={stock.palette} seat={color} transparent fill />
        {#if remaining !== null}
          <span class="actions" aria-hidden="true">
            {#key remaining}<b data-ink>{remaining}</b>{/key}
            <InlineSymbol id="action" />
          </span>
        {/if}
        {#if tokens}
          <span class="coins" class:empty={!owner.actionTokens} aria-hidden="true">
            <InlineSymbol id="action-token" />{#key owner.actionTokens}<span data-ink>{owner.actionTokens}</span>{/key}
          </span>
        {/if}
      </span>
      <span class="identity">
        <strong class:long={name.length > 10}>{name}</strong>
        {#key cityName}<span data-ink>{cityName}</span>{/key}
        {#if !small && last && actionLabel}
          {#key last.seq}<span class="last" data-ink>{actionLabel}</span>{/key}
        {:else if !small && !owner.needsTempAlias}
          <span class="role">{operative.trade}</span>
        {/if}
        <span class="count">
          {#if duty}{#key duty}<b data-ink class:next={turn === 1}>{duty}</b>{/key}{/if}
          {#key owner.hand.length}<span data-ink>{owner.hand.length}/{owner.handLimit}</span>{/key}
        </span>
        {#if status}
          <span class="role">{status}</span>
        {:else if cover}
          <span class="cover" aria-hidden="true">
            <InlineSymbol id="cover" />
            {#each Array(cover.coverTrackLength) as _, i (i)}
              <i class:scratched={i < cover.coverScratched}></i>
            {/each}
          </span>
        {/if}
        {#if !small && groups.length}
          <span class="groups" aria-hidden="true">
            {#each groups as id (id)}
              <span><InlineSymbol {id} />{owner.assembly.cards[id].length}</span>
            {/each}
          </span>
        {/if}
      </span>
      {#if small && last && actionLabel}
        {#key last.seq}<span class="last" data-ink>{actionLabel}</span>{/key}
      {/if}
    </button>
    {#if expanded}
      <div class="dossier" class:right={position === 2} class:up={!small || spreadUp}
        id={handId + "-profile"} bind:this={dossier}
        onoutroend={() => { if (profile === "closing") profile = "closed"; }}
        transition:scale={{ start: small ? 0.42 : 0.62, opacity: 1, duration: prefersReducedMotion.current ? 0 : 175 }}>
        <OperativeProfile {view} {seat} palette={stock.palette} />
        <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
        <span class="inspect" aria-hidden="true"
          onmousedown={(event) => event.preventDefault()} onclick={activate}></span>
      </div>
    {/if}
  </div>
  {#if fanPlan.slots.length}
    <div class="cards" inert={!row.length} {@attach small && row.length ? trackStack : undefined} onpointermove={browse} onfocusin={browse} onfocusout={leaveStack}>
      <div class="fan" class:holding={!!motion} class:separate={fanPlan.separate}
        data-ping-group={small && !browsing && row.length ? row.map((id) => `card:${id}`).join(" ") : undefined}>
        {#each fanPlan.slots as { id, item, passing, share }, i (id)}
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
            {@const request = requests?.get(item.id)}
            <div class="held-card" class:aimed={keyboardCard === item.id} class:dismissed={item.id === dismissed}>
              <button
                style:anchor-name={actions ? `--${handId}-card-${i}` : undefined}
                type="button" class="card" data-motion={actor("slot", seat + "/" + item.id)} data-hand-card={item.id}
                data-ping={!small || browsing ? `card:${item.id}` : undefined}
                class:requested={!!request && !arriving} class:chosen={selected.includes(item.id)}
                data-hand-shared={share < 1 || fanPlan.separate ? "" : undefined} data-arriving={arriving ? "" : undefined} inert={arriving}
                style:--share={share}
                aria-label={`${item.card.title} · ${name}${item.marks.locked ? " · Cannot discard" : ""}`}
                aria-describedby={item.card.face.kind === "city" || request ? `${handId}-${i}` : undefined}
                style:--tilt={tilt} style:--rise={rise}
                onclick={() => oncard(item.card, item.id, seat)}
              >
                <PlayingCard {stock} card={item.card} marks={item.marks} />
                {#if !small || browsing}
                  <span class="loading" aria-hidden="true">{item.card.title}</span>
                {/if}
                {#if item.marks.locked && (!small || browsing)}
                  <span class="affiliation" aria-hidden="true">Locked</span>
                {:else if item.card.face.kind === "city"}
                  {@const city = pack.cityById[item.card.face.city]}
                  <span hidden id={`${handId}-${i}`}>{cityCardContext(city.id)}</span>
                  {#if !small || browsing}
                    <span class="affiliation" aria-hidden="true">
                      <InlineSymbol id={city.affiliation} />
                      <span>
                        {stock.palette.affiliation[city.affiliation].label}
                        <span class="region">{pack.regionNames[city.region]}</span>
                      </span>
                    </span>
                  {/if}
                {/if}
                {#if browsing}
                  <span class="title" aria-hidden="true">{item.card.title}</span>
                {/if}
                {#if request}
                  <span class="request" role="status" id={`${handId}-${i}`}>
                    <span class="sr-only">{request.name} asks for {item.card.title}.</span>
                    <span aria-hidden="true">{small ? "Play?" : request.name + " asks"}</span>
                  </span>
                {/if}
              </button>
              {#if actions && !motion && item.card.face.kind === "city"}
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
</section>

<style>
  section { display: flex; align-items: center; min-width: 0; gap: var(--space-4); isolation: isolate; }
  .person { display: flex; align-items: center; flex: none; text-align: left; position: relative; cursor: pointer; }
  .person.targeted .identity { background: var(--surface-chrome); border-color: var(--signal-attention); }
  .person.targeted strong::before { content: "→ "; color: var(--signal-attention); }
  .person:hover strong, .person:focus-visible strong { color: var(--signal-attention); }
  .portrait {
    display: block;
    position: relative;
    width: 8.5rem;
    filter: drop-shadow(0 0.25rem 0.25rem var(--signal-attention-halo));
  }
  .profile-slot { position: relative; flex: none; }
  section:has(.dossier), .profile-slot:has(.dossier) { z-index: var(--z-hover); }
  .profile-slot.previewing:has(.dossier) .person > * { visibility: hidden; }
  .profile-slot.previewing:has(.dossier) .person { outline: none; }
  .profile-slot:not(.previewing) .dossier { display: none; }
  .dossier { position: absolute; top: 0; left: 0; width: max-content; transform-origin: top left; }
  .dossier.up { top: auto; bottom: 0; transform-origin: bottom left; }
  .dossier.right { left: auto; right: 0; transform-origin: top right; }
  .dossier.up.right { transform-origin: bottom right; }
  .small .dossier { --dossier-width: 17.625rem; }
  .small:has(.long) .dossier { --dossier-width: 18.625rem; }
  .person:focus-visible + .dossier { --dossier-outline: 2px solid var(--signal-attention); }
  .inspect { position: absolute; inset: 0; z-index: 1; cursor: pointer; }
  .actions, .last {
    display: flex; align-items: center; gap: var(--space-1);
    padding: var(--space-0-5) var(--space-1-5); background: var(--surface-chrome);
    color: var(--signal-attention); font-size: var(--font-size-body); box-shadow: var(--shadow-slip);
  }
  .actions { position: absolute; top: var(--space-2); left: 0; }
  .small .actions { top: 0; left: -1.25rem; font-size: var(--font-size-label); }
  .last {
    width: fit-content; max-width: 100%;
    font-size: var(--font-size-label); line-height: 1.15; color: var(--ink-primary);
    border-left: 0.2rem solid var(--color); pointer-events: none;
  }
  .small .last { position: absolute; top: 100%; left: 0; }
  .coins {
    display: inline-flex; align-items: center; gap: var(--space-0-5);
    position: absolute; right: var(--space-1); bottom: 0;
    padding: var(--space-0-5) var(--space-1); border-radius: 1rem;
    background: var(--surface-chrome); color: var(--signal-attention);
    font-size: var(--font-size-body); font-weight: 700; font-variant-numeric: tabular-nums;
  }
  .coins.empty { color: var(--ink-primary); }
  .small .coins { font-size: var(--font-size-label); right: 0; }
  .identity {
    display: grid; gap: var(--space-1); line-height: 1.05; width: 8.5rem;
    font-size: var(--font-size-body); text-shadow: var(--shadow-slip);
    padding: var(--space-1) var(--space-2); border-left: 0.3rem solid var(--color);
    overflow-wrap: anywhere;
  }
  strong { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; }
  .role { font-size: var(--font-size-label); }
  .count { display: flex; gap: var(--space-1-5); align-items: baseline; font-variant-numeric: tabular-nums; font-size: var(--font-size-label); }
  b { font-weight: 500; }
  .active b, b.next { font-weight: 700; }
  .active b { color: var(--signal-attention); }
  .cover { display: flex; align-items: center; gap: var(--space-0-5); font-size: var(--font-size-label); }
  .cover i {
    width: 0.375rem; aspect-ratio: 1; border-radius: 50%;
    background: var(--ink-primary); box-shadow: 0 0 0 1px var(--signal-attention-halo);
  }
  .cover .scratched { background: var(--surface-chrome); position: relative; }
  .scratched::after {
    content: ""; position: absolute; inset: -25% 40%; background: var(--surface-cover-foil); rotate: 35deg;
  }
  .groups, .groups span { display: flex; align-items: center; gap: var(--space-1); }
  .groups { font-size: var(--font-size-label); font-weight: 700; font-variant-numeric: tabular-nums; }
  .groups span { gap: var(--space-0-5); }
  .cards { flex: 1; min-width: 0; position: relative; height: 10.25rem; }
  .fan {
    display: flex; justify-content: center; align-items: flex-end; gap: var(--space-1);
    position: absolute; width: 100%; bottom: var(--space-1);
  }
  .card {
    flex: var(--share, 1) 1 0; min-width: 0; cursor: pointer; position: relative; container-type: inline-size;
    max-width: calc((7.25rem + var(--space-1)) * var(--share, 1) - var(--space-1));
    transform: translateY(var(--rise)) rotate(calc(var(--tilt) * 0.2));
    top: 0; transition-property: flex-grow, max-width, transform, top, opacity;
    transition-duration: var(--duration-standard); transition-timing-function: var(--ease-mechanical);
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
  .affiliation, .title {
    position: absolute; pointer-events: none; background: var(--surface-map-margin); color: var(--ink-paper);
    font-family: var(--font-display); font-weight: 700; font-size: var(--font-size-label); line-height: 1.1;
  }
  .affiliation {
    inset: auto 0 0; display: flex; align-items: center; justify-content: center; gap: var(--space-1);
    height: 21%; min-height: 1.25rem; border-radius: 0 0 var(--space-1) var(--space-1);
    border-top: 1px solid var(--ink-paper); font-size: var(--font-size-body);
  }
  .region { display: none; font-weight: 600; color: var(--ink-paper-muted); font-size: var(--font-size-label); }
  @container (max-width: 4.75rem) {
    .affiliation { font-size: var(--font-size-label); gap: var(--space-0-5); }
  }
  @container (min-width: 7rem) {
    .affiliation { text-align: left; min-height: 2.25rem; }
    .region { display: block; }
  }
  @container (width < 7rem) {
    .browsing .affiliation { flex-wrap: wrap; height: auto; font-size: var(--font-size-label); }
    .browsing .region { display: block; }
  }
  .title {
    display: none; top: 0; left: 50%; translate: -50% 0; width: max-content; min-width: 100%; max-width: 8rem;
    padding: var(--space-0-5) var(--space-1); box-shadow: var(--shadow-slip);
  }
  .browsing:not(.keyboard) .card:hover, .browsing.keyboard .card:focus {
    z-index: var(--z-hover); outline: 2px solid var(--signal-attention);
    .title { display: block; }
    .loading { display: none; }
  }
  .held-card:last-child .title { left: auto; right: 0; translate: none; }
  .requested { outline: 0.15rem solid var(--signal-attention); }
  .request {
    position: absolute; left: 50%; translate: -50% 0; bottom: 100%; width: max-content; max-width: 100%;
    padding: var(--space-1); background: var(--surface-saffron); color: var(--ink-paper);
    font-size: var(--font-size-label); font-weight: 700; line-height: 1.1; overflow-wrap: anywhere;
    box-shadow: var(--shadow-slip);
    @media (prefers-reduced-motion: no-preference) {
      animation: ask var(--duration-standard) var(--ease-mechanical);
    }
  }
  @keyframes ask { from { opacity: 0; transform: translateY(50%); } }
  .small .request { top: 100%; bottom: auto; max-width: none; }
  .fan:not(.holding) .card.chosen { top: -0.6rem; }
  .held-card { display: contents; }
  .card-actions { display: none; }
  @supports (position-anchor: --card) {
    .card-actions {
      position: absolute; bottom: anchor(top); left: anchor(center); translate: -50% 0.0625rem;
      z-index: var(--z-hover); width: max-content;
    }
    .held-card.aimed:not(.dismissed) .card-actions,
    .fan:not(:has(.aimed)) .held-card:not(.dismissed):hover .card-actions { display: block; }
  }
  section:not(.small) .fan:not(.holding) .card:is(:hover, :focus-visible, :has(+ .card-actions:is(:hover, :focus-within))) { flex-grow: 1.5; max-width: 10.5rem; transform: none; }
  .small { gap: var(--space-1); position: relative; }
  .browsing { z-index: var(--z-hover); }
  .small .portrait { width: 4.125rem; }
  .identity:has(.long) { gap: var(--space-0-5); }
  .small .identity { gap: 0; width: 7rem; font-size: var(--font-size-label); padding: 0 var(--space-1); line-height: 1; }
  .small:has(.long) .identity { width: 10rem; }
  .small:has(.long) .cards { width: 4.25rem; }
  .small strong { font-size: var(--font-size-card-title); }
  strong.long { font-size: var(--font-size-label); }
  .small .cards { width: 6.25rem; height: 4.5rem; flex: none; }
  .small .fan {
    align-items: flex-start; gap: 0; padding-inline: var(--space-3-5);
    top: 0; bottom: auto; left: var(--anchor); translate: calc(0% - var(--anchor)) 0;
    width: min(100%, calc(var(--count) * 1.125rem + 1.75rem));
  }
  .small .card { margin-inline: calc(-1 * var(--space-3-5)); transform: translateY(var(--rise)) rotate(var(--tilt)); transition: none; }
  .small:not(.browsing) .card {
    /* Only divide the exposed strip. The overlapping edges must keep their full width. */
    flex-basis: calc(2 * var(--space-3-5));
    max-width: none;
  }
  .browsing .fan {
    top: 100%; width: min(52.5rem, calc(var(--count) * 7.5rem - var(--space-1)));
    gap: var(--space-1); padding: 0;
  }
  .browsing.spreadUp .fan { top: auto; bottom: 100%; --entry-shift: 0.5rem; }
  .browsing .affiliation { min-height: 2.625rem; }
  .browsing .card {
    margin: 0; transform: none;
    @media (prefers-reduced-motion: no-preference) {
      animation: spread var(--duration-standard) var(--ease-mechanical);
    }
  }
  @keyframes spread { from { transform: translateY(var(--entry-shift, -0.5rem)) rotate(var(--tilt)); } }
</style>
