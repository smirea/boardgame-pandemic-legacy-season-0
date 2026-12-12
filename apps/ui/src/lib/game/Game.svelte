<script lang="ts">
  import {
    pack,
    type Affiliation,
    type BoxId,
    type CityId,
    type InfiltrationSiteId,
    type OccupationId,
    type PassportColor,
    type PlayerView,
    type SeatId,
  } from "@repo/game";
  import { placeSeats, type SeatCorner } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount, untrack } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import AnnualReviewSpread from "#lib/campaign/AnnualReviewSpread.svelte";
  import LiveCampaignOverlay, {
    type UpkeepCityTargetRequest,
  } from "#lib/campaign/LiveCampaignOverlay.svelte";
  import Aftermath from "#lib/crisis/Aftermath.svelte";
  import LiveDecisionOverlay from "#lib/crisis/LiveDecisionOverlay.svelte";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import FoldersArchive, { type FolderTab } from "#lib/folders/FoldersArchive.svelte";
  import InfiltrationBlueprint from "#lib/infiltration/InfiltrationBlueprint.svelte";
  import type {
    CardUseOffer,
    HudEra,
    PaintedHandCard,
    SeatDossierStats,
    Season0ActionRow,
  } from "#lib/hud/hudData.ts";
  import {
    buildAllLiveActionRows,
    buildDirectMapCommands,
    buildLiveActionRows,
    fieldOrders,
    buildLiveCardUses,
  } from "#lib/hud/liveActions.ts";
  import { computeCityCopyPips, liveCardPainter } from "#lib/hud/liveCards.svelte.ts";
  import EventTargetBar, { type MapEventDraft } from "#lib/hud/EventTargetBar.svelte";
  import { groupActions } from "#lib/hud/actionPrints.ts";
  import ActionCards from "#lib/hud/ActionCards.svelte";
  import TravelChoices from "#lib/hud/TravelChoices.svelte";
  import OperativeActionPanel from "#lib/hud/OperativeActionPanel.svelte";
  import OperativeCorner from "#lib/hud/OperativeCorner.svelte";
  import OperativeHandDock from "#lib/hud/OperativeHandDock.svelte";
  import Delivery from "#lib/packages/Delivery.svelte";
  import type { LoosePiece } from "#lib/packages/BoxTray.svelte";
  import PackageVault from "#lib/packages/PackageVault.svelte";
  import TravelNotice from "#lib/passports/TravelNotice.svelte";
  import { trackTravel } from "#lib/passports/travel/arrivals.svelte.ts";
  import PassportBooklet from "#lib/passports/PassportBooklet.svelte";
  import PassportForge from "#lib/passports/PassportForge.svelte";
  import type { CoverPip } from "#lib/passports/passportData.ts";
  import DeskDisposal from "#lib/rituals/DeskDisposal.svelte";
  import RitualBench from "#lib/rituals/RitualBench.svelte";
  import Desk from "#lib/scene/Desk.svelte";
  import {
    getCachedDeskAssets,
    loadDeskAssets,
    type DeskAssetBundle,
  } from "#lib/scene/deskAssets.svelte.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type {
    BoardCityPieces,
    BoardRiskSpotlight,
    BoardSatellite,
  } from "#lib/scene/parts/BoardPieces.svelte";
  import { seatPassportAffiliations, Table } from "#lib/scene/table.svelte.ts";
  import { LiveCueSequencer } from "#lib/session/cueSequencer.svelte.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import CityTelemetrySlip from "#lib/stats/CityTelemetrySlip.svelte";
  import Supply from "#lib/stats/Supply.svelte";
  import TopTelemetryBar from "#lib/stats/TopTelemetryBar.svelte";
  import { isStoryReading } from "#lib/story/dispositions.ts";
  import LiveReadingOverlay, {
    type StorySetpieceRitual,
  } from "#lib/story/LiveReadingOverlay.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TabletopOverlay from "#lib/surfaces/TabletopOverlay.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { passportForSeat } from "./seatHelpers.ts";
  import TableLobby from "./TableLobby.svelte";

  let {
    session,
    spectator = false,
    onleave,
  }: {
    session: SessionView;
    spectator?: boolean;
    onleave?: () => void;
  } = $props();

  let assets = $state.raw<DeskAssetBundle | null>(getCachedDeskAssets());
  let loadError = $state<string | null>(null);
  let chatOpen = $state(false);
  let logOpen = $state(false);
  let actionsOpen = $state(false);
  let selectedOrder = $state<{ title: string; anchor: HTMLElement } | null>(null);
  let previewOrder = $state<string | null>(null);
  let activeEventDraft = $state<MapEventDraft | null>(null);
  let pendingUpkeepCity = $state<UpkeepCityTargetRequest | null>(null);
  let vaultOpen = $state(false);
  let vaultInitialBox = $state<BoxId | undefined>(undefined);
  let unpacked = $state<number[]>([]);
  let delivery = $state.raw<LoosePiece[]>([]);
  let foldersOpen = $state(false);
  let foldersInitialTab = $state<FolderTab>("intelligence");
  let openBookletSeat = $state<PassportColor | null>(null);
  let openBookletAff = $state<Affiliation>("allied");
  let activeBlueprintSite = $state<InfiltrationSiteId | null>(null);
  let activeSetpieceRitual = $state<StorySetpieceRitual | null>(null);
  let completedRituals = $state<StorySetpieceRitual[]>([]);
  function finishRitual() {
    if (activeSetpieceRitual) completedRituals = [...completedRituals, activeSetpieceRitual];
    activeSetpieceRitual = null;
  }
  let forgeSteppedAside = $state(false);
  let campaignSteppedAside = $state(false);
  let decisionSteppedAside = $state(false);
  let finaleSteppedAside = $state(false);
  let seenReadingId = $state<number | null>(null);
  let readingSteppedAside = $state(false);
  let actionsBtnEl = $state<HTMLElement | null>(null);
  let viewedPassport = $state<PassportColor | null>(null);
  let pendingOrderId = $state<string | null>(null);
  let riskSpotlights = $state.raw<readonly BoardRiskSpotlight[]>([]);
  let hoveredCity = $state<CityId | null>(null);
  let hoveredCityPos = $state<{ x: number; y: number } | null>(null);
  let chatDraft = $state("");

  type DrawnCard = NonNullable<NonNullable<PlayerView["game"]>["firstDraw"]>;
  let lastReveal = $state.raw<DrawnCard | null>(null);
  let lastThreat = $state.raw<{ city: CityId; effect: string; card: string } | null>(null);
  let revealTimer: ReturnType<typeof setTimeout> | undefined;

  function drawNext() {
    if (spectator || view?.phase !== "playing.draw" || pendingTop) return;
    const reveal = game?.firstDraw ? 2 : 1;
    session.sendAsActive((player) => ({ type: "DRAW_PLAYER_CARDS", player, reveal }));
  }

  const table = new Table();
  const sequencer = new LiveCueSequencer();
  const travel = trackTravel(() => spectator ? null : session);
  const cornersOrder: readonly SeatCorner[] = ["tl", "tr", "bl", "br"];

  onMount(() => {
    if (!assets) {
      void loadDeskAssets()
        .then((loaded) => {
          assets = loaded;
        })
        .catch((cause) => {
          loadError = cause instanceof Error ? cause.message : String(cause);
        });
    }
    const host = window as typeof window & { __desk?: Table; __sequencer?: LiveCueSequencer };
    host.__desk = table;
    host.__sequencer = sequencer;
    const unsub = session.onTransition((cues, nextView) => {
      sequencer.ingest(cues, nextView, table, spectator);
      const next = nextView.game;
      if (!next) return;
      for (const cue of cues) {
        if (cue.cue === "threat-drawn") {
          lastThreat = cue;
          lastReveal = null;
        } else if (cue.cue === "card-drawn") {
          const id = cue.cards.at(-1);
          lastThreat = null;
          lastReveal =
            next.firstDraw ??
            next.players[cue.seat]?.hand.find((c) => c.id === id) ??
            next.playerDiscard.find((c) => c.id === id) ??
            null;
        } else continue;
        clearTimeout(revealTimer);
        revealTimer = setTimeout(() => {
          lastReveal = null;
          lastThreat = null;
        }, 1950);
      }
    });
    return () => {
      clearTimeout(revealTimer);
      unsub();
      if (host.__desk === table) delete host.__desk;
      if (host.__sequencer === sequencer) delete host.__sequencer;
    };
  });

  onDestroy(() => {
    sequencer.dispose();
  });

  const view = $derived<PlayerView | null>(session.view);
  const campaign = $derived(view?.campaign ?? null);
  const game = $derived(view?.game ?? null);
  const pendingTop = $derived(game?.pendingTop ?? null);
  const options = $derived(view?.options ?? []);

  // Track unseen campaign readings cleanly: initial mount into a saved/debug game baselines existing readings
  // so reloading a mid-campaign save doesn't replay old briefings, while every new reading queues in LiveReadingOverlay.
  $effect(() => {
    const readings = campaign?.readings ?? [];
    const maxId = readings.length > 0 ? readings[readings.length - 1]!.id : 0;
    if (seenReadingId === null) {
      seenReadingId = maxId;
    } else if (maxId < seenReadingId) {
      unpacked = [];
      completedRituals = [];
      // Campaign switched/reset (e.g. loading another milestone or save).
      seenReadingId = maxId;
    }
  });

  const unseenReadings = $derived.by(() => {
    if (spectator || !campaign || seenReadingId === null) return [];
    return campaign.readings.filter((r) => r.id > seenReadingId!);
  });

  const queue = $derived(
    unseenReadings.filter((r) => isStoryReading(r.ref) || (r.kind === "box" && !unpacked.includes(r.id))),
  );
  const nextBox = $derived(queue.findIndex((r) => r.kind === "box" && !unpacked.includes(r.id)));
  const queuedReadings = $derived(nextBox > 0 ? queue.slice(0, nextBox) : queue);
  const parcel = $derived.by(() => {
    if (nextBox !== 0) return null;
    const reading = queue[0]!;
    const id = campaign?.openedBoxes.find((id) => reading.ref === "box/" + id);
    if (!id) throw new Error("No opened package for " + reading.ref);
    return { id, reading: reading.id };
  });

  $effect(() => {
    if (seenReadingId !== null && unseenReadings.length > 0 && queuedReadings.length === 0) {
      seenReadingId = unseenReadings[unseenReadings.length - 1]!.id;
    }
  });

  function placeContents(items: LoosePiece[]) {
    if (game) delivery = items;
    else finishDelivery();
  }

  function finishDelivery() {
    if (parcel) unpacked = [...unpacked, parcel.reading];
    vaultOpen = false;
    delivery = [];
  }

  const hasBoxAlert = $derived(
    queuedReadings.some((r) => r.kind === "box" || r.kind === "door") ||
      campaign?.door14State === "pending",
  );

  const isCampaignOverlayStep = $derived(
    view !== null &&
      (pendingTop?.t === "pick-temp-alias" ||
        (!pendingTop &&
          (view.phase === "setup.events" ||
            view.phase === "setup.aliases" ||
            view.phase === "over" ||
            view.phase === "upkeep"))),
  );

  // Tuck corner HUD, top telemetry bar, and fanned hand dock whenever a full tabletop artifact covers the desk
  // so zero HUD pixels ever collide with Coop's bust, passports, folders, vault, or campaign spreads.
  const showCampaignOverlay = $derived(
    !spectator &&
      !vaultOpen &&
      !foldersOpen &&
      !openBookletSeat &&
      !activeBlueprintSite &&
      !activeSetpieceRitual &&
      (queuedReadings.length === 0 || readingSteppedAside) &&
      isCampaignOverlayStep,
  );
  const showDecisionOverlay = $derived(
    !spectator &&
      !vaultOpen &&
      !foldersOpen &&
      !openBookletSeat &&
      !activeSetpieceRitual &&
      !(activeBlueprintSite && pendingTop?.t === "reveal-pearl-tokens") &&
      (queuedReadings.length === 0 || readingSteppedAside) &&
      !isCampaignOverlayStep &&
      Boolean(pendingTop && pendingTop.t !== "create-aliases"),
  );
  const showFinaleOverlay = $derived(
    !spectator &&
      view?.phase === "finished" &&
      !vaultOpen &&
      !foldersOpen &&
      !openBookletSeat &&
      !activeSetpieceRitual &&
      (queuedReadings.length === 0 || readingSteppedAside),
  );
  const overlayModalActive = $derived(
    !spectator &&
      (Boolean(openBookletSeat) ||
        vaultOpen ||
        foldersOpen ||
        Boolean(activeBlueprintSite) ||
        Boolean(activeSetpieceRitual) ||
        (queuedReadings.length > 0 && !readingSteppedAside) ||
        (pendingTop?.t === "create-aliases" && !forgeSteppedAside) ||
        (showCampaignOverlay && (!campaignSteppedAside || pendingUpkeepCity !== null)) ||
        (showDecisionOverlay && !decisionSteppedAside) ||
        (showFinaleOverlay && !finaleSteppedAside)),
  );

  // Reset forge step-aside when create-aliases finishes.
  $effect(() => {
    if (pendingTop?.t !== "create-aliases") {
      forgeSteppedAside = false;
    }
  });

  const era = $derived<HudEra>(
    !campaign || campaign.month === 0
      ? "prologue"
      : campaign.month >= 9
        ? "september"
        : "april",
  );

  const visibleSeats = $derived.by<PassportColor[]>(() => {
    const seats = view?.table.seats ?? [];
    if (seats.length === 0) return ["black", "green"];
    return seats.map((s) => passportForSeat(view, s.seat));
  });

  const unlockedPassportCount = $derived<1 | 2 | 3>(
    campaign?.openedBoxes.includes("0002") ? 3 : campaign?.openedBoxes.includes("0007") ? 2 : 1,
  );

  const homePassport = $derived.by<PassportColor>(() => {
    // Anchor corners permanently to the local player (or first seat in solo) so corners & 3D passports never spin on turn change.
    const mySeat = view?.table.seats.find((s) => s.player === session.player);
    return mySeat ? passportForSeat(view, mySeat.seat) : (visibleSeats[0] ?? "green");
  });

  const seatAtCorner = $derived(placeSeats(visibleSeats, homePassport));
  const cornerByPassport = $derived.by(() => {
    const out: Partial<Record<PassportColor, SeatCorner>> = {};
    for (const [corner, passport] of seatAtCorner) out[passport] = corner;
    return out;
  });

  const seatByPassport = $derived.by(() => {
    const out: Partial<Record<PassportColor, SeatId>> = {};
    for (const s of view?.table.seats ?? []) {
      out[passportForSeat(view, s.seat)] = s.seat;
    }
    return out;
  });

  const activePassport = $derived<PassportColor>(
    view && game ? passportForSeat(view, game.active) : homePassport,
  );

  const featuredPassport = $derived(session.mode === "solo" || spectator ? activePassport : homePassport);
  const bench = $derived(visibleSeats.filter((seat) => seat !== featuredPassport));

  const dockPassport = $derived<PassportColor>(
    viewedPassport && visibleSeats.includes(viewedPassport) ? viewedPassport : featuredPassport,
  );

  // Target & Trial cities from active objectives for board badges & stickers.
  const objectiveCityFlags = $derived.by(() => {
    const targets = new Set<CityId>();
    const trials = new Set<CityId>();
    const eliminated = new Set<CityId>();
    for (const obj of game?.objectives ?? []) {
      if (obj.status !== "active") continue;
      if (obj.revealedTargetCity) targets.add(obj.revealedTargetCity);
      for (const c of obj.targetCities ?? []) targets.add(c);
      for (const c of obj.trialCities) trials.add(c);
      for (const c of obj.eliminatedCities) eliminated.add(c);
    }
    return { targets, trials, eliminated };
  });

  const mapStickers = $derived.by<MapStickerState>(() => {
    if (!game) return {};
    const out: MapStickerState = {};
    for (const city of pack.cities) {
      const st = game.cities[city.id];
      if (!st) continue;
      const counterSurv = st.surveillance < city.startingSurveillance;
      const target = objectiveCityFlags.targets.has(city.id);
      const trial = objectiveCityFlags.trials.has(city.id);
      const elim = objectiveCityFlags.eliminated.has(city.id);
      if (
        st.permanentSafehouse ||
        st.exposedIntensity ||
        st.contaminated ||
        st.controlCenter ||
        st.bugged ||
        counterSurv ||
        target ||
        trial ||
        elim
      ) {
        out[city.id] = {
          permanentSafehouse: st.permanentSafehouse,
          exposedIntensity: st.exposedIntensity,
          contaminated: st.contaminated,
          controlCenter: st.controlCenter,
          bugged: st.bugged,
          counterSurveillance: counterSurv,
          target,
          trial,
          eliminated: elim,
        };
      }
    }
    return out;
  });

  const boardPieces = $derived.by<BoardCityPieces[]>(() => {
    if (!game) return [];
    const list: BoardCityPieces[] = [];
    for (const city of pack.cities) {
      const st = game.cities[city.id];
      if (!st) continue;
      const vans = game.teams.filter((tm) => tm.city === city.id).map((tm) => tm.affiliation);
      const safehouse = st.permanentSafehouse ? "permanent" : st.safehouse ? "temporary" : null;
      const target = objectiveCityFlags.targets.has(city.id);
      const trial = objectiveCityFlags.trials.has(city.id);
      if (
        st.agents > 0 ||
        st.diseaseCubes > 0 ||
        st.effectiveSurveillance > 0 ||
        safehouse !== null ||
        vans.length > 0 ||
        st.incidents > 0 ||
        st.outbreaks > 0 ||
        st.pursuit ||
        st.controlCenter ||
        target ||
        trial
      ) {
        list.push({
          city: city.id,
          agents: st.agents,
          cubes: st.diseaseCubes,
          surveillance: st.effectiveSurveillance,
          safehouse,
          vans,
          incidents: st.incidents,
          outbreaks: st.outbreaks,
          pursuit: st.pursuit,
          controlCenter: st.controlCenter,
          bugged: st.bugged,
          target,
          trial,
        });
      }
    }
    return list;
  });

  const boardSatellites = $derived.by<BoardSatellite[]>(() =>
    (game?.satellites ?? []).map((region, idx) => ({ region, angle: idx * 0.6 })),
  );

  const crossedMonths = $derived.by<boolean[]>(() => {
    const completed = new Set(
      (campaign?.results ?? []).filter((r) => r.month >= 1).map((r) => r.month),
    );
    return Array.from({ length: 12 }, (_, idx) => completed.has(idx + 1));
  });

  const orders = $derived(fieldOrders(view, options));
  const targeting = $derived(pendingOrderId ? orders.groups.get(pendingOrderId) : null);

  const eventMapLegalCities = $derived.by<Set<CityId>>(() => {
    const out = new Set<CityId>();
    const draft = activeEventDraft;
    if (!draft || !game || spectator) return out;
    if (draft.eventId === "airlift" && draft.airliftTarget) {
      for (const c of pack.cities) out.add(c.id);
    } else if (draft.eventId === "a-holdover-from-the-war") {
      if (game.supplies.safehouses > 0 || draft.holdoverRelocate) {
        for (const c of pack.cities) {
          if (!game.cities[c.id]?.safehouse) out.add(c.id);
        }
      }
    } else if (draft.eventId === "bureaucratic-entanglements") {
      for (const c of pack.cities) {
        const used = draft.multiCities.filter((x) => x === c.id).length;
        if (draft.multiCities.length < 2 && (game.cities[c.id]?.agents ?? 0) > used) out.add(c.id);
      }
    } else if (draft.eventId === "trial-vaccine") {
      for (const c of pack.cities) {
        const used = draft.multiCities.filter((x) => x === c.id).length;
        if (draft.multiCities.length < 2 && (game.cities[c.id]?.diseaseCubes ?? 0) > used) out.add(c.id);
      }
    } else if (draft.eventId === "diversion") {
      if (draft.diversionStage === "dest") {
        for (const c of pack.cities) out.add(c.id);
      } else {
        if (draft.multiCities.length < 3) {
          for (const c of pack.cities) {
            const used = draft.multiCities.filter((x) => x === c.id).length;
            if ((game.cities[c.id]?.incidents ?? 0) > used) out.add(c.id);
          }
        }
        if (draft.multiCities.length >= 1) {
          for (const c of pack.cities) out.add(c.id);
        }
      }
    } else if (draft.eventId === "scramble-teams" && draft.scrambleTeam) {
      const tm = game.teams.find((t) => t.id === draft.scrambleTeam);
      if (tm?.city) {
        const visited = new Set<CityId>([tm.city]);
        let frontier: CityId[] = [tm.city];
        for (let step = 0; step < 3; step++) {
          const next: CityId[] = [];
          for (const cid of frontier) {
            for (const nb of pack.cityById[cid].connections) {
              if (!visited.has(nb)) {
                visited.add(nb);
                out.add(nb);
                next.push(nb);
              }
            }
          }
          frontier = next;
        }
      }
    } else if (draft.eventId === "weekend-rendezvous") {
      for (const c of pack.cities) out.add(c.id);
    }
    return out;
  });

  const upkeepMapLegalCities = $derived.by<Set<CityId>>(() => {
    const out = new Set<CityId>();
    const req = pendingUpkeepCity;
    if (!req || !game || view?.phase !== "upkeep" || spectator) return out;
    for (const { command } of view.options) {
      if (command.type !== "PURCHASE") continue;
      const p = command.purchase;
      if (p.t !== "asset") {
        if (p.t === req.kind) out.add(p.city);
      } else if (
        req.kind === "asset" && p.asset === req.asset &&
        p.passport === req.passport && p.affiliation === req.affiliation
      ) {
        // For an asset the engine offers one example city, unlike individual board sticker orders.
        for (const c of pack.cities) {
          if (!req.sovietOnly || c.affiliation === "soviet") out.add(c.id);
        }
        break;
      }
    }
    return out;
  });

  // Paint live hands for every visible operative seat with real copy pips & live engine card uses.
  const paintedHandsByPassport = $derived.by(() => {
    const out = {} as Record<PassportColor, PaintedHandCard[]>;
    for (const p of SEATS) out[p] = [];
    if (!assets || !view || !game) return out;
    for (const s of view.table.seats) {
      const pColor = passportForSeat(view, s.seat);
      const pl = game.players[s.seat];
      if (!pl) continue;
      const isAct = s.seat === game.active && !spectator;
      const seatOpts =
        !spectator && session.mode === "solo" && s.seat !== view.viewerSeat
          ? session.optionsForSeat(s.seat)
          : options;
      out[pColor] = pl.hand.map((entry) => {
        const pips =
          entry.card.kind === "city" ? computeCityCopyPips(view, entry.card.city) : undefined;
        const painted = liveCardPainter.paintPlayerCard(assets!.palette, assets!.mapBase, entry, pips);
        const usesOverride = buildLiveCardUses(view!, painted, seatOpts, isAct);
        return { ...painted, usesOverride };
      });
    }
    return out;
  });

  const liveActionRows = $derived(buildLiveActionRows(view, orders.choices));
  const extraActionRows = $derived.by(() => {
    const shown = new Set(liveActionRows.map((r) => r.id));
    return buildAllLiveActionRows(view, orders.choices, shown);
  });
  const canAct = $derived(
    view?.phase === "playing.actions" && !spectator && game && !pendingTop &&
    (session.mode === "solo" || view.viewerSeat === game.active),
  );
  const groupedOrders = $derived(groupActions([...liveActionRows, ...extraActionRows]));
  const handSize = $derived(paintedHandsByPassport[dockPassport].length);
  const ordersPerPage = 6;
  const orderPages = $derived(Math.max(1, Math.ceil(groupedOrders.length / ordersPerPage)));
  let orderPage = $state(0);
  const firstOrder = $derived((orderPage % orderPages) * ordersPerPage);
  const visibleOrders = $derived(
    canAct && !targeting && !activeEventDraft ? groupedOrders.slice(firstOrder, firstOrder + ordersPerPage) : [],
  );
  const selectedGroup = $derived(actionsOpen ? visibleOrders.find((group) => group.art.title === selectedOrder?.title) : undefined);
  const routeGroup = $derived(selectedGroup?.choices[0]?.targetCity ? selectedGroup : undefined);
  const previewGroup = $derived(actionsOpen ? undefined : visibleOrders.find((g) => g.art.title === previewOrder));
  const directMapCommands = $derived(
    spectator
      ? new Map()
      : targeting?.destinations ?? buildDirectMapCommands(view, routeGroup
        ? options.filter((o) => routeGroup.choices.some((row) => row.id === o.key))
        : options),
  );
  const legalCities = $derived(
    pendingUpkeepCity
      ? upkeepMapLegalCities
      : activeEventDraft
        ? eventMapLegalCities
        : previewGroup?.choices[0]?.targetCity
          ? new Set(previewGroup.choices.map((row) => row.targetCity!))
          : new Set(directMapCommands.keys()),
  );

  function toggleOrders() {
    previewOrder = null;
    actionsOpen = !actionsOpen || Boolean(selectedOrder);
    selectedOrder = null;
  }

  function undo() {
    orderPage = 0;
    actionsOpen = false;
    selectedOrder = null;
    previewOrder = null;
    pendingOrderId = null;
    soundscape.playFoley("ui-undo");
    session.sendAsActive((player) => ({ type: "UNDO", player }));
  }

  function selectOrder(title: string, anchor: HTMLElement) {
    previewOrder = null;
    actionsOpen = !actionsOpen || selectedOrder?.title !== title;
    selectedOrder = actionsOpen ? { title, anchor } : null;
    soundscape.playFoley("paper-slide");
  }

  function liveDossierFor(passport: PassportColor): {
    stats: SeatDossierStats;
    coverTrack: readonly CoverPip[];
    actionTokens: number;
    chronicInfections: number;
    infiltrationLabel: string | null;
    burned: boolean;
    tempAlias: OccupationId | null;
    playerName: string;
  } {
    const seatId = seatByPassport[passport];
    const tableSeat = view?.table.seats.find((s) => s.seat === seatId);
    const pl = seatId && game ? game.players[seatId] : null;
    const pData = campaign?.passports[passport];
    const alias = pl?.activeAlias ? pData?.aliases[pl.activeAlias] : null;
    const totalCover = alias?.coverTrackLength ?? 0;
    const scratchedCover = alias?.coverScratched ?? 0;

    const coverTrack: CoverPip[] = Array.from({ length: totalCover }, (_, idx) => {
      const revealed = alias?.revealedCoverTrack[idx];
      if (revealed === "liability" || revealed === "burned" || revealed === "discard") {
        return revealed;
      }
      return "empty";
    });

    const specId = alias?.specialization;
    const specName = specId
      ? (pack.specializations.find((s) => s.id === specId)?.name ?? specId)
      : null;

    const assetsList = (alias?.assets ?? []).map(
      (slot) => pack.assets.find((a) => a.id === slot.id)?.name ?? slot.id,
    );
    const liabilitiesList = (alias?.liabilities ?? []).map(
      (slot) => pack.liabilities.find((l) => l.id === slot.id)?.name ?? slot.id,
    );

    const infLabel = pl?.infiltration
      ? `${pack.roomById[pl.infiltration.room]?.name ?? pl.infiltration.room} (Infiltration)`
      : null;

    return {
      stats: {
        specialization: specName,
        assets: assetsList,
        liabilities: liabilitiesList,
        scratchedCover,
        totalCover,
        coverRemaining: Math.max(0, totalCover - scratchedCover),
      },
      coverTrack,
      actionTokens: pl?.actionTokens ?? 0,
      chronicInfections: pData?.chronicInfections ?? 0,
      infiltrationLabel: infLabel,
      burned: Boolean(alias?.burned),
      tempAlias: pl?.tempAlias ?? null,
      playerName: tableSeat?.name ?? agentRoster[passport].surname,
    };
  }

  $effect(() => {
    const v = view;
    const count = unlockedPassportCount;
    const corners = cornerByPassport;
    const months = crossedMonths;
    if (!v) return;
    untrack(() => {
      const threatSlot = v.game?.threatLevelIndex ?? 0;
      table.configurePassports(count, corners, { glide: !spectator });
      const at: Partial<Record<PassportColor, CityId>> = {};
      if (v.game) {
        for (const pl of Object.values(v.game.players)) {
          at[passportForSeat(v, pl.seat)] = pl.location;
        }
      } else {
        for (const s of SEATS) at[s] = "washington";
      }
      const activeColor = v.game ? passportForSeat(v, v.game.active) : homePassport;
      table.syncFromView({
        at,
        activeSeats: visibleSeats,
        inHand: activeColor,
        crossedMonths: months,
        threatSlot,
        animate: !spectator && v.phase.startsWith("playing"),
      });
      sequencer.syncAtmosphere(v, table, { spectator });
      if (v.phase !== "playing.actions" || v.game?.pendingTop) {
        orderPage = 0;
        selectedOrder = null;
        previewOrder = null;
        actionsOpen = false;
        pendingOrderId = null;
      }
      if (!v.phase.startsWith("playing.")) {
        activeEventDraft = null;
      }
      if (v.phase !== "upkeep") {
        pendingUpkeepCity = null;
      }
      // Keep blueprint open only while that site exists in the active mission.
      if (activeBlueprintSite && !v.game?.infiltrationSites[activeBlueprintSite]) {
        activeBlueprintSite = null;
      }
      // Audio confrontation drop for November Schism & December Standoff.
      const isConfrontation =
        v.game?.pendingTop?.t === "sabik-offer" || v.game?.pendingTop?.t === "december-choice";
      soundscape.updateSnapshot({ confrontationDrop: isConfrontation });
    });
  });

  // Switch adaptive music to Infiltration stealth groove whenever the cyanotype blueprint is spread over the desk.
  $effect(() => {
    const bp = activeBlueprintSite;
    if (bp) {
      untrack(() => {
        soundscape.updateSnapshot({ period: "infiltration" });
      });
    }
  });

  function openDossier(color: PassportColor, affiliation: Affiliation) {
    openBookletAff = affiliation;
    openBookletSeat = color;
    soundscape.playFoley("paper-slide");
  }

  function handleCityClick(city: CityId) {
    if (spectator || !view || view.phase === "lobby") return;
    if (table.open) {
      table.closePassport();
      return;
    }
    if (pendingUpkeepCity && game && view.phase === "upkeep") {
      if (!upkeepMapLegalCities.has(city)) {
        soundscape.playFoley("ui-reject");
        return;
      }
      const req = pendingUpkeepCity;
      const purchase =
        req.kind === "permanent-safehouse"
          ? ({ t: "permanent-safehouse", city } as const)
          : req.kind === "counter-surveillance"
            ? ({ t: "counter-surveillance", city } as const)
            : ({
                t: "asset",
                passport: req.passport,
                affiliation: req.affiliation,
                asset: req.asset,
                city,
              } as const);
      const err = session.sendAsActive((player) => ({ type: "PURCHASE", player, purchase }));
      if (!err) {
        soundscape.playFoley("stamp-thump");
        pendingUpkeepCity = null;
        campaignSteppedAside = false;
      } else {
        soundscape.playFoley("ui-reject");
      }
      return;
    }
    if (activeEventDraft && game) {
      const d = activeEventDraft;
      if (d.eventId === "airlift" && d.airliftTarget) {
        const err = session.send({
          type: "PLAY",
          player: d.player,
          play: { e: "airlift", target: d.airliftTarget, to: city },
        });
        if (!err) {
          activeEventDraft = null;
          soundscape.playFoley("card-play");
        }
        return;
      }
      if (d.eventId === "a-holdover-from-the-war" && !game.cities[city]?.safehouse) {
        if (game.supplies.safehouses <= 0 && !d.holdoverRelocate) {
          soundscape.playFoley("ui-reject");
          return;
        }
        const err = session.send({
          type: "PLAY",
          player: d.player,
          play: {
            e: "a-holdover-from-the-war",
            city,
            ...(d.holdoverRelocate ? { relocateFrom: d.holdoverRelocate } : {}),
          },
        });
        if (!err) {
          activeEventDraft = null;
          soundscape.playFoley("card-play");
        }
        return;
      }
      if (d.eventId === "bureaucratic-entanglements" || d.eventId === "trial-vaccine") {
        const used = d.multiCities.filter((x) => x === city).length;
        const avail =
          d.eventId === "trial-vaccine"
            ? (game.cities[city]?.diseaseCubes ?? 0)
            : (game.cities[city]?.agents ?? 0);
        if (d.multiCities.length < 2 && avail > used) {
          activeEventDraft = { ...d, multiCities: [...d.multiCities, city] };
          soundscape.playFoley("radio-click");
        } else {
          soundscape.playFoley("ui-reject");
        }
        return;
      }
      if (d.eventId === "diversion") {
        const used = d.multiCities.filter((x) => x === city).length;
        const inc = game.cities[city]?.incidents ?? 0;
        if (d.diversionStage === "dest" && d.multiCities.length >= 1) {
          activeEventDraft = { ...d, diversionDest: city };
          soundscape.playFoley("radio-click");
        } else if (d.multiCities.length < 3 && inc > used) {
          const nextSources = [...d.multiCities, city];
          activeEventDraft = {
            ...d,
            multiCities: nextSources,
            diversionStage: nextSources.length >= 3 ? "dest" : "sources",
          };
          soundscape.playFoley("radio-click");
        } else if (d.multiCities.length >= 1) {
          activeEventDraft = { ...d, diversionDest: city, diversionStage: "dest" };
          soundscape.playFoley("radio-click");
        }
        return;
      }
      if (d.eventId === "scramble-teams" && d.scrambleTeam) {
        if (eventMapLegalCities.has(city)) {
          const withoutTeam = d.scrambleMoves.filter((m) => m.team !== d.scrambleTeam);
          activeEventDraft = {
            ...d,
            scrambleMoves: [...withoutTeam, { team: d.scrambleTeam, to: city }],
          };
          soundscape.playFoley("radio-click");
        } else {
          soundscape.playFoley("ui-reject");
        }
        return;
      }
      if (d.eventId === "weekend-rendezvous") {
        activeEventDraft = { ...d, rendezvousAnchor: city };
        soundscape.playFoley("radio-click");
        return;
      }
    }
    const direct = directMapCommands.get(city);
    if (direct) {
      orderPage = 0;
      actionsOpen = false;
      previewOrder = null;
      pendingOrderId = null;
      session.send(direct.command);
    } else {
      soundscape.playFoley("ui-reject");
    }
  }

  function handlePlayCard(idx: number) {
    if (spectator) return;
    const card = paintedHandsByPassport[dockPassport]?.[idx];
    if (!card) return;
    const primary = card.usesOverride?.find((u) => !u.disabled);
    if (primary) {
      handleUseCard(idx, primary);
    } else {
      soundscape.playFoley("ui-reject");
    }
  }

  function handleUseCard(idx: number, offer: CardUseOffer) {
    if (spectator || offer.disabled) return;
    orderPage = 0;
    actionsOpen = false;
    const card = paintedHandsByPassport[dockPassport]?.[idx];
    if (offer.actionKind === "unrecorded" && card?.cardId) {
      const key = "unrecorded-flight:" + card.cardId;
      activeEventDraft = null;
      pendingOrderId = pendingOrderId === key ? null : key;
      soundscape.playFoley("radio-click");
      return;
    }
    if (offer.actionKind === "event-composer" && offer.eventId && game) {
      pendingOrderId = null;
      actionsOpen = false;
      const dockSeatId = seatByPassport[dockPassport];
      const ownerPlayer =
        view?.table.seats.find((s) => s.seat === dockSeatId)?.player ?? session.activeLocalPlayer;
      const firstActiveTeam = game.teams.find((t) => t.city !== null)?.id ?? null;
      activeEventDraft = {
        eventId: offer.eventId,
        player: ownerPlayer,
        airliftTarget: { kind: "pawn", seat: game.active },
        holdoverRelocate: null,
        multiCities: [],
        diversionStage: "sources",
        diversionDest: null,
        rendezvousAnchor: game.players[game.active].location,
        scrambleTeam: firstActiveTeam,
        scrambleMoves: [],
      };
      soundscape.playFoley("paper-slide");
      return;
    }
    if (offer.command) {
      pendingOrderId = null;
      session.send(offer.command);
    }
  }

  function handleActionRow(row: Season0ActionRow) {
    if (spectator || !row.legal || !row.command) return;
    orderPage = 0;
    actionsOpen = false;
    previewOrder = null;
    activeEventDraft = null;
    pendingOrderId = null;
    if (orders.groups.has(row.id)) {
      pendingOrderId = row.id;
      soundscape.playFoley("radio-click");
      return;
    }
    const enterSite =
      row.command.type === "ACTION" && row.command.action.a === "enter-infiltration"
        ? row.command.action.site
        : null;
    const err = session.send(row.command);
    if (!err && enterSite) {
      activeBlueprintSite = enterSite;
      soundscape.playFoley("paper-slide");
    }
  }

  function onWindowKeydown(event: KeyboardEvent) {
    if (document.querySelector("dialog:modal")) return;
    if (spectator || !view || view.phase === "lobby") return;
    if (parcel || delivery.length || (overlayModalActive && event.key !== "Escape")) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if ((event.key === "z" || event.key === "Z") && view.canUndo) {
      event.preventDefault();
      undo();
    } else if ((event.key === "a" || event.key === "A") && canAct && !activeEventDraft) {
      event.preventDefault();
      pendingOrderId = null;
      toggleOrders();
    } else if (event.key === "Escape") {
      if (pendingUpkeepCity) {
        pendingUpkeepCity = null;
        campaignSteppedAside = false;
      } else if (activeSetpieceRitual) activeSetpieceRitual = null;
      else if (activeBlueprintSite) activeBlueprintSite = null;
      else if (pendingOrderId) pendingOrderId = null;
      else if (activeEventDraft) activeEventDraft = null;
      else if (openBookletSeat) openBookletSeat = null;
      else if (vaultOpen) vaultOpen = false;
      else if (foldersOpen) foldersOpen = false;
      else if (table.open) table.closePassport();
      else if (actionsOpen) actionsOpen = false;
      else if (logOpen) logOpen = false;
      else if (chatOpen) chatOpen = false;
    }
  }

  function sendChatSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!chatDraft.trim()) return;
    session.sendChat(chatDraft);
    chatDraft = "";
    soundscape.playFoley("radio-click");
  }

  const activeIdentity = $derived(agentRoster[activePassport]);
  const dockIdentity = $derived(agentRoster[dockPassport]);
  const hoveredHint = $derived(
    hoveredCity ? (directMapCommands.get(hoveredCity)?.label ?? null) : null,
  );
