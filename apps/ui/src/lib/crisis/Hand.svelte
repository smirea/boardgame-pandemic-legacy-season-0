<script lang="ts">
  import { pack, type CityId, type EventId, type Play } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { flip } from "svelte/animate";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { cleanOptionLabel } from "#lib/hud/liveActions.ts";
  import { liveCardPainter } from "#lib/hud/liveCards.svelte.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { choices, eventPlays, surname, type CrisisProps } from "./decision.ts";
  import Inspect from "./Inspect.svelte";
  import Pages from "./Pages.svelte";
  import PortraitPrint from "./PortraitPrint.svelte";
  import Threat from "./Threat.svelte";

  let { view, session, palette, mapBase, decision, stepAside }: CrisisProps<"hand-limit" | "discard-card" | "forecast"> = $props();
  const player = $derived(view.game!.players[decision.seat]);
  const owner = $derived(surname(view, player.seat));
  const options = $derived(choices(view, decision.t));
  const plays = $derived(eventPlays(view.options).map((item) => ({
    ...item, target: targetLabel(item.play, item.label),
  })));
  const hand = $derived(player.hand.map((entry) => ({
    ...liveCardPainter.paintPlayerCard(palette, mapBase, entry),
    discard: options.find(({ answer }) => answer.t !== "forecast" && answer.card === entry.id),
  })));
  let event = $state<EventId>();
  const targets = $derived(plays.filter((o) => o.play.e === event));
  let forecast = $state.raw(untrack(() => decision.t === "forecast" ? decision.cards : []));

  function targetLabel(play: Play, label: string): string | null {
    const cities = (ids: CityId[]) => ids.map((id) => pack.cityById[id].name).join(", ");
    switch (play.e) {
      case "scramble-teams":
        return play.moves.map((move) => `${move.team} → ${pack.cityById[move.to].name}`).join(", ");
      case "a-holdover-from-the-war":
        return (play.relocateFrom ? `Move safehouse from ${pack.cityById[play.relocateFrom].name} to ` : "Build in ") + pack.cityById[play.city].name;
      case "counter-intelligence": {
        const card = view.game!.threatDiscard.find((c) => c.id === play.threatCardId)!;
        return pack.cityById[card.city].name + (card.kind === "infection" ? " · Infection" : "");
      }
      case "airlift":
      case "weekend-rendezvous": {
        const who = play.e === "weekend-rendezvous" ? play.seats.map((seat) => surname(view, seat)).join(", ")
          : play.target.kind === "pawn" ? surname(view, play.target.seat) : play.target.team;
        const cargo = play.carryTeams?.length ? " + " + play.carryTeams.join(", ") : "";
        return `${who}${cargo} → ${pack.cityById[play.to].name}`;
      }
      case "bureaucratic-entanglements":
        return "Remove agents · " + cities(play.targets);
      case "encoded-messages":
        return cleanOptionLabel(view, label);
      case "diversion":
        return `${cities(play.sources)} → ${pack.cityById[play.to].name}`;
      case "undocumented-actions":
        return "Remove " + pack.restrictionById[play.restriction].name;
      case "trial-vaccine":
        return "Remove cubes · " + cities(play.targets);
      case "spectrum-interference":
        return play.regions.map((region) => pack.regionNames[region]).join(", ");
      case "cover-of-darkness":
      case "forecast":
      case "one-quiet-night":
      case "extended-time":
      case "border-security":
      case "decryption-book":
        return null;
    }
  }

  function move(index: number, by: -1 | 1) {
    const reordered = forecast.slice();
    reordered.splice(index + by, 0, ...reordered.splice(index, 1));
    forecast = reordered;
    soundscape.playFoley("paper-slide");
  }

  function confirm() {
    const option = options[0];
    if (option && !session.send({
      ...option.command, answer: { t: "forecast", order: forecast.map((c) => c.id) },
    })) soundscape.playFoley("card-deal");
  }
