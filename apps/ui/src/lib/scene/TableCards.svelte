<script lang="ts">
  import type { BoardRiskSpotlight } from "#lib/scene/citySignals.ts";
  import { onDestroy, type Snippet } from "svelte";
  import { pack, type PlayerView, type AtRiskCity } from "@repo/game";
  import { hoverOrHold } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CITY_POS, CITY_RIM } from "#lib/board/mapData.ts";
  import { groups, threatResult, type Card } from "#lib/cards/catalog.ts";
  import PlayingCard, { incidentNote } from "#lib/cards/PlayingCard.svelte";
  import type { CardStock } from "#lib/cards/print.ts";
  import { drawWindow, percent, riskDetail, type DeckTally } from "#lib/cards/tally.ts";
  import { pxToRem, rootFontSizePx } from "#lib/design/tokens.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { AnchoredPopover } from "@stefan.inc/boardgame-engine/svelte";
  import MissionCalendar from "#lib/game/MissionCalendar.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import GameEndPile, { gameEndPose } from "./GameEndPile.svelte";
  import { inTray, visibleSupply } from "./supplyShelf.ts";
  import IncidentTrack from "./IncidentTrack.svelte";
  import EscalationSequence from "./EscalationSequence.svelte";
  import { cardAnchor, handSlot, type BoardMotion } from "./boardMotion.svelte.ts";
  import type { Clearances } from "./framing.ts";
  import { deskToSheet, GAME_BOX, MONTH_TRACK, SHEET_SCALE, THREAT_TRACK, threatSlotCenter } from "./layout.ts";
  import { PILES, type DeckPrompt, type Destination, type InspectablePile, type Pile } from "./cardMoves.ts";

  let { view, onmonth, motion, assets, root, panels, deckPrompt = null, tally, onreserve, risks, riskSpotlights = [], deckSheet, slipDisabled = false, onriskhover, ondeck, onthreat, oninspect, showBox }: {
    view: PlayerView;
    onmonth: (month: number) => void;
    motion: BoardMotion;
    assets: CardStock;
    root: HTMLElement;
    panels?: Clearances;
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
  // When most of the deck shares one chance, saying it once leaves the map to the cities that differ.
  const common = $derived.by(() => {
    const chances = [...heatmap.values()].flat().filter(r => r.kind === "chance").map(r => percent(r.pct / 100));
    return [...Map.groupBy(chances, chance => chance)].sort((a, b) => b[1].length - a[1].length)[0]?.[0];
  });
  const riskCityCount = $derived(risks ? new Set(risks.map(r => r.city)).size : 0);

  let hoveredPile = $state<Pile | null>(null);

  const surface = $derived(motion.table.surface!);
  // On a two-row table the hands and Orders can occupy more than half the height.
  const room = $derived(panels?.fullRows ? { ...panels, height: panels.bottom - panels.top } : undefined);
  const stock = $derived(motion.stock);
  const settled = $derived(motion.lastSettled?.game);
  const supplies = $derived(settled?.supplies ?? motion.board.supplies);
  const tokens = $derived((motion.table.previousBoard ?? motion.board).supplies?.incidentOutbreakTokens ?? supplies?.incidentOutbreakTokens);
  const shelf = $derived(motion.board.shelf);
  const standing = $derived(shelf.filter(group => !inTray(group.item)));
  const upperShelf = $derived(standing.filter(group => group.item.miniature !== "agent"));
  const previousShelf = $derived(motion.table.previousBoard?.shelf);
  const shelfOrigin = $derived(surface.toScreen({ x: MONTH_TRACK.originX, y: MONTH_TRACK.originY + MONTH_TRACK.cellH }));
  const flight = $derived(motion.flight);
  let inspecting = $state.raw<{ card: Card; id: string; trigger: HTMLButtonElement }>();
  const pileSlipDisabled = $derived(slipDisabled || !!inspecting || !tally || !!flight);
  // Show odds as soon as the mouse arrives, even during the live draw prompt's
  // preview delay. The open slip keeps them visible across the gap or after a hold.
  const previews = $state({ player: false, threat: false, risk: false });
  const spotting = $derived(!pileSlipDisabled && (hoveredPile === "threat" || previews.threat || (previews.risk && !!risks?.length)));
  $effect(() => { onriskhover?.(spotting); });
  $effect(() => {
    if (!deckPrompt || slipDisabled) hoveredPile = null;
  });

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
    return { ...sized(spot), turn: spot.turn };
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
  const progress = $derived(motion.table.overlay.poses.flight!.p!);
  const beat = $derived(motion.table.overlay.poses.beat!.p!);
  const spread = $derived(stock.threatDiscard.filter(card => motion.spread.includes(card.id)));
  let revealed = $state<string>();
  function sized(spot: { x: number; y: number; width: number }): Pose {
    const { x, y } = surface.toScreen(spot);
    return { x, y, width: surface.toScreen({ ...spot, x: spot.x + spot.width }).x - x, turn: 0, flip: 0 };
  }
  // Keep every landing fixed as the stack grows, clear of the Threat prompt and Orders rail.
  const stride = $derived(room && !motion.row?.opening ? 0.32 : 0.21);
  const slots = $derived.by(() => {
    if (!motion.row) return [];
    const { count, opening } = motion.row;
    const rem = rootFontSizePx();
    const span = 1 + (count - 1) * stride;
    const bottom = opening ? surface.height - rem * 0.75 : room ? room.bottom - rem * 0.5 : surface.height - 11 * rem;
    const deck = pile("threat");
    // Before the deal, the empty hand rail has space for all nine cards and leaves the red pile free.
    const start = opening && room ? 14.5 * rem : deck.x + deck.width / 2 + rem;
    const right = room ? room.right - rem * 0.5 : surface.width - 15.5 * rem;
    let width: number;
    if (room) {
      const maxWidth = opening ? (bottom - room.bottom - rem * 0.5) * 1.4 : 14 * rem;
      width = Math.min(maxWidth, room.height * 0.64, Math.max(7 * rem, (right - start) / span));
    } else if (opening) {
      width = Math.max(10 * rem, Math.min(15.5 * rem, (surface.width - 31 * rem) / span));
    } else {
      const sydney = surface.toScreen(CITY_POS.sydney).x - 2.5 * rem;
      const agents = shelf.find(group => group.item.miniature === "agent");
      const top = agents ? surface.toScreen({ x: agents.x, y: agents.y + agents.halfH }).y + rem / 2 : 0;
      width = Math.max(10 * rem, Math.min(14 * rem, (Math.min(right, sydney) - start) / span, (bottom - top) * 1.4));
    }
    const left = opening && !room ? (surface.width - width * span) / 2 : Math.min(right - width * span, Math.max(rem, start));
    return Array.from({ length: count }, (_, index) => ({
      x: left + width * (0.5 + index * stride),
      y: bottom - width * 5 / 14,
      width, turn: index % 2 ? 0.75 : -0.75, flip: 0,
    }));
  });
  function discardSlot(index: number) {
    const open = slots[index]!;
    if (!motion.gathering) return open;
    const delay = 0.28 * index / Math.max(1, spread.length - 1);
    return between(open, pile("threatDiscard"), Math.max(0, Math.min(1, (beat - delay) / 0.72)));
  }

  // The hand opens a slot in the same update that starts the flight, so measure it once that update is on the page.
  let landing = $state.raw<{ flight: NonNullable<typeof flight>; pose: Pose }>();
  $effect(() => {
    landing = flight && typeof flight.to === "object" ? { flight, pose: endpoint(flight.to, flight.id) } : undefined;
  });

  const flightEndpoints = $derived.by(() => {
    if (!flight) return;
    const { from, to, id, source } = flight;
    const start = endpoint(from, id, source);
    const onward = motion.waiting.find(move => move.arrival === flight);
    const passed = onward?.throughHand ? undefined : onward?.source;
    const end = flight.row ? slots[spread.length]!
      : !passed && landing?.flight === flight ? landing.pose : endpoint(to, id, passed);
    if (to === "threat") end.flip = 180;
    else if (from === "player" || from === "threat" || flight.objective?.hidden) start.flip = -180;
    const shuffle = { x: surface.width * 0.34, y: surface.height * 0.45, width: surface.height * 0.235, turn: 0, flip: 180 };
    const read = {
      x: surface.width * 0.43, y: surface.height * 0.46, turn: 0, flip: 0,
      width: from === "threat"
        ? Math.min(surface.width * 0.24, surface.height * 0.32)
        : Math.min(surface.width * 0.18, surface.height * 0.235),
    };
    if (flight.turnDraw) {
      read.x = surface.width * 0.35;
      read.y = surface.height * 0.57;
      read.width = Math.min(surface.height * 0.205, surface.width * 0.17);
    }
    if (escalation) {
      read.x = surface.width * 0.29;
      read.y = surface.height * 0.49;
      read.width = Math.min(surface.width * 0.24, surface.height * 0.39);
      read.turn = -4;
    }
    if (room) {
      shuffle.x = room.right * 0.4;
      shuffle.y = room.top + room.height * 0.5;
      shuffle.width = Math.min(shuffle.width, room.height * 0.48);
      read.x = room.right * (escalation ? 0.22 : 0.45);
      read.y = room.top + room.height * (from === "threat" ? 0.38 : 0.5);
      read.width = Math.min(read.width, room.height * (from === "threat" ? 0.6 : 0.46), room.right * (escalation ? 0.35 : 0.45));
    }
    const refWidth = Math.max(start.width, end.width, to === "threat" ? shuffle.width : read.width);
    return { start, end, shuffle, read, refWidth };
  });

  const moving = $derived.by(() => {
    if (!flight || !flightEndpoints) return;
    const { from, to, bottom } = flight;
    const { start, end, shuffle, read } = flightEndpoints;
    const p = Math.max(0, Math.min(1, progress));
    if (to === "threat") {
      if (p < 0.42) return between(start, shuffle, p / 0.42);
      if (p < 0.72) return shuffle;
      return between(shuffle, end, (p - 0.72) / 0.28);
    }
    if (from !== "player" && from !== "threat" && !flight.objective?.hidden && from !== "reserve" && !flight.packet) {
      return between(start, end, p);
    }
    if (flight.deal || (from === "player" && typeof to === "object" && !flight.turnDraw)) return between(start, end, p);
    if (p < 0.5) {
      const pull = { ...start, x: start.x + start.width * 0.4, y: start.y - start.width * 1.1, turn: -10 };
      if (!bottom) {
        const lift = between(start, read, p * 2);
        if (start.flip) {
          // Lift the back clear of the stack before showing the face.
          const turn = Math.max(0, Math.min(1, (p - 0.075) / 0.36));
          lift.flip = start.flip * (1 - turn * turn * (3 - 2 * turn));
          lift.turn -= 4 * Math.sin(p * 2 * Math.PI);
        }
        return lift;
      }
      return p < 0.1 ? between(start, pull, p * 10) : between(pull, read, (p - 0.1) / 0.4);
    }
    return between(read, end, (p - 0.5) * 2);
  });

  const showProgress = $derived(motion.table.overlay.poses.show!.p!);
  const showReturning = $derived(showProgress >= 0.5);
  const shownEndpoints = $derived.by(() => {
    const count = motion.showing.length;
    if (!count) return [];
    const width = room ? Math.min(room.height * 0.4, room.right * 0.8 / count)
      : Math.min(surface.height * 0.193, surface.width * 0.6 / count);
    return motion.showing.map((card, index) => {
      const payment = motion.waiting.find(move => move.id === card.id && typeof move.from === "object" && move.from.seat === card.hand.seat);
      const returning = showReturning || card.reverseAt !== undefined;
      const home = returning && handSlot(root, card.hand, card.id);
      const target = home ? cardAnchor(home) : returning ? payment?.source ?? card.source : card.source;
      const slot = endpoint(card.hand, card.id, target);
      const sourceSlot = card.reverseAt && card.source ? endpoint(card.hand, card.id, card.source) : undefined;
      const read = {
        width, turn: 0, flip: 0,
        x: (room ? room.right / 2 : surface.width * 0.45) + (index - (count - 1) / 2) * width * 1.07,
        y: room ? room.top + room.height * (slot.y < room.top ? 0.36 : 0.64)
          : surface.height * (slot.y < surface.height / 2 ? 0.33 : 0.64),
      };
      const refWidth = Math.max(slot.width, read.width, sourceSlot?.width ?? 0);
      return { card, slot, sourceSlot, read, refWidth };
    });
  });

  function shownPose(entry: (typeof shownEndpoints)[number], p: number): Pose {
    const { card, read, sourceSlot } = entry;
    const slot = card.reverseAt && sourceSlot
      // Upward momentum can briefly carry p past the reversal point while the hand closes below it.
      ? between(entry.slot, sourceSlot, Math.min(1, p / card.reverseAt), 0)
      : entry.slot;
    const lift = card.reverseAt === undefined ? Math.min(p, 1 - p) : Math.min(p, 0.5);
    return between(slot, read, lift * 2);
  }

  function position(pose: Pose) {
    return `left:0;top:0;width:${pose.width}px;transform:translate3d(${pose.x}px, ${pose.y}px, 0) translate(-50%, -50%) rotate(${pose.turn}deg) perspective(64rem) rotateY(${pose.flip}deg)`;
  }

  function flightStyle(pose: Pose, refWidth: number) {
    const s = refWidth > 0 ? pose.width / refWidth : 1;
    return `left:0;top:0;width:${refWidth}px;transform:translate3d(${pose.x}px, ${pose.y}px, 0) translate(-50%, -50%) rotate(${pose.turn}deg) scale(${s}) perspective(64rem) rotateY(${pose.flip}deg)`;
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

<svelte:window onblur={() => hoveredPile = null} />

{#snippet sleeve(label: string)}
  <span class="sleeve" aria-hidden="true">{label}</span>
{/snippet}

{#if motion.increase}
  <EscalationSequence scene={{ kind: "increase", progress: beat, ...motion.increase }} reduced={motion.table.reduced} />
{:else if escalation && progress > 0.29 && progress < 0.88}
  <EscalationSequence scene={{ kind: "draw", progress }} pursuit={motion.lastSettled?.game?.escalationIncludesPursuit} reduced={motion.table.reduced} />
{/if}
{#each spread as card, i (card.id)}
  {const pose = $derived(discardSlot(i))}
  <button type="button" class={['laid', { overlapped: i + 1 < spread.length, revealed: revealed === card.id, reduced: motion.table.reduced }]}
    {@attach hoverOrHold(() => { revealed = card.id; }, () => { revealed = undefined; })}
    style={position(pose)} style:--straighten={-pose.turn + "deg"} style:--exposed={stride * 100 + "%"}
    disabled={slipDisabled || motion.busy || !!inspecting} data-ping={`card:${card.id}`} data-ping-fallback="deck:threat-discard"
    aria-label={`Threat ${i + 1} · ${card.print.title}`}
    {@attach feedback("Flipped Threat", () => ({ card: card.id }))}>
    <span class="face"><PlayingCard stock={assets} card={card.print} /></span>
    <span class="consequence">{@render incidentNote(card.print)}</span>
  </button>
{/each}
{#if stock.end.length}
  {const pose = $derived(pile("end"))}
  <div class="end-stack" style={position(pose)}>
    <GameEndPile {assets} cards={stock.end} width={pose.width} disabled={slipDisabled || !!inspecting || !!flight} reduced={motion.table.reduced} />
  </div>
{/if}
{#each discards as item (item.key)}
  {const stacked = $derived(item.key === "threatDiscard" && spread.length > 0)}
  {const top = $derived(stacked ? stock.threatDiscard.at(-(spread.length + 1)) : stock[item.key].at(-1))}
  {const count = $derived(stock[item.key].length)}
  {#if top}
    {const depthCount = $derived(stacked ? count - spread.length : count)}
    {const listed = $derived(item.key === "playerDiscard" ? tally?.player.discard : tally?.threat.discard.length)}
    <div class={['discard-pile', { landscape: item.key === "threatDiscard" }]} style={position(pile(item.key))}>
      <InspectSlip palette={assets.palette} headline={`${item.label} · ${listed ?? count}`} placement="top" interactive wide
        align={item.key === "playerDiscard" ? "right" : "left"} disabled={pileSlipDisabled || !deckSheet || (stacked && motion.busy)}>
        {#snippet trigger()}
          {const prompt = $derived(deckPrompt?.at === item.key && !flight ? deckPrompt : null)}
          <svelte:element this={prompt ? "button" : "span"} class="pile" role={prompt ? "button" : "group"}
            aria-label={`${item.label} · ${listed ?? count} · ${prompt?.label ?? top.print.title}`}
            data-deck-action={prompt ? "" : undefined} aria-keyshortcuts={prompt ? "Space" : undefined} onclick={prompt ? onthreat : undefined}
            data-ping={item.ping} data-ping-group={stacked ? undefined : `card:${top.id}`} style:--depth={Math.min(9, Math.ceil(depthCount / 5)) + "px"}
            {@attach feedback("Table pile", () => ({ pile: item.key, count }))}>
            <PlayingCard stock={assets} card={top.print} thumbnail />
            {#if prompt}<Beacon shape="box" preset="urgentAction" />{@render sleeve(prompt.label)}{/if}
          </svelte:element>
        {/snippet}
        {@render deckSheet?.(item.key)}
      </InspectSlip>
    </div>
  {:else if stacked}
    <div class="ping-anchor" data-ping={item.ping} style={position(pile(item.key))}></div>
  {/if}
{/each}
{#if first}
  {const card = $derived(first)}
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
  {const dealing = $derived(item.key === "player" && (settled?.playerDeckCount ?? 0) === 0 && item.count > 0)}
  {const turnsLeft = $derived(item.key === "player" ? (dealing ? Math.floor(item.count / 2) : (tally?.player.turnsLeft ?? Math.floor(item.count / 2))) : Infinity)}
  {const bottom = $derived(item.key === "threat" && deckPrompt?.at === "bottom")}
  {const activePrompt = $derived(deckPrompt?.at === item.key || bottom ? deckPrompt : null)}
  {const risk = $derived(item.key === "threat" ? (risks?.length ?? 0) > 0 : !dealing && turnsLeft === 0)}
  {const previewRisk = $derived(item.key === "threat" && pinned !== "threat" && !!heatmap.size)}
  <div
    class={['deck-pile', { landscape: item.key === "threat" }]}
    style={position(pile(item.key))}
    onpointerenter={event => { if (event.pointerType !== "touch") hoveredPile = item.key; }}
    onpointerleave={() => {
      if (hoveredPile === item.key) hoveredPile = null;
    }}
    onpointercancel={() => {
      if (hoveredPile === item.key) hoveredPile = null;
    }}
  >
    <InspectSlip palette={assets.palette} headline={`${item.label} · ${item.count}`} placement={previewRisk ? "bottom" : "top"} interactive wide={!previewRisk} compact={previewRisk} delay={activePrompt ? 300 : undefined}
      align={item.key === "player" ? "right" : "left"} bind:open={previews[item.key]} pinned={pinned === item.key} ondismiss={() => pinned = undefined}
      disabled={pileSlipDisabled || !deckSheet}>
      {#snippet trigger()}
        <button type="button" class={['pile', { empty: !item.count }]}
          disabled={!activePrompt && (item.key === "player" ? drawingPlayer : drawingThreat)}
          data-deck-action={activePrompt ? "" : undefined} data-ping={item.ping}
          aria-keyshortcuts={activePrompt ? "Space" : undefined}
          aria-label={item.label + " · " + item.count + (activePrompt ? " · " + activePrompt.label : "")}
          style:--depth={Math.min(9, Math.ceil(item.count / 5)) + "px"}
          onclick={() => {
            if (activePrompt || !deckSheet) {
              previews[item.key] = false;
              pinned = undefined;
              item.click();
            } else toggle(item.key);
          }}
          {@attach feedback("Table pile", () => ({ pile: item.key, count: item.count }))}>
          {#if item.count}
            <span aria-hidden="true"><PlayingCard stock={assets} card={item.print} reverse thumbnail /></span>
          {/if}
          {#if !flight && activePrompt}
            {#if bottom}
              <span class="bottom-edge" aria-hidden="true"><PlayingCard stock={assets} card={item.print} reverse thumbnail /><Beacon shape="box" preset="urgentAction" /></span>
            {:else}<Beacon shape="box" preset={risk ? "urgentAction" : "nextAction"} />{/if}
            {@render sleeve(activePrompt.label)}
          {/if}
        </button>
      {/snippet}
      {#if previewRisk && tally}
        <div class="legend">
          <strong>Could come up {drawWindow(tally.threat.draws)}</strong>
          {#if common}<div><span class="band chance">{common}</span> each, unless marked</div>{/if}
          {#if riskCityCount}
            <div>{riskCityCount} primed
              {#if risks?.some(r => r.kind === "incident")}<span class="band incident">Incident</span>{/if}
              {#if risks?.some(r => r.kind === "outbreak")}<span class="band outbreak">Outbreak</span>{/if}
            </div>
          {/if}
          <button type="button" onclick={() => pinned = "threat"}>Inspect Threat deck →</button>
        </div>
      {:else}
        {@render deckSheet?.(item.key)}
      {/if}
    </InspectSlip>
  </div>
{/each}
{#if spotting && !slipDisabled}
  {#each heatmap as [city, odds] (city)}
    {const at = $derived(surface.toScreen(CITY_POS[city]))}
    {const marked = $derived(odds.filter(risk => risk.kind !== "chance" || percent(risk.pct / 100) !== common))}
    {#if marked.length}
      <span class="risk-odds" aria-hidden="true" style:transform={`translate3d(${at.x}px, ${at.y}px, 0)`}>
        {#each marked as risk (risk.kind)}
          <span class="band {risk.kind}">{percent(risk.pct / 100)}</span>
        {/each}
      </span>
    {/if}
  {/each}
{/if}

{#if deckPrompt && !flight && !motion.busy}
  {const unit = $derived(surface.toScreen({ x: 1, y: 0 }).x - surface.toScreen({ x: 0, y: 0 }).x)}
  {#if deckPrompt.at === "track"}
    {const slot = $derived(motion.table.threatSlot)}
    {const next = $derived(surface.toScreen(threatSlotCenter(slot + 1)))}
    {const r = $derived(THREAT_TRACK.radius * unit)}
    <button type="button" class="handle" data-deck-action data-ping="action:next" aria-keyshortcuts="Space" aria-label={deckPrompt.label} onclick={onthreat}
      style:left={next.x - r - THREAT_TRACK.pitch * unit + "px"} style:top={next.y - r + "px"}
      style:width={2 * r + THREAT_TRACK.pitch * unit + "px"} style:height={2 * r + "px"}>
      <span class="next"><Beacon preset="urgentAction" /></span>
    </button>
    {const edge = $derived(surface.toScreen({ x: THREAT_TRACK.firstSlotX - THREAT_TRACK.radius, y: THREAT_TRACK.slotY }))}
    <div class="tag" aria-hidden="true" style:left={edge.x + "px"} style:top={edge.y + "px"}>{deckPrompt.label}</div>
  {:else if deckPrompt.at === "pursuit"}
    {const r = $derived(1.5 * CITY_RIM * unit)}
    {#each motion.board.pieces.filter(piece => piece.pursuit) as piece, i (piece.city)}
      {const at = $derived(surface.toScreen(CITY_POS[piece.city]))}
      <button type="button" class="handle" data-deck-action data-ping="action:next" aria-keyshortcuts={i ? undefined : "Space"} aria-label={deckPrompt.label} onclick={onthreat}
        style:left={at.x - r + "px"} style:top={at.y - r + "px"} style:width={2 * r + "px"} style:height={2 * r + "px"}>
        <Beacon preset="urgentAction" />
      </button>
      {#if !i}<div class="tag" aria-hidden="true" style:left={at.x - r + "px"} style:top={at.y + "px"}>{deckPrompt.label}</div>{/if}
    {/each}
  {/if}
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
  {#if standing.length}
    {const bounds = $derived(upperShelf.length ? upperShelf : standing)}
    {const end = $derived(surface.toScreen({ x: Math.max(...bounds.map(g => g.x + g.halfW)), y: Math.max(...bounds.map(g => g.y + g.halfH)) }))}
    <div class="shelf" data-ping="hud:supplies" data-ping-group="supplies"
      style:left={shelfOrigin.x + "px"} style:top={shelfOrigin.y + "px"}
      style:width={end.x - shelfOrigin.x + "px"} style:height={end.y - shelfOrigin.y + "px"}>
      {#each standing as { item: current, x, y, halfW, halfH } (current.key)}
        {const item = $derived(visibleSupply(current, previousShelf))}
        {const start = $derived(surface.toScreen({ x: x - halfW, y: y - halfH }))}
        {const finish = $derived(surface.toScreen({ x: x + halfW, y: y + halfH }))}
        {const amount = $derived(item.display === "slots" ? `${item.count} of ${item.total}` : item.count)}
        {const fact = $derived(`${amount} in reserve` + (item.detail ? ` · ${item.detail}` : ""))}
        <div class="group" style:left={start.x - shelfOrigin.x + "px"} style:top={start.y - shelfOrigin.y + "px"}>
          {#snippet trigger()}
            <button type="button" class={['supply', { kremlin: item.miniature === "agent" }]} data-ping={`supply:${item.key}`} data-ping-group="supplies" data-ping-fallback="hud:supplies"
              aria-label={`${item.label} · ${fact}`} onclick={onreserve}
              style:width={finish.x - start.x + "px"} style:height={finish.y - start.y + "px"}>
              {#if item.miniature === "agent"}
                <span class={{ warn: item.warn }}>{item.count}</span>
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
  {const reserve = $derived(pile("reserve"))}
  {const left = $derived(tokens ?? supplies.incidentOutbreakTokens)}
  <div class={['status-stack', { impact: !!motion.impact }]} style:left={reserve.x + "px"} style:top={reserve.y + "px"}>
    <InspectSlip palette={assets.palette} headline="Incident tracker" subtle pinned={pinned === "reserve"} ondismiss={() => pinned = undefined} align="right" disabled={slipDisabled}>
      {#snippet trigger()}
        <button class="reserve" type="button" data-ping="supply:incidents" data-ping-fallback="hud:supplies" aria-label="Inspect incident tracker · {left} in reserve" onclick={onreserve ?? (() => toggle("reserve"))}>
          <IncidentTrack {motion} {left} />
        </button>
      {/snippet}
      {left} in reserve
    </InspectSlip>
    {#if risks?.length}
      <InspectSlip palette={assets.palette} headline="Primed flashpoints" bind:open={previews.risk} pinned={pinned === "risk"} ondismiss={() => pinned = undefined} interactive tone="refusal" align="right" placement="bottom" compact disabled={slipDisabled}>
        {#snippet trigger()}
          <button
            class="risk-pill"
            type="button"
            aria-label={`${riskCityCount} ${riskCityCount === 1 ? "city" : "cities"} at risk`}
            onclick={oninspect ?? (() => toggle("risk"))}
          >
            <InlineSymbol id={risks.some(r => r.kind === "outbreak") ? "outbreak" : "incident"} />
            {riskCityCount} at risk
          </button>
        {/snippet}
        <ul class={['slip-risks', { columns: risks.length > 8 }]}>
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
{#each shownEndpoints as entry (entry.card.id)}
  <div class="flight" data-showing={entry.card.id} style={flightStyle(shownPose(entry, showProgress), entry.refWidth)} aria-hidden="true">
    <PlayingCard stock={assets} card={entry.card.print} />
  </div>
{/each}
{#each motion.waiting.filter(held => !held.throughHand && (!held.arrival || !motion.reserved.includes(held.arrival)) && !motion.showing.some(card => card.id === held.id)) as held (held)}
  <div class="flight" data-waiting={held.id} style={position(endpoint(held.from, held.id, held.source))} aria-hidden="true">
    <PlayingCard stock={assets} card={held.print} />
  </div>
{/each}
{#if moving && flight && flightEndpoints}
  {#if flight.shuffleCount && !motion.table.reduced && progress >= 0.42 && progress <= 0.72}
    {const riffle = $derived((progress - 0.42) / 0.3)}
    <div class="shuffle" style:transform={`translate3d(${moving.x}px, ${moving.y}px, 0)`}>
      <strong>Intensify · {flight.shuffleCount} {flight.shuffleCount === 1 ? "card" : "cards"}</strong>
    </div>
    {#each Array(Math.min(9, flight.shuffleCount) - 1) as _, i (i)}
      {const split = $derived((i % 2 ? 1 : -1) * Math.sin(Math.PI * Math.pow(riffle, 0.65 + i * 0.18)))}
      <div class="flight" aria-hidden="true" style={flightStyle({ ...moving, x: moving.x + split * moving.width * 0.78, y: moving.y + split * 13, turn: split * 14, flip: 0 }, flightEndpoints.refWidth)}>
        <PlayingCard stock={assets} card={flight.print} reverse />
      </div>
    {/each}
  {/if}
  <div class={['flight', { packet: (flight.shuffleCount ?? flight.packet?.length ?? 0) > 1, under: flight.bottom && moving.flip < -175 }]} data-in-flight={flight.id} style={flightStyle(moving, flightEndpoints.refWidth)} aria-hidden="true">
    <div class="side" style:--reading={Math.max(0, 1 - 10 * Math.abs(progress - 0.5))}>
      <PlayingCard stock={assets} card={flight.print} />
      {#if flight.packet}
        {const trial = $derived(flight.to === "playerDiscard")}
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
            <b>{flight.cue.title}</b>
            {#if flight.print.face.kind === "threat"}{pack.cityById[flight.print.face.city].incidentText}{/if}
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
    position: absolute; left: 0; top: 0; pointer-events: none; z-index: var(--z-draw);
    text-align: center; color: var(--surface-manila); font-variant-numeric: tabular-nums;
    translate: -50% -23vh; padding: var(--space-2) var(--space-4); background: var(--ink-stamp-soviet);
  }
  .shuffle strong {
    font-weight: 800; font-size: var(--font-size-display); line-height: 1.1; font-family: var(--font-display); text-transform: uppercase;
  }
  .laid { cursor: zoom-in; pointer-events: none; z-index: var(--z-hud); }
  .laid:enabled:not(.overlapped) { pointer-events: auto; }
  .laid.overlapped:enabled::before { content: ""; position: absolute; inset: 0 auto 0 0; width: var(--exposed); pointer-events: auto; }
  .face { display: block; pointer-events: none; box-shadow: var(--shadow-lifted); transform-origin: bottom; }
  .consequence {
    display: none; position: absolute; bottom: 153%; inset-inline: -22.5%; pointer-events: none;
    background: var(--surface-chrome); color: var(--surface-manila); padding: var(--space-2); box-shadow: var(--shadow-slip);
  }
  .laid:enabled:is(.revealed, :focus-visible) .consequence { display: block; }
  .laid:enabled:is(.revealed, :focus-visible) { z-index: var(--z-hover); }
  .laid:enabled:is(.revealed, :focus-visible) .face { transform: translateY(-8%) rotate(var(--straighten)) scale(1.45); }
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
  .deck-pile, .discard-pile { position: absolute; display: grid; }
  .deck-pile .pile, .discard-pile .pile { position: relative; width: 100%; }
  .discard-pile { aspect-ratio: 5 / 7; }
  .landscape, .landscape .pile, .laid, .flight:has(:global(.playing-card.landscape)), .inspection:has(:global(.playing-card.landscape)) {
    aspect-ratio: 7 / 5;
  }
  .band {
    padding: 0 var(--space-1); background: var(--ink-paper); color: var(--surface-manila);
    font-size: var(--font-size-label); font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.3;
    border-radius: 3px; box-shadow: var(--shadow-slip);
  }
  .risk-odds { display: grid; text-align: center; position: absolute; left: 0; top: 0; z-index: var(--z-hud); pointer-events: none; translate: -50% -50%; }

  .chance { background: var(--surface-manila); color: var(--ink-paper); }
  .incident { background: var(--ink-stamp-soviet); color: var(--surface-map-margin); }
  .outbreak { background: var(--ink-paper); color: var(--signal-medusa); }
  .incident, .outbreak { box-shadow: inset 0 0 0 1px currentColor, var(--shadow-slip); }
  .legend { display: grid; gap: var(--space-1); font-size: var(--font-size-label); }
  .legend button { text-align: left; text-decoration: underline; cursor: pointer; }
  .end-stack { position: absolute; aspect-ratio: 7 / 5; z-index: var(--z-hud); }
  .discard-pile .pile { display: block; cursor: default; }
  .pile { transition: box-shadow var(--duration-fast), translate var(--duration-fast); }
  .deck-pile { z-index: 1; }
  @media (any-pointer: coarse) {
    .deck-pile .pile::after { content: ""; position: absolute; inset: min(0rem, 50% - var(--touch-target) / 2); }
  }
  .ping-anchor { position: absolute; pointer-events: none; }
  .sleeve, .tag {
    position: absolute; pointer-events: none; padding: var(--space-0-5) var(--space-1);
    background: var(--surface-saffron); color: var(--ink-paper); box-shadow: var(--shadow-slip);
    font-family: var(--font-display); font-size: var(--font-size-body); font-weight: 700; line-height: 1.1;
    letter-spacing: 0.04em; text-align: center; text-transform: uppercase; font-variant-numeric: tabular-nums;
  }
  /* A paper band around the pack says what to do with it without covering the map. */
  .sleeve { inset-inline: -3%; bottom: 14%; white-space: pre-line; }
  .tag { z-index: var(--z-hud); white-space: nowrap; translate: calc(-100% - var(--space-2)) -50%; }
  .handle { position: absolute; z-index: var(--z-hud); cursor: pointer; }
  .next { position: absolute; inset: 0 0 auto auto; height: 100%; aspect-ratio: 1; }
  .bottom-edge {
    position: absolute; inset: 0; z-index: -1; border-radius: 4%; box-shadow: var(--shadow-slip);
    transform: translate(5%, -22%) rotate(3deg); transition: transform var(--duration-fast);
  }
  .pile:hover .bottom-edge { transform: translate(9%, -36%) rotate(6deg); }
  .flight, .inspection { z-index: var(--z-draw); pointer-events: none; }
  .flight { transform-style: preserve-3d; will-change: transform; }
  .flight.packet { box-shadow: 1px 2px var(--surface-manila), 2px 3px var(--ink-paper), 3px 5px var(--surface-manila), var(--shadow-slip); }
  .flight.under { z-index: 0; }
  .side { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 3%; box-shadow: var(--shadow-lifted); }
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
  .kremlin { position: relative; justify-content: center; box-shadow: none; }
  .kremlin::before { content: ""; position: absolute; bottom: 100%; width: 42%; height: 32%; }
  .kremlin span {
    position: absolute; left: 1%; bottom: 80%;
    color: var(--surface-map-margin); opacity: 0.64;
    font-family: var(--font-display); font-size: var(--font-size-body);
    font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums;
  }
  .kremlin .warn { color: var(--signal-espionage); opacity: 1; }
  .status-stack {
    position: absolute; transform: translate(-50%, -0.875rem);
    display: flex; flex-direction: column; align-items: center; gap: var(--space-1);
    z-index: var(--z-hud);
  }
  .status-stack.impact { z-index: var(--z-hover); }
  @container campaign (width < 84rem) or (height < 49rem) {
    .status-stack { transform: translate(-62%, -0.875rem); }
  }
  .reserve {
    display: flex; padding: 0; border: 0; border-radius: var(--space-1-5); background: transparent;
    cursor: pointer; font-variant-numeric: tabular-nums;
  }
  .risk-pill {
    position: relative;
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