</script>

<svelte:window onkeydown={onWindowKeydown} />

<main
  class="game-viewport"
  {@attach feedback("GameScreen", () => ({
    phase: view?.phase ?? "loading",
    month: campaign?.month ?? 0,
    turn: game?.turn ?? 0,
    spectator,
    mode: session.mode,
  }))}
>
  <svg class="hud-pattern-defs" aria-hidden="true">
    <defs>
      <RegionPatternDefs prefix="hud-mini" />
    </defs>
  </svg>

  {#if loadError}
    <div class="loading-stage">
      <div class="loading-card">
        <h1>Tabletop Assets Failed to Load</h1>
        <p>{loadError}</p>
        {#if onleave}
          <button type="button" class="turn-btn" onclick={onleave}>Return to Lobby</button>
        {/if}
      </div>
    </div>
  {:else if !assets || !view}
    <div class="loading-stage">
      <div class="loading-card">
        <span class="kicker">CIA SITUATION ROOM · 1962</span>
        <h1>Setting the Tabletop</h1>
      </div>
    </div>
  {:else}
    <Desk
      {table}
      palette={assets.palette}
      models={assets.models}
      mapBase={assets.mapBase}
      ambient="auto"
      {boardPieces}
      satellites={boardSatellites}
      checkpoints={game?.checkpoints ?? []}
      {mapStickers}
      {legalCities}
      {riskSpotlights}
      explosions={sequencer.explosions}
      cameraShake={sequencer.cameraShake}
      {visibleSeats}
      showGameBox={view.phase !== "lobby"}
      boxAlert={hasBoxAlert}
      openedBoxesCount={campaign?.openedBoxes.length ?? 0}
      ongameboxclick={() => {
        if (spectator) return;
        vaultInitialBox = undefined;
        foldersOpen = false;
        vaultOpen = true;
        soundscape.playFoley("box-lid");
      }}
      oncityclick={handleCityClick}
      oncityhover={(city, pos) => {
        hoveredCity = city;
        hoveredCityPos = pos;
      }}
      onpawnclick={(seat) => {
        viewedPassport = seat === featuredPassport || viewedPassport === seat ? null : seat;
        soundscape.playFoley("radio-click");
      }}
      onpassportclick={(seat, _aff, stackIndex) => {
        table.togglePassport(seat, stackIndex);
        soundscape.playFoley("paper-slide");
      }}
      ondeckclick={() => {
        if (spectator) return;
        if (view.phase === "setup.threat") {
          session.sendAsActive((player) => ({ type: "FLIP_OPENING_THREAT", player }));
        } else if (view.phase === "playing.draw") {
          drawNext();
        } else if (view.phase === "playing.threat") {
          session.sendAsActive((player) => ({ type: "DRAW_THREAT", player }));
        }
      }}
    />

    {#if view.phase === "lobby"}
      <TableLobby {session} palette={assets.palette} {spectator} {onleave} />
    {:else}
      <div
        class="hud-layer"
        class:tucked={overlayModalActive && !delivery.length}
        class:with-orders={visibleOrders.length > 0}
        style:--orders-left={handSize > 5 ? "60vw" : handSize === 5 ? "53vw" : handSize < 4 ? "46vw" : "49vw"}
      >
      <Aftermath {view} {session} palette={assets.palette} />
      <TopTelemetryBar
        {view}
        palette={assets.palette}
        chatCount={session.chat.length}
        {logOpen}
        {chatOpen}
        onspotlight={(next) => (riskSpotlights = next)}
        ontogglelog={() => (logOpen = !logOpen)}
        ontogglechat={spectator ? undefined : () => (chatOpen = !chatOpen)}
        onopenbox={spectator
          ? undefined
          : () => {
              vaultInitialBox = undefined;
              foldersOpen = false;
              vaultOpen = !vaultOpen;
              soundscape.playFoley("box-lid");
            }}
        onopenfolders={spectator
          ? undefined
          : () => {
              vaultOpen = false;
              foldersInitialTab = "intelligence";
              foldersOpen = !foldersOpen;
              soundscape.playFoley("folder-tuck");
            }}
        onopensite={spectator
          ? undefined
          : (siteId) => {
              vaultOpen = false;
              foldersOpen = false;
              openBookletSeat = null;
              activeBlueprintSite = activeBlueprintSite === siteId ? null : siteId;
              soundscape.playFoley("paper-slide");
            }}
        onhelpfromsabik={spectator
          ? undefined
          : () => {
              const opt = options.find(
                (o) => o.command.type === "ACTION" && o.command.action.a === "use-help-from-sabik",
              );
              if (opt) {
                soundscape.playFoley("stamp-thump");
                session.send(opt.command);
              }
            }}
        {onleave}
      />

      {#if table.openSlot && !spectator && !overlayModalActive && campaign}
        {@const { seat, stackIndex } = table.openSlot}
        {@const aff = seatPassportAffiliations(agentRoster[seat].affiliation, table.passportStackCount)[stackIndex]!}
        {#if campaign.passports[seat].aliases[aff].created}
          <button class="read-book" type="button" onclick={() => openDossier(seat, aff)}>
            Open dossier · Visas &amp; wardrobe
          </button>
        {/if}
      {/if}

      <!-- Non-blocking City Telemetry Hover Slip -->
      <CityTelemetrySlip
        {view}
        palette={assets.palette}
        city={table.open ? null : hoveredCity}
        pos={hoveredCityPos}
        actionHint={hoveredHint}
      />


      {#if game}
        {#if view.campaign.openedBoxes.length}
          <Supply {game} campaign={view.campaign} palette={assets.palette}/>
        {/if}
        {#each cornersOrder as place (place)}
          {@const pColor = seatAtCorner.get(place)}
          {#if pColor}
            {@const dossier = liveDossierFor(pColor)}
            <div
              class="corner-slot" data-receive="passports"
              class:featured={pColor === featuredPassport}
              style:--slot={bench.indexOf(pColor)}
            >
              <OperativeCorner
                palette={assets.palette}
                seat={pColor}
                identity={agentRoster[pColor]}
                place={pColor === featuredPassport ? "bl" : bench.indexOf(pColor) === 2 ? "br" : "tl"}
                featured={pColor === featuredPassport}
                city={table.at[pColor]}
                {era}
                cards={paintedHandsByPassport[pColor]}
                unlockedCount={unlockedPassportCount}
                active={activePassport === pColor}
                selected={viewedPassport === pColor}
                showHand={pColor !== dockPassport}
                suppressPeek={table.open !== null}
                actionsLeft={game.actionsLeft}
                playerName={dossier.playerName}
                liveStats={dossier.stats}
                liveCoverTrack={dossier.coverTrack}
                actionTokens={dossier.actionTokens}
                chronicInfections={dossier.chronicInfections}
                infiltrationLabel={dossier.infiltrationLabel}
                burned={dossier.burned}
                tempAlias={dossier.tempAlias}
                onselect={() => {
                  viewedPassport = pColor === featuredPassport || viewedPassport === pColor ? null : pColor;
                  soundscape.playFoley("radio-click");
                }}
                onopenpassport={() => openDossier(pColor, agentRoster[pColor].affiliation)}
              />
              {#if travel.current?.book.color === pColor}
                {#key travel.current}
                  <TravelNotice
                    palette={assets.palette}
                    visit={travel.current}
                    featured={pColor === featuredPassport}
                    busy={travel.busy}
                    paused={overlayModalActive || !!parcel || !!delivery.length || !!table.open || chatOpen || logOpen}
                    onfinish={travel.advance}
                  />
                {/key}
              {/if}

              {#if pColor === featuredPassport && !targeting && !spectator && (session.mode === "solo" || view.viewerSeat === game.active || view.phase === "setup.threat")}
                <div
                  class="turn-controls"
                  role="group"
                  aria-label="Turn controls"
                  {@attach feedback("TurnControls", () => ({
                    phase: view.phase,
                    actionsLeft: game.actionsLeft,
                    canUndo: view.canUndo,
                    actionsOpen,
                  }))}
                >
                  {#if view.phase === "setup.threat" && !pendingTop}
                    <button
                      type="button"
                      class="turn-btn primary"
                      data-testid="flip-opening-threat"
                      onclick={() => {
                        session.sendAsActive((player) => ({ type: "FLIP_OPENING_THREAT", player }));
                      }}
                    >
                      Flip Threat ({game.openingThreatsLeft})
                    </button>
                  {:else if canAct && !activeEventDraft}
                    <div class="action-tally">
                      <span aria-live="polite">{game.actionsLeft} {game.actionsLeft === 1 ? "action" : "actions"} left</span>
                      {#if orderPages > 1}
                        <button
                          type="button"
                          onclick={() => {
                            actionsOpen = false;
                            orderPage = (orderPage + 1) % orderPages;
                            soundscape.playFoley("paper-slide");
                          }}
                        >
                          {#if firstOrder + ordersPerPage >= groupedOrders.length}
                            ‹ Back
                          {:else}
                            More +{groupedOrders.length - firstOrder - ordersPerPage} ›
                          {/if}
                        </button>
                      {/if}
                    </div>
                    <button
                      bind:this={actionsBtnEl}
                      type="button"
                      class="turn-btn"
                      aria-expanded={actionsOpen && !selectedGroup}
                      onclick={toggleOrders}
                      data-testid="hud-actions-btn"
                    >
                      Orders
                    </button>
                    <button
                      type="button"
                      class="turn-btn"
                      disabled={!view.canUndo}
                      onclick={undo}
                    >
                      Undo Z
                    </button>
                    <button
                      type="button"
                      class="turn-btn primary"
                      data-testid="end-actions"
                      onclick={() => {
                        soundscape.playFoley("paper-slide");
                        session.sendAsActive((player) => ({ type: "END_ACTIONS", player }));
                      }}
                    >
                      End Actions
                    </button>
                  {:else if view.phase === "playing.surveillance" && !pendingTop}
                    <button
                      type="button"
                      class="turn-btn primary"
                      data-testid="begin-turn"
                      onclick={() => {
                        soundscape.playFoley("radio-click");
                        session.sendAsActive((player) => ({ type: "BEGIN_TURN", player }));
                      }}
                    >
                      Begin Turn
                    </button>
                  {:else if view.phase === "playing.draw" && !pendingTop}
                    <button
                      type="button"
                      class="turn-btn primary"
                      data-testid="draw-player-cards"
                      onclick={drawNext}
                    >
                      {game.firstDraw ? "Draw second card" : "Draw first card"}
                    </button>
                  {:else if view.phase === "playing.threat" && !pendingTop}
                    <button
                      type="button"
                      class="turn-btn primary"
                      data-testid="draw-threat"
                      onclick={() => {
                        session.sendAsActive((player) => ({ type: "DRAW_THREAT", player }));
                      }}
                    >
                      Draw Threat ({game.threatsLeft})
                    </button>
                  {/if}
                </div>
              {/if}
            </div>
          {/if}
        {/each}


        {#if !spectator}
          <OperativeHandDock
            seat={dockPassport}
            surname={dockIdentity.surname}
            activeSeat={featuredPassport}
            activeSurname={agentRoster[featuredPassport].surname}
            currentCity={table.at[dockPassport]}
            cards={paintedHandsByPassport[dockPassport]}
            pieces={boardPieces}
            actionsLeft={game.actionsLeft}
            tucked={table.open !== null}
            onplaycard={handlePlayCard}
            onusecard={handleUseCard}
            onreturnactive={() => (viewedPassport = null)}
          />
        {/if}

        {#if game.firstDraw || lastReveal || lastThreat}
          {@const face = game.firstDraw ?? lastReveal}
          {#key face?.id ?? lastThreat?.card}
            <div
              class="turnover"
              class:crowded={paintedHandsByPassport[dockPassport].length >= 5}
              class:kept={!!game.firstDraw}
              aria-live="polite"
              role="status"
            >
              {#if face}
                {#if face.card.kind === "satellite" || face.card.kind === "escalation"}
                  <DeckCard
                    palette={assets.palette}
                    mapBase={assets.mapBase}
                    kind={face.card.kind}
                    artUrl={getCardArtUrl("special", face.card.kind)}
                    region={face.card.kind === "satellite" ? face.card.region : undefined}
                    fill
                  />
                {:else}
                  {@const card = liveCardPainter.paintPlayerCard(assets.palette, assets.mapBase, face)}
                  <img src={card.src} alt={card.label} />
                {/if}
              {:else if lastThreat}
                <DeckCard
                  palette={assets.palette}
                  mapBase={assets.mapBase}
                  city={lastThreat.city}
                  kind="threat"
                  title={pack.cityById[lastThreat.city].name}
                  body={lastThreat.effect}
                  fill
                />
              {/if}
            </div>
          {/key}
        {/if}

        {#if routeGroup}
          <TravelChoices group={routeGroup} onchoose={handleActionRow} onclose={() => (actionsOpen = false)} />
        {:else if visibleOrders.length}
          <ActionCards
            groups={visibleOrders}
            narrow={handSize >= 5}
            selected={selectedGroup?.art.title}
            onpick={selectOrder}
            onpreview={(title) => (previewOrder = title)}
          />
        {/if}

        {#if actionsOpen && canAct && !overlayModalActive && !routeGroup}
          {#key selectedGroup?.art.title}
            <OperativeActionPanel
              palette={assets.palette}
              anchor={() => selectedGroup && selectedOrder ? selectedOrder.anchor : actionsBtnEl}
              order={selectedGroup?.art}
              surname={activeIdentity.surname}
              locationName={pack.cityById[table.at[activePassport]]?.name ?? ""}
              actions={selectedGroup?.choices ?? liveActionRows}
              extraActions={selectedGroup ? [] : extraActionRows}
              actionsLeft={game.actionsLeft}
              onchoose={handleActionRow}
              onclose={() => (actionsOpen = false)}
            />
          {/key}
        {/if}

        {#if activeEventDraft && !spectator}
          <EventTargetBar
            {view}
            {session}
            palette={assets.palette}
            eventId={activeEventDraft.eventId}
            bind:draft={activeEventDraft}
            onclose={() => (activeEventDraft = null)}
          />
        {/if}
      {/if}

      {#if targeting && !spectator}
        <div class="targeting-banner" role="status">
          <span>{targeting.label} · Choose a highlighted city</span>
          <button type="button" class="turn-btn" onclick={() => (pendingOrderId = null)}>
            Cancel
          </button>
        </div>
      {/if}
      </div>

      {#if pendingUpkeepCity && !spectator}
        {@const reqLabel =
          pendingUpkeepCity.kind === "permanent-safehouse"
            ? "Permanent Safehouse"
            : pendingUpkeepCity.kind === "counter-surveillance"
              ? "Counter-Surveillance Sticker"
              : pack.assetById[pendingUpkeepCity.asset].name}
        <aside
          class="upkeep-map-bar"
          role="status"
          {@attach feedback("UpkeepMapTargetBar", () => ({ kind: pendingUpkeepCity?.kind }))}
        >
          <PaperSheet palette={assets.palette} stock="manila" elevated tilt={-0.15} seed={431}>
            <div class="upkeep-map-bar-inner">
              <strong class="upkeep-bar-name">{reqLabel}</strong>
              <span class="upkeep-bar-hint">
                {#if !upkeepMapLegalCities.size}
                  This purchase is no longer available.
                {:else if pendingUpkeepCity.kind === "asset" && pendingUpkeepCity.sovietOnly}
                  Choose a highlighted Soviet city
                {:else}
                  Choose a highlighted city
                {/if}
              </span>
              <button
                type="button"
                class="upkeep-bar-back"
                data-testid="cancel-upkeep-city"
                onclick={() => {
                  pendingUpkeepCity = null;
                  campaignSteppedAside = false;
                  soundscape.playFoley("paper-slide");
                }}
              >
                Back to Requisition
              </button>
            </div>
          </PaperSheet>
        </aside>
      {/if}

      <!-- Live Setup / Postgame / Upkeep & Crisis / Ritual Decision physical overlays -->
      {#if showCampaignOverlay}
        <LiveCampaignOverlay
          {view}
          {session}
          palette={assets.palette}
          mapBase={assets.mapBase}
          hideAsideReturn={Boolean(pendingUpkeepCity)}
          bind:steppedAside={campaignSteppedAside}
          onpickcity={(req) => {
            pendingUpkeepCity = req;
            campaignSteppedAside = true;
          }}
        />
      {:else if showDecisionOverlay && pendingTop}
        <LiveDecisionOverlay
          {view}
          {session}
          palette={assets.palette}
          mapBase={assets.mapBase}
          decision={pendingTop}
          {visibleSeats}
          bind:steppedAside={decisionSteppedAside}
          onopensite={(siteId) => {
            activeBlueprintSite = siteId;
            soundscape.playFoley("paper-slide");
          }}
        />
      {:else if showFinaleOverlay}
        <TabletopOverlay
          origin="center"
          label="1962 Campaign Annual Review and Retrospective"
          returnLabel="Return to Annual Review"
          bind:steppedAside={finaleSteppedAside}
        >
          <AnnualReviewSpread
            palette={assets.palette}
            live={{
              view,
              onstepaside: () => {
                finaleSteppedAside = true;
                soundscape.playFoley("paper-slide");
              },
              onleave,
            }}
          />
        </TabletopOverlay>
      {/if}

      {#if logOpen}
        <aside class="log-panel" aria-label="Field log" {@attach feedback("FieldLogPanel", () => ({ count: sequencer.recentLines.length }))}>
          <PaperSheet palette={assets.palette} stock="security" elevated tilt={0.25} seed={71}>
            <div class="log-inner">
              <div class="panel-head">
                <strong>FIELD LOG</strong>
                <button type="button" class="close-link" onclick={() => (logOpen = false)}>Close</button>
              </div>
              {#each sequencer.recentLines.slice(0, 6) as line (line.id)}
                <p class="log-line" data-kind={line.kind}>{line.text}</p>
              {:else}
                {#each (game?.recentLog ?? []).slice(-5).toReversed() as entry (entry.seq)}
                  <p class="log-line">
                    {"detail" in entry ? entry.detail : entry.t}
                  </p>
                {:else}
                  <p class="log-line">Operation ready.</p>
                {/each}
              {/each}
            </div>
          </PaperSheet>
        </aside>
      {/if}

      {#if chatOpen && !spectator}
        <aside class="chat-panel" aria-label="Table radio chat" {@attach feedback("TableChat", () => ({ messages: session.chat.length }))}>
          <PaperSheet palette={assets.palette} stock="manila" elevated seed={67}>
            <div class="chat-inner">
              <div class="panel-head">
                <InlineSymbol id="debrief" size="base" />
                <strong>SHORTWAVE</strong>
                <button type="button" class="close-link" onclick={() => (chatOpen = false)}>Close</button>
              </div>
              <div class="chat-messages">
                {#each session.chat.slice(-6) as msg (msg.id)}
                  <p class="chat-line"><b>{msg.name}:</b> {msg.text}</p>
                {:else}
                  <p class="chat-empty">No transmissions yet.</p>
                {/each}
              </div>
              <form class="chat-form" onsubmit={sendChatSubmit}>
                <input
                  class="chat-input"
                  bind:value={chatDraft}
                  maxlength="160"
                  autocomplete="off"
                  placeholder="Transmit to table…"
                  aria-label="Send message to table"
                />
                <button type="submit" class="slip-primary">Send</button>
              </form>
            </div>
          </PaperSheet>
        </aside>
      {/if}
    {/if}

    {#if delivery.length}
      <Delivery {table} pieces={delivery} onfinish={finishDelivery} />
    {:else if !spectator && (activeSetpieceRitual === "morris-tear" || activeSetpieceRitual === "destroy-cia-deck")}
      <DeskDisposal
        {table}
        deck={activeSetpieceRitual === "destroy-cia-deck"}
        oncancel={() => { activeSetpieceRitual = null; }}
        onfinish={() => {
          soundscape.playStinger(activeSetpieceRitual === "morris-tear" ? "morris-takeover" : "sabik-unmask");
          finishRitual();
        }}
      />
    {:else if !spectator && activeSetpieceRitual}
      <TabletopOverlay origin="center" label="Campaign Setpiece Ritual">
        {#if activeSetpieceRitual === "chronic-sticker"}
          <RitualBench
            palette={assets.palette}
            ritual="sticker-press"
            syncedWitness={false}
            live={{
              code: "PEARL LOADING DOCK · PERMANENT",
              title: "Press Chronic Infection Sticker",
              ruleText: "Press the Chronic Infection biohazard sticker onto your shared passport case. You will carry MEDUSA through December.",
              commitLabel: "Press Chronic Infection Sticker",
              seats: visibleSeats,
              oncommit: () => {
                finishRitual();
                soundscape.playFoley("sticker-press");
              },
            }}
          />
        {:else if activeSetpieceRitual === "destroy-box-0005"}
          <RitualBench
            palette={assets.palette}
            ritual="heavy-destroy"
            syncedWitness={false}
            live={{
              code: "CIA BRANCH · SAFE DEPOSIT BOX 0005",
              title: "Destroy Box 0005 Unopened",
              ruleText: "You declined Agent Sabik's offer. Permanently crush Safe Deposit Box 0005 without ever learning what lay inside.",
              commitLabel: "Destroy Box 0005 Unopened",
              seats: visibleSeats,
              oncommit: () => {
                finishRitual();
                soundscape.playFoley("briefcase-blast");
              },
            }}
          />
        {/if}
      </TabletopOverlay>
    {:else if !spectator && activeBlueprintSite && game?.infiltrationSites[activeBlueprintSite] && (!pendingTop || pendingTop.t === "reveal-pearl-tokens")}
      <TabletopOverlay origin="center" label={`Infiltration Blueprint: ${pack.sites[activeBlueprintSite].name}`}>
        <InfiltrationBlueprint
          palette={assets.palette}
          mapBase={assets.mapBase}
          siteId={activeBlueprintSite}
          live={{
            view,
            session,
            onclose: () => {
              activeBlueprintSite = null;
              soundscape.playFoley("paper-slide");
            },
          }}
        />
      </TabletopOverlay>
    {:else if !spectator && openBookletSeat && campaign}
      {@const bookletSeatId = seatByPassport[openBookletSeat]}
      {@const bookletPlayer = bookletSeatId && game ? game.players[bookletSeatId] : null}
      <TabletopOverlay origin="passport" label="Diplomatic Passport Dossier">
        <PassportBooklet
          palette={assets.palette}
          seat={openBookletSeat}
          bind:activeAffiliation={openBookletAff}
          live={{
            passport: campaign.passports[openBookletSeat],
            session,
            tempAlias: bookletPlayer?.tempAlias ?? null,
            canScratch:
              pendingTop?.t === "cover-mitigation" &&
              pendingTop.seat === bookletSeatId &&
              (session.mode === "solo" || view.viewerSeat === bookletSeatId),
            onscratch: () => {
              soundscape.playFoley("foil-scratch");
              session.sendAsActive((player) => ({
                type: "DECIDE",
                player,
                answer: { t: "cover-mitigation", choice: "scratch" },
              }));
            },
            onclose: () => {
              openBookletSeat = null;
            },
          }}
        />
      </TabletopOverlay>
    {:else if !spectator && (vaultOpen || parcel) && campaign}
      <TabletopOverlay origin="box" label="Campaign Game Box and Dossier Doors">
        <PackageVault
          palette={assets.palette}
          live={{
            openedBoxes: campaign.openedBoxes,
            openedDoors: campaign.openedDoors,
            destroyedBox0005: campaign.destroyedBox0005,
            month: campaign.month,
            initialBox: vaultInitialBox,
            present: parcel?.id,
            onplace: game || parcel ? placeContents : undefined,
            onclose: () => {
              vaultOpen = false;
            },
          }}
        />
      </TabletopOverlay>
    {:else if !spectator && foldersOpen && campaign}
      <TabletopOverlay origin="folders" label="Intelligence, Personnel, Field Manual, and Calendar Archive">
        <FoldersArchive
          palette={assets.palette}
          live={{
            campaign,
            initialTab: foldersInitialTab,
            onclose: () => {
              foldersOpen = false;
            },
          }}
        />
      </TabletopOverlay>
    {:else if !spectator && queuedReadings.length > 0}
      <LiveReadingOverlay
        palette={assets.palette}
        readings={queuedReadings}
        {completedRituals}
        bind:steppedAside={readingSteppedAside}
        onack={(upToId) => {
          const isFinal = upToId === queue.at(-1)?.id;
          const latestId = isFinal ? (unseenReadings[unseenReadings.length - 1]?.id ?? upToId) : upToId;
          seenReadingId = Math.max(seenReadingId ?? 0, latestId);
          readingSteppedAside = false;
        }}
        onopenbox={(boxId) => {
          vaultInitialBox = boxId;
          vaultOpen = true;
          soundscape.playFoley("box-lid");
        }}
        onopenritual={(ritual) => {
          activeSetpieceRitual = ritual;
          soundscape.playFoley("paper-slide");
        }}
      />
    {:else if !spectator && pendingTop?.t === "create-aliases" && campaign}
      <TabletopOverlay
        origin="passport"
        label="Passport Forge"
        returnLabel={`Return to Passport Forge (${pendingTop.affiliation.toUpperCase()})`}
        bind:steppedAside={forgeSteppedAside}
      >
        <PassportForge
          palette={assets.palette}
          live={{
            decision: pendingTop,
            session,
            seats: visibleSeats,
            onstepaside: () => {
              forgeSteppedAside = true;
              soundscape.playFoley("paper-slide");
            },
          }}
        />
      </TabletopOverlay>
    {/if}

    {#if session.notice}
      <div class="notice-banner" role="status" aria-live="polite">
        <span>{session.notice.text}</span>
        <button
          type="button"
          class="notice-close"
          aria-label="Dismiss notice"
          onclick={() => session.dismissNotice()}
        >
          ×
        </button>
      </div>
    {/if}
  {/if}
</main>

<style>
  .game-viewport {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: var(--surface-desk-wood-grain);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    container: hud / inline-size;
  }

  .hud-pattern-defs {
    position: absolute;
    width: 0;
    height: 0;
    pointer-events: none;
  }

  .loading-stage {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: var(--surface-desk);
    padding: var(--space-8);
  }

  .loading-card {
    display: grid;
    gap: var(--space-2-5);
    max-width: 28rem;
    padding: var(--space-6) var(--space-7);
    border: 1.5px solid var(--border-strong);
    background: var(--surface-chrome);
    box-shadow: var(--shadow-document);
  }

  .loading-card h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-display);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .kicker {
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.12em;
    color: var(--signal-classified);
  }

  .turnover {
    position: fixed;
    z-index: var(--z-dock);
    bottom: 2vh;
    right: max(16.8vw, 15.75rem);
    width: min(12vw, 21vh);
    aspect-ratio: 5/7;
    pointer-events: none;
    filter: drop-shadow(0.45rem 0.7rem 0.55rem color-mix(in srgb, var(--surface-desk) 52%, transparent));
    transform: rotate(4deg);
    animation:
      reveal 480ms var(--ease-mechanical) both,
      collect 330ms 1510ms var(--ease-mechanical) forwards;
  }
  .turnover.crowded {
    bottom: 22vh;
    right: 5vw;
  }
  .turnover.kept {
    animation: reveal 480ms var(--ease-mechanical) both;
  }
  .turnover img {
    display: block;
    width: 100%;
    border-radius: 0.375rem;
  }
  @keyframes reveal {
    0% {
      transform: perspective(45rem) translate(-9vw, -11vh) rotateY(-96deg) rotateZ(-9deg) scale(0.7);
      opacity: 0;
    }
    28% {
      opacity: 1;
    }
    76% {
      transform: perspective(45rem) translate(0, -2vh) rotateY(7deg) rotateZ(7deg) scale(1.08);
    }
    100% {
      transform: perspective(45rem) rotateZ(4deg);
    }
  }
  @keyframes collect {
    to {
      opacity: 0;
      transform: translate(-14vw, 6vh) scale(0.65);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .turnover,
    .turnover.kept {
      animation: none;
    }
  }

  .corner-slot {
    position: fixed;
    z-index: var(--z-hud);
    left: 0.8vw;
    top: calc(14.5vh + var(--slot) * 20.4vh);
    pointer-events: none;
    transition: top 460ms var(--ease-mechanical);
  }

  .corner-slot.featured {
    top: 78.7vh;
  }

  .turn-controls {
    position: fixed;
    right: 0.7vw;
    bottom: 1.6vh;
    width: 11.1vw;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-1-5);
    pointer-events: auto;
    transform: rotate(-1.4deg);
  }

  .action-tally {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1-5);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 700;
    line-height: 1.1;
    color: var(--ink-paper);
    min-height: 3.7vh;
    text-transform: uppercase;
  }
  .action-tally:has(button) { font-size: var(--font-size-label); }
  .action-tally button {
    font: inherit;
    color: var(--ink-stamp-soviet);
    cursor: pointer;
    padding: var(--space-1);
  }
  .action-tally button:hover, .action-tally button:focus-visible { background: var(--surface-saffron); }

  .turn-controls .turn-btn {
    background: var(--surface-desk);
    color: var(--ink-primary);
    border-color: var(--border-strong);
    box-shadow: 0 0.2rem 0 var(--ink-paper), var(--shadow-lifted);
    padding: var(--space-2) var(--space-0-5);
    font-size: var(--font-size-button);
    font-style: italic;
    line-height: 1.08;
    transition: transform 150ms var(--ease-mechanical), background 150ms;
  }

  .turn-controls .turn-btn.primary {
    grid-column: 1 / -1;
    background: var(--surface-vermilion);
    color: var(--surface-map-margin);
    outline: 1px solid var(--surface-map-margin);
    outline-offset: -0.25rem;
    font-size: var(--font-size-sheet-title);
    padding: var(--space-3) var(--space-2);
    letter-spacing: 0.025em;
  }
  .turn-controls .turn-btn:hover:not(:disabled) {
    transform: translateY(-0.2rem) rotate(1deg);
    background: var(--surface-lagoon);
  }
  .turn-controls .turn-btn:active:not(:disabled) { transform: translateY(0.15rem); }

  .turn-btn {
    padding: var(--space-1) var(--space-2-5);
    border: 1.5px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .turn-btn:hover:not(:disabled) {
    border-color: var(--signal-attention);
  }

  .turn-btn:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .turn-btn.primary {
    border-color: var(--surface-manila);
    background: var(--surface-manila);
    color: var(--ink-paper);
  }

  .targeting-banner {
    position: fixed;
    bottom: 2vh;
    right: 1.2vw;
    width: min(17.4vw, 15rem);
    z-index: var(--z-pick);
    pointer-events: auto;
    display: grid;
    text-align: center;
    gap: var(--space-1);
    transform: rotate(-1.4deg);
    padding: var(--space-1-5) var(--space-3-5);
    border: 1.5px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font: inherit;
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 700;
    line-height: 1.2;
    box-shadow: var(--shadow-lifted);
  }

  .phase-slip {
    position: fixed;
    left: 50%;
    top: 4.6rem;
    transform: translateX(-50%);
    z-index: var(--z-pick);
    width: min(30rem, calc(100vw - 2rem));
  }

  .phase-slip-inner {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3-5) var(--space-4);
    color: var(--ink-paper);
  }

  .slip-kicker {
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  .slip-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    line-height: 1.1;
    color: var(--ink-paper);
  }

  .slip-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .slip-actions-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .slip-primary {
    padding: var(--space-1-5) var(--space-3-5);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .slip-primary:hover {
    background: var(--ink-stamp-allied);
  }

  .log-panel,
  .chat-panel {
    position: fixed;
    top: 4.2rem;
    right: 0.85rem;
    z-index: var(--z-menu);
    width: 21rem;
  }

  .log-inner,
  .chat-inner {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-2-5) var(--space-3-5);
    color: var(--ink-paper);
  }

  .panel-head {
    display: flex;
    align-items: center;
    gap: var(--space-1-5);
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: var(--space-1-5);
  }

  .panel-head strong {
    flex: 1;
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    letter-spacing: 0.08em;
  }

  .close-link {
    border: 0;
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    text-transform: uppercase;
    cursor: pointer;
  }

  .log-line,
  .chat-line {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.32;
  }

  .log-line[data-kind="crisis"] {
    color: var(--signal-espionage-deep);
    font-weight: 700;
  }

  .chat-messages {
    display: grid;
    gap: var(--space-1);
    min-height: 4rem;
  }

  .chat-empty {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }

  .chat-form {
    display: flex;
    gap: var(--space-1-5);
  }

  .chat-input {
    flex: 1;
    padding: var(--space-1-5) var(--space-2);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
  }

  .read-book {
    position: fixed;
    bottom: var(--space-7);
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-ping);
    padding: var(--space-2) var(--space-4);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-button);
    box-shadow: var(--shadow-document);
    cursor: pointer;
  }
  .read-book:hover { color: var(--ink-stamp-soviet) }

  .notice-banner {
    position: fixed;
    left: 50%;
    bottom: 5.8rem;
    transform: translateX(-50%);
    z-index: var(--z-ping);
    display: inline-flex;
    align-items: center;
    gap: var(--space-2-5);
    padding: var(--space-1-5) var(--space-3) var(--space-1-5) var(--space-3-5);
    border: 1.5px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    box-shadow: var(--shadow-lifted);
  }

  .notice-close {
    border: 0;
    background: transparent;
    color: var(--ink-muted);
    font-size: var(--font-size-card-title);
    line-height: 1;
    cursor: pointer;
    padding: 0 var(--space-1);
  }

  .notice-close:hover {
    color: var(--ink-primary);
  }

  .hud-layer {
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }
  .hud-layer.with-orders {
    --hand-span: calc(var(--orders-left) - 21vw);
    --hand-center: calc(var(--orders-left) / 2 + 8.8vw);
  }

  .hud-layer.tucked {
    opacity: 0;
    pointer-events: none;
  }

  .upkeep-map-bar {
    position: fixed;
    top: var(--space-2);
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-pick);
    width: min(44rem, calc(100vw - 24rem));
  }

  .upkeep-map-bar-inner {
    display: flex;
    align-items: center;
    gap: var(--space-2-5);
    padding: var(--space-2) var(--space-3);
    color: var(--ink-paper);
  }

  .upkeep-bar-name {
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--signal-espionage-deep);
    flex-shrink: 0;
  }

  .upkeep-bar-hint {
    flex: 1;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
  }

  .upkeep-bar-back {
    padding: var(--space-1) var(--space-2-5);
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    text-transform: uppercase;
    cursor: pointer;
    flex-shrink: 0;
  }
</style>