</script>

{#if decision.t === "forecast"}
  <section class="spread" aria-label="Forecast Threat Deck Order"
    {@attach feedback("ForecastSpread", () => ({ count: forecast.length }))}>
    <PaperSheet {palette} stock="margin" tilt={-0.6} seed={709}>
      <div class="row lead">
        <img class="chart" src={getCardArtUrl("event", "forecast")} alt="" />
        <div>
          <span class="stamp">Forecast · {owner}</span>
          <h2 class="ink">Set the draw order</h2>
        </div>
        <Inspect {stepAside} />
        <button type="button" class="go" data-testid="forecast-confirm" disabled={!options.length} onclick={confirm}>
          {options.length ? "Confirm order" : `Waiting for ${owner}`}
        </button>
      </div>
    </PaperSheet>
    <div class="fan">
      {#each forecast as card, i (card.id)}
        {@const city = pack.cityById[card.city].name}
        <div class="slot" animate:flip={{ duration: prefersReducedMotion() ? 0 : 225 }}
          {@attach feedback("ForecastCard", () => ({ rank: i + 1, city: card.city, kind: card.kind }))}>
          <div class="lay" style:animation-delay={`${i * 32}ms`}>
            <Threat {palette} {mapBase} {card} />
            <div class="row rank">
              <button type="button" disabled={!options.length || i === 0} aria-label={`Move ${city} earlier`} onclick={() => move(i, -1)}>←</button>
              <span>{i === 0 ? "Next" : i + 1}</span>
              <button type="button" disabled={!options.length || i === forecast.length - 1} aria-label={`Move ${city} later`} onclick={() => move(i, 1)}>→</button>
            </div>
          </div>
        </div>
      {/each}
    </div>
  </section>
{:else if event && targets.length}
  <section class="orders develop" {@attach feedback("HandLimitTargets", () => ({ event }))}>
    <PaperSheet {palette} stock="margin" seed={739}>
      <div class="wire">
        <header class="row">
          <button type="button" class="quiet" onclick={() => (event = undefined)}>← Hand</button>
          <h2 class="ink">{pack.eventById[event].name}</h2>
          <Inspect {stepAside} />
        </header>
        <Pages items={targets} size={9}>
          {#snippet children(items)}
            <div class="choices develop">
              {#each items as item (item.key)}
                <button type="button" class="pick" onclick={() => {
                  if (!session.send(item.command)) event = undefined;
                }}>
                  {item.target}
                </button>
              {/each}
            </div>
          {/snippet}
        </Pages>
      </div>
    </PaperSheet>
  </section>
{:else}
  <section class="spread" aria-label="Discard Hand Card"
    {@attach feedback("DiscardSpread", () => ({ kind: decision.t, seat: decision.seat }))}>
    <PaperSheet {palette} stock="margin" tilt={-0.6} seed={733}>
      <div class="row lead">
        <div class="mug"><PortraitPrint {palette} seat={passportForSeat(view, player.seat)} /></div>
        <div>
          <span class="stamp">
            {owner} · {pack.cityById[player.location].name} ·
            {decision.t === "hand-limit" ? `${hand.length} cards, limit ${player.handLimit}` : decision.source.replace(/^cover-pip:/, "Cover lost · ")}
          </span>
          <h2 class="ink">
            {#if !options.length}
              Waiting for {owner}
            {:else if decision.t === "hand-limit"}
              Discard a card{plays.length ? " or play an event" : ""}
            {:else}
              Discard {decision.remaining === 1 ? "one card" : `${decision.remaining} cards`}
            {/if}
          </h2>
        </div>
        <Inspect {stepAside} />
      </div>
    </PaperSheet>

    <div class="fan" style:--span={`${Math.min(10.5, 66 / hand.length)}rem`}>
      {#each hand as card, i (card.id)}
        {@const offset = i - (hand.length - 1) / 2}
        {@const events = plays.filter((o) => o.play.e === card.eventId)}
        {@const direct = events.length === 1 && !events[0]!.target}
        <div class="slot" animate:flip={{ duration: prefersReducedMotion() ? 0 : 200 }}>
          <div class="lay" style:--turn={`${offset * 1.15}deg`} style:--drop={`${offset * offset * 0.075}rem`}
            style:animation-delay={`${i * 23}ms`}>
            <button type="button" class="discard" disabled={!card.discard}
              aria-label={card.discard ? `Discard ${card.label}` : card.label}
              data-testid={`discard-card-${card.id}`}
              onclick={() => {
                if (card.discard && !session.send(card.discard.command)) soundscape.playFoley("card-discard");
              }}
              {@attach feedback("DiscardCard", () => ({ cardId: card.id, kind: card.kind, locked: !card.discard }))}>
              <img src={card.src} alt={card.label} draggable="false" />
              {#if card.discard}<span>Discard</span>{/if}
            </button>
            {#if events.length}
              <button type="button" class="go play" aria-label={`Play ${card.label}`}
                onclick={() => {
                  if (direct) session.send(events[0]!.command);
                  else event = card.eventId;
                }}
                {@attach feedback("HandLimitEvent", () => ({ cardId: card.id }))}>
                Play{direct ? "" : " …"}
              </button>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  </section>
{/if}

<style>
  .spread { display: grid; justify-items: center; gap: var(--space-16); }
  .lead { padding: var(--space-3) var(--space-5); gap: var(--space-6); min-width: 40rem; }
  .lead h2 { margin-bottom: var(--space-1-5); padding-right: var(--space-4); }
  .mug { width: 5.6rem; margin-block: calc(-1 * var(--space-6)); }
  .chart { width: 6.2rem; mix-blend-mode: multiply; }
  .fan { display: flex; justify-content: center; align-items: start; }
  .slot { width: var(--span, 11rem); position: relative; display: grid; justify-items: center; }
  .lay {
    position: relative;
    width: 10.5rem;
    transform: translateY(var(--drop,0)) rotate(var(--turn,0deg));
    transition: transform var(--duration-standard) var(--ease-mechanical);
    animation: deal var(--duration-standard) var(--ease-mechanical) backwards;
  }
  @keyframes deal { from { opacity: 0; translate: 7rem 3rem; rotate: 6deg; } }
  .slot:is(:hover,:focus-within) { z-index: 1; }
  .slot:is(:hover,:focus-within) .lay { transform: translateY(-1.5rem) scale(1.13); }
  .discard { display: block; position: relative; width: 100%; cursor: pointer; }
  .discard img { width: 100%; border-radius: 0.37rem; box-shadow: var(--shadow-slip); }
  .discard:disabled img { filter: brightness(0.8); }
  .discard span {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%) rotate(-8deg);
    color: var(--surface-map-margin);
    background: var(--signal-espionage-deep) url("../game/art/grain.svg");
    outline: 1px solid var(--surface-map-margin);
    outline-offset: -0.22rem;
    box-shadow: var(--shadow-slip);
    padding: var(--space-2) var(--space-4);
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    text-transform: uppercase;
    opacity: 0;
    pointer-events: none;
  }
  .discard:is(:hover,:focus-visible) span { opacity: 1; }
  .play { width: 78%; margin: var(--space-2) var(--space-2); }
  .rank {
    color: var(--surface-map-margin);
    background: var(--ink-paper) url("../game/art/grain.svg");
    box-shadow: var(--shadow-slip);
    margin: var(--space-2) var(--space-1);
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    text-transform: uppercase;
  }
  .rank button { padding: var(--space-2) var(--space-3); cursor: pointer; }
  .rank button:enabled:is(:hover,:focus-visible) { background: var(--surface-lagoon); }
  .rank button:disabled { opacity: 0.3; }
  .rank span { color: var(--surface-saffron); }
  .orders { width: 58rem; }
  .choices { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-2); }
</style>
