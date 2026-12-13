<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { groups, threatResult, type Card } from "#lib/cards/catalog.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { CardStock } from "#lib/cards/print.ts";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { cardAnchor, handSlot, type BoardMotion } from "./boardMotion.svelte.ts";
  import { PILES, type DeckPrompt, type Destination, type Pile } from "./cardMoves.ts";

  let { motion, assets, root, deckPrompt = null, ondeck, onthreat, oninspect }: {
    motion: BoardMotion;
    assets: CardStock;
    root: HTMLElement;
    deckPrompt?: DeckPrompt | null;
    ondeck: () => void;
    onthreat: () => void;
    oninspect?: () => void;
  } = $props();

  let hoveredPile = $state<Pile | null>(null);
  $effect(() => {
    if (!deckPrompt) hoveredPile = null;
  });

  const surface = $derived(motion.table.surface!);
  const stock = $derived(motion.stock);
  const supplies = $derived((motion.table.previousBoard ?? motion.board).supplies);
  const flight = $derived(motion.flight);
  const drawingThreat = $derived(motion.pendingReport?.hold === "threat" || motion.pendingReport?.hold === "incident");
  const backs = {
    player: groups.find((g) => g.id === "cities")!.cards[0]!,
    threat: groups.find((g) => g.id === "threat")!.cards[0]!,
  };
  const piles = $derived([
    { key: "player", label: "Player deck", print: backs.player, count: stock.player, click: ondeck },
    { key: "threat", label: "Threat deck", print: backs.threat, count: stock.threat, click: onthreat },
    { key: "playerDiscard", label: "Player discard", print: stock.playerDiscard.at(-1)?.print, count: stock.playerDiscard.length },
    { key: "threatDiscard", label: "Threat discard", print: stock.threatDiscard.at(-1)?.print, count: stock.threatDiscard.length },
    { key: "end", label: "Game end area", print: stock.end.at(-1)?.print, count: stock.end.length },
    { key: "first", label: stock.first.length > 1 ? "Two cards faceup" : "Card faceup", print: stock.first.at(-1)?.print, count: stock.first.length },
  ] as const);

  type Pose = { x: number; y: number; width: number; turn: number; flip: number };
  function pile(key: Pile): Pose {
    const spot = PILES[key];
    const { x, y } = surface.toScreen(spot);
    const width = surface.toScreen({ ...spot, x: spot.x + (key === "first" ? 106 : 84) }).x - x;
    return { x, y, turn: spot.turn, width, flip: 0 };
  }
  function endpoint(place: Destination, id: string, source?: ReturnType<typeof cardAnchor>): Pose {
    if (typeof place === "string" && !source) return pile(place);
    const bounds = root.getBoundingClientRect();
    if (source) return { ...source, x: source.x - bounds.left, y: source.y - bounds.top, flip: 0 };
    if (typeof place === "string") return pile(place);
    const slot = handSlot(root, place, id);
    if (slot) {
      const anchor = cardAnchor(slot);
      return { ...anchor, x: anchor.x - bounds.left, y: anchor.y - bounds.top, flip: 0 };
    }
    const seat = root.querySelector(`[data-seat="${place.seat}"]`)?.getBoundingClientRect();
    if (!seat) return pile("reserve");
    return { x: seat.x + seat.width / 2 - bounds.left, y: seat.y + seat.height / 2 - bounds.top, width: 76, turn: 0, flip: 0 };
  }
  function between(a: Pose, b: Pose, t: number, arc = Math.sin(t * Math.PI)): Pose {
    return {
      x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - arc * 18,
      turn: a.turn + (b.turn - a.turn) * t - arc * 4, width: a.width + (b.width - a.width) * t + arc * 9,
      flip: a.flip + (b.flip - a.flip) * t,
    };
  }
  const progress = $derived(motion.table.stage.poses.flight!.p!);
  const beat = $derived(motion.table.stage.poses.beat!.p!);
  const spread = $derived(stock.threatDiscard.filter(card => motion.spread.includes(card.id)));
  function discardSlot(index: number) {
    const home = pile("threatDiscard");
    const width = home.width * 1.85;
    const open = { ...home, width, turn: 0, x: home.x + width * (0.25 + index * 0.32) };
    return motion.gathering ? between(open, home, beat, 0) : open;
  }

  const moving = $derived.by(() => {
    if (!flight) return;
    const { from, to, city, id, source, bottom } = flight;
    const start = endpoint(from, id, source);
    const onward = motion.waiting.find(move => move.arrival === flight);
    const end = flight.spread ? discardSlot(spread.length) : endpoint(to, id, onward?.throughHand ? undefined : onward?.source);
    const p = Math.max(0, Math.min(1, progress));
    if (to === "threat") {
      end.flip = 180;
      const shuffle = { x: surface.width * 0.34, y: surface.height * 0.45, width: surface.height * 0.235, turn: 0, flip: 180 };
      if (p < 0.42) return between(start, shuffle, p / 0.42);
      if (p < 0.72) return shuffle;
      return between(shuffle, end, (p - 0.72) / 0.28);
    }
    if (from === "player" || from === "threat" || flight.objective?.hidden) start.flip = -180;
    else if (from !== "reserve" && !flight.packet) return between(start, end, p);
    if (flight.deal) return between(start, end, p);
    const target = city ? surface.toScreen(CITY_POS[city]) : null;
    const feature = flight.spread || flight.bottom || flight.print.face.kind === "escalation";
    const read = {
      x: surface.width * (target ? target.x > surface.width * 0.41 ? 0.255 : 0.56 : 0.43),
      y: surface.height * 0.46, turn: 0, flip: 0,
      width: feature ? Math.min(surface.width * 0.235, surface.height * 0.35) : Math.min(surface.width * 0.18, surface.height * 0.235),
    };
    if (p < 0.5) {
      const pull = { ...start, x: start.x + start.width * 0.4, y: start.y - start.width * 1.1, turn: -10 };
      if (!bottom) return between(start, read, p * 2);
      return p < 0.1 ? between(start, pull, p * 10) : between(pull, read, (p - 0.1) / 0.4);
    }
    if (!target) return between(read, end, (p - 0.5) * 2);
    const site = { ...target, y: target.y - 32, width: 48, turn: -4, flip: 0 };
    return p < 0.77 ? between(read, site, (p - 0.5) / 0.27) : between(site, end, (p - 0.77) / 0.23);
  });

  function shownCard(card: BoardMotion["showing"][number], index: number, p: number): Pose {
    const payment = motion.waiting.find(move => move.id === card.id && typeof move.from === "object" && move.from.seat === card.hand.seat);
    const returning = p >= 0.5 || card.reverseAt !== undefined;
    const home = returning && handSlot(root, card.hand, card.id);
    const target = home ? cardAnchor(home) : returning ? payment?.source ?? card.source : card.source;
    let slot = endpoint(card.hand, card.id, target);
    if (card.reverseAt && card.source) {
      // Upward momentum can briefly carry p past the reversal point while the hand closes below it.
      slot = between(slot, endpoint(card.hand, card.id, card.source), Math.min(1, p / card.reverseAt), 0);
    }
    const count = motion.showing.length;
    const width = Math.min(surface.height * 0.193, surface.width * 0.6 / count);
    const read = {
      width, turn: 0, flip: 0,
      x: surface.width * 0.45 + (index - (count - 1) / 2) * width * 1.07,
      y: surface.height * (slot.y < surface.height / 2 ? 0.33 : 0.64),
    };
    const lift = card.reverseAt === undefined ? Math.min(p, 1 - p) : Math.min(p, 0.5);
    return between(slot, read, lift * 2);
  }

  function position(pose: Pose) {
    return `left:${pose.x}px;top:${pose.y}px;width:${pose.width}px;transform:translate(-50%, -50%) rotate(${pose.turn}deg) rotateY(${pose.flip}deg)`;
  }
  type FacePile = Exclude<Pile, "player" | "threat" | "reserve">;
  let inspecting = $state.raw<{ card: Card; id: string; pile: FacePile; trigger: HTMLButtonElement }>();

  function inspectionFocus(face: HTMLElement) {
    const { trigger, pile, id } = inspecting!;
    const scope = root.closest<HTMLElement>(".campaign") ?? root;
    const retry = () => scope.querySelector<HTMLButtonElement>(".print-retry button");

    $effect(() => {
      if (stock[pile].at(-1)?.id === id) return;
      if (document.activeElement === face) {
        const target = trigger.isConnected ? trigger : root.querySelector<HTMLButtonElement>("button.pile");
        target?.focus({ preventScroll: true });
      }
      inspecting = undefined;
    });

    // Retry is outside the board, so a remote cover can make the pile inert without blurring it.
    const cover = new MutationObserver(() => {
      if (trigger.closest("[inert]")) inspecting = undefined;
    });
    for (let parent = trigger.parentElement; parent; parent = parent.parentElement) {
      cover.observe(parent, { attributeFilter: ["inert"] });
    }

    function leave(event: FocusEvent) {
      const next = event.relatedTarget;
      if (next !== trigger && next !== face && (!next || next !== retry())) inspecting = undefined;
    }

    function key(event: KeyboardEvent) {
      if (event.defaultPrevented || (event.target !== trigger && event.target !== face && event.target !== retry())) return;
      if (event.key === "Escape") {
        event.preventDefault();
        trigger.focus({ preventScroll: true });
        inspecting = undefined;
      } else if (event.key === "Tab") {
        const button = retry();
        if (!button) return;
        if (event.shiftKey && event.target === button) {
          event.preventDefault();
          trigger.focus({ preventScroll: true });
        } else if (!event.shiftKey && event.target === trigger && (face.querySelector(".missing") || trigger.querySelector(".missing")) && button.checkVisibility({ visibilityProperty: true })) {
          event.preventDefault();
          button.focus({ preventScroll: true });
        }
      }
    }

    scope.addEventListener("focusout", leave);
    scope.addEventListener("keydown", key);
    return () => {
      cover.disconnect();
      scope.removeEventListener("focusout", leave);
      scope.removeEventListener("keydown", key);
    };
  }
