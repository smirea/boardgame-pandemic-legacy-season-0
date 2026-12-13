<script lang="ts">
  import { operations, pendingFile } from "#lib/files/documents.ts";
  import { pack, passageRoom, playerDrawLabel, playReveals, type CityId, type Command, type InfiltrationSiteId, type RoomId, type ObjectiveView, type OptionItem, type SeatId, type TeamId } from "@repo/game";
  import { actor, liveMotion } from "#lib/motion/layout.svelte.ts";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { tick, untrack, type Snippet } from "svelte";
  import { rememberTrigger, restoreTrigger, tableInspection } from "./tableFocus.svelte.ts";
  import { fly } from "svelte/transition";
  import { EventSelection } from "#lib/events/selection.svelte.ts";
  import EventTable from "#lib/events/EventTable.svelte";
  import Blueprint from "#lib/infiltration/Blueprint.svelte";
  import { orderRoom, roomLabel, roomOrders, selectedRoomFor, selectToken } from "#lib/infiltration/plan.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import DeckTally from "#lib/cards/DeckTally.svelte";
  import ThreatSpread from "#lib/cards/ThreatSpread.svelte";
  import { cityHoverFacts, deckTally, supplyReserve } from "#lib/cards/tally.ts";
  import type { MiniatureId } from "#lib/pieces/inventory.ts";
  import type { BoardRiskSpotlight } from "#lib/scene/parts/BoardPieces.svelte";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { playerCard, sortHand, type Card } from "#lib/cards/catalog.ts";
  import type { Folder } from "./surfaces.ts";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { stockOf, type DeckPrompt } from "#lib/scene/cardMoves.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import { tableConnected, type SessionView } from "#lib/session/session.svelte.ts";
  import { sameProposal } from "#lib/session/agreement.ts";
  import ReadingPrint from "#lib/story/ReadingPrint.svelte";
  import { readingMoments } from "#lib/session/presentation.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import BoardSurface from "./BoardSurface.svelte";
  import MissionCalendar from "./MissionCalendar.svelte";
  import FieldNotes from "./FieldNotes.svelte";
  import CitySpread from "./CitySpread.svelte";
  import Orders from "./Orders.svelte";
  import OrderSheet from "./OrderSheet.svelte";
  import PlayerHand from "./PlayerHand.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { cityCardContext } from "#lib/board/cityInfo.ts";
  import { decisionTitle, orderLabel, destination, directTrips, immediate, involves, nameOf, orders, pursuitWarning, readyOrder, routeHint, teamLabel } from "./orders.ts";
  import { recalledCities, visibleHistory } from "./history.ts";
  import { cardOrders, orderFor, pickCard, pieceChoices, selectedOrder, stillOffered, type Order, type OrderSource } from "./orderPlan.ts";
  import { passportForSeat } from "./seatHelpers.ts";

  type Detail =
    | { kind: "card"; card: Card; id: string; seat: SeatId }
    | { kind: "print"; card: Card }
    | { kind: "person"; seat: SeatId }
    | { kind: "objective"; objective: ObjectiveView }
    | { kind: "calendar"; month: number }
    | { kind: "known"; device?: boolean }
    | { kind: "sites" | "decks" | "history" };

  let { session, assets, marks, onmenu, onfiles, onbox, onpassport, seatStatus, passive = false, covered = false, obscured = false }: {
    marks: Snippet;
    session: SessionView;
    assets: DeskAssetBundle;
    onmenu?: (event: MouseEvent & { currentTarget: HTMLButtonElement }) => void;
    onfiles: (section: Folder) => void;
    onbox?: () => void;
    seatStatus?: string | null;
    onpassport?: (id: SeatId) => void;
    passive?: boolean;
    covered?: boolean;
    obscured?: boolean;
  } = $props();

  const table = new Table();
  const guide = getGuide();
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
  const reserveItems = $derived(supplies ? supplyReserve(knowledge.campaign, supplies) : []);
  const risks = $derived(supplies?.insights.threat.atRisk ?? []);
  const hoverTelemetry = $derived(
    supplies ? (id: CityId) => cityHoverFacts(supplies, id, seat => nameOf(knowledge, seat)) : undefined,
  );
  let riskHover = $state(false);
  $effect(() => {
    if (choosing || covered || obscured || !!site || !risks.length) {
      riskHover = false;
    }
  });
  const riskSpotlights = $derived.by<BoardRiskSpotlight[]>(() => {
    if (!riskHover || choosing || covered || obscured || !!site) return [];
    return risks.map(r => ({ city: r.city, pct: Math.round(r.odds * 100), kind: r.kind }));
  });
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
  const readings = $derived(view.campaign.readings
    .flatMap(entry => readingMoments(entry, view.campaign.pearlDoor41Placed))
    .filter(m => m.kind === "reading"));
  const team = $derived(game?.seats.filter((id) => id !== viewer) ?? []);
  const palette = $derived(assets.palette);
  let detail = $state.raw<Detail | null>(null);
  $effect.pre(() => {
    if (detail?.kind !== "card") return;
    void aiming;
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
  const aiming = $derived(eventPlayer && eventSelection?.map);
  let choice = $state.raw<Order | null>(null);
  let menuButton = $state<HTMLButtonElement>();
  export function focusMenu() {
    menuButton?.focus({ preventScroll: true });
  }

  let preview = $state<string>();
  let pinned = $state.raw<{ id: string; city?: CityId }>();
  const tracking = $derived(notes.game?.objectives.find(o => o.status === "active" && o.id === (preview ?? pinned?.id)));
  let page = $state(0);
  const offers = $derived(view.options.filter((item) => item.command.type === "ACTION"));
  const orderTrigger = rememberTrigger(() => !!choice, {
    prefer: focusReveals,
    fallback: () => {
      if (!covered && !obscured) panel?.focusOrder();
    },
  });
  const inspection = tableInspection(() => detail?.kind, () => !!aiming, { prefer: focusOrderSheet });
  const choosing = $derived(!!choice || !!detail);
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

  function orderKey(event: KeyboardEvent) {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (!(event.target instanceof Element) || !event.target.closest("[data-orders], [data-order-sheet], [data-deck-action]")) return;
    if (event.repeat || event.target === pendingReturn?.origin) event.preventDefault();
  }

  $effect(() => {
    const mark = !choosing && !covered && !site && tracking;
    table.markTargets(mark ? mark.positions.filter(p => preview || !pinned?.city || p.city === pinned.city).map(p => p.city) : []);
  });

  function inspectObjective(objective: ObjectiveView) {
    if (pinned?.id === objective.id) pinned = undefined;
    else detail = { kind: "objective", objective };
  }

  function locate(objective: ObjectiveView, city?: CityId) {
    if (site) showSite();
    detail = null;
    choice = null;
    preview = undefined;
    pinned = { id: objective.id, city };
  }

  const legal = $derived.by(() => {
    if (aiming) return new Set(aiming.cities);
    if (tracking && !choice) return new Set<CityId>();
    if (choice?.plan.kind === "cities") return new Set(choice.plan.map ? choice.plan.cities.keys() : []);
    const options = choice
      ? choice.plan.kind === "groups" ? [] : choice.choices
      : offers.filter(o => o.command.type === "ACTION" && o.command.action.a === "drive");
    const cities = new Set(options.flatMap(o => destination(view, o.command) ?? []));
    trips?.forEach((_, id) => cities.add(id));
    return cities;
  });
  const selected = $derived.by(() => {
    if (!game || !choice) return [];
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
    return { surface: table.surface, inspecting: !!detail, writing: !!game && !site };
  }

  function token(id: string) {
    const pick = selectToken(view, firstToken, id);
    if (typeof pick === "string") firstToken = pick;
    else commit(pick);
  }

  $effect.pre(() => {
    if (detail?.kind === "known" && !resolving() && !supplies?.peekedThreatCards.length) detail = null;
  });

  $effect.pre(() => {
    if (detail?.kind !== "decks") return;
    void supplies;
    void piles;
    void game;
    const surface = inspection.element;
    const origin = document.activeElement;
    if (!surface || !origin || !surface.contains(origin) || !origin.matches("button")) return;
    void tick().then(() => {
      if (!surface.isConnected || surface.inert || detail?.kind !== "decks") return;
      if (origin.isConnected && !origin.matches(":disabled")) return;
      if (document.activeElement !== document.body && document.activeElement !== origin) return;
      surface.querySelector<HTMLButtonElement>("button.close")?.focus({ preventScroll: true });
    });
  });

  let lastLog: number | undefined;
  let lastAttempt: string | undefined;
  let lastViewer: string | undefined;
  let lastEpoch: number | undefined;
  let heldEpoch: number | undefined;
  $effect.pre(() => {
    void session.revision;
    const player = perspective;
    const hidden = covered;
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
      if (pinned) {
        const pin = pinned;
        const objective = game?.objectives.find(o => o.id === pin.id && o.status === "active");
        if (!objective || hidden) pinned = undefined;
        else if (pin.city && !objective.positions.some(p => p.city === pin.city)) pinned = { id: pin.id };
      }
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
      if (sameAttempt && !hidden && game && (eventPlayer || detail?.kind === "decks" ||
          (detail?.kind === "known" && !detail.device))) return;
      if (detail?.kind === "card" && continuous && sameAttempt && !hidden && view.phase.startsWith("playing.")) {
        const { seat, id, card } = detail;
        if (game?.players[seat]?.hand.some(item => item.id === id)) {
          if (card.face.kind === "city" && !peek && !game.pendingTop) return;
        } else if (inspection.trigger?.matches("[data-hand-card]")) {
          inspection.trigger = inspection.trigger.closest("[data-seat]")?.querySelector(".person") ?? null;
        }
      }
      if (detail?.kind === "objective" && game && !hidden) {
        const { id } = detail.objective;
        const current = game.objectives.find(o => o.id === id);
        if (current) {
          detail = { kind: "objective", objective: current };
          return;
        }
      }
      if (detail?.kind === "calendar" && sameAttempt && game && !hidden) return;
      detail = null;
      page = 0;
    });
  });

  function choose(label: string, options: OptionItem[], fromCard?: string, source?: OrderSource, aimed = false) {
    if (!options.length || passive) return;
    pinned = undefined;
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
    if (aiming) {
      const selection = eventSelection!;
      const direct = selection === directAim;
      directAim = null;
      selection.pickCity(id);
      if (direct && !selection.map) playDirectly(selection);
      return;
    }
    if (pinned && !choice) {
      pinned = undefined;
      preview = undefined;
      return;
    }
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
      if (options.length) return begin(piece === "agent" ? "Remove agent" : "Treat", options, undefined, source);
    }
    if (id === here && localOrders.size) {
      choice = orderFor(view, pack.cityById[id].name, localOptions(view), undefined, undefined, localOptions);
      return;
    }
    const trip = trips?.get(id);
    if (trip) return commit(trip.command);
    const routesTo: OrderSource = next => next.options.filter(o => o.command.type === "ACTION" && destination(next, o.command) === id);
    if (choice) {
      const routes = markedRoutes(id);
      if (routes?.length && !passive) choose(pack.cityById[id].name, routes, undefined, routesTo);
      return;
    }
    const routes = routesTo(view);
    if (routes.length && !passive) {
      pinned = undefined;
      detail = null;
      choice = orderFor(view, pack.cityById[id].name, routes, undefined, undefined, routesTo);
    }
  }

  // The card went straight to the map. Its first pick plays the Event unless the result still needs a look.
  let directAim: EventSelection | null = null;
  let sentEvent: { id: string; revision: string } | undefined;
  function playDirectly(selection: EventSelection) {
    const holder = eventHolder;
    const { play, arrivals, pursuit } = selection.aim;
    if (!holder || !play || playReveals(play) || pursuit || arrivals?.some(a => a.requested || a.symptomsReturned)) return;
    sentEvent = { id: selection.cardId, revision: session.revision };
    commit({ type: "PLAY", player: holder, play });
  }

  function leaveAim() {
    directAim = null;
    eventSelection?.showMap();
  }

  function event(item: Card, id: string, seat: SeatId) {
    if (sentEvent?.id === id && sentEvent.revision === session.revision) return;
    detail = { kind: "card", card: item, id, seat };
    directAim = null;
    const selection = eventSelection;
    // Undo is the review for a direct play, and only the active seat has one, during its own actions.
    if (!selection || !eventHolder || crossing || pending || view.phase !== "playing.actions" ||
      seat !== game?.active || seat !== view.viewerSeat) return;
    const { groups, play } = selection.aim;
    if (!groups.length) {
      if (play) playDirectly(selection);
      return;
    }
    const [group] = groups;
    if (groups.length === 1 && "cities" in group! && group.cities.length) {
      directAim = selection;
      selection.showMap(group.title);
    }
  }

  function card(item: Card, id: string, seat: SeatId) {
    campaign?.prepare(true);
    if (choice?.plan.kind === "cards") {
      const changed = pickCard(choice, id);
      if (changed) choice = changed;
      else detail = { kind: "card", card: item, id, seat };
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
    if (choice?.plan.kind === "cities" && !choice.plan.map && item.face.kind === "city") {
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
  function person(seat: SeatId) {
    const matches = targets?.get(seat);
    if (matches) return choose(nameOf(view, seat), matches);
    const passport = view.campaign.passports[passportForSeat(view, seat)];
    if (onpassport && Object.values(passport.aliases).some((a) => a.created)) onpassport(seat);
    else detail = { kind: "person", seat };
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
    pinned = undefined;
    choice = orderFor(view, decisionTitle(view, pending), decisionOptions);
  });

  function dismissOrder() {
    dismissed = decisionStep;
    choice = null;
  }

  const mapReady = $derived(!ordersPassive && !presenting && !choice && !aiming && !tracking && !site);
  const trips = $derived(mapReady ? directTrips(view, offers) : undefined);
  const here = $derived(game?.players[game.active].location);
  const pieceActions: Record<"agent" | "cube", (keyof typeof orders)[]> = {
    agent: ["neutralize-agent", "crime-boss-remove", "auth-715-clear"],
    cube: ["treat", "experimental-medicine-treat", "field-medic-treat"],
  };
  const localOptions: OrderSource = next => {
    const location = next.game?.players[next.game.active].location;
    return next.options.filter(({ command }) => command.type === "ACTION" && (
      ["neutralize-agent", "treat", "experimental-medicine-treat", "share-intel", "build-safehouse", "assemble-team",
        "get-treatment", "enter-infiltration", "change-alias", "disable-satellite", "identify-target-city", "aluminum-take",
        "politician-give", "shop-owner-swap", "spy-camera-draw", "test-pilot-remove-satellite"].includes(command.action.a)
      || (location && destination(next, command) === location)
    ));
  };
  const localOrders = $derived(groupActions(mapReady ? localOptions(view) : []));
  function groupActions(items: OptionItem[]) {
    return Map.groupBy(items, ({ command }) => {
      if (command.type !== "ACTION") throw new Error("Expected an action shortcut");
      return command.action.a;
    });
  }
  function shortcut(kind: keyof typeof orders, items: OptionItem[], source: OrderSource, id?: string) {
    begin(orders[kind][0], items, id, next => source(next).filter(({ command }) => command.type === "ACTION" && command.action.a === kind), !!id);
  }
  function markedRoutes(id: CityId) {
    return choice?.plan.kind === "cities" && choice.plan.map ? choice.plan.cities.get(id) : undefined;
  }
  function cityHint(id: CityId) {
    const routes = markedRoutes(id);
    const command = routes?.[0]?.command;
    if (routes && command?.type === "ACTION" && command.action.a === "drive-team") return routeHint(view, id, routes);
    if (id !== here || !localOrders.size) return trips?.get(id)?.hint;
    if (pieceActions.agent.some(kind => localOrders.has(kind))) return "Select an agent to remove";
    if (pieceActions.cube.some(kind => localOrders.has(kind))) return "Select a cube to treat";
    return "Local actions";
  }
  const deckPrompt = $derived.by((): DeckPrompt | null => {
    const activeGame = reported.game;
    if (!activeGame || ordersPassive || presenting || report?.dealing === false || report?.placement || activeGame.pendingTop) return null;
    if (reported.phase === "setup.threat" && piles.threat > 0 && reported.options.some(o => o.command.type === "FLIP_OPENING_THREAT")) {
      return { pile: "threat", label: `Reveal threat · ${activeGame.openingThreatsLeft} left` };
    }
    if (reported.phase === "playing.threat" && piles.threat > 0 && reported.options.some(o => o.command.type === "DRAW_THREAT")) {
      return { pile: "threat", label: `Draw threat · ${activeGame.threatsLeft} left` };
    }
    if (reported.phase === "playing.draw" && activeGame.playerDeckCount >= (activeGame.firstDraw ? 1 : 2) && piles.player > 0 && reported.options.some(o => o.command.type === "DRAW_PLAYER_CARDS")) {
      return { pile: "player", label: playerDrawLabel(activeGame.playerDeckCount, !!activeGame.firstDraw) };
    }
    return null;
  });

  function deck() {
    const next = view.options.find((o) => o.command.type === "DRAW_PLAYER_CARDS");
    if (next && deckPrompt?.pile === "player" && !choosing) commit(next.command);
    else detail = { kind: "decks" };
  }

  function threat() {
    const next = view.options.find((o) => o.command.type === "DRAW_THREAT" || o.command.type === "FLIP_OPENING_THREAT");
    if (next && deckPrompt?.pile === "threat" && !choosing) commit(next.command);
    else detail = { kind: "decks" };
  }

  function cancelOrder(event: MouseEvent) {
    if (event.defaultPrevented || event.shiftKey || covered || obscured ||
        (event.target instanceof Element && event.target.closest("a, input, textarea, [contenteditable]"))) return;
    if ((choice || aiming || pinned) && dismissTop()) event.preventDefault();
  }

  export function dismissTop() {
    if (covered || obscured) return false;
    if (aiming) leaveAim();
    else if (detail) return false;
    else if (pinned) {
      pinned = undefined;
      preview = undefined;
    } else if (choice?.previous) choice = choice.previous;
    else if (choice) dismissOrder();
    else if (firstToken) firstToken = "";
    else if (site) showSite();
    else return false;
    return true;
  }
</script>

{#snippet handActions(id: string, seat: SeatId)}
  {@const items = uses(id, seat)}
  {#if items.length && items.every(o => o.command.type === "ACTION")}
    {@render shortcuts(groupActions(items), next => cardOrders(next, id), id, true)}
  {/if}
{/snippet}

{#snippet shortcuts(groups: ReturnType<typeof groupActions>, source: OrderSource, id?: string, floating = false)}
  <div class="shortcuts" class:floating>
    {#each groups as [kind, items] (kind)}
      {@const [name, icon] = orders[kind]}
      <button class="primary" type="button" data-ping={`action:${kind}`} onclick={() => shortcut(kind, items, source, id)}>
        <InlineSymbol id={icon} /> {name} {immediate(view, items, !!id) ? "now" : "→"}
      </button>
    {/each}
  </div>
{/snippet}

{#snippet deckSheet(pile: "player" | "threat")}
  <DeckTally campaign={knowledge.campaign} game={supplies!} stock={piles} live={game!} only={pile} {onfiles} onknown={() => detail = { kind: "known" }} />
{/snippet}

<div class="table" onkeydown={orderKey} oncontextmenu={cancelOrder} {@attach feedback("GameTable", () => ({ phase: view.phase, turn: game?.turn }))}>
  {#if game && viewer && choice && !aiming}
    <div style="display: contents" inert={!!detail}>
      {#key choice.choices}
        {#key choice.plan}
          <OrderSheet bind:this={picker} mode={session.mode} {view} {palette} room={selectedRoom} order={choice} onchange={order => choice = order} onchoose={choose} oncommit={commit} oncancel={dismissOrder} />
        {/key}
      {/key}
    </div>
  {/if}
  <BoardSurface bind:this={board} covered={covered || obscured || ((!!site || !!detail) && !aiming)} cityOnly={!!aiming}
    {choosing}
    deckPrompt={choosing ? null : deckPrompt}
    resumeOrders={!passive && !choosing && !site && !pinned ? () => panel?.focusOrder() : undefined}
    targeting={choice?.plan.kind === "cities"} {table} {assets} {session} view={current} legalCities={legal}
    {cityHint} cityTelemetry={hoverTelemetry} tally={quickTally} {reserveItems} {risks} {riskSpotlights} deckSheet={supplies ? deckSheet : undefined} onriskhover={active => riskHover = active}
    oncity={city} onperson={person} ondeck={deck} onmonth={(month) => detail = { kind: "calendar", month }} onthreat={threat} oninspect={() => detail = { kind: "decks" }} {onbox} />
  {@render marks()}
  {#if game && viewer}
    {#if site && !aiming}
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
    <div class="top" inert={!!detail}>
      <div class="period">
        <div class="corner">
          {#if onmenu}
            <button bind:this={menuButton} class="menu" class:attention={!!seatStatus} type="button"
              aria-label={seatStatus ? seatStatus + " · Table menu" : "Table menu"} onclick={onmenu}>
              {#if seatStatus}<span>{seatStatus}</span>{/if}☰
            </button>
          {/if}
          {#if !session.readOnly}<span class="tools-gap" aria-hidden="true"></span>{/if}
        </div>
        {#if issued.length}
          <InspectSlip {palette} headline="Operations" compact disabled={choosing}>
            {#snippet trigger()}
              <button class="operations" data-ping="hud:operations" onclick={() => onfiles("operations")} type="button" aria-label="Inspect Operations cards">
                Ops
                {#each issued as item (item.number)}
                  <b class:waived={item.ignored}>{item.number}</b>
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
          <PlayerHand {choosing} view={reported} cards={current.game!.players[seat].hand} motion={board?.handMotion(seat)} {seat} targeted={targets?.has(seat)} stock={assets} small position={team.length <= 1 ? 1 : i * 2 / (team.length - 1)} onportrait={person} oncard={card} />
        {/each}
      </div>
    </div>
    <div bind:this={sidebar} class="right" inert={!!detail}>
      <FieldNotes view={notes} {recalled} {palette} {choosing} {presenting} {pinned} onpreview={id => preview = id} oninspect={inspectObjective} />
      <Orders bind:this={panel} view={reported} cleanup={board?.cleanupPacket()} placement={report?.placement} localPlayers={session.localPlayers} {presenting} stock={assets} oncard={card} oninspect={card => detail = { kind: "print", card }} passive={ordersPassive} {deckPrompt} drawingPair={!!pair} resolvingDraw={report?.dealing === false} {choosing} {firstToken} viewingTokens={site === "pearl"} onsecurity={() => showSite("pearl")} {reopen} onchoose={begin} oncommand={commit} />
      <nav aria-label="Table supplies">
        {#if sites.length > 1 || (sites.length && !site)}
          <button bind:this={blueprintButton} type="button" class:blue={!!site} data-ping="hud:blueprints" onclick={() => {
            if (sites.length > 1) detail = { kind: "sites" };
            else showSite(sites[0]);
          }}>{sites.length > 1 ? "Blueprints" : "Blueprint"}</button>
        {/if}
        <button type="button" data-ping="hud:readings" onclick={() => detail = { kind: "history" }}>Readings</button>
        {#if guide}<button type="button" data-field-guide data-ping="hud:guide" onclick={() => guide.showHandbook(view.campaign.month >= 1 ? "characters" : "concepts")}>Field guide</button>{/if}
        <button type="button" data-ping="hud:files" onclick={() => onfiles("intelligence")}>Field files</button>
      </nav>
    </div>
    <div class="bottom" inert={!!detail}>
      <PlayerHand {choosing} actions={mapReady && !detail && viewer === game.active ? handActions : undefined}
        view={reported} cards={current.game!.players[viewer].hand} motion={board?.handMotion(viewer)} seat={viewer} stock={assets} {selected} onportrait={person} oncard={card} />
    </div>
    {#if aiming && detail?.kind === "card"}
      <section class="aim" aria-label="Event destination" transition:fly={{ y: -8, duration: table.reduced ? 0 : 170 }}>
        <strong>{detail.card.title}</strong>
        <span>{aiming.title}…</span>
        <button type="button" onclick={leaveAim}>Back to card · Esc</button>
      </section>
    {:else if detail}
      <Scrim bind:element={inspection.element}
        label={detail.kind === "calendar" ? "Calendar and statistics" : eventSelection && detail.kind === "card" ? detail.card.title : detail.kind === "known" ? (detail.device ? "Tracking Device" : "Known threats") : "Inspect the table"}
        onclose={() => { detail = null; page = 0; }} clickaway rise={detail.kind !== "calendar" || !table.reduced}>
      {#if eventSelection && detail.kind === "card"}
        {@const event = detail}
        {@const holder = eventHolder}
        {@const discard = uses(event.id, event.seat).find(o => o.command.type === "DECIDE" && (o.command.answer.t === "hand-limit" || o.command.answer.t === "discard-card"))}
        <div class="event">
          <EventTable selection={eventSelection} stock={assets} allowMap
            onplay={holder ? play => commit({ type: "PLAY", player: holder, play }) : undefined}
            ondiscard={discard ? () => commit(discard.command) : undefined}
            onclose={() => detail = null} />
        </div>
      {:else if detail.kind === "known"}
        <div class="known" data-ping-fallback="deck:threat hud:supplies" data-ping-no-feedback>
          <ThreatSpread view={knowledge} stock={assets} device={detail.device} liveStage={session.liveStage?.kind === "forecast" ? session.liveStage : null} onclose={() => detail = null} />
        </div>
      {:else}
        <article class:wide={detail.kind === "decks"}
          data-ping-no-feedback
          data-ping-fallback={
            detail.kind === "card" || detail.kind === "person" ? `seat:${detail.seat}`
            : detail.kind === "objective" ? `objective:${detail.objective.id}`
            : detail.kind === "decks" ? "hud:supplies"
            : detail.kind === "sites" ? "hud:blueprints"
            : detail.kind === "calendar" ? "hud:calendar hud:readings"
            : detail.kind === "history" ? "hud:readings"
            : undefined
          }>
          <PaperSheet {palette} elevated stock="manila" tilt={-0.6}>
            <div class="paper-body">
              <button type="button" class="close" aria-label="Close inspection"
                data-table-focus={detail.kind === "calendar" && !reported.campaign.results.some(r => r.month !== reported.campaign.month) ? "" : undefined}
                onclick={() => { detail = null; page = 0; }}>×</button>
              {#if detail.kind === "card"}
                {@const item = detail}
                {@const choices = uses(item.id, item.seat)}
                <div class="pair">
                  <div class="print" data-ping={`card:${item.id}`} data-motion={actor("panel", "inspection/" + item.seat + "/" + item.id)} data-origin={actor("slot", item.seat + "/" + item.id)}><PlayingCard stock={assets} card={item.card} /></div>
                  <div>
                    <p>{nameOf(view, item.seat)}</p>
                    <h2>{item.card.title}</h2>
                    {#if item.card.face.kind === "city"}
                      <p><RuleTerm topic="map" symbol={pack.cityById[item.card.face.city].affiliation} text={cityCardContext(item.card.face.city)} /></p>
                    {:else}<p><RulesCopy help text={item.card.text} /></p>{/if}
                    <RuleLinks card={item.card} />
                    {#if choices.length && choices.every(o => o.command.type === "ACTION")}
                      {@render shortcuts(groupActions(choices), next => cardOrders(next, item.id), item.id)}
                    {:else if choices.length === 1 && choices[0]!.command.type === "DECIDE"}
                      {@const decision = choices[0]!}
                      <button class="primary" type="button" onclick={() => commit(decision.command)}>{orderLabel(view, decision)}</button>
                    {:else if choices.length}
                      <button class="primary" type="button" onclick={() => begin(item.card.title, choices, item.id)}>Use card →</button>
                    {/if}
                  </div>
                </div>
              {:else if detail.kind === "print"}
                <h2>{detail.card.title}</h2>
                <div class="public-print" data-preview data-ping={`card:${detail.card.id}`}><PlayingCard stock={assets} card={detail.card} /></div>
                <RuleLinks card={detail.card} />
              {:else if detail.kind === "person"}
                {@const player = game.players[detail.seat]}
                <div class="pair">
                  <div data-ping={`seat:${detail.seat}`}><AgentPortrait label={nameOf(view, detail.seat)} {palette} seat={passportForSeat(view, detail.seat)} size="xl" transparent /></div>
                  <div>
                    <h2>{nameOf(view, detail.seat)}</h2>
                    <p>{pack.cityById[player.location].name} · {player.hand.length}/{player.handLimit} cards</p>
                    {#if player.hand.length}
                      <ul class="inventory">
                        {#each sortHand(player.hand) as { id, card } (id)}
                          <li data-ink data-ping={`card:${id}`}>
                            <b>{playerCard(card).title}</b>
                            {#if card.kind === "city"}
                              <span><InlineSymbol id={pack.cityById[card.city].affiliation} /> {cityCardContext(card.city)}</span>
                            {/if}
                          </li>
                        {/each}
                      </ul>
                    {/if}
                    {#if player.tempAlias}
                      {@const occupation = pack.occupationById[player.tempAlias]}
                      <h3 data-ping={`temp-alias:${player.tempAlias}`}>{occupation.name}</h3>
                      <p><RulesCopy help text={occupation.text} /></p>
                    {/if}
                    <RuleLinks topics={player.tempAlias ? ["temporary", "hand"] : ["alias", "cover", "hand"]} />
                  </div>
                </div>
              {:else if detail.kind === "objective"}
                {@const selectedObjective = detail.objective}
                {@const o = notes.game?.objectives.find(item => item.id === selectedObjective.id) ?? selectedObjective}
                {@const ready = presenting ? undefined : readyOrder(notes, o)}
                <h2 data-ping={`objective:${o.id}`}>{o.title}</h2>
                {#if ready}<p><strong>Use {ready} to complete this objective.</strong></p>{/if}
                {#if o.cardCode === "10-04"}<p>Objective 3 · The British exporter from the briefing.</p>{/if}
                <p><RulesCopy text={o.description} help /></p>
                {#if o.acquireRule}<p><strong><RulesCopy text={o.acquireRule} help /></strong></p>{/if}
                {#if o.identify}<p><RuleTerm topic="identify" symbol="target" text="Identify city" /> · <RulesCopy text={o.identify} help /></p>{/if}
                {#if o.hint}<p><RulesCopy text={o.hint} help /></p>{/if}
                {#if o.kind === "pursuit" && o.status === "active"}
                  <p class="pursuit"><InlineSymbol id="pursuit" /> {SYMBOL_BY_ID.pursuit.meaning}</p>
                  <p>The objective fails if a token reaches a Soviet city or you need more tokens than remain in supply.</p>
                {/if}
                {#if o.pursuit}
                  {@const warning = pursuitWarning(o.pursuit)}
                  <p class="spread"><strong>{(prior ?? game).pendingTop?.t === "escalation" ? "This Escalation" : "Next Escalation"}</strong> · {o.pursuit.needed} needed · {game.supplies.pursuitTokens} in supply
                    {#if warning}<strong> · {warning}</strong>{/if}
                  </p>
                {/if}
                {#if o.status !== "active"}
                  <h3>{o.status}{o.revealedTargetCity ? " · " + pack.cityById[o.revealedTargetCity].name : ""}</h3>
                {:else if o.positions.length}
                  {@const needsTeams = o.positions.some(p => p.required)}
                  <div class="locations">
                    <h3>{o.remainingCandidates ? "Possible cities" : o.kind === "disrupt-trial" ? "Trial sites" : o.kind === "pursuit" ? "Pursuit" : "Location"}</h3>
                    {#if needsTeams}<span>Active teams / required</span>{/if}
                  </div>
                  <div class="targets">
                    <CitySpread cities={o.positions.map(p => p.city)} onpick={city => locate(o, city)}>
                      {#snippet marker(city)}
                        {@const p = o.positions.find(p => p.city === city)!}
                        {#if o.pursuit}
                          <strong>{palette.affiliation[pack.cityById[city].affiliation].label} team</strong>
                        {:else if p.required}
                          <strong class:ready={p.active >= p.required}>{palette.affiliation[pack.cityById[city].affiliation].label} · <InlineSymbol id={`van-${pack.cityById[city].affiliation}`} labeled /> {p.active}/{p.required}</strong>
                        {/if}
                      {/snippet}
                    </CitySpread>
                  </div>
                  <button type="button" class="primary" onclick={() => locate(o)}>Show {o.positions.length > 1 ? "all " : ""}on map →</button>
                {/if}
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
              {:else if detail.kind === "decks"}
                <h2>Field supplies</h2>
                <RuleLinks topics={["threats", "incident", "escalation", "outbreak"]} />
                <DeckTally campaign={knowledge.campaign} game={supplies!} stock={piles} live={game} {onfiles} onknown={() => detail = { kind: "known" }} />
              {:else}
                {@const entry = readings.at(-1 - page)}
                {#if entry}
                  {#key entry}
                    <div class="stored" data-preview data-ping={`reading:${entry.reading.ref}`}><ReadingPrint reading={entry.reading} line={entry.line} {palette} /></div>
                  {/key}
                {/if}
                {@render steps(readings.length)}
              {/if}
            </div>
          </PaperSheet>
        </article>
      {/if}
      </Scrim>
    {/if}
  {/if}
</div>

{#snippet steps(total: number)}
  {#if total > 1}
    <footer>
      <button type="button" disabled={!page} onclick={() => { page--; }}>← Newer</button>
      <span>{page + 1} / {total}</span>
      <button type="button" disabled={page + 1 >= total} onclick={() => { page++; }}>Older →</button>
    </footer>
  {/if}
{/snippet}

<style>
  .table { display: block; width: 100%; height: 100%; position: relative; isolation: isolate; overflow: hidden; font-variant-numeric: tabular-nums; }
  .blueprint { --z-departure: 1; position: absolute; z-index: 1; inset: 5rem 15.5rem 11rem var(--space-3); }
  .top, .bottom, .right { position: absolute; display: flex; pointer-events: none; }
  .top, .bottom { left: var(--space-3); right: 15.25rem; align-items: center; gap: var(--space-2); }
  .top { top: 0; height: 4.5rem; align-items: flex-start; padding-top: var(--space-1); z-index: var(--z-dock); }
  .bottom { bottom: 0; height: 10.75rem; justify-content: space-between; z-index: var(--z-hud); }
  .right { right: var(--space-2); top: var(--space-2); width: 14.5rem; bottom: var(--space-2); gap: var(--space-2); flex-direction: column; }
  .team { display: flex; flex: 1; justify-content: space-evenly; align-items: center; min-width: 0; }
  .team > :global(*), .bottom > :global(*), .right > :global(nav), .period button { pointer-events: auto; }
  .bottom > :global(section) { flex: 1; }
  .period { display: grid; justify-items: start; gap: var(--space-1); padding-top: var(--space-1); flex: none; }
  .corner { display: flex; align-items: center; gap: var(--space-1-5); }
  .menu {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-1-5);
    position: relative; width: 2.5rem; height: 2.5rem;
    background: var(--surface-chrome); color: var(--surface-manila); box-shadow: var(--shadow-slip);
    font-size: var(--font-size-body); line-height: 1;
  }
  .menu.attention { background: var(--surface-saffron); color: var(--ink-paper); font-size: var(--font-size-label); font-weight: 700; }
  .menu.attention span {
    position: absolute; top: 100%; left: 0; white-space: nowrap; padding: var(--space-1) var(--space-2);
    background: inherit; box-shadow: var(--shadow-slip);
  }
  .period:has(.attention) .operations { margin-left: var(--space-32); }
  .menu:hover, .menu:focus-visible { color: var(--signal-attention); }
  .menu.attention:hover, .menu.attention:focus-visible { color: var(--ink-paper); background: var(--surface-manila); }
  .tools-gap { width: 10.25rem; height: 2.5rem; pointer-events: none; }
  .operations { display: flex; align-items: center; gap: var(--space-1); font-size: var(--font-size-label); font-weight: 700; text-transform: uppercase; }
  .operations b { background: var(--surface-manila); box-shadow: var(--shadow-slip); color: var(--ink-stamp-soviet); padding-inline: var(--space-1); font-family: var(--font-typewriter); }
  .operations b.waived { text-decoration: line-through; color: var(--ink-paper-muted); }
  .operations:hover b, .operations:focus-visible b { background: var(--signal-attention); }
  h2, h3 { font-family: var(--font-display); font-weight: 700; line-height: 1.08; text-transform: uppercase; }
  button { cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: default; }
  .right > nav { display: grid; grid-template-columns: repeat(2, 1fr); text-align: left; gap: var(--space-1); flex: none; }
  .right > nav button:first-child:nth-last-child(odd) { grid-column: 1 / -1; }
  .right > nav button { background: var(--surface-chrome); color: var(--ink-primary); padding: var(--space-1-5) var(--space-2); text-align: left; font-size: var(--font-size-label); box-shadow: var(--shadow-slip); }
  .right > nav button.blue { background: var(--surface-blueprint-deep); color: var(--ink-blueprint); }
  .right > nav button:hover, .right > nav button:focus-visible { color: var(--signal-attention); }
  .piles { display: flex; gap: var(--space-2); padding: var(--space-3) 0; }
  .piles button { background: var(--ink-paper); color: var(--surface-manila); padding: var(--space-2); font-size: var(--font-size-body); }
  article { width: min(48rem, 80vw); }
  footer { display: flex; align-items: center; justify-content: space-between; margin-top: var(--space-4); font-size: var(--font-size-body); }
  footer button { padding: var(--space-1) var(--space-3); border: 1px solid var(--border-paper); }
  .paper-body { position: relative; padding: var(--space-8); font-size: var(--font-size-card-title); white-space: pre-line; line-height: 1.32; overflow-wrap: anywhere; }
  h2 { font-size: var(--font-size-display); padding-right: var(--space-8); margin-bottom: var(--space-4); }
  h3 { font-size: var(--font-size-sheet-title); margin-top: var(--space-4); }
  .pursuit { margin-block: var(--space-3); }
  .spread { margin-top: var(--space-3); font-variant-numeric: tabular-nums; }
  .spread strong + strong { color: var(--ink-stamp-soviet); }
  .locations { display: flex; align-items: baseline; justify-content: space-between; }
  .locations span { font-size: var(--font-size-label); }
  .targets { --city-width: 16.5rem; margin-block: var(--space-3) var(--space-5); }
  .targets strong { margin-left: auto; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .targets .ready { font-weight: 800; }
  .inventory { list-style: none; padding: 0; margin-top: var(--space-4); font-size: var(--font-size-body); }
  .inventory li { display: flex; gap: var(--space-4); justify-content: space-between; align-items: center; padding-block: var(--space-1); border-top: 1px solid var(--border-paper); }
  .inventory span { white-space: nowrap; }
  .pair { display: flex; align-items: center; gap: var(--space-6); }
  .aim {
    position: absolute; z-index: var(--z-pick); left: calc(50% - 7.5rem); top: 4.75rem; translate: -50%;
    display: flex; gap: var(--space-3); align-items: center; box-shadow: var(--shadow-slip);
    background: var(--surface-chrome); color: var(--ink-primary); padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-body);
  }
  .aim button { padding: var(--space-1) var(--space-2); background: var(--surface-desk); }
  .aim button:hover { color: var(--signal-attention); }
  .event { width: min(95vw, 106rem); height: min(90vh, 62rem); }
  .known { width: min(95vw, 104rem); height: min(72vh, 44rem); }
  .stored { height: 66vh; }
  .public-print { margin: 0 auto; width: 37vh; }
  :global(.bge-scrim[inert]) .print { visibility: hidden; }
  .print { width: 19rem; flex: none; }
  article.wide { width: min(72rem, 92vw); }
  .close { position: absolute; right: var(--space-4); top: var(--space-2); font-size: var(--font-size-display); }
  .shortcuts { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block: var(--space-3); }
  .shortcuts .primary { display: flex; gap: var(--space-2); align-items: center; margin: 0; font-size: var(--font-size-body); }
  .shortcuts.floating {
    display: grid; gap: var(--space-0-5); margin: 0; padding: var(--space-1);
    background: var(--surface-chrome); box-shadow: var(--shadow-slip);
  }
  .floating .primary { padding: var(--space-2); background: var(--surface-chrome); font-size: var(--font-size-label); }
  .floating .primary:is(:hover, :focus-visible) { background: var(--surface-saffron); color: var(--ink-paper); }
  .primary { padding: var(--space-2) var(--space-4); margin-top: var(--space-4); color: var(--ink-primary); background: var(--ink-stamp-allied); }
</style>
