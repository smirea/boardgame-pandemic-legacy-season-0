<script lang="ts">
  import { onDestroy, type Snippet } from "svelte";
  import { pack, type PlayerView, type AtRiskCity } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { groups, threatResult, type Card } from "#lib/cards/catalog.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { CardStock } from "#lib/cards/print.ts";
  import type { BoardRiskSpotlight } from "./parts/BoardPieces.svelte";
  import { drawWindow, percent, riskDetail, type DeckTally } from "#lib/cards/tally.ts";
  import { pxToRem, rootFontSizePx } from "#lib/design/tokens.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { AnchoredPopover } from "@stefan.inc/boardgame-engine/svelte";
  import MissionCalendar from "#lib/game/MissionCalendar.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import GameEndPile, { gameEndPose } from "./GameEndPile.svelte";
  import { CRITICAL_AGENTS, visibleSupply } from "./supplyShelf.ts";
  import IncidentTrack from "./IncidentTrack.svelte";
  import EscalationSequence from "./EscalationSequence.svelte";
  import { cardAnchor, handSlot, type BoardMotion } from "./boardMotion.svelte.ts";
  import { deskToSheet, GAME_BOX, MONTH_TRACK, SHEET_SCALE } from "./layout.ts";
  import { PILES, THREAT_READ, type DeckPrompt, type Destination, type InspectablePile, type Pile } from "./cardMoves.ts";

  let { view, onmonth, motion, assets, root, deckPrompt = null, tally, onreserve, risks, riskSpotlights = [], deckSheet, slipDisabled = false, onriskhover, ondeck, onthreat, oninspect, showBox }: {
    view: PlayerView;
    onmonth: (month: number) => void;
    motion: BoardMotion;
    assets: CardStock;
    root: HTMLElement;
    deckPrompt?: DeckPrompt | null;
    tally?: DeckTally | null;
    onreserve?: () => void;
    riskSpotlights?: readonly BoardRiskSpotlight[];
    risks?: readonly AtRiskCity[];
    deckSheet?: Snippet<[InspectablePile]>;
    slipDisabled?: boolean;
    onriskhover?: (active: boolean) => void;
    ondeck: () => void;
    onthreat: () => void;
    oninspect?: () => void;
    showBox: boolean;
  } = $props();

  const heatmap = $derived(Map.groupBy(riskSpotlights.filter(r => r.kind !== "card" && r.kind !== "target"), r => r.city));
  const riskCityCount = $derived(risks ? new Set(risks.map(r => r.city)).size : 0);

  // Orders owns manual advances, including the delayed fallback when auto-begin stalls.
  const nextStep = '[data-orders] button[data-ping="action:next"][aria-keyshortcuts="Space"]:enabled:not([inert] *)';
  let manual = $state("");
  $effect(() => {
    manual = "";
    if (slipDisabled || deckPrompt || motion.busy || !(view.game?.pendingTop?.t === "escalation" ||
      view.phase === "playing.surveillance" || view.phase === "playing.draw" || view.phase === "playing.threat")) return;
    const orders = root.querySelector("[data-orders]");
    if (!orders) return;
    const sync = () => { manual = root.querySelector(nextStep)?.textContent?.trim() ?? ""; };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(orders, { childList: true, subtree: true, characterData: true, attributeFilter: ["aria-keyshortcuts", "disabled", "inert"] });
    for (let parent = orders.parentElement; parent; parent = parent.parentElement) {
      observer.observe(parent, { attributeFilter: ["inert"] });
    }
    return () => observer.disconnect();
  });
  function advance() {
    spot(false);
    pinned = undefined;
    if (deckPrompt?.pile === "player") ondeck();
    else if (deckPrompt?.pile === "threat") onthreat();
    else if (manual) root.querySelector<HTMLButtonElement>(nextStep)?.click();
  }

  const surface = $derived(motion.table.surface!);
  const stock = $derived(motion.stock);
  const settled = $derived(motion.lastSettled?.game);
  const supplies = $derived(settled?.supplies ?? motion.board.supplies);
  const tokens = $derived((motion.table.previousBoard ?? motion.board).supplies?.incidentOutbreakTokens ?? supplies?.incidentOutbreakTokens);
  const shelf = $derived(motion.board.shelf);
  const upperShelf = $derived(shelf.filter(group => group.item.miniature !== "agent"));
  const previousShelf = $derived(motion.table.previousBoard?.shelf);
  const shelfOrigin = $derived(surface.toScreen({ x: MONTH_TRACK.originX, y: MONTH_TRACK.originY + MONTH_TRACK.cellH }));
  const flight = $derived(motion.flight);
  let inspecting = $state.raw<{ card: Card; id: string; trigger: HTMLButtonElement }>();
  const pileSlipDisabled = $derived(slipDisabled || !!inspecting || !tally || !!flight);
  let spotting = $state(false);
  let unspot: ReturnType<typeof setTimeout> | undefined;
  function spot(active: boolean) {
    clearTimeout(unspot);
    if (spotting === active) return;
    spotting = active;
    onriskhover?.(active);
  }
  $effect(() => {
    if (pileSlipDisabled) spot(false);
  });
  onDestroy(() => clearTimeout(unspot));
  const riskEvents = {
    onpointerenter: () => { if (!pileSlipDisabled) spot(true); },
    // A flight can end under a resting pointer, so the next movement counts as entering.
    onpointermove: () => { if (!pileSlipDisabled) spot(true); },
    // The pointer has the same 140 ms as the sheet to cross the gap into it.
    onpointerleave: () => {
      clearTimeout(unspot);
      unspot = setTimeout(() => spot(false), 140);
    },
  };

  let calendarAnchor = $state<HTMLElement>();
  let calendarOpen = $state(false);
  let preview = $state(0);
  let trackHot = false;
  let sheetHot = false;
  let leaveTrack: ReturnType<typeof setTimeout> | undefined;
  function closeCalendarLater() {
    clearTimeout(leaveTrack);
    leaveTrack = setTimeout(() => {
      if (!trackHot && !sheetHot) calendarOpen = false;
    }, 140);
  }
  export function previewMonth(month: number | null) {
    clearTimeout(leaveTrack);
    if (month === null) {
      trackHot = false;
      if (!sheetHot) closeCalendarLater();
    } else if (!slipDisabled && !motion.busy) {
      trackHot = true;
      preview = month;
      calendarOpen = true;
    }
  }
  $effect(() => {
    if (slipDisabled || motion.busy) {
      clearTimeout(leaveTrack);
      trackHot = false;
      sheetHot = false;
      calendarOpen = false;
    }
  });
  onDestroy(() => clearTimeout(leaveTrack));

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
  let pinned = $state<"player" | "threat" | "reserve" | "risk">();
  function toggle(key: NonNullable<typeof pinned>) {
    pinned = pinned === key ? undefined : key;
  }
  export function inspectThreat() {
    toggle("threat");
  }

  const piles = $derived([
    { key: "player", ping: "deck:player", label: "Player deck", print: backs.player, count: stock.player, click: ondeck },
    { key: "threat", ping: "deck:threat", label: "Threat deck", print: backs.threat, count: stock.threat, click: onthreat },
  ] as const);
  const discards = [
    { key: "playerDiscard", ping: "deck:player-discard", label: "Player discard" },
    { key: "threatDiscard", ping: "deck:threat-discard", label: "Threat discard" },
  ] as const;
  const first = $derived(stock.first.at(-1));

  type Pose = { x: number; y: number; width: number; turn: number; flip: number };
  function pile(key: Pile): Pose {
    const spot = PILES[key];
    const { x, y } = surface.toScreen(spot);
    const width = surface.toScreen({ ...spot, x: spot.x + (key === "first" ? 94 : 84) }).x - x;
    return { x, y, turn: spot.turn, width, flip: 0 };
  }
  function endpoint(place: Destination, id: string, source?: ReturnType<typeof cardAnchor>): Pose {
    if (typeof place === "string" && !source) {
      if (place === "reserve" && flight?.print.face.kind === "symptom") {
        const card = shelf.find(group => group.item.miniature === "symptom")?.slots[0];
        if (card) return sized({ ...card, width: 18 });
      }
      const spot = pile(place);
      if (place !== "end") return spot;
      const offset = gameEndPose(id, spot.width);
      return { ...spot, x: spot.x + offset.x, y: spot.y + offset.y, turn: offset.turn };
    }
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
  function sized(spot: { x: number; y: number; width: number }): Pose {
    const { x, y } = surface.toScreen(spot);
    return { x, y, width: surface.toScreen({ ...spot, x: spot.x + spot.width }).x - x, turn: 0, flip: 0 };
  }
  // Keep every landing fixed as the stack grows. The second opening column clears the dock.
  const columnSize = 5;
  const slots = $derived.by(() => {
    const rem = rootFontSizePx();
    const width = 3.75 * rem;
    const left = Math.min(surface.width - 33.5 * rem, Math.max(7 * rem, pile("threatDiscard").x + rem));
    return Array.from({ length: motion.rowSize }, (_, index) => {
      const column = Math.floor(index / columnSize);
      const rows = Math.min(columnSize, motion.rowSize - column * columnSize);
      const bottom = surface.height - (column ? 14.75 : 11.25) * rem;
      return {
        x: left + column * 7.625 * rem,
        y: bottom - width * 0.7 - (rows - 1 - index % columnSize) * 1.4375 * rem,
        width, turn: index % 2 ? 1.5 : -1.5, flip: 0,
      };
    });
  });
  function discardSlot(index: number) {
    const open = slots[index]!;
    return motion.gathering ? between(open, pile("threatDiscard"), beat, 0) : open;
  }

  const moving = $derived.by(() => {
    if (!flight) return;
    const { from, to, id, source, bottom } = flight;
    const start = endpoint(from, id, source);
    const onward = motion.waiting.find(move => move.arrival === flight);
    const end = flight.rowSize ? discardSlot(spread.length) : endpoint(to, id, onward?.throughHand ? undefined : onward?.source);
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
    if (flight.deal || (from === "player" && typeof to === "object" && !flight.turnDraw)) return between(start, end, p);
    const read = from === "threat" ? sized(THREAT_READ) : {
      x: surface.width * 0.43, y: surface.height * 0.46, turn: 0, flip: 0,
      width: Math.min(surface.width * 0.18, surface.height * 0.235),
    };
    if (flight.turnDraw) {
      read.x = surface.width * 0.35;
      read.y = surface.height * 0.57;
      read.width = surface.height * 0.16;
    }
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
    return between(read, end, (p - 0.5) * 2);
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
    const { trigger, id } = inspecting!;
    const scope = root.closest<HTMLElement>(".campaign") ?? root;
    const retry = () => scope.querySelector<HTMLButtonElement>(".print-retry button");

    function close() {
      const target = document.activeElement;
      if (target instanceof HTMLElement && (target === trigger || target === face || target === retry())) target.blur();
      inspecting = undefined;
    }

    $effect(() => {
      if (first?.id !== id) close();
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
        close();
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

<svelte:window onblur={() => spot(false)} />

{#if motion.increase}
  <EscalationSequence scene={{ kind: "increase", progress: beat, ...motion.increase }} reduced={motion.table.reduced} />
{:else if escalation && progress > 0.29 && progress < 0.88}
  <EscalationSequence scene={{ kind: "draw", progress }} pursuit={motion.lastSettled?.game?.escalationIncludesPursuit} reduced={motion.table.reduced} />
{/if}
{#each spread as card, i (card.id)}
  {@const face = card.print.face}
  {@const pose = discardSlot(i)}
  <button type="button" class="laid" class:exposed={i === spread.length - 1 || i === columnSize - 1}
    style={position(pose)} style:--straighten={-pose.turn + "deg"}
    disabled={slipDisabled || motion.busy || !!inspecting} data-ping={`card:${card.id}`} data-ping-fallback="deck:threat-discard"
    aria-label={`Threat ${i + 1} · ${card.print.title}`} class:reduced={motion.table.reduced}
    {@attach feedback("Flipped Threat", () => ({ card: card.id }))}>
    <span class="face"><PlayingCard stock={assets} card={card.print} /></span>
    {#if !motion.gathering}
      <span class="tab">
        {#if face.kind === "infection"}<InlineSymbol id="medusa" />
        {:else if face.kind === "threat"}<InlineSymbol id={pack.cityById[face.city].affiliation} />{/if}
        {card.print.title}
      </span>
    {/if}
  </button>
{/each}
{#if stock.end.length}
  {@const pose = pile("end")}
  <div class="end-stack" style={position(pose)}>
    <GameEndPile {assets} cards={stock.end} width={pose.width} disabled={slipDisabled || !!inspecting || !!flight} reduced={motion.table.reduced} />
  </div>
{/if}
{#each discards as item (item.key)}
  {@const top = stock[item.key].at(-1)}
  {@const count = stock[item.key].length}
  {#if top}
    {@const stacked = item.key === "threatDiscard" && spread.length > 0}
    {@const pose = stacked ? discardSlot(spread.length - 1) : pile(item.key)}
    {@const listed = item.key === "playerDiscard" ? tally?.player.discard : tally?.threat.discard.length}
    <div class="discard-pile" class:stacked style={position(pose)}>
      <InspectSlip palette={assets.palette} headline={`${item.label} · ${listed ?? count}`} placement="top" interactive wide
        align={item.key === "playerDiscard" ? "right" : "left"} disabled={pileSlipDisabled || !deckSheet || (stacked && motion.busy)}>
        {#snippet trigger()}
          <span class="pile" role="group" aria-label={item.label + " · " + top.print.title}
            data-ping={item.ping} data-ping-group={stacked ? undefined : `card:${top.id}`} style:--depth={Math.min(9, Math.ceil(count / 5)) + "px"}
            {@attach feedback("Table pile", () => ({ pile: item.key, count }))}>
            {#if !stacked}<PlayingCard stock={assets} card={top.print} thumbnail />{/if}
            <span class="count">{count}</span>
          </span>
        {/snippet}
        {@render deckSheet?.(item.key)}
      </InspectSlip>
    </div>
  {/if}
{/each}
{#if first}
  {@const card = first}
  <button type="button" class="pile" data-ping="deck:first-draw" data-ping-group={`card:${card.id}`}
    aria-label={(stock.first.length > 1 ? "Two cards faceup" : "Card faceup") + " · " + card.print.title}
    style={position(pile("first"))} style:--depth="1px"
    onclick={(event) => {
      if (inspecting) {
        inspecting = undefined;
        event.currentTarget.blur();
      } else inspecting = { card: card.print, id: card.id, trigger: event.currentTarget };
    }}
    {@attach feedback("Table pile", () => ({ pile: "first", count: stock.first.length }))}>
    <PlayingCard stock={assets} card={card.print} thumbnail />
  </button>
{/if}
{#each piles as item (item.key)}
  {@const dealing = item.key === "player" && (settled?.playerDeckCount ?? 0) === 0 && item.count > 0}
  {@const turnsLeft = item.key === "player" ? (dealing ? Math.floor(item.count / 2) : (tally?.player.turnsLeft ?? Math.floor(item.count / 2))) : Infinity}
  {@const activePrompt = deckPrompt?.pile === item.key ? deckPrompt : null}
  {@const risk = item.key === "threat" ? (risks?.length ?? 0) > 0 : !dealing && turnsLeft === 0}
  {@const previewRisk = item.key === "threat" && pinned !== "threat" && !!heatmap.size}
  <div class="deck-pile" style={position(pile(item.key))} {...item.key === "threat" && riskEvents}>
    <InspectSlip palette={assets.palette} headline={`${item.label} · ${item.count}`} placement={previewRisk ? "bottom" : "top"} interactive wide={!previewRisk} compact={previewRisk} delay={activePrompt ? 300 : undefined}
      align={item.key === "player" ? "right" : "left"} pinned={pinned === item.key} ondismiss={() => { if (item.key === "threat") spot(false); pinned = undefined; }}
      disabled={pileSlipDisabled || !deckSheet}>
      {#snippet trigger()}
        <button type="button" class="pile" class:prompted={!!activePrompt} class:empty={!item.count} class:risk
          disabled={!activePrompt && (item.key === "player" ? drawingPlayer : drawingThreat)}
          data-deck-action={activePrompt ? "" : undefined} data-ping={item.ping}
          aria-keyshortcuts={activePrompt ? "Space" : undefined}
          aria-label={item.label + " · " + item.count + (activePrompt ? " · " + activePrompt.label : "")}
          style:--depth={Math.min(9, Math.ceil(item.count / 5)) + "px"}
          onclick={() => {
            if (activePrompt || !deckSheet) {
              spot(false);
              pinned = undefined;
              item.click();
            } else toggle(item.key);
          }}
          {@attach feedback("Table pile", () => ({ pile: item.key, count: item.count }))}>
          {#if item.count}
            <span aria-hidden="true"><PlayingCard stock={assets} card={item.print} reverse thumbnail /></span>
          {/if}
          <span class="count" aria-hidden="true" class:low={item.key === "player" && !dealing && turnsLeft <= 2} class:critical={risk}>{item.count}</span>
        </button>
      {/snippet}
      {#if previewRisk && tally}
        <div class="legend">
          <strong>Could come up {drawWindow(tally.threat.draws)}</strong>
          <div><span class="band chance-low">&lt;20%</span> <span class="band chance-mid">20–49%</span> <span class="band chance-high">50%+</span></div>
          {#if riskCityCount}
            <div>{riskCityCount} primed
              {#if risks?.some(r => r.kind === "incident")}<span class="band incident">Incident</span>{/if}
              {#if risks?.some(r => r.kind === "outbreak")}<span class="band outbreak">Outbreak</span>{/if}
            </div>
          {/if}
          <button type="button" onclick={() => { spot(false); pinned = "threat"; }}>Inspect Threat deck →</button>
        </div>
      {:else}
        {@render deckSheet?.(item.key)}
      {/if}
    </InspectSlip>
  </div>
{/each}
{#if spotting && !slipDisabled}
  {#each heatmap as [city, odds] (city)}
    {@const at = surface.toScreen(CITY_POS[city])}
    <span class="risk-odds" aria-hidden="true" style:left={pxToRem(at.x)} style:top={pxToRem(at.y)}>
      {#each odds as risk (risk.kind)}
        <span class="band {risk.kind}">{percent(risk.pct / 100)}</span>
      {/each}
    </span>
  {/each}
{/if}

{#if !slipDisabled && (deckPrompt || manual)}
  <button type="button" class="deck-prompt" data-ping="action:advance"
    data-ping-fallback={deckPrompt ? `deck:${deckPrompt.pile} action:next hud:orders` : "action:next hud:orders"}
    onclick={advance}
    {@attach feedback("Advance turn", () => ({ phase: view.phase }))}>
    {#if !flight}{#key deckPrompt?.label ?? manual}<Beacon tone="attention" turns={5} />{/key}{/if}
    {#if deckPrompt}
      {#if deckPrompt.pile === "player"}Player · {deckPrompt.label}
      {:else if view.phase === "playing.threat" && view.game}
        Threat · {view.game.threatsDrawnThisTurn + 1} of {view.game.threatsDrawnThisTurn + view.game.threatsLeft}
      {:else}{deckPrompt.label}{/if} →
    {:else}
      {manual}
    {/if}
  </button>
{/if}

<div
  class="ping-anchor"
  bind:this={calendarAnchor}
  data-ping="hud:calendar"
  style:left={monthBounds.left + "px"}
  style:top={monthBounds.top + "px"}
  style:width={monthBounds.width + "px"}
  style:height={monthBounds.height + "px"}
></div>
<AnchoredPopover anchor={calendarAnchor} bind:open={calendarOpen} interactive role="dialog"
  aria-label="Campaign calendar" disabled={slipDisabled || motion.busy}
  onpointerenter={() => { clearTimeout(leaveTrack); sheetHot = true; }}
  onpointerleave={() => { sheetHot = false; if (!trackHot) closeCalendarLater(); }}>
  <div role="group">
    <PaperSheet palette={assets.palette} elevated>
      <MissionCalendar {view} initialMonth={preview} oninspect={month => {
        clearTimeout(leaveTrack);
        trackHot = false;
        sheetHot = false;
        calendarOpen = false;
        onmonth(month);
      }} />
    </PaperSheet>
  </div>
</AnchoredPopover>
{#if showBox}
  <div
    class="ping-anchor"
    data-ping="hud:box"
    style:left={boxBounds.left + "px"}
    style:top={boxBounds.top + "px"}
    style:width={boxBounds.width + "px"}
    style:height={boxBounds.height + "px"}
  ></div>
{/if}

{#if supplies}
  {#if shelf.length}
    {@const bounds = upperShelf.length ? upperShelf : shelf}
    {@const end = surface.toScreen({ x: Math.max(...bounds.map(g => g.x + g.halfW)), y: Math.max(...bounds.map(g => g.y + g.halfH)) })}
    <div class="shelf" data-ping="hud:supplies" data-ping-group="supplies"
      style:left={shelfOrigin.x + "px"} style:top={shelfOrigin.y + "px"}
      style:width={end.x - shelfOrigin.x + "px"} style:height={end.y - shelfOrigin.y + "px"}>
      {#each shelf as { item: current, x, y, halfW, halfH } (current.key)}
        {@const item = visibleSupply(current, previousShelf)}
        {@const start = surface.toScreen({ x: x - halfW, y: y - halfH })}
        {@const finish = surface.toScreen({ x: x + halfW, y: y + halfH })}
        {@const fact = item.display === "slots" ? `${item.count} of ${item.total} in reserve` : `${item.count} in reserve`}
        <div class="group" style:left={start.x - shelfOrigin.x + "px"} style:top={start.y - shelfOrigin.y + "px"}>
          {#snippet trigger()}
            <button type="button" class="supply" class:kremlin={item.miniature === "agent"} data-ping={`supply:${item.key}`} data-ping-group="supplies" data-ping-fallback="hud:supplies"
              aria-label={`${item.label} · ${fact}`} onclick={onreserve}
              style:width={finish.x - start.x + "px"} style:height={finish.y - start.y + "px"}>
              {#if item.miniature === "agent"}
                <span class:warn={item.warn} class:critical={item.count <= CRITICAL_AGENTS} data-ambient-animation>{item.count} left</span>
              {:else if item.display === "count"}
                {#key item.count}<span data-ink class:warn={item.warn}>{item.count}</span>{/key}
              {/if}
            </button>
          {/snippet}
          {#if item.miniature === "agent"}
            {@render trigger()}
          {:else}
            <InspectSlip palette={assets.palette} headline={item.label} subtle disabled={slipDisabled} {trigger}>
              {fact}
            </InspectSlip>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
  {@const reserve = pile("reserve")}
  {@const left = tokens ?? supplies.incidentOutbreakTokens}
  <div class="status-stack" class:impact={!!motion.impact} style:left={reserve.x + "px"} style:top={reserve.y + "px"}>
    <InspectSlip palette={assets.palette} headline="Incident tracker" subtle pinned={pinned === "reserve"} ondismiss={() => pinned = undefined} align="right" disabled={slipDisabled}>
      {#snippet trigger()}
        <button class="reserve" type="button" data-ping="supply:incidents" data-ping-fallback="hud:supplies" aria-label="Inspect incident tracker · {left} in reserve" onclick={onreserve ?? (() => toggle("reserve"))}>
          <IncidentTrack {motion} {left} />
        </button>
      {/snippet}
      {left} in reserve
    </InspectSlip>
    {#if risks?.length}
      <InspectSlip palette={assets.palette} headline="Primed flashpoints" pinned={pinned === "risk"} ondismiss={() => pinned = undefined} interactive tone="refusal" align="right" placement="bottom" compact disabled={slipDisabled}>
        {#snippet trigger()}
          <button
            class="risk-pill"
            type="button"
            aria-label={`${riskCityCount} ${riskCityCount === 1 ? "city" : "cities"} at risk`}
            {...riskEvents}
            onclick={oninspect ?? (() => toggle("risk"))}
          >
            <InlineSymbol id={risks.some(r => r.kind === "outbreak") ? "outbreak" : "incident"} />
            {riskCityCount} at risk
          </button>
        {/snippet}
        <ul class="slip-risks" class:columns={risks.length > 8}>
          {#each risks as risk (risk.kind + risk.city)}
            <li data-ping={`risk:${risk.kind}:${risk.city}`} data-ping-fallback="deck:threat">
              <InlineSymbol id={risk.kind} />
              <span><strong>{pack.cityById[risk.city].name}</strong> · {riskDetail(risk)}</span>
            </li>
          {/each}
        </ul>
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
    <div class="side" style:--reading={Math.max(0, 1 - 10 * Math.abs(progress - 0.5))}>
      <PlayingCard stock={assets} card={flight.print} />
      {#if flight.packet}
        {@const trial = flight.to === "playerDiscard"}
        <div class="bottom-card">
          <strong>{flight.packet.length} {trial ? "trial City" : flight.print.face.kind === "infection" ? "Infection" : "Threat"} {flight.packet.length === 1 ? "card" : "cards"}</strong>
          {trial ? "To Player discard" : flight.to === "reserve" ? "To the reserve" : "To Threat discard"}
        </div>
      {:else if flight.cue?.cue === "incident"}
        <div class="draw-result">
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
  .laid { cursor: zoom-in; pointer-events: none; z-index: var(--z-hud); }
  .laid.exposed:enabled, .laid:enabled .tab { pointer-events: auto; }
  .face { display: block; pointer-events: none; box-shadow: var(--shadow-lifted); transform-origin: bottom; }
  .tab {
    display: flex; align-items: center; justify-content: center; gap: var(--space-1);
    position: absolute; top: 0; left: 50%; translate: -50% 0; width: 7.25rem; height: 1.375rem;
    background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-slip);
    font-size: var(--font-size-label); font-family: var(--font-display); font-weight: 700; line-height: 1; white-space: nowrap;
  }
  .laid:enabled:is(:hover, :focus-visible) { z-index: var(--z-hover); }
  .laid:enabled:is(:hover, :focus-visible) .face { transform: translateY(-100%) rotate(var(--straighten)) scale(2.7); }
  .laid:enabled:is(:hover, :focus-visible) .tab { background: var(--surface-saffron); }
  @media (prefers-reduced-motion: no-preference) {
    .laid:not(.reduced) .face { transition: transform var(--duration-fast) var(--ease-mechanical); }
  }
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
  .deck-pile, .discard-pile { position: absolute; display: grid; }
  .deck-pile .pile, .discard-pile .pile { position: relative; width: 100%; }
  .discard-pile { aspect-ratio: 5 / 7; }
  .discard-pile.stacked { translate: 35% 0; align-items: end; justify-items: end; pointer-events: none; z-index: var(--z-hud); }
  .discard-pile.stacked .pile { pointer-events: auto; aspect-ratio: auto; }
  .discard-pile.stacked .count { position: static; display: block; }
  .count, .band {
    padding: 0 var(--space-1); background: var(--ink-paper); color: var(--surface-manila);
    font-size: var(--font-size-label); font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.3;
    border-radius: 3px; box-shadow: var(--shadow-slip);
  }
  .count { position: absolute; bottom: var(--space-1); right: var(--space-1); pointer-events: none; border: 1px solid currentColor; }
  .discard-pile .count { border: none; background: var(--surface-manila); color: var(--ink-paper); }
  .risk-odds { display: grid; text-align: center; position: absolute; z-index: var(--z-hud); pointer-events: none; translate: -50% -50%; }

  .chance-low { background: var(--surface-manila); color: var(--ink-paper); }
  .chance-mid, .count.low { background: var(--surface-saffron); color: var(--ink-paper); }
  .chance-high { background: var(--ink-paper); color: var(--surface-saffron); }
  .incident, .count.critical { background: var(--ink-stamp-soviet); color: var(--surface-map-margin); }
  .outbreak { background: var(--ink-paper); color: var(--signal-medusa); }
  .incident, .outbreak { box-shadow: inset 0 0 0 1px currentColor, var(--shadow-slip); }
  .legend { display: grid; gap: var(--space-1); font-size: var(--font-size-label); }
  .legend button { text-align: left; text-decoration: underline; cursor: pointer; }
  .end-stack { position: absolute; aspect-ratio: 5 / 7; z-index: var(--z-hud); }
  .discard-pile .pile { display: block; cursor: default; }
  .pile { transition: box-shadow var(--duration-fast), translate var(--duration-fast); }
  .deck-pile { z-index: 1; }
  .ping-anchor { position: absolute; pointer-events: none; }
  .pile.prompted { outline: 2px solid var(--signal-attention); outline-offset: 3px; }
  .pile:hover { outline: 2px solid var(--signal-attention); outline-offset: 3px; }
  .deck-prompt {
    position: absolute;
    z-index: var(--z-hud);
    right: 16rem;
    bottom: 11rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 12.5rem;
    width: max-content;
    height: 2.75rem;
    cursor: pointer;
    white-space: nowrap;
    padding: var(--space-1) var(--space-2-5);
    background: var(--surface-saffron);
    color: var(--ink-paper);
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .deck-prompt:hover { background: var(--surface-manila); }
  .flight, .inspection { z-index: var(--z-draw); pointer-events: none; }
  .flight { transform-style: preserve-3d; }
  .flight.packet { box-shadow: 1px 2px var(--surface-manila), 2px 3px var(--ink-paper), 3px 5px var(--surface-manila), var(--shadow-slip); }
  .flight.under { z-index: 0; }
  .side { position: absolute; inset: 0; backface-visibility: hidden; }
  .draw-result, .bottom-card {
    display: flex; opacity: var(--reading); position: absolute; inset-inline: -2%; padding: var(--space-1) var(--space-2);
    text-align: center; justify-content: center; flex-direction: column; line-height: 1.15;
    font-size: var(--font-size-body); box-shadow: var(--shadow-slip); font-variant-numeric: tabular-nums;
  }
  .draw-result {
    top: 100%; inset-inline: -22%; background: var(--surface-chrome); color: var(--surface-manila);
    border-top: 0.25rem solid var(--ink-stamp-soviet); text-wrap: balance;
  }
  .draw-result b { font-family: var(--font-display); font-size: var(--font-size-overlay-title); }
  .draw-result strong { font-size: var(--font-size-label); text-transform: uppercase; color: var(--signal-attention); }
  .bottom-card { bottom: 100%; text-wrap: balance; background: var(--ink-stamp-soviet); color: var(--surface-manila); }

  .reverse { transform: rotateY(180deg); }
  .inspection { left: 41%; top: 45%; transform: translate(-50%, -50%); width: min(20rem, 32vh); }
  .shelf { position: absolute; pointer-events: none; z-index: var(--z-hud); }
  .group { position: absolute; pointer-events: auto; }
  .supply {
    display: flex; align-items: center; justify-content: flex-end; background: transparent;
    padding: 0; border: 0; cursor: pointer; border-radius: var(--space-1);
  }
  .supply:not(.kremlin):hover { box-shadow: inset 0 0 0 1px var(--ink-paper); }
  .supply:not(.kremlin) span {
    background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-slip);
    font-size: var(--font-size-label); font-weight: 800; font-variant-numeric: tabular-nums;
    line-height: 1.2; min-width: 1.5rem; border-radius: var(--space-1);
  }
  .supply:not(.kremlin) .warn { background: var(--ink-stamp-soviet); color: var(--surface-manila); }
  .kremlin { position: relative; align-items: flex-end; justify-content: center; box-shadow: none; }
  .kremlin::before { content: ""; position: absolute; bottom: 100%; width: 42%; height: 50%; }
  .kremlin span {
    color: var(--surface-map-margin); font-family: var(--font-display); font-size: var(--font-size-sheet-title);
    font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: 0.05em;
    text-transform: uppercase; white-space: nowrap; -webkit-text-stroke: 0.15rem var(--ink-paper); paint-order: stroke fill;
  }
  .kremlin .warn { color: var(--signal-espionage); }
  .kremlin .critical {
    filter: drop-shadow(0 0 0.16rem var(--signal-danger)) drop-shadow(0 0 0.4rem var(--signal-danger-deep));
  }
  @media (prefers-reduced-motion: no-preference) {
    .kremlin .critical { animation: distress 1.6s ease-in-out infinite alternate; }
  }
  @keyframes distress {
    to { filter: drop-shadow(0 0 0.22rem var(--signal-danger)) drop-shadow(0 0 0.58rem var(--signal-danger)) brightness(1.26); }
  }
  .status-stack {
    position: absolute; transform: translate(-50%, -0.875rem);
    display: flex; flex-direction: column; align-items: center; gap: var(--space-1);
    z-index: var(--z-hud);
  }
  .status-stack.impact { z-index: var(--z-hover); }
  .reserve {
    display: flex; padding: 0; border: 0; border-radius: var(--space-1-5); background: transparent;
    cursor: pointer; font-variant-numeric: tabular-nums;
  }
  .reserve:hover, .risk-pill:hover { outline: 2px solid var(--signal-attention); outline-offset: 2px; }
  .risk-pill {
    display: inline-flex; align-items: center; gap: var(--space-1);
    background: var(--ink-stamp-soviet); color: var(--surface-manila);
    box-shadow: var(--shadow-slip); padding: var(--space-0-5) var(--space-2);
    font-family: var(--font-display); font-size: var(--font-size-label); font-weight: 700;
    letter-spacing: 0.04em; text-transform: uppercase; font-variant-numeric: tabular-nums;
    cursor: pointer; white-space: nowrap;
  }
  .slip-risks { display: grid; gap: var(--space-0-5); font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .slip-risks li { display: flex; align-items: baseline; gap: var(--space-1); break-inside: avoid; }
  .slip-risks.columns { display: block; columns: 2; column-gap: var(--space-3); }
</style>
