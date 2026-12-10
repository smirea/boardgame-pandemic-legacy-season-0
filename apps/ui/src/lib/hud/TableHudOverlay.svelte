<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount, untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster, loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paintCityCard } from "#lib/cards/cityCard.ts";
  import { paintSymptomCard } from "#lib/cards/deckCards.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { BoardCityPieces, BoardSatellite } from "#lib/scene/parts/BoardPieces.svelte";
  import { Table } from "#lib/scene/table.svelte.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";

  export type HudEra = "prologue" | "april" | "september";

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
  let actionHistory = $state<{ prevActions: number; seqName: string }[]>([]);
  let selectedHandIndex = $state<number | null>(null);
  let logOpen = $state(false);
  let lastNotice = $state<string | null>(null);
  let loadedSymptomArt = $state.raw<HTMLImageElement | undefined>(undefined);
  const symptomArt = $derived(initialSymptomArt ?? loadedSymptomArt);

  onMount(async () => {
    if (!initialSymptomArt) {
      loadedSymptomArt = await loadImageAsset("/art/cards/symptom-memory.webp").catch(() => undefined);
    }
  });

  const ERA_CONFIG: Record<
    HudEra,
    {
      month: string;
      shortMonth: string;
      funding: number;
      threatSlot: number;
      incidents: number;
      objectives: readonly { title: string; short: string; progress: string }[];
      restriction?: string;
      handCities: readonly CityId[];
      includeSymptom: boolean;
      pieces: readonly BoardCityPieces[];
      satellites: readonly BoardSatellite[];
    }
  > = {
    prologue: {
      month: "PROLOGUE · ATTEMPT 1",
      shortMonth: "PROLOGUE",
      funding: 5,
      threatSlot: 0,
      incidents: 0,
      objectives: [{ title: "Locate MEDUSA sample in Europe", short: "MEDUSA Europe", progress: "1 / 2" }],
      handCities: ["washington", "london", "paris", "madrid"],
      includeSymptom: false,
      pieces: [
        { city: "washington", safehouse: "permanent" },
        { city: "paris", agents: 2, vans: ["allied"] },
        { city: "moscow", agents: 2 },
        { city: "prague", agents: 1 },
      ],
      satellites: [],
    },
    april: {
      month: "APRIL 1962 · ATTEMPT 1",
      shortMonth: "APR 1962",
      funding: 6,
      threatSlot: 3,
      incidents: 2,
      objectives: [
        { title: "Disrupt African MEDUSA Trials", short: "African Trials", progress: "1 / 2" },
        { title: "Assemble Neutral Team", short: "Neutral Team", progress: "Ready" },
      ],
      handCities: ["washington", "london", "cairo", "algiers"],
      includeSymptom: true,
      pieces: [
        { city: "washington", safehouse: "permanent" },
        { city: "london", safehouse: "permanent", vans: ["allied"] },
        { city: "cairo", agents: 2, cubes: 2, vans: ["neutral"] },
        { city: "lagos", cubes: 3 },
        { city: "east-berlin", agents: 3 },
      ],
      satellites: [],
    },
    september: {
      month: "SEPTEMBER 1962 · ATTEMPT 1",
      shortMonth: "SEP 1962",
      funding: 4,
      threatSlot: 5,
      incidents: 4,
      objectives: [
        { title: "Infiltrate PEARL (Novosibirsk)", short: "PEARL", progress: "3/14" },
        { title: "Stop North American Trials", short: "NA Trials", progress: "1/2" },
        { title: "Contain Siberian Outbreaks", short: "Siberia", progress: "Active" },
      ],
      restriction: "EVALUATION: OVERSIGHT REQUIRED",
      handCities: ["washington", "tokyo", "novosibirsk", "moscow", "sydney"],
      includeSymptom: true,
      pieces: [
        { city: "washington", safehouse: "permanent" },
        { city: "novosibirsk", agents: 3, cubes: 2, vans: ["soviet"] },
        { city: "moscow", agents: 2, cubes: 1 },
        { city: "tokyo", safehouse: "temporary", vans: ["allied"] },
        { city: "havana", agents: 3 },
        { city: "cairo", cubes: 3 },
      ],
      satellites: [
        { region: "europe", angle: 0.4 },
        { region: "asia", angle: 1.9 },
      ],
    },
  };

  const config = $derived(ERA_CONFIG[era]);
  const visibleSeats = $derived(SEATS.slice(0, seatCount));
  const activeIdentity = $derived(agentRoster[table.inHand]);
  const manilaTex = $derived(paperTextureUrl(palette, "manila", { seed: 29 }));

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.key === "z" || event.key === "Z") {
      event.preventDefault();
      handleUndo();
    }
  }

  // Keep the 3D Threat Level track synchronized with the active campaign era without subscribing to table.open
  $effect(() => {
    const slot = config.threatSlot;
    const seats = visibleSeats;
    untrack(() => {
      table.selectThreat(slot);
      if (!seats.includes(table.inHand)) {
        table.pickPawn(seats[0]!);
      }
    });
  });

  // Paint real production CityCard + Symptom canvases with loaded art (never CSS fakes or blank frames!)
  const handCards = $derived.by(() => {
    const items: { id: string; label: string; city?: CityId; src: string; symptom?: boolean }[] = config.handCities.map(
      (cityId) => ({
        id: cityId,
        label: pack.cities.find((c) => c.id === cityId)?.name ?? cityId,
        city: cityId,
        src: paintCityCard(palette, mapBase, cityId).toDataURL("image/png"),
      }),
    );
    if (config.includeSymptom) {
      items.push({
        id: "symptom-memory",
        label: "Symptom · Memory Loss",
        symptom: true,
        src: paintSymptomCard(
          palette,
          symptomArt,
          "Memory Loss",
          "Counts toward hand limit. Cannot be discarded.",
          2,
        ).toDataURL("image/png"),
      });
    }
    return items;
  });

  function playHandCard(idx: number) {
    const card = handCards[idx];
    if (!card) return;
    if (card.symptom) {
      soundscape.playFoley("radio-click");
      lastNotice = "Rule refusal: Symptom cards cannot be discarded or played as flights.";
      return;
    }
    if (!card.city) return;
    if (table.at[table.inHand] === card.city) {
      soundscape.playFoley("radio-click");
      lastNotice = `${activeIdentity.surname} is already stationed in ${card.label} — choose another city.`;
      return;
    }
    if (actionsLeft <= 0) {
      soundscape.playFoley("radio-click");
      lastNotice = "No actions remaining this turn — click End Turn or Undo Z.";
      return;
    }
    selectedHandIndex = null;
    const prevActions = actionsLeft;
    table.clickCity(card.city);
    const seqName = table.stage.log[0]?.lines[0]?.split(":")[0]?.trim() ?? "";
    actionHistory = [...actionHistory, { prevActions, seqName }];
    actionsLeft = actionsLeft - 1;
    lastNotice = `Direct Flight to ${card.label} (${actionsLeft} of 4 actions left)`;
    soundscape.playFoley("paper-slide");
  }

  function formatFieldLog(raw: string): string {
    const undoMatch = raw.match(/^Undo:\s*"([^"]+)"/i);
    if (undoMatch) return `Reversed: ${undoMatch[1]}`;
    return raw.replace(/:\s*\d+\s*ms.*$/i, "").trim();
  }

  function handleUndo() {
    if (!table.stage.canUndo) return;
    table.undo();
    const undoneLine = table.stage.log[0]?.lines[0] ?? "";
    const undoneName = undoneLine.match(/^Undo:\s*"([^"]+)"/i)?.[1]?.trim() ?? "";
    const top = actionHistory[actionHistory.length - 1];
    if (top && (!top.seqName || top.seqName === undoneName)) {
      actionHistory = actionHistory.slice(0, -1);
      actionsLeft = top.prevActions;
      lastNotice = `Action reversed (${actionsLeft} of 4 actions remaining)`;
    } else {
      lastNotice = undoneName ? `Reversed: ${undoneName}` : "Last desk step reversed";
    }
    selectedHandIndex = null;
    soundscape.playFoley("paper-slide");
  }

  function endTurn() {
    actionsLeft = 4;
    actionHistory = [];
    selectedHandIndex = null;
    const nextIdx = (visibleSeats.indexOf(table.inHand) + 1) % visibleSeats.length;
    table.pickPawn(visibleSeats[nextIdx]!);
    lastNotice = `Turn handed to ${agentRoster[visibleSeats[nextIdx]!].surname}`;
    soundscape.playFoley("paper-slide");
  }

  onDestroy(() => {
    // Cleanup handled by DeskScene onDestroy.
  });
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div
  class="hud-stage"
  {@attach feedback("TableHudOverlay", () => ({
    era,
    seatCount,
    inHand: table.inHand,
    actionsLeft,
    hudHidden,
    openPassport: table.open,
    threatSlot: table.threatSlot,
  }))}
