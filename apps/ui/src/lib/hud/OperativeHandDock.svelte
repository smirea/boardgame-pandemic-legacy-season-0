<script lang="ts">
  import type { CityId, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { BoardCityPieces } from "#lib/scene/parts/BoardPieces.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { getCardUses, type CardUseOffer, type PaintedHandCard } from "./hudData.ts";

  let {
    seat,
    surname,
    activeSeat,
    activeSurname,
    currentCity,
    cards,
    pieces,
    actionsLeft,
    tucked = false,
    onplaycard,
    onusecard,
    onreturnactive,
  }: {
    seat: PassportColor;
    surname: string;
    activeSeat: PassportColor;
    activeSurname: string;
    currentCity: CityId;
    cards: readonly PaintedHandCard[];
    pieces: readonly BoardCityPieces[];
    actionsLeft: number;
    tucked?: boolean;
    onplaycard: (index: number) => void;
    onusecard: (index: number, offer: CardUseOffer) => void;
    onreturnactive: () => void;
  } = $props();

  const isActiveSeat = $derived(seat === activeSeat);
  const isBlackSeat = $derived(seat === "black");
  const seatAccent = $derived(
    seat === "black"
      ? "var(--seat-black-rim)"
      : seat === "white"
        ? "var(--seat-white)"
        : `var(--seat-${seat})`,
  );

  function cardAngle(index: number): number {
    if (cards.length <= 1) return 0;
    const mid = (cards.length - 1) / 2;
    const step = Math.min(3.4, 15 / cards.length);
    return (index - mid) * step;
  }
</script>

<div
  class="hand-dock"
  class:tucked
  inert={tucked}
  style:--seat-col={seatAccent}
  {@attach feedback("OperativeHandDock", () => ({
    seat,
    surname,
    isActiveSeat,
    cards: cards.length,
  }))}
>
  {#if !isActiveSeat}
    <button type="button" class="viewing-pill" onclick={onreturnactive}>
      <span class="viewing-dot" class:black-seat={isBlackSeat} aria-hidden="true"></span>
      <span>{surname}</span>
      <span class="viewing-back">Return to {activeSurname}</span>
    </button>
  {/if}

  <div
    class="fan"
    class:dense={cards.length >= 6}
    role="group"
    aria-label={`${surname}'s hand (${cards.length} cards)`}
  >
    {#each cards as card, idx (card.id)}
      {@const rot = cardAngle(idx)}
      {@const drop = Math.abs(rot) * 0.9}
      {@const isHere = card.city !== undefined && card.city === currentCity}
      {@const uses = card.usesOverride ?? getCardUses(card, currentCity, pieces, actionsLeft, isActiveSeat)}
      <div
        class="slot"
        class:symptom={card.symptom}
        class:here={isHere}
        style:--rot={`${rot}deg`}
        style:--drop={`${drop}px`}
      >
        {#if uses.length > 0}
          <div class="uses" role="group" aria-label={`Uses for ${card.label}`}>
            {#each uses as offer (offer.key)}
              <button
                type="button"
                class="use-pill"
                class:muted={offer.disabled}
                disabled={offer.disabled}
                onclick={(event) => {
                  event.stopPropagation();
                  onusecard(idx, offer);
                }}
              >
                <InlineSymbol id={offer.symbol} size="base" />
                <span class="use-label">{offer.label}</span>
              </button>
            {/each}
          </div>
        {/if}

        <button
          type="button"
          class="card-btn"
          aria-label={card.label}
          onclick={() => onplaycard(idx)}
          {@attach feedback("HandCard", () => ({
            id: card.id,
            label: card.label,
            symptom: Boolean(card.symptom),
            stationed: isHere,
          }))}
        >
          {#if card.copyPips && card.kind === "city"}
            <span class="copy-pips" aria-hidden="true">
              {#each Array.from({ length: card.copyPips.inHands }) as _, i (`h-${i}`)}
                <i class="pip hand"></i>
              {/each}
              {#each Array.from({ length: card.copyPips.inDeck }) as _, i (`d-${i}`)}
                <i class="pip deck"></i>
              {/each}
              {#each Array.from({ length: card.copyPips.discarded }) as _, i (`x-${i}`)}
                <i class="pip disc"></i>
              {/each}
            </span>
          {/if}
          <img src={card.src} alt={card.label} />
        </button>
      </div>
    {/each}
  </div>
</div>

<style>
  /* Boxless floating Season 2-style hand dock centered cleanly between BL and BR 3D passport stacks */
  .hand-dock {
    position: absolute;
    left: 50%;
    bottom: -0.95rem;
    transform: translateX(-50%);
    z-index: var(--z-dock);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    pointer-events: none;
    transition:
      transform var(--duration-standard) var(--ease-mechanical),
      opacity var(--duration-standard) var(--ease-mechanical);
  }

  .hand-dock:hover,
  .hand-dock:has(:focus-visible) {
    z-index: var(--z-hover);
  }

  .hand-dock.tucked {
    transform: translateX(-50%) translateY(5.6rem);
    opacity: 0;
    pointer-events: none;
  }

  .hand-dock.tucked * {
    pointer-events: none;
  }

  .viewing-pill {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-0-5) var(--space-2-5);
    background: var(--surface-panel-solid);
    border: 1.5px solid var(--seat-col);
    border-radius: 999px;
    color: var(--ink-primary);
    box-shadow: var(--shadow-slip);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  .viewing-pill:hover {
    border-color: var(--signal-attention);
  }

  .viewing-dot {
    width: 0.56rem;
    height: 0.56rem;
    border-radius: 50%;
    background: var(--seat-col);
  }

  .viewing-dot.black-seat {
    background: var(--seat-black);
    border: 1.5px solid var(--seat-black-rim);
  }

  .viewing-back {
    color: var(--signal-attention);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0;
  }

  .fan {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    pointer-events: none;
  }

  .slot {
    position: relative;
    pointer-events: auto;
    margin-left: calc(-1 * var(--space-5));
  }

  .slot:first-child {
    margin-left: 0;
  }

  .fan.dense .slot {
    margin-left: calc(-1 * var(--space-7));
  }

  .fan.dense .slot:first-child {
    margin-left: 0;
  }

  .slot:hover,
  .slot:has(:focus-visible) {
    z-index: var(--z-hover);
  }

  .card-btn {
    position: relative;
    display: block;
    width: 4.85rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    transform-origin: 50% 115%;
    transform: translateY(var(--drop)) rotate(var(--rot));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .fan.dense .card-btn {
    width: 4.5rem;
  }

  @container hud (width < 1040px) {
    .slot {
      margin-left: calc(-1 * var(--space-6));
    }
    .fan.dense .slot {
      margin-left: calc(-1 * var(--space-7));
    }
    .card-btn {
      width: 4.25rem;
    }
    .fan.dense .card-btn {
      width: 3.95rem;
    }
  }

  .slot:hover .card-btn,
  .slot:has(:focus-visible) .card-btn {
    transform: translateY(-2.35rem) rotate(0deg) scale(1.32);
  }

  .card-btn:focus-visible {
    outline: 2px solid var(--signal-attention);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .card-btn img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 4px;
    border: 1.5px solid var(--ink-paper);
    box-shadow: var(--shadow-lifted);
  }

  .copy-pips {
    position: absolute;
    top: var(--space-1);
    right: var(--space-1);
    z-index: 1;
    display: inline-flex;
    gap: var(--space-0-5);
    padding: var(--space-0-5);
    border-radius: 3px;
    background: color-mix(in srgb, var(--surface-desk) 82%, transparent);
    pointer-events: none;
  }

  .pip {
    width: var(--space-1-5);
    height: var(--space-1-5);
    border-radius: 50%;
    display: block;
  }

  .pip.hand {
    background: var(--signal-positive);
  }

  .pip.deck {
    background: var(--signal-attention);
  }

  .pip.disc {
    background: var(--ink-muted);
    opacity: 0.65;
  }

  .slot.symptom .card-btn img {
    border-color: var(--signal-medusa);
  }

  .slot.here .card-btn img {
    border-color: var(--signal-attention);
  }

  /* Season 2-style card-use tags floating directly over the lifted card with zero pointer-drop gap */
  .uses {
    position: absolute;
    bottom: calc(100% + 3.95rem);
    left: 50%;
    transform: translateX(-50%);
    display: none;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    padding-bottom: var(--space-3);
    z-index: 1;
    pointer-events: auto;
  }

  .slot:hover .uses,
  .slot:has(:focus-visible) .uses,
  .slot:has(.uses :focus) .uses {
    display: flex;
  }

  .use-pill {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-2-5) var(--space-1) var(--space-1-5);
    background: var(--surface-manila);
    border: 1.5px solid var(--ink-paper);
    border-radius: 999px;
    color: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.04em;
    white-space: nowrap;
    cursor: pointer;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .use-pill:not(.muted):hover {
    background: var(--signal-attention);
    transform: scale(1.04);
  }

  .use-pill.muted {
    background: var(--surface-panel-solid);
    border-color: var(--border-strong);
    color: var(--ink-muted);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 600;
    letter-spacing: 0;
    cursor: default;
  }

  .use-label {
    line-height: 1.1;
  }
</style>
