<script lang="ts">
  import { pack, type CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount, untrack } from "svelte";
  import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import type { DeckArtSet } from "#lib/cards/deckCards.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import { paintCoverPipCanvas } from "#lib/passports/passportData.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import { CALM_DREAD } from "#lib/scene/dread.ts";
  import type { DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { BoardCityPieces, BoardSatellite } from "#lib/scene/parts/BoardPieces.svelte";
  import type { ExplosionSpec } from "#lib/scene/parts/ExplosionBurst.svelte";
  import { Table } from "#lib/scene/table.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  export type CrisisKind =
    | "escalation"
    | "incident"
    | "outbreak"
    | "satellite"
    | "cover-mitigation"
    | "forecast";

  let {
    palette,
    models,
    mapBase,
    crisis = "escalation",
  }: {
    palette: Palette;
    models: DeskModels;
    mapBase: HTMLImageElement;
    crisis?: CrisisKind;
  } = $props();

  const table = new Table();
  let deckArt = $state.raw<DeckArtSet>({});
  let escalationStep = $state<0 | 1 | 2 | 3>(2);
  let counterIntelUsed = $state(false);
  let mitigationChoice = $state<"suitcase" | "manager" | "scratch" | null>(null);
  let foilScratch = $state(0);
  let foilDragging = $state(false);
  let foilCanvas = $state<HTMLCanvasElement | null>(null);
  let forecastOrder = $state<CityId[]>(["east-berlin", "cairo", "lagos", "havana", "tokyo", "moscow"]);
  let selectedForecastIdx = $state<number | null>(null);
  let blastActive = $state(false);

  const stage = new Stage();
  stage.add("fx", { blast: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const fxPose = $derived(stage.poses.fx ?? { blast: 0 });

  onMount(async () => {
    const [eventAirlift, escalationAlert, satelliteOrbit, symptomMemory] = await Promise.all([
      loadImageAsset("/art/cards/event-airlift.webp").catch(() => undefined),
      loadImageAsset("/art/cards/escalation-alert.webp").catch(() => undefined),
      loadImageAsset("/art/cards/satellite-orbit.webp").catch(() => undefined),
      loadImageAsset("/art/cards/symptom-memory.webp").catch(() => undefined),
    ]);
    deckArt = { eventAirlift, escalationAlert, satelliteOrbit, symptomMemory };
  });

  function fireBurst(kind: "incident" | "medusa") {
    blastActive = true;
    soundscape.playFoley(kind === "medusa" ? "briefcase-blast" : "stamp-thump");
    if (stage.poses.fx) stage.poses.fx.blast = 0.02;
    stage.play({
      name: `Trigger 3D ${kind} shockwave across map`,
      steps: [{ move: "fx", to: { blast: 1 }, ms: 1100, ease: "linear" }],
    });
  }

  function applyEscalationStep(step: 0 | 1 | 2 | 3) {
    escalationStep = step;
    soundscape.playFoley(step === 0 ? "stamp-thump" : "radio-click");
    if (step === 0) {
      table.selectThreat(4);
      table.setDread({ ...CALM_DREAD, threatRate: 4 }, "Escalation Step 1: Threat +1", { kind: "passing", threatSlot: 4 });
    } else if (step === 1) {
      table.selectThreat(4);
      table.setDread(
        { ...CALM_DREAD, threatRate: 4, primedAgents: ["moscow", "prague"] },
        "Escalation Step 2: Bottom Threat Card draws 3 agents",
        { kind: "passing", threatSlot: 4 },
      );
    } else if (step === 2) {
      table.selectThreat(4);
      table.setDread(
        { ...CALM_DREAD, threatRate: 4, primedAgents: ["moscow", "prague"] },
        "Escalation Step 3: Counter-Intelligence window before Intensify",
        { kind: "passing", threatSlot: 4 },
      );
    } else {
      table.selectThreat(5);
      table.setDread(
        { ...CALM_DREAD, threatRate: 4, primedAgents: ["moscow", "prague"] },
        "Escalation Step 4: Pursuit advances toward Soviet border",
        { kind: "passing", threatSlot: 5 },
      );
    }
  }

  // Canonical printed Threat card incidents from `docs/game/records/threat/*.md`
  const THREAT_INCIDENTS: Partial<Record<CityId, { title: string; body: string }>> = {
    "east-berlin": {
      title: "Sleeper Cells Activate",
      body: "Place an agent in every city with 1 or more Incident tokens in South America.",
    },
    cairo: {
      title: "Sleeper Cells Activate",
      body: "Place an agent in every city with 1 or more Incident tokens in Europe.",
    },
    lagos: {
      title: "Sleeper Cells Activate",
      body: "Place an agent in every city with 1 or more Incident tokens in South America.",
    },
    havana: {
      title: "Safehouse Compromised",
      body: "Remove 1 safehouse in Asia and return it to the supply.",
    },
    tokyo: {
      title: "Sleeper Cells Activate",
      body: "Place an agent in every city with 1 or more Incident tokens in North America.",
    },
    moscow: {
      title: "Recognized",
      body: "Players in Europe or Africa (that are not in a safehouse) each lose 1 cover.",
    },
  };

  $effect(() => {
    const activeCrisis = crisis;
    untrack(() => {
      counterIntelUsed = false;
      mitigationChoice = null;
      foilScratch = 0;
      selectedForecastIdx = null;
      blastActive = false;
      if (activeCrisis === "escalation") {
        applyEscalationStep(2);
      } else if (activeCrisis === "incident") {
        table.selectThreat(3);
        table.setDread(
          { ...CALM_DREAD, threatRate: 3, primedAgents: ["moscow", "prague"] },
          "Multi-city Incident wave",
          { kind: "passing", threatSlot: 3 },
        );
        fireBurst("incident");
      } else if (activeCrisis === "outbreak") {
        table.selectThreat(3);
        table.setDread(
          { ...CALM_DREAD, threatRate: 3, medusaIntensity: 3, primedMedusa: ["cairo", "lagos"] },
          "Chain MEDUSA Outbreak",
          { kind: "passing", threatSlot: 3 },
        );
        fireBurst("medusa");
      } else if (activeCrisis === "satellite") {
        soundscape.playFoley("radar-ping");
        table.selectThreat(2);
        table.setDread(
          { ...CALM_DREAD, threatRate: 3, satelliteRegion: "europe" },
          "Reconnaissance Satellite launch",
          { kind: "passing", threatSlot: 2 },
        );
      } else {
        table.selectThreat(2);
        table.setDread(
          { ...CALM_DREAD, threatRate: 3, december: activeCrisis === "cover-mitigation" },
          "Cover & Forecast crisis",
          { kind: "passing", threatSlot: 2 },
        );
      }
    });
  });

  // Paint real pointer-coupled Cover Foil pip using shared `paintCoverPipCanvas` from passportData.ts
  $effect(() => {
    const el = foilCanvas;
    if (!el || crisis !== "cover-mitigation") return;
    const size = 96;
    const dpr = 2;
    el.width = size * dpr;
    el.height = size * dpr;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    paintCoverPipCanvas(ctx, palette, "liability", foilScratch, 42, size);
    ctx.restore();
  });

  function onFoilDown(event: PointerEvent) {
    if (foilScratch >= 0.99) return;
    foilDragging = true;
    foilCanvas?.setPointerCapture(event.pointerId);
    scrubFoil(event);
  }

  function onFoilMove(event: PointerEvent) {
    if (!foilDragging || foilScratch >= 0.99) return;
    scrubFoil(event);
  }

  function onFoilUp(event: PointerEvent) {
    if (!foilDragging) return;
    foilDragging = false;
    foilCanvas?.releasePointerCapture(event.pointerId);
  }

  function scrubFoil(event: PointerEvent) {
    const el = foilCanvas;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const next = Math.min(1, Math.max(foilScratch + 0.09, nx));
    foilScratch = next;
    mitigationChoice = "scratch";
    soundscape.playFoley("foil-scratch");
    if (foilScratch >= 0.92) {
      foilScratch = 1;
      soundscape.playFoley("stamp-thump");
    }
  }

  const boardPieces = $derived.by((): readonly BoardCityPieces[] => {
    if (crisis === "outbreak") {
      return [
        { city: "cairo", cubes: 3, surveillance: 1 },
        { city: "istanbul", cubes: 3, surveillance: 1 },
        { city: "baghdad", cubes: 2 },
        { city: "riyadh", cubes: 1 },
      ];
    }
    if (crisis === "incident") {
      return [
        { city: "east-berlin", agents: 3, surveillance: 2 },
        { city: "paris", agents: 3, vans: ["allied"], surveillance: 1 },
        { city: "london", agents: 2, safehouse: "permanent" },
      ];
    }
    if (crisis === "escalation") {
      return [
        { city: "washington", safehouse: "permanent" },
        { city: "east-berlin", agents: escalationStep >= 1 ? 3 : 1, surveillance: 2 },
        { city: "cairo", agents: 2, cubes: 2, surveillance: 1 },
        { city: "moscow", agents: escalationStep >= 3 ? 3 : 2, surveillance: 2 },
      ];
    }
    return [
      { city: "washington", safehouse: "permanent" },
      { city: "east-berlin", agents: 3, surveillance: 2 },
      { city: "cairo", agents: 2, cubes: 2, surveillance: 1 },
      { city: "moscow", agents: 2, surveillance: 2 },
    ];
  });

  const satellites = $derived<readonly BoardSatellite[]>(
    crisis === "satellite" ? [{ region: "europe", angle: 0.75 }] : [],
  );

  const explosions = $derived.by((): readonly ExplosionSpec[] => {
    if (!blastActive || fxPose.blast <= 0.01 || fxPose.blast >= 0.99) return [];
    if (crisis === "outbreak") {
      return [
        { id: "out-cairo", city: "cairo", kind: "medusa", progress: Math.min(1, fxPose.blast * 1.35) },
        { id: "out-ist", city: "istanbul", kind: "medusa", progress: Math.max(0, (fxPose.blast - 0.18) * 1.3) },
        { id: "out-bag", city: "baghdad", kind: "medusa", progress: Math.max(0, (fxPose.blast - 0.36) * 1.35) },
      ];
    }
    if (crisis === "incident") {
      return [
        { id: "inc-ber", city: "east-berlin", kind: "incident", progress: Math.min(1, fxPose.blast * 1.25) },
        { id: "inc-par", city: "paris", kind: "incident", progress: Math.max(0, (fxPose.blast - 0.16) * 1.25) },
      ];
    }
    return [];
  });

  function shiftForecast(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= forecastOrder.length) return;
    const copy = [...forecastOrder];
    const tmp = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = tmp;
    forecastOrder = copy;
    soundscape.playFoley("paper-slide");
  }

  function clickForecastCard(idx: number) {
    if (selectedForecastIdx === null) {
      selectedForecastIdx = idx;
      soundscape.playFoley("radio-click");
    } else if (selectedForecastIdx === idx) {
      selectedForecastIdx = null;
    } else {
      const copy = [...forecastOrder];
      const tmp = copy[selectedForecastIdx]!;
      copy[selectedForecastIdx] = copy[idx]!;
      copy[idx] = tmp;
      forecastOrder = copy;
      selectedForecastIdx = null;
      soundscape.playFoley("paper-slide");
    }
  }

  const cityName = (id: CityId) => pack.cities.find((c) => c.id === id)?.name ?? id;
</script>

<div
  class="crisis-stage"
  {@attach feedback("CrisisStage", () => ({
    crisis,
    escalationStep,
    counterIntelUsed,
    mitigationChoice,
    foilScratch: Number(foilScratch.toFixed(2)),
    forecastOrder,
    threatSlot: table.threatSlot,
  }))}
>
  <Desk
    {table}
    {palette}
    {models}
    {mapBase}
    ambient="auto"
    {boardPieces}
    {satellites}
    {explosions}
  />

  {#if crisis === "forecast"}
    <!-- Tabletop Spread of 6 REAL Painted Threat DeckCards clear of the 3D Passports -->
    <section class="forecast-spread" aria-label="Forecast: reorder top 6 Threat cards">
      <PaperSheet {palette} stock="manila" tilt={-0.3} seed={606}>
        <div class="forecast-header">
          <span class="badge blue">FORECAST · TOP 6 THREAT CARDS</span>
          <span class="meta-text">LEFT = DRAWN FIRST · CLICK TWO CARDS TO SWAP OR USE ARROWS</span>
        </div>
      </PaperSheet>

      <div class="forecast-fan">
        {#each forecastOrder as cid, idx (cid)}
          {@const inc = THREAT_INCIDENTS[cid]}
          <div class="forecast-slot" data-selected={selectedForecastIdx === idx}>
            <span class="slot-rank">#{idx + 1}</span>
            <button
              type="button"
              class="card-pick"
              aria-pressed={selectedForecastIdx === idx}
              onclick={() => clickForecastCard(idx)}
            >
              <DeckCard
                {palette}
                {mapBase}
                art={deckArt}
                kind="threat"
                city={cid}
                title={inc?.title}
                body={inc?.body}
                shownAt={126}
              />
            </button>
            <div class="f-arrows">
              <InspectSlip {palette} stamp="FORECAST ORDER" headline={`Move ${cityName(cid)} Earlier`}>
                <p class="slip-text">Shifts {cityName(cid)} one slot closer to the top of the Threat deck (drawn sooner).</p>
                {#snippet trigger()}
                  <button type="button" disabled={idx === 0} onclick={() => shiftForecast(idx, -1)} aria-label={`Move ${cityName(cid)} earlier`}>←</button>
                {/snippet}
              </InspectSlip>
              <InspectSlip {palette} stamp="FORECAST ORDER" headline={`Move ${cityName(cid)} Later`}>
                <p class="slip-text">Delays {cityName(cid)} one slot deeper inside the top 6 Threat cards.</p>
                {#snippet trigger()}
                  <button type="button" disabled={idx === forecastOrder.length - 1} onclick={() => shiftForecast(idx, 1)} aria-label={`Move ${cityName(cid)} later`}>→</button>
                {/snippet}
              </InspectSlip>
            </div>
          </div>
        {/each}
      </div>
    </section>
  {:else if crisis === "cover-mitigation"}
    <!-- Tactile Cover Mitigation Spread with REAL Pointer-Coupled Foil Scratch-Off & 3D Passport Trigger -->
    <section
      class="desk-slip-cluster"
      class:passport-open={table.open !== null}
      aria-label="Check Surveillance and Cover Mitigation"
    >
      <PaperSheet {palette} stock="security" tilt={-0.6} seed={105}>
        <div class="mitigation-sheet">
          <header class="slip-head">
            <span class="badge crimson">CHECK SURVEILLANCE · EAST BERLIN (2 SURVEILLANCE)</span>
            <button
              type="button"
              class="action-btn"
              onclick={() => {
                table.togglePassport("green");
                soundscape.playFoley("paper-slide");
              }}
            >
              {table.open === "green" ? "Close 3D Passport" : "Open 3D Passport"}
            </button>
          </header>

          <div class="mitigation-body">
            <div class="foil-rub-bay">
              <canvas
                bind:this={foilCanvas}
                class="foil-pip-canvas"
                aria-label="Drag across metallic silver foil pip to scratch 1 cover"
                onpointerdown={onFoilDown}
                onpointermove={onFoilMove}
                onpointerup={onFoilUp}
                onpointercancel={onFoilUp}
              ></canvas>
              <span class="meta-text">
                {foilScratch >= 0.99 ? "FOIL SCRATCHED · LIABILITY REVEALED" : "DRAG FOIL TO SCRATCH 1 COVER"}
              </span>
            </div>

            <div class="mitigation-options">
              <p class="solo-copy">
                <RulesCopy text="Before scratching metallic cover foil, spend a Suitcase box or trigger Collective Manager to avoid cover loss." />
              </p>
              <div class="step-pills">
                <button
                  type="button"
                  class="step-pill"
                  aria-pressed={mitigationChoice === "suitcase"}
                  onclick={() => {
                    mitigationChoice = "suitcase";
                    soundscape.playFoley("typewriter");
                  }}
                >
                  Check Suitcase Box (Avoid Loss)
                </button>
                <button
                  type="button"
                  class="step-pill"
                  aria-pressed={mitigationChoice === "manager"}
                  onclick={() => {
                    mitigationChoice = "manager";
                    soundscape.playFoley("paper-slide");
                  }}
                >
                  Collective Manager (Discard 1 Card)
                </button>
                {#if foilScratch > 0}
                  <button type="button" class="step-pill" onclick={() => (foilScratch = 0)}>Reset Foil</button>
                {/if}
              </div>
            </div>
          </div>
        </div>
      </PaperSheet>
    </section>
  {:else}
    <!-- Painted DeckCard + Tilted PaperSheet Crisis Card tucked cleanly in upper-left/mid-left clear of 3D Passports -->
    <section class="desk-slip-cluster" aria-label="Active crisis card and interrupt">
      <div class="drawn-card-frame">
        {#if crisis === "escalation"}
          <DeckCard {palette} {mapBase} art={deckArt} kind="escalation" shownAt={114} />
          {#if escalationStep === 2}
            <InspectSlip {palette} stamp="OUT-OF-TURN EVENT" headline="Counter-Intelligence">
              <p class="slip-text">Play before Intensify reshuffles the Threat discard pile to remove 1 dangerous city to the Game End area.</p>
              {#snippet trigger()}
                <button
                  type="button"
                  class="event-peek"
                  aria-pressed={counterIntelUsed}
                  onclick={() => {
                    counterIntelUsed = !counterIntelUsed;
                    soundscape.playFoley("stamp-thump");
                  }}
                >
                  <DeckCard
                    {palette}
                    {mapBase}
                    art={deckArt}
                    kind="event"
                    title="Counter-Intelligence"
                    body="Put 1 card from the Threat discard pile into the game end area. Play any time. You may play this between the Add Agents and Intensify steps of an escalation. Not an action."
                    shownAt={110}
                  />
                </button>
              {/snippet}
            </InspectSlip>
          {/if}
        {:else if crisis === "satellite"}
          <DeckCard {palette} {mapBase} art={deckArt} kind="satellite" region="europe" shownAt={118} />
        {:else if crisis === "incident"}
          <DeckCard
            {palette}
            {mapBase}
            art={deckArt}
            kind="threat"
            city="east-berlin"
            title={THREAT_INCIDENTS["east-berlin"]!.title}
            body={THREAT_INCIDENTS["east-berlin"]!.body}
            shownAt={118}
          />
        {:else}
          <DeckCard {palette} {mapBase} art={deckArt} kind="infection" city="cairo" shownAt={118} />
        {/if}
      </div>

      <PaperSheet {palette} stock="manila" tilt={-0.5} seed={crisis.length * 31}>
        <div class="crisis-slip">
          {#if crisis === "escalation"}
            <div class="slip-head">
              <span class="badge crimson">ESCALATION · 4-STEP BEAT</span>
              <span class="meta-text">THREAT TRACK SYNCED</span>
            </div>
            <div class="step-pills">
              {#each (["1. Threat +1", "2. Bottom Agents", "3. Intensify (Pause)", "4. Pursuit"] as const) as stepLabel, idx (stepLabel)}
                <button
                  type="button"
                  class="step-pill"
                  aria-pressed={escalationStep === idx}
                  onclick={() => applyEscalationStep(idx as 0 | 1 | 2 | 3)}
                >
                  {stepLabel}
                </button>
              {/each}
            </div>
            <p class="solo-copy">
              {#if escalationStep === 0}
                Step 1: Threat Level advances along the 3D board track from 3 → 4.
              {:else if escalationStep === 1}
                Step 2: Draw the bottom Threat card (East Berlin) and deploy 3 Soviet agents on the board.
              {:else if escalationStep === 2}
                <RulesCopy text="PAUSE BEFORE INTENSIFY: Click the Counter-Intelligence matchbook card to remove 1 Threat discard before reshuffling." />
              {:else}
                Step 4 (Rule X): Active Pursuit tokens advance 1 city toward the nearest Soviet border unless blocked by a Checkpoint.
              {/if}
            </p>
            {#if escalationStep === 2 && counterIntelUsed}
              <span class="played-stamp">COUNTER-INTELLIGENCE PLAYED · CARD REMOVED TO GAME END</span>
            {/if}
          {:else if crisis === "incident"}
            <div class="slip-head">
              <span class="badge crimson">MULTI-CITY INCIDENT WAVE</span>
              <button type="button" class="action-btn" onclick={() => fireBurst("incident")}>Replay 3D Shockwave</button>
            </div>
            <p class="solo-copy">
              <RulesCopy text="East Berlin & Paris triggered simultaneously — draw only ONE shared bottom Threat card (East Berlin · Sleeper Cells Activate: place an agent in every city with 1 or more Incident tokens in South America)." />
            </p>
          {:else if crisis === "outbreak"}
            <div class="slip-head">
              <span class="badge medusa">CHAIN MEDUSA OUTBREAK · 3 CITIES</span>
              <button type="button" class="action-btn" onclick={() => fireBurst("medusa")}>Replay Chain Outbreak</button>
            </div>
            <p class="solo-copy">
              <RulesCopy text="Cairo (3 Disease cubes) → chains to Istanbul → chains to Baghdad. Each city can outbreak at most once per Infection card (Rule Z)." />
            </p>
          {:else}
            <div class="slip-head">
              <span class="badge blue">SATELLITE LAUNCH · RULE W</span>
              <button type="button" class="action-btn" onclick={() => soundscape.playFoley("radar-ping")}>Ping Orbital Sweep</button>
            </div>
            <p class="solo-copy">
              <RulesCopy text="Resolved before Escalation: Soviet Reconnaissance Satellite enters orbit over Europe, raising surveillance across the theater until disabled in PEARL." />
            </p>
          {/if}
        </div>
      </PaperSheet>
    </section>
  {/if}
</div>

<style>
  .crisis-stage {
    position: relative;
    width: 100%;
    height: clamp(30.5rem, calc(100vh - 8.4rem), 46rem);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  /* Anchored in calm lower-left hemisphere; lifts cleanly to top-left above open 3D passport when inspecting */
  .desk-slip-cluster {
    position: absolute;
    left: 0.7rem;
    bottom: 5.45rem;
    z-index: var(--z-hud);
    display: flex;
    align-items: flex-end;
    gap: 0.58rem;
    max-width: min(40rem, calc(100% - 1.4rem));
  }

  .desk-slip-cluster.passport-open {
    top: 0.42rem;
    bottom: auto;
    left: 0.55rem;
    align-items: flex-start;
  }

  .desk-slip-cluster.passport-open .mitigation-sheet {
    padding: 0.36rem 0.54rem;
    gap: 0.24rem;
    max-width: 29rem;
  }

  .desk-slip-cluster.passport-open .foil-rub-bay {
    padding: 0.24rem 0.38rem;
  }

  .desk-slip-cluster.passport-open .foil-pip-canvas {
    width: 3.9rem;
    height: 3.9rem;
  }

  .desk-slip-cluster.passport-open .solo-copy {
    font-size: 0.72rem;
    line-height: 1.24;
  }

  .drawn-card-frame {
    display: flex;
    align-items: flex-end;
    gap: 0.4rem;
    flex-shrink: 0;
  }

  .event-peek {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    transform: rotate(2.5deg);
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .event-peek:hover,
  .event-peek[aria-pressed="true"] {
    transform: translateY(-6px) rotate(0deg);
    outline: 2.5px solid var(--signal-attention);
  }

  .crisis-slip,
  .mitigation-sheet {
    padding: 0.5rem 0.68rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.36rem;
    max-width: 24.5rem;
  }

  .mitigation-sheet {
    max-width: 31rem;
  }

  .slip-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
  }

  .badge {
    padding: 0.14rem 0.5rem;
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--surface-map-margin);
  }

  .badge.crimson {
    background: var(--signal-espionage-deep);
  }

  .badge.medusa {
    background: var(--signal-medusa);
    color: var(--ink-paper);
  }

  .badge.blue {
    background: var(--surface-blueprint-deep);
  }

  .meta-text {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .step-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.34rem;
  }

  .step-pill,
  .action-btn {
    padding: 0.28rem 0.56rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    cursor: pointer;
  }

  .step-pill[aria-pressed="true"],
  .action-btn {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
    color: var(--ink-paper);
  }

  .solo-copy {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.4;
  }

  .played-stamp {
    padding: 0.24rem 0.52rem;
    border: 1.6px solid var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
  }

  /* Cover Mitigation pointer-coupled foil scratch-off */
  .mitigation-body {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.78rem;
    align-items: center;
  }

  .foil-rub-bay {
    display: grid;
    justify-items: center;
    gap: 0.24rem;
    padding: 0.42rem 0.56rem;
    border: 1.4px dashed var(--border-paper);
    background: var(--surface-security-paper);
  }

  .foil-pip-canvas {
    width: 6rem;
    height: 6rem;
    cursor: crosshair;
    touch-action: none;
  }

  .mitigation-options {
    display: grid;
    gap: 0.45rem;
  }

  /* Forecast spread of 6 real painted Threat DeckCards clear of the bottom 3D Passports */
  .forecast-spread {
    position: absolute;
    left: 50%;
    top: 2.6rem;
    transform: translateX(-50%);
    z-index: var(--z-hud);
    display: grid;
    justify-items: center;
    gap: 0.58rem;
    max-width: calc(100% - 1.5rem);
  }

  .forecast-header {
    padding: 0.36rem 0.7rem;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    color: var(--ink-paper);
  }

  .forecast-fan {
    display: flex;
    align-items: flex-start;
    gap: 0.52rem;
  }

  .forecast-slot {
    display: grid;
    justify-items: center;
    gap: 0.26rem;
  }

  .slot-rank {
    padding: 0.08rem 0.44rem;
    background: var(--surface-manila);
    border: 1.2px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
  }

  .card-pick {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .card-pick:hover,
  .forecast-slot[data-selected="true"] .card-pick {
    transform: translateY(-8px);
    outline: 2.5px solid var(--signal-attention);
    border-radius: 6px;
  }

  .f-arrows {
    display: flex;
    gap: 0.24rem;
  }

  .f-arrows button {
    padding: 0.1rem 0.42rem;
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-weight: 800;
    cursor: pointer;
  }

  .f-arrows button:disabled {
    background: var(--surface-manila-deep);
    border-color: var(--border-paper);
    color: var(--ink-paper-muted);
    cursor: not-allowed;
  }

  .slip-text {
    margin: 0;
    font-size: 0.78rem;
    line-height: 1.35;
  }
</style>
