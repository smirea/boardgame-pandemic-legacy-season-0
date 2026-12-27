<script lang="ts">
  import type { BoardRiskSpotlight } from "#lib/scene/citySignals.ts";
  import { getKeypads } from "#lib/cards/editions.ts";
  import { operations, pendingFile } from "#lib/files/documents.ts";
  import { pack, passageRoom, playerDrawLabel, playReveals, type CityId, type Command, type InfiltrationSiteId, type RoomId, type OptionItem, type SeatId, type TeamId } from "@repo/game";
  import { actor, liveMotion } from "#lib/motion/layout.svelte.ts";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { measurePanels, modalFocus, rememberTrigger, restoreTrigger, Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { tick, untrack, type Snippet } from "svelte";
  import { fly } from "svelte/transition";
  import { EventSelection } from "#lib/events/selection.svelte.ts";
  import EventBar from "#lib/events/EventBar.svelte";
  import Blueprint from "#lib/infiltration/Blueprint.svelte";
  import { orderRoom, roomLabel, roomOrders, selectedRoomFor, selectToken } from "#lib/infiltration/plan.ts";
  import DeckTally from "#lib/cards/DeckTally.svelte";
  import ThreatSpread from "#lib/cards/ThreatSpread.svelte";
  import { cityHoverFacts, deckTally, drawRisks } from "#lib/cards/tally.ts";
  import type { MiniatureId } from "#lib/pieces/inventory.ts";
  import HeldCard from "#lib/cards/HeldCard.svelte";
  import PlayingCard, { incidentNote } from "#lib/cards/PlayingCard.svelte";
  import type { Card } from "#lib/cards/catalog.ts";
  import type { Folder } from "./surfaces.ts";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { stockOf, type DeckPrompt, type InspectablePile } from "#lib/scene/cardMoves.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import { tableConnected, type SessionView } from "#lib/session/session.svelte.ts";
  import { sameProposal } from "#lib/session/agreement.ts";
  import ReadingsArchive from "#lib/story/ReadingsArchive.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { UpkeepMap } from "#lib/resolution/budget.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { pxToRem, remToPx } from "#lib/design/tokens.ts";
  import CityRing from "./CityRing.svelte";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import BoardSurface from "./BoardSurface.svelte";
  import MissionCalendar from "./MissionCalendar.svelte";
  import FieldNotes from "./FieldNotes.svelte";
  import Orders from "./Orders.svelte";
  import OrderSheet from "./OrderSheet.svelte";
  import PlayerHand from "./PlayerHand.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { cityCardContext } from "#lib/board/cityInfo.ts";
  import { decisionTitle, orderLabel, destination, immediate, involves, nameOf, orders, routeHint, teamLabel } from "./orders.ts";
  import { recalledCities, visibleHistory } from "./history.ts";
  import { cardOrders, orderCards, orderFor, pickCard, pieceChoices, selectedOrder, stillOffered, type Order, type OrderSource } from "./orderPlan.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  type Detail =
    | { kind: "card"; card: Card; id: string; seat: SeatId }
    | { kind: "print"; card: Card }
    | { kind: "calendar"; month: number }
    | { kind: "known"; device?: boolean }
    | { kind: "sites" | "history" };

  let { session, assets, marks, onmenu, onfiles, onbox, onpassport, seatStatus, upkeep, passive = false, covered = false, obscured = false }: {
    marks: Snippet;
    session: SessionView;
    assets: DeskAssetBundle;
    onmenu?: (event: MouseEvent & { currentTarget: HTMLButtonElement }) => void;
    onfiles: (section: Folder) => void;
    onbox?: () => void;
    seatStatus?: string | null;
    onpassport?: (id: SeatId) => void;
    upkeep?: UpkeepMap;
    passive?: boolean;
    covered?: boolean;
    obscured?: boolean;
  } = $props();

  const table = new Table();
  let stage = $state<HTMLElement>();
  let top = $state<HTMLElement>();
  let bottom = $state<HTMLElement>();
  const panels = measurePanels({
    get stage() { return stage; },
    get extraPanels() {
      return upkeep
        ? [
            stage?.closest(".campaign")?.querySelector<HTMLElement>(".cover.docked"),
            stage?.closest(".campaign")?.querySelector<HTMLElement>('nav[aria-label="Table talk"]'),
          ]
        : [top, bottom, sidebar];
    },
  });
  const clearances = $derived.by(() => {
    const [first, second, third] = panels.covered;
    if (upkeep && first && stage) {
      const talkBottom = second ? second.y + second.height : 0;
      return { top: talkBottom, bottom: stage.clientHeight, right: first.x };
    }
    if (!first || !second || !third || !stage) return;
    return {
      top: first.y + first.height,
      bottom: second.y,
      right: third.x,
      fullRows: first.height > remToPx(5),
    };
  });

  export function pan(key: string) {
    return (!site || boardAim || !!upkeep) && board?.pan(key);
  }

  export function mapMoved() {
    return (!site || boardAim || !!upkeep) && !!board?.mapMoved();
  }

  export function fitMap() {
    if (!site || boardAim || !!upkeep) board?.fitMap();
  }
  const guide = getGuide();
  const keypads = getKeypads();
  let board = $state<ReturnType<typeof BoardSurface>>();
  const campaign = liveMotion();

  export function turnPending() {
    return board?.turnPending();
  }

  export function revealing() {
    return !!pair || board?.revealing();
  }

  const current = $derived(session.view!);
  const staged = $derived(board?.pendingReport());
  // Opening draws can be queued. Keep the next draw live without naming a city before its card turns.
  const openingThreat = $derived(current.phase === "setup.threat" && staged?.view.phase === "setup.threat" ? staged.view.game : null);
  const report = $derived(openingThreat ? undefined : staged);
  export function pendingReport() {
    return report;
  }

  export function resolving() {
    return board?.resolving();
  }
  $effect(() => { table.stage.speed = session.playbackRate; });
  const prior = $derived(board?.pendingDraw());
  const pair = $derived(prior && board?.pendingPair());
  const view = $derived.by(() => {
    if (openingThreat && current.game) return {
      ...current, game: { ...openingThreat, openingThreatsLeft: current.game.openingThreatsLeft },
    };
    const live = report?.view ?? current;
    if (!prior || !live.game) return live;
    if (pair) return {
      ...live, viewer: pair.viewer, viewerSeat: pair.viewerSeat, phase: pair.phase,
      decisionOwner: null, options: [], observedActions: [], game: prior,
    };
    const { cities, satellites, recentLog, surveillanceLoss } = prior;
    const supplies = { ...live.game.supplies, satellites: prior.supplies.satellites };
    return { ...live, game: { ...live.game, cities, satellites, recentLog, surveillanceLoss, supplies } };
  });
  const game = $derived(view.game);
  const piles = $derived(board?.visibleStock() ?? stockOf(game));
  export function visibleView() {
    return view;
  }
  export function visibleStock() {
    return piles;
  }
  // Draw odds and known cards belong to the team, even as the active seat changes mid-flight.
  const settled = $derived(board?.lastSettled());
  const knowledge = $derived(settled?.game &&
    !!settled.viewerSeat === !!current.viewerSeat &&
    settled.campaign.month === current.campaign.month && settled.campaign.attempt === current.campaign.attempt
    ? settled : current);
  const supplies = $derived(knowledge.game);
  const quickTally = $derived(supplies ? deckTally(supplies) : null);
  const risks = $derived(supplies?.insights.threat.atRisk ?? []);
  const hoverTelemetry = $derived(
    supplies ? (id: CityId) => cityHoverFacts(supplies, id, seat => nameOf(knowledge, seat)) : undefined,
  );
  let blueprint = $state<ReturnType<typeof Blueprint>>();
  const crossing = $derived.by(() => {
    const passage = blueprint && site && !aiming ? blueprint.beforeDiscovery() : undefined;
    // A short crossing can finish before the card that paid for it returns to the hand.
    return passage ?? (session.moment || game?.pendingTop || session.readOnly ? board?.payment() : undefined);
  });
  const placing = $derived(report?.dealing === false || !!pair);
  const reported = $derived(crossing ?? view);
  const presenting = $derived(!crossing && !openingThreat && (!!pair || !!session.moment || (!!board?.revealing() &&
    (reported.phase !== "playing.actions" || !!reported.game?.pendingTop))));
  $effect.pre(() => {
    if (!placing) return;
    const origin = document.activeElement;
    if (!origin) return;
    const card = origin.getAttribute("data-hand-card");
    const before = untrack(() => view);
    if (card) {
      // A guest's confirmation closes back onto the paid card before the host replies.
      const payment = before.game?.pendingTop;
      if ((payment?.t !== "discard-card" && payment?.t !== "cover-mitigation") ||
          payment.seat !== before.viewerSeat ||
          !origin.closest(`[data-seat="${payment.seat}"]`) ||
          untrack(() => current.game?.players[payment.seat].hand.some(item => item.id === card))) return;
    } else if (!origin.closest("[data-orders], [data-order-sheet], [data-deck-action]")) return;
    const restore = untrack(() => panel?.orderReturn(origin));
    return () => {
      void tick().then(() => {
        const active = document.activeElement;
        if (card && (!tableConnected(session) || !session.localPlayers.includes(before.viewer))) return;
        if (!covered && !obscured && !detail && (active === document.body || active === origin)) restore?.();
      });
    };
  });
  let sidebar = $state<HTMLElement>();
  let revealReturn: Element | null = null;
  $effect.pre(() => {
    if (!crossing) return;
    return () => {
      const trigger = revealReturn;
      revealReturn = null;
      const origin = sidebar?.querySelector(":focus");
      if (!origin && !trigger) return;
      const restore = panel?.orderReturn(origin ?? null);
      void tick().then(() => {
        if (!sidebar?.isConnected || covered || obscured || detail) return;
        const active = document.activeElement;
        if (active !== document.body && active !== trigger) return;
        if (!focusReveals() && !origin?.isConnected) restore?.();
      });
    };
  });
  const notes = $derived(!crossing && board?.movingTeam() ? knowledge : reported);
  const history = $derived(visibleHistory(notes));
  const recalled = $derived(recalledCities(notes, history[0]?.t === "turn" ? history[1] : history[0]));
  const issued = $derived(operations(view));
  const viewer = $derived(view.viewerSeat ?? game?.active);
  // A delayed pair can switch seats between session revisions. Measure before either fan changes.
  let previousViewer: SeatId | undefined;
  $effect.pre(() => {
    if (previousViewer && viewer !== previousViewer) campaign?.prepare();
    previousViewer = viewer;
  });
  const perspective = $derived(view.viewer);
  const team = $derived(game?.seats.filter((id) => id !== viewer) ?? []);
  const palette = $derived(assets.palette);
  let detail = $state.raw<Detail | null>(null);
  $effect.pre(() => {
    if (detail?.kind !== "card") return;
    const displayed = untrack(() => view);
    return () => campaign?.prepare(view === displayed);
  });
  const eventView = $derived(pair?.game ? { ...view, game: pair.game } : view);
  const eventSelection = $derived(detail?.kind === "card" && detail.card.face.kind === "event"
    ? new EventSelection(() => eventView, detail.seat, detail.id) : null);
  const eventPlayer = $derived.by(() => {
    if (passive || !eventSelection || !eventSelection.aim.event) return;
    const holder = view.table.seats.find(s => s.seat === eventSelection.seat)?.player;
    return holder && session.localPlayers.includes(holder) ? holder : undefined;
  });
  const eventHolder = $derived(pair && !pair.game?.firstDraw ? undefined : eventPlayer);
  const aiming = $derived(eventHolder ? eventSelection?.map : undefined);
  const eventPieces = $derived(eventHolder ? eventSelection?.pieces : undefined);
  let ringChoice = $state.raw<{ id: CityId; groups: ReturnType<typeof groupActions>; source: OrderSource }>();
  let touch = false;
  function press(event: PointerEvent) {
    if (!event.isPrimary) return;
    if (touch) table.hover(null);
    touch = event.pointerType === "touch";
  }
  let choice = $state.raw<Order | null>(null);
  let menuButton = $state<HTMLButtonElement>();
  export function focusMenu() {
    menuButton?.focus({ preventScroll: true });
  }

  let preview = $state<string>();
  const tracking = $derived(notes.game?.objectives.find(o => o.status === "active" && o.id === preview));
  let printFlipped = $state(false);
  $effect.pre(() => {
    void detail;
    printFlipped = false;
  });
  const offers = $derived(view.options.filter((item) => item.command.type === "ACTION"));
  const orderTrigger = rememberTrigger(() => !!choice, {
    prefer: focusReveals,
    fallback: () => {
      if (!covered && !obscured) panel?.focusOrder();
    },
  });
  const inspection = modalFocus(() => detail?.kind, () => !!eventSelection, { prefer: focusOrderSheet });
  const choosing = $derived(!!choice || !!detail);
  // An order that only needs a city is given on the map itself.
  const aimed = $derived(choice?.plan.kind === "cities" && choice.plan.map ? choice : null);
  const routesFrom = $derived.by((): CityId | undefined => {
    const command = aimed?.choices[0]?.command;
    if (command?.type !== "ACTION") return;
    const action = command.action;
    if (action.a === "drive") return here;
    if (action.a === "drive-team") return game?.teams.find(team => team.id === action.team)?.city ?? undefined;
  });
  let panel = $state<ReturnType<typeof Orders>>();
  let picker = $state<ReturnType<typeof OrderSheet>>();
  let blueprintButton = $state<HTMLButtonElement>();
  let pendingReturn: {
    origin: Element;
    submitter: Element;
    restore: () => void;
    command: Command;
    revision: string;
    epoch: number;
    notice: SessionView["notice"];
  } | undefined;

  let submitted: { command: Command; revision: string; ballots: SessionView["ballots"] } | undefined;

  function votedFor(command: Command) {
    return session.ballots.some(vote => vote.player === session.player && sameProposal(vote, command));
  }

  function closeBallot() {
    if (!choice) return;
    choice = null;
    void tick().then(() => {
      if (!sidebar?.isConnected || covered || obscured || detail || choice) return;
      const button = sidebar.closest(".campaign")?.querySelector<HTMLElement>("[data-withdraw]:enabled");
      restoreTrigger(button);
    });
  }

  // A draft and its submitter can both change before the host signs the ballot.
  $effect.pre(() => {
    const { ballots, revision, status } = session;
    if (!submitted) return;
    if (status !== "connected" || revision !== submitted.revision) submitted = undefined;
    else if (ballots !== submitted.ballots && votedFor(submitted.command)) {
      submitted = undefined;
      untrack(closeBallot);
    }
  });

  $effect.pre(() => {
    const revision = session.revision;
    const epoch = session.cueEpoch;
    const disconnected = session.mode === "join" && session.status !== "connected";
    const notice = session.notice;
    void session.ballots;
    const request = pendingReturn;
    if (!request) return;
    const accepted = votedFor(request.command);
    if (revision === request.revision && !disconnected && (!notice || notice === request.notice) && !accepted) return;
    pendingReturn = undefined;
    if (disconnected || epoch !== request.epoch + 1) return;
    const active = document.activeElement;
    if (active !== request.origin && active !== request.submitter &&
      !(request.command.type === "PLAY" && active === document.body && request.submitter.closest("[inert]"))) return;
    void tick().then(() => {
      if (session.revision !== revision || covered || obscured || detail) return;
      if (document.activeElement === request.origin) {
        if (request.command.type === "ACTION" || request.command.type === "PLAY") focusReveals();
        if (request.command.type === "ACTION" && request.origin.matches('[data-orders] .row[aria-disabled="true"]')) {
          request.restore();
        }
        if (!placing && (request.command.type === "DRAW_THREAT" || request.command.type === "DRAW_PLAYER_CARDS")) request.restore();
        return;
      }
      if (document.activeElement !== document.body && !document.activeElement?.closest("[inert]")) return;
      if (picker) picker.focusChoice();
      else if (controlsTokens && site === "pearl" && blueprint) {
        if (!focusReveals()) blueprint.focusBlueprint();
      } else request.restore();
    });
  });

  $effect(() => {
    const mark = !covered && !obscured && !site && tracking;
    table.markTargets(mark ? mark.positions.map(p => p.city) : []);
  });

  function openBlueprint(id: InfiltrationSiteId) {
    if (!choosing && sites.includes(id)) {
      preview = undefined;
      showSite(id);
    }
  }

  const legal = $derived.by(() => {
    if (upkeep) return upkeep.cities;
    if (eventSelection) return new Set(aiming?.cities ?? []);
    if (passive || session.readOnly) return new Set<CityId>();
    if (choice?.plan.kind === "cities") return new Set(choice.plan.map ? choice.plan.cities.keys() : []);
    if (choice) return new Set(choice.plan.kind === "groups" ? [] : choice.choices.flatMap(o => destination(view, o.command) ?? []));
    return new Set<CityId>();
  });
  function stepCard(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || covered || obscured) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const selector = handPick
      ? '[data-hand-card][aria-disabled="false"], [data-order-sheet] .commit'
      : '[data-card-pick] button[aria-disabled="false"], [data-event-bar] button.play:enabled, [data-order-sheet] .commit';
    const cards = Array.from(stage?.querySelectorAll<HTMLButtonElement>(selector) ?? []);
    const index = cards.findIndex(node => node === event.target);
    if (index < 0 || cards.length < 2) return;
    event.preventDefault();
    cards[(index + (event.key === "ArrowRight" ? 1 : -1) + cards.length) % cards.length]?.focus();
  }
  const handPick = $derived.by(() => {
    if (!choice || detail || ordersPassive || presenting) return;
    const payment = orderCards(view, choice);
    return payment?.owner ? payment.available : undefined;
  });
  const selected = $derived.by(() => {
    if (!game || !choice) return [];
    // The card every destination costs lifts out of the hand while the map is aimed.
    if (aimed) return game.players[game.active].hand.filter(h => aimed.choices.every(item => involves(item, h.id))).map(h => h.id);
    const current = selectedOrder(choice);
    if (current) return game.seats.flatMap(seat => game.players[seat].hand.filter(h => involves(current, h.id)).map(h => h.id));
    if (choice.plan.kind === "cards" && choice.choices.length === 1) {
      const item = choice.choices[0]!;
      const fixed = game.seats.flatMap(seat => game.players[seat].hand
        .filter(h => involves(item, h.id) && !item.payment?.pool.includes(h.id)).map(h => h.id));
      return [...fixed, ...choice.picked];
    }
    return choice.picked;
  });

  const pending = $derived(game?.pendingTop);
  const tokenChoice = $derived(pending?.t === "reveal-pearl-tokens" || (pending?.t === "room-choice" && pending.room === "pearl-access-panel"));
  const sites = $derived(Object.values(game?.infiltrationSites ?? {}).map(item => item.site));
  const agent = $derived(game?.players[game.active].infiltration);
  const follow = $derived<InfiltrationSiteId | undefined>(tokenChoice ? "pearl" :
    pending?.t === "room-choice" ? pack.roomById[pending.room].site : agent?.site);
  const siteTurn = $derived(!passive && !crossing && agent && !pending && view.phase === "playing.actions" &&
    game?.active === view.viewerSeat ? game : null);
  $effect(() => {
    const turn = siteTurn;
    if (!turn) return;
    void tick().then(() => {
      if (!sidebar?.isConnected || covered || obscured || choosing || siteTurn !== turn) return;
      if (!document.activeElement?.matches('.blueprint :is(.room, .hit, .hatch)[aria-disabled="true"]')) return;
      sidebar.querySelector<HTMLElement>('.row[aria-disabled="false"], .go:enabled')?.focus({ preventScroll: true });
    });
  });
  const controlsTokens = $derived(tokenChoice && !passive && !!view.viewerSeat && view.decisionOwner === view.viewerSeat);
  const focus = $derived(`${game?.turn}:${game?.active}:${follow}:${controlsTokens}`);
  let override = $state.raw<{ focus: string; site?: InfiltrationSiteId }>();
  const site = $derived(override?.focus === focus && (!override.site || sites.includes(override.site)) ? override.site : follow);
  let riskHover = $state(false);
  let hoveredCardCity = $state<CityId | null>(null);
  let hoveredSeat = $state<SeatId | null>(null);
  const hoverBlocked = $derived(choosing || covered || obscured || !!site);
  $effect(() => {
    if (hoverBlocked || !supplies) riskHover = false;
    if (hoverBlocked) {
      hoveredCardCity = null;
      hoveredSeat = null;
    }
  });
  function oncardhover(city: CityId, active: boolean) {
    if (active) hoveredCardCity = hoverBlocked ? null : city;
    else if (hoveredCardCity === city) hoveredCardCity = null;
  }
  function onseathover(seat: SeatId, active: boolean) {
    if (active) hoveredSeat = hoverBlocked ? null : seat;
    else if (hoveredSeat === seat) hoveredSeat = null;
  }
  const riskSpotlights = $derived.by<BoardRiskSpotlight[]>(() => {
    if (hoverBlocked) return [];
    const spots: BoardRiskSpotlight[] = riskHover && supplies ? drawRisks(supplies.insights.threat) : [];
    if (hoveredCardCity) spots.push({ city: hoveredCardCity, pct: 100, kind: "card" });
    return spots;
  });
  const selectedRoom = $derived(selectedRoomFor(view, choice?.choices));
  let firstToken = $state("");

  export function focusOrderSheet() {
    if (covered || obscured || detail || aiming || !picker) return false;
    picker.focusChoice();
    return true;
  }

  export function focusReveals() {
    if (covered || obscured || detail || !controlsTokens || pending?.t !== "reveal-pearl-tokens" || site !== "pearl" || !blueprint) return false;
    if (crossing) revealReturn = document.activeElement;
    else blueprint.focusBlueprint();
    return true;
  }

  function showSite(id?: InfiltrationSiteId) {
    campaign?.prepare(true);
    const origin = document.activeElement;
    if (id || origin?.closest(".blueprint")) {
      void tick().then(() => {
        if (site !== id || covered || obscured || choosing || aiming) return;
        if (document.activeElement !== document.body && document.activeElement !== origin) return;
        if (id) blueprint?.focusBlueprint();
        else if (controlsTokens) panel?.focusOrder();
        else blueprintButton?.focus({ preventScroll: true });
      });
    }
    detail = null;
    override = { focus, site: id };
  }

  function room(id: RoomId, via: "door" | "passage" = "door") {
    const source: OrderSource = next => roomOrders(next, id, via);
    selectOrder(roomLabel(view, id), source(view), source);
  }

  export function communication() {
    return { surface: table.surface, inspecting: inspecting && !upkeep, writing: !!game && (!site || !!upkeep) };
  }

  function token(id: string) {
    const pick = selectToken(view, firstToken, id);
    if (typeof pick === "string") firstToken = pick;
    else commit(pick);
  }

  $effect.pre(() => {
    if (detail?.kind === "known" && !resolving() && !supplies?.peekedThreatCards.length) detail = null;
  });

  let lastLog: number | undefined;
  let lastAttempt: string | undefined;
  let lastViewer: string | undefined;
  let lastEpoch: number | undefined;
  let heldEpoch: number | undefined;
  $effect.pre(() => {
    void session.revision;
    ringChoice = undefined;
    if (touch) untrack(() => table.hover(null));
    const player = perspective;
    const hidden = covered || !!upkeep;
    // A held City must not tell the guest that the next card forces a decision.
    const epoch = session.cueEpoch;
    const continuous = player === lastViewer && lastEpoch !== undefined &&
      (epoch === lastEpoch + 1 || (heldEpoch !== undefined && (epoch === heldEpoch || epoch === heldEpoch + 1)));
    if (continuous && !hidden && placing) {
      heldEpoch = epoch;
      if (untrack(() => detail?.kind === "card")) return;
    } else heldEpoch = undefined;
    untrack(() => {
      const keepOrder = choice && !hidden && !passive && continuous &&
        view.phase === "playing.actions" && game?.active === view.viewerSeat && !pending &&
        session.lastCues.some(cue => cue.cue === "event-played" && cue.seat !== view.viewerSeat) &&
        stillOffered(choice, view);
      lastViewer = player;
      lastEpoch = epoch;
      if (!keepOrder) choice = null;
      firstToken = "";
      if (hidden) preview = undefined;
      const attempt = [view.campaign.month, view.campaign.attempt].join("/");
      const sameAttempt = lastAttempt === attempt;
      lastAttempt = attempt;
      const latest = game?.recentLog.at(-1);
      const peek = latest?.t === "action" && latest.action === "tracking-device-peek"
        && sameAttempt && !!view.viewerSeat && lastLog !== undefined && latest.seq > lastLog;
      lastLog = latest?.seq;
      if (peek && !passive && game?.peekedThreatCards.length) {
        detail = { kind: "known", device: true };
        return;
      }
      if (sameAttempt && !hidden && game && (eventPlayer ||
          (detail?.kind === "known" && !detail.device))) return;
      if (detail?.kind === "card" && continuous && sameAttempt && !hidden && view.phase.startsWith("playing.")) {
        const { seat, id, card } = detail;
        if (game?.players[seat]?.hand.some(item => item.id === id)) {
          if (card.face.kind === "city" && !peek && !game.pendingTop) return;
        } else if (inspection.trigger?.matches("[data-hand-card]")) {
          inspection.trigger = inspection.trigger.closest("[data-seat]")?.querySelector(".person") ?? null;
        }
      }
      if (detail?.kind === "calendar" && sameAttempt && game && !hidden) return;
      detail = null;
    });
  });

  function choose(label: string, options: OptionItem[], fromCard?: string, source?: OrderSource, aimed = false) {
    if (!options.length || passive) return;
    detail = null;
    if (immediate(view, options, aimed || choice?.plan.kind === "cities" || choice?.plan.kind === "groups")) {
      commit(options[0]!.command);
      return;
    }
    choice = orderFor(view, label, options, choice ?? undefined, fromCard, source);
    const target = orderRoom(view, options[0]!);
    if (target) showSite(pack.roomById[target].site);
  }

  function begin(label: string, items: OptionItem[], id?: string, source?: OrderSource, aimed = false) {
    if (!items.length || passive) return;
    if (id && !immediate(view, items, aimed)) {
      orderTrigger.current = inspection.takeTrigger() ?? document.activeElement?.closest(".card-actions")?.previousElementSibling ?? document.activeElement;
    }
    else if (choice) orderTrigger.current = document.activeElement;
    choice = null;
    choose(label, items, id, source, aimed);
  }

  function selectOrder(label: string, items: OptionItem[], source?: OrderSource) {
    const current = choice?.choices;
    if (current && items.length < current.length && items.every(item => current.some(option => option.key === item.key))) {
      choose(label, items);
    } else begin(label, items, undefined, source);
  }

  export function commit(command: Command) {
    if (passive) return;
    const submitter = document.activeElement;
    const origin = inspection.trigger ?? (submitter?.closest("[data-order-sheet]") ? orderTrigger.current : submitter);
    const restore = panel?.orderReturn(origin);
    const { cueEpoch: epoch, revision, notice, ballots } = session;
    const collective = command.type === "DECIDE" && !view.decisionOwner;
    const problem = session.send(command);
    pendingReturn = !problem && origin && submitter && restore
      ? { origin, submitter, restore, command, revision, epoch, notice } : undefined;
    if (!problem) {
      if (collective && session.mode === "join") submitted = { command, revision, ballots };
      else if (collective && votedFor(command)) closeBallot();
      else if (command.type !== "PLAY" || command.player === perspective) choice = null;
      if (command.type === "PLAY" || command.type === "DECIDE") detail = null;
    }
  }

  function city(id: CityId, van?: TeamId, piece?: MiniatureId) {
    if (upkeep) return upkeep.pick(id);
    if (eventSelection) {
      const next = van && eventPieces?.get(van);
      if (next) eventSelection.choose(next);
      else if (aiming) eventSelection.pickCity(id);
      return;
    }
    if (touch && !choice) table.hover(id);
    if (van && game?.teams.some(t => t.id === van && t.city === id)) {
      const matches = targets?.get(van);
      if (matches) return choose(teamLabel(van), matches);
      if (!choice && !passive) {
        const teamOrders: OrderSource = next => next.options.filter(({ command: c }) => c.type === "ACTION" && c.action.a === "drive-team" && c.action.team === van);
        const drive = teamOrders(view);
        if (drive.length) return begin(orders["drive-team"][0], drive, undefined, teamOrders);
      }
    }
    if (id === here && (piece === "agent" || piece === "cube")) {
      const source: OrderSource = next => localOptions(next).filter(({ command }) =>
        command.type === "ACTION" && pieceActions[piece].includes(command.action.a));
      const options = mapReady ? source(view) : [];
      if (touch && !choice && canOpenRing && options.length) {
        ringChoice = { id, groups: groupActions(options), source };
        return;
      }
      if (options.length) return begin(piece === "agent" ? "Remove agent" : "Treat", options, undefined, source);
    }
    const routesTo: OrderSource = next => next.options.filter(o => o.command.type === "ACTION" && destination(next, o.command) === id);
    if (choice) {
      const routes = markedRoutes(id);
      if (routes?.length && !passive) choose(pack.cityById[id].name, routes, undefined, routesTo);
      return;
    }
    if (!canOpenRing) return;
    const source = id === here ? localOptions : routesTo;
    const routes = source(view);
    const groups = groupActions(routes);
    // A finger covers the cost and can straddle two discs. Confirm an unaimed tap on the ring.
    if (groups.size > 1 || (touch && groups.size)) ringChoice = { id, groups, source };
    else if (routes.length) begin(pack.cityById[id].name, routes, undefined, source, true);
  }

  let sentEvent: { id: string; revision: string } | undefined;
  function playDirectly(selection: EventSelection) {
    const holder = eventHolder;
    const { play, arrivals, pursuit } = selection.aim;
    if (!holder || !play || playReveals(play) || pursuit || arrivals?.some(a => a.requested || a.symptomsReturned)) return;
    sentEvent = { id: selection.cardId, revision: session.revision };
    commit({ type: "PLAY", player: holder, play });
  }

  function event(item: Card, id: string, seat: SeatId) {
    if (sentEvent?.id === id && sentEvent.revision === session.revision) return;
    detail = { kind: "card", card: item, id, seat };
    const selection = eventSelection;
    // Undo is the review for a direct play, and only the active seat has one, during its own actions.
    if (!selection || !eventHolder || crossing || pending || view.phase !== "playing.actions" ||
      seat !== game?.active || seat !== view.viewerSeat) return;
    if (!selection.aim.groups.length) playDirectly(selection);
  }

  function card(item: Card, id: string, seat: SeatId, inspect = false) {
    if (eventSelection) return;
    if (inspect) {
      detail = { kind: "print", card: item };
      return;
    }
    campaign?.prepare(true);
    if (choice?.plan.kind === "cards") {
      const changed = handPick && pickCard(choice, id);
      if (changed) choice = changed;
      return;
    }
    if (item.face.kind !== "event" && (pending?.t === "hand-limit" || pending?.t === "discard-card")) {
      const discard = uses(id, seat).find(o => o.command.type === "DECIDE");
      if (discard) {
        const undoable = pending.t === "hand-limit" && seat === view.viewerSeat && seat === game?.active &&
          (view.phase !== "playing.draw" || game.players[seat].hand.length > game.players[seat].handLimit + 1);
        if (undoable) commit(discard.command);
        else selectOrder(item.title, [discard]);
        return;
      }
    }
    if (handPick && choice?.plan.kind === "cities" && !choice.plan.map && item.face.kind === "city") {
      const matches = choice.plan.cities.get(item.face.city);
      if (matches) {
        choose(item.title, matches);
        return;
      }
    }
    if (choice && choice.plan.kind !== "single") {
      const primary = choice.choices.filter(({ command: c }) => c.type === "ACTION" &&
        "card" in c.action && c.action.card === id && c.action.a !== "clinic-planner-flight" && c.action.a !== "create-checkpoint");
      const choices = primary.length ? primary : choice.choices.filter(o => involves(o, id));
      if (choices.length && choices.length < choice.choices.length) {
        choose(item.title, choices, id);
        return;
      }
    }
    if (item.face.kind === "event") return event(item, id, seat);
    const choices = mapReady ? uses(id, seat) : [];
    if (choices.length && choices.every(o => o.command.type === "ACTION")) begin(item.title, choices, id, next => cardOrders(next, id), true);
    else detail = { kind: "card", card: item, id, seat };
  }

  function uses(id: string, seat: SeatId) {
    if (passive || crossing || !game?.players[seat].hand.some(c => c.id === id)) return [];
    return cardOrders(view, id);
  }

  const targets = $derived(pieceChoices(choice));
  const boardAim = $derived(!!eventSelection || !!targets || (choice?.plan.kind === "cities" && choice.plan.map));
  const showBlueprint = $derived(!boardAim && !!site);
  const inspecting = $derived(!!detail && !eventSelection);
  const piecePrompts = $derived.by(() => {
    const surface = table.surface;
    const seats = game?.seats;
    const pieces = eventSelection ? eventPieces : targets;
    if (!pieces || !seats || !surface || ordersPassive || covered || obscured || (!eventSelection && detail)) return [];
    return [...pieces.keys()].flatMap(id => {
      const seat = seats.find(s => s === id);
      const spot = seat ? table.pawnAnchor?.(passportForSeat(view, seat)) : id && table.teamAnchor?.(id);
      return spot ? [{ id, seat, ...surface.toScreen(spot) }] : [];
    });
  });
  function person(seat: SeatId) {
    if (eventSelection) {
      const next = eventPieces?.get(seat);
      if (next) eventSelection.choose(next);
      return;
    }
    const matches = targets?.get(seat);
    if (matches) return choose(nameOf(view, seat), matches);
    const passport = view.campaign.passports[passportForSeat(view, seat)];
    if (onpassport && Object.values(passport.aliases).some((a) => a.created)) onpassport(seat);
  }

  const ordersPassive = $derived(passive || !!crossing || !!pair);
  const decisionOptions = $derived(view.options.filter(item => item.category === "decision"));
  const decisionStep = $derived.by(() => {
    if (!pending || tokenChoice || pendingFile(view) || !view.viewerSeat ||
      (view.decisionOwner && view.decisionOwner !== view.viewerSeat)) return;
    switch (pending.t) {
      case "forecast": case "create-aliases": case "door14-briefcase":
      case "escalation": case "hand-limit": case "discard-card": return;
    }
    return JSON.stringify([view.viewerSeat, pending, decisionOptions.map(item => item.key)]);
  });
  let dismissed = $state<string>();
  const voted = $derived(!view.decisionOwner && session.ballots.some(vote => vote.player === session.player));
  const reopen = $derived(!!decisionStep && !voted && dismissed === decisionStep);

  $effect.pre(() => {
    if (dismissed && (voted || dismissed !== decisionStep)) dismissed = undefined;
    if (!decisionStep || reopen || voted || !pending || !decisionOptions.length || ordersPassive || presenting ||
      covered || obscured || detail || aiming || choice) return;
    choice = orderFor(view, decisionTitle(view, pending), decisionOptions);
  });

  function dismissOrder() {
    dismissed = decisionStep;
    choice = null;
  }

  const mapReady = $derived(!ordersPassive && !presenting && !choice && !aiming && !site);
  const canOpenRing = $derived(mapReady && !detail && !obscured && !covered && !upkeep && !pending &&
    view.phase === "playing.actions" && game?.active === view.viewerSeat);
  const trips = $derived.by(() => {
    const routes = new Map<CityId, OptionItem[]>();
    if (!canOpenRing) return routes;
    for (const item of offers) {
      const id = destination(view, item.command);
      if (!id) continue;
      const items = routes.get(id) ?? [];
      items.push(item);
      routes.set(id, items);
    }
    return routes;
  });
  const here = $derived(game?.players[game.active].location);
  const pieceActions: Record<"agent" | "cube", (keyof typeof orders)[]> = {
    agent: ["neutralize-agent", "crime-boss-remove", "auth-715-clear"],
    cube: ["treat", "experimental-medicine-treat", "field-medic-treat"],
  };
  const localOptions: OrderSource = next => {
    const location = next.game?.players[next.game.active].location;
    return next.options.filter(({ command }) => command.type === "ACTION" && (
      ["neutralize-agent", "treat", "experimental-medicine-treat", "share-intel", "build-safehouse", "assemble-team",
        "get-treatment", "disrupt-trial", "acquire-targets", "cobbler-convert", "enter-infiltration", "change-alias", "disable-satellite", "identify-target-city", "aluminum-take",
        "politician-give", "shop-owner-swap", "spy-camera-draw", "test-pilot-remove-satellite"].includes(command.action.a)
      || (location && destination(next, command) === location)
    ));
  };

  $effect.pre(() => { if (!canOpenRing) ringChoice = undefined; });
  const ring = $derived.by(() => {
    if (!ringChoice || !canOpenRing || !table.surface || !clearances) return;
    const anchor = table.surface.toScreen(CITY_POS[ringChoice.id]);
    return { ...ringChoice, anchor, left: anchor.x > clearances.right / 2 };
  });
  rememberTrigger(() => !!ring, { fallback: () => {
    if (canOpenRing) panel?.focusOrder();
  } });
  const localOrders = $derived(groupActions(canOpenRing ? localOptions(view) : []));
  function groupActions(items: OptionItem[]) {
    return Map.groupBy(items, ({ command }) => {
      if (command.type !== "ACTION") throw new Error("Expected an action shortcut");
      return command.action.a;
    });
  }
  function shortcut(kind: keyof typeof orders, items: OptionItem[], source: OrderSource, id?: string, aimed = !!id) {
    begin(orders[kind][0], items, id, next => source(next).filter(({ command }) => command.type === "ACTION" && command.action.a === kind), aimed);
  }
  function markedRoutes(id: CityId) {
    return choice?.plan.kind === "cities" && choice.plan.map ? choice.plan.cities.get(id) : undefined;
  }
  function cityHint(id: CityId) {
    if (upkeep) return legal.has(id) ? upkeep.hint : undefined;
    if (eventSelection) return legal.has(id) ? aiming?.title : "Unavailable";
    const routes = markedRoutes(id);
    const command = routes?.[0]?.command;
    if (routes && command?.type === "ACTION" && command.action.a === "drive-team") return routeHint(view, id, routes);
    if (id !== here || !localOrders.size) {
      const options = trips.get(id);
      if (!options) return;
      const kinds = [...groupActions(options).keys()];
      return kinds.length > 1 ? kinds.length + " actions" : routeHint(view, id, options) ?? orders[kinds[0]!][0];
    }
    if (localOrders.size > 1) return localOrders.size + " local actions";
    if (pieceActions.agent.some(kind => localOrders.has(kind))) return "Select an agent to remove";
    if (pieceActions.cube.some(kind => localOrders.has(kind))) return "Select a cube to treat";
    return "Local actions";
  }
  const deckPrompt = $derived.by((): DeckPrompt | null => {
    const activeGame = reported.game;
    if (!activeGame || ordersPassive || presenting || report?.dealing === false || report?.placement || activeGame.pendingTop) return null;
    if (reported.phase === "setup.threat" && piles.threat > 0 && reported.options.some(o => o.command.type === "FLIP_OPENING_THREAT")) {
      return { pile: "threat", label: `Reveal threat\n${activeGame.openingThreatsLeft} left` };
    }
    if (reported.phase === "playing.threat" && piles.threat > 0 && reported.options.some(o => o.command.type === "DRAW_THREAT")) {
      return { pile: "threat", label: `Draw threat\n${activeGame.threatsLeft} left` };
    }
    if (reported.phase === "playing.draw" && activeGame.playerDeckCount >= (activeGame.firstDraw ? 1 : 2) && piles.player > 0 && reported.options.some(o => o.command.type === "DRAW_PLAYER_CARDS")) {
      return { pile: "player", label: playerDrawLabel(activeGame.playerDeckCount, !!activeGame.firstDraw) };
    }
    return null;
  });

  function deck() {
    const next = view.options.find((o) => o.command.type === "DRAW_PLAYER_CARDS");
    if (next && deckPrompt?.pile === "player" && !choosing) commit(next.command);
  }

  function threat() {
    const next = view.options.find((o) => o.command.type === "DRAW_THREAT" || o.command.type === "FLIP_OPENING_THREAT");
    if (next && deckPrompt?.pile === "threat" && !choosing) commit(next.command);
  }

  function cancelOrder(event: MouseEvent) {
    if (touch) {
      event.preventDefault();
      return;
    }
    if (event.defaultPrevented || event.shiftKey || covered || obscured ||
        (event.target instanceof Element && event.target.closest("a, input, textarea, [contenteditable]"))) return;
    if ((ringChoice || choice || eventSelection) && dismissTop()) event.preventDefault();
  }

  export function dismissTop() {
    if (covered || obscured) return false;
    if (ringChoice) ringChoice = undefined;
    else if (eventSelection) detail = null;
    else if (detail) return false;
    else if (choice?.previous) choice = choice.previous;
    else if (choice) dismissOrder();
    else if (firstToken) firstToken = "";
    else if (site) showSite();
    else return false;
    return true;
  }
