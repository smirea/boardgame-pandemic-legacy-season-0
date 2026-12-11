<script lang="ts">
  import { pack, type Affiliation, type AssetId, type CityId, type PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import type { DeckArtSet } from "#lib/cards/deckCards.ts";
  import { resolveLegacyCard } from "#lib/legacy/legacyData.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import { paintPassportCover } from "#lib/scene/art.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import AnnualReviewSpread from "./AnnualReviewSpread.svelte";

  export type CampaignFlowPhase = "lobby" | "setup" | "evaluation" | "upkeep" | "finale";

  let {
    palette,
    mapBase,
    deckArt = {},
    phase = "lobby",
  }: {
    palette: Palette;
    mapBase?: HTMLImageElement;
    deckArt?: DeckArtSet;
    phase?: CampaignFlowPhase;
  } = $props();

  // Lobby state
  let seatCount = $state<2 | 3 | 4>(4);
  let soloMultiHand = $state(false);
  let readySeats = $state<Record<PassportColor, boolean>>({
    green: true,
    black: true,
    pink: false,
    white: true,
  });
  let lobbyLaunched = $state(false);

  // Setup state
  let setupStep = $state<0 | 1 | 2 | 3>(2);
  let legacyDrawn = $state(false);
  let threatFlips = $state(3);
  let fundedEvents = $state<string[]>(["airlift", "counter-intelligence"]);
  let startingAliases = $state<Record<PassportColor, Affiliation>>({
    black: "allied",
    green: "allied",
    pink: "neutral",
    white: "allied",
  });

  // Evaluation state (exact canonical funding deltas from overlay/game-calendar: -1 / +1 / +2)
  let evalTier = $state<"SUCCEEDING" | "ADEQUATE" | "FAILING">("SUCCEEDING");

  // Upkeep state: distinct Contacts, Visas, and Covert Gear from @repo/game pack.assets
  const UPKEEP_CATALOG_IDS: readonly { id: AssetId; cityLabel?: string }[] = [
    { id: "shop-owner", cityLabel: "Paris" },
    { id: "crime-boss", cityLabel: "Mexico City" },
    { id: "visa-1", cityLabel: "Istanbul" },
    { id: "visa-2", cityLabel: "Cairo" },
    { id: "spy-camera" },
    { id: "auth-424" },
  ];
  let door19Bonus = $state(false);
  let purchasedAssets = $state<string[]>(["visa-1"]);

  let glancingAtMap = $state(false);

  const stage = new Stage();
  stage.add("flow", { stamp: 1, glance: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.flow ?? { stamp: 1, glance: 0 });

  function slamStamp(name: string) {
    soundscape.playFoley("stamp-thump");
    if (stage.poses.flow) stage.poses.flow.stamp = 0;
    stage.play({
      name,
      steps: [{ move: "flow", to: { stamp: 1 }, ms: 220, ease: "drop" }],
    });
  }

  function selectEvalTier(next: "SUCCEEDING" | "ADEQUATE" | "FAILING") {
    evalTier = next;
    slamStamp(`Stamp ${next} post-game evaluation`);
  }

  function toggleEvent(id: string) {
    if (fundedEvents.includes(id)) {
      fundedEvents = fundedEvents.filter((e) => e !== id);
    } else if (fundedEvents.length < 4) {
      fundedEvents = [...fundedEvents, id];
    }
    soundscape.playFoley("paper-slide");
  }

  function toggleAsset(id: string) {
    if (purchasedAssets.includes(id)) {
      purchasedAssets = purchasedAssets.filter((a) => a !== id);
      soundscape.playFoley("paper-slide");
    } else {
      const asset = pack.assetById[id as AssetId];
      if (!asset || asset.cost > budgetRemaining) return;
      purchasedAssets = [...purchasedAssets, id];
      slamStamp(`Requisition ${asset.name}`);
    }
  }

  function toggleGlance() {
    glancingAtMap = !glancingAtMap;
    soundscape.playFoley("paper-slide");
    stage.play({
      name: glancingAtMap ? "Slide campaign overlay aside to inspect map" : "Return campaign overlay to desk",
      steps: [{ move: "flow", to: { glance: glancingAtMap ? 1 : 0 }, ms: 280, ease: "glide" }],
    });
  }

  const activeSeats = $derived(SEATS.slice(0, seatCount));
  const lobbyAllReady = $derived(soloMultiHand || activeSeats.every((s) => readySeats[s]));
  const totalBudget = $derived(6 + (door19Bonus ? 6 : 0));
  const budgetSpent = $derived(
    purchasedAssets.reduce((sum, id) => sum + (pack.assetById[id as AssetId]?.cost ?? 0), 0),
  );
  const budgetRemaining = $derived(totalBudget - budgetSpent);
  const draftEvents = $derived(pack.events.slice(0, 6));
  const mapUrl = $derived(mapBase ? paintMap(palette, mapBase, 1).toDataURL("image/jpeg", 0.88) : null);

  // Real production prior art: Grok-illustrated Legacy cards + live embossed leather Passports
  const aprilStopCard = resolveLegacyCard("legacy/04-01");
  const aprilBriefingCard = resolveLegacyCard("legacy/04-02");
  const activeLegacyCard = $derived(legacyDrawn ? aprilBriefingCard : aprilStopCard);
  const passportCoverUrls = $derived(
    Object.fromEntries(
      activeSeats.map((seat) => [
        seat,
        paintPassportCover(palette, seat, {
          ...agentRoster[seat],
          affiliation: startingAliases[seat],
        }).toDataURL("image/png"),
      ]),
    ) as Record<PassportColor, string>,
  );

  const SETUP_THREAT_CARD: Record<3 | 6 | 9, { city: CityId; title: string; body: string }> = {
    3: {
      city: "east-berlin",
      title: "Sleeper Cells Activate",
      body: "Place an agent in every city with 1 or more Incident tokens in South America.",
    },
    6: {
      city: "cairo",
      title: "Sleeper Cells Activate",
      body: "Place an agent in every city with 1 or more Incident tokens in Europe.",
    },
    9: {
      city: "moscow",
      title: "Recognized",
      body: "Players in Europe or Africa (that are not in a safehouse) each lose 1 cover.",
    },
  };
  const currentThreatCard = $derived(SETUP_THREAT_CARD[(threatFlips <= 3 ? 3 : threatFlips <= 6 ? 6 : 9)]);

  const EVAL_DETAILS = {
    SUCCEEDING: { failed: "0 Failed Objectives", delta: "−1 Funding (5 → 4)", routing: "Advance to Next Month + Spend Budget", budget: "+6 Units" },
    ADEQUATE: { failed: "1 Failed Objective", delta: "+1 Funding (5 → 6)", routing: "Advance to Next Month + Spend Budget", budget: "+4 Units" },
    FAILING: { failed: "2+ Failed Objectives", delta: "+2 Funding (5 → 7)", routing: "Replay Month (Late Attempt) · No Advance", budget: "+2 Units" },
  } as const;
</script>

<DeskSurface {palette}>
  <div
    class="flow-stage"
    data-stage-pose={JSON.stringify(pose)}
    {@attach feedback("CampaignFlowStage", () => ({
      phase,
      seatCount,
      soloMultiHand,
      setupStep,
      evalTier,
      budgetRemaining,
      glancingAtMap,
    }))}
  >
    {#if mapUrl}
      <div class="map-underlay-wrap" class:revealed={glancingAtMap} aria-hidden={!glancingAtMap}>
        <img class="map-underlay" src={mapUrl} alt="1962 world map beneath campaign spread" draggable="false" />
      </div>
    {/if}

    <div
      class="flow-overlay"
      class:aside={glancingAtMap}
      style:transform={pose.glance > 0.01 ? `translateX(${pose.glance * 116}%)` : undefined}
      style:opacity={Math.max(0, 1 - pose.glance * 1.15)}
    >
      {#if phase === "lobby"}
        <!-- Organic Desk Spread: Tilted Operative Polaroids Scaled to Active Seat Count + Campaign Dossier -->
        <div class="lobby-desk">
          <div class="polaroid-spread" style:--seat-count={seatCount}>
            {#each activeSeats as seat, idx (seat)}
              {@const id = agentRoster[seat]}
              {@const tilt = (idx - (seatCount - 1) / 2) * 2.1}
              <button
                type="button"
                class="lobby-polaroid"
                class:ready={soloMultiHand || readySeats[seat]}
                class:missing={!soloMultiHand && !readySeats[seat]}
                style:--seat-col={`var(--seat-${seat})`}
                style:--tilt={`${tilt}deg`}
                aria-pressed={soloMultiHand || readySeats[seat]}
                onclick={() => {
                  if (soloMultiHand) return;
                  readySeats = { ...readySeats, [seat]: !readySeats[seat] };
                  soundscape.playFoley("radio-click");
                }}
              >
                <div class="seat-photo">
                  <AgentPortrait {palette} {seat} affiliation="allied" size="lg" fill transparent />
                </div>
                <strong>{id.surname}</strong>
                <span class="seat-ready">
                  {soloMultiHand ? "LOCAL OPERATIVE" : readySeats[seat] ? "READY ✓" : "AWAITING SEAT"}
                </span>
              </button>
            {/each}
          </div>

          <PaperSheet {palette} stock="manila" tilt={0.35} seed={19}>
            <section class="panel-pad" aria-label="1962 Situation Room Table Lobby">
              <header class="panel-head">
                <div>
                  <span class="micro-stamp">LANGLEY SITUATION ROOM · TABLE LOBBY</span>
                  <h3>OPERATION COLD FRONT · PROLOGUE</h3>
                </div>
                <div class="mini-pills">
                  {#each ([2, 3, 4] as const) as count (count)}
                    <button
                      type="button"
                      class="mini-btn"
                      aria-pressed={seatCount === count}
                      onclick={() => (seatCount = count)}
                    >
                      {count}P
                    </button>
                  {/each}
                  <button
                    type="button"
                    class="mini-btn"
                    aria-pressed={soloMultiHand}
                    onclick={() => {
                      soloMultiHand = !soloMultiHand;
                      soundscape.playFoley("radio-click");
                    }}
                  >
                    {soloMultiHand ? "Solo Multi-Hand" : "Shared Table"}
                  </button>
                </div>
              </header>

              <footer class="lobby-foot">
                <span>
                  {soloMultiHand
                    ? `Solo Multi-Hand active: all ${seatCount} operatives controlled locally (peer ready gate collapsed).`
                    : `${activeSeats.filter((s) => readySeats[s]).length} of ${seatCount} seats ready · Seed #1962`}
                </span>
                <button
                  type="button"
                  class="launch-cta"
                  class:ready={lobbyAllReady}
                  disabled={!lobbyAllReady}
                  onclick={() => {
                    lobbyLaunched = true;
                    slamStamp("Authorize Prologue Briefing launch");
                  }}
                >
                  {lobbyLaunched
                    ? "Prologue Briefing Authorized ✓"
                    : lobbyAllReady
                      ? "Launch Prologue Briefing"
                      : `Awaiting ${activeSeats.filter((s) => !readySeats[s]).length} Operative${activeSeats.filter((s) => !readySeats[s]).length === 1 ? "" : "s"}`}
                </button>
              </footer>
            </section>
          </PaperSheet>
        </div>
      {:else if phase === "setup"}
        <!-- 4-Stage Interactive Month Setup with Real Painted DeckCards -->
        <PaperSheet {palette} stock="manila" tilt={0.2} seed={40}>
          <section class="panel-pad" aria-label="4-Stage Month Setup">
            <header class="panel-head">
              <div>
                <span class="micro-stamp">PRE-GAME MONTH SETUP · APRIL 1962</span>
                <h3>4-STAGE DEPLOYMENT RAIL</h3>
              </div>
              <div class="mini-pills">
                {#each (["1. Legacy", "2. 9 Threat Flips", "3. Event Draft", "4. Starting Alias"] as const) as label, idx (label)}
                  <button
                    type="button"
                    class="mini-btn"
                    aria-pressed={setupStep === idx}
                    onclick={() => {
                      setupStep = idx as 0 | 1 | 2 | 3;
                      soundscape.playFoley("paper-slide");
                    }}
                  >
                    {label}
                  </button>
                {/each}
              </div>
            </header>

            {#if setupStep === 0}
              <div class="legacy-stage-row">
                <button
                  type="button"
                  class="legacy-deck-btn"
                  aria-pressed={legacyDrawn}
                  onclick={() => {
                    legacyDrawn = !legacyDrawn;
                    soundscape.playFoley("paper-slide");
                  }}
                >
                  <img
                    class="legacy-card-art"
                    src={activeLegacyCard.artUrl}
                    alt={`Legacy Deck ${activeLegacyCard.monthLabel} illustrated card`}
                  />
                </button>
                <div class="legacy-reading-slip" class:drawn={legacyDrawn}>
                  <span class="micro-stamp">LEGACY DECK · {activeLegacyCard.monthLabel}</span>
                  <strong>
                    {legacyDrawn
                      ? "APRIL · MISSION BRIEFING · OPEN BOX 0007"
                      : "STOP · DRAW BEFORE APRIL"}
                  </strong>
                  <p>
                    <RulesCopy
                      text={legacyDrawn
                        ? "No news on Sabik, but the Reds'll keep us plenty busy. They're buildin' a 'control center' in Europe and running another MEDUSA trial. OPEN Safe Deposit Box 0007 and read its contents."
                        : "Draw this card just before you set up your first game in April, then advance through the Legacy Deck until the next STOP divider before flipping opening Threat cards."}
                    />
                  </p>
                  <button
                    type="button"
                    class="stamp-cta"
                    onclick={() => {
                      legacyDrawn = !legacyDrawn;
                      soundscape.playFoley("paper-slide");
                    }}
                  >
                    {legacyDrawn ? "Return to April STOP Gate" : "Draw April Briefing (Open Box 0007)"}
                  </button>
                </div>
              </div>
            {:else if setupStep === 1}
              <div class="threat-flip-bay">
                {#if mapBase}
                  <DeckCard
                    {palette}
                    {mapBase}
                    art={deckArt}
                    kind="threat"
                    city={currentThreatCard.city}
                    title={currentThreatCard.title}
                    body={currentThreatCard.body}
                    size="md"
                  />
                {/if}
                <div class="flip-tiers">
                  <span class="micro-stamp">OPENING THREAT DEPLOYMENT · {threatFlips} / 9 FLIPPED</span>
                  <div class="tier-ledger">
                    <div class="tier-row" data-done={threatFlips >= 3}>
                      <strong>3 × 3 Soviet Agents</strong>
                      <span>East Berlin · Paris · Cairo</span>
                    </div>
                    <div class="tier-row" data-done={threatFlips >= 6}>
                      <strong>3 × 2 Soviet Agents</strong>
                      <span>Algiers · Lagos · Havana</span>
                    </div>
                    <div class="tier-row" data-done={threatFlips >= 9}>
                      <strong>3 × 1 Soviet Agent</strong>
                      <span>Moscow · Prague · Tokyo</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="stamp-cta"
                    onclick={() => {
                      threatFlips = threatFlips >= 9 ? 3 : threatFlips + 3;
                      soundscape.playFoley("paper-slide");
                    }}
                  >
                    {threatFlips >= 9 ? "Reset Opening Flips" : "Flip Next 3 Threat Cards"}
                  </button>
                </div>
              </div>
            {:else if setupStep === 2}
              <div class="matchbook-fan">
                {#each draftEvents as ev (ev.id)}
                  {@const selected = fundedEvents.includes(ev.id)}
                  <InspectSlip {palette} stamp={selected ? "FUNDED EVENT" : "EVENT MATCHBOOK"} headline={ev.name}>
                    <p class="slip-text"><RulesCopy text={ev.text} /></p>
                    {#snippet trigger()}
                      <button
                        type="button"
                        class="matchbook-pick"
                        aria-pressed={selected}
                        onclick={() => toggleEvent(ev.id)}
                      >
                        {#if mapBase}
                          <DeckCard
                            {palette}
                            {mapBase}
                            art={deckArt}
                            kind="event"
                            title={ev.name}
                            body={ev.text}
                            size="md"
                          />
                        {/if}
                        <span class="pick-tag">{selected ? "FUNDED ✓" : "DRAFT"}</span>
                      </button>
                    {/snippet}
                  </InspectSlip>
                {/each}
              </div>
              <footer class="lobby-foot">
                <span>FUNDING LEVEL: <strong>4 EVENTS</strong> ({fundedEvents.length} / 4 matchbook events drafted into Player Deck)</span>
                <button type="button" class="stamp-cta" onclick={() => (setupStep = 3)}>CONFIRM FUNDED EVENTS →</button>
              </footer>
            {:else}
              <div class="alias-pick-grid" style:--seat-count={seatCount}>
                {#each activeSeats as seat (seat)}
                  <div class="alias-seat-slip" style:--seat-col={`var(--seat-${seat})`}>
                    <div class="alias-passport-row">
                      <img
                        class="alias-passport-thumb"
                        src={passportCoverUrls[seat]}
                        alt={`${agentRoster[seat].surname} ${startingAliases[seat]} embossed leather passport cover`}
                      />
                      <div class="alias-seat-meta">
                        <strong>{agentRoster[seat].surname}</strong>
                        <span class="micro-stamp">WASHINGTON</span>
                        <span class="alias-active-badge" data-aff={startingAliases[seat]}>
                          <InlineSymbol id={startingAliases[seat]} size="sm" />
                          <span>{startingAliases[seat].toUpperCase()}</span>
                        </span>
                      </div>
                    </div>
                    <div class="alias-toggle-row">
                      {#each (["allied", "neutral"] as const) as aff (aff)}
                        <button
                          type="button"
                          class="alias-aff-btn"
                          data-aff={aff}
                          aria-pressed={startingAliases[seat] === aff}
                          onclick={() => {
                            startingAliases = { ...startingAliases, [seat]: aff };
                            soundscape.playFoley("paper-slide");
                          }}
                        >
                          <InlineSymbol id={aff} size="sm" />
                          <span>{aff.toUpperCase()}</span>
                        </button>
                      {/each}
                    </div>
                  </div>
                {/each}
              </div>
            {/if}
          </section>
        </PaperSheet>
      {:else if phase === "evaluation"}
        <!-- Post-Game Evaluation with EXACT Canonical Funding Deltas (-1 / +1 / +2) -->
        <PaperSheet {palette} stock="manila-deep" tilt={-0.35} seed={501}>
          <section class="panel-pad" aria-label="Post-Game Evaluation">
            <header class="panel-head">
              <div>
                <span class="micro-stamp">POST-GAME EVALUATION · LANGLEY DEBRIEFING (PRIOR FUNDING: 5)</span>
                <h3>MARCH 1962 · EARLY ATTEMPT REPORT</h3>
              </div>
              <div class="mini-pills">
                {#each (["SUCCEEDING", "ADEQUATE", "FAILING"] as const) as tier (tier)}
                  <button
                    type="button"
                    class="mini-btn"
                    aria-pressed={evalTier === tier}
                    onclick={() => selectEvalTier(tier)}
                  >
                    {tier}
                  </button>
                {/each}
              </div>
            </header>

            <div class="eval-body">
              <div class="eval-metrics">
                <div class="metric-row">
                  <span>OBJECTIVES RESULT</span>
                  <strong>{EVAL_DETAILS[evalTier].failed}</strong>
                </div>
                <div class="metric-row">
                  <span>FUNDING ADJUSTMENT</span>
                  <strong>{EVAL_DETAILS[evalTier].delta}</strong>
                </div>
                <div class="metric-row">
                  <span>NEXT MONTH ROUTING</span>
                  <strong>{EVAL_DETAILS[evalTier].routing}</strong>
                </div>
                <div class="metric-row">
                  <span>UPKEEP BUDGET EARNED</span>
                  <strong>{EVAL_DETAILS[evalTier].budget}</strong>
                </div>
              </div>

              <div
                class="eval-stamp"
                data-tier={evalTier}
                style:transform={`rotate(-8deg) scale(${1.35 - pose.stamp * 0.35})`}
                style:opacity={pose.stamp}
              >
                <strong>{evalTier}</strong>
                <span>CIA OPERATIONS · MAR 1962</span>
              </div>
            </div>
          </section>
        </PaperSheet>
      {:else if phase === "upkeep"}
        <!-- Spend Budget Upkeep: Distinct Contacts, Visas, and Covert Gear with 100% Untruncated Rules -->
        <PaperSheet {palette} stock="manila" tilt={0.28} seed={719}>
          <section class="panel-pad" aria-label="Spend Budget Upkeep Spread">
            <header class="panel-head">
              <div>
                <span class="micro-stamp">UPKEEP · SPEND BUDGETARY UNITS</span>
                <h3>REQUISITION CONTACTS, VISAS & COVERT GEAR</h3>
              </div>
              <div class="mini-pills">
                <span class="budget-pill">BUDGET: {budgetRemaining} / {totalBudget} UNITS</span>
                <button
                  type="button"
                  class="mini-btn"
                  aria-pressed={door19Bonus}
                  onclick={() => {
                    door19Bonus = !door19Bonus;
                    soundscape.playFoley("briefcase-clasp");
                  }}
                >
                  {door19Bonus ? "Door 19 (+6) Active" : "+ Door 19 Bonus"}
                </button>
              </div>
            </header>

            <div class="upkeep-grid">
              {#each UPKEEP_CATALOG_IDS as item (item.id)}
                {@const asset = pack.assetById[item.id]!}
                {@const bought = purchasedAssets.includes(item.id)}
                <button
                  type="button"
                  class="asset-slip"
                  aria-pressed={bought}
                  disabled={!bought && asset.cost > budgetRemaining}
                  onclick={() => toggleAsset(item.id)}
                >
                  <div class="slip-top">
                    <strong>{asset.name}{item.cityLabel ? ` (${item.cityLabel})` : ""}</strong>
                    <span>{asset.category.toUpperCase()} · {asset.cost} BU</span>
                  </div>
                  <p><RulesCopy text={asset.text} /></p>
                  {#if bought}
                    <span class="req-stamp">REQUISITIONED · ATTACHED TO PASSPORT</span>
                  {/if}
                </button>
              {/each}
            </div>
          </section>
        </PaperSheet>
      {:else}
        <AnnualReviewSpread {palette} />
      {/if}
    </div>

    {#if mapUrl}
      <button type="button" class="glance-btn" aria-pressed={glancingAtMap} onclick={toggleGlance}>
        {glancingAtMap ? "Return Campaign Overlay" : "Slide Aside — Glance at Map"}
      </button>
    {/if}
  </div>
</DeskSurface>

<style>
  .flow-stage {
    position: relative;
    min-height: 29.5rem;
    display: grid;
    align-items: center;
    overflow: hidden;
  }

  .map-underlay-wrap {
    position: absolute;
    inset: 0.45rem;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0.22;
    transition: opacity var(--duration-standard) var(--ease-mechanical);
    pointer-events: none;
  }

  .map-underlay-wrap.revealed {
    opacity: 1;
  }

  .map-underlay {
    display: block;
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    box-shadow: var(--shadow-document);
  }

  .flow-overlay {
    position: relative;
    z-index: var(--z-hud);
    display: grid;
    gap: var(--space-3);
    padding-bottom: var(--space-9);
  }

  .flow-overlay.aside {
    pointer-events: none;
  }

  .glance-btn {
    position: absolute;
    left: 0.55rem;
    bottom: 0.35rem;
    z-index: var(--z-bar);
    padding: var(--space-1) var(--space-2-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.05em;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .glance-btn[aria-pressed="true"] {
    top: 0.6rem;
    bottom: auto;
    background: var(--signal-attention);
  }

  .launch-cta {
    padding: var(--space-2) var(--space-4);
    border: 1.8px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .launch-cta.ready {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
  }

  .launch-cta:disabled {
    opacity: 0.88;
    cursor: not-allowed;
  }

  /* Organic Lobby Polaroids spread across walnut desk */
  .lobby-desk {
    display: grid;
    gap: var(--space-3-5);
  }

  .polaroid-spread {
    display: grid;
    grid-template-columns: repeat(var(--seat-count, 4), minmax(0, 12.2rem));
    justify-content: center;
    gap: var(--space-4);
    padding: var(--space-1) 0;
  }

  .lobby-polaroid {
    padding: var(--space-1-5) var(--space-2) var(--space-2);
    border: 2px solid var(--ink-paper);
    border-bottom: 5px solid var(--seat-col);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    box-shadow: var(--shadow-document);
    transform: rotate(var(--tilt));
    cursor: pointer;
    overflow: visible;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      opacity var(--duration-fast) var(--ease-mechanical);
  }

  .lobby-polaroid.ready {
    transform: translateY(-7px) rotate(var(--tilt));
    outline: 2.5px solid var(--signal-attention);
  }

  .lobby-polaroid.ready .seat-photo :global(.agent-portrait) {
    transform: translateY(-10px) scale(1.06);
    filter: drop-shadow(0 6px 8px color-mix(in srgb, var(--ink-paper) 34%, transparent));
  }

  .lobby-polaroid.missing {
    border-style: dashed;
    border-color: var(--seat-col);
    background: color-mix(in srgb, var(--surface-map-margin) 82%, transparent);
    box-shadow: var(--shadow-slip);
  }

  .lobby-polaroid.missing .seat-ready {
    color: var(--ink-paper);
  }

  .lobby-polaroid.missing .seat-photo :global(.agent-portrait) {
    opacity: 0.34;
    filter: grayscale(0.88) contrast(1.1);
  }

  .lobby-polaroid:hover {
    transform: translateY(-11px) rotate(0deg);
  }

  .seat-photo {
    width: 100%;
    max-width: 9.8rem;
    overflow: visible;
  }

  .lobby-polaroid strong {
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 800;
  }

  .seat-ready {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .panel-pad {
    padding: var(--space-3) var(--space-3-5);
    display: grid;
    gap: var(--space-2);
    color: var(--ink-paper);
  }

  .finale-pad {
    padding: var(--space-2-5) var(--space-3-5);
    gap: var(--space-2);
  }

  .panel-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: var(--space-1-5);
  }

  .micro-stamp {
    display: block;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  h3 {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-lg);
    font-weight: 800;
    text-transform: uppercase;
  }

  .mini-pills,
  .bracket-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    align-items: center;
  }

  .mini-btn {
    padding: var(--space-1) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    cursor: pointer;
  }

  .mini-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .budget-pill {
    padding: var(--space-1) var(--space-2);
    background: var(--signal-attention);
    border: 1.4px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .lobby-foot {
    padding-top: var(--space-1-5);
    border-top: 1px dashed var(--border-paper);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
  }

  .stamp-cta {
    padding: var(--space-1-5) var(--space-3);
    border: 1.8px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.06em;
    cursor: pointer;
  }

  .stamp-cta:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* Setup Steps 1–4 */
  .legacy-stage-row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-4);
    align-items: center;
    padding: var(--space-1) 0;
  }

  .legacy-deck-btn {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    transform: rotate(-1.4deg);
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .legacy-deck-btn:hover,
  .legacy-deck-btn[aria-pressed="true"] {
    transform: translateY(-4px) rotate(0deg);
  }

  .legacy-card-art {
    display: block;
    width: 10.6rem;
    height: auto;
    border-radius: 5px;
    box-shadow: var(--shadow-document);
  }

  .legacy-reading-slip,
  .threat-flip-bay {
    padding: var(--space-3) var(--space-4);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    display: grid;
    gap: var(--space-2);
  }

  .legacy-reading-slip.drawn {
    border-color: var(--surface-blueprint-deep);
    background: var(--surface-security-paper);
  }

  .legacy-reading-slip p {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.42;
  }

  .threat-flip-bay {
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-4);
    align-items: center;
  }

  .flip-tiers {
    display: grid;
    gap: var(--space-2);
  }

  .tier-ledger {
    display: grid;
    gap: var(--space-1-5);
  }

  .tier-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-2-5);
    padding: var(--space-1) var(--space-2);
    border: 1.2px solid var(--border-paper);
    background: var(--surface-manila);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
  }

  .tier-row[data-done="true"] {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .matchbook-fan {
    display: flex;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-1) 0;
  }

  .matchbook-pick {
    padding: 0;
    border: 0;
    background: transparent;
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .matchbook-pick:hover,
  .matchbook-pick[aria-pressed="true"] {
    transform: translateY(-6px);
  }

  .pick-tag {
    padding: var(--space-0-5) var(--space-2);
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .matchbook-pick[aria-pressed="true"] .pick-tag {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
  }

  .alias-pick-grid {
    display: grid;
    grid-template-columns: repeat(var(--seat-count, 4), minmax(0, 1fr));
    gap: var(--space-2-5);
  }

  .alias-seat-slip {
    padding: var(--space-2) var(--space-2-5);
    border: 1.5px solid var(--ink-paper);
    border-top: 4px solid var(--seat-col);
    background: var(--surface-map-margin);
    display: grid;
    gap: var(--space-2);
    box-shadow: var(--shadow-slip);
  }

  .alias-passport-row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-2);
    align-items: center;
  }

  .alias-passport-thumb {
    display: block;
    width: 3.45rem;
    height: auto;
    border-radius: 3px;
    box-shadow: var(--shadow-slip);
  }

  .alias-seat-meta {
    display: grid;
    gap: var(--space-0-5);
  }

  .alias-active-badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.06em;
    color: var(--surface-passport-allied);
  }

  .alias-active-badge[data-aff="neutral"] {
    color: var(--surface-passport-neutral);
  }

  .alias-toggle-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1);
  }

  .alias-aff-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-1-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-xs);
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .alias-aff-btn[aria-pressed="true"][data-aff="allied"] {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
  }

  .alias-aff-btn[aria-pressed="true"][data-aff="neutral"] {
    background: var(--surface-passport-neutral);
    color: var(--surface-map-margin);
  }

  /* Upkeep 3-column untruncated catalog */
  .upkeep-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .asset-slip {
    padding: var(--space-2) var(--space-2-5);
    border: 1.4px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-1);
    text-align: left;
    align-content: start;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .asset-slip[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: color-mix(in srgb, var(--signal-attention) 34%, var(--surface-map-margin));
  }

  .asset-slip:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }

  .slip-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-1);
  }

  .slip-top strong {
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
  }

  .slip-top span {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .asset-slip p {
    margin: 0;
    font-size: var(--font-size-xs);
    line-height: 1.34;
  }

  .req-stamp {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--surface-passport-allied);
  }

  /* Evaluation */
  .eval-body {
    display: grid;
    grid-template-columns: 1.25fr 0.85fr;
    gap: var(--space-5);
    align-items: center;
    padding: var(--space-2) 0;
  }

  .eval-metrics {
    display: grid;
    gap: var(--space-2);
  }

  .metric-row {
    display: flex;
    justify-content: space-between;
    padding: var(--space-1-5) var(--space-2);
    border-bottom: 1.2px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
  }

  .eval-stamp {
    justify-self: center;
    padding: var(--space-2-5) var(--space-5);
    border: 4px solid var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
    text-align: center;
    display: grid;
    gap: var(--space-0-5);
  }

  .eval-stamp[data-tier="FAILING"] {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .eval-stamp[data-tier="ADEQUATE"] {
    border-color: var(--ink-paper);
    color: var(--ink-paper);
  }

  .eval-stamp strong {
    font-family: var(--font-display);
    font-size: var(--font-size-4xl);
    font-weight: 800;
    letter-spacing: 0.14em;
    line-height: 1;
  }

  .eval-stamp span {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .slip-text {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.34;
  }
</style>
