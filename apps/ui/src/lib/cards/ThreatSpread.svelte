<script lang="ts">
  import { actor, watchLayout } from "#lib/motion/layout.svelte.ts";
  import { matchesForecast } from "#lib/session/liveStage.ts";
  import type { LiveStage } from "#lib/session/protocol.ts";
  import { tick } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { pack, TRACKING_DEVICE_LIMIT, type PlayerView, type ThreatCard } from "@repo/game";
  import { threatCard } from "./catalog.ts";
  import type { CardStock } from "./print.ts";
  import PlayingCard from "./PlayingCard.svelte";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";

  type Forecast = Extract<LiveStage, { kind: "forecast" }>;
  let { view, stock, device = false, onorder, onclose, liveStage, onstage }: {
    device?: boolean;
    liveStage?: Forecast | null;
    onstage?: (stage: Forecast) => void;
    view: PlayerView;
    stock: CardStock;
    onorder?: (order: string[]) => void;
    onclose?: () => void;
  } = $props();

  const pending = $derived(view.game?.pendingTop);
  const forecast = $derived(pending?.t === "forecast" ? pending : null);
  const known = $derived(view.game?.peekedThreatCards ?? []);
  const source = $derived(forecast?.cards ?? (device ? known.slice(0, TRACKING_DEVICE_LIMIT) : known));
  const editable = $derived(!!onorder && !!forecast && forecast.seat === view.viewerSeat && source.length > 0);
  const owner = $derived(view.table.seats.find(s => s.seat === forecast?.seat));
  const decisionKey = $derived(editable ? JSON.stringify([view.viewer, view.viewerSeat, source.map(c => c.id)]) : null);
  const shared = $derived(liveStage && liveStage.seat === forecast?.seat && matchesForecast(liveStage, source) ? liveStage : undefined);
  let local = $state.raw<{ key: string; stage: Forecast }>();
  $effect.pre(() => {
    void decisionKey;
    local = undefined;
  });
  const draft = $derived(local?.key === decisionKey ? local.stage : shared);

  function publish(order: string[], picked?: string) {
    if (!decisionKey || !forecast) return;
    const stage: Forecast = { kind: "forecast", seat: forecast.seat, order, ...(picked && { picked }) };
    local = { key: decisionKey, stage };
    onstage?.(stage);
  }
  const cards = $derived(draft?.order?.map(id => source.find(c => c.id === id)!) ?? source);
  let spread = $state<HTMLElement>();
  watchLayout(() => spread, () => cards);
  const unchanged = $derived(cards.every((card, i) => card.id === source[i]?.id));
  let dragging = $state<string>();
  let destination = $state<number>();
  const rows = $derived(Math.ceil(cards.length / 6));

  function name(card: ThreatCard) {
    return pack.cityById[card.city].name + (card.kind === "infection" ? " · Infection" : "");
  }

  function move(id: string, to: number) {
    dragging = undefined;
    destination = undefined;
    const from = cards.findIndex(c => c.id === id);
    if (!editable || from < 0 || to < 0 || to >= cards.length) return;
    const next = cards.map(card => card.id);
    next.splice(to, 0, ...next.splice(from, 1));
    publish(next);
  }

  async function key(event: KeyboardEvent & { currentTarget: HTMLButtonElement }, id: string, i: number) {
    const to = event.key === "ArrowLeft" ? i - 1 : event.key === "ArrowRight" ? i + 1
      : event.key === "Home" ? 0 : event.key === "End" ? cards.length - 1 : null;
    if (to === null) return;
    event.preventDefault();
    const button = event.currentTarget;
    move(id, to);
    await tick();
    button.focus({ preventScroll: true });
  }
</script>