>
  <!-- REAL 3D Desk with synced active passports, pawns & 3D Threat Track -->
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
    <!-- TOP WALNUT MARGIN: Canvas-Grained Manila Mission & Telemetry Slips (100% above Month/Threat & left of Coffee Cup!) -->
    <div class="top-walnut-band">
      <aside class="mission-strip" style:background-image={`url(${manilaTex})`} aria-label="Active mission objectives" {@attach feedback("MissionStrip", () => ({ month: config.shortMonth, objectives: config.objectives.length }))}>
        <span class="strip-month">{config.shortMonth}</span>
        <span class="strip-sep" aria-hidden="true">·</span>
        {#each config.objectives as obj (obj.title)}
          <InspectSlip {palette} stamp={config.month} headline={obj.title}>
            <p class="slip-text"><strong>{obj.progress}</strong> complete</p>
            {#snippet trigger()}
              <span class="mission-chip" {@attach feedback("MissionObjective", () => ({ title: obj.title, progress: obj.progress }))}>
                <InlineSymbol id="target" size="0.86rem" />
                <span>{obj.short}</span>
                <b>{obj.progress}</b>
              </span>
            {/snippet}
          </InspectSlip>
        {/each}
        {#if config.restriction}
          <InspectSlip {palette} stamp="RESTRICTION" headline={config.restriction}>
            <p class="slip-text">Active restriction · bypass with Help from Sabik.</p>
            {#snippet trigger()}
              <span class="restriction-tag" {@attach feedback("RestrictionBadge", () => ({ restriction: config.restriction }))}>OVERSIGHT</span>
            {/snippet}
          </InspectSlip>
        {/if}
      </aside>

      <div class="desk-ledger" style:background-image={`url(${manilaTex})`} aria-label="Mission ledger and table tools" {@attach feedback("DeskLedger", () => ({ funding: config.funding, incidents: config.incidents, logOpen, muted: soundscape.muted }))}>
        <span class="ledger-item" {@attach feedback("FundingCounter", () => ({ funding: config.funding }))}>FUND <b>{config.funding}</b></span>
        <span class="strip-sep" aria-hidden="true">|</span>
        <span class="ledger-item" data-warn={config.incidents >= 4} {@attach feedback("IncidentsCounter", () => ({ incidents: config.incidents }))}>INC <b>{config.incidents}/8</b></span>
        <span class="strip-sep" aria-hidden="true">|</span>
        <InspectSlip {palette} stamp="AUDIO" headline={soundscape.muted ? "Unmute Audio" : "Mute Audio"}>
          <p class="slip-text">Toggle table foley &amp; voices.</p>
          {#snippet trigger()}
            <button
              type="button"
              class="ledger-link"
              aria-pressed={soundscape.muted}
              onclick={() => soundscape.setMuted(!soundscape.muted)}
            >
              {soundscape.muted ? "MUTED" : "SOUND"}
            </button>
          {/snippet}
        </InspectSlip>
        <InspectSlip {palette} stamp="FIELD LOG" headline={logOpen ? "Hide Field Log" : "Show Field Log"} align="right">
          <p class="slip-text">Recent moves and actions.</p>
          {#snippet trigger()}
            <button type="button" class="ledger-link" aria-pressed={logOpen} onclick={() => (logOpen = !logOpen)}>
              LOG
            </button>
          {/snippet}
        </InspectSlip>
        <InspectSlip {palette} stamp="DESK VIEW" headline="Clear HUD" align="right">
          <p class="slip-text">Hide peripheral HUD slips.</p>
          {#snippet trigger()}
            <button type="button" class="ledger-link" onclick={() => (hudHidden = true)}>
              CLEAR
            </button>
          {/snippet}
        </InspectSlip>
      </div>
    </div>

    <!-- Direct 3D Player Deck Hover Telemetry & Click-to-Draw (suppressed whenever a drawn 3D card is lifted!) -->
    {#if table.held === null}
      <div class="deck-odds-hotspot">
        <InspectSlip
          {palette}
          stamp={`PLAYER DECK · ${table.deck.length}`}
          headline="Deck & Threat Odds"
          placement="top"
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

    <!-- Optional Turn Event Slip hanging directly beneath the top-right LOG tab (never covers ashtray or South America routes!) -->
    {#if logOpen}
      <div class="log-anchor">
        <PaperSheet {palette} stock="security" tilt={0.35} seed={71}>
          <div class="log-slip" {@attach feedback("FieldLogSlip", () => ({ entries: table.stage.log.length }))}>
            <span class="obj-kicker">RECENT FIELD LOG</span>
            {#if lastNotice && lastNotice !== formatFieldLog(table.stage.log[0]?.lines[0] ?? "")}
              <p class="log-highlight">{lastNotice}</p>
            {/if}
            {#each table.stage.log.slice(0, 3) as item (item.id)}
              <p>{formatFieldLog(item.lines[0] ?? "")}</p>
            {:else}
              {#if !lastNotice}
                <p>Click a 3D passport along the rim or click a hand card to fly.</p>
              {/if}
            {/each}
          </div>
        </PaperSheet>
      </div>
    {/if}

    <!-- BOTTOM-LEFT WALNUT CORNER: Slim 50px-tall Canvas-Grained Operative Turn Slip (100% on bare walnut wood, clear of SANTIAGO & A.E. Voss!) -->
    <div class="operative-dock" style:--seat-col={`var(--seat-${table.inHand})`} {@attach feedback("OperativeDock", () => ({ seat: table.inHand, surname: activeIdentity.surname, actionsLeft }))}>
      <div class="operative-card" style:background-image={`url(${manilaTex})`}>
        <div class="portrait-riser" aria-hidden="true">
          <AgentPortrait {palette} seat={table.inHand} width={60} height={72} transparent />
        </div>

        <div class="operative-body">
          <div class="operative-head">
            <strong class="operative-name">{activeIdentity.surname}</strong>
            <InspectSlip {palette} stamp="ACTIONS" headline={`${actionsLeft} / 4 Remaining`}>
              <p class="slip-text">1 coin per action.</p>
              {#snippet trigger()}
                <div class="action-pips" aria-label={`${actionsLeft} of 4 actions remaining`} {@attach feedback("ActionPips", () => ({ actionsLeft }))}>
                  {#each [0, 1, 2, 3] as idx (idx)}
                    <span class="pip" class:spent={idx >= actionsLeft}></span>
                  {/each}
                  <span class="pip-count">{actionsLeft}/4</span>
                </div>
              {/snippet}
            </InspectSlip>
          </div>

          <div class="turn-row">
            <InspectSlip {palette} stamp="Z" headline="Undo Move">
              <p class="slip-text">Reverses last move &amp; refunds coin.</p>
              {#snippet trigger()}
                <button
                  type="button"
                  class="turn-btn"
                  disabled={!table.stage.canUndo}
                  onclick={handleUndo}
                >
                  Undo Z
                </button>
              {/snippet}
            </InspectSlip>

            <InspectSlip {palette} stamp="TURN" headline="End Turn">
              <p class="slip-text">Pass control &amp; refill 4 actions.</p>
              {#snippet trigger()}
                <button type="button" class="turn-btn primary" onclick={endTurn}>
                  End Turn
                </button>
              {/snippet}
            </InspectSlip>
          </div>
        </div>
      </div>
    </div>

    <!-- BOTTOM-RIGHT WALNUT CORNER: Readable Fanned Real Canvas Hand Cards (tucks cleanly aside while a 3D drawn card is lifted!) -->
    <div class="right-hand-dock" class:card-lifted={table.held !== null} {@attach feedback("HandFan", () => ({ cards: handCards.length, seat: table.inHand }))}>
      <div class="hand-fan" class:dense={handCards.length >= 6} role="group" aria-label="Active player hand cards">
        {#each handCards as card, idx (card.id)}
          {@const mid = (handCards.length - 1) / 2}
          {@const rot = (idx - mid) * 2.6}
          {@const isCurrentCity = card.city !== undefined && table.at[table.inHand] === card.city}
          <InspectSlip
            {palette}
            stamp={card.symptom ? "SYMPTOM" : isCurrentCity ? "HERE" : "DIRECT FLIGHT"}
            headline={card.label}
            align="right"
            placement="top"
          >
            <div class="card-inspect-body">
              <img class="inspect-card-art" src={card.src} alt={card.label} />
              <p class="slip-text">
                {card.symptom
                  ? "Counts toward hand limit; cannot be discarded."
                  : isCurrentCity
                    ? `Already in ${card.label}.`
                    : `Fly ${activeIdentity.surname} to ${card.label} (1 action).`}
              </p>
            </div>
            {#snippet trigger()}
              <button
                type="button"
                class="fan-card"
                class:symptom={card.symptom}
                class:stationed={isCurrentCity}
                aria-pressed={selectedHandIndex === idx}
                style:--rot={`${rot}deg`}
                onclick={() => playHandCard(idx)}
                {@attach feedback("HandCard", () => ({ id: card.id, label: card.label, symptom: Boolean(card.symptom), stationed: isCurrentCity }))}
              >
                <img src={card.src} alt={card.label} />
              </button>
            {/snippet}
          </InspectSlip>
        {/each}
      </div>
    </div>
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
    height: clamp(30.5rem, calc(100vh - 8.4rem), 46rem);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  /* Top walnut band: crisp 1962 manila mission & ledger slips completely clear of Month/Threat tracks & Coffee Cup */
  .top-walnut-band {
    position: absolute;
    left: 0.42rem;
    right: 8.8rem;
    top: 0.24rem;
    z-index: var(--z-hud);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.36rem;
    pointer-events: none;
  }

  .mission-strip,
  .desk-ledger {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.2rem 0.48rem;
    background-color: var(--surface-manila);
    background-size: cover;
    border: 1.5px solid var(--ink-paper);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  .mission-strip {
    transform: rotate(-0.2deg);
  }

  .desk-ledger {
    transform: rotate(0.18deg);
    flex-shrink: 0;
  }

  .strip-month {
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--surface-blueprint-deep);
    white-space: nowrap;
  }

  .strip-sep {
    color: var(--ink-paper-muted);
    opacity: 0.55;
    font-weight: 700;
  }

  .mission-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
    padding: 0.08rem 0.3rem;
    background: var(--surface-map-margin);
    border: 1.2px solid var(--border-paper);
    color: var(--ink-paper);
    font-size: 0.77rem;
    font-weight: 600;
    line-height: 1.18;
    white-space: nowrap;
    cursor: help;
  }

  .mission-chip b {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    color: var(--surface-blueprint-deep);
  }

  .ledger-item {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .ledger-item b {
    color: var(--ink-paper);
    font-size: 0.8rem;
  }

  .ledger-item[data-warn="true"] b {
    color: var(--signal-espionage-deep);
  }

  .ledger-link {
    padding: 0.08rem 0.26rem;
    background: transparent;
    border: 0;
    border-bottom: 1.5px solid transparent;
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .ledger-link:hover,
  .ledger-link[aria-pressed="true"] {
    border-bottom-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .deck-odds-hotspot {
    position: absolute;
    right: 19.5%;
    bottom: 18%;
    z-index: var(--z-hud);
  }

  .deck-hit-area {
    width: 4.1rem;
    height: 5.2rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .obj-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .restriction-tag {
    display: inline-block;
    padding: 0.1rem 0.4rem;
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: help;
    white-space: nowrap;
  }

  /* Field Log anchored directly below the top-right LOG ledger button (never covers ashtray or South America routes!) */
  .log-anchor {
    position: absolute;
    top: 2.38rem;
    right: 8.8rem;
    z-index: var(--z-bar);
    width: 17rem;
  }

  .log-slip {
    padding: 0.48rem 0.66rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.24rem;
  }

  .log-slip p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    line-height: 1.34;
  }

  .log-highlight {
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  /* Bottom-Left Walnut Corner: Slim 50px-tall Canvas-Grained Turn Slip (100% below SANTIAGO & left of A.E. Voss!) */
  .operative-dock {
    position: absolute;
    left: 0.38rem;
    bottom: 0.2rem;
    z-index: var(--z-pick);
    pointer-events: auto;
    overflow: visible;
  }

  .operative-card {
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.38rem;
    padding: 0.2rem 0.38rem 0.22rem 0.3rem;
    background-color: var(--surface-manila);
    background-size: cover;
    border: 1.5px solid var(--ink-paper);
    border-left: 4px solid var(--seat-col);
    color: var(--ink-paper);
    box-shadow: var(--shadow-document);
    transform: rotate(-0.25deg);
    overflow: visible;
  }

  .portrait-riser {
    width: 2.35rem;
    height: 2.7rem;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: visible;
  }

  .portrait-riser :global(.agent-portrait) {
    width: 2.75rem;
    height: auto;
    transform: translateY(-4px);
    filter: drop-shadow(0 3px 4px color-mix(in srgb, var(--ink-paper) 34%, transparent));
  }

  .operative-body {
    display: grid;
    gap: 0.16rem;
  }

  .operative-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.32rem;
  }

  .operative-name {
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    line-height: 1;
  }

  .turn-row {
    display: flex;
    align-items: center;
    gap: 0.24rem;
  }

  .action-pips {
    display: inline-flex;
    align-items: center;
    gap: 0.16rem;
    padding: 0.1rem 0.24rem;
    background: color-mix(in srgb, var(--surface-manila-deep) 80%, transparent);
    border: 1.1px solid var(--ink-paper);
    cursor: help;
  }

  .pip {
    width: 0.56rem;
    height: 0.56rem;
    border-radius: 50%;
    background: var(--signal-attention);
    border: 1.3px solid var(--ink-paper);
    box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--ink-paper) 36%, transparent);
  }

  .pip.spent {
    background: transparent;
    border-style: dashed;
    border-color: var(--ink-paper-muted);
    box-shadow: none;
  }

  .pip-count {
    margin-left: 0.12rem;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink-paper);
  }

  .turn-btn,
  .restore-hud {
    padding: 0.14rem 0.4rem;
    background: var(--surface-map-margin);
    border: 1.3px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    white-space: nowrap;
    cursor: pointer;
  }

  .turn-btn.primary {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
    color: var(--ink-paper);
  }

  .turn-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* Bottom-Right Corner: Ergonomic Hand Fan clear of the 3D Player Deck; tucks cleanly aside while a 3D drawn card is held */
  .right-hand-dock {
    position: absolute;
    right: 0.4rem;
    bottom: 0.28rem;
    z-index: var(--z-pick);
    display: flex;
    align-items: flex-end;
    pointer-events: none;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      opacity var(--duration-fast) var(--ease-mechanical);
  }

  .right-hand-dock.card-lifted {
    transform: translateY(94%);
    opacity: 0.12;
  }

  .right-hand-dock.card-lifted:hover {
    transform: translateY(0);
    opacity: 1;
  }

  .hand-fan {
    pointer-events: auto;
    display: flex;
    align-items: flex-end;
    padding-right: 0.2rem;
  }

  .hand-fan :global(.inspect-anchor) {
    margin-left: -1.12rem;
  }

  .hand-fan.dense :global(.inspect-anchor) {
    margin-left: -1.42rem;
  }

  .hand-fan :global(.inspect-anchor:first-child) {
    margin-left: 0;
  }

  .fan-card {
    width: clamp(3.35rem, 3.95vw, 4.35rem);
    padding: 0;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-document);
    cursor: pointer;
    transform: rotate(var(--rot));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .fan-card:hover,
  .fan-card[aria-pressed="true"] {
    transform: translateY(-28px) rotate(0deg) scale(1.32);
    outline: 2.2px solid var(--signal-attention);
    z-index: 1;
  }

  .fan-card.symptom {
    outline: 1.8px solid var(--signal-medusa);
  }

  .fan-card.stationed {
    opacity: 0.85;
  }

  .fan-card img {
    display: block;
    width: 100%;
    height: auto;
  }

  .card-inspect-body {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.58rem;
    align-items: start;
  }

  .inspect-card-art {
    width: 6.4rem;
    height: auto;
    border: 1.2px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  .restore-hud {
    position: absolute;
    right: 0.65rem;
    bottom: 0.55rem;
    z-index: var(--z-hud);
    background: var(--signal-attention);
    box-shadow: var(--shadow-slip);
  }

  .slip-text {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.38;
  }
</style>
