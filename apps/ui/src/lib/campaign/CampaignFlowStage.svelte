<script lang="ts">
  import { pack, type Affiliation, type AssetId, type CityId, type PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { VoteButton } from "@stefan.inc/boardgame-engine/svelte";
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

  // Finale state: canonical 12-08 Annual Review score tally + D243->D249 vs D246->D251 ZODIAC
  let finaleBranch = $state<"cia" | "sabik">("cia");
  let scoreBracket = $state<236 | 237 | 238 | 239 | 240>(236);
  let finaleFiled = $state(false);
  let glancingAtMap = $state(false);

  const stage = new Stage();
  stage.add("flow", { stamp: 1, tuck: 0, glance: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.flow ?? { stamp: 1, tuck: 0, glance: 0 });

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

  function fileAnnualReview() {
    finaleFiled = !finaleFiled;
    soundscape.playFoley(finaleFiled ? "stamp-thump" : "paper-slide");
    if (finaleFiled) {
      setTimeout(() => soundscape.playFoley("folder-tuck"), 180);
      if (stage.poses.flow) stage.poses.flow.stamp = 0;
      stage.play({
        name: "Stamp and file 1962 Annual Review into Personnel Folder",
        steps: [
          { move: "flow", to: { stamp: 1 }, ms: 200, ease: "drop" },
          { move: "flow", to: { tuck: 1 }, ms: 280, ease: "glide" },
        ],
      });
    } else {
      stage.play({
        name: "Pull 1962 Annual Review back onto desk",
        steps: [{ move: "flow", to: { tuck: 0, stamp: 1 }, ms: 220, ease: "settle" }],
      });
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
  const lobbyVoters = $derived(
    activeSeats.map((seat) => ({
      player: seat,
      name: agentRoster[seat].surname,
      color: palette.seat[seat].color,
      voted: soloMultiHand || readySeats[seat],
    })),
  );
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

  const BRACKET_SCORES: Record<236 | 237 | 238 | 239 | 240, { range: string; sample: number }> = {
    236: { range: "800 or higher", sample: 845 },
    237: { range: "650 – 799", sample: 715 },
    238: { range: "450 – 649", sample: 540 },
    239: { range: "300 – 449", sample: 375 },
    240: { range: "299 or lower", sample: 220 },
  };

  const reviewDebrief = $derived(pack.debriefArchive[scoreBracket] ?? pack.debriefArchive[236]!);
  // Canonical victory epilogue chains: CIA Branch D243 -> D249 vs Sabik / ZODIAC Branch D246 -> D251
  const epilogueLeadNum = $derived(finaleBranch === "cia" ? 243 : 246);
  const epilogueTailNum = $derived(finaleBranch === "cia" ? 249 : 251);
  const epilogueLead = $derived(pack.debriefArchive[epilogueLeadNum]!);
  const epilogueTail = $derived(pack.debriefArchive[epilogueTailNum]!);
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
      finaleBranch,
      scoreBracket,
      finaleFiled,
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
                  <AgentPortrait {palette} {seat} affiliation="allied" width={180} height={216} transparent />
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
                <div class="vote-host" data-ready={lobbyAllReady}>
                  <VoteButton
                    label={lobbyLaunched ? "Prologue Briefing Authorized" : "Launch Prologue Briefing"}
                    tally="ready"
                    voters={soloMultiHand ? [lobbyVoters[0]!] : lobbyVoters}
                    on={lobbyAllReady}
                    warn={!lobbyAllReady}
                    tone="good"
                    disabled={!lobbyAllReady}
                    onclick={() => {
                      lobbyLaunched = true;
                      slamStamp("Authorize Prologue Briefing launch");
                    }}
                  />
                </div>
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
                    shownAt={136}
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
                            shownAt={136}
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
                          <InlineSymbol id={startingAliases[seat]} size="0.88rem" />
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
                          <InlineSymbol id={aff} size="0.85rem" />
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
        <!-- December Grand Finale: 12-08 Annual Review sliding cleanly into a masked Personnel File pocket -->
        <div class="finale-desk-wrap">
          <div class="finale-pocket-mask">
            <div
              class="finale-spread"
              style:transform={pose.tuck > 0.01 ? `translateY(${pose.tuck * 44}px) scale(${1 - pose.tuck * 0.025})` : undefined}
            >
              <PaperSheet {palette} stock="manila-deep" tilt={-0.25} seed={1208}>
                <section class="panel-pad finale-pad" aria-label="December Grand Finale and Annual Review">
                  <header class="panel-head">
                    <div>
                      <span class="micro-stamp">DECEMBER 1962 · ANNUAL REVIEW & EPILOGUE</span>
                      <h3>FINAL CAMPAIGN RETROSPECTIVE</h3>
                    </div>
                    <div class="mini-pills">
                      {#if finaleFiled}
                        <span
                          class="filed-seal"
                          style:transform={`rotate(-2.5deg) scale(${1.24 - pose.stamp * 0.24})`}
                        >
                          SEALED · PERSONNEL FOLDER ✓
                        </span>
                      {/if}
                      <button
                        type="button"
                        class="mini-btn"
                        aria-pressed={finaleBranch === "cia"}
                        onclick={() => (finaleBranch = "cia")}
                      >
                        CIA Branch (D243 → D249)
                      </button>
                      <button
                        type="button"
                        class="mini-btn"
                        aria-pressed={finaleBranch === "sabik"}
                        onclick={() => (finaleBranch = "sabik")}
                      >
                        Sabik / ZODIAC (D246 → D251)
                      </button>
                    </div>
                  </header>

                  <div class="finale-columns">
                    <!-- Left: Canonical 12-08 Annual Review Score Tally & Untruncated D236–D240 Bracket -->
                    <div class="finale-card">
                      <div class="score-head">
                        <span class="micro-stamp">ANNUAL SCORE TALLY · TOTAL {BRACKET_SCORES[scoreBracket].sample} PTS</span>
                        <div class="bracket-row">
                          {#each ([236, 237, 238, 239, 240] as const) as num (num)}
                            <button
                              type="button"
                              class="mini-btn"
                              aria-pressed={scoreBracket === num}
                              onclick={() => {
                                scoreBracket = num;
                                slamStamp(`Stamp score bracket D${num}`);
                              }}
                            >
                              D{num}
                            </button>
                          {/each}
                        </div>
                      </div>
                      <div class="tally-lines">
                        <span>85 pts / SUCCEEDING · 55 pts / ADEQUATE · −40 pts / Early FAILING</span>
                        <span>+25 LION'S TOOTH · +25 MEDUSA Genome · −10 / Exposed or Contaminated City</span>
                      </div>
                      <p class="eval-bracket-copy">
                        <strong>Bracket ({BRACKET_SCORES[scoreBracket].range} · D{scoreBracket}):</strong> {reviewDebrief.fullText}
                      </p>
                    </div>

                    <!-- Right: FULL UNTRUNCATED Branching Epilogue Chain (D243->D249 or D246->D251 ZODIAC) -->
                    <div class="finale-card">
                      <span class="micro-stamp">EPILOGUE · DEBRIEF {epilogueLeadNum} → {epilogueTailNum}</span>
                      <p class="epilogue-copy">{epilogueLead.flavor.replace(/\n+/g, " ")}</p>
                      <p class="epilogue-copy tail">{epilogueTail.flavor.replace(/\n+/g, " ")}</p>
                    </div>
                  </div>

                  {#if !finaleFiled}
                    <footer class="lobby-foot">
                      <span>
                        Score Bracket D{scoreBracket} ({BRACKET_SCORES[scoreBracket].range}) · Ready to stamp into Personnel File
                      </span>
                      <button type="button" class="stamp-cta" onclick={fileAnnualReview}>
                        STAMP & FILE ANNUAL REVIEW
                      </button>
                    </footer>
                  {/if}
                </section>
              </PaperSheet>
            </div>
          </div>

          {#if finaleFiled || pose.tuck > 0.02}
            <div class="personnel-pocket-lip" style:opacity={Math.max(finaleFiled ? 1 : 0, pose.tuck)}>
              <div class="pocket-left">
                <span class="pocket-tab-ear">PERSONNEL FILE · 1962 ARCHIVE</span>
                <span class="pocket-status">ANNUAL REVIEW FILED INSIDE PERSONNEL POCKET</span>
              </div>
              <button type="button" class="stamp-cta" onclick={fileAnnualReview}>
                Pull Back onto Desk
              </button>
            </div>
          {/if}
        </div>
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
    gap: 0.72rem;
    padding-bottom: 2.3rem;
  }

  .flow-overlay.aside {
    pointer-events: none;
  }

  .glance-btn {
    position: absolute;
    left: 0.55rem;
    bottom: 0.35rem;
    z-index: var(--z-bar);
    padding: 0.3rem 0.68rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.78rem;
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

  .vote-host {
    --signal-positive: var(--surface-passport-allied);
    --ink-primary: var(--ink-paper);
  }

  .vote-host[data-ready="false"] :global(button:disabled) {
    opacity: 0.92;
    color: var(--ink-paper);
  }

  .vote-host[data-ready="true"] {
    --ink-primary: var(--surface-map-margin);
  }

  /* Organic Lobby Polaroids spread across walnut desk */
  .lobby-desk {
    display: grid;
    gap: 0.85rem;
  }

  .polaroid-spread {
    display: grid;
    grid-template-columns: repeat(var(--seat-count, 4), minmax(0, 12.2rem));
    justify-content: center;
    gap: 1.05rem;
    padding: 0.25rem 0;
  }

  .lobby-polaroid {
    padding: 0.42rem 0.48rem 0.56rem;
    border: 2px solid var(--ink-paper);
    border-bottom: 5px solid var(--seat-col);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    justify-items: center;
    gap: 0.26rem;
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
    font-size: 1rem;
    font-weight: 800;
  }

  .seat-ready {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .panel-pad {
    padding: 0.72rem 0.92rem;
    display: grid;
    gap: 0.54rem;
    color: var(--ink-paper);
  }

  .finale-pad {
    padding: 0.62rem 0.85rem;
    gap: 0.44rem;
  }

  .panel-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.45rem;
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: 0.32rem;
  }

  .micro-stamp {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  h3 {
    margin: 0.06rem 0 0;
    font-family: var(--font-display);
    font-size: 1.18rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .mini-pills,
  .bracket-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.26rem;
    align-items: center;
  }

  .mini-btn {
    padding: 0.2rem 0.48rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    cursor: pointer;
  }

  .mini-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .budget-pill {
    padding: 0.2rem 0.54rem;
    background: var(--signal-attention);
    border: 1.4px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .lobby-foot {
    padding-top: 0.38rem;
    border-top: 1px dashed var(--border-paper);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
  }

  .stamp-cta {
    padding: 0.34rem 0.72rem;
    border: 1.8px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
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
    gap: 1.05rem;
    align-items: center;
    padding: 0.2rem 0;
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
    padding: 0.78rem 0.94rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    display: grid;
    gap: 0.5rem;
  }

  .legacy-reading-slip.drawn {
    border-color: var(--surface-blueprint-deep);
    background: var(--surface-security-paper);
  }

  .legacy-reading-slip p {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.42;
  }

  .threat-flip-bay {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 1.05rem;
    align-items: center;
  }

  .flip-tiers {
    display: grid;
    gap: 0.5rem;
  }

  .tier-ledger {
    display: grid;
    gap: 0.34rem;
  }

  .tier-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.6rem;
    padding: 0.28rem 0.54rem;
    border: 1.2px solid var(--border-paper);
    background: var(--surface-manila);
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
  }

  .tier-row[data-done="true"] {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .matchbook-fan {
    display: flex;
    justify-content: center;
    gap: 0.56rem;
    padding: 0.2rem 0;
  }

  .matchbook-pick {
    padding: 0;
    border: 0;
    background: transparent;
    display: grid;
    justify-items: center;
    gap: 0.24rem;
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .matchbook-pick:hover,
  .matchbook-pick[aria-pressed="true"] {
    transform: translateY(-6px);
  }

  .pick-tag {
    padding: 0.1rem 0.46rem;
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
  }

  .matchbook-pick[aria-pressed="true"] .pick-tag {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
  }

  .alias-pick-grid {
    display: grid;
    grid-template-columns: repeat(var(--seat-count, 4), minmax(0, 1fr));
    gap: 0.65rem;
  }

  .alias-seat-slip {
    padding: 0.56rem 0.62rem;
    border: 1.5px solid var(--ink-paper);
    border-top: 4px solid var(--seat-col);
    background: var(--surface-map-margin);
    display: grid;
    gap: 0.44rem;
    box-shadow: var(--shadow-slip);
  }

  .alias-passport-row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.54rem;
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
    gap: 0.14rem;
  }

  .alias-active-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.26rem;
    font-family: var(--font-display);
    font-size: 0.72rem;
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
    gap: 0.28rem;
  }

  .alias-aff-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.26rem;
    padding: 0.24rem 0.34rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.72rem;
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

  /* Physical Personnel File pocket mask + lip at bottom edge of December Finale */
  .finale-desk-wrap {
    position: relative;
    display: grid;
  }

  .finale-pocket-mask {
    overflow: hidden;
    padding: 0.25rem 0.2rem 0;
  }

  .personnel-pocket-lip {
    position: relative;
    z-index: var(--z-bar);
    padding: 0.42rem 0.85rem;
    background: var(--surface-manila-deep);
    border: 2px solid var(--ink-paper);
    border-top: 3px double var(--ink-paper);
    box-shadow: var(--shadow-document);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.65rem;
    color: var(--ink-paper);
  }

  .pocket-left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.55rem;
  }

  .pocket-tab-ear {
    padding: 0.1rem 0.5rem;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
  }

  .pocket-status {
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  /* Upkeep 3-column untruncated catalog */
  .upkeep-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.52rem;
  }

  .asset-slip {
    padding: 0.54rem 0.64rem;
    border: 1.4px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    gap: 0.26rem;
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
    gap: 0.3rem;
  }

  .slip-top strong {
    font-family: var(--font-display);
    font-size: 0.9rem;
    font-weight: 800;
  }

  .slip-top span {
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .asset-slip p {
    margin: 0;
    font-size: 0.75rem;
    line-height: 1.34;
  }

  .req-stamp {
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    font-weight: 700;
    color: var(--surface-passport-allied);
  }

  /* Evaluation */
  .eval-body {
    display: grid;
    grid-template-columns: 1.25fr 0.85fr;
    gap: 1.2rem;
    align-items: center;
    padding: 0.5rem 0;
  }

  .eval-metrics {
    display: grid;
    gap: 0.44rem;
  }

  .metric-row {
    display: flex;
    justify-content: space-between;
    padding: 0.38rem 0.55rem;
    border-bottom: 1.2px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
  }

  .eval-stamp {
    justify-self: center;
    padding: 0.65rem 1.3rem;
    border: 4px solid var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
    text-align: center;
    display: grid;
    gap: 0.12rem;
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
    font-size: 2.2rem;
    font-weight: 800;
    letter-spacing: 0.14em;
    line-height: 1;
  }

  .eval-stamp span {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
  }

  /* December Grand Finale */
  .finale-columns {
    display: grid;
    grid-template-columns: 0.92fr 1.18fr;
    gap: 0.68rem;
    align-items: start;
  }

  .finale-card {
    padding: 0.54rem 0.68rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-map-margin);
    display: grid;
    gap: 0.34rem;
  }

  .score-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.3rem;
  }

  .tally-lines {
    display: grid;
    gap: 0.12rem;
    padding: 0.28rem 0.4rem;
    background: color-mix(in srgb, var(--surface-manila) 72%, transparent);
    border-left: 2.5px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    color: var(--ink-paper-muted);
  }

  .eval-bracket-copy,
  .epilogue-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    line-height: 1.34;
  }

  .epilogue-copy.tail {
    padding-top: 0.3rem;
    border-top: 1px dashed var(--border-paper);
    font-style: italic;
  }

  .filed-seal {
    padding: 0.12rem 0.42rem;
    border: 2px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.07em;
    white-space: nowrap;
  }

  .slip-text {
    margin: 0;
    font-size: 0.78rem;
    line-height: 1.34;
  }
</style>
