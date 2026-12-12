<script lang="ts">
  import { pack, type PlayerView, type SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { playerCard, type Card } from "#lib/cards/catalog.ts";
  import { NO_MARKS } from "#lib/cards/cityCard.ts";
  import type { CardStock } from "#lib/cards/print.ts";
  import { nameOf } from "./orders.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  let { view, seat, stock, small = false, position = 0, selected = [], onportrait, oncard }: {
    view: PlayerView;
    seat: SeatId;
    stock: CardStock;
    small?: boolean;
    position?: number;
    selected?: readonly string[];
    onportrait: (id: SeatId) => void;
    oncard: (card: Card, id: string, owner: SeatId) => void;
  } = $props();
  const game = $derived(view.game!);
  const owner = $derived(game.players[seat]);
  const color = $derived(passportForSeat(view, seat));
  const operative = $derived(agentRoster[color]);
  const active = $derived(game.active === seat);
  const name = $derived(nameOf(view, seat));
  const hand = $derived(owner.hand.map(({ id, card }) => {
    const city = card.kind === "city" ? card.city : null;
    const order = selected.indexOf(id);
    return {
      id, card: playerCard(card), marks: {
        ...NO_MARKS,
        here: city === owner.location ? color : null,
        ruledOut: !!city && game.objectives.some((o) => o.status === "active" && o.eliminatedCities.includes(city)),
        target: !!city && game.objectives.some((o) => o.revealedTargetCity === city),
        counted: order >= 0 ? { place: order + 1, of: selected.length } : null,
      },
    };
  }));
</script>

<section
  class:small class:active data-seat={seat}
  style:--color={stock.palette.seat[color].color}
  style:--count={Math.max(1, hand.length)}
  style:--anchor={`${position * 50}%`}
  aria-label={`${name}'s hand`}
  {@attach feedback("PlayerHand", () => ({ seat, small, color, count: hand.length }))}
>
  <button class="person" type="button" onclick={() => onportrait(seat)} aria-label={`Inspect ${name}`}>
    <span class="portrait"><AgentPortrait palette={stock.palette} seat={color} transparent fill /></span>
    <span class="identity">
      <strong>{name}</strong>
      <span>{pack.cityById[owner.location].name}</span>
      {#if !small}<span class="role">{operative.trade}</span>{/if}
      <span class="count">
        {#if active && !owner.needsTempAlias}<b>On duty</b>{/if}
        {hand.length}/{owner.handLimit}
      </span>
    </span>
  </button>
  {#if hand.length}
    <div class="cards">
      <div class="fan">
        {#each hand as item, i (item.id)}
          {@const d = i - (hand.length - 1) / 2}
          <button
            type="button" class="card" data-hand-card={item.id} class:chosen={selected.includes(item.id)}
            aria-label={`${item.card.title} · ${name}`}
            style:--tilt={`${Math.max(-5, Math.min(5, d * (small ? 2 : 1.4)))}deg`}
            style:--rise={`${Math.min(0.4, d * d * 0.04)}rem`}
            onclick={() => oncard(item.card, item.id, seat)}
          >
            <PlayingCard {stock} card={item.card} marks={item.marks} />
          </button>
        {/each}
      </div>
    </div>
  {/if}
</section>

<style>
  section { display: flex; align-items: center; min-width: 0; gap: var(--space-4); isolation: isolate; }
  .person { display: flex; align-items: center; flex: none; text-align: left; position: relative; cursor: pointer; }
  .person:hover strong, .person:focus-visible strong { color: var(--signal-attention); }
  .portrait {
    display: block;
    width: 8.5rem;
    filter: drop-shadow(0 0.25rem 0.25rem var(--signal-attention-halo));
    transition: translate var(--duration-standard) var(--ease-mechanical);
  }
  .person:hover .portrait { translate: 0 -0.25rem; }
  .identity {
    display: grid; gap: var(--space-1); line-height: 1.05; width: 8.5rem;
    font-size: var(--font-size-body); text-shadow: var(--shadow-slip);
    padding: var(--space-1) var(--space-2); border-left: 0.3rem solid var(--color);
    overflow-wrap: anywhere;
  }
  strong { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; }
  .role { font-size: var(--font-size-label); }
  .count { display: flex; gap: var(--space-1-5); align-items: baseline; font-variant-numeric: tabular-nums; font-size: var(--font-size-label); }
  b { color: var(--signal-attention); }
  .cards { flex: 1; min-width: 0; position: relative; height: 10.625rem; }
  .fan {
    display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); justify-content: center;
    width: min(100%, calc(var(--count) * 7.25rem)); margin: 0 auto;
  }
  .card {
    position: relative; justify-self: center; width: 7.25rem; cursor: pointer; transform-origin: bottom;
    transform: translateY(var(--rise)) rotate(var(--tilt));
    transition: transform var(--duration-standard) var(--ease-mechanical);
  }
  .chosen { bottom: 0.6rem; }
  .card:hover, .card:focus-visible { z-index: 1; transform: translateY(-1.2rem) scale(1.5); }
  .small { align-items: center; gap: var(--space-1); position: relative; }
  .small:hover, .small:focus-within { z-index: var(--z-hover); }
  .small .portrait { width: 4.125rem; }
  .small .identity { gap: var(--space-0-5); width: 7rem; font-size: var(--font-size-label); }
  .small strong { font-size: var(--font-size-card-title); }
  .small .cards { width: 7.25rem; height: 4.5rem; flex: none; }
  .small .fan {
    position: absolute; top: 0; left: var(--anchor); translate: calc(0% - var(--anchor)) 0;
    width: min(6.5rem, calc(var(--count) * 1.4rem)); transition: width var(--duration-standard) var(--ease-mechanical), top var(--duration-standard) var(--ease-mechanical);
  }
  .small .card { width: 2.875rem; transform-origin: top; transition: width var(--duration-standard) var(--ease-mechanical), transform var(--duration-standard) var(--ease-mechanical); }
  .small .cards:is(:hover, :focus-within) .fan { top: calc(100% - var(--space-1)); width: min(41rem, calc(var(--count) * 8rem)); }
  .small .cards:is(:hover, :focus-within) .card { width: 8rem; }
  .small .card:hover, .small .card:focus-visible { transform: scale(1.38); }
  .small .card:last-child { transform-origin: top right; }
</style>