</script>

{#snippet handActions(id: string, seat: SeatId)}
  {const items = $derived(uses(id, seat))}
  {#if items.length && items.every(o => o.command.type === "ACTION")}
    {@render shortcuts(groupActions(items), next => cardOrders(next, id), id, true)}
  {/if}
{/snippet}

{#snippet shortcuts(groups: ReturnType<typeof groupActions>, source: OrderSource, id?: string, floating = false)}
  <div class={['shortcuts', { floating }]}>
    {#each groups as [kind, items] (kind)}
      {const [name, icon] = $derived(orders[kind])}
      <button class="primary" type="button" data-ping={`action:${kind}`} onclick={() => shortcut(kind, items, source, id)}>
        <InlineSymbol id={icon} /> {name} {immediate(view, items, !!id) ? "now" : "→"}
      </button>
    {/each}
  </div>
{/snippet}

{#snippet deckSheet(pile: InspectablePile)}
  <DeckTally {assets} game={supplies!} live={game!} tally={quickTally!} {pile} onknown={() => detail = { kind: "known" }} />
{/snippet}

<div bind:this={stage} data-game-table class={["table", { zoomed: mapMoved(), opening: view.phase === "setup.threat" }]}
  style:--map-top={clearances?.fullRows ? panels.covered[0]!.height + "px" : undefined}
  onpointerdowncapture={press} onkeydown={stepCard} oncontextmenu={cancelOrder} {@attach feedback("GameTable", () => ({ phase: view.phase, turn: game?.turn }))}>
  {#if game && viewer && choice && !aimed && !eventSelection}
    <div style="display: contents" inert={!!detail}>
      {#key choice.choices}
        {#key choice.plan}
          <OrderSheet bind:this={picker} stock={assets} direct passive={ordersPassive || presenting} mode={session.mode} {view} {palette} room={selectedRoom} order={choice} onchange={order => choice = order} onchoose={choose} oncommit={commit} oncancel={dismissOrder} />
        {/key}
      {/key}
    </div>
  {/if}
  <BoardSurface bind:this={board} showReset={!!session.readOnly} panels={clearances} highlightedSeat={hoverBlocked ? null : hoveredSeat} covered={covered || obscured || ((showBlueprint || inspecting) && !upkeep)} cityOnly={!!upkeep || !!eventSelection} pieceTargets={eventPieces}
    {choosing} ringLeft={ring?.left}
    deckPrompt={choosing ? null : deckPrompt}
    resumeOrders={!passive && !choosing && !site ? () => panel?.focusOrder() : undefined}
    targeting={choice?.plan.kind === "cities"} {routesFrom} {table} {assets} {session} view={current} legalCities={legal}
    {cityHint} cityTelemetry={hoverTelemetry} tally={quickTally} onreserve={() => onfiles("reserve")} {risks} {riskSpotlights} deckSheet={supplies ? deckSheet : undefined} onriskhover={active => riskHover = active}
    oncity={city} onperson={person} ondeck={deck} onmonth={(month) => detail = { kind: "calendar", month }} onthreat={threat} {onbox} />
  {#each piecePrompts as point (point.id)}
    <span class={['piece-cue', { pawn: !!point.seat }]} style:left={pxToRem(point.x)} style:top={pxToRem(point.y)}>
      <Beacon preset="nextAction" />
    </span>
  {/each}
  {#if ring && clearances}
    {const activeRing = $derived(ring)}
    {#key activeRing.id}
      <CityRing {view} city={activeRing.id} groups={activeRing.groups} anchor={activeRing.anchor} left={activeRing.left} frame={clearances}
        onclose={() => ringChoice = undefined}
        onpick={(kind, items) => {
          const source = activeRing.source;
          ringChoice = undefined;
          shortcut(kind, items, source, undefined, true);
        }} />
    {/key}
  {/if}
  {@render marks()}
  {#if game && viewer && !upkeep}
    {#if site && showBlueprint}
      {#key site}
        <div class="blueprint" inert={!!detail} data-motion={actor("sheet", "blueprint/" + site)}>
          <Blueprint bind:this={blueprint} {view} {palette} {site} corridors={game.corridors} selected={selectedRoom} selectedToken={firstToken}
            ontransition={listener => session.onTransition(listener)} speed={session.playbackRate}
            onclose={() => showSite()}
            onroom={passive ? undefined : room}
            onedge={passive ? undefined : id => room(passageRoom(view, id), "passage")}
            ontoken={passive ? undefined : token}
          />
        </div>
      {/key}
    {/if}
    <div bind:this={top} class="top" inert={inspecting}>
      <div class="period">
        <div class="corner">
          {#if onmenu}
            <button bind:this={menuButton} class={['menu', { attention: !!seatStatus }]} type="button"
              aria-label={seatStatus ? seatStatus + " · Table menu" : "Table menu"} onclick={onmenu}>
              {#if seatStatus}<span>{seatStatus}</span>{/if}☰
            </button>
          {/if}
          {#if !session.readOnly}
            <span class={["tools-gap", { "with-erase": !!session.sketch.drawings[session.player]?.length, "with-reset": mapMoved() }]} aria-hidden="true"></span>
          {/if}
        </div>
        {#if issued.length}
          <InspectSlip {palette} headline="Operations" compact disabled={choosing}>
            {#snippet trigger()}
              <button class="operations" data-ping="hud:operations" onclick={() => onfiles("operations")} type="button" aria-label="Inspect Operations cards">
                Ops
                {#each issued as item (item.number)}
                  <b class={{ waived: item.ignored }}>{item.number}</b>
                  {#if item.usesLeft !== undefined}<span>{item.usesLeft} left</span>{/if}
                {/each}
              </button>
            {/snippet}
            {#each issued as item (item.number)}
              {#if item.usesLeft !== undefined}
                <p><strong>{item.number} · {item.title}</strong> · Ignore one restriction for this turn. Destroy after the last use.</p>
              {:else}
                <p><strong>{item.number}{item.ignored ? " · Ignored this turn" : ""}</strong> · {item.text}</p>
              {/if}
            {/each}
          </InspectSlip>
        {/if}
      </div>
      <div class="team">
        {#each team as seat, i (seat)}
          <PlayerHand {handPick} {choosing} passive={ordersPassive || presenting} {oncardhover} {onseathover} {selected} actions={mapReady && !detail && viewer === game.active ? handActions : undefined}
            view={reported} cards={current.game!.players[seat].hand} motion={board?.handMotion(seat)} {seat} targeted={eventSelection ? eventPieces?.has(seat) : targets?.has(seat)} stock={assets} small position={team.length <= 1 ? 1 : i * 2 / (team.length - 1)} onportrait={person} oncard={card} />
        {/each}
      </div>
    </div>
    <div bind:this={sidebar} class="right" inert={!!detail}>
      <FieldNotes view={notes} escalating={(prior ?? game).pendingTop?.t === "escalation"} {recalled} {palette} {choosing} {presenting} onpreview={id => preview = id} onblueprint={openBlueprint} />
      <Orders bind:this={panel} view={reported} cleanup={board?.cleanupPacket()} placement={report?.placement} localPlayers={session.localPlayers} {presenting} order={choice} aiming={!!aimed} oncancel={dismissOrder} stock={assets} oncard={card} oninspect={card => detail = { kind: "print", card }} passive={ordersPassive} {deckPrompt} drawingPair={!!pair} resolvingDraw={report?.dealing === false} {choosing} {firstToken} viewingTokens={site === "pearl"} onsecurity={() => showSite("pearl")} {reopen} onchoose={begin} oncommand={commit} />
      <nav aria-label="Table supplies">
        {#if sites.length > 1 || (sites.length && !site)}
          <button bind:this={blueprintButton} type="button" class={{ blue: !!site }} data-ping="hud:blueprints" onclick={() => {
            if (sites.length > 1) detail = { kind: "sites" };
            else showSite(sites[0]);
          }}>{sites.length > 1 ? "Blueprints" : "Blueprint"}</button>
        {/if}
        <button type="button" data-ping="hud:readings" onclick={() => detail = { kind: "history" }}>Readings</button>
        {#if guide}<button type="button" data-field-guide data-ping="hud:guide" onclick={() => guide.showHandbook(view.campaign.month >= 1 ? "characters" : "concepts")}>Field guide</button>{/if}
        <button type="button" data-ping="hud:files" onclick={() => onfiles("intelligence")}>Field files</button>
      </nav>
    </div>
    <div bind:this={bottom} class="bottom" inert={inspecting}>
      <PlayerHand {handPick} {choosing} passive={ordersPassive || presenting} {oncardhover} {onseathover} actions={mapReady && !detail && viewer === game.active ? handActions : undefined}
        view={reported} cards={current.game!.players[viewer].hand} motion={board?.handMotion(viewer)} seat={viewer} targeted={eventSelection ? eventPieces?.has(viewer) : targets?.has(viewer)} stock={assets} {selected} onportrait={person} oncard={card} />
    </div>
    {#if eventSelection && detail?.kind === "card"}
      {const event = $derived(detail)}
      {const holder = $derived(eventHolder)}
      {const discard = $derived(uses(event.id, event.seat).find(o => o.command.type === "DECIDE" && (o.command.answer.t === "hand-limit" || o.command.answer.t === "discard-card")))}
      <div class="event">
        <EventBar selection={eventSelection} stock={assets}
          onplay={holder ? play => commit({ type: "PLAY", player: holder, play }) : undefined}
          ondiscard={discard ? () => commit(discard.command) : undefined}
          onclose={() => detail = null} />
      </div>
    {:else if detail}
      <Scrim bind:element={inspection.element}
        label={detail.kind === "calendar" ? "Calendar and statistics" : detail.kind === "known" ? (detail.device ? "Tracking Device" : "Known threats") : "Inspect the table"}
        onclose={() => { detail = null; }} clickaway rise={detail.kind !== "calendar" || !table.reduced}>
      {#if detail.kind === "known"}
        <div class="known" data-ping-fallback="deck:threat hud:supplies" data-ping-no-feedback>
          <ThreatSpread view={knowledge} stock={assets} device={detail.device} liveStage={session.liveStage?.kind === "forecast" ? session.liveStage : null} onclose={() => detail = null} />
        </div>
      {:else}
        <article class={{ archive: detail.kind === "history" }}
          data-ping-no-feedback
          data-ping-fallback={
            detail.kind === "card" ? `seat:${detail.seat}`
            : detail.kind === "sites" ? "hud:blueprints"
            : detail.kind === "calendar" ? "hud:calendar hud:readings"
            : detail.kind === "history" ? "hud:readings"
            : undefined
          }>
          <PaperSheet {palette} elevated stock="manila" tilt={-0.6}>
            <div class="paper-body">
              <button type="button" class="close" aria-label="Close inspection"
                onclick={() => { detail = null; printFlipped = false; }}>×</button>
              {#if detail.kind === "card"}
                {const item = $derived(detail)}
                {const choices = $derived(uses(item.id, item.seat))}
                <div class="pair">
                  <div class="print" data-ping={`card:${item.id}`} data-motion={actor("panel", "inspection/" + item.seat + "/" + item.id)} data-origin={actor("slot", item.seat + "/" + item.id)}><PlayingCard stock={assets} card={item.card} /></div>
                  <div>
                    <p>{nameOf(view, item.seat)}</p>
                    <h2>{item.card.title}</h2>
                    {#if item.card.face.kind === "city"}
                      <p><RuleTerm topic="map" city={item.card.face.city} text={cityCardContext(item.card.face.city, keypads())} /></p>
                    {:else}<p><RulesCopy help text={item.card.text} /></p>{/if}
                    <RuleLinks card={item.card} />
                    {#if choices.length && choices.every(o => o.command.type === "ACTION")}
                      {@render shortcuts(groupActions(choices), next => cardOrders(next, item.id), item.id)}
                    {:else if choices.length === 1 && choices[0]!.command.type === "DECIDE"}
                      {const decision = $derived(choices[0]!)}
                      <button class="primary" type="button" onclick={() => commit(decision.command)}>{orderLabel(view, decision)}</button>
                    {:else if choices.length}
                      <button class="primary" type="button" onclick={() => begin(item.card.title, choices, item.id)}>Use card →</button>
                    {/if}
                  </div>
                </div>
              {:else if detail.kind === "print"}
                <h2>{detail.card.title}</h2>
                <div class="public-print" data-preview data-ping={`card:${detail.card.id}`}>
                  <HeldCard stock={assets} card={detail.card} flipped={printFlipped} onturn={detail.card.back ? () => printFlipped = !printFlipped : undefined} />
                </div>
                {#if !printFlipped}{@render incidentNote(detail.card)}{/if}
                <RuleLinks card={detail.card} />
              {:else if detail.kind === "calendar"}
                <div in:fly={{ x: 12, duration: 165 }}>
                  <MissionCalendar view={reported} initialMonth={detail.month} />
                </div>
              {:else if detail.kind === "sites"}
                <h2>Blueprints</h2>
                <RuleLinks topics={["infiltration", "security", "tunnel"]} />
                <div class="piles" data-preview>
                  {#each sites as id (id)}
                    <button type="button" data-ping={`site:${id}`} onclick={() => showSite(id)}>{pack.sites[id].name}</button>
                  {/each}
                  <button type="button" onclick={() => showSite()}>World map</button>
                </div>
              {:else if detail.kind === "history"}
                <ReadingsArchive campaign={view.campaign} {palette} />
              {/if}
            </div>
          </PaperSheet>
        </article>
      {/if}
      </Scrim>
    {/if}
  {/if}
</div>

<style>
  .piece-cue { position: absolute; width: 2rem; aspect-ratio: 1; translate: -50% -50%; pointer-events: none; }
  .piece-cue.pawn { translate: -50% -85%; }
  .table {
    container-type: size; display: block; width: 100%; height: 100%; position: relative;
    isolation: isolate; overflow: hidden; font-variant-numeric: tabular-nums;
    --map-top: var(--table-top);
    --map-height: calc(100cqh - var(--map-top) - var(--table-hand) - var(--space-4));
  }
  .blueprint { --z-departure: 1; position: absolute; z-index: 1; inset: 5rem 15.5rem 11rem var(--space-3); }
  .top, .bottom, .right { position: absolute; display: flex; pointer-events: none; }
  .top, .bottom { left: var(--space-3); right: var(--table-side); align-items: center; gap: var(--space-2); }
  .top { top: 0; height: var(--table-top); align-items: flex-start; padding-top: var(--space-1); z-index: var(--z-dock); }
  .bottom { bottom: 0; height: var(--table-hand); justify-content: space-between; z-index: var(--z-hud); }
  .right { z-index: var(--z-hud); right: var(--space-1); top: var(--space-1); width: calc(var(--table-side) - var(--space-3)); bottom: var(--space-1); gap: var(--space-2); flex-direction: column; }
  .team { display: flex; flex: 1; justify-content: space-evenly; align-items: center; min-width: 0; }
  .team > :global(*), .right > :global(nav), .period button { pointer-events: auto; }
  .bottom > :global(section) { flex: 1; }
  .period { display: grid; justify-items: start; gap: var(--space-1); padding-top: var(--space-1); flex: none; }
  .corner { display: flex; align-items: center; gap: var(--space-1-5); }
  .menu {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-1-5);
    position: relative; width: var(--touch-target, 2.5rem); height: var(--touch-target, 2.5rem);
    background: var(--surface-chrome); color: var(--surface-manila); box-shadow: var(--shadow-slip);
    font-size: var(--font-size-body); line-height: 1;
  }
  .menu.attention { background: var(--surface-saffron); color: var(--ink-paper); font-size: var(--font-size-label); font-weight: 700; }
  .menu.attention span {
    position: absolute; top: 100%; left: 0; white-space: nowrap; padding: var(--space-1) var(--space-2);
    background: inherit; box-shadow: var(--shadow-slip);
  }
  .period:has(.attention) .operations { margin-left: var(--space-32); }
  .menu:hover { color: var(--signal-attention); }
  .menu.attention:hover { color: var(--ink-paper); background: var(--surface-manila); }
  .tools-gap { width: 2.25rem; height: 2.5rem; pointer-events: none; }
  .tools-gap.with-erase { width: 6.25rem; }
  .tools-gap.with-reset { width: 9.25rem; }
  .tools-gap.with-erase.with-reset { width: 12.75rem; }
  .operations { display: flex; align-items: center; gap: var(--space-1); font-size: var(--font-size-label); font-weight: 700; text-transform: uppercase; }
  .operations b { background: var(--surface-manila); box-shadow: var(--shadow-slip); color: var(--ink-stamp-soviet); padding-inline: var(--space-1); font-family: var(--font-typewriter); }
  .operations b.waived { text-decoration: line-through; color: var(--ink-paper-muted); }
  .operations:hover b { background: var(--signal-attention); }
  h2 { font-family: var(--font-display); font-weight: 700; line-height: 1.08; text-transform: uppercase; }
  button { cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: default; }
  .right > nav { display: grid; grid-template-columns: repeat(2, 1fr); text-align: left; gap: var(--space-1); flex: none; }
  .right > nav button:first-child:nth-last-child(odd) { grid-column: 1 / -1; }
  .right > nav button { background: var(--surface-chrome); color: var(--ink-primary); padding: var(--space-1-5) var(--space-2); text-align: left; font-size: var(--font-size-label); box-shadow: var(--shadow-slip); }
  .right > nav button.blue { background: var(--surface-blueprint-deep); color: var(--ink-blueprint); }
  .right > nav button:hover { color: var(--signal-attention); }
  .piles { display: flex; gap: var(--space-2); padding: var(--space-3) 0; }
  .piles button { background: var(--ink-paper); color: var(--surface-manila); padding: var(--space-2); font-size: var(--font-size-body); }
  article { width: min(48rem, 80vw); }
  article.archive { width: min(70rem, 82vw); }
  .paper-body { position: relative; padding: var(--space-8); font-size: var(--font-size-card-title); white-space: pre-line; line-height: 1.32; overflow-wrap: anywhere; }
  h2 { font-size: var(--font-size-display); padding-right: var(--space-8); margin-bottom: var(--space-4); }
  .pair { display: flex; align-items: center; gap: var(--space-6); }
  .event {
    position: absolute; z-index: var(--z-pick); left: var(--space-3); right: var(--table-side); bottom: var(--space-2);
    max-height: calc(100% - 16rem);
    overflow: auto; /* lint-design:allow-scroll */
  }
  .known { width: min(95cqw, 104rem); height: min(72cqh, 44rem); }
  .public-print { margin: 0 auto; width: 37cqh; }
  :global(.bge-scrim[inert]) .print { visibility: hidden; }
  .print { width: 19rem; flex: none; }
  .close { position: absolute; right: var(--space-4); top: var(--space-2); font-size: var(--font-size-display); }
  .shortcuts { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block: var(--space-3); }
  .shortcuts .primary { display: flex; gap: var(--space-2); align-items: center; margin: 0; font-size: var(--font-size-body); }
  .shortcuts.floating {
    display: grid; gap: var(--space-0-5); margin: 0; padding: var(--space-1);
    background: var(--surface-chrome); box-shadow: var(--shadow-slip);
  }
  .floating .primary { padding: var(--space-2); background: var(--surface-chrome); font-size: var(--font-size-label); }
  .floating .primary:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  .primary { padding: var(--space-2) var(--space-4); margin-top: var(--space-4); color: var(--ink-primary); background: var(--ink-stamp-allied); }
  @media (any-pointer: coarse) {
    /* A second finger can land on a rail. Keep list scrolling without zooming the whole page. */
    .table { touch-action: pan-x pan-y; }
    .tools-gap { padding-right: var(--space-32); box-sizing: content-box; }
    .right > nav button, .operations, .primary, .close { min-height: var(--touch-target); }
    .close { min-width: var(--touch-target); }
  }
  @container campaign (width < 84rem) or (height < 49rem) {
    .top { flex-direction: column; align-items: stretch; height: auto; min-height: var(--table-top); gap: var(--space-1); }
    /* Before the deal, the empty hands can share a row with the tools above the lesson. */
    .opening { --table-hand: clamp(6.5rem, 100cqh - 25rem, 7.5rem); }
    .opening .top { flex-flow: row wrap; align-items: flex-start; align-content: flex-start; min-height: 5.25rem; }
    .opening .team { flex-basis: 30rem; }
    .period { display: flex; align-items: center; justify-content: space-between; }
    .period:has(.attention) .operations { margin-left: 0; }
    .menu.attention span { left: 100%; top: 0; z-index: var(--z-menu); }
    .team { gap: var(--space-2); }
    .zoomed .team, .zoomed .bottom { background: color-mix(in srgb, var(--surface-chrome) 82%, transparent); }
    .right > nav button { padding-inline: var(--space-1-5); }
    .blueprint {
      top: var(--map-top); right: var(--table-side); bottom: var(--table-hand);
    }
    .event {
      left: var(--space-2); max-height: calc(var(--map-height) + var(--table-hand));
    }
    article, article.archive { width: min(48rem, 100cqw - var(--space-10)); }
    .paper-body {
      padding: var(--space-4); max-height: calc(100cqh - var(--space-10)); overscroll-behavior: contain;
      overflow-y: auto; /* lint-design:allow-scroll */
    }
    .pair { gap: var(--space-3); }
    .print { width: min(19rem, 33cqw); }
    .shortcuts.floating {
      max-height: min(16rem, var(--map-height)); max-width: 14rem;
      overflow-y: auto; /* lint-design:allow-scroll */
    }
  }
</style>
