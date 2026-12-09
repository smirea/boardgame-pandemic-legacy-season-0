<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount, untrack } from "svelte";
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
  let actionHistory = $state<number[]>([]);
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
      funding: number;
      threatSlot: number;
      incidents: number;
      objectives: readonly { title: string; progress: string }[];
      restriction?: string;
      handCities: readonly CityId[];
      includeSymptom: boolean;
      pieces: readonly BoardCityPieces[];
      satellites: readonly BoardSatellite[];
    }
  > = {
    prologue: {
      month: "PROLOGUE · ATTEMPT 1",
      funding: 5,
      threatSlot: 0,
      incidents: 0,
      objectives: [{ title: "Locate MEDUSA sample in Europe", progress: "1 / 2" }],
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
      funding: 6,
      threatSlot: 3,
      incidents: 2,
      objectives: [
        { title: "Disrupt African MEDUSA Trials", progress: "1 / 2" },
        { title: "Assemble Neutral Team", progress: "Ready" },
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
      funding: 4,
      threatSlot: 5,
      incidents: 4,
      objectives: [
        { title: "Infiltrate PEARL (Novosibirsk)", progress: "3 / 14" },
        { title: "Stop North American Trials", progress: "1 / 2" },
        { title: "Contain Siberian Outbreaks", progress: "Active" },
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
    // Single legality check: refuse Direct Flight if operative already stands in that city or has 0 actions
    if (table.at[table.inHand] === card.city) {
      soundscape.playFoley("radio-click");
      lastNotice = `${agentRoster[table.inHand].surname} is already stationed in ${card.label} — choose another city.`;
      return;
    }
    if (actionsLeft <= 0) {
      soundscape.playFoley("radio-click");
      lastNotice = "No actions remaining this turn — click End Turn or Undo Z.";
      return;
    }
    selectedHandIndex = idx;
    actionHistory = [...actionHistory, actionsLeft];
    table.clickCity(card.city);
    actionsLeft = actionsLeft - 1;
    lastNotice = `Direct Flight to ${card.label} (${actionsLeft} of 4 actions left)`;
    soundscape.playFoley("paper-slide");
  }

  function handleUndo() {
    if (!table.stage.canUndo) return;
    table.undo();
    if (actionHistory.length > 0) {
      const prev = actionHistory[actionHistory.length - 1]!;
      actionHistory = actionHistory.slice(0, -1);
      actionsLeft = prev;
    }
    selectedHandIndex = null;
    lastNotice = `Action reversed (${actionsLeft} of 4 actions remaining)`;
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
    <!-- Top Walnut Margin: Physical Manila Mission & Ledger Strips (100% above Month Track, Threat Track & left of Coffee Cup!) -->
    <div class="top-walnut-band">
      <aside class="mission-strip" aria-label="Active mission objectives">
        <span class="strip-month">{config.month.split(" · ")[0]}</span>
        <span class="strip-sep" aria-hidden="true">·</span>
        {#each config.objectives as obj (obj.title)}
          <InspectSlip {palette} stamp={config.month} headline={obj.title}>
            <p class="slip-text">Mission objective status: <strong>{obj.progress}</strong>. Complete before month end to achieve a Succeeding evaluation.</p>
            {#snippet trigger()}
              <span class="mission-chip">
                <InlineSymbol id="target" size="0.72rem" />
                <span>{obj.title.replace("Locate MEDUSA sample in Europe", "MEDUSA Europe").replace("Disrupt African MEDUSA Trials", "African Trials").replace("Assemble Neutral Team", "Neutral Team").replace("Infiltrate PEARL (Novosibirsk)", "PEARL").replace("Stop North American Trials", "NA Trials").replace("Contain Siberian Outbreaks", "Siberia")}</span>
                <b>{obj.progress}</b>
              </span>
            {/snippet}
          </InspectSlip>
        {/each}
        {#if config.restriction}
          <InspectSlip {palette} stamp="RESTRICTION" headline={config.restriction}>
            <p class="slip-text">Active Oversight restriction from Psych Evaluation 03-06. Ignore once per turn using Help from Sabik.</p>
            {#snippet trigger()}
              <span class="restriction-tag">OVERSIGHT</span>
            {/snippet}
          </InspectSlip>
        {/if}
      </aside>

      <div class="desk-ledger" aria-label="Mission ledger and table tools">
        <span class="ledger-item">ACTIVE <b>{agentRoster[table.inHand].surname}</b></span>
        <span class="strip-sep" aria-hidden="true">|</span>
        <span class="ledger-item">FUNDING <b>{config.funding}</b></span>
        <span class="strip-sep" aria-hidden="true">|</span>
        <span class="ledger-item" data-warn={config.incidents >= 4}>INC <b>{config.incidents}/8</b></span>
        <InspectSlip {palette} stamp="DECK ODDS" headline="Player & Threat Deck Telemetry">
          <p class="slip-text">
            Player Deck: 28 cards left (Escalation odds: 18% next draw). Intensified Threat top stack: East Berlin, Cairo, Lagos, Havana.
          </p>
          {#snippet trigger()}
            <button type="button" class="ledger-btn">ODDS</button>
          {/snippet}
        </InspectSlip>
        <InspectSlip {palette} stamp="AUDIO FOLEY" headline={soundscape.muted ? "Unmute Tabletop Audio" : "Mute Tabletop Audio"}>
          <p class="slip-text">Toggles Web Audio foley cues (paper slides, wooden stamps, Nagra tape deck) across the desk.</p>
          {#snippet trigger()}
            <button
              type="button"
              class="ledger-btn"
              aria-pressed={soundscape.muted}
              onclick={() => soundscape.setMuted(!soundscape.muted)}
            >
              {soundscape.muted ? "MUTED" : "SOUND"}
            </button>
          {/snippet}
        </InspectSlip>
        <InspectSlip {palette} stamp="DESK MOTION" headline={logOpen ? "Hide Motion Log Slip" : "Inspect Motion Log Slip"}>
          <p class="slip-text">Reveals recent pawn flights, passport throws, and rule refusals tucked in the lower-left walnut corner.</p>
          {#snippet trigger()}
            <button type="button" class="ledger-btn" aria-pressed={logOpen} onclick={() => (logOpen = !logOpen)}>
              LOG
            </button>
          {/snippet}
        </InspectSlip>
      </div>
    </div>

    <!-- Motion Log Slip tucked strictly in lower-left walnut corner below the 3D ashtray & left of Santiago -->
    {#if logOpen}
      <div class="log-anchor">
        <PaperSheet {palette} stock="security" tilt={0.45} seed={71}>
          <div class="log-slip">
            <span class="obj-kicker">RECENT DESK MOTION</span>
            {#if lastNotice}
              <p class="log-highlight">{lastNotice}</p>
            {/if}
            {#each table.stage.log.slice(0, 2) as item (item.id)}
              <p>{item.lines[0]}</p>
            {:else}
              {#if !lastNotice}
                <p>Click a 3D passport along the rim or click a hand card to fly.</p>
              {/if}
            {/each}
          </div>
        </PaperSheet>
      </div>
    {/if}

    <!-- Bottom-Right Corner: Active Hand Fan & Turn Controls (100% clear of the 4 clickable 3D passports in center!) -->
    <div class="right-hand-dock">
      <div class="hand-fan" role="group" aria-label="Active player hand cards">
        {#each handCards as card, idx (card.id)}
          {@const mid = (handCards.length - 1) / 2}
          {@const rot = (idx - mid) * 3.2}
          {@const isCurrentCity = card.city !== undefined && table.at[table.inHand] === card.city}
          <InspectSlip
            {palette}
            stamp={card.symptom ? "LOCKED · SYMPTOM" : isCurrentCity ? "CURRENT STATION" : "DIRECT FLIGHT"}
            headline={card.label}
          >
            <div class="card-inspect-body">
              <img class="inspect-card-art" src={card.src} alt={card.label} />
              <p class="slip-text">
                {card.symptom
                  ? "Symptom cards count toward your hand limit and cannot be discarded or played."
                  : isCurrentCity
                    ? `${agentRoster[table.inHand].surname} already stands in ${card.label}. Pick another destination.`
                    : `Click to Direct Flight ${agentRoster[table.inHand].surname} to ${card.label} on the 3D desk (1 action).`}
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
              >
                <img src={card.src} alt={card.label} />
              </button>
            {/snippet}
          </InspectSlip>
        {/each}
      </div>

      <div class="turn-controls">
        <InspectSlip {palette} stamp="TURN ACTIONS" headline={`${actionsLeft} of 4 Actions Remaining`}>
          <p class="slip-text">Each move, treat, safehouse build, or direct flight spends 1 brass action pip.</p>
          {#snippet trigger()}
            <div class="action-pips" aria-label={`${actionsLeft} of 4 actions remaining`}>
              {#each [0, 1, 2, 3] as idx (idx)}
                <span class="pip" class:spent={idx >= actionsLeft}></span>
              {/each}
            </div>
          {/snippet}
        </InspectSlip>

        <InspectSlip {palette} stamp="SHORTCUT · Z" headline="Reverse Last Move">
          <p class="slip-text">Plays the previous pawn move backwards along its route and refunds the spent action pip.</p>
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

        <InspectSlip {palette} stamp="NEXT SEAT" headline="End Current Turn">
          <p class="slip-text">Refreshes all 4 action pips and passes active control to the next seated operative.</p>
          {#snippet trigger()}
            <button type="button" class="turn-btn primary" onclick={endTurn}>
              End Turn
            </button>
          {/snippet}
        </InspectSlip>

        <InspectSlip {palette} stamp="DESK VIEW" headline="Clear Peripheral Slips">
          <p class="slip-text">Tucks all HUD slips aside so the full 3D board and passports are unobstructed.</p>
          {#snippet trigger()}
            <button type="button" class="turn-btn" onclick={() => (hudHidden = true)}>
              Clear Map
            </button>
          {/snippet}
        </InspectSlip>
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

  /* Top walnut band: 1962 manila mission & ledger strips completely above Month Track & left of Coffee Cup */
  .top-walnut-band {
    position: absolute;
    left: 0.42rem;
    right: 9.2rem;
    top: 0.24rem;
    z-index: var(--z-hud);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    pointer-events: none;
  }

  .mission-strip,
  .desk-ledger {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.16rem 0.46rem;
    background: var(--surface-manila);
    border: 1.4px solid var(--ink-paper);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  .mission-strip {
    transform: rotate(-0.22deg);
  }

  .desk-ledger {
    transform: rotate(0.2deg);
    flex-shrink: 0;
  }

  .strip-month {
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.06em;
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
    gap: 0.2rem;
    padding: 0.05rem 0.26rem;
    background: var(--surface-map-margin);
    border: 1px solid var(--border-paper);
    color: var(--ink-paper);
    font-size: 0.68rem;
    line-height: 1.15;
    white-space: nowrap;
    cursor: help;
  }

  .mission-chip b {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    color: var(--surface-blueprint-deep);
  }

  .ledger-item {
    font-family: var(--font-typewriter);
    font-size: 0.61rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .ledger-item b {
    color: var(--ink-paper);
  }

  .ledger-item[data-warn="true"] b {
    color: var(--signal-espionage-deep);
  }

  .ledger-btn {
    padding: 0.12rem 0.38rem;
    background: var(--surface-map-margin);
    border: 1.2px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: pointer;
  }

  .ledger-btn[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
    color: var(--ink-paper);
  }

  .obj-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.56rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .restriction-tag {
    display: inline-block;
    padding: 0.06rem 0.3rem;
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.64rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: help;
    white-space: nowrap;
  }

  /* Motion Log tucked strictly into bottom-left walnut corner below the ashtray & left of Santiago */
  .log-anchor {
    position: absolute;
    left: 0.38rem;
    bottom: 0.32rem;
    z-index: var(--z-bar);
    width: 10.4rem;
  }

  .log-slip {
    padding: 0.32rem 0.44rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.16rem;
  }

  .log-slip p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    line-height: 1.22;
  }

  .log-highlight {
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  /* Bottom-Right hand fan & physical manila turn strip: clear of Sydney, 3D Player Deck & center 3D Passports */
  .right-hand-dock {
    position: absolute;
    right: 0.38rem;
    bottom: 0.28rem;
    z-index: var(--z-pick);
    display: grid;
    justify-items: end;
    gap: 0.18rem;
    pointer-events: none;
  }

  .hand-fan {
    pointer-events: auto;
    display: flex;
    align-items: flex-end;
    padding-right: 0.15rem;
    margin-bottom: -0.32rem;
  }

  .hand-fan :global(.inspect-anchor) {
    margin-left: -1.48rem;
  }

  .hand-fan :global(.inspect-anchor:first-child) {
    margin-left: 0;
  }

  .fan-card {
    width: clamp(2.9rem, 3.25vw, 3.55rem);
    padding: 0;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-slip);
    cursor: pointer;
    transform: rotate(var(--rot));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .fan-card:hover,
  .fan-card[aria-pressed="true"] {
    transform: translateY(-24px) rotate(0deg) scale(1.36);
    outline: 2px solid var(--signal-attention);
    z-index: 1;
  }

  .fan-card.symptom {
    outline: 1.6px solid var(--signal-medusa);
  }

  .fan-card.stationed {
    opacity: 0.82;
  }

  .fan-card img {
    display: block;
    width: 100%;
    height: auto;
  }

  .card-inspect-body {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.55rem;
    align-items: start;
  }

  .inspect-card-art {
    width: 6.2rem;
    height: auto;
    border: 1.2px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  .turn-controls {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.24rem;
    padding: 0.18rem 0.34rem;
    background: var(--surface-manila);
    border: 1.4px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    transform: rotate(-0.2deg);
  }

  .action-pips {
    display: flex;
    gap: 0.2rem;
    padding: 0.18rem 0.32rem;
    background: var(--surface-manila-deep);
    border: 1px solid var(--border-paper);
    cursor: help;
  }

  .pip {
    width: 0.48rem;
    height: 0.48rem;
    border-radius: 50%;
    background: var(--signal-attention);
    border: 1.2px solid var(--ink-paper);
  }

  .pip.spent {
    background: transparent;
    border-color: var(--ink-paper-muted);
  }

  .turn-btn,
  .restore-hud {
    padding: 0.18rem 0.44rem;
    background: var(--surface-map-margin);
    border: 1.2px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.05em;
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
    font-size: 0.78rem;
    line-height: 1.35;
  }
</style>
