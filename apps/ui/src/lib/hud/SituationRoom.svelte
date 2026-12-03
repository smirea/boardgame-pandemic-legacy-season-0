<script lang="ts">
  import { onDestroy } from "svelte";
  import { pack } from "@repo/game";
  import type {
    BoxId,
    CityId,
    DoorId,
    InfiltrationSiteId,
    OptionItem,
    PassportColor,
    SeatId,
    ThreatCard as ThreatCardModel,
  } from "@repo/game";
  import type { DrawingLayer, MapPingView } from "@stefan.inc/boardgame-engine";
  import { createTabletopKeyHandler, isModalOpen, isTyping } from "@stefan.inc/boardgame-engine/browser";
  import type { UiPingView } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import {
    Announcements,
    MapTools,
    Scrim,
    UiPings,
    pingable,
    useCovers,
  } from "@stefan.inc/boardgame-engine/svelte";
  import { AudioMenu, GameAudio, audioSettings, playFoley, playStinger } from "#lib/audio/index.ts";
  import WorldBoard from "#lib/board/WorldBoard.svelte";
  import AgentPortrait from "#lib/cards/AgentPortrait.svelte";
  import ObjectiveCard from "#lib/cards/ObjectiveCard.svelte";
  import PlayerCard from "#lib/cards/PlayerCard.svelte";
  import ScanPeek from "#lib/cards/ScanPeek.svelte";
  import SymbolIcon from "#lib/cards/SymbolIcon.svelte";
  import ThreatCard from "#lib/cards/ThreatCard.svelte";
  import type { BarkTrigger, RadioBark, SpeakerId } from "#lib/contracts.ts";
  import { AFFILIATION_TOKENS, SEAT_TOKENS, cssVar } from "#lib/design/tokens.ts";
  import { presentFeedback } from "#lib/feedback.ts";
  import BlueprintView from "#lib/infiltration/BlueprintView.svelte";
  import CoverScratchRitual from "#lib/rituals/CoverScratchRitual.svelte";
  import DossierDoorRitual from "#lib/rituals/DossierDoorRitual.svelte";
  import GameBoxRitual from "#lib/rituals/GameBoxRitual.svelte";
  import { originals } from "#lib/scans.svelte.ts";
  import { hoverTip } from "#lib/session/hover.svelte";
  import type { TableSession } from "#lib/session/session.svelte";
  import {
    RadioLine,
    StoryArchive,
    StoryStage,
    pickBark,
    sceneForReading,
    voicePlayer,
  } from "#lib/story/index.ts";
  import DecisionOverlay from "./DecisionOverlay.svelte";
  import FoldersModal from "./FoldersModal.svelte";
  import Hotkeys from "./Hotkeys.svelte";
  import HoverDossier from "./HoverDossier.svelte";
  import PassportModal from "./PassportModal.svelte";
  import ReadingOverlay from "./ReadingOverlay.svelte";
  import UpkeepDesk from "./UpkeepDesk.svelte";

  type Props = {
    session: TableSession;
  };

  let { session }: Props = $props();

  const gameAudio = new GameAudio();

  let boardRef = $state<WorldBoard>();
  let selectedCity = $state<CityId | null>(null);
  let selectedCardId = $state<string | null>(null);
  let stickyPen = $state(false);
  let openHotkeys = $state(false);
  let openPassport = $state<PassportColor | null>(null);
  let openFolderTab = $state<"intel" | "personnel" | "rules" | "readings" | null>(null);
  let openStoryArchive = $state(false);
  let openInfiltrationSite = $state<InfiltrationSiteId | null>(null);
  let openDiscardModal = $state<"player" | "threat" | null>(null);
  let showPlayerDeckOdds = $state(false);
  let openGameBox = $state(false);
  let highlightBox = $state<BoxId | null>(null);
  let pendingDoorRitual = $state<{ door: DoorId; title: string; body: string } | null>(null);
  let pendingCoverRitual = $state<{
    aliasName: string;
    source: string;
    pipsRemainingBefore: number;
    result: string;
  } | null>(null);
  let activeBark = $state<RadioBark | null>(null);
  let recentBarkIds: string[] = [];
  let storySpeaker = $state<SpeakerId | null>(null);
  let dramaticSilence = $state(false);
  let scanPeek = $state<{ refId: string; label: string } | null>(null);
  let showActionDrawer = $state(false);
  let revealedThreat = $state<{ card: ThreatCardModel; effect: string } | null>(null);
  let threatTimer: ReturnType<typeof setTimeout> | null = null;
  let barkTimer: ReturnType<typeof setTimeout> | null = null;

  const view = $derived(session.view);
  const campaign = $derived(view.campaign);
  const game = $derived(view.game);
  const phase = $derived(view.phase);
  const options = $derived(session.options);
  const currentReading = $derived(session.readingQueue[0] ?? null);
  const currentStoryScene = $derived(currentReading ? sceneForReading(currentReading.ref) : null);

  function triggerBark(trigger: BarkTrigger, month: number, branch: "cia" | "sabik") {
    if (currentStoryScene) return;
    const bark = pickBark(trigger, { month, branch }, recentBarkIds);
    if (!bark) return;
    recentBarkIds = [bark.id, ...recentBarkIds].slice(0, 8);
    activeBark = bark;
    if (barkTimer) clearTimeout(barkTimer);
    voicePlayer.play(bark.id, {
      onEnd: () => {
        barkTimer = setTimeout(() => {
          if (activeBark?.id === bark.id) activeBark = null;
        }, 1200);
      },
    });
    barkTimer = setTimeout(() => {
      if (activeBark?.id === bark.id) activeBark = null;
    }, 9500);
  }

  // Sync audio mixer settings with Gemini voice player and music voice-ducking
  $effect(() => {
    voicePlayer.muted = audioSettings.muted;
    voicePlayer.volume = Math.max(0, Math.min(1, audioSettings.master * audioSettings.voice));
  });

  $effect(() => {
    const offDuck = voicePlayer.onDuckingChange((active) => {
      gameAudio.setVoiceDucking(active);
    });
    return () => offDuck();
  });

  // Drive the 5-stem 1962 film score live from board state & active story speaker
  $effect(() => {
    gameAudio.observe(view, phase, [], false, {
      storySpeaker: currentStoryScene ? storySpeaker : null,
      dramaticSilence: currentStoryScene ? dramaticSilence : false,
    });
  });

  const covers = useCovers();
  $effect(() => {
    if (!covers || !showPlayerDeckOdds) return;
    return covers.add(() => {
      showPlayerDeckOdds = false;
    });
  });

  $effect(() => {
    if (!covers || !showActionDrawer) return;
    return covers.add(() => {
      showActionDrawer = false;
    });
  });

  onDestroy(() => {
    if (threatTimer) clearTimeout(threatTimer);
    if (barkTimer) clearTimeout(barkTimer);
    voicePlayer.stop();
    gameAudio.stop();
  });

  // React to live engine cues for foley, stingers, threat reveals, rituals, and reactive radio barks
  $effect(() => {
    const off = session.onCues((cues, nextView, live) => {
      gameAudio.observe(nextView, nextView.phase, cues, live, {
        storySpeaker: currentStoryScene ? storySpeaker : null,
        dramaticSilence: currentStoryScene ? dramaticSilence : false,
      });
      if (!live) return;

      for (const cue of cues) {
        if (cue.cue === "threat-drawn" && nextView.game) {
          const matching =
            [...nextView.game.threatDiscard].reverse().find((c) => c.city === cue.city) ?? {
              id: `reveal-${cue.city}-${Date.now()}`,
              kind: "city" as const,
              city: cue.city,
            };
          revealedThreat = { card: matching, effect: cue.effect };
          if (threatTimer) clearTimeout(threatTimer);
          threatTimer = setTimeout(() => {
            revealedThreat = null;
          }, 3400);
        } else if (cue.cue === "box-opened") {
          highlightBox = cue.box;
          openGameBox = true;
        } else if (cue.cue === "door-opened") {
          const items = pack.doorArchive[cue.door] ?? [];
          pendingDoorRitual = {
            door: cue.door,
            title: `Dossier Door ${cue.door} Unlocked`,
            body:
              items.length > 0
                ? `Unlocked ${items.length} dossier component${items.length === 1 ? "" : "s"} from Door ${cue.door}.`
                : `Door ${cue.door} peeled open and filed into campaign records.`,
          };
        } else if (cue.cue === "cover-scratch" && nextView.game) {
          const ps = nextView.game.players[cue.seat];
          const pColor = ps?.passport;
          const aff = ps?.activeAlias;
          const alias = pColor && aff ? nextView.campaign.passports[pColor].aliases[aff] : null;
          const pipsLeft = alias ? alias.coverTrackLength - alias.coverScratched : 1;
          pendingCoverRitual = {
            aliasName: alias?.name || cue.seat.toUpperCase(),
            source: cue.source,
            pipsRemainingBefore: pipsLeft + 1,
            result: cue.result,
          };
          if (pipsLeft <= 2) {
            triggerBark("cover-low", nextView.campaign.month, nextView.campaign.branch);
          }
        } else if (cue.cue === "incident") {
          triggerBark("incident", nextView.campaign.month, nextView.campaign.branch);
        } else if (cue.cue === "outbreak") {
          triggerBark("outbreak", nextView.campaign.month, nextView.campaign.branch);
        } else if (cue.cue === "escalation") {
          triggerBark("escalation", nextView.campaign.month, nextView.campaign.branch);
        } else if (cue.cue === "alias-burned") {
          triggerBark("alias-burned", nextView.campaign.month, nextView.campaign.branch);
        } else if (cue.cue === "satellite" && cue.action === "launched") {
          triggerBark("satellite", nextView.campaign.month, nextView.campaign.branch);
        } else if (cue.cue === "infiltration-step") {
          triggerBark("infiltration-enter", nextView.campaign.month, nextView.campaign.branch);
        } else if (cue.cue === "objective-resolved" && cue.status === "completed") {
          triggerBark("objective-complete", nextView.campaign.month, nextView.campaign.branch);
        } else if (cue.cue === "game-ended" && nextView.game?.outcome) {
          const won = nextView.game.outcome.evaluation === "SUCCEEDING" || nextView.game.outcome.evaluation === "ADEQUATE";
          triggerBark(won ? "month-win" : "month-loss", nextView.campaign.month, nextView.campaign.branch);
        }
      }
    });
    return () => off();
  });

  const seatColors = $derived.by(() => {
    const out = {} as Record<SeatId, PassportColor>;
    for (const s of view.table.seats) {
      out[s.seat] = session.seatColor(s.seat);
    }
    return out;
  });

  const activeSeatId = $derived<SeatId>(view.viewerSeat ?? game?.active ?? "seat-1");
  const activeSeatState = $derived(game ? game.players[activeSeatId] : null);
  const activeSeatColor = $derived<PassportColor>(seatColors[activeSeatId] ?? "black");

  const viewerName = $derived(
    view.table.seats.find((s) => s.seat === activeSeatId)?.name ?? activeSeatId.toUpperCase(),
  );

  function resolveTokenColor(token: `--${string}`): string {
    if (typeof document === "undefined") return "currentColor";
    return getComputedStyle(document.documentElement).getPropertyValue(token).trim() || "currentColor";
  }

  const activeSeatHex = $derived.by(() => {
    const token =
      activeSeatColor === "black"
        ? (SEAT_TOKENS.black.rimToken ?? SEAT_TOKENS.black.colorToken)
        : SEAT_TOKENS[activeSeatColor].colorToken;
    return resolveTokenColor(token);
  });

  const mapTools = new MapTools({
    sink: () => ({
      selfId: "table",
      get drawings() {
        return session.sketch.drawings;
      },
      pointer: () => {},
      stroke: (id, point) => session.sketch.stroke(id, point),
      redraw: (owner, strokes) => session.sketch.redraw(owner, strokes),
      clearMyDrawings: () => session.sketch.clearMine(),
      ping: (point) => {
        playFoley("radar-ping", 0.65);
        session.sketch.ping(point);
      },
      pingUi: (targets) => {
        playFoley("radar-ping", 0.65);
        session.sketch.pingUi(targets);
      },
    }),
    enabled: () => true,
    pointerToBoard: (client) => boardRef?.pointerToBoard(client) ?? null,
    penStep: 4,
    minEraseFragment: 6,
  });

  function toggleStickyPen() {
    if (stickyPen) {
      stickyPen = false;
      mapTools.releasePen();
    } else {
      stickyPen = true;
      mapTools.holdPen();
    }
  }

  function toggleEraserTool() {
    if (!mapTools.hasDrawings) {
      session.announcements.toast("No map drawings to erase", "info", 2000);
      return;
    }
    stickyPen = false;
    mapTools.releasePen();
    mapTools.toggleEraser();
  }

  function cancelActiveToolsOrSelection(): boolean {
    if (stickyPen) {
      stickyPen = false;
      mapTools.releasePen();
      return true;
    }
    if (mapTools.dropEraser()) return true;
    if (selectedCity) {
      selectedCity = null;
      return true;
    }
    if (selectedCardId) {
      selectedCardId = null;
      return true;
    }
    return false;
  }

  const drawingLayers = $derived<DrawingLayer[]>(
    Object.entries(session.sketch.drawings)
      .filter(([, strokes]) => strokes.length > 0)
      .map(([id, strokes]) => ({
        id,
        color: activeSeatHex,
        strokes,
      })),
  );

  const mapPingViews = $derived<MapPingView[]>(
    session.sketch.pings.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      color: activeSeatHex,
      name: viewerName,
      createdAt: p.createdAt,
      duration: p.duration,
    })),
  );

  const uiPingViews = $derived<UiPingView[]>(
    session.sketch.uiPings.map((p) => ({
      id: p.id,
      targets: p.targets,
      color: activeSeatHex,
      name: viewerName,
      createdAt: p.createdAt,
      duration: p.duration,
    })),
  );

  const tabletopKeys = createTabletopKeyHandler({
    tools: {
      get hasDrawings() {
        return mapTools.hasDrawings;
      },
      holdPen: () => mapTools.holdPen(),
      releasePen: () => {
        if (!stickyPen) mapTools.releasePen();
      },
      toggleEraser: () => {
        stickyPen = false;
        mapTools.releasePen();
        mapTools.toggleEraser();
      },
      pingTarget: () => mapTools.pingTarget(),
      ping: (hit) => mapTools.ping(hit),
      letGo: () => {
        stickyPen = false;
        mapTools.letGo();
      },
    },
    escapes: [
      () => {
        if (openHotkeys) {
          openHotkeys = false;
          return true;
        }
        return false;
      },
      () => {
        if (stickyPen) {
          stickyPen = false;
          mapTools.releasePen();
          return true;
        }
        return mapTools.dropEraser();
      },
    ],
    onCancel: () => {
      selectedCity = null;
      selectedCardId = null;
    },
    onToggleHotkeys: () => {
      openHotkeys = !openHotkeys;
    },
    onFitMap: () => {
      boardRef?.resetView();
    },
    onUndo: () => {
      if (session.undoDepth === 0) return false;
      return session.undo();
    },
    onAdvance: () => {
      const primary = primaryPhaseOptions[0];
      if (!primary) return false;
      if (phase === "playing.actions" && game && game.actionsLeft > 0) {
        session.announcements.toast(
          `${game.actionsLeft} action${game.actionsLeft === 1 ? "" : "s"} left. Click End Actions to finish early.`,
          "info",
          2600,
        );
        return true;
      }
      executeOption(primary);
      return true;
    },
    onKey: (event) => {
      const key = event.key.toLowerCase();
      if (key === "m") {
        audioSettings.muted = !audioSettings.muted;
        session.announcements.toast(audioSettings.muted ? "Table audio muted" : "Table audio unmuted", "info", 1800);
        return true;
      }
      if (key >= "1" && key <= "4") {
        const idx = Number(key) - 1;
        const target = view.table.seats[idx];
        if (target) {
          session.setViewer(target.player);
          return true;
        }
      }
      return false;
    },
  });

  const PAN_KEYS = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
  const heldPanKeys = new Set<string>();
  let panRaf: number | null = null;
  let lastPanTime = 0;

  function stepPan(now: number) {
    if (heldPanKeys.size === 0 || isModalOpen()) {
      heldPanKeys.clear();
      panRaf = null;
      return;
    }
    const dt = lastPanTime ? Math.min(0.05, (now - lastPanTime) / 1000) : 0.016;
    lastPanTime = now;
    const speed = 560;
    let dx = 0;
    let dy = 0;
    if (heldPanKeys.has("a") || heldPanKeys.has("arrowleft")) dx += speed * dt;
    if (heldPanKeys.has("d") || heldPanKeys.has("arrowright")) dx -= speed * dt;
    if (heldPanKeys.has("w") || heldPanKeys.has("arrowup")) dy += speed * dt;
    if (heldPanKeys.has("s") || heldPanKeys.has("arrowdown")) dy -= speed * dt;
    if (dx !== 0 || dy !== 0) boardRef?.panBy(dx, dy);
    panRaf = requestAnimationFrame(stepPan);
  }

  function stopPanLoop() {
    heldPanKeys.clear();
    if (panRaf !== null) {
      cancelAnimationFrame(panRaf);
      panRaf = null;
    }
  }

  function onTableKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented) return;
    tabletopKeys.onkeydown(event);
    if (event.defaultPrevented || isTyping(event) || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (PAN_KEYS.has(key) && !isModalOpen()) {
      event.preventDefault();
      heldPanKeys.add(key);
      if (panRaf === null) {
        lastPanTime = performance.now();
        panRaf = requestAnimationFrame(stepPan);
      }
    }
  }

  function onTableKeyup(event: KeyboardEvent) {
    tabletopKeys.onkeyup(event);
    const key = event.key.toLowerCase();
    if (heldPanKeys.delete(key) && heldPanKeys.size === 0) {
      stopPanLoop();
    }
  }

  function onTableBlur() {
    tabletopKeys.onblur();
    stopPanLoop();
  }

  onDestroy(() => {
    stopPanLoop();
  });

  function targetCityOfOption(opt: OptionItem): CityId | null {
    const cmd = opt.command;
    if (cmd.type === "ACTION") {
      const a = cmd.action;
      if ("to" in a && typeof a.to === "string" && a.to in pack.cityById) return a.to as CityId;
      if ("city" in a && typeof a.city === "string" && a.city in pack.cityById) return a.city as CityId;
      if ("neighbor" in a && typeof a.neighbor === "string" && a.neighbor in pack.cityById) return a.neighbor as CityId;
      if (a.a === "commercial-flight" && game) {
        const card = game.players[activeSeatId]?.hand.find((c) => c.id === a.card)?.card;
        if (card?.kind === "city") return card.city;
      }
      if (
        (a.a === "neutralize-agent" ||
          a.a === "treat" ||
          a.a === "build-safehouse" ||
          a.a === "assemble-team" ||
          a.a === "acquire-targets" ||
          a.a === "disrupt-trial" ||
          a.a === "get-treatment" ||
          a.a === "disable-satellite" ||
          a.a === "enter-infiltration") &&
        activeSeatState
      ) {
        return activeSeatState.location;
      }
    }
    return null;
  }

  const highlightedCities = $derived.by(() => {
    const set = new Set<CityId>();
    for (const opt of options) {
      if (selectedCardId && opt.command.type === "ACTION") {
        if (!JSON.stringify(opt.command.action).includes(selectedCardId)) continue;
      }
      const c = targetCityOfOption(opt);
      if (c) set.add(c);
    }
    return set;
  });

  const cityActions = $derived.by(() => {
    if (!selectedCity) return [];
    return options.filter((opt) => {
      if (selectedCardId && opt.command.type === "ACTION") {
        if (!JSON.stringify(opt.command.action).includes(selectedCardId)) return false;
      }
      return targetCityOfOption(opt) === selectedCity;
    });
  });

  const primaryPhaseOptions = $derived(
    options.filter((o) => o.category === "setup" || o.category === "turn"),
  );
  const actionOptions = $derived(options.filter((o) => o.category === "action"));
  const eventOptions = $derived(options.filter((o) => o.category === "event"));

  const quickActionOptions = $derived.by(() => {
    const priority = new Set([
      "neutralize-agent",
      "treat",
      "build-safehouse",
      "assemble-team",
      "acquire-targets",
      "disrupt-trial",
      "identify-target-city",
      "disable-satellite",
      "get-treatment",
      "enter-infiltration",
      "change-alias",
      "spend-action-token",
    ]);
    return actionOptions.filter(
      (o) => o.command.type === "ACTION" && priority.has(o.command.action.a),
    );
  });

  const deckTelemetry = $derived.by(() => {
    if (!game) return { escalationPct: 0, turnsLeft: 0, escalationsRemaining: 0 };
    const cardsLeft = game.playerDeckCount;
    const turnsLeft = Math.floor(cardsLeft / 2);
    const escalationsSeen = game.playerDiscard.filter((c) => c.card.kind === "escalation").length;
    const estLeft = Math.max(0, 5 - escalationsSeen);
    const pct =
      cardsLeft > 0
        ? Math.min(100, Math.round((1 - Math.pow(1 - estLeft / Math.max(1, cardsLeft), 2)) * 100))
        : 0;
    return { escalationPct: pct, turnsLeft, escalationsRemaining: estLeft };
  });

  const activePawnSite = $derived(activeSeatState?.infiltration?.site ?? null);

  function executeOption(opt: OptionItem) {
    session.dispatch(opt.command);
    selectedCardId = null;
  }

  function handleSelectCity(city: CityId) {
    if (selectedCity === city) {
      selectedCity = null;
      return;
    }
    const matching = options.filter((opt) => {
      if (selectedCardId && opt.command.type === "ACTION") {
        if (!JSON.stringify(opt.command.action).includes(selectedCardId)) return false;
      }
      return targetCityOfOption(opt) === city;
    });
    if (matching.length === 1 && matching[0]!.command.type === "ACTION" && matching[0]!.command.action.a === "drive") {
      executeOption(matching[0]!);
      selectedCity = null;
      return;
    }
    selectedCity = city;
  }

  function toggleCard(cardId: string) {
    const matchingEvents = eventOptions.filter((o) => o.key.includes(cardId));
    if (matchingEvents.length === 1) {
      executeOption(matchingEvents[0]!);
      return;
    }
    selectedCardId = selectedCardId === cardId ? null : cardId;
  }

  function openScan(refId: string, label: string) {
    scanPeek = { refId, label };
  }

  const phaseLabel = $derived.by(() => {
    switch (phase) {
      case "setup.legacy":
        return "LEGACY BRIEFING";
      case "setup.threat":
        return `OPENING THREATS (${game?.openingThreatsLeft ?? 0} LEFT)`;
      case "setup.events":
        return `FUNDED EVENTS (${game?.pickedEvents.length ?? 0}/${campaign.funding})`;
      case "setup.aliases":
        return "SELECT STARTING ALIASES";
      case "playing.surveillance":
        return "1 · CHECK SURVEILLANCE";
      case "playing.actions":
        return `2 · ACTIONS (${game?.actionsLeft ?? 0} LEFT)`;
      case "playing.draw":
        return "4 · DRAW 2 PLAYER CARDS";
      case "playing.threat":
        return `5 · DRAW THREAT (${game?.threatsLeft ?? 0} LEFT)`;
      case "over":
        return "MISSION EVALUATION";
      case "postgame":
        return "POST-GAME LEGACY";
      case "upkeep":
        return "SPEND BUDGET";
      case "finished":
        return "CAMPAIGN COMPLETE";
      default:
        return phase.toUpperCase();
    }
  });

  const MONTH_CODES = ["PRO", "JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
</script>

<svelte:window
  onkeydown={onTableKeydown}
  onkeyup={onTableKeyup}
  onblur={onTableBlur}
  onpointermove={mapTools.trackPointer}
/>

<div
  class="situation-room"
  class:is-finale={campaign.month === 12}
  class:is-medusa={campaign.openedBoxes.includes("0001")}
  {@attach feedback("Situation Room", () => ({
    month: campaign.month,
    phase,
    sandbox: session.activeSandbox,
    tool: mapTools.tool,
  }))}
>
  <!-- Top Bar: Calendar | Threat Track & Supplies | Desk Utility Controls (zero overlap!) -->
  <header class="top-bar" data-ping-always-reachable>
    <div
      class="calendar-strip"
      aria-label="1962 Campaign Calendar"
      {@attach pingable("calendar", "1962 Campaign Calendar", () => ({
        month: campaign.month,
        monthName: campaign.monthName,
        attempt: campaign.attempt,
      }))}
    >
      {#each MONTH_CODES as code, mIdx (code)}
        {@const done = campaign.results.some((r) => r.month === mIdx)}
        <span
          class="cal-cell"
          class:current={campaign.month === mIdx}
          class:done
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: pack.monthNames[mIdx] ?? code,
                subtitle: mIdx === 12 ? "FINAL MONTH · ONE CHANCE ONLY" : `Month ${mIdx}`,
                body:
                  campaign.month === mIdx
                    ? `Current operation (Attempt ${campaign.attempt}).`
                    : done
                      ? "Completed campaign month."
                      : "Upcoming operation.",
              },
              e,
            )}
          onpointermove={(e) => hoverTip.move(e)}
          onpointerleave={() => hoverTip.hide()}
        >
          {code}
        </span>
      {/each}
    </div>

    <div class="bar-spacer"></div>

    {#if session.activeSandbox}
      <div
        class="sandbox-pill"
        role="status"
        {@attach feedback("Sandbox Banner", () => ({ sandbox: session.activeSandbox }))}
      >
        <span>SANDBOX · {session.activeSandbox}</span>
        <button type="button" class="sandbox-exit-btn" onclick={() => session.exitSandbox()}>
          Exit
        </button>
      </div>
    {/if}

    {#if originals.held}
      <div class="originals-pill" role="status">ORIGINALS · O</div>
    {/if}

    {#if game}
      <div
        class="threat-track"
        {@attach pingable("threat-track", "Threat Track & Supplies", () => ({
          threatLevel: game.threatLevel,
          agents: game.supplies.agents,
          incidentsLeft: game.supplies.incidentOutbreakTokens,
          diseaseCubes: game.supplies.diseaseCubes,
        }))}
        onpointerenter={(e) =>
          hoverTip.show(
            {
              title: `Threat Level ${game.threatLevel}`,
              subtitle: `Track position ${game.threatLevelIndex + 1} / ${pack.threatTrack.length}`,
              body: `Draw ${game.threatLevel} Threat cards at the end of every turn. Escalations advance this track.`,
              meta: [
                { label: "Agents Supply", value: String(game.supplies.agents) },
                {
                  label: "Incidents Left",
                  value: String(game.supplies.incidentOutbreakTokens),
                  tone: game.supplies.incidentOutbreakTokens <= 2 ? "espionage" : "neutral",
                },
                { label: "Safehouses", value: String(game.supplies.safehouses) },
                ...(campaign.diseaseCubeSupplyMax > 0
                  ? [
                      {
                        label: "MEDUSA Cubes",
                        value: `${game.supplies.diseaseCubes}/${campaign.diseaseCubeSupplyMax}`,
                        tone: "medusa" as const,
                      },
                    ]
                  : []),
              ],
            },
            e,
          )}
        onpointermove={(e) => hoverTip.move(e)}
        onpointerleave={() => hoverTip.hide()}
      >
        <span class="track-lbl">THREAT</span>
        {#each pack.threatTrack as lvl, idx (idx)}
          <span class="threat-pip" class:active={idx === game.threatLevelIndex} class:passed={idx < game.threatLevelIndex}>
            {lvl}
          </span>
        {/each}
        <span class="supply-chip">
          <SymbolIcon kind="agent" size={14} /> {game.supplies.agents}
        </span>
        <span class="supply-chip" class:danger={game.supplies.incidentOutbreakTokens <= 2}>
          <SymbolIcon kind="incident" size={14} /> {game.supplies.incidentOutbreakTokens}
        </span>
        {#if campaign.diseaseCubeSupplyMax > 0}
          <span class="supply-chip medusa">
            <SymbolIcon kind="disease" size={14} /> {game.supplies.diseaseCubes}
          </span>
        {/if}
      </div>
    {/if}

    <div class="desk-tools">
      <button
        type="button"
        class="tool-btn"
        class:active={mapTools.tool === "pen"}
        onclick={toggleStickyPen}
        onpointerenter={(e) => hoverTip.show({ title: "Map Pen (Hold F + Drag)", body: "Hold F and drag to sketch live on the map, or toggle Pen mode here." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Pen
      </button>
      <button
        type="button"
        class="tool-btn"
        class:active={mapTools.tool === "eraser"}
        disabled={!mapTools.hasDrawings}
        onclick={toggleEraserTool}
        onpointerenter={(e) => hoverTip.show({ title: "Map Eraser (E)", body: "Erase strokes on the map. Press Esc or right-click to exit." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Erase
      </button>
      {#if mapTools.hasDrawings}
        <button
          type="button"
          class="tool-btn"
          onclick={() => mapTools.clear()}
          onpointerenter={(e) => hoverTip.show({ title: "Clear Drawings", body: "Clear all drawn notes on the map." }, e)}
          onpointerleave={() => hoverTip.hide()}
        >
          Clear
        </button>
      {/if}
      <button
        type="button"
        class="tool-btn"
        onclick={() => (openStoryArchive = true)}
        onpointerenter={(e) => hoverTip.show({ title: "Story Archive", body: "Replay unlocked voiced campaign scenes and briefings." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Story
      </button>
      <button
        type="button"
        class="tool-btn"
        onclick={() => (openFolderTab = "intel")}
        onpointerenter={(e) => hoverTip.show({ title: "Folders & Archive", body: "Inspect Intelligence Folder, Personnel Folder, Unlocked Rules, and Debrief Archive." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Folders
      </button>
      <button
        type="button"
        class="tool-btn"
        onclick={() => {
          highlightBox = null;
          openGameBox = true;
        }}
        onpointerenter={(e) => hoverTip.show({ title: "Game Box", body: "Lift the physical Game Box lid to inspect sealed Safe Deposit Boxes." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Box ({campaign.openedBoxes.length}/8)
      </button>
      <button
        type="button"
        class="tool-btn"
        disabled={session.undoDepth === 0}
        onclick={() => session.undo()}
        onpointerenter={(e) => hoverTip.show({ title: "Undo (Z)", body: `Undo last move (${session.undoDepth} reversible step${session.undoDepth === 1 ? "" : "s"}).` }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Undo
      </button>
      <button
        type="button"
        class="tool-btn"
        onclick={() => boardRef?.resetView()}
        onpointerenter={(e) => hoverTip.show({ title: "Reset Map View (R)", body: "Re-center and reset map zoom (or double-click map)." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Fit
      </button>
      <button
        type="button"
        class="tool-btn"
        class:active={openHotkeys}
        onclick={() => (openHotkeys = !openHotkeys)}
        onpointerenter={(e) => hoverTip.show({ title: "Keyboard Shortcuts (?)", body: "View map, drawing, ping, original scans (Hold O), and turn hotkeys." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        ?
      </button>
      <AudioMenu />
      <button
        type="button"
        class="tool-btn"
        onclick={() => void presentFeedback()}
        onpointerenter={(e) => hoverTip.show({ title: "Send Feedback (⌥⌘ Click)", body: "Annotate any element and send feedback with your current save." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Feedback
      </button>
      <a href="/debug" class="tool-btn">Debug</a>
    </div>
  </header>

  <!-- Central Full-Bleed Folded Paper Map Stage -->
  <main class="table-stage">
    <WorldBoard
      bind:this={boardRef}
      {view}
      {seatColors}
      {highlightedCities}
      {selectedCity}
      {cityActions}
      tool={mapTools.tool}
      drawings={drawingLayers}
      mapPings={mapPingViews}
      onSelectCity={handleSelectCity}
      onClearCity={() => (selectedCity = null)}
      onExecuteOption={executeOption}
      onOpenInfiltration={(site) => (openInfiltrationSite = site)}
      onDrawStart={mapTools.drawStart}
      onDrawMove={mapTools.drawMove}
      onDrawEnd={mapTools.drawEnd}
      onEraseStart={mapTools.eraseStart}
      onEraseMove={mapTools.eraseMove}
      onEraseEnd={mapTools.eraseEnd}
      onPointerBoard={(pt) => mapTools.pointer(pt)}
      onCancelTool={cancelActiveToolsOrSelection}
    />

    <!-- Floating Operations Zone (top-left/center above North America, just like the physical board!) -->
    {#if game && game.objectives.length > 0}
      <div class="operations-zone" aria-label="Active Operations">
        {#each game.objectives as obj (obj.id)}
          <ObjectiveCard
            objective={obj}
            compact
            onpeek={openScan}
            onclick={() => {
              if (obj.infiltrationSite) {
                openInfiltrationSite = obj.infiltrationSite;
              } else if (obj.targetCities?.[0]) {
                selectedCity = obj.targetCities[0];
              } else if (obj.revealedTargetCity) {
                selectedCity = obj.revealedTargetCity;
              }
            }}
          />
        {/each}
      </div>
    {/if}

    <!-- Live Threat Card Flip Reveal (top-right ocean edge, non-blocking) -->
    {#if revealedThreat}
      <div class="threat-reveal-toast" role="status">
        <span class="reveal-tag">THREAT REVEALED</span>
        <ThreatCard card={revealedThreat.card} />
        <small>{revealedThreat.effect}</small>
      </div>
    {/if}

    <!-- Compact Seat Passport Rail anchored in open bottom-left Pacific Ocean (zero city overlap!) -->
    {#if game}
      <aside class="seat-rail" aria-label="Operative Seats">
        {#each view.table.seats as ts (ts.seat)}
          {@const ps = game.players[ts.seat]}
          {@const pColor = seatColors[ts.seat] ?? "black"}
          {@const sTok = SEAT_TOKENS[pColor]}
          {@const passport = campaign.passports[pColor]}
          {@const activeAff = ps?.activeAlias}
          {@const alias = activeAff ? passport.aliases[activeAff] : null}
          {@const tempOcc = ps?.tempAlias ? pack.occupationById[ps.tempAlias] : null}
          {@const isTurn = game.active === ts.seat}
          {@const isViewing = activeSeatId === ts.seat}
          <div
            class="seat-slip"
            class:is-turn={isTurn}
            class:is-viewing={isViewing}
            style:--seat-col={cssVar(sTok.colorToken)}
            role="button"
            tabindex="0"
            {@attach pingable(`seat:${ts.seat}`, `Operative: ${alias?.name || ts.name}`, () => ({
              seat: ts.seat,
              passport: pColor,
              location: ps.location,
              handSize: ps.hand.length,
              activeAlias: activeAff,
            }))}
            onclick={() => session.setViewer(ts.player)}
            onkeydown={(e) => {
              if (e.key === "Enter" || e.key === " ") session.setViewer(ts.player);
            }}
            onpointerenter={(e) =>
              hoverTip.show(
                {
                  title: alias?.name || ts.name,
                  subtitle: activeAff
                    ? `${AFFILIATION_TOKENS[activeAff].label} Alias · ${pack.cityById[ps.location].name}`
                    : tempOcc
                      ? `Temp: ${tempOcc.name} · ${pack.cityById[ps.location].name}`
                      : pack.cityById[ps.location].name,
                  body: "Click to view hand & act as this seat. Click Passport to open booklet & travel stamps.",
                  meta: [
                    { label: "Hand", value: `${ps.hand.length} / ${ps.handLimit}` },
                    {
                      label: "Location",
                      value: ps.infiltration ? `Infiltrating ${ps.infiltration.site}` : pack.cityById[ps.location].name,
                    },
                    ...(alias
                      ? [
                          {
                            label: "Cover Left",
                            value: `${alias.coverTrackLength - alias.coverScratched} / ${alias.coverTrackLength}`,
                            tone: alias.coverTrackLength - alias.coverScratched <= 2 ? ("espionage" as const) : ("neutral" as const),
                          },
                        ]
                      : []),
                  ],
                },
                e,
              )}
            onpointermove={(e) => hoverTip.move(e)}
            onpointerleave={() => hoverTip.hide()}
          >
            <div class="slip-avatar">
              <AgentPortrait
                portraitId={session.cosmetics.passports[pColor].portraitId}
                disguise={activeAff ? (session.cosmetics.passports[pColor].disguises[activeAff] ?? null) : null}
                alt={alias?.name || ts.name}
                burned={Boolean(alias?.burned)}
              />
            </div>
            <div class="slip-body">
              <div class="slip-top">
                <span class="seat-swatch"></span>
                <strong class="slip-name">{alias?.name || ts.name}</strong>
                {#if activeAff}
                  <SymbolIcon kind={activeAff} size={14} />
                {/if}
                {#if isTurn}
                  <span class="turn-tag">TURN</span>
                {/if}
              </div>
              <div class="slip-mid">
                <span class="slip-city">{pack.cityById[ps.location].name}</span>
                <span class="slip-hand">{ps.hand.length}/{ps.handLimit}</span>
                {#if ps.actionTokens > 0}
                  <span class="tok-chip"><SymbolIcon kind="action-token" size={11} />{ps.actionTokens}</span>
                {/if}
                <button
                  type="button"
                  class="open-pp-btn"
                  onclick={(e) => {
                    e.stopPropagation();
                    openPassport = pColor;
                  }}
                >
                  Passport
                </button>
              </div>
              {#if alias}
                <div class="mini-cover" aria-label="Cover track">
                  {#each Array.from({ length: alias.coverTrackLength }) as _, idx}
                    <span class="mini-pip" class:gone={idx < alias.coverScratched}></span>
                  {/each}
                </div>
              {/if}
            </div>
          </div>
        {/each}
      </aside>
    {/if}

    <!-- Blueprint Compound View -->
    {#if openInfiltrationSite && game?.infiltrationSites[openInfiltrationSite]}
      <BlueprintView
        {view}
        siteId={openInfiltrationSite}
        {seatColors}
        {options}
        onExecuteOption={executeOption}
        onclose={() => (openInfiltrationSite = null)}
      />
    {/if}

    <!-- Player Deck Live Odds Popover (separate from Discard spread) -->
    {#if showPlayerDeckOdds && game}
      <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
      <div class="popover-clickaway" onclick={() => (showPlayerDeckOdds = false)}></div>
      <aside class="deck-odds-popover" role="dialog" aria-label="Player Deck Odds">
        <header class="box-head">
          <div>
            <span class="eyebrow">INTELLIGENCE ESTIMATE</span>
            <h3>PLAYER DECK ({game.playerDeckCount})</h3>
          </div>
          <button type="button" class="close-x" onclick={() => (showPlayerDeckOdds = false)}>×</button>
        </header>
        <dl class="odds-list">
          <div><dt>Turns Left</dt><dd>~{deckTelemetry.turnsLeft}</dd></div>
          <div><dt>Escalations Remaining</dt><dd>{deckTelemetry.escalationsRemaining} / 5</dd></div>
          <div><dt>Next 2-Card Escalation Odds</dt><dd>{deckTelemetry.escalationPct}%</dd></div>
          <div><dt>Relapse in Deck</dt><dd>{campaign.relapseInDeck ? "ACTIVE" : "None"}</dd></div>
        </dl>
      </aside>
    {/if}

    <!-- Horizontal Field Operations Strip (replaces cramped vertical drawer over east map) -->
    {#if showActionDrawer && (actionOptions.length > 0 || eventOptions.length > 0)}
      <aside class="field-ops-tray" role="dialog" aria-label="Field Operations">
        <header class="ops-tray-head">
          <strong>FIELD OPERATIONS ({actionOptions.length + eventOptions.length})</strong>
          <button type="button" class="close-x" onclick={() => (showActionDrawer = false)}>×</button>
        </header>
        <div class="ops-chip-grid">
          {#each eventOptions as opt (opt.key)}
            <button
              type="button"
              class="op-chip is-event"
              onclick={() => {
                executeOption(opt);
                showActionDrawer = false;
              }}
            >
              {opt.label}
            </button>
          {/each}
          {#each actionOptions.slice(0, 24) as opt (opt.key)}
            <button
              type="button"
              class="op-chip"
              onclick={() => {
                executeOption(opt);
                showActionDrawer = false;
              }}
            >
              {opt.label}
            </button>
          {/each}
        </div>
      </aside>
    {/if}
  </main>

  <!-- Bottom Tabletop Dock: Sized cleanly to fit zero-clipping at 1440x900 -->
  {#if game}
    <footer class="bottom-dock">
      <div class="deck-cluster">
        <button
          type="button"
          class="deck-tile player-deck"
          {@attach pingable("deck:player", "Player Deck", () => ({
            count: game.playerDeckCount,
            turnsLeft: deckTelemetry.turnsLeft,
            escalationPct: deckTelemetry.escalationPct,
          }))}
          onclick={() => (showPlayerDeckOdds = !showPlayerDeckOdds)}
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: "Player Deck",
                subtitle: `${game.playerDeckCount} cards (~${deckTelemetry.turnsLeft} turns)`,
                body: "Click to toggle live Escalation odds breakdown.",
                meta: [
                  {
                    label: "Est. Escalation Odds",
                    value: `${deckTelemetry.escalationPct}%`,
                    tone: deckTelemetry.escalationPct >= 40 ? "espionage" : "attention",
                  },
                ],
              },
              e,
            )}
          onpointermove={(e) => hoverTip.move(e)}
          onpointerleave={() => hoverTip.hide()}
        >
          <span class="deck-lbl">PLAYER</span>
          <strong>{game.playerDeckCount}</strong>
          <small>ESC ~{deckTelemetry.escalationPct}%</small>
        </button>

        <button
          type="button"
          class="deck-tile discard-tile"
          {@attach pingable("discard:player", "Player Discard", () => ({
            count: game.playerDiscard.length,
          }))}
          onclick={() => (openDiscardModal = "player")}
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: "Player Discard",
                subtitle: `${game.playerDiscard.length} cards`,
                body: "Click to spread and inspect discarded City and Event cards.",
              },
              e,
            )}
          onpointerleave={() => hoverTip.hide()}
        >
          <span class="deck-lbl">DISCARD</span>
          <strong>{game.playerDiscard.length}</strong>
          <small>SPREAD</small>
        </button>
      </div>

      <div class="center-console">
        <div class="phase-action-bar">
          <div
            class="phase-pill"
            {@attach pingable("phase", `Phase: ${phaseLabel}`, () => ({
              phase,
              viewer: viewerName,
              actionsLeft: game.actionsLeft,
            }))}
          >
            <span class="phase-dot"></span>
            <strong>{phaseLabel}</strong>
            <span class="who-tag">{viewerName}</span>
          </div>

          <div class="action-buttons">
            {#each primaryPhaseOptions as opt (opt.key)}
              <button type="button" class="cta-btn" onclick={() => executeOption(opt)}>
                {opt.label}
              </button>
            {/each}

            {#if activePawnSite}
              <button
                type="button"
                class="bp-jump-btn"
                onclick={() => (openInfiltrationSite = activePawnSite)}
              >
                <SymbolIcon kind="infiltration" size={14} />
                {pack.sites[activePawnSite].name} Blueprint
              </button>
            {/if}

            {#each quickActionOptions.slice(0, 4) as opt (opt.key)}
              <button type="button" class="act-btn" onclick={() => executeOption(opt)}>
                {opt.label}
              </button>
            {/each}

            {#if actionOptions.length > 0 || eventOptions.length > 0}
              <button
                type="button"
                class="more-btn"
                class:active={showActionDrawer}
                onclick={() => (showActionDrawer = !showActionDrawer)}
              >
                All Moves ({actionOptions.length + eventOptions.length})
              </button>
            {/if}
          </div>
        </div>

        <div class="hand-tray" aria-label={`${viewerName} Hand`}>
          {#if activeSeatState && activeSeatState.hand.length > 0}
            {#each activeSeatState.hand as item (item.id)}
              {@const isPlayable = options.some((o) => JSON.stringify(o.command).includes(item.id))}
              <PlayerCard
                card={item.card}
                compact
                selected={selectedCardId === item.id}
                playable={isPlayable}
                onclick={() => toggleCard(item.id)}
                onpeek={openScan}
              />
            {/each}
          {:else}
            <p class="empty-hand">No cards in hand.</p>
          {/if}
        </div>
      </div>

      <div class="deck-cluster">
        <button
          type="button"
          class="deck-tile threat-deck"
          {@attach pingable("deck:threat", "Threat Deck", () => ({
            count: game.threatDeckCount,
            threatLevel: game.threatLevel,
          }))}
          onclick={() => (openDiscardModal = "threat")}
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: "Threat Deck",
                subtitle: `${game.threatDeckCount} cards in deck`,
                body: "Click to inspect Threat Discard and Game End Area.",
                meta: [
                  { label: "Threat Discard", value: `${game.threatDiscard.length} cards`, tone: "espionage" },
                  { label: "Game End Area", value: `${game.gameEndArea.length} cards` },
                  ...(game.peekedThreatCards.length > 0
                    ? [
                        {
                          label: "Tracked Top",
                          value: game.peekedThreatCards.map((t) => pack.cityById[t.city].name).join(" → "),
                          tone: "attention" as const,
                        },
                      ]
                    : []),
                ],
              },
              e,
            )}
          onpointermove={(e) => hoverTip.move(e)}
          onpointerleave={() => hoverTip.hide()}
        >
          <span class="deck-lbl">THREAT</span>
          <strong>{game.threatDeckCount}</strong>
          <small>DRAW {game.threatLevel}/T</small>
        </button>

        <button
          type="button"
          class="deck-tile threat-discard"
          {@attach pingable("discard:threat", "Threat Discard", () => ({
            count: game.threatDiscard.length,
            gameEndArea: game.gameEndArea.length,
          }))}
          onclick={() => (openDiscardModal = "threat")}
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: "Threat Discard Memory",
                subtitle: `${game.threatDiscard.length} revealed threats`,
                body:
                  game.threatDiscard.length > 0
                    ? game.threatDiscard
                        .slice(-6)
                        .reverse()
                        .map((c) => pack.cityById[c.city].name)
                        .join(", ")
                    : "No Threat cards revealed yet.",
              },
              e,
            )}
          onpointerleave={() => hoverTip.hide()}
        >
          <span class="deck-lbl">REVEALED</span>
          <strong>{game.threatDiscard.length}</strong>
          <small>MEMORY</small>
        </button>
      </div>
    </footer>
  {/if}

  <!-- Tabletop Spread Modal for Player / Threat Discard -->
  {#if openDiscardModal && game}
    <Scrim
      label={openDiscardModal === "player" ? "Player Discard Spread" : "Threat Discard Spread"}
      kind="cover"
      onclose={() => (openDiscardModal = null)}
      clickaway
    >
      <div
        class="spread-panel"
        role="dialog"
        aria-label="Card Discard Spread"
        {@attach feedback(openDiscardModal === "player" ? "Player Discard Spread" : "Threat Discard Spread", () => ({
          kind: openDiscardModal,
          playerDiscard: game.playerDiscard.length,
          threatDiscard: game.threatDiscard.length,
          gameEndArea: game.gameEndArea.length,
        }))}
      >
        <header class="box-head">
          <div>
            <span class="eyebrow">TABLETOP SPREAD</span>
            <h3>
              {openDiscardModal === "player"
                ? `PLAYER DISCARD (${game.playerDiscard.length})`
                : `THREAT DISCARD (${game.threatDiscard.length}) & GAME END AREA (${game.gameEndArea.length})`}
            </h3>
          </div>
          <button type="button" class="close-x" onclick={() => (openDiscardModal = null)}>×</button>
        </header>
        <div class="spread-cards">
          {#if openDiscardModal === "player"}
            {#if game.playerDiscard.length === 0}
              <p class="empty-spread">Player discard pile is empty.</p>
            {:else}
              {#each [...game.playerDiscard].reverse() as item (item.id)}
                <PlayerCard card={item.card} compact onpeek={openScan} />
              {/each}
            {/if}
          {:else}
            {#if game.threatDiscard.length === 0 && game.gameEndArea.length === 0}
              <p class="empty-spread">No Threat cards revealed yet.</p>
            {:else}
              {#each [...game.threatDiscard].reverse() as tCard, idx (`td-${tCard.id}-${idx}`)}
                <ThreatCard card={tCard} />
              {/each}
              {#each game.gameEndArea as geCard, idx (`ge-${geCard.id}-${idx}`)}
                <ThreatCard card={geCard} />
              {/each}
            {/if}
          {/if}
        </div>
      </div>
    </Scrim>
  {/if}

  {#if openGameBox}
    <GameBoxRitual
      {view}
      {highlightBox}
      onSound={playFoley}
      onStinger={playStinger}
      onInspectPearl={() => {
        if (game?.infiltrationSites.pearl) openInfiltrationSite = "pearl";
      }}
      onResolveDoor14={(choice) => {
        session.dispatch({ type: "RESOLVE_DOOR_14", player: session.viewer, choice });
        openGameBox = false;
      }}
      onclose={() => {
        openGameBox = false;
        highlightBox = null;
      }}
    />
  {/if}

  {#if pendingCoverRitual}
    <CoverScratchRitual
      aliasName={pendingCoverRitual.aliasName}
      source={pendingCoverRitual.source}
      pipsRemainingBefore={pendingCoverRitual.pipsRemainingBefore}
      result={pendingCoverRitual.result}
      onSound={playFoley}
      onStinger={playStinger}
      onDone={() => (pendingCoverRitual = null)}
    />
  {:else if pendingDoorRitual}
    <DossierDoorRitual
      doorCode={pendingDoorRitual.door}
      title={pendingDoorRitual.title}
      body={pendingDoorRitual.body}
      onSound={playFoley}
      onComplete={() => (pendingDoorRitual = null)}
    />
  {:else if currentStoryScene}
    <StoryStage
      scene={currentStoryScene}
      finishLabel={session.readingQueue.length > 1 ? `Next Dispatch (${session.readingQueue.length - 1} left)` : "Acknowledge & File"}
      onPeekScan={(ref) => openScan(ref, currentStoryScene.title)}
      onDuckingChange={(active) => gameAudio.setVoiceDucking(active)}
      onCueChange={(cue) => {
        storySpeaker = cue.speaker;
        dramaticSilence = cue.dramaticSilence;
      }}
      ondone={() => {
        storySpeaker = null;
        dramaticSilence = false;
        session.dismissCurrentReading();
      }}
      onclose={() => {
        storySpeaker = null;
        dramaticSilence = false;
        session.dismissCurrentReading();
      }}
    />
  {:else if currentReading}
    <ReadingOverlay
      reading={currentReading}
      remainingCount={session.readingQueue.length}
      month={campaign.month}
      onnext={() => session.dismissCurrentReading()}
      onskipAll={() => session.dismissAllReadings()}
      onpeek={openScan}
    />
  {:else}
    <DecisionOverlay {session} {view} />
    <UpkeepDesk {session} {view} />
  {/if}

  {#if activeBark && !currentStoryScene}
    <div class="radio-bark-dock">
      <RadioLine
        bark={activeBark}
        unmaskedSabik={campaign.month >= 11}
        ondismiss={() => {
          voicePlayer.stop();
          activeBark = null;
        }}
      />
    </div>
  {/if}

  {#if openStoryArchive}
    <StoryArchive
      readings={campaign.readings}
      onPeekScan={(ref) => openScan(ref, ref)}
      onDuckingChange={(active) => gameAudio.setVoiceDucking(active)}
      onCueChange={(cue) => {
        storySpeaker = cue.speaker;
        dramaticSilence = cue.dramaticSilence;
      }}
      onclose={() => {
        storySpeaker = null;
        dramaticSilence = false;
        openStoryArchive = false;
      }}
    />
  {/if}

  {#if openPassport}
    <PassportModal
      {view}
      passportColor={openPassport}
      look={session.cosmetics.passports[openPassport]}
      activeAffiliation={
        game
          ? Object.values(game.players).find((p) => p.passport === openPassport)?.activeAlias ?? null
          : null
      }
      onclose={() => (openPassport = null)}
      onpeek={openScan}
    />
  {/if}

  {#if openFolderTab}
    <FoldersModal
      {view}
      initialTab={openFolderTab}
      onclose={() => (openFolderTab = null)}
      onpeek={openScan}
    />
  {/if}

  {#if openHotkeys}
    <Scrim label="Keyboard Shortcuts" kind="cover" onclose={() => (openHotkeys = false)} clickaway>
      <Hotkeys onclose={() => (openHotkeys = false)} />
    </Scrim>
  {/if}

  <ScanPeek
    refId={scanPeek?.refId ?? null}
    label={scanPeek?.label}
    onclose={() => (scanPeek = null)}
  />

  <HoverDossier />
  <UiPings pings={uiPingViews} />
  <Announcements
    toasts={session.announcements.toasts}
    banner={session.announcements.banner}
  />
</div>

<style>
  .situation-room {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    overflow: hidden;
    display: grid;
    grid-template-rows: 2.8rem 1fr 9.75rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
  }

  .situation-room.is-finale {
    box-shadow: inset 0 0 90px color-mix(in srgb, var(--signal-espionage-deep) 24%, transparent);
  }

  /* Top Bar: strictly Calendar | Spacer | Threat Track | Desk Tools (zero overlap!) */
  .top-bar {
    position: relative;
    z-index: var(--z-bar);
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0 0.7rem;
    background: var(--surface-chrome);
    border-bottom: 1px solid var(--border-strong);
    overflow: hidden;
  }

  .calendar-strip {
    display: flex;
    gap: 0.14rem;
    flex-shrink: 0;
  }

  .cal-cell {
    padding: 0.18rem 0.32rem;
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    border: 1px solid var(--border-subtle);
    color: var(--ink-muted);
    background: var(--surface-desk);
  }

  .cal-cell.done {
    color: var(--signal-positive);
    border-color: color-mix(in srgb, var(--signal-positive) 45%, transparent);
  }

  .cal-cell.current {
    background: var(--surface-manila);
    color: var(--ink-paper);
    border-color: var(--signal-attention);
  }

  .bar-spacer {
    flex: 1;
    min-width: 0.25rem;
  }

  .sandbox-pill,
  .originals-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.16rem 0.45rem;
    border: 1px solid var(--signal-attention);
    background: color-mix(in srgb, var(--signal-attention) 16%, var(--surface-desk));
    color: var(--signal-attention);
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    flex-shrink: 0;
  }

  .originals-pill {
    border-color: var(--signal-positive);
    background: color-mix(in srgb, var(--signal-positive) 18%, var(--surface-desk));
    color: var(--signal-positive);
  }

  .sandbox-exit-btn {
    padding: 0.08rem 0.35rem;
    border: 1px solid var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    cursor: pointer;
  }

  .sandbox-exit-btn:hover {
    filter: brightness(1.08);
  }

  .threat-track {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    padding: 0.2rem 0.48rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-subtle);
    flex-shrink: 0;
  }

  .track-lbl {
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    color: var(--ink-muted);
    margin-right: 0.12rem;
  }

  .threat-pip {
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    border: 1px solid var(--border-strong);
    color: var(--ink-muted);
  }

  .threat-pip.passed {
    background: color-mix(in srgb, var(--signal-espionage) 30%, transparent);
    color: var(--ink-primary);
  }

  .threat-pip.active {
    background: var(--signal-espionage);
    color: var(--ink-primary);
    border-color: var(--signal-attention);
  }

  .supply-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.18rem;
    margin-left: 0.28rem;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
  }

  .supply-chip.danger {
    color: var(--signal-espionage);
  }

  .supply-chip.medusa {
    color: var(--signal-medusa);
  }

  .desk-tools {
    display: flex;
    align-items: center;
    gap: 0.28rem;
    flex-shrink: 0;
  }

  .tool-btn {
    padding: 0.22rem 0.48rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
  }

  .tool-btn:hover:not(:disabled) {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .tool-btn.active {
    background: var(--signal-attention);
    color: var(--ink-paper);
    border-color: var(--signal-attention);
  }

  .tool-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  /* Main Table Stage */
  .table-stage {
    position: relative;
    min-height: 0;
    overflow: hidden;
  }

  /* Floating Operations Zone (top-left/center ocean margin — zero overlap with Threat Track or cities!) */
  .operations-zone {
    position: absolute;
    top: 0.5rem;
    left: 0.7rem;
    z-index: var(--z-hud);
    display: flex;
    align-items: flex-start;
    gap: 0.45rem;
    flex-wrap: wrap;
    max-width: 56rem;
    pointer-events: none;
  }

  .operations-zone > :global(*) {
    pointer-events: auto;
  }

  .threat-reveal-toast {
    position: absolute;
    top: 0.55rem;
    right: 0.75rem;
    z-index: var(--z-show);
    padding: 0.45rem 0.55rem;
    background: var(--surface-panel);
    border: 1.5px solid var(--signal-espionage);
    box-shadow: var(--shadow-lifted);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3rem;
  }

  .reveal-tag {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--signal-espionage);
  }

  .threat-reveal-toast small {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    color: var(--ink-muted);
    max-width: 11rem;
    text-align: center;
  }

  /* Compact Seat Rail anchored cleanly in bottom-left open Pacific Ocean (zero overlap with San Francisco!) */
  .seat-rail {
    position: absolute;
    bottom: 0.5rem;
    left: 0.65rem;
    z-index: var(--z-hud);
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
    pointer-events: none;
  }

  .seat-slip {
    pointer-events: auto;
    width: 13.4rem;
    padding: 0.28rem 0.45rem;
    background: var(--surface-panel);
    border: 1px solid var(--border-strong);
    border-left: 4px solid var(--seat-col);
    box-shadow: var(--shadow-slip);
    backdrop-filter: blur(6px);
    cursor: pointer;
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr);
    align-items: center;
    gap: 0.4rem;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
  }

  .slip-avatar {
    width: 1.75rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
    overflow: hidden;
  }

  .slip-body {
    display: flex;
    flex-direction: column;
    gap: 0.16rem;
    min-width: 0;
  }

  .seat-slip.is-viewing {
    border-color: var(--signal-attention);
  }

  .seat-slip.is-turn {
    box-shadow:
      0 0 0 1px var(--signal-attention),
      var(--shadow-lifted);
  }

  .slip-top,
  .slip-mid {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }

  .seat-swatch {
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
    background: var(--seat-col);
    border: 1px solid var(--ink-primary);
    flex-shrink: 0;
  }

  .slip-name {
    font-family: var(--font-display);
    font-size: 0.84rem;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    margin-right: auto;
    white-space: nowrap;
  }

  .turn-tag {
    padding: 0.04rem 0.24rem;
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.56rem;
    font-weight: 700;
  }

  .slip-mid {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--ink-muted);
  }

  .slip-city {
    margin-right: auto;
  }

  .tok-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    color: var(--signal-attention);
    font-weight: 700;
  }

  .mini-cover {
    display: flex;
    gap: 2px;
  }

  .mini-pip {
    width: 6px;
    height: 6px;
    background: var(--surface-cover-foil);
    border-radius: 1px;
  }

  .mini-pip.gone {
    background: transparent;
    border: 1px solid var(--signal-espionage);
  }

  .open-pp-btn {
    padding: 0.08rem 0.32rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    cursor: pointer;
  }

  .open-pp-btn:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  /* Bottom Tabletop Dock: zero bottom overflow at 1440x900 */
  .bottom-dock {
    position: relative;
    z-index: var(--z-dock);
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 0.65rem;
    padding: 0.35rem 0.7rem;
    background: var(--surface-chrome);
    border-top: 1px solid var(--border-strong);
    overflow: hidden;
  }

  .deck-cluster {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .deck-tile {
    width: 4.8rem;
    height: 6.45rem;
    padding: 0.38rem;
    border: 1.5px solid var(--border-strong);
    border-radius: 4px;
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .deck-tile:hover {
    border-color: var(--signal-attention);
  }

  .deck-tile.threat-deck {
    border-color: var(--signal-espionage);
    background: color-mix(in srgb, var(--signal-espionage-deep) 24%, var(--surface-panel-solid));
  }

  .deck-lbl {
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-muted);
  }

  .deck-tile strong {
    font-family: var(--font-display);
    font-size: 1.85rem;
    line-height: 1;
  }

  .deck-tile small {
    font-family: var(--font-typewriter);
    font-size: 0.56rem;
    color: var(--signal-attention);
  }

  .center-console {
    min-width: 0;
    height: 100%;
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 0.28rem;
    align-items: center;
  }

  .phase-action-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-width: 0;
  }

  .phase-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.18rem 0.55rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-strong);
    flex-shrink: 0;
  }

  .phase-dot {
    width: 0.45rem;
    height: 0.45rem;
    border-radius: 50%;
    background: var(--signal-attention);
  }

  .phase-pill strong {
    font-family: var(--font-display);
    font-size: 0.84rem;
    letter-spacing: 0.05em;
  }

  .who-tag {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    color: var(--ink-muted);
  }

  .action-buttons {
    display: flex;
    align-items: center;
    gap: 0.32rem;
    overflow: hidden;
    flex-wrap: nowrap;
  }

  .cta-btn {
    padding: 0.24rem 0.68rem;
    border: 1.5px solid var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
    white-space: nowrap;
  }

  .act-btn,
  .more-btn,
  .bp-jump-btn {
    padding: 0.22rem 0.52rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-size: 0.74rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .bp-jump-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    border-color: var(--signal-blueprint);
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
  }

  .act-btn:hover,
  .more-btn:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .more-btn.active {
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .hand-tray {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.36rem;
    min-height: 0;
  }

  .empty-hand {
    margin: auto;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    color: var(--ink-muted);
  }

  /* Deck Odds Popover */
  .deck-odds-popover {
    position: absolute;
    left: 0.7rem;
    bottom: 0.65rem;
    z-index: var(--z-menu);
    width: 17.5rem;
    padding: 0.75rem 0.85rem;
    background: var(--surface-panel);
    border: 1.5px solid var(--signal-attention);
    box-shadow: var(--shadow-lifted);
    backdrop-filter: blur(8px);
    display: grid;
    gap: 0.5rem;
  }

  .odds-list {
    margin: 0;
    display: grid;
    gap: 0.28rem;
  }

  .odds-list div {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
  }

  .odds-list dt {
    color: var(--ink-muted);
  }

  .odds-list dd {
    margin: 0;
    font-weight: 700;
    color: var(--signal-attention);
  }

  /* Horizontal Field Operations Tray (docked cleanly above bottom dock, zero vertical scrollbox) */
  .field-ops-tray {
    position: absolute;
    left: 13.2rem;
    right: 0.75rem;
    bottom: 0.55rem;
    z-index: var(--z-menu);
    padding: 0.6rem 0.8rem;
    background: var(--surface-panel);
    border: 1.5px solid var(--signal-attention);
    box-shadow: var(--shadow-document);
    backdrop-filter: blur(8px);
    display: grid;
    gap: 0.45rem;
  }

  .ops-tray-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid var(--border-subtle);
    padding-bottom: 0.3rem;
  }

  .ops-tray-head strong {
    font-family: var(--font-display);
    font-size: 0.95rem;
    letter-spacing: 0.05em;
  }

  .ops-chip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .op-chip {
    padding: 0.28rem 0.55rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-size: 0.74rem;
    cursor: pointer;
  }

  .op-chip:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .op-chip.is-event {
    border-left: 3px solid var(--signal-classified);
  }

  .box-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 1px solid var(--border-subtle);
    padding-bottom: 0.45rem;
  }

  .eyebrow {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    color: var(--ink-muted);
    letter-spacing: 0.08em;
  }

  h3 {
    margin: 0.1rem 0 0;
    font-family: var(--font-display);
    font-size: 1.05rem;
    letter-spacing: 0.04em;
  }

  .close-x {
    border: 0;
    background: transparent;
    color: var(--ink-muted);
    font-size: 1.3rem;
    line-height: 1;
    cursor: pointer;
  }

  .spread-panel {
    position: relative;
    z-index: 1;
    width: min(92vw, 64rem);
    max-height: 82dvh;
    padding: 1rem 1.25rem;
    background: var(--surface-panel-solid);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 0.85rem;
    overflow: hidden;
  }

  .spread-cards {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    overflow-y: auto;
    padding: 0.4rem 0.2rem;
  }

  .empty-spread {
    font-family: var(--font-typewriter);
    color: var(--ink-muted);
  }

  .radio-bark-dock {
    position: fixed;
    --radio-right: 0.9rem;
    --radio-bottom: 10.6rem;
    z-index: var(--z-show);
    pointer-events: none;
  }

  .popover-clickaway {
    position: fixed;
    inset: 0;
    z-index: calc(var(--z-popover) - 1);
  }

  @media (max-width: 768px) {
    .situation-room {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto 1fr auto;
    }

    .top-bar,
    .table-stage,
    .bottom-dock {
      min-width: 0;
      width: 100%;
      max-width: 100vw;
      box-sizing: border-box;
    }

    .top-bar {
      flex-wrap: wrap;
      align-items: center;
      gap: 0.28rem 0.4rem;
      padding: 0.3rem 0.45rem;
      overflow: hidden;
    }

    .calendar-strip {
      gap: 0;
    }

    .cal-cell:not(.current) {
      display: none;
    }

    .bar-spacer {
      display: none;
    }

    .threat-track {
      margin-left: auto;
      padding: 0.16rem 0.36rem;
      gap: 0.16rem;
      max-width: calc(100vw - 5.2rem);
      overflow-x: auto;
    }

    .track-lbl {
      display: none;
    }

    .threat-pip {
      width: 1rem;
      height: 1rem;
      font-size: 0.58rem;
    }

    .desk-tools {
      width: 100%;
      overflow-x: auto;
      flex-wrap: nowrap;
      padding-bottom: 0.08rem;
      -webkit-overflow-scrolling: touch;
    }

    .tool-btn {
      flex-shrink: 0;
      padding: 0.22rem 0.44rem;
      font-size: 0.64rem;
    }

    .operations-zone {
      top: 0.35rem;
      left: 0.35rem;
      right: 0.35rem;
      max-width: none;
      flex-wrap: nowrap;
      overflow-x: auto;
      pointer-events: auto;
    }

    .seat-rail {
      left: 0.35rem;
      right: 0.35rem;
      bottom: 0.3rem;
      flex-direction: row;
      overflow-x: auto;
      gap: 0.3rem;
      pointer-events: auto;
    }

    .seat-slip {
      width: 12.6rem;
      flex-shrink: 0;
      padding: 0.24rem 0.42rem;
    }

    .bottom-dock {
      grid-template-columns: 1fr;
      gap: 0.28rem;
      padding: 0.32rem 0.45rem 0.4rem;
      overflow: visible;
    }

    .deck-cluster {
      justify-content: space-between;
      gap: 0.3rem;
    }

    .deck-tile {
      width: auto;
      flex: 1;
      height: 2.05rem;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 0.15rem 0.5rem;
      gap: 0.35rem;
    }

    .deck-tile strong {
      font-size: 1.05rem;
    }

    .deck-tile small {
      display: none;
    }

    .center-console {
      height: auto;
      gap: 0.25rem;
    }

    .phase-action-bar {
      flex-wrap: wrap;
      gap: 0.25rem;
    }

    .action-buttons {
      width: 100%;
      overflow-x: auto;
    }

    .hand-tray {
      overflow-x: auto;
      justify-content: flex-start;
      padding-bottom: 0.1rem;
    }

    .radio-bark-dock {
      --radio-bottom: 13.8rem;
      --radio-right: 0.5rem;
    }
  }
</style>
