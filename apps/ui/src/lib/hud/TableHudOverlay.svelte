<script module lang="ts">
  export type { HudEra } from "./hudData.ts";
</script>

<script lang="ts">
  import { pack, type CityId, type PassportColor } from "@repo/game";
  import { placeSeats, type SeatCorner } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, untrack } from "svelte";
  import { agentRoster, loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paintCityCard } from "#lib/cards/cityCard.ts";
  import { paintSymptomCard } from "#lib/cards/deckCards.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import Desk from "#lib/scene/Desk.svelte";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { Table } from "#lib/scene/table.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { anchoredTopLayer } from "#lib/surfaces/portal.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import {
    buildSeason0Actions,
    ERA_CONFIG,
    type CardUseOffer,
    type HudEra,
    type PaintedHandCard,
    type Season0ActionRow,
    type TurnStepEntry,
  } from "./hudData.ts";
  import OperativeActionPanel from "./OperativeActionPanel.svelte";
  import OperativeCorner from "./OperativeCorner.svelte";
  import OperativeHandDock from "./OperativeHandDock.svelte";

  let {
    palette,
    models,
    mapBase,
    initialSymptomArt,
    era = "april",
    seatCount = 4,
  }: {
    palette: Palette;
    models: DeskModels;
    mapBase: HTMLImageElement;
    initialSymptomArt?: HTMLImageElement;
    era?: HudEra;
    seatCount?: 2 | 3 | 4;
  } = $props();

  const table = new Table();
  let hudHidden = $state(false);
  let actionsLeft = $state(4);
  let actionsOpen = $state(false);
  let viewedSeat = $state<PassportColor | null>(null);
  let actionHistory = $state<
    { kind: "stage" | "local"; prevActions: number; seqName?: string; stageUndoDepth?: number }[]
  >([]);
  let turnSteps = $state<TurnStepEntry[]>([]);
  let nextStepId = 1;
  let logOpen = $state(false);
  let lastNotice = $state<string | null>(null);
  let actionsBtnEl = $state<HTMLElement | null>(null);
  let missionStripEl = $state<HTMLElement | null>(null);
  let loadedSymptomArt = $state.raw<HTMLImageElement | undefined>(undefined);
  const symptomArt = $derived(initialSymptomArt ?? loadedSymptomArt);

  onMount(async () => {
    if (!initialSymptomArt) {
      loadedSymptomArt = await loadImageAsset("/art/cards/symptom-memory.webp").catch(() => undefined);
    }
  });

  const config = $derived(ERA_CONFIG[era]);
  const visibleSeats = $derived(SEATS.slice(0, seatCount));
  const homeSeat = $derived<PassportColor>(visibleSeats.includes("green") ? "green" : visibleSeats[0]!);
  const seatAtCorner = $derived(placeSeats(visibleSeats, homeSeat));
  const cornerBySeat = $derived.by(() => {
    const out: Partial<Record<PassportColor, SeatCorner>> = {};
    for (const [corner, seat] of seatAtCorner) out[seat] = corner;
    return out;
  });

  const dockSeat = $derived<PassportColor>(
    viewedSeat && visibleSeats.includes(viewedSeat) ? viewedSeat : table.inHand,
  );
  const activeIdentity = $derived(agentRoster[table.inHand]);
  const activeSeatAccent = $derived(
    table.inHand === "black"
      ? "var(--seat-black)"
      : table.inHand === "white"
        ? "var(--seat-white)"
        : `var(--seat-${table.inHand})`,
  );
  const dockIdentity = $derived(agentRoster[dockSeat]);

  // Cache painted canvas data URLs per card so switching seats or eras never repaints identical city cards.
  const paintedCardCache = new Map<string, string>();
  function paintCardSrc(
    key: string,
    painter: () => HTMLCanvasElement,
  ): string {
    const cached = paintedCardCache.get(key);
    if (cached) return cached;
    const url = painter().toDataURL("image/png");
    paintedCardCache.set(key, url);
    return url;
  }

  const handsBySeat = $derived.by(() => {
    const symArt = symptomArt;
    const result = {} as Record<PassportColor, PaintedHandCard[]>;
    for (const seat of SEATS) {
      const specs = config.seatHands[seat];
      result[seat] = specs.map((spec) => {
        if (spec.kind === "city") {
          const def = pack.cityById[spec.city];
          return {
            id: `${seat}-${spec.id}`,
            kind: "city",
            label: def.name,
            city: spec.city,
            region: def.region,
            affiliation: def.affiliation,
            src: paintCardSrc(`city:${spec.city}`, () => paintCityCard(palette, mapBase, spec.city)),
          };
        }
        return {
          id: `${seat}-${spec.id}`,
          kind: "symptom",
          label: `Symptom · ${spec.title}`,
          symptom: true,
          rule: spec.rule,
          src: paintCardSrc(`sym:${spec.id}:${Boolean(symArt)}`, () =>
            paintSymptomCard(palette, symArt, spec.title, spec.rule, spec.severity),
          ),
        };
      });
    }
    return result;
  });

  const activeHand = $derived(handsBySeat[table.inHand]);
  const dockHand = $derived(handsBySeat[dockSeat]);

  const season0Actions = $derived(
    buildSeason0Actions({
      era,
      seat: table.inHand,
      at: table.at,
      visibleSeats,
      hand: activeHand,
      pieces: config.pieces,
      actionsLeft,
    }),
  );

  // Keep 3D Threat Level track, unlocked stacked passports (1/2/3), and seat corner positions synchronized atomically.
  $effect(() => {
    const slot = config.threatSlot;
    const stackCount = config.passportStackCount;
    const corners = cornerBySeat;
    const seats = visibleSeats;
    untrack(() => {
      const stackOrCornerChanged =
        table.passportStackCount !== stackCount ||
        seats.some((seat) => table.seatCorners[seat] !== corners[seat]);
      table.configurePassports(stackCount, corners, { threatSlot: slot });
      if (stackOrCornerChanged) {
        actionHistory = [];
        turnSteps = [];
        actionsLeft = 4;
      }
      if (!seats.includes(table.inHand)) {
        if (table.open) table.closePassport();
        table.pickPawn(seats[0]!);
      }
      if (viewedSeat && !seats.includes(viewedSeat)) {
        viewedSeat = null;
      }
    });
  });

  function toggleActions() {
    if (!actionsOpen && table.open) table.closePassport();
    actionsOpen = !actionsOpen;
  }

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.key === "z" || event.key === "Z") {
      event.preventDefault();
      handleUndo();
    } else if (event.key === "a" || event.key === "A") {
      event.preventDefault();
      toggleActions();
    } else if (event.key === "Escape") {
      if (table.open) table.closePassport();
      else if (actionsOpen) actionsOpen = false;
      else if (logOpen) logOpen = false;
    }
  }

  function spendMoveToCity(city: CityId, actionLabel: string, symbol: TurnStepEntry["symbol"]) {
    if (table.open) table.closePassport();
    const prevActions = actionsLeft;
    table.clickCity(city);
    const seqName = table.stage.log[0]?.lines[0]?.split(":")[0]?.trim() ?? "";
    actionHistory = [...actionHistory, { kind: "stage", prevActions, seqName }];
    actionsLeft = Math.max(0, actionsLeft - 1);
    turnSteps = [...turnSteps, { id: nextStepId++, label: actionLabel, symbol }];
    lastNotice = `${actionLabel} (${actionsLeft} of 4 actions left)`;
    soundscape.playFoley("paper-slide");
  }

  function spendLocalAction(actionLabel: string, symbol: TurnStepEntry["symbol"], notice: string) {
    const prevActions = actionsLeft;
    const stageUndoDepth = table.stage.undoDepth;
    actionHistory = [...actionHistory, { kind: "local", prevActions, stageUndoDepth }];
    actionsLeft = Math.max(0, actionsLeft - 1);
    turnSteps = [...turnSteps, { id: nextStepId++, label: actionLabel, symbol }];
    lastNotice = notice;
    soundscape.playFoley("paper-slide");
  }

  function playHandCard(idx: number) {
    const card = dockHand[idx];
    if (!card) return;
    if (dockSeat !== table.inHand) {
      soundscape.playFoley("radio-click");
      lastNotice = `Inspecting ${dockIdentity.surname}'s hand — ${activeIdentity.surname} is active.`;
      return;
    }
    if (card.symptom) {
      soundscape.playFoley("radio-click");
      lastNotice = "Rule refusal: Symptom cards cannot be discarded or played as flights.";
      return;
    }
    if (!card.city) return;
    if (table.at[table.inHand] === card.city) {
      soundscape.playFoley("radio-click");
      lastNotice = `${activeIdentity.surname} is already stationed in ${card.label}.`;
      return;
    }
    if (card.affiliation === "soviet") {
      soundscape.playFoley("radio-click");
      lastNotice = `Rule refusal: Commercial Flight cannot land in Soviet city ${card.label}.`;
      return;
    }
    if (actionsLeft <= 0) {
      soundscape.playFoley("radio-click");
      lastNotice = "No actions remaining this turn — click End Turn or Undo Z.";
      return;
    }
    spendMoveToCity(card.city, `Fly · ${card.label}`, card.affiliation ?? "allied");
  }

  function useHandCardOffer(idx: number, offer: CardUseOffer) {
    if (offer.disabled) return;
    if (offer.actionKind === "fly" && offer.city) {
      playHandCard(idx);
      return;
    }
    if (offer.actionKind === "safehouse" && offer.city) {
      if (actionsLeft <= 0) return;
      const name = pack.cityById[offer.city].name;
      spendLocalAction(`Safehouse · ${name}`, "safehouse", `Established Safehouse in ${name}`);
      return;
    }
    if (offer.actionKind === "unrecorded") {
      const dest = pack.cities.find((c) => c.id !== table.at[table.inHand])?.id;
      if (dest) spendMoveToCity(dest, `Unrecorded · ${pack.cityById[dest].name}`, "action");
    }
  }

  function executeActionRow(row: Season0ActionRow) {
    if (!row.legal || actionsLeft <= 0) return;
    actionsOpen = false;
    if (row.targetCity) {
      spendMoveToCity(row.targetCity, row.label, row.symbol);
      return;
    }
    spendLocalAction(row.label, row.symbol, `${row.label} (${Math.max(0, actionsLeft - 1)} of 4 actions left)`);
  }

  function formatFieldLog(raw: string): string {
    const undoMatch = raw.match(/^Undo:\s*"([^"]+)"/i);
    if (undoMatch) return `Reversed: ${undoMatch[1]}`;
    return raw.replace(/:\s*\d+\s*ms.*$/i, "").trim();
  }

  function handleUndo() {
    const top = actionHistory[actionHistory.length - 1];
    if (top?.kind === "local" && top.stageUndoDepth === table.stage.undoDepth) {
      actionHistory = actionHistory.slice(0, -1);
      actionsLeft = top.prevActions;
      turnSteps = turnSteps.slice(0, -1);
      lastNotice = `Action reversed (${actionsLeft} of 4 actions remaining)`;
      soundscape.playFoley("paper-slide");
      return;
    }
    if (!table.stage.canUndo) return;
    table.undo();
    const undoneLine = table.stage.log[0]?.lines[0] ?? "";
    const undoneName = undoneLine.match(/^Undo:\s*"([^"]+)"/i)?.[1]?.trim() ?? "";
    if (top?.kind === "stage" && (!top.seqName || top.seqName === undoneName)) {
      actionHistory = actionHistory.slice(0, -1);
      actionsLeft = top.prevActions;
      turnSteps = turnSteps.slice(0, -1);
      lastNotice = `Action reversed (${actionsLeft} of 4 actions remaining)`;
    } else {
      lastNotice = undoneName ? `Reversed: ${undoneName}` : "Last desk step reversed";
    }
    soundscape.playFoley("paper-slide");
  }

  function endTurn() {
    if (table.open) table.closePassport();
    actionsLeft = 4;
    actionHistory = [];
    turnSteps = [];
    viewedSeat = null;
    actionsOpen = false;
    const nextIdx = (visibleSeats.indexOf(table.inHand) + 1) % visibleSeats.length;
    const nextSeat = visibleSeats[nextIdx]!;
    table.pickPawn(nextSeat);
    lastNotice = `Turn handed to ${agentRoster[nextSeat].surname}`;
    soundscape.playFoley("paper-slide");
  }

  function selectCorner(seat: PassportColor) {
    viewedSeat = seat === table.inHand ? null : seat;
    soundscape.playFoley("radio-click");
  }

  const cornersOrder: readonly SeatCorner[] = ["tl", "tr", "bl", "br"];
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div
  class="hud-stage"
  {@attach feedback("TableHudOverlay", () => ({
    era,
    seatCount,
    inHand: table.inHand,
    dockSeat,
    actionsLeft,
    hudHidden,
    openPassport: table.open,
    threatSlot: table.threatSlot,
    passportStackCount: table.passportStackCount,
  }))}
