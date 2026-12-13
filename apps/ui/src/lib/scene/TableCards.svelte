<script lang="ts">
  import { pack, type AtRiskCity } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { groups, threatResult, type Card } from "#lib/cards/catalog.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { CardStock } from "#lib/cards/print.ts";
  import { certainWithinLabel, percent, type DeckTally, type SupplyItem } from "#lib/cards/tally.ts";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import IncidentTrack from "./IncidentTrack.svelte";
  import EscalationSequence from "./EscalationSequence.svelte";
  import { cardAnchor, handSlot, type BoardMotion } from "./boardMotion.svelte.ts";
  import { deskToSheet, GAME_BOX, MONTH_TRACK, SHEET_SCALE } from "./layout.ts";
  import { PILES, type DeckPrompt, type Destination, type Pile } from "./cardMoves.ts";

  let { motion, assets, root, deckPrompt = null, tally, reserveItems, risks, slipDisabled = false, onriskhover, ondeck, onthreat, oninspect, onmonth, onbox }: {
    motion: BoardMotion;
    assets: CardStock;
    root: HTMLElement;
    deckPrompt?: DeckPrompt | null;
    tally?: DeckTally | null;
    reserveItems?: readonly SupplyItem[];
    risks?: readonly AtRiskCity[];
    slipDisabled?: boolean;
    onriskhover?: (active: boolean) => void;
    ondeck: () => void;
    onthreat: () => void;
    oninspect?: () => void;
    onmonth?: () => void;
    onbox?: () => void;
  } = $props();

  const riskCityCount = $derived(risks ? new Set(risks.map(r => r.city)).size : 0);

  let hoveredPile = $state<Pile | null>(null);
  $effect(() => {
    if (!deckPrompt) hoveredPile = null;
  });

  const surface = $derived(motion.table.surface!);
  const stock = $derived(motion.stock);
  const settled = $derived(motion.lastSettled?.game);
  const supplies = $derived(settled?.supplies ?? motion.board.supplies);
  const tokens = $derived((motion.table.previousBoard ?? motion.board).supplies?.incidentOutbreakTokens ?? supplies?.incidentOutbreakTokens);
  const hasCubes = $derived(reserveItems?.some(item => item.key === "cubes") ?? motion.board.pieces.some(piece => piece.cubes));
  const flight = $derived(motion.flight);
  type FacePile = Exclude<Pile, "player" | "threat" | "reserve">;
  let inspecting = $state.raw<{ card: Card; id: string; pile: FacePile; trigger: HTMLButtonElement }>();
  const threatSlipDisabled = $derived(slipDisabled || !!inspecting || !tally || !!flight || deckPrompt?.pile === "threat");
  $effect(() => {
    if (threatSlipDisabled) onriskhover?.(false);
  });
  const riskEvents = {
    onpointerenter: () => { if (!threatSlipDisabled) onriskhover?.(true); },
    onpointerleave: () => onriskhover?.(false),
    onfocusin: (event: FocusEvent) => {
      if (!threatSlipDisabled && event.target instanceof Element && event.target.matches(":focus-visible")) onriskhover?.(true);
    },
    onfocusout: () => onriskhover?.(false),
  };

  const monthBounds = $derived.by(() => {
    const start = surface.toScreen({ x: MONTH_TRACK.originX, y: MONTH_TRACK.originY });
    const end = surface.toScreen({
      x: MONTH_TRACK.originX + 12 * (MONTH_TRACK.cellW + MONTH_TRACK.gap) - MONTH_TRACK.gap,
      y: MONTH_TRACK.originY + MONTH_TRACK.cellH,
    });
    return { left: start.x, top: start.y, width: Math.max(0, end.x - start.x), height: Math.max(0, end.y - start.y) };
  });
  const boxBounds = $derived.by(() => {
    const halfW = (0.094 * 0.81) / 2 / SHEET_SCALE;
    const halfH = (0.062 * 0.81) / 2 / SHEET_SCALE;
    const center = deskToSheet(GAME_BOX.x, GAME_BOX.z);
    const start = surface.toScreen({ x: center.x - halfW, y: center.y - halfH });
    const end = surface.toScreen({ x: center.x + halfW, y: center.y + halfH });
    return { left: start.x, top: start.y, width: Math.max(0, end.x - start.x), height: Math.max(0, end.y - start.y) };
  });
  const escalation = $derived(flight?.from === "player" && flight.print.face.kind === "escalation");
  const drawingPlayer = $derived(!motion.pendingPair?.spectator && motion.pendingPair?.before.options.some(o => o.command.type === "DRAW_PLAYER_CARDS"));
  const drawingThreat = $derived(!motion.pendingReport?.spectator && motion.pendingReport?.before.options.some(o =>
    o.command.type === "DRAW_THREAT" || o.command.type === "FLIP_OPENING_THREAT"));
  const backs = {
    player: groups.find((g) => g.id === "cities")!.cards[0]!,
    threat: groups.find((g) => g.id === "threat")!.cards[0]!,
  };
  function endCardName(card: Card) {
    if (card.face.kind === "infection") return `${card.title} (Infection)`;
    if (card.face.kind === "satellite") return `${card.title} (Satellite)`;
    return card.title;
  }

  const piles = $derived([
    { key: "player", ping: "deck:player", label: "Player deck", print: backs.player, count: stock.player, click: ondeck },
    { key: "threat", ping: "deck:threat", label: "Threat deck", print: backs.threat, count: stock.threat, click: onthreat },
    { key: "playerDiscard", ping: "deck:player-discard", topId: stock.playerDiscard.at(-1)?.id, label: "Player discard", print: stock.playerDiscard.at(-1)?.print, count: stock.playerDiscard.length },
    { key: "threatDiscard", ping: "deck:threat-discard", topId: stock.threatDiscard.at(-1)?.id, label: "Threat discard", print: stock.threatDiscard.at(-1)?.print, count: stock.threatDiscard.length },
    { key: "end", ping: "deck:game-end", topId: stock.end.at(-1)?.id, label: "Game end area", print: stock.end.at(-1)?.print, count: stock.end.length },
    { key: "first", ping: "deck:first-draw", topId: stock.first.at(-1)?.id, label: stock.first.length > 1 ? "Two cards faceup" : "Card faceup", print: stock.first.at(-1)?.print, count: stock.first.length },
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
    const exposed = spread.slice(0, index).reduce((x, card) =>
      x + (card.print.face.kind === "infection" ? 0.96 : 0.32), 0.25);
    const open = { ...home, width, turn: 0, x: home.x + width * exposed };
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
    if (escalation) {
      read.x = surface.width * 0.29;
      read.y = surface.height * 0.49;
      read.width = Math.min(surface.width * 0.24, surface.height * 0.39);
      read.turn = -4;
    }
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
  <EscalationSequence scene={{ kind: "increase", progress: beat, ...motion.increase }} reduced={motion.table.reduced} />
{:else if escalation && progress > 0.29 && progress < 0.88}
  <EscalationSequence scene={{ kind: "draw", progress }} pursuit={motion.lastSettled?.game?.escalationIncludesPursuit} reduced={motion.table.reduced} />
{/if}
{#each spread.slice(0, -1) as card, i (card.id)}
  <div class="laid" style={position(discardSlot(i))} aria-hidden="true">
    <PlayingCard stock={assets} card={card.print} thumbnail />
  </div>
{/each}
{#each piles as item (item.key)}
  {@const back = item.key === "player" || item.key === "threat"}
  {@const count = item.key === "player" ? settled?.playerDeckCount : item.key === "threat" ? settled?.threatDeckCount : undefined}
  {@const print = item.print}
  {@const kind = print?.face.kind === "satellite" ? " · Satellite" : print?.face.kind === "infection" ? " · Infection" : print?.face.kind === "threat" ? " · City" : ""}
  {@const activePrompt = back && deckPrompt?.pile === item.key ? deckPrompt : null}
  {#if print && (back || item.count)}
    {@const countLabel = item.key === "end" && item.count > 1 ? ` · ${item.count}` : ""}
    {@const pose = item.key === "threatDiscard" && spread.length ? discardSlot(spread.length - 1) : pile(item.key)}
    {@const threatRisk = item.key === "threat" && (risks?.length ?? 0) > 0}
    {@const playerEmpty = item.key === "player" && tally?.player.turnsLeft === 0}
    {#snippet pileButton()}
      <button
        type="button" class="pile" class:prompted={!!activePrompt} class:empty={back && !item.count} class:risk={threatRisk}
        disabled={!activePrompt && (item.key === "player" ? drawingPlayer : item.key === "threat" && drawingThreat)}
        data-deck-action={activePrompt ? "" : undefined}
        data-ping={item.ping}
        data-ping-group={"topId" in item && item.topId ? `card:${item.topId}` : undefined}
        aria-keyshortcuts={activePrompt ? "Space" : undefined}
        aria-label={item.label + " · " + (back ? count ?? item.count : print.title + kind) + (countLabel ? countLabel + " cards" : "") + (activePrompt ? " · " + activePrompt.label : "")}
        style={back || item.key === "end" ? undefined : position(pose)} style:--depth={(item.count ? Math.min(9, Math.ceil(item.count / 5)) : 0) + "px"}
        onpointerenter={() => hoveredPile = item.key}
        onpointerleave={() => { if (hoveredPile === item.key) hoveredPile = null; }}
        onclick={(event) => {
          if (item.key === "threat") onriskhover?.(false);
          if (back) item.click();
          else inspecting = inspecting?.pile === item.key ? undefined : { card: print, id: stock[item.key].at(-1)!.id, pile: item.key, trigger: event.currentTarget };
        }}
        {@attach feedback("Table pile", () => ({ pile: item.key, count: item.count }))}
      >
        {#if item.count}
          <span aria-hidden="true"><PlayingCard stock={assets} card={print} reverse={back} thumbnail /></span>
        {/if}
        {#if back}
          <span class="deck-count" class:risk={threatRisk} class:hot={playerEmpty} aria-hidden="true">{count ?? item.count}</span>
        {:else if item.key === "end"}
          <span class="end-label">Game end{countLabel}</span>
        {/if}
      </button>
    {/snippet}
    {#if back}
      <div class="deck-pile" style={position(pose)} {...item.key === "threat" && riskEvents}>
        <InspectSlip palette={assets.palette} headline={item.label} placement="top" compact
          disabled={slipDisabled || !!inspecting || !tally || !!activePrompt || !!flight} trigger={pileButton}>
          {#if tally}
            <div class="deck-slip">
              {#if item.key === "player"}
                {@const esc = tally.player.escalation}
                <p>Turns left · <strong class:hot={tally.player.turnsLeft === 0}>{tally.player.turnsLeft}</strong></p>
                <p>Escalation · <strong class:hot={esc.hot}>{percent(esc.next)}</strong>{#if esc.within}{" "}({certainWithinLabel(esc.within, esc.withinTurns)}){/if}</p>
                {#if tally.player.satellite?.left}
                  <p>Satellite next · <strong>{percent(tally.player.satellite.next)}</strong></p>
                {/if}
              {:else}
                {@const top = tally.threat.layers[0]}
                <p>
                  Threat level <strong>{tally.threat.track.find(step => step.current)?.level}</strong>{#if tally.threat.draws}{" "}· {tally.threat.draws} to draw{:else}{" "}· Threat draw skipped{/if}
                </p>
                {#if top?.ordered && tally.threat.draws}
                  <p>Next · {top.entries.slice(0, tally.threat.draws).map(e => e.name).join(", ")}</p>
                {:else if top?.ordered}
                  <p>Known top · {top.entries.slice(0, 2).map(e => e.name).join(", ")}</p>
                {:else if tally.threat.layers.length > 1 && top && top.odds > 0 && tally.threat.draws}
                  <p>Top {top.entries.length} · {percent(top.odds)} each</p>
                {/if}
                {#if risks?.length}
                  <ul class="slip-risks">
                    {#each risks.slice(0, 5) as risk (risk.kind + risk.city)}
                      <li><InlineSymbol id={risk.kind} /><span><strong>{pack.cityById[risk.city].name}</strong> · {percent(risk.odds)} {risk.kind}</span></li>
                    {/each}
                  </ul>
                  {#if risks.length > 5}<p>+{risks.length - 5} more at risk</p>{/if}
                {/if}
              {/if}
              <p class="slip-more">Click to inspect decks</p>
            </div>
          {/if}
        </InspectSlip>
      </div>
    {:else if item.key === "end"}
      <div class="end-pile" style={position(pose)}>
        <InspectSlip palette={assets.palette} headline={item.label} placement="top" compact
          disabled={slipDisabled || !!inspecting} trigger={pileButton}>
          <p>Set aside until game end. Click to inspect {endCardName(print)}.</p>
          {#if item.count > 1}
            <p>Underneath · {stock.end.slice(0, -1).reverse().map(card => endCardName(card.print)).join(", ")}</p>
          {/if}
        </InspectSlip>
      </div>
    {:else}
      {@render pileButton()}
    {/if}
  {/if}
{/each}

{#if deckPrompt && stock[deckPrompt.pile] > 0 && hoveredPile !== deckPrompt.pile}
  {@const pose = pile(deckPrompt.pile)}
  {@const laid = deckPrompt.pile === "threat" && spread.length ? discardSlot(0) : null}
  {@const margin = remToPx(7.5)}
  {@const clampedX = Math.max(margin, Math.min(surface.width - margin, pose.x))}
  <div
    class="deck-prompt"
    aria-hidden="true"
    data-ambient-animation
    style:left={pxToRem(clampedX)}
    style:top={pxToRem(laid ? laid.y - laid.width * 0.7 : pose.y - pose.width * 0.7)}
    style:--arrow-shift={pxToRem(pose.x - clampedX)}
  >
    <span>{deckPrompt.label}</span>
  </div>
{/if}

{#if onmonth}
  <button
    type="button"
    class="board-access"
    data-ping="hud:calendar"
    aria-label="Open calendar and statistics"
    style:left={monthBounds.left + "px"}
    style:top={monthBounds.top + "px"}
    style:width={monthBounds.width + "px"}
    style:height={monthBounds.height + "px"}
    onclick={onmonth}
  ></button>
{/if}
{#if onbox}
  <button
    type="button"
    class="board-access"
    data-ping="hud:box"
    aria-label="Open game box"
    style:left={boxBounds.left + "px"}
    style:top={boxBounds.top + "px"}
    style:width={boxBounds.width + "px"}
    style:height={boxBounds.height + "px"}
    onclick={onbox}
  ></button>
{/if}

{#if supplies}
  {@const reserve = pile("reserve")}
  <div class="status-stack" style:left={reserve.x + "px"} style:top={reserve.y + "px"}>
    <InspectSlip palette={assets.palette} headline="Pieces in reserve" align="right" placement="bottom" disabled={slipDisabled || !reserveItems?.length}>
      {#snippet trigger()}
        <button class="reserve" type="button" data-ping="hud:supplies" aria-label="Inspect supplies" onclick={oninspect}>
          {#key supplies.agents}<span data-ink class:warn={supplies.agents < 4}><InlineSymbol id="agent" />{supplies.agents}</span>{/key}
          <IncidentTrack {motion} left={tokens ?? supplies.incidentOutbreakTokens} />
          {#if supplies.diseaseCubes || hasCubes}
            {#key supplies.diseaseCubes}<span data-ink class:warn={supplies.diseaseCubes < 4}><InlineSymbol id="medusa" />{supplies.diseaseCubes}</span>{/key}
          {/if}
        </button>
      {/snippet}
      {#if reserveItems?.length}
        <ul class="slip-list">
          {#each reserveItems as item (item.key)}
            {@const remaining = item.key === "incidents" ? tokens ?? item.count : item.count}
            <li class:warn={item.key === "incidents" ? remaining <= 2 : item.warn}>
              <InlineSymbol id={item.icon} /><span>{item.label}</span><b>{remaining}</b>
            </li>
          {/each}
        </ul>
      {/if}
    </InspectSlip>
    {#if risks?.length}
      <InspectSlip palette={assets.palette} headline="Primed flashpoints" tone="refusal" align="right" placement="bottom" compact disabled={slipDisabled}>
        {#snippet trigger()}
          <button
            class="risk-pill"
            type="button"
            aria-label={`${riskCityCount} ${riskCityCount === 1 ? "city" : "cities"} at risk · Open Field supplies`}
            {...riskEvents}
            onclick={() => { onriskhover?.(false); oninspect?.(); }}
          >
            <InlineSymbol id={risks.some(r => r.kind === "outbreak") ? "outbreak" : "incident"} />
            {riskCityCount} at risk
          </button>
        {/snippet}
        <ul class="slip-risks">
          {#each risks.slice(0, 8) as risk (risk.kind + risk.city)}
            <li>
              <InlineSymbol id={risk.kind} />
              <span><strong>{pack.cityById[risk.city].name}</strong> · {percent(risk.odds)} {risk.kind}{risk.chainCities.length ? ` → ${risk.chainCities.map(id => pack.cityById[id].name).join(", ")}` : ""}</span>
            </li>
          {/each}
        </ul>
        {#if risks.length > 8}
          <p class="slip-more">+{risks.length - 8} more · Click for full list</p>
        {/if}
      </InspectSlip>
    {/if}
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
  .shuffle {
    position: absolute; pointer-events: none; z-index: var(--z-draw);
    text-align: center; color: var(--surface-manila); font-variant-numeric: tabular-nums;
    translate: -50% -23vh; padding: var(--space-2) var(--space-4); background: var(--ink-stamp-soviet);
  }
  .shuffle strong {
    font-weight: 800; font-size: var(--font-size-display); line-height: 1.1; font-family: var(--font-display); text-transform: uppercase;
  }
  .laid { pointer-events: none; box-shadow: var(--shadow-slip); }
  .pile, .flight, .laid, .inspection { position: absolute; aspect-ratio: 5 / 7; }
  .pile {
    cursor: pointer; border-radius: 4%; background: var(--surface-manila); box-shadow: 0 var(--depth) var(--surface-manila-deep), var(--shadow-lifted);
  }
  .pile.empty {
    background: color-mix(in srgb, var(--surface-desk) 55%, transparent);
    border: 1px solid var(--border-subtle);
    box-shadow: none;
  }
  .pile.risk {
    box-shadow: 0 var(--depth) var(--surface-manila-deep), 0 0 0 2px var(--ink-stamp-soviet), var(--shadow-lifted);
  }
  .pile.empty.risk {
    border-color: var(--ink-stamp-soviet);
    box-shadow: 0 0 0 1px var(--ink-stamp-soviet);
  }
  .deck-pile, .end-pile { position: absolute; display: grid; }
  .deck-pile .pile, .end-pile .pile { position: relative; width: 100%; }
  .end-label {
    position: absolute; left: calc(100% + var(--space-1-5)); top: 50%; translate: 0 -50%;
    padding: var(--space-1) var(--space-1); white-space: nowrap;
    background: var(--surface-chrome); color: var(--surface-manila); box-shadow: var(--shadow-slip);
    font-family: var(--font-display); font-size: var(--font-size-label); font-weight: 700; font-variant-numeric: tabular-nums;
    text-transform: uppercase; letter-spacing: 0.04em;
  }
  .pile { transition: box-shadow var(--duration-fast), translate var(--duration-fast); }
  .deck-pile { z-index: 1; }
  .deck-count {
    position: absolute; right: var(--space-1); bottom: var(--space-1);
    padding: var(--space-0-5) var(--space-1); background: var(--surface-manila); color: var(--ink-paper);
    box-shadow: var(--shadow-slip); font-size: var(--font-size-label); font-weight: 700;
    font-variant-numeric: tabular-nums; line-height: 1.15;
  }
  .deck-count.risk, .deck-count.hot {
    background: var(--ink-stamp-soviet); color: var(--surface-manila);
  }
  .board-access {
    position: absolute; z-index: 1; background: transparent; pointer-events: none;
  }
  .board-access:focus-visible {
    outline: 2px solid var(--signal-attention); outline-offset: 2px;
  }
  .deck-slip { display: grid; gap: var(--space-0-5); font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .deck-slip .hot { color: var(--ink-stamp-soviet); }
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
  .status-stack {
    position: absolute; transform: translate(-50%, -0.875rem);
    display: flex; flex-direction: column; align-items: center; gap: var(--space-1);
    z-index: var(--z-hud);
  }
  .reserve {
    display: flex; gap: var(--space-2);
    background: var(--surface-manila); box-shadow: var(--shadow-slip); padding: var(--space-1) var(--space-2-5);
    border: 1px solid var(--border-paper);
    color: var(--ink-paper); font-size: var(--font-size-body); font-weight: 600; font-variant-numeric: tabular-nums;
    cursor: pointer; white-space: nowrap;
  }
  .reserve:hover, .reserve:focus-visible, .risk-pill:hover, .risk-pill:focus-visible { outline: 2px solid var(--signal-attention); outline-offset: 2px; }
  .reserve span { display: inline-flex; align-items: center; gap: var(--space-1); }
  .reserve .warn { color: var(--ink-stamp-soviet); font-weight: 700; }
  .risk-pill {
    display: inline-flex; align-items: center; gap: var(--space-1);
    background: var(--ink-stamp-soviet); color: var(--surface-manila);
    box-shadow: var(--shadow-slip); padding: var(--space-0-5) var(--space-2);
    font-family: var(--font-display); font-size: var(--font-size-label); font-weight: 700;
    letter-spacing: 0.04em; text-transform: uppercase; font-variant-numeric: tabular-nums;
    cursor: pointer; white-space: nowrap;
  }
  .slip-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-0-5) var(--space-3); font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .slip-list li { display: flex; align-items: center; gap: var(--space-1); white-space: nowrap; }
  .slip-list li b { margin-left: auto; font-weight: 700; }
  .slip-list li.warn { color: var(--ink-stamp-soviet); font-weight: 700; }
  .slip-risks { display: grid; gap: var(--space-0-5); font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .slip-risks li { display: flex; align-items: baseline; gap: var(--space-1); }
  .slip-more { margin-top: var(--space-1); font-size: var(--font-size-label); color: var(--ink-paper-muted); }
</style>
