<script lang="ts">
  import { pack } from "@repo/game";
  import type {
    CityId,
    InfiltrationSiteId,
    OptionItem,
    PassportColor,
    SeatId,
  } from "@repo/game";
  import type { CursorTool } from "@stefan.inc/boardgame-engine";
  import { Announcements } from "@stefan.inc/boardgame-engine/svelte";
  import WorldBoard from "$lib/board/WorldBoard.svelte";
  import ObjectiveCard from "$lib/cards/ObjectiveCard.svelte";
  import PlayerCard from "$lib/cards/PlayerCard.svelte";
  import ScanPeek from "$lib/cards/ScanPeek.svelte";
  import SymbolIcon from "$lib/cards/SymbolIcon.svelte";
  import ThreatCard from "$lib/cards/ThreatCard.svelte";
  import { AFFILIATION_TOKENS, SEAT_TOKENS, cssVar } from "$lib/design/tokens";
  import BlueprintView from "$lib/infiltration/BlueprintView.svelte";
  import { hoverTip } from "$lib/session/hover.svelte";
  import type { TableSession } from "$lib/session/session.svelte";
  import DecisionOverlay from "./DecisionOverlay.svelte";
  import FoldersModal from "./FoldersModal.svelte";
  import HoverDossier from "./HoverDossier.svelte";
  import PassportModal from "./PassportModal.svelte";
  import ReadingOverlay from "./ReadingOverlay.svelte";
  import UpkeepDesk from "./UpkeepDesk.svelte";

  type Props = {
    session: TableSession;
  };

  let { session }: Props = $props();

  let boardRef = $state<WorldBoard>();
  let selectedCity = $state<CityId | null>(null);
  let selectedCardId = $state<string | null>(null);
  let tool = $state<CursorTool | null>(null);
  let openPassport = $state<PassportColor | null>(null);
  let openFolderTab = $state<"intel" | "personnel" | "rules" | "readings" | null>(null);
  let openInfiltrationSite = $state<InfiltrationSiteId | null>(null);
  let openDiscardModal = $state<"player" | "threat" | null>(null);
  let openGameBox = $state(false);
  let scanPeek = $state<{ refId: string; label: string } | null>(null);
  let showActionDrawer = $state(false);

  const view = $derived(session.view);
  const campaign = $derived(view.campaign);
  const game = $derived(view.game);
  const phase = $derived(view.phase);
  const options = $derived(session.options);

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

  // Extract city targets from legal options so legal destinations glow with unified --signal-attention reticle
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
        const json = JSON.stringify(opt.command.action);
        if (!json.includes(selectedCardId)) continue;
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

  // Primary turn/setup progression CTA options (always one click away!)
  const primaryPhaseOptions = $derived(
    options.filter((o) => o.category === "setup" || o.category === "turn"),
  );
  const actionOptions = $derived(options.filter((o) => o.category === "action"));
  const eventOptions = $derived(options.filter((o) => o.category === "event"));

  // Quick local-city actions for the active pawn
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

  // Player deck escalation odds & Threat deck known-top memory
  const deckTelemetry = $derived.by(() => {
    if (!game) return { escalationPct: 0, turnsLeft: 0 };
    const cardsLeft = game.playerDeckCount;
    const turnsLeft = Math.floor(cardsLeft / 2);
    const totalEscalations = 5;
    const escalationsSeen = game.playerDiscard.filter((c) => c.card.kind === "escalation").length;
    const estLeft = Math.max(0, totalEscalations - escalationsSeen);
    const pct = cardsLeft > 0 ? Math.min(100, Math.round((1 - Math.pow(1 - estLeft / Math.max(1, cardsLeft), 2)) * 100)) : 0;
    return { escalationPct: pct, turnsLeft };
  });

  // Auto-open blueprint view if active pawn is inside an infiltration site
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
      // Zero friction on unambiguous single-click Drive!
      executeOption(matching[0]!);
      selectedCity = null;
      return;
    }
    selectedCity = city;
  }

  function toggleCard(cardId: string) {
    // If this card is a playable Event with exactly one option, execute or open drawer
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
  const SAFE_BOXES = ["0001", "0002", "0004", "0005", "0006", "0007", "0008"] as const;
</script>

<div
  class="situation-room"
  class:is-finale={campaign.month === 12}
  class:is-medusa={campaign.openedBoxes.includes("0001")}
>
  <!-- Top Operations Strip -->
  <header class="top-bar">
    <div class="calendar-strip" aria-label="1962 Campaign Calendar">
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

    <!-- Active Objectives Strip -->
    {#if game && game.objectives.length > 0}
      <div class="objectives-strip">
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

    <!-- Threat Level & Supplies -->
    {#if game}
      <div
        class="threat-track"
        onpointerenter={(e) =>
          hoverTip.show(
            {
              title: `Threat Level ${game.threatLevel}`,
              subtitle: `Track position ${game.threatLevelIndex + 1} / ${pack.threatTrack.length}`,
              body: `Draw ${game.threatLevel} Threat cards at the end of every turn. Escalations advance this track.`,
              meta: [
                { label: "Agents Supply", value: String(game.supplies.agents) },
                { label: "Incidents Left", value: String(game.supplies.incidentOutbreakTokens), tone: game.supplies.incidentOutbreakTokens <= 2 ? "espionage" : "neutral" },
                { label: "Safehouses", value: String(game.supplies.safehouses) },
                ...(campaign.diseaseCubeSupplyMax > 0
                  ? [{ label: "MEDUSA Cubes", value: `${game.supplies.diseaseCubes}/${campaign.diseaseCubeSupplyMax}`, tone: "medusa" as const }]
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

    <!-- Situation Room Desk Utility Tools -->
    <div class="desk-tools">
      <button
        type="button"
        class="tool-btn"
        class:active={tool === "pen"}
        onclick={() => (tool = tool === "pen" ? null : "pen")}
        onpointerenter={(e) => hoverTip.show({ title: "Map Pen", body: "Draw persistent tactical markings directly on the 1962 map." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Pen
      </button>
      <button
        type="button"
        class="tool-btn"
        class:active={tool === "eraser"}
        onclick={() => (tool = tool === "eraser" ? null : "eraser")}
        onpointerenter={(e) => hoverTip.show({ title: "Map Eraser", body: "Erase your own map strokes." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Erase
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
        onclick={() => (openGameBox = !openGameBox)}
        onpointerenter={(e) => hoverTip.show({ title: "Game Box", body: "Open the physical Game Box tray to inspect sealed Safe Deposit Boxes." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Box ({campaign.openedBoxes.length}/8)
      </button>
      <button
        type="button"
        class="tool-btn"
        disabled={session.undoDepth === 0}
        onclick={() => session.undo()}
        onpointerenter={(e) => hoverTip.show({ title: "Undo", body: `Undo last move (${session.undoDepth} reversible step${session.undoDepth === 1 ? "" : "s"}).` }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Undo
      </button>
      <button
        type="button"
        class="tool-btn"
        onclick={() => boardRef?.resetView()}
        onpointerenter={(e) => hoverTip.show({ title: "Reset Map View", body: "Re-center and reset map zoom (or double-click map)." }, e)}
        onpointerleave={() => hoverTip.hide()}
      >
        Fit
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
      {tool}
      strokes={session.strokes}
      drawColor={cssVar(SEAT_TOKENS[activeSeatColor].colorToken)}
      onSelectCity={handleSelectCity}
      onClearCity={() => (selectedCity = null)}
      onExecuteOption={executeOption}
      onOpenInfiltration={(site) => (openInfiltrationSite = site)}
      onStrokesChange={(next) => session.updateStrokes(next)}
    />

    <!-- Corner Passport Seat Slips (Floating cleanly over map margins) -->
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
                  body: "Click to view hand & act as this seat. Click Passport button to inspect booklet & travel stamps.",
                  meta: [
                    { label: "Hand", value: `${ps.hand.length} / ${ps.handLimit}` },
                    { label: "Location", value: ps.infiltration ? `Infiltrating ${ps.infiltration.site}` : pack.cityById[ps.location].name },
                    ...(alias
                      ? [{ label: "Cover Left", value: `${alias.coverTrackLength - alias.coverScratched} / ${alias.coverTrackLength}`, tone: alias.coverTrackLength - alias.coverScratched <= 2 ? ("espionage" as const) : ("neutral" as const) }]
                      : []),
                  ],
                },
                e,
              )}
            onpointermove={(e) => hoverTip.move(e)}
            onpointerleave={() => hoverTip.hide()}
          >
            <div class="slip-top">
              <span class="seat-swatch"></span>
              <strong class="slip-name">{alias?.name || ts.name}</strong>
              {#if activeAff}
                <SymbolIcon kind={activeAff} size={15} />
              {/if}
              {#if isTurn}
                <span class="turn-tag">TURN</span>
              {/if}
            </div>
            <div class="slip-mid">
              <span class="slip-city">{pack.cityById[ps.location].name}</span>
              <span class="slip-hand">{ps.hand.length}/{ps.handLimit} cards</span>
              {#if ps.actionTokens > 0}
                <span class="tok-chip"><SymbolIcon kind="action-token" size={12} /> {ps.actionTokens}</span>
              {/if}
            </div>
            <div class="slip-foot">
              {#if alias}
                <div class="mini-cover" aria-label="Cover track">
                  {#each Array.from({ length: alias.coverTrackLength }) as _, idx}
                    <span class="mini-pip" class:gone={idx < alias.coverScratched}></span>
                  {/each}
                </div>
              {:else if tempOcc}
                <span class="temp-tag">{tempOcc.name}</span>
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
          </div>
        {/each}
      </aside>
    {/if}

    <!-- Persistent Physical Game Box Tray Drawer (Desk Edge) -->
    {#if openGameBox}
      <aside class="game-box-drawer" role="dialog" aria-label="Persistent Game Box">
        <header class="box-head">
          <div>
            <span class="eyebrow">PERSISTENT DESK KIT</span>
            <h3>GAME BOX TRAY</h3>
          </div>
          <button type="button" class="close-x" onclick={() => (openGameBox = false)}>×</button>
        </header>
        <div class="box-grid">
          {#each SAFE_BOXES as boxId (boxId)}
            {@const isOpen = campaign.openedBoxes.includes(boxId)}
            {@const isDestroyed = boxId === "0005" && campaign.destroyedBox0005}
            <div class="safe-slot" class:opened={isOpen} class:destroyed={isDestroyed}>
              <span class="box-num">{boxId}</span>
              <small>{isDestroyed ? "DESTROYED" : isOpen ? "OPENED" : "SEALED"}</small>
            </div>
          {/each}
          <div class="safe-slot mystery" class:opened={campaign.openedBoxes.includes("0003")}>
            <span class="box-num">{campaign.openedBoxes.includes("0003") ? "0003" : "????"}</span>
            <small>{campaign.openedBoxes.includes("0003") ? "FALSE BOTTOM" : "EMPTY SLOT"}</small>
          </div>
        </div>
        {#if campaign.door14State === "ignored"}
          <div class="door14-reminder">
            <span>New Zealand Briefcase (Door 14) still waiting:</span>
            <button
              type="button"
              onclick={() => session.dispatch({ type: "RESOLVE_DOOR_14", player: session.viewer, choice: "open" })}
            >
              Open
            </button>
            <button
              type="button"
              onclick={() => session.dispatch({ type: "RESOLVE_DOOR_14", player: session.viewer, choice: "blow-up" })}
            >
              Blow Up
            </button>
          </div>
        {/if}
      </aside>
    {/if}

    <!-- Blueprint Compound View (opens on click or button when infiltrating) -->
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
  </main>

  <!-- Bottom Tabletop Dock: Player Deck | Active Hand & Anchored Action Bar | Threat Deck -->
  {#if game}
    <footer class="bottom-dock">
      <!-- Left: Player Deck & Discard -->
      <div class="deck-cluster">
        <button
          type="button"
          class="deck-tile player-deck"
          onclick={() => (openDiscardModal = "player")}
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: "Player Deck",
                subtitle: `${game.playerDeckCount} cards remaining (~${deckTelemetry.turnsLeft} turns)`,
                body: "Click to inspect Player Discard pile.",
                meta: [
                  { label: "Est. Escalation Odds", value: `${deckTelemetry.escalationPct}%`, tone: deckTelemetry.escalationPct >= 40 ? "espionage" : "attention" },
                  { label: "Discard Pile", value: `${game.playerDiscard.length} cards` },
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

      <!-- Center: Anchored Turn Controls + Active Agent Hand -->
      <div class="center-console">
        <div class="phase-action-bar">
          <div class="phase-pill">
            <span class="phase-dot"></span>
            <strong>{phaseLabel}</strong>
            <span class="who-tag">{viewerName}</span>
          </div>

          <div class="action-buttons">
            <!-- Primary Setup / Turn Progression Controls -->
            {#each primaryPhaseOptions as opt (opt.key)}
              <button type="button" class="cta-btn" onclick={() => executeOption(opt)}>
                {opt.label}
              </button>
            {/each}

            <!-- If currently inside a compound, offer immediate Blueprint jump -->
            {#if activePawnSite}
              <button
                type="button"
                class="bp-jump-btn"
                onclick={() => (openInfiltrationSite = activePawnSite)}
              >
                <SymbolIcon kind="infiltration" size={14} />
                View {pack.sites[activePawnSite].name} Blueprint
              </button>
            {/if}

            <!-- Quick local actions -->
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

        <!-- Active Seat Hand Fan -->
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

      <!-- Right: Threat Deck & Threat Discard -->
      <div class="deck-cluster">
        <button
          type="button"
          class="deck-tile threat-deck"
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
                    ? [{ label: "Tracked Top", value: game.peekedThreatCards.map((t) => pack.cityById[t.city].name).join(" → "), tone: "attention" as const }]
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
          onclick={() => (openDiscardModal = "threat")}
          onpointerenter={(e) =>
            hoverTip.show(
              {
                title: "Threat Discard Memory",
                subtitle: `${game.threatDiscard.length} exposed/intensified threats`,
                body:
                  game.threatDiscard.length > 0
                    ? game.threatDiscard
                        .slice(-6)
                        .reverse()
                        .map((c) => pack.cityById[c.city].name)
                        .join(", ")
                    : "No Threat cards discarded yet.",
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

  <!-- Expandable All Legal Moves Drawer (strictly engine-derived options) -->
  {#if showActionDrawer && (actionOptions.length > 0 || eventOptions.length > 0)}
    <aside class="moves-drawer" role="dialog" aria-label="All Legal Moves">
      <header class="box-head">
        <div>
          <span class="eyebrow">SINGLE LEGALITY ORACLE</span>
          <h3>ALL LEGAL MOVES ({actionOptions.length + eventOptions.length})</h3>
        </div>
        <button type="button" class="close-x" onclick={() => (showActionDrawer = false)}>×</button>
      </header>
      <div class="moves-list">
        {#if eventOptions.length > 0}
          <span class="group-lbl">EVENTS</span>
          {#each eventOptions as opt (opt.key)}
            <button
              type="button"
              class="move-row event-row"
              onclick={() => {
                executeOption(opt);
                showActionDrawer = false;
              }}
            >
              {opt.label}
            </button>
          {/each}
        {/if}
        <span class="group-lbl">ACTIONS</span>
        {#each actionOptions as opt (opt.key)}
          <button
            type="button"
            class="move-row"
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

  <!-- Tabletop Spread Modal for Player / Threat Discard Inspection -->
  {#if openDiscardModal && game}
    <div class="spread-layer">
      <div class="spread-panel" role="dialog" aria-label="Card Discard Spread">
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
    </div>
  {/if}

  <!-- Campaign Readings Queue (takes priority over decisions so players read briefings first) -->
  {#if session.readingQueue.length > 0}
    <ReadingOverlay
      reading={session.readingQueue[0]!}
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

  <ScanPeek
    refId={scanPeek?.refId ?? null}
    label={scanPeek?.label}
    onclose={() => (scanPeek = null)}
  />

  <HoverDossier />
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
    grid-template-rows: 3.1rem 1fr 9.2rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
  }

  .situation-room.is-finale {
    box-shadow: inset 0 0 90px color-mix(in srgb, var(--signal-espionage-deep) 24%, transparent);
  }

  /* Top Operations Strip */
  .top-bar {
    position: relative;
    z-index: var(--z-bar);
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0 0.75rem;
    background: var(--surface-chrome);
    border-bottom: 1px solid var(--border-strong);
    overflow: hidden;
  }

  .calendar-strip {
    display: flex;
    gap: 0.16rem;
    flex-shrink: 0;
  }

  .cal-cell {
    padding: 0.2rem 0.34rem;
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

  .objectives-strip {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }

  .threat-track {
    display: flex;
    align-items: center;
    gap: 0.28rem;
    padding: 0.22rem 0.5rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-subtle);
    flex-shrink: 0;
  }

  .track-lbl {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    color: var(--ink-muted);
    margin-right: 0.15rem;
  }

  .threat-pip {
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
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
    gap: 0.2rem;
    margin-left: 0.3rem;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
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
    gap: 0.3rem;
    flex-shrink: 0;
  }

  .tool-btn {
    padding: 0.26rem 0.52rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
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

  .seat-rail {
    position: absolute;
    top: 0.6rem;
    left: 0.65rem;
    z-index: var(--z-hud);
    display: flex;
    flex-direction: column;
    gap: 0.42rem;
    pointer-events: none;
  }

  .seat-slip {
    pointer-events: auto;
    width: 12.6rem;
    padding: 0.42rem 0.55rem;
    background: var(--surface-panel);
    border: 1px solid var(--border-strong);
    border-left: 4px solid var(--seat-col);
    box-shadow: var(--shadow-slip);
    backdrop-filter: blur(6px);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 0.24rem;
    transition: border-color var(--duration-fast) var(--ease-mechanical);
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
  .slip-mid,
  .slip-foot {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .seat-swatch {
    width: 0.65rem;
    height: 0.65rem;
    border-radius: 50%;
    background: var(--seat-col);
    border: 1px solid var(--ink-primary);
    flex-shrink: 0;
  }

  .slip-name {
    font-family: var(--font-display);
    font-size: 0.88rem;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    margin-right: auto;
    white-space: nowrap;
  }

  .turn-tag {
    padding: 0.06rem 0.26rem;
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    font-weight: 700;
  }

  .slip-mid {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    color: var(--ink-muted);
    justify-content: space-between;
  }

  .tok-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    color: var(--signal-attention);
    font-weight: 700;
  }

  .slip-foot {
    justify-content: space-between;
  }

  .mini-cover {
    display: flex;
    gap: 2px;
  }

  .mini-pip {
    width: 6px;
    height: 8px;
    background: var(--surface-cover-foil);
    border-radius: 1px;
  }

  .mini-pip.gone {
    background: transparent;
    border: 1px solid var(--signal-espionage);
  }

  .temp-tag {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    color: var(--ink-muted);
  }

  .open-pp-btn {
    padding: 0.12rem 0.38rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    cursor: pointer;
  }

  .open-pp-btn:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  /* Bottom Tabletop Dock */
  .bottom-dock {
    position: relative;
    z-index: var(--z-dock);
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: stretch;
    gap: 0.7rem;
    padding: 0.45rem 0.75rem;
    background: var(--surface-chrome);
    border-top: 1px solid var(--border-strong);
    overflow: hidden;
  }

  .deck-cluster {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .deck-tile {
    width: 5.1rem;
    height: 7.4rem;
    padding: 0.45rem;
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
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-muted);
  }

  .deck-tile strong {
    font-family: var(--font-display);
    font-size: 2rem;
    line-height: 1;
  }

  .deck-tile small {
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    color: var(--signal-attention);
  }

  .center-console {
    min-width: 0;
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 0.35rem;
  }

  .phase-action-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.55rem;
    min-width: 0;
  }

  .phase-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.22rem 0.6rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-strong);
    flex-shrink: 0;
  }

  .phase-dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--signal-attention);
  }

  .phase-pill strong {
    font-family: var(--font-display);
    font-size: 0.88rem;
    letter-spacing: 0.05em;
  }

  .who-tag {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-muted);
  }

  .action-buttons {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    overflow: hidden;
    flex-wrap: nowrap;
  }

  .cta-btn {
    padding: 0.3rem 0.72rem;
    border: 1.5px solid var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.9rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
    white-space: nowrap;
  }

  .act-btn,
  .more-btn,
  .bp-jump-btn {
    padding: 0.26rem 0.58rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .bp-jump-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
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
    align-items: flex-end;
    justify-content: center;
    gap: 0.38rem;
    min-height: 0;
    padding-top: 0.15rem;
  }

  .empty-hand {
    margin: auto;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  /* Floating Drawers */
  .game-box-drawer,
  .moves-drawer {
    position: absolute;
    right: 0.85rem;
    z-index: var(--z-menu);
    width: 22rem;
    max-height: calc(100% - 1.6rem);
    padding: 0.85rem;
    background: var(--surface-panel);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    backdrop-filter: blur(8px);
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }

  .game-box-drawer {
    top: 0.85rem;
  }

  .moves-drawer {
    bottom: 9.8rem;
    position: fixed;
    max-height: 24rem;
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
    font-size: 1.1rem;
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

  .box-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.4rem;
  }

  .safe-slot {
    padding: 0.55rem 0.35rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .safe-slot.opened {
    border-color: var(--signal-positive);
    background: color-mix(in srgb, var(--signal-positive) 16%, var(--surface-chrome));
  }

  .safe-slot.destroyed {
    border-color: var(--signal-espionage);
    opacity: 0.55;
    text-decoration: line-through;
  }

  .safe-slot.mystery {
    border-style: dashed;
  }

  .box-num {
    font-family: var(--font-typewriter);
    font-size: 0.85rem;
    font-weight: 700;
  }

  .safe-slot small {
    font-family: var(--font-typewriter);
    font-size: 0.54rem;
    color: var(--ink-muted);
  }

  .door14-reminder {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
    padding-top: 0.45rem;
    border-top: 1px dashed var(--border-subtle);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
  }

  .door14-reminder button {
    padding: 0.2rem 0.5rem;
    border: 1px solid var(--signal-attention);
    background: transparent;
    color: var(--signal-attention);
    cursor: pointer;
  }

  .moves-list {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    overflow-y: auto;
  }

  .group-lbl {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--ink-muted);
    margin-top: 0.25rem;
  }

  .move-row {
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--border-subtle);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    text-align: left;
    font-size: 0.78rem;
    cursor: pointer;
  }

  .move-row:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .event-row {
    border-left: 3px solid var(--signal-classified);
  }

  .spread-layer {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 72%, transparent);
    padding: 1.5rem;
  }

  .spread-panel {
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
</style>