>
  <!-- Shared canonical region pattern definitions reused by every corner mini-card -->
  <svg class="hud-pattern-defs" aria-hidden="true">
    <defs>
      <RegionPatternDefs prefix="hud-mini" />
    </defs>
  </svg>

  <!-- REAL 3D Desk with corner-stacked unlocked passports, pawns, and 3D tracks -->
  <Desk
    {table}
    {palette}
    {models}
    {mapBase}
    ambient="auto"
    boardPieces={config.pieces}
    satellites={config.satellites}
    {visibleSeats}
  />

  {#if !hudHidden}
    <!-- TOP CENTER WALNUT MARGIN: Tight fit-content Manila Mission Slip cleanly between TL and TR 3D passport stacks -->
    <div class="top-center-band">
      <div bind:this={missionStripEl} class="mission-slip-wrap">
        <PaperSheet {palette} stock="manila" tilt={-0.35} seed={29}>
          <aside
            class="mission-strip"
            aria-label="Active mission objectives"
            {@attach feedback("MissionStrip", () => ({ month: config.shortMonth, objectives: config.objectives.length }))}
          >
            <div class="strip-row-primary">
              <span class="strip-month">{config.shortMonth}</span>
              <span class="strip-sep" aria-hidden="true">·</span>
              {#each config.objectives as obj (obj.title)}
                <InspectSlip {palette} stamp={config.month} headline={obj.title} compact>
                  <p class="slip-text">
                    {#if obj.progress.includes("/")}
                      <strong>{obj.progress}</strong> complete
                    {:else}
                      <strong>{obj.progress}</strong>
                    {/if}
                  </p>
                  {#snippet trigger()}
                    <span
                      class="mission-chip"
                      {@attach feedback("MissionObjective", () => ({ title: obj.title, progress: obj.progress }))}
                    >
                      <InlineSymbol id="target" size="sm" />
                      <span>{obj.short}</span>
                      <b>{obj.progress}</b>
                    </span>
                  {/snippet}
                </InspectSlip>
              {/each}
            </div>

            <div class="strip-row-ledger">
              {#if config.restriction}
                <InspectSlip {palette} stamp="RESTRICTION" headline={config.restriction} tone="refusal" compact>
                  <p class="slip-text">Active evaluation restriction · bypass with Help from Sabik.</p>
                  {#snippet trigger()}
                    <span
                      class="restriction-tag"
                      {@attach feedback("RestrictionBadge", () => ({ restriction: config.restriction }))}
                    >
                      OVERSIGHT
                    </span>
                  {/snippet}
                </InspectSlip>
              {/if}
              <span class="ledger-item" {@attach feedback("FundingCounter", () => ({ funding: config.funding }))}>
                FUND <b>{config.funding}</b>
              </span>
              <span
                class="ledger-item"
                data-warn={config.incidents >= 4}
                {@attach feedback("IncidentsCounter", () => ({ incidents: config.incidents }))}
              >
                INC <b>{config.incidents}/8</b>
              </span>
              <span class="strip-sep" aria-hidden="true">|</span>
              <button
                type="button"
                class="ledger-link"
                aria-pressed={soundscape.muted}
                onclick={() => soundscape.setMuted(!soundscape.muted)}
              >
                {soundscape.muted ? "MUTED" : "SOUND"}
              </button>
              <button
                type="button"
                class="ledger-link"
                aria-pressed={logOpen}
                onclick={() => (logOpen = !logOpen)}
              >
                LOG
              </button>
              <button type="button" class="ledger-link" onclick={() => (hudHidden = true)}>
                CLEAR
              </button>
            </div>
          </aside>
        </PaperSheet>
      </div>
    </div>

    <!-- Direct 3D Player Deck Hover Telemetry & Click-to-Draw (suppressed while a drawn 3D card is lifted!) -->
    {#if table.held === null && table.open === null}
      <div class="deck-odds-hotspot">
        <InspectSlip
          {palette}
          stamp={`PLAYER DECK · ${table.deck.length}`}
          headline="Deck & Threat Odds"
          placement="top"
          compact
        >
          <p class="slip-text">
            <strong>{table.deck.length}</strong> left · 18% Escalation · Top Threat: East Berlin, Cairo, Lagos, Havana. Click to draw.
          </p>
          {#snippet trigger()}
            <button
              type="button"
              class="deck-hit-area"
              aria-label="Draw from Player Deck"
              onclick={() => table.clickDeck()}
            ></button>
          {/snippet}
        </InspectSlip>
      </div>
    {/if}

    <!-- Optional Turn Event Slip anchored dynamically beneath the mission strip in the Top Layer -->
    {#if logOpen}
      <div
        class="log-anchor"
        {@attach anchoredTopLayer(() => missionStripEl, { align: "center", placement: "bottom", gap: "1-5" })}
      >
        <PaperSheet {palette} stock="security" elevated tilt={0.3} seed={71}>
          <div class="log-slip" {@attach feedback("FieldLogSlip", () => ({ entries: table.stage.log.length }))}>
            <span class="obj-kicker">RECENT FIELD LOG</span>
            {#if lastNotice && lastNotice !== formatFieldLog(table.stage.log[0]?.lines[0] ?? "")}
              <p class="log-highlight">{lastNotice}</p>
            {/if}
            {#each table.stage.log.slice(0, 3) as item (item.id)}
              <p>{formatFieldLog(item.lines[0] ?? "")}</p>
            {:else}
              {#if !lastNotice}
                <p>Click any stacked 3D passport or hand card to act.</p>
              {/if}
            {/each}
          </div>
        </PaperSheet>
      </div>
    {/if}

    <!-- FOUR SEASON 2-ADAPTED OPERATIVE CORNERS (tl, tr, bl, br) -->
    {#each cornersOrder as place (place)}
      {@const seat = seatAtCorner.get(place)}
      {#if seat}
        <div
          class="corner-slot {place}"
          class:with-controls={place === "br"}
          class:tucked={place === "br" && table.held !== null}
          inert={place === "br" && table.held !== null}
        >
          <OperativeCorner
            {palette}
            {seat}
            identity={agentRoster[seat]}
            {place}
            city={table.at[seat]}
            {era}
            cards={handsBySeat[seat]}
            unlockedCount={config.passportStackCount}
            active={table.inHand === seat}
            selected={viewedSeat === seat}
            showHand={seat !== dockSeat}
            suppressPeek={table.open !== null || table.held !== null}
            {actionsLeft}
            turnSteps={table.inHand === seat ? turnSteps : []}
            onselect={() => selectCorner(seat)}
            onopenpassport={() => table.togglePassport(seat)}
          />

          {#if place === "br"}
            <div
              class="turn-controls"
              role="group"
              aria-label="Turn controls"
              {@attach feedback("TurnControls", () => ({
                active: table.inHand,
                actionsLeft,
                canUndo: table.stage.canUndo,
                actionsOpen,
              }))}
            >
              <button
                bind:this={actionsBtnEl}
                type="button"
                class="turn-btn"
                aria-expanded={actionsOpen}
                onclick={toggleActions}
              >
                Actions
              </button>
              <button
                type="button"
                class="turn-btn"
                disabled={!table.stage.canUndo && !actionHistory.some((entry) => entry.kind === "local")}
                onclick={handleUndo}
              >
                Undo Z
              </button>
              <button type="button" class="turn-btn primary" onclick={endTurn}>
                End Turn
              </button>
            </div>
          {/if}
        </div>
      {/if}
    {/each}

    {#if turnSteps.length > 0 && table.held === null && table.open === null}
      <ol class="center-turn-steps" style:--active-seat-col={activeSeatAccent} aria-label="Turn steps taken">
        {#each turnSteps.slice(-2) as step (step.id)}
          <li>
            <InlineSymbol id={step.symbol} size="xs" />
            <b>{step.label}</b>
          </li>
        {/each}
      </ol>
    {/if}

    <!-- BOTTOM-CENTER FANNED HAND DOCK (boxless lifted Season 0 cards + card-use tags) -->
    <OperativeHandDock
      seat={dockSeat}
      surname={dockIdentity.surname}
      activeSeat={table.inHand}
      activeSurname={activeIdentity.surname}
      currentCity={table.at[dockSeat]}
      cards={dockHand}
      pieces={config.pieces}
      {actionsLeft}
      tucked={table.held !== null || table.open !== null}
      onplaycard={playHandCard}
      onusecard={useHandCardOffer}
      onreturnactive={() => (viewedSeat = null)}
    />

    {#if actionsOpen}
      <OperativeActionPanel
        {palette}
        anchor={() => actionsBtnEl}
        surname={activeIdentity.surname}
        actions={season0Actions}
        onchoose={executeActionRow}
        onclose={() => (actionsOpen = false)}
      />
    {/if}
  {:else}
    <button type="button" class="restore-hud" onclick={() => (hudHidden = false)}>
      Restore Tabletop HUD
    </button>
  {/if}
</div>

<style>
  .hud-stage {
    position: relative;
    width: 100%;
    height: clamp(30rem, calc(100vh - 8rem), 44.5rem);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    overflow: clip;
    container: hud / inline-size;
  }

  .hud-pattern-defs {
    position: absolute;
    width: 0;
    height: 0;
    pointer-events: none;
  }

  /* Centered top walnut band: tight fit-content paper slip with walnut margin on both sides between TL and TR 3D passport stacks */
  .top-center-band {
    position: absolute;
    left: 50%;
    top: 0.2rem;
    transform: translateX(-50%);
    z-index: var(--z-hud);
    pointer-events: none;
    display: flex;
    justify-content: center;
  }

  .mission-slip-wrap {
    pointer-events: auto;
    width: fit-content;
  }

  .mission-strip {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-0-5);
    padding: var(--space-0-5) var(--space-2) var(--space-1);
    color: var(--ink-paper);
  }

  .strip-row-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
  }

  .strip-row-ledger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1-5);
    padding-top: var(--space-0-5);
    border-top: 1px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
  }

  .strip-month {
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--surface-blueprint-deep);
    white-space: nowrap;
  }

  .strip-sep {
    color: var(--ink-paper-muted);
    opacity: 0.5;
    font-weight: 700;
  }

  .mission-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-0-5) var(--space-1);
    background: var(--surface-map-margin);
    border: 1.2px solid var(--border-paper);
    color: var(--ink-paper);
    font-size: var(--font-size-label);
    font-weight: 600;
    line-height: 1.18;
    white-space: nowrap;
    cursor: help;
  }

  .mission-chip b {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--surface-blueprint-deep);
  }

  .restriction-tag {
    display: inline-block;
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.06em;
    white-space: nowrap;
    cursor: help;
  }

  .ledger-item {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .ledger-item b {
    color: var(--ink-paper);
    font-size: var(--font-size-telemetry);
  }

  .ledger-item[data-warn="true"] b {
    color: var(--signal-espionage-deep);
  }

  .ledger-link {
    padding: var(--space-0-5) var(--space-1);
    background: transparent;
    border: 0;
    border-bottom: 1.5px solid transparent;
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .ledger-link:hover,
  .ledger-link[aria-pressed="true"] {
    border-bottom-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  /* Anchored over the 3D Player Deck in the Southern Indian Ocean */
  .deck-odds-hotspot {
    position: absolute;
    left: 61.8%;
    top: 66.5%;
    z-index: var(--z-hud);
  }

  .deck-hit-area {
    width: 3.9rem;
    height: 4.9rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .log-anchor {
    position: fixed;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: visible;
    z-index: var(--z-tooltip);
    width: 20rem;
  }

  .log-slip {
    padding: var(--space-2) var(--space-3);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-1);
  }

  .obj-kicker {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .log-slip p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.36;
  }

  .log-highlight {
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  /* Four Season 2-style Corner Slots */
  .corner-slot {
    position: absolute;
    z-index: var(--z-hud);
    display: flex;
    flex-direction: column;
    gap: var(--space-1-5);
    pointer-events: none;
  }

  .corner-slot.tl {
    top: 0.42rem;
    left: 0.48rem;
    align-items: flex-start;
  }

  .corner-slot.tr {
    top: 0.42rem;
    right: 0.48rem;
    align-items: flex-end;
  }

  .corner-slot.bl {
    bottom: 0.42rem;
    left: 0.48rem;
    align-items: flex-start;
  }

  .corner-slot.br {
    bottom: 0.34rem;
    right: 0.48rem;
    align-items: flex-end;
    z-index: var(--z-pick);
    transition:
      transform var(--duration-standard) var(--ease-mechanical),
      opacity var(--duration-fast) var(--ease-mechanical);
  }

  .corner-slot.br.tucked {
    opacity: 0;
    transform: translateY(1.8rem);
    pointer-events: none;
  }

  .corner-slot.br.tucked :global(*) {
    pointer-events: none;
  }

  @container hud (width < 1040px) {
    .corner-slot.br {
      bottom: 0.22rem;
      gap: var(--space-1);
    }
  }

  .turn-controls {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  .center-turn-steps {
    position: absolute;
    left: 50%;
    bottom: 6.1rem;
    transform: translateX(-50%);
    z-index: var(--z-hud);
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
    pointer-events: none;
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  .hud-stage:has(:global(.hand-dock .slot:hover)) .center-turn-steps {
    opacity: 0;
  }

  .center-turn-steps li {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-0-5) var(--space-2);
    background: color-mix(in srgb, var(--surface-manila) 94%, transparent);
    border-left: 3px solid var(--active-seat-col, var(--seat-green));
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    font-family: var(--font-ui);
    font-size: var(--font-size-sm);
    font-weight: 700;
    white-space: nowrap;
  }

  .turn-btn,
  .restore-hud {
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--surface-panel-solid);
    border: 1.5px solid var(--border-strong);
    color: var(--ink-primary);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.04em;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .turn-btn:hover:not(:disabled),
  .turn-btn[aria-expanded="true"] {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .turn-btn.primary {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
    color: var(--ink-paper);
  }

  .turn-btn.primary:hover:not(:disabled) {
    background: var(--surface-manila);
    color: var(--ink-paper);
  }

  .turn-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .restore-hud {
    position: absolute;
    bottom: 0.65rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-pick);
  }

  .slip-text {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.38;
  }
</style>
