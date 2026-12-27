<script lang="ts">
  import type { BoardRiskSpotlight } from "#lib/scene/citySignals.ts";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { AFFILIATIONS, type AtRiskCity, type CityId, type PlayerView, type SeatId } from "@repo/game";
  import { onDestroy, onMount, untrack, type Snippet } from "svelte";
  import { attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { DeckTally, HoverCardFact } from "#lib/cards/tally.ts";
  import { satelliteEffect } from "#lib/cards/catalog.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { passportForSeat, seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { BoardMotion, handSlot } from "#lib/scene/boardMotion.svelte.ts";
  import { TurnInterlude } from "@stefan.inc/boardgame-engine/svelte";
  import OperativeProfile from "./OperativeProfile.svelte";
  import { personOf } from "./orders.ts";
  import type { Clearances } from "#lib/scene/framing.ts";
  import { MapView } from "#lib/scene/mapView.svelte.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import type { CityPick } from "#lib/scene/parts/BoardPieces.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { provideMonthHover } from "#lib/scene/parts/MonthTrack.svelte";
  import TableCards from "#lib/scene/TableCards.svelte";
  import type { DeckPrompt, InspectablePile } from "#lib/scene/cardMoves.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import TableLesson from "#lib/tutorial/TableLesson.svelte";
  import { inTray, visibleSupply } from "#lib/scene/supplyShelf.ts";
  import { CITY_DECK, type Table } from "#lib/scene/table.svelte.ts";

  let {
    table,
    panels,
    showReset,
    covered = false,
    cityOnly = false,
    pieceTargets,
    targeting = false,
    routesFrom,
    choosing = false,
    deckPrompt = null,
    resumeOrders,
    assets,
    session,
    view,
    legalCities,
    cityHint,
    cityTelemetry,
    ringLeft,
    tally,
    onreserve,
    risks,
    riskSpotlights,
    highlightedSeat,
    deckSheet,
    onriskhover,
    oncity,
    onperson,
    ondeck,
    onbox,
    onmonth,
    onthreat,
    oninspect,
  }: {
    table: Table;
    panels?: Clearances;
    showReset?: boolean;
    covered?: boolean;
    cityOnly?: boolean;
    pieceTargets?: ReadonlyMap<string, unknown>;
    targeting?: boolean;
    routesFrom?: CityId;
    choosing?: boolean;
    deckPrompt?: DeckPrompt | null;
    resumeOrders?: () => void;
    assets: DeskAssetBundle;
    session: SessionView;
    view: PlayerView;
    legalCities: ReadonlySet<CityId>;
    cityHint?: (city: CityId) => string | undefined;
    ringLeft?: boolean;
    cityTelemetry?: (city: CityId) => readonly HoverCardFact[];
    tally?: DeckTally | null;
    onreserve?: () => void;
    risks?: readonly AtRiskCity[];
    riskSpotlights?: readonly BoardRiskSpotlight[];
    highlightedSeat?: SeatId | null;
    deckSheet?: Snippet<[InspectablePile]>;
    onriskhover?: (active: boolean) => void;
    oncity: CityPick;
    onperson: (seat: SeatId) => void;
    ondeck: () => void;
    onmonth: (month: number) => void;
    onthreat: () => void;
    onbox?: () => void;
    oninspect?: () => void;
  } = $props();

  const targets = $derived.by(() => {
    const marks = table.overlay.poses.targets!;
    return CITY_DECK.flatMap(city => marks[city]! > 0 ? [{ city, kind: "target" as const, pct: marks[city]! }] : []);
  });
  const activeSpotlights = $derived(riskSpotlights?.length ? [...targets, ...riskSpotlights] : targets);
  const motion = untrack(() => new BoardMotion(table));
  const guide = getGuide();
  const inspected = $derived(motion.lastSettled?.game ?? view.game);
  const seats = $derived(view.game?.seats.map((id) => passportForSeat(view, id)) ?? []);
  let anchor = $state<HTMLDivElement>();
  const root = $derived(anchor?.parentElement);
  const navigation = new MapView(() => !covered && !root?.querySelector("[data-inking]"), () => table.reduced);
  export function pan(key: string) { return navigation.pan(key); }
  export function mapMoved() { return navigation.away; }
  export function fitMap() { if (!covered) navigation.reset(); }
  $effect(() => {
    if (covered || choosing) navigation.stop();
  });
  let revision: string | undefined;
  let applied: PlayerView | undefined;
  let disconnected: PlayerView | undefined;

  $effect.pre(() => {
    void covered;
    void cityOnly;
    untrack(() => table.hover(null));
  });

  /** The loose tokens in the tray, as of the pieces that have landed. */
  export function tray() {
    return motion.board.shelf.filter(group => inTray(group.item))
      .map(group => visibleSupply(group.item, motion.table.previousBoard?.shelf));
  }

  export function visibleStock() {
    return motion.stock;
  }

  export function handMotion(seat: SeatId) {
    const flight = motion.flight;
    const outgoing = motion.waiting.filter(move => typeof move.from === "object" && move.from.seat === seat);
    if (flight && typeof flight.from === "object" && flight.from.seat === seat) outgoing.unshift(flight);
    const arrivals = motion.reserved.filter(move => typeof move.to === "object" && move.to.seat === seat);
    if (!outgoing.length && !arrivals.length) return;
    // A later pickup of the same card cannot hide the one landing now.
    const pending = (move: typeof outgoing[number]) => move.arrival && arrivals.includes(move.arrival);
    const arriving = flight && arrivals.includes(flight) ? flight.id : undefined;
    const passing = outgoing.filter(move => move.throughHand && (!pending(move) || move.arrival === flight));
    return {
      held: outgoing.some(move => !move.throughHand || !pending(move)),
      arriving,
      queued: arrivals.filter(move => move.id !== arriving).map(move => move.id),
      passing: passing.map(move => ({ id: move.id, print: move.print, lifted: move === flight })),
    };
  }

  export function pendingDraw() {
    const prior = motion.pendingDraw;
    const pair = motion.pendingPair;
    return prior && pair?.view.game ? { ...prior, players: landedHands(prior, pair.view.game, pair.flights) } : prior;
  }

  export function pendingPair() {
    return motion.pendingPair?.before;
  }

  export function pendingReport() {
    const batch = motion.pendingReport;
    if (!batch) return;
    const { before, view } = batch;
    if (batch.hold !== "deal") return { view: before, dealing: false, placement: motion.placement };
    const game = before.game!;
    const players = landedHands(game, view.game!, batch.flights);
    const playerDiscard = view.game!.playerDiscard.filter(card => motion.stock.playerDiscard.some(item => item.id === card.id));
    const visible = { ...game, players, playerDiscard, playerDeckCount: motion.stock.player };
    return { view: { ...before, game: visible }, dealing: true };
  }

  type Game = NonNullable<PlayerView["game"]>;
  function landedHands(game: Game, after: Game, flights: typeof motion.reserved) {
    const players = { ...game.players };
    // A queued exchange can carry one of these same prints to the next player.
    const arrivals = flights.filter(move => motion.reserved.includes(move));
    for (const seat of game.seats) {
      const owed = new Set(arrivals.filter(move => typeof move.to === "object" && move.to.seat === seat).map(move => move.id));
      const player = players[seat];
      const dealt = after.players[seat];
      const hand = dealt.hand.filter(({ id }) => !owed.has(id));
      const cards = { ...dealt.assembly.cards };
      for (const id of AFFILIATIONS) cards[id] = cards[id].filter(card => !owed.has(card));
      players[seat] = { ...player, hand, assembly: { ...player.assembly, cards } };
    }
    return players;
  }

  export function payment() {
    return motion.payment;
  }

  export function revealing() {
    return motion.revealing;
  }

  export function turnPending() {
    return motion.turnPending;
  }

  export function lastSettled() {
    return motion.lastSettled;
  }

  export function movingTeam() {
    return motion.movingTeam;
  }

  export function cleanupPacket() {
    const flight = motion.flight;
    if (flight?.from !== "end" || !flight.packet) return;
    return { count: flight.packet.length, reserve: flight.to === "reserve" };
  }

  export function resolving() {
    return motion.busy;
  }

  function ignore() {}

  const selectCity: CityPick = (city, ...piece) => {
    if (!cityOnly || legalCities.has(city) || (piece[0] && pieceTargets?.has(piece[0]))) oncity(city, ...piece);
  };

  let cards = $state<TableCards>();
  provideMonthHover(month => cards?.previewMonth(month));
  function inspect() {
    if (cityOnly) return;
    if (oninspect) oninspect();
    else cards?.inspectThreat();
  }

  $effect(() => {
    if (!root) return;
    const element = root;
    return session.onTransition((cues, next, previousRevision) => {
      const continuous = revision === previousRevision;
      revision = session.revision;
      applied = next;
      if (disconnected || !continuous) {
        disconnected = undefined;
        motion.restore(next);
      } else motion.accept(cues, next, element, !!session.readOnly);
    });
  });

  $effect.pre(() => {
    const next = view;
    const current = session.revision;
    const element = root;
    if (!element) return;
    if (session.mode === "join" && session.status !== "connected") {
      disconnected = next;
      untrack(() => motion.restore(next));
      return;
    }
    const reconnect = disconnected && disconnected !== next;
    const sameView = session.readOnly ? applied === next : applied?.viewer === next.viewer;
    if (!reconnect && revision === current && sameView) return;
    revision = current;
    applied = next;
    disconnected = undefined;
    untrack(() => motion.restore(next));
  });

  $effect(() => {
    if (!root) return;
    void view;
    const held: HTMLElement[] = [];
    for (const card of motion.showing) {
      const button = handSlot(root, card.hand, card.id);
      if (!button) continue;
      button.dataset.showingCard = "";
      held.push(button);
    }
    return () => { for (const button of held) delete button.dataset.showingCard; };
  });

  onMount(() => attachStageRaf(motion.captions, undefined, "reading"));
  $effect(() => {
    motion.effects.stage.speed = session.playbackRate;
    motion.captions.speed = session.playbackRate;
  });
  onDestroy(() => motion.dispose());
</script>

<svelte:document onvisibilitychange={() => { if (document.hidden) motion.restore(view); }} />
<div bind:this={anchor} class={['board', { dragging: navigation.dragging }]} {@attach navigation.attach} aria-busy={motion.busy} inert={covered}
  {@attach feedback("BoardSurface", () => ({ covered, cityOnly, targeting, busy: motion.busy }))}>
  <Desk
    {table} {navigation} {panels} {showReset} {...assets} ambient="off" boardPieces={motion.board.pieces} shelf={motion.board.shelf} mapStickers={motion.board.stickers}
    showGameBox={!!view.game} openedBoxesCount={view.campaign.openedBoxes.length}
    visibleSeats={seats} highlightedSeat={highlightedSeat ? passportForSeat(view, highlightedSeat) : null} satellites={motion.board.satellites} checkpoints={motion.board.checkpoints}
    explosions={motion.effects.explosions} cameraShake={motion.effects.cameraShake}
    {cityOnly} cities={inspected?.cities} inspectionSatellites={inspected?.satellites.map(region => ({ region }))} {cityHint} {cityTelemetry} {ringLeft} {legalCities} {routesFrom} riskSpotlights={activeSpotlights} onmonth={cityOnly ? ignore : onmonth} onthreat={inspect}
    oncityclick={selectCity} ondeckclick={cityOnly ? ignore : ondeck} ongameboxclick={cityOnly ? undefined : onbox}
    onpawnclick={(color) => {
      const seat = seatForPassport(view, color);
      if (!seat) return;
      const here = view.game?.players[seat].location;
      if (pieceTargets?.has(seat)) return onperson(seat);
      if (here && (cityOnly || (targeting && legalCities.has(here)))) selectCity(here);
      else onperson(seat);
    }}
  />
  {#if root && table.surface && view.game}
    <div style="display: contents" inert={cityOnly}>
      <TableCards bind:this={cards} {view} {onmonth} {root} {motion} {assets} {panels} deckPrompt={covered || cityOnly ? null : deckPrompt} {tally} onreserve={onreserve ?? oninspect} {risks} {riskSpotlights} {deckSheet} slipDisabled={choosing || covered || cityOnly} {onriskhover} {ondeck} {onthreat} {oninspect} showBox={!!onbox} />
    </div>
  {/if}
  {#if guide && !session.readOnly}
    <TableLesson {view} {guide} frame={anchor} palette={assets.palette} {table} {panels} {resumeOrders} hidden={covered || motion.busy} />
  {/if}
</div>

{#if motion.introduction}
  {const intro = $derived(motion.introduction)}
  {const seat = $derived(intro.view.game!.active)}
  {const name = $derived(personOf(intro.view, seat))}
  {const rate = $derived(Math.max(0.25, session.playbackRate))}
  {#key intro}
    <TurnInterlude data-turn-intro="" {name} color={assets.palette.seat[passportForSeat(intro.view, seat)].color}
      mine={!session.readOnly && seat === intro.view.viewerSeat}
      originSelector={`[data-seat="${seat}"] .person`}
      growMs={300 / rate} holdMs={1150 / rate} shrinkMs={245 / rate} ondone={intro.done}>
      <OperativeProfile view={intro.view} {seat} palette={assets.palette} />
    </TurnInterlude>
  {/key}
{/if}

<div role="status">
  {#if motion.launches.length && motion.captions.poses.launch!.opacity}
    <div class="launch" style:opacity={motion.captions.poses.launch!.opacity}>
      {#each motion.launches as region (region)}
        <strong><InlineSymbol id="satellite" /> Satellite launched</strong>
        {satelliteEffect(region)}
      {/each}
    </div>
  {/if}
</div>

<style>
  :global(.table:has([data-turn-intro]) .slip-popover) { visibility: hidden; }
  :global([data-turn-intro] .kicker) { font-size: var(--font-size-label); }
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
  .board.dragging { cursor: grabbing; }
  .board {
    position: absolute;
    inset: 0;
    overflow: clip;
    overscroll-behavior: contain;
    touch-action: none;
  }
  :global([data-showing-card] > *) { visibility: hidden; }
</style>