</script>

{#if motion.increase}
  {@const step = motion.increase}
  {@const slot = motion.table.reduced ? step.to : step.from + (step.to - step.from) * Math.max(0, Math.min(1, (beat - 0.2) / 0.25))}
  <div class="increase" role="status" style:opacity={motion.table.reduced ? 1 : Math.min(1, beat * 7, (1 - beat) * 7)}
    {@attach feedback("Escalation · Threat level")}>
    <strong>Escalation</strong>
    <div class="track" aria-hidden="true">
      {#each pack.threatTrack as level, i (i)}
        <b>{level}</b>
      {/each}
      <i style:translate={slot * 100 + "% 0"}></i>
    </div>
    <span>{step.from === step.to ? "Last space" : "Threat level"} · {pack.threatTrack[step.to]} draws</span>
  </div>
{/if}
{#each spread.slice(0, -1) as card, i (card.id)}
  <div class="laid" style={position(discardSlot(i))} aria-hidden="true">
    <PlayingCard stock={assets} card={card.print} thumbnail />
  </div>
{/each}
{#each piles as item (item.key)}
  {@const back = item.key === "player" || item.key === "threat"}
  {@const print = item.print}
  {@const kind = print?.face.kind === "satellite" ? " · Satellite" : print?.face.kind === "infection" ? " · Infection" : print?.face.kind === "threat" ? " · City" : ""}
  {@const activePrompt = back && deckPrompt?.pile === item.key ? deckPrompt : null}
  {#if print && item.count}
    <button
      type="button" class="pile" class:stock={back} class:prompted={!!activePrompt}
      disabled={!activePrompt && (item.key === "player" ? !!motion.pendingPair : item.key === "threat" && drawingThreat)}
      data-deck-action={activePrompt ? "" : undefined}
      aria-keyshortcuts={activePrompt ? "Space" : undefined}
      aria-label={item.label + " · " + (back ? item.count : print.title + kind) + (activePrompt ? " · " + activePrompt.label : "")}
      style={position(item.key === "threatDiscard" && spread.length ? discardSlot(spread.length - 1) : pile(item.key))} style:--depth={Math.min(9, Math.ceil(item.count / 5)) + "px"}
      onpointerenter={() => hoveredPile = item.key}
      onpointerleave={() => { if (hoveredPile === item.key) hoveredPile = null; }}
      onclick={(event) => {
        if (back) item.click();
        else inspecting = inspecting?.pile === item.key ? undefined : { card: print, id: stock[item.key].at(-1)!.id, pile: item.key, trigger: event.currentTarget };
      }}
      {@attach feedback("Table pile", () => ({ pile: item.key, count: item.count }))}
    >
      <span aria-hidden="true"><PlayingCard stock={assets} card={print} reverse={back} thumbnail /></span>
    </button>
  {/if}
{/each}

{#if deckPrompt && stock[deckPrompt.pile] > 0 && hoveredPile !== deckPrompt.pile}
  {@const pose = pile(deckPrompt.pile)}
  {@const halfHeight = pose.width * 0.7}
  {@const margin = remToPx(7.5)}
  {@const clampedX = Math.max(margin, Math.min(surface.width - margin, pose.x))}
  <div
    class="deck-prompt"
    aria-hidden="true"
    data-ambient-animation
    style:left={pxToRem(clampedX)}
    style:top={pxToRem(pose.y - halfHeight)}
    style:--arrow-shift={pxToRem(pose.x - clampedX)}
  >
    <span>{deckPrompt.label}</span>
  </div>
{/if}

{#if supplies}
  {@const reserve = pile("reserve")}
  <button class="reserve" type="button" aria-label="Inspect supplies" onclick={oninspect}
    style:left={reserve.x + "px"} style:top={reserve.y + "px"}>
    {#key supplies.agents}<span data-ink><InlineSymbol id="agent" />{supplies.agents}</span>{/key}
    {#key supplies.incidentOutbreakTokens}<span data-ink><InlineSymbol id="incident" />{supplies.incidentOutbreakTokens}</span>{/key}
    {#if supplies.diseaseCubes || motion.board.pieces.some((p) => p.cubes)}
      {#key supplies.diseaseCubes}<span data-ink><InlineSymbol id="medusa" />{supplies.diseaseCubes}</span>{/key}
    {/if}
  </button>
{/if}
{#if inspecting}
  <div class="inspection" role="dialog" aria-label={inspecting.trigger.ariaLabel} tabindex="-1" {@attach inspectionFocus}>
    <PlayingCard stock={assets} card={inspecting.card} />
  </div>
{/if}
{#each motion.showing as card, i (card.id)}
  <div class="flight" data-showing={card.id} style={position(shownCard(card, i, motion.table.stage.poses.show!.p!))} aria-hidden="true">
    <PlayingCard stock={assets} card={card.print} />
  </div>
{/each}
{#each motion.waiting.filter(held => !held.throughHand && (!held.arrival || !motion.reserved.includes(held.arrival)) && !motion.showing.some(card => card.id === held.id)) as held (held)}
  <div class="flight" data-waiting={held.id} style={position(endpoint(held.from, held.id, held.source))} aria-hidden="true">
    <PlayingCard stock={assets} card={held.print} />
  </div>
{/each}
{#if moving && flight}
  {#if flight.shuffleCount && !motion.table.reduced && progress >= 0.42 && progress <= 0.72}
    {@const riffle = (progress - 0.42) / 0.3}
    <div class="shuffle" style:left={moving.x + "px"} style:top={moving.y + "px"}>
      <strong>Intensify · {flight.shuffleCount} {flight.shuffleCount === 1 ? "card" : "cards"}</strong>
    </div>
    {#each Array(Math.min(9, flight.shuffleCount) - 1) as _, i (i)}
      {@const split = (i % 2 ? 1 : -1) * Math.sin(Math.PI * Math.pow(riffle, 0.65 + i * 0.18))}
      <div class="flight" aria-hidden="true" style={position({ ...moving, x: moving.x + split * moving.width * 0.78, y: moving.y + split * 13, turn: split * 14, flip: 0 })}>
        <PlayingCard stock={assets} card={flight.print} reverse />
      </div>
    {/each}
  {/if}
  <div class="flight" data-in-flight={flight.id} class:packet={(flight.shuffleCount ?? flight.packet?.length ?? 0) > 1} class:under={flight.bottom && moving.flip < -175} style={position(moving)} aria-hidden="true">
    <div class="side">
      <PlayingCard stock={assets} card={flight.print} />
      {#if flight.packet}
        {@const trial = flight.to === "playerDiscard"}
        <div class="bottom-card">
          <strong>{flight.packet.length} {trial ? "trial City" : flight.print.face.kind === "infection" ? "Infection" : "Threat"} {flight.packet.length === 1 ? "card" : "cards"}</strong>
          {trial ? "To Player discard" : flight.to === "reserve" ? "To the reserve" : "To Threat discard"}
        </div>
      {:else if flight.cue?.cue === "incident"}
        <div class="bottom-card">
          <strong>
            {#if flight.cue.cities}
              {flight.cue.cities.length} simultaneous Incidents
            {:else}
              Incident in {pack.cityById[flight.cue.city].name}
            {/if}
          </strong>
          {#if flight.print.face.kind === "infection"}
            Infection · No effect
          {:else}
            Effect from the bottom card
          {/if}
        </div>
      {:else if flight.from === "threat"}
        {#if flight.cue?.cue === "threat-drawn"}
          <div class="draw-result">
            <strong>{flight.print.face.kind === "infection" ? "Infection" : "Threat"}{flight.drawNumber ? " · " + flight.drawNumber : ""}</strong>
            <b>{pack.cityById[flight.cue.city].name}</b>
            {threatResult(flight.cue.effect)}
          </div>
        {:else if flight.bottom}
          <div class="draw-result">
            <strong>Bottom card</strong>
            {flight.bottomResult ?? flight.print.title}
          </div>
        {/if}
      {/if}
    </div>
    {#if flight.print.back}
      <div class="side reverse"><PlayingCard stock={assets} card={flight.print} reverse /></div>
    {/if}
  </div>
{/if}

<style>
  .increase, .shuffle {
    position: absolute; pointer-events: none; z-index: var(--z-draw);
    text-align: center; color: var(--surface-manila); font-variant-numeric: tabular-nums;
    font-size: var(--font-size-card-title); line-height: 1.2;
  }
  .increase {
    left: 42%; top: 43%; translate: -50% -50%; padding: var(--space-4) var(--space-6);
    background: var(--surface-chrome); box-shadow: var(--shadow-lifted); border-block: 0.3rem solid var(--ink-stamp-soviet);
  }
  .increase strong, .shuffle strong {
    font-weight: 800; font-size: var(--font-size-display); line-height: 1.1; font-family: var(--font-display); text-transform: uppercase;
  }
  .track { display: flex; position: relative; margin: var(--space-3) auto; }
  .track b, .track i { width: 4rem; aspect-ratio: 1; border-radius: 50%; }
  .track b {
    display: grid; place-items: center; background: var(--ink-stamp-soviet);
    border: 0.35rem solid var(--surface-chrome); font-size: var(--font-size-overlay-title);
  }
  .track i { position: absolute; left: 0; border: 0.3rem solid var(--signal-attention); }
  .shuffle { translate: -50% -23vh; padding: var(--space-2) var(--space-4); background: var(--ink-stamp-soviet); }
  .laid { pointer-events: none; box-shadow: var(--shadow-slip); }
  .pile, .flight, .laid, .inspection { position: absolute; aspect-ratio: 5 / 7; }
  .pile {
    cursor: pointer; border-radius: 4%; background: var(--surface-manila); box-shadow: 0 var(--depth) var(--surface-manila-deep), var(--shadow-lifted);
  }
  .pile { transition: box-shadow var(--duration-fast), translate var(--duration-fast); }
  .pile.stock { z-index: 1; }
  .pile.prompted { outline: 2px solid var(--signal-attention); outline-offset: 3px; }
  .pile:hover, .pile:focus-visible { outline: 2px solid var(--signal-attention); outline-offset: 3px; }
  .deck-prompt {
    position: absolute;
    z-index: var(--z-hud);
    pointer-events: none;
    transform: translate(-50%, calc(-100% - var(--space-3)));
    white-space: nowrap;
    padding: var(--space-1) var(--space-2-5);
    background: var(--surface-saffron);
    color: var(--ink-paper);
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .deck-prompt::after {
    content: "";
    position: absolute;
    left: calc(50% + var(--arrow-shift, 0rem));
    top: 100%;
    translate: -50% 0;
    border-width: 0.375rem 0.375rem 0 0.375rem;
    border-style: solid;
    border-color: var(--ink-paper) transparent transparent transparent;
  }
  @media (prefers-reduced-motion: no-preference) {
    .deck-prompt {
      animation: deck-bounce 1.25s ease-in-out infinite;
    }
  }
  @keyframes deck-bounce {
    0%, 100% { translate: 0 0; }
    50% { translate: 0 -0.5rem; }
  }
  .flight, .inspection { z-index: var(--z-draw); pointer-events: none; }
  .flight { transform-style: preserve-3d; }
  .flight.packet { box-shadow: 1px 2px var(--surface-manila), 2px 3px var(--ink-paper), 3px 5px var(--surface-manila), var(--shadow-slip); }
  .flight.under { z-index: 0; }
  .side { position: absolute; inset: 0; backface-visibility: hidden; container-type: inline-size; }
  .draw-result, .bottom-card {
    display: none; position: absolute; inset-inline: -2%; padding: var(--space-1) var(--space-2);
    text-align: center; justify-content: center; flex-direction: column; line-height: 1.15;
    font-size: var(--font-size-body); box-shadow: var(--shadow-slip); font-variant-numeric: tabular-nums;
  }
  .draw-result {
    bottom: -1%; height: 30%; background: var(--surface-chrome); color: var(--surface-manila);
    border-top: 0.25rem solid var(--ink-stamp-soviet); text-wrap: balance;
  }
  .draw-result b { font-family: var(--font-display); font-size: var(--font-size-overlay-title); }
  .draw-result strong { text-transform: uppercase; color: var(--signal-attention); }
  .bottom-card { bottom: 100%; text-wrap: balance; background: var(--ink-stamp-soviet); color: var(--surface-manila); }
  @container (min-width: 10rem) {
    .draw-result, .bottom-card { display: flex; opacity: clamp(0, (100cqw - 10rem) / 2rem, 1); }
  }
  .reverse { transform: rotateY(180deg); }
  .inspection { left: 41%; top: 45%; transform: translate(-50%, -50%); width: min(20rem, 32vh); }
  .reserve {
    position: absolute; transform: translate(-50%, -50%); display: flex; gap: var(--space-2);
    background: var(--surface-manila); box-shadow: var(--shadow-slip); padding: var(--space-1) var(--space-2-5);
    border: 1px solid var(--border-paper);
    color: var(--ink-paper); font-size: var(--font-size-body); font-weight: 600; font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
  .reserve:hover, .reserve:focus-visible { outline: 2px solid var(--signal-attention); outline-offset: 2px; }
  .reserve span { display: inline-flex; align-items: center; gap: var(--space-1); }
</style>