<section data-choreography bind:this={spread} aria-label="Threat deck"
  data-ping-fallback={forecast ? "hud:forecast deck:threat hud:supplies" : "deck:known-threats deck:threat hud:supplies"} {@attach feedback("ThreatSpread", () => ({ editable, count: cards.length }))}>
  <header>
    <h2>{forecast ? "Forecast" : device ? "Tracking Device" : "Known threats"}</h2>
    {#if cards.length}
      <RuleLinks topics={cards.some(c => c.kind === "infection") ? ["threats", "infection"] : ["threats", "incident"]} />
    {/if}
    {#if onclose}<button type="button" onclick={onclose}>Close</button>{/if}
  </header>
  {#if cards.length}
    <div class="tray">
      <ol style:--columns={Math.ceil(cards.length / rows)} style:--rows={rows}>
        {#each cards as card, i (card.id)}
          <!-- A local reorder keeps the original slot. Observers receive the ping too. -->
          <li data-motion={actor("slot", card.id)} data-ping={`${forecast ? "forecast" : "known"}-slot:${source.indexOf(card) + 1}`} class:target={destination === i}>
            <strong>{i === 0 ? "1 · Top" : i + 1}</strong>
            {#if editable && cards.length > 1}
              <button
                class="piece" data-briefing-step
                type="button"
                draggable="true"
                aria-label={`${name(card)}, ${i + 1} of ${cards.length}${i === 0 ? ", top" : ""}`}
                aria-pressed={draft?.picked === card.id}
                onclick={() => draft?.picked ? move(draft.picked, i) : publish(cards.map(c => c.id), card.id)}
                onkeydown={e => key(e, card.id, i)}
                ondragstart={e => {
                  publish(cards.map(c => c.id), card.id);
                  dragging = card.id;
                  e.dataTransfer?.setData("text/plain", String(i + 1));
                }}
                ondragover={e => {
                  if (!dragging) return;
                  e.preventDefault();
                  destination = i;
                }}
                ondragleave={() => { if (destination === i) destination = undefined; }}
                ondragend={() => { if (dragging) publish(cards.map(c => c.id)); dragging = undefined; destination = undefined; }}
                ondrop={e => {
                  e.preventDefault();
                  if (dragging) move(dragging, i);
                }}
              >
                <PlayingCard {stock} card={threatCard(card)} />
              </button>
            {:else}
              <div class="piece" class:picked={draft?.picked === card.id}><PlayingCard {stock} card={threatCard(card)} /></div>
            {/if}
          </li>
        {/each}
      </ol>
    </div>
  {:else}
    <p>{view.viewerSeat ? "No known cards on top." : "Only seated players can inspect the deck."}</p>
  {/if}
  <footer>
    {#if editable}
      {#if cards.length > 1}
        <p>{draft?.picked ? "Choose a position or use ← and → to move the card." : "Drag a card or use ← and → to move it."}</p>
        <button type="button" disabled={unchanged} onclick={() => publish(source.map(c => c.id))}>Reset</button>
      {/if}
      <button type="button" class="commit" data-briefing-step onclick={() => onorder?.(cards.map(c => c.id))}>Confirm order</button>
    {:else if forecast && owner}
      <p>{owner.name} chooses the order.</p>
    {/if}
  </footer>
</section>

<style>
  section {
    width: 100%; height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr) auto;
    padding: var(--space-5); gap: var(--space-4); color: var(--ink-primary);
    background: var(--surface-panel); box-shadow: var(--shadow-document);
    font-variant-numeric: tabular-nums;
  }
  header, footer { display: flex; align-items: center; gap: var(--space-4); }
  header { justify-content: space-between; }
  footer { justify-content: center; }
  h2 { font-family: var(--font-display); font-size: var(--font-size-display); font-weight: 700; }
  section > p { place-self: center; }
  .tray { container-type: size; display: grid; place-items: center; }
  ol {
    --width: min(var(--card-width-2xl), (100cqh / var(--rows) - var(--space-14)) * 5 / 7);
    display: grid; grid-template-columns: repeat(var(--columns), minmax(0, var(--width)));
    gap: var(--space-4); width: 100%; justify-content: center;
  }
  li { display: grid; gap: var(--space-2); }
  strong {
    justify-self: center; padding: 0 var(--space-3); font-size: var(--font-size-card-title);
    font-family: var(--font-display); letter-spacing: 0.05em; text-transform: uppercase;
  }
  li:first-child strong, .commit { background: var(--surface-saffron); color: var(--ink-paper); }
  button { cursor: pointer; }
  header button, footer button { padding: var(--space-2) var(--space-4); font-weight: 600; }
  button:disabled { opacity: 0.5; cursor: default; }
  header button:hover, footer button:enabled:hover { background: var(--signal-attention); color: var(--ink-paper); }
  .piece { transition: translate var(--duration-fast) var(--ease-mechanical); display: block; cursor: grab; border-radius: 3.5% / 2.5%; }
  .piece :global(*) { pointer-events: none; }
  div.piece { cursor: default; }
  button.piece:is(:hover,:focus-visible), .picked, .piece[aria-pressed="true"] { translate: 0 calc(-1 * var(--space-1)); }
  .target .piece, .picked, .piece[aria-pressed="true"] { outline: 0.2rem solid var(--signal-attention); outline-offset: var(--space-1); }
</style>
