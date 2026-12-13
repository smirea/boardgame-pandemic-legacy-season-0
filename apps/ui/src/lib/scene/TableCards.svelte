<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { groups, threatResult, type Card } from "#lib/cards/catalog.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { CardStock } from "#lib/cards/print.ts";
  import { satelliteEffect } from "#lib/game/history.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { cardAnchor, handSlot, type BoardMotion } from "./boardMotion.svelte.ts";
  import { PILES, type Destination, type Pile } from "./cardMoves.ts";

  let { motion, assets, root, ondeck, onthreat, oninspect }: {
    motion: BoardMotion;
    assets: CardStock;
    root: HTMLElement;
    ondeck: () => void;
    onthreat: () => void;
    oninspect?: () => void;
  } = $props();

  const surface = $derived(motion.table.surface!);
  const stock = $derived(motion.stock);
  const supplies = $derived((motion.table.previousBoard ?? motion.board).supplies);
  const flight = $derived(motion.flight);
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
  const moving = $derived.by(() => {
    if (!flight) return;
    const { from, to, city, id, source, bottom } = flight;
    const start = endpoint(from, id, source);
    const onward = motion.waiting.find(move => move.arrival === flight);
    const end = endpoint(to, id, onward?.throughHand ? undefined : onward?.source);
    const p = Math.max(0, Math.min(1, motion.table.stage.poses.flight!.p!));
    if (to === "threat") end.flip = 180;
    if (from === "player" || from === "threat" || flight.objective?.hidden) start.flip = -180;
    else if (from !== "reserve" && !flight.packet) return between(start, end, p);
    if (flight.deal) return between(start, end, p);
    const target = city ? surface.toScreen(CITY_POS[city]) : null;
    const read = {
      x: surface.width * (target && target.x > surface.width * 0.41 ? 0.31 : 0.51),
      y: surface.height * 0.45, turn: 0, width: Math.min(surface.width * 0.18, surface.height * 0.235), flip: 0,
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

{#each piles as item (item.key)}
  {@const back = item.key === "player" || item.key === "threat"}
  {@const print = item.print}
  {@const kind = print?.face.kind === "satellite" ? " · Satellite" : print?.face.kind === "infection" ? " · Infection" : print?.face.kind === "threat" ? " · City" : ""}
  {#if print && item.count}
    <button
      type="button" class="pile" class:stock={back} aria-label={item.label + " · " + (back ? item.count : print.title + kind)}
      style={position(pile(item.key))} style:--depth={Math.min(9, Math.ceil(item.count / 5)) + "px"}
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
{#if motion.launches.length && motion.table.stage.poses.launch!.opacity}
  <div class="launch" role="status" style:opacity={motion.table.stage.poses.launch!.opacity}>
    {#each motion.launches as region (region)}
      <strong><InlineSymbol id="satellite" /> Satellite launched · {pack.regionNames[region]}</strong>
      {satelliteEffect}
    {/each}
  </div>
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
  <div class="flight" data-in-flight={flight.id} class:packet={(flight.packet?.length ?? 0) > 1} class:under={flight.bottom && moving.flip < -175} style={position(moving)} aria-hidden="true">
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
            <strong>Threat draw</strong>
            {threatResult(flight.cue.effect)}
          </div>
        {:else if flight.bottom}
          <div class="draw-result"><strong>Escalation</strong> {flight.print.face.kind === "infection" ? "Infection" : "Add agents"}</div>
        {/if}
      {/if}
    </div>
    {#if flight.print.back}
      <div class="side reverse"><PlayingCard stock={assets} card={flight.print} reverse /></div>
    {/if}
  </div>
{/if}

<style>
  .launch {
    position: absolute; z-index: var(--z-draw); left: 42%; top: 43%; translate: -50% -50%;
    pointer-events: none; width: 22rem; padding: var(--space-3); text-align: center; text-wrap: balance;
    background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-slip);
    font-size: var(--font-size-body); line-height: 1.3; font-variant-numeric: tabular-nums;
  }
  .launch strong {
    display: flex; justify-content: center; align-items: center; gap: var(--space-1); margin-bottom: var(--space-1);
    font-size: var(--font-size-card-title); color: var(--ink-stamp-soviet);
  }
  .pile, .flight, .inspection { position: absolute; aspect-ratio: 5 / 7; }
  .pile {
    cursor: pointer; border-radius: 4%; background: var(--surface-manila); box-shadow: 0 var(--depth) var(--surface-manila-deep), var(--shadow-lifted);
  }
  .pile { transition: box-shadow var(--duration-fast), translate var(--duration-fast); }
  .pile.stock { z-index: 1; }
  .pile:hover, .pile:focus-visible { outline: 2px solid var(--signal-attention); outline-offset: 3px; }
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
  .draw-result { bottom: -1%; height: 30%; background: var(--surface-manila); color: var(--ink-paper); }
  .draw-result strong { text-transform: uppercase; color: var(--ink-stamp-soviet); }
  .bottom-card { bottom: 100%; text-wrap: balance; background: var(--ink-stamp-soviet); color: var(--surface-manila); }
  @container (min-width: 10rem) {
    .draw-result, .bottom-card { display: flex; opacity: clamp(0, (100cqw - 10rem) / 2rem, 1); }
  }
  .reverse { transform: rotateY(180deg); }
  .inspection { left: 41%; top: 45%; transform: translate(-50%, -50%); width: min(20rem, 32vh); }
  .reserve {
    position: absolute; transform: translate(-50%, -50%) rotate(-2deg); display: flex; gap: var(--space-2);
    background: var(--surface-manila); box-shadow: var(--shadow-slip); padding: var(--space-1) var(--space-2);
    color: var(--ink-paper); font-size: var(--font-size-body); font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
  .reserve span { display: inline-flex; align-items: center; gap: var(--space-1); }
</style>
