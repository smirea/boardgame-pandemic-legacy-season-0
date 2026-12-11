<script lang="ts">
  import {
    pack,
    type BoxId,
    type CityId,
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
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import FoldersArchive, { type FolderTab } from "#lib/folders/FoldersArchive.svelte";
  import type {
    CardUseOffer,
    HudEra,
    PaintedHandCard,
    SeatDossierStats,
    Season0ActionRow,
  } from "#lib/hud/hudData.ts";
  import {
    buildDirectMapCommands,
    buildLiveActionRows,
    buildLiveCardUses,
  } from "#lib/hud/liveActions.ts";
  import { computeCityCopyPips, liveCardPainter } from "#lib/hud/liveCards.svelte.ts";
  import OperativeActionPanel from "#lib/hud/OperativeActionPanel.svelte";
  import OperativeCorner from "#lib/hud/OperativeCorner.svelte";
  import OperativeHandDock from "#lib/hud/OperativeHandDock.svelte";
  import PackageVault from "#lib/packages/PackageVault.svelte";
  import type { CoverPip } from "#lib/passports/passportData.ts";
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
  import { Table } from "#lib/scene/table.svelte.ts";
  import { LiveCueSequencer } from "#lib/session/cueSequencer.svelte.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { describePhase } from "#lib/session/saves.ts";
  import CityTelemetrySlip from "#lib/stats/CityTelemetrySlip.svelte";
  import TopTelemetryBar from "#lib/stats/TopTelemetryBar.svelte";
  import LiveReadingOverlay from "#lib/story/LiveReadingOverlay.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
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
  let hudHidden = $state(false);
  let chatOpen = $state(false);
  let logOpen = $state(false);
  let actionsOpen = $state(false);
  let vaultOpen = $state(false);
  let vaultInitialBox = $state<BoxId | undefined>(undefined);
  let vaultAllowFalseBottom = $state(false);
  let foldersOpen = $state(false);
  let foldersInitialTab = $state<FolderTab>("intelligence");
  let seenReadingId = $state<number | null>(null);
  let readingSteppedAside = $state(false);
  let actionsBtnEl = $state<HTMLElement | null>(null);
  let viewedPassport = $state<PassportColor | null>(null);
  let pendingUnrecordedCardId = $state<string | null>(null);
  let riskSpotlights = $state.raw<readonly BoardRiskSpotlight[]>([]);
  let hoveredCity = $state<CityId | null>(null);
  let hoveredCityPos = $state<{ x: number; y: number } | null>(null);
  let chatDraft = $state("");

  const table = new Table();
  const sequencer = new LiveCueSequencer();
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
    const unsub = session.onTransition((cues, nextView) => {
      sequencer.ingest(cues, nextView, spectator);
    });
    return () => {
      unsub();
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
      // Campaign switched/reset (e.g. loading another milestone or save).
      seenReadingId = maxId;
    }
  });

  const queuedReadings = $derived.by(() => {
    if (spectator || !campaign || seenReadingId === null) return [];
    return campaign.readings.filter((r) => r.id > seenReadingId!);
  });

  const hasBoxAlert = $derived(
    queuedReadings.some((r) => r.kind === "box" || r.kind === "door") ||
      campaign?.door14State === "pending",
  );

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

  const dockPassport = $derived<PassportColor>(
    viewedPassport && visibleSeats.includes(viewedPassport) ? viewedPassport : activePassport,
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

  const directMapCommands = $derived(
    spectator
      ? new Map()
      : buildDirectMapCommands(view, options, session.activeLocalPlayer, pendingUnrecordedCardId),
  );

  const legalCities = $derived(new Set(directMapCommands.keys()));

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
      out[pColor] = pl.hand.map((entry) => {
        const pips =
          entry.card.kind === "city" ? computeCityCopyPips(view, entry.card.city) : undefined;
        const painted = liveCardPainter.paintPlayerCard(assets!.palette, assets!.mapBase, entry, pips);
        const usesOverride = buildLiveCardUses(painted, options, isAct);
        return { ...painted, usesOverride };
      });
    }
    return out;
  });

  const liveActionRows = $derived(buildLiveActionRows(view, options));

  function liveDossierFor(passport: PassportColor): {
    stats: SeatDossierStats;
    coverTrack: readonly CoverPip[];
    actionTokens: number;
    chronicInfections: number;
    infiltrationLabel: string | null;
    burned: boolean;
    tempAlias: string | null;
    playerName: string;
  } {
    const seatId = seatByPassport[passport];
    const tableSeat = view?.table.seats.find((s) => s.seat === seatId);
    const pl = seatId && game ? game.players[seatId] : null;
    const pData = campaign?.passports[passport];
    const activeAff = pl?.activeAlias ?? "allied";
    const alias = pData?.aliases[activeAff];
    const totalCover = alias?.coverTrackLength ?? 10;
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

    const tempName = pl?.tempAlias
      ? (pack.occupations.find((o) => o.id === pl.tempAlias)?.name ?? pl.tempAlias)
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
      tempAlias: tempName,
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
      table.configurePassports(count, corners, { threatSlot, glide: !spectator });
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
      if (v.phase !== "playing.actions") {
        actionsOpen = false;
        pendingUnrecordedCardId = null;
      }
    });
  });

  function handleCityClick(city: CityId) {
    if (spectator || !view || view.phase === "lobby") return;
    if (table.open) {
      table.closePassport();
      return;
    }
    const direct = directMapCommands.get(city);
    if (direct) {
      pendingUnrecordedCardId = null;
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
    const card = paintedHandsByPassport[dockPassport]?.[idx];
    if (offer.actionKind === "unrecorded" && card?.cardId) {
      pendingUnrecordedCardId = pendingUnrecordedCardId === card.cardId ? null : card.cardId;
      soundscape.playFoley("radio-click");
      return;
    }
    if (offer.command) {
      pendingUnrecordedCardId = null;
      session.send(offer.command);
    }
  }

  function handleActionRow(row: Season0ActionRow) {
    if (spectator || !row.legal || !row.command) return;
    actionsOpen = false;
    session.send(row.command);
  }

  function onWindowKeydown(event: KeyboardEvent) {
    if (spectator || !view || view.phase === "lobby") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if ((event.key === "z" || event.key === "Z") && view.canUndo) {
      event.preventDefault();
      soundscape.playFoley("ui-undo");
      session.sendAsActive((player) => ({ type: "UNDO", player }));
    } else if ((event.key === "a" || event.key === "A") && view.phase === "playing.actions") {
      event.preventDefault();
      actionsOpen = !actionsOpen;
    } else if (event.key === "Escape") {
      if (pendingUnrecordedCardId) pendingUnrecordedCardId = null;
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

  const activeSeatEntry = $derived.by(() => {
    if (!view || !game) return null;
    return view.table.seats.find((s) => s.seat === game.active) ?? null;
  });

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
        vaultAllowFalseBottom = false;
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
        viewedPassport = seat === activePassport ? null : seat;
        soundscape.playFoley("radio-click");
      }}
      onpassportclick={(seat, _aff, stackIndex) => {
        table.togglePassport(seat, stackIndex);
        soundscape.playFoley("paper-slide");
      }}
      ondeckclick={() => {
        if (!spectator && view.phase === "playing.draw") {
          session.sendAsActive((player) => ({ type: "DRAW_PLAYER_CARDS", player }));
        }
      }}
    />

    {#if view.phase === "lobby"}
      <TableLobby {session} palette={assets.palette} {spectator} {onleave} />
    {:else if !hudHidden}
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
              vaultAllowFalseBottom = false;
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
        onclearhud={() => (hudHidden = true)}
        {onleave}
      />

      <!-- Non-blocking City Telemetry Hover Slip -->
      <CityTelemetrySlip
        {view}
        palette={assets.palette}
        city={table.open ? null : hoveredCity}
        pos={hoveredCityPos}
        actionHint={hoveredHint}
      />

      <!-- Four live Season 2-adapted Operative Corners -->
      {#if game}
        {#each cornersOrder as place (place)}
          {@const pColor = seatAtCorner.get(place)}
          {#if pColor}
            {@const dossier = liveDossierFor(pColor)}
            <div
              class="corner-slot {place}"
              class:with-controls={place === "br" && !spectator}
            >
              <OperativeCorner
                palette={assets.palette}
                seat={pColor}
                identity={agentRoster[pColor]}
                {place}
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
                  viewedPassport = pColor === activePassport ? null : pColor;
                  soundscape.playFoley("radio-click");
                }}
                onopenpassport={() => {
                  table.togglePassport(pColor);
                  soundscape.playFoley("paper-slide");
                }}
              />

              {#if place === "br" && !spectator && (session.mode === "solo" || view.viewerSeat === game.active)}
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
                  {#if view.phase === "playing.actions" && !pendingTop}
                    <button
                      bind:this={actionsBtnEl}
                      type="button"
                      class="turn-btn"
                      aria-expanded={actionsOpen}
                      onclick={() => (actionsOpen = !actionsOpen)}
                      data-testid="hud-actions-btn"
                    >
                      Actions
                    </button>
                    <button
                      type="button"
                      class="turn-btn"
                      disabled={!view.canUndo}
                      onclick={() => {
                        soundscape.playFoley("ui-undo");
                        session.sendAsActive((player) => ({ type: "UNDO", player }));
                      }}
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
                      onclick={() => {
                        soundscape.playFoley("card-deal");
                        session.sendAsActive((player) => ({ type: "DRAW_PLAYER_CARDS", player }));
                      }}
                    >
                      Draw 2 Cards
                    </button>
                  {:else if view.phase === "playing.threat" && !pendingTop}
                    <button
                      type="button"
                      class="turn-btn primary"
                      data-testid="draw-threat"
                      onclick={() => {
                        soundscape.playFoley("card-flip");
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

        <!-- Bottom-center fanned hand dock with real cards & copy pips -->
        {#if !spectator}
          <OperativeHandDock
            seat={dockPassport}
            surname={dockIdentity.surname}
            activeSeat={activePassport}
            activeSurname={activeIdentity.surname}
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

        {#if actionsOpen && !spectator}
          <OperativeActionPanel
            palette={assets.palette}
            anchor={() => actionsBtnEl}
            surname={activeIdentity.surname}
            locationName={pack.cityById[table.at[activePassport]]?.name ?? ""}
            actions={liveActionRows}
            actionsLeft={game.actionsLeft}
            onchoose={handleActionRow}
            onclose={() => (actionsOpen = false)}
          />
        {/if}
      {/if}

      {#if pendingUnrecordedCardId && !spectator}
        <div class="targeting-banner" role="status">
          <span>Unrecorded Flight armed — click any city on the map to fly there.</span>
          <button type="button" class="turn-btn" onclick={() => (pendingUnrecordedCardId = null)}>
            Cancel
          </button>
        </div>
      {/if}

      <!-- Setup / Decision / Postgame / Upkeep live prompt slip (upgraded to full physical rituals in M3–M5) -->
      {#if !spectator && !vaultOpen && !foldersOpen && (queuedReadings.length === 0 || readingSteppedAside) && (pendingTop || view.phase.startsWith("setup") || view.phase === "over" || view.phase === "upkeep")}
        <section
          class="phase-slip"
          aria-label="Current operation step"
          {@attach feedback("PhaseSlip", () => ({
            phase: view.phase,
            pending: pendingTop?.t ?? null,
          }))}
        >
          <PaperSheet palette={assets.palette} stock="security" elevated tilt={0.25} seed={53}>
            <div class="phase-slip-inner">
              {#if pendingTop?.t === "pick-temp-alias"}
                <span class="slip-kicker">TEMPORARY COVER · {pendingTop.seat.toUpperCase()}</span>
                <h2 class="slip-title">Choose Temporary Alias</h2>
                <div class="slip-actions-wrap">
                  {#each options.filter((o) => o.command.type === "DECIDE" && o.command.answer.t === "pick-temp-alias") as opt (opt.key)}
                    <button
                      type="button"
                      class="slip-primary"
                      onclick={() => {
                        soundscape.playFoley("stamp-thump");
                        session.send(opt.command);
                      }}
                    >
                      {opt.label}
                    </button>
                  {/each}
                </div>
              {:else if pendingTop}
                <span class="slip-kicker">{pendingTop.t.toUpperCase()}</span>
                <h2 class="slip-title">Resolve Pending Decision</h2>
                <div class="slip-actions-wrap">
                  {#each options.filter((o) => o.category === "decision") as opt (opt.key)}
                    <button
                      type="button"
                      class="slip-primary"
                      onclick={() => {
                        soundscape.playFoley("stamp-thump");
                        session.send(opt.command);
                      }}
                    >
                      {opt.label}
                    </button>
                  {/each}
                </div>
              {:else if view.phase === "setup.threat"}
                <span class="slip-kicker">OPENING THREAT DEPLOYMENT</span>
                <h2 class="slip-title">Reveal Threat Cards ({game?.openingThreatsLeft ?? 0} left)</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="flip-opening-threat"
                    onclick={() => {
                      soundscape.playFoley("card-flip");
                      session.sendAsActive((player) => ({ type: "FLIP_OPENING_THREAT", player }));
                    }}
                  >
                    Flip Threat Card
                  </button>
                </div>
              {:else if view.phase === "setup.events"}
                {@const pickOpts = options.filter((o) => o.command.type === "PICK_EVENTS")}
                {@const confirmOpt = options.find((o) => o.command.type === "CONFIRM_EVENTS")}
                <span class="slip-kicker">BRIEFING PREPARATION · FUNDING {campaign?.funding ?? 0}</span>
                <h2 class="slip-title">Select & Confirm Operations Events</h2>
                <div class="slip-actions-wrap">
                  {#each pickOpts as opt (opt.key)}
                    <button
                      type="button"
                      class="slip-primary"
                      onclick={() => {
                        soundscape.playFoley("card-deal");
                        session.send(opt.command);
                      }}
                    >
                      {opt.label}
                    </button>
                  {/each}
                  {#if confirmOpt}
                    <button
                      type="button"
                      class="slip-primary"
                      data-testid="confirm-events"
                      onclick={() => {
                        soundscape.playFoley("deck-shuffle");
                        session.send(confirmOpt.command);
                      }}
                    >
                      Shuffle Player Deck
                    </button>
                  {/if}
                </div>
              {:else if view.phase === "setup.aliases"}
                <span class="slip-kicker">COVER IDENTITY SELECTION</span>
                <h2 class="slip-title">Choose Starting Alias</h2>
                <div class="slip-actions-wrap">
                  {#each options.filter((o) => o.command.type === "CHOOSE_ALIAS") as opt (opt.key)}
                    <button
                      type="button"
                      class="slip-primary"
                      onclick={() => {
                        soundscape.playFoley("stamp-thump");
                        session.send(opt.command);
                      }}
                    >
                      {opt.label}
                    </button>
                  {/each}
                </div>
              {:else if view.phase === "over"}
                <span class="slip-kicker">OPERATION COMPLETE</span>
                <h2 class="slip-title">{game?.outcome?.evaluation ?? "Mission Debrief"}</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="continue-postgame"
                    onclick={() => {
                      soundscape.playFoley("folder-tuck");
                      session.sendAsActive((player) => ({ type: "CONTINUE", player }));
                    }}
                  >
                    Proceed to Debrief
                  </button>
                </div>
              {:else if view.phase === "upkeep"}
                <span class="slip-kicker">SPEND BUDGET · FUNDING {campaign?.funding ?? 0}</span>
                <h2 class="slip-title">Between-Months Upkeep</h2>
                <div class="slip-actions">
                  <button
                    type="button"
                    class="slip-primary"
                    data-testid="finish-upkeep"
                    onclick={() => {
                      soundscape.playFoley("stamp-thump");
                      session.sendAsActive((player) => ({ type: "FINISH_UPKEEP", player }));
                    }}
                  >
                    Finish Upkeep
                  </button>
                </div>
              {:else}
                <span class="slip-kicker">{view.phase.toUpperCase()}</span>
                <h2 class="slip-title">{activeSeatEntry?.name ?? describePhase(view)}</h2>
              {/if}
            </div>
          </PaperSheet>
        </section>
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
                <InlineSymbol id="debrief" size="0.95rem" />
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
    {:else}
      <button type="button" class="restore-hud" onclick={() => (hudHidden = false)}>
        Restore HUD
      </button>
    {/if}

    {#if !spectator && vaultOpen && campaign}
      <div class="tabletop-overlay-shell" role="dialog" aria-modal="true" aria-label="Campaign Game Box and Dossier Doors">
        <PackageVault
          palette={assets.palette}
          live={{
            openedBoxes: campaign.openedBoxes,
            openedDoors: campaign.openedDoors,
            destroyedBox0005: campaign.destroyedBox0005,
            month: campaign.month,
            initialBox: vaultInitialBox,
            allowFalseBottomTear: vaultAllowFalseBottom,
            onclose: () => {
              vaultOpen = false;
              vaultAllowFalseBottom = false;
            },
          }}
        />
      </div>
    {:else if !spectator && foldersOpen && campaign}
      <div class="tabletop-overlay-shell" role="dialog" aria-modal="true" aria-label="Intelligence, Personnel, Field Manual, and Calendar Archive">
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
      </div>
    {:else if !spectator && queuedReadings.length > 0}
      <LiveReadingOverlay
        palette={assets.palette}
        readings={queuedReadings}
        bind:steppedAside={readingSteppedAside}
        onack={(upToId) => {
          seenReadingId = Math.max(seenReadingId ?? 0, upToId);
          readingSteppedAside = false;
        }}
        onopenbox={(boxId) => {
          vaultInitialBox = boxId;
          vaultAllowFalseBottom = boxId === "0003";
          vaultOpen = true;
          soundscape.playFoley("box-lid");
        }}
      />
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
    padding: 2rem;
  }

  .loading-card {
    display: grid;
    gap: 0.6rem;
    max-width: 28rem;
    padding: 1.5rem 1.8rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-chrome);
    box-shadow: var(--shadow-document);
  }

  .loading-card h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 2rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .kicker {
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: var(--signal-classified);
  }

  .corner-slot {
    position: fixed;
    z-index: var(--z-hud);
    pointer-events: none;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .corner-slot.tl {
    top: 0.42rem;
    left: 0.5rem;
    align-items: flex-start;
  }

  .corner-slot.tr {
    top: 0.42rem;
    right: 0.5rem;
    align-items: flex-end;
  }

  .corner-slot.bl {
    bottom: 0.42rem;
    left: 0.5rem;
    align-items: flex-start;
  }

  .corner-slot.br {
    bottom: 0.42rem;
    right: 0.5rem;
    align-items: flex-end;
  }

  .turn-controls {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
  }

  .turn-btn {
    padding: 0.3rem 0.64rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.84rem;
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
    top: 4.1rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-pick);
    display: inline-flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.42rem 0.85rem;
    border: 1.5px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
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
    gap: 0.5rem;
    padding: 0.85rem 1.05rem;
    color: var(--ink-paper);
  }

  .slip-kicker {
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  .slip-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.24rem;
    font-weight: 800;
    line-height: 1.1;
    color: var(--ink-paper);
  }

  .slip-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .slip-actions-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .slip-primary {
    padding: 0.42rem 0.88rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.86rem;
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
    gap: 0.45rem;
    padding: 0.68rem 0.82rem;
    color: var(--ink-paper);
  }

  .panel-head {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: 0.34rem;
  }

  .panel-head strong {
    flex: 1;
    font-family: var(--font-display);
    font-size: 0.88rem;
    letter-spacing: 0.08em;
  }

  .close-link {
    border: 0;
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    text-transform: uppercase;
    cursor: pointer;
  }

  .log-line,
  .chat-line {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.32;
  }

  .log-line[data-kind="crisis"] {
    color: var(--signal-espionage-deep);
    font-weight: 700;
  }

  .chat-messages {
    display: grid;
    gap: 0.26rem;
    min-height: 4rem;
  }

  .chat-empty {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    color: var(--ink-paper-muted);
  }

  .chat-form {
    display: flex;
    gap: 0.35rem;
  }

  .chat-input {
    flex: 1;
    padding: 0.32rem 0.5rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-ui);
    font-size: 0.86rem;
  }

  .restore-hud {
    position: fixed;
    top: 0.5rem;
    right: 0.75rem;
    z-index: var(--z-bar);
    padding: 0.36rem 0.78rem;
    border: 1.5px solid var(--surface-manila);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .notice-banner {
    position: fixed;
    left: 50%;
    bottom: 5.8rem;
    transform: translateX(-50%);
    z-index: var(--z-ping);
    display: inline-flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.42rem 0.7rem 0.42rem 0.9rem;
    border: 1.5px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    box-shadow: var(--shadow-lifted);
  }

  .notice-close {
    border: 0;
    background: transparent;
    color: var(--ink-muted);
    font-size: 1.15rem;
    line-height: 1;
    cursor: pointer;
    padding: 0 0.2rem;
  }

  .notice-close:hover {
    color: var(--ink-primary);
  }

  .tabletop-overlay-shell {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.75rem 1rem;
    background: color-mix(in srgb, var(--surface-desk) 64%, transparent);
    overflow: hidden;
  }

  .tabletop-overlay-shell > :global(*) {
    width: 100%;
    max-width: 74rem;
    max-height: 100%;
  }
</style>
