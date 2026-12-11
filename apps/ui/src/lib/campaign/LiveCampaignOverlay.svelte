<script lang="ts">
  import {
    pack,
    type Affiliation,
    type AssetId,
    type CityId,
    type EventId,
    type OccupationId,
    type PassportColor,
    type PlayerView,
    type Purchase,
    type RegionId,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintPassportCover } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  let {
    view,
    session,
    palette,
  }: {
    view: PlayerView;
    session: SessionView;
    palette: Palette;
  } = $props();

  const campaign = $derived(view.campaign);
  const game = $derived(view.game);
  const pendingTop = $derived(game?.pendingTop ?? null);
  const options = $derived(view.options);
  const upkeep = $derived(game?.upkeep ?? null);

  let steppedAside = $state(false);

  // Event draft state
  let selectedEvents = $state<EventId[]>([]);
  let discretionaryBoxes = $state(0);
  let lastEventsPhaseKey = "";

  // Upkeep state
  type UpkeepTab = "gear" | "contact" | "visa" | "board" | "receipt";
  let upkeepTab = $state<UpkeepTab>("gear");
  let targetPassport = $state<PassportColor>("green");
  let targetAffiliation = $state<Affiliation>("allied");
  let pendingCityPurchase = $state<
    | { kind: "asset"; asset: AssetId; sovietOnly: boolean }
    | { kind: "permanent-safehouse" }
    | { kind: "counter-surveillance" }
    | null
  >(null);
  let cityFilterRegion = $state<RegionId | "all">("all");

  const stage = new Stage();
  stage.add("camp", { aside: 0, stamp: 1 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.camp ?? { aside: 0, stamp: 1 });

  // Reset step-aside and initialize defaults cleanly when phase shifts.
  let lastPhase = "";
  $effect(() => {
    const ph = `${view.phase}:${pendingTop?.t ?? ""}`;
    if (ph === lastPhase) return;
    lastPhase = ph;
    untrack(() => {
      steppedAside = false;
      pendingCityPurchase = null;
      if (stage.poses.camp) stage.poses.camp.aside = 0;
      if (view.phase === "over") {
        soundscape.playFoley("stamp-thump");
        if (stage.poses.camp) stage.poses.camp.stamp = 0;
        stage.play({
          name: "Slam post-game evaluation stamp",
          steps: [{ move: "camp", to: { stamp: 1 }, ms: 220, ease: "drop" }],
        });
      }
    });
  });

  // Sync event picker defaults when entering setup.events
  $effect(() => {
    if (view.phase !== "setup.events" || !game) return;
    const key = `${campaign.month}:${campaign.attempt}:${game.pickedEvents.join(",")}`;
    if (key === lastEventsPhaseKey) return;
    lastEventsPhaseKey = key;
    untrack(() => {
      discretionaryBoxes = game.discretionaryCheckedThisGame ?? 0;
      const limit = Math.min(
        campaign.unlockedEvents.length,
        campaign.funding + discretionaryBoxes,
      );
      if (game.pickedEvents.length > 0) {
        selectedEvents = [...game.pickedEvents];
      } else {
        selectedEvents = campaign.unlockedEvents.slice(0, limit);
      }
    });
  });

  const maxDiscretionary = $derived(
    Math.min(3, Math.max(0, campaign.discretionaryBudgetBoxesLeft ?? 0)),
  );
  const maxEventsAllowed = $derived(
    Math.min(campaign.unlockedEvents.length, campaign.funding + discretionaryBoxes),
  );

  // Clamp selectedEvents when discretionary boxes are reduced
  $effect(() => {
    const cap = maxEventsAllowed;
    if (selectedEvents.length > cap) {
      selectedEvents = selectedEvents.slice(0, cap);
    }
  });

  function toggleAside() {
    steppedAside = !steppedAside;
    soundscape.playFoley("paper-slide");
    stage.play({
      name: steppedAside ? "Step campaign overlay aside" : "Return campaign overlay",
      steps: [{ move: "camp", to: { aside: steppedAside ? 1 : 0 }, ms: 260, ease: "glide" }],
    });
  }

  function toggleEventPick(id: EventId) {
    if (selectedEvents.includes(id)) {
      selectedEvents = selectedEvents.filter((e) => e !== id);
      soundscape.playFoley("paper-slide");
      return;
    }
    if (selectedEvents.length >= maxEventsAllowed) {
      soundscape.playFoley("ui-reject");
      return;
    }
    selectedEvents = [...selectedEvents, id];
    soundscape.playFoley("card-deal");
  }

  function submitEvents() {
    if (!game) return;
    const desired = selectedEvents.slice(0, maxEventsAllowed);
    const samePicked =
      desired.length === game.pickedEvents.length &&
      desired.every((id) => game.pickedEvents.includes(id)) &&
      discretionaryBoxes === game.discretionaryCheckedThisGame;
    if (!samePicked) {
      const err = session.sendAsActive((player) => ({
        type: "PICK_EVENTS",
        player,
        events: desired,
        discretionaryBoxes,
      }));
      if (err) return;
    }
    soundscape.playFoley("deck-shuffle");
    session.sendAsActive((player) => ({ type: "CONFIRM_EVENTS", player }));
  }

  function flipAllOpeningThreats() {
    if (!game) return;
    const left = game.openingThreatsLeft;
    soundscape.playFoley("card-flip");
    for (let i = 0; i < left; i++) {
      const err = session.sendAsActive((player) => ({ type: "FLIP_OPENING_THREAT", player }));
      if (err) break;
    }
  }

  // Upkeep eligible alias targets (created, unburned, < 3 assets)
  const eligibleAliasTargets = $derived.by(() => {
    const list: {
      passport: PassportColor;
      affiliation: Affiliation;
      surname: string;
      slotsUsed: number;
    }[] = [];
    for (const s of view.table.seats) {
      const pColor = passportForSeat(view, s.seat);
      const pData = campaign.passports[pColor];
      if (!pData) continue;
      for (const aff of pack.affiliations) {
        const al = pData.aliases[aff];
        if (al.created && !al.burned) {
          list.push({
            passport: pColor,
            affiliation: aff,
            surname: al.name.trim() || agentRoster[pColor].aliases[aff].surname,
            slotsUsed: al.assets.length,
          });
        }
      }
    }
    return list;
  });

  $effect(() => {
    if (eligibleAliasTargets.length === 0) return;
    const exists = eligibleAliasTargets.some(
      (t) => t.passport === targetPassport && t.affiliation === targetAffiliation,
    );
    if (!exists) {
      const firstOpen = eligibleAliasTargets.find((t) => t.slotsUsed < 3) ?? eligibleAliasTargets[0]!;
      targetPassport = firstOpen.passport;
      targetAffiliation = firstOpen.affiliation;
    }
  });

  const budgetRemaining = $derived(upkeep ? upkeep.budget - upkeep.spent : 0);

  const availableByCategory = $derived.by(() => {
    const gear: AssetId[] = [];
    const contact: AssetId[] = [];
    const visa: AssetId[] = [];
    const seen = new Set<AssetId>();
    for (const id of campaign.availableAssets) {
      if (seen.has(id)) continue;
      seen.add(id);
      const def = pack.assetById[id];
      if (!def) continue;
      if (def.category === "contact") contact.push(id);
      else if (def.category === "visa") visa.push(id);
      else gear.push(id);
    }
    return { gear, contact, visa };
  });

  const targetAliasFull = $derived.by(() => {
    const match = eligibleAliasTargets.find(
      (t) => t.passport === targetPassport && t.affiliation === targetAffiliation,
    );
    return !match || match.slotsUsed >= 3;
  });

  const candidateCitiesForPending = $derived.by(() => {
    const req = pendingCityPurchase;
    if (!req || !game) return [];
    if (req.kind === "permanent-safehouse") {
      return (upkeep?.safehouseCities ?? []).map((id) => pack.cityById[id]);
    }
    if (req.kind === "counter-surveillance") {
      return pack.cities.filter((c) => {
        const st = game.cities[c.id];
        return st && st.surveillance > 0 && (cityFilterRegion === "all" || c.region === cityFilterRegion);
      });
    }
    return pack.cities.filter((c) => {
      if (req.sovietOnly && c.affiliation !== "soviet") return false;
      return cityFilterRegion === "all" || c.region === cityFilterRegion;
    });
  });

  function sendPurchase(purchase: Purchase) {
    const err = session.sendAsActive((player) => ({ type: "PURCHASE", player, purchase }));
    if (!err) {
      pendingCityPurchase = null;
      soundscape.playFoley("stamp-thump");
    } else {
      soundscape.playFoley("ui-reject");
    }
  }

  function clickAssetBuy(assetId: AssetId) {
    const def = pack.assetById[assetId];
    if (!def || def.cost > budgetRemaining || targetAliasFull) {
      soundscape.playFoley("ui-reject");
      return;
    }
    if (def.needsCity) {
      cityFilterRegion = "all";
      pendingCityPurchase = { kind: "asset", asset: assetId, sovietOnly: Boolean(def.sovietOnly) };
      soundscape.playFoley("radio-click");
      return;
    }
    sendPurchase({
      t: "asset",
      passport: targetPassport,
      affiliation: targetAffiliation,
      asset: assetId,
    });
  }

  function describePurchase(p: Purchase): string {
    if (p.t === "permanent-safehouse") {
      return `Permanent Safehouse · ${pack.cityById[p.city].name}`;
    }
    if (p.t === "counter-surveillance") {
      return `Counter-Surveillance · ${pack.cityById[p.city].name}`;
    }
    const def = pack.assetById[p.asset];
    const citySuffix = p.city ? ` (${pack.cityById[p.city].name})` : "";
    return `${def?.name ?? p.asset}${citySuffix} → ${p.passport} ${p.affiliation}`;
  }

  // Starting alias selection options
  const aliasOptions = $derived(
    options.filter((o) => o.command.type === "CHOOSE_ALIAS"),
  );
  const aliasPickerSeat = $derived.by(() => {
    const first = aliasOptions[0]?.command;
    if (!first || first.type !== "CHOOSE_ALIAS") return null;
    const seatEntry = view.table.seats.find((s) => s.player === first.player);
    return seatEntry ?? null;
  });

  const tempAliasOptions = $derived(
    options.filter(
      (o) => o.command.type === "DECIDE" && o.command.answer.t === "pick-temp-alias",
    ),
  );

  const lastThreatCard = $derived(
    game && game.threatDiscard.length > 0
      ? game.threatDiscard[game.threatDiscard.length - 1]!
      : null,
  );

  const computedEvalTier = $derived.by<"SUCCEEDING" | "ADEQUATE" | "FAILING">(() => {
    if (game?.outcome?.evaluation) return game.outcome.evaluation;
    if (!game) return "ADEQUATE";
    const failed = game.objectives.filter((o) => o.status !== "completed").length;
    if (failed === 0) return "SUCCEEDING";
    if (failed === 1) return "ADEQUATE";
    return "FAILING";
  });

  const evalFundingDelta = $derived.by(() => {
    const ev = computedEvalTier;
    if (ev === "SUCCEEDING") return "−1 Funding · Advance to Next Month";
    if (ev === "ADEQUATE") return "+1 Funding · Advance to Next Month";
    return "+2 Funding · Late Attempt Required";
  });

  const upkeepDoneCount = $derived(upkeep?.done.length ?? 0);
  const viewerUpkeepDone = $derived(Boolean(upkeep?.done.includes(session.activeLocalPlayer)));
</script>

{#if view.phase === "setup.threat" && game}
  <!-- Non-blocking top-center slip so the 3D World Map stays 100% visible while Soviet agents deploy! -->
  <section
    class="threat-setup-dock"
    aria-label="Opening Threat Deployment"
    {@attach feedback("SetupThreatDock", () => ({
      left: game.openingThreatsLeft,
      lastCity: lastThreatCard?.city ?? null,
    }))}
  >
    <PaperSheet {palette} stock="security" elevated tilt={0.2} seed={41}>
      <div class="threat-dock-inner">
        <div class="threat-dock-copy">
          <span class="kicker">OPENING THREAT DEPLOYMENT · {9 - game.openingThreatsLeft}/9</span>
          <strong>
            {#if lastThreatCard}
              {pack.cityById[lastThreatCard.city].name} deployed · {game.openingThreatsLeft} left
            {:else}
              Flip 9 Threat Cards onto the World Map
            {/if}
          </strong>
        </div>
        <div class="threat-dock-actions">
          <button
            type="button"
            class="btn-primary"
            data-testid="flip-opening-threat"
            onclick={() => {
              soundscape.playFoley("card-flip");
              session.sendAsActive((player) => ({ type: "FLIP_OPENING_THREAT", player }));
            }}
          >
            Flip Threat ({game.openingThreatsLeft})
          </button>
          {#if game.openingThreatsLeft > 1}
            <button
              type="button"
              class="btn-secondary"
              data-testid="flip-all-threats"
              onclick={flipAllOpeningThreats}
            >
              Flip All
            </button>
          {/if}
        </div>
      </div>
    </PaperSheet>
  </section>

{:else if view.phase === "setup.events" || view.phase === "setup.aliases" || pendingTop?.t === "pick-temp-alias" || view.phase === "over" || view.phase === "upkeep"}
  <div
    class="campaign-backdrop"
    class:aside={steppedAside}
    role="dialog"
    aria-modal={!steppedAside}
    aria-label={`Campaign step: ${pendingTop?.t ?? view.phase}`}
    {@attach feedback("LiveCampaignOverlay", () => ({
      phase: view.phase,
      pending: pendingTop?.t ?? null,
      steppedAside,
    }))}
  >
    {#if steppedAside}
      <button
        type="button"
        class="return-pill"
        data-testid="campaign-return"
        onclick={toggleAside}
      >
        Return to Dossier
      </button>
    {/if}

    <div
      class="campaign-sheet-shell"
      style:transform={`translateY(${pose.aside * 112}%)`}
      style:opacity={Math.max(0, 1 - pose.aside * 1.1)}
      style:pointer-events={steppedAside ? "none" : "auto"}
    >
      {#if view.phase === "setup.events" && game}
        <PaperSheet {palette} stock="manila" elevated tilt={-0.25} seed={103}>
          <section class="dossier-pad" aria-label="Operations Event Draft">
            <header class="dossier-head">
              <div>
                <span class="kicker">
                  {campaign.monthName.toUpperCase()} · FUNDING {campaign.funding}{discretionaryBoxes > 0 ? ` + ${discretionaryBoxes} DISCRETIONARY` : ""}
                </span>
                <h2>Draft Funded Operations Events ({selectedEvents.length}/{maxEventsAllowed})</h2>
              </div>
              <div class="head-actions">
                {#if maxDiscretionary > 0}
                  <div class="disc-group" role="group" aria-label="Coop's Discretionary Budget">
                    <span class="disc-label">Coop's Budget</span>
                    {#each Array.from({ length: maxDiscretionary }, (_, idx) => idx + 1) as boxNum (boxNum)}
                      <button
                        type="button"
                        class="disc-box"
                        aria-pressed={discretionaryBoxes >= boxNum}
                        onclick={() => {
                          discretionaryBoxes = discretionaryBoxes === boxNum ? boxNum - 1 : boxNum;
                          soundscape.playFoley("stamp-thump");
                        }}
                        data-testid={`discretionary-box-${boxNum}`}
                      >
                        {discretionaryBoxes >= boxNum ? "✓" : "+1"}
                      </button>
                    {/each}
                  </div>
                {/if}
                <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="campaign-step-aside">
                  Inspect Board
                </button>
              </div>
            </header>

            <div class="events-grid" data-count={campaign.unlockedEvents.length}>
              {#each campaign.unlockedEvents as evId (evId)}
                {@const def = pack.eventById[evId]}
                {@const picked = selectedEvents.includes(evId)}
                {@const artUrl = getCardArtUrl("event", evId)}
                <InspectSlip {palette} compact stamp={picked ? "FUNDED" : "RESERVE EVENT"} headline={def.name}>
                  <p class="slip-copy"><RulesCopy text={def.text} /></p>
                  {#snippet trigger()}
                    <button
                      type="button"
                      class="event-card-tile"
                      aria-pressed={picked}
                      onclick={() => toggleEventPick(evId)}
                      data-testid={`event-pick-${evId}`}
                    >
                      <div class="event-art-frame">
                        <img src={artUrl} alt={def.name} draggable="false" />
                        <span class="pick-badge" data-picked={picked}>
                          {picked ? "FUNDED ✓" : "SELECT"}
                        </span>
                      </div>
                      <strong class="event-name">{def.name}</strong>
                    </button>
                  {/snippet}
                </InspectSlip>
              {/each}
            </div>

            <footer class="dossier-foot">
              <span class="foot-status">
                {selectedEvents.length === maxEventsAllowed
                  ? `Ready to shuffle ${selectedEvents.length} funded event${selectedEvents.length === 1 ? "" : "s"} into the Player Deck.`
                  : `Select ${maxEventsAllowed - selectedEvents.length} more event${maxEventsAllowed - selectedEvents.length === 1 ? "" : "s"} to match Funding ${campaign.funding + discretionaryBoxes}.`}
              </span>
              <button
                type="button"
                class="btn-primary"
                disabled={selectedEvents.length !== maxEventsAllowed}
                onclick={submitEvents}
                data-testid="confirm-events"
              >
                Confirm & Shuffle Player Deck
              </button>
            </footer>
          </section>
        </PaperSheet>

      {:else if view.phase === "setup.aliases" && game}
        {@const seatColor = aliasPickerSeat ? passportForSeat(view, aliasPickerSeat.seat) : "green"}
        <PaperSheet {palette} stock="manila" elevated tilt={0.22} seed={117}>
          <section class="dossier-pad compact" aria-label="Choose Starting Cover Identity">
            <header class="dossier-head">
              <div>
                <span class="kicker">COVER IDENTITY BRIEFING · {campaign.monthName.toUpperCase()}</span>
                <h2>
                  {aliasPickerSeat
                    ? `${aliasPickerSeat.name}: Choose Starting Passport`
                    : "Awaiting Operative Cover Selection"}
                </h2>
              </div>
              <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="campaign-step-aside">
                Inspect Board
              </button>
            </header>

            {#if aliasOptions.length > 0}
              <div class="alias-cards-row">
                {#each aliasOptions as opt (opt.key)}
                  {#if opt.command.type === "CHOOSE_ALIAS"}
                    {@const aff = opt.command.affiliation}
                    {@const al = campaign.passports[seatColor]?.aliases[aff]}
                    {@const occ = al?.occupation ? pack.occupationById[al.occupation] : null}
                    {@const coverUrl = paintPassportCover(palette, seatColor, {
                      ...agentRoster[seatColor],
                      surname: al?.name || agentRoster[seatColor].aliases[aff].surname,
                      trade: occ?.name ?? "Operative",
                      affiliation: aff,
                    }).toDataURL("image/png")}
                    <button
                      type="button"
                      class="alias-choice-card"
                      data-aff={aff}
                      onclick={() => {
                        soundscape.playFoley("paper-slide");
                        session.send(opt.command);
                      }}
                      data-testid={`choose-alias-${aff}`}
                    >
                      <img class="alias-cover-img" src={coverUrl} alt={`${aff} passport cover`} />
                      <div class="alias-choice-body">
                        <span class="aff-pill" data-aff={aff}>
                          <InlineSymbol id={aff} size="0.88rem" />
                          <span>{aff.toUpperCase()}</span>
                        </span>
                        <strong>{al?.name || agentRoster[seatColor].aliases[aff].surname}</strong>
                        {#if occ}
                          <span class="occ-line">{occ.name}</span>
                          <p class="occ-text"><RulesCopy text={occ.text} /></p>
                        {/if}
                        <span class="cover-line">
                          Cover: {Math.max(0, (al?.coverTrackLength ?? 10) - (al?.coverScratched ?? 0))}/{al?.coverTrackLength ?? 10}
                          {#if al && al.assets.length > 0}· {al.assets.length} Assets{/if}
                          {#if al && al.liabilities.length > 0}· {al.liabilities.length} Liab.{/if}
                        </span>
                      </div>
                    </button>
                  {/if}
                {/each}
              </div>
            {:else}
              <p class="waiting-copy">
                Waiting for the remaining operatives to select their starting passports ({game.aliasesChosen.length}/{game.seats.length} ready).
              </p>
            {/if}
          </section>
        </PaperSheet>

      {:else if pendingTop?.t === "pick-temp-alias"}
        {@const seatColor = passportForSeat(view, pendingTop.seat)}
        <PaperSheet {palette} stock="manila" elevated tilt={-0.2} seed={129}>
          <section class="dossier-pad compact" aria-label="Select Temporary Cover">
            <header class="dossier-head">
              <div>
                <span class="kicker">TEMPORARY COVER · {agentRoster[seatColor].surname.toUpperCase()}</span>
                <h2>Choose Temporary Alias</h2>
              </div>
              <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="campaign-step-aside">
                Inspect Board
              </button>
            </header>

            {#if tempAliasOptions.length > 0}
              <div class="temp-alias-grid">
                {#each tempAliasOptions as opt (opt.key)}
                  {#if opt.command.type === "DECIDE" && opt.command.answer.t === "pick-temp-alias"}
                    {@const occId = opt.command.answer.occupation as OccupationId}
                    {@const occ = pack.occupationById[occId]}
                    {@const artUrl = getCardArtUrl("occupation", occId)}
                    <button
                      type="button"
                      class="temp-card"
                      onclick={() => {
                        soundscape.playFoley("stamp-thump");
                        session.send(opt.command);
                      }}
                      data-testid={`temp-alias-${occId}`}
                    >
                      <div class="temp-art">
                        <img src={artUrl} alt={occ?.name ?? occId} draggable="false" />
                      </div>
                      <div class="temp-body">
                        <strong>{occ?.name ?? occId}</strong>
                        <p><RulesCopy text={occ?.text ?? ""} /></p>
                      </div>
                    </button>
                  {/if}
                {/each}
              </div>
            {:else}
              <p class="waiting-copy">Waiting for {agentRoster[seatColor].surname} to select a Temporary Alias.</p>
            {/if}
          </section>
        </PaperSheet>

      {:else if view.phase === "over" && game}
        {@const evalTier = computedEvalTier}
        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.3} seed={209}>
          <section class="dossier-pad compact" aria-label="Post-Game Evaluation Report">
            <header class="dossier-head">
              <div>
                <span class="kicker">LANGLEY AFTER-ACTION REPORT · {campaign.monthName.toUpperCase()} (ATTEMPT {campaign.attempt})</span>
                <h2>Operation Complete</h2>
              </div>
              <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="campaign-step-aside">
                Inspect Board
              </button>
            </header>

            <div class="eval-grid">
              <div class="eval-left">
                <p class="eval-reason">{game.outcome?.reason ?? "Mission concluded."}</p>
                <div class="eval-obj-list">
                  {#each game.objectives as obj (obj.id)}
                    <div class="eval-obj-row" data-status={obj.status}>
                      <span class="obj-mark">{obj.status === "completed" ? "✓" : "✗"}</span>
                      <strong>{obj.title}</strong>
                    </div>
                  {/each}
                </div>
                <div class="eval-stats-row">
                  <span>Turns: <b>{game.turn}</b></span>
                  <span>Incidents: <b>{game.stats.incidents}</b></span>
                  <span>Outbreaks: <b>{game.stats.outbreaks}</b></span>
                  <span>Escalations: <b>{game.stats.escalations}</b></span>
                </div>
              </div>

              <div class="eval-right">
                <div
                  class="eval-stamp"
                  data-tier={evalTier}
                  style:transform={`rotate(-7deg) scale(${1.3 - pose.stamp * 0.3})`}
                  style:opacity={pose.stamp}
                >
                  <strong>{evalTier}</strong>
                  <span>{campaign.monthName.toUpperCase()} 1962</span>
                </div>
                <p class="eval-delta">{evalFundingDelta}</p>
              </div>
            </div>

            <footer class="dossier-foot">
              <span>Prior Funding: <strong>{campaign.funding}</strong></span>
              <button
                type="button"
                class="btn-primary"
                data-testid="continue-postgame"
                onclick={() => {
                  soundscape.playFoley("folder-tuck");
                  session.sendAsActive((player) => ({ type: "CONTINUE", player }));
                }}
              >
                Proceed to Debrief
              </button>
            </footer>
          </section>
        </PaperSheet>

      {:else if view.phase === "upkeep" && game && upkeep}
        <PaperSheet {palette} stock="manila" elevated tilt={0.22} seed={311}>
          <section class="dossier-pad" aria-label="Between-Months Spend Budget Upkeep">
            <header class="dossier-head">
              <div>
                <span class="kicker">
                  SPEND BUDGETARY UNITS · {campaign.monthName.toUpperCase()}
                  {#if campaign.door19BonusPending}· DOOR 19 +6 BONUS{/if}
                </span>
                <h2>Requisition Assets & Stickers ({budgetRemaining} / {upkeep.budget} BU left)</h2>
              </div>
              <div class="head-actions">
                <button type="button" class="btn-secondary" onclick={toggleAside} data-testid="campaign-step-aside">
                  Inspect Board
                </button>
              </div>
            </header>

            <!-- Target Alias Selector Strip -->
            {#if eligibleAliasTargets.length > 0}
              <div class="alias-target-bar" role="group" aria-label="Target passport for requisitioned assets">
                <span class="bar-label">Attach to:</span>
                {#each eligibleAliasTargets as t (`${t.passport}-${t.affiliation}`)}
                  <button
                    type="button"
                    class="target-chip"
                    aria-pressed={targetPassport === t.passport && targetAffiliation === t.affiliation}
                    disabled={t.slotsUsed >= 3}
                    onclick={() => {
                      targetPassport = t.passport;
                      targetAffiliation = t.affiliation;
                      soundscape.playFoley("radio-click");
                    }}
                    data-testid={`upkeep-target-${t.passport}-${t.affiliation}`}
                  >
                    <span class="seat-dot" data-color={t.passport} aria-hidden="true"></span>
                    <InlineSymbol id={t.affiliation} size="0.82rem" />
                    <span>{t.surname}</span>
                    <b>{t.slotsUsed}/3</b>
                  </button>
                {/each}
              </div>
            {/if}

            <!-- Category Tabs (prevents any inner scrollbox across all 31 Assets!) -->
            <div class="upkeep-tabs" role="tablist" aria-label="Upkeep catalog categories">
              {#each [
                { id: "gear", label: `Gear (${availableByCategory.gear.length})` },
                { id: "contact", label: `Contacts (${availableByCategory.contact.length})` },
                { id: "visa", label: `Visas (${availableByCategory.visa.length})` },
                { id: "board", label: `Board Stickers (${upkeep.safehouseCities.length > 0 ? 1 : 0 + (campaign.availableCounterSurveillance > 0 ? 1 : 0)})` },
                { id: "receipt", label: `Requisitioned (${upkeep.bought.length})` },
              ] as tabItem (tabItem.id)}
                <button
                  type="button"
                  role="tab"
                  class="cat-tab"
                  aria-selected={upkeepTab === tabItem.id}
                  onclick={() => {
                    upkeepTab = tabItem.id as UpkeepTab;
                    pendingCityPurchase = null;
                    soundscape.playFoley("paper-slide");
                  }}
                  data-testid={`upkeep-tab-${tabItem.id}`}
                >
                  {tabItem.label}
                </button>
              {/each}
            </div>

            {#if pendingCityPurchase}
              <div class="city-picker-panel" role="region" aria-label="Select target city">
                <div class="city-picker-head">
                  <strong>
                    {#if pendingCityPurchase.kind === "permanent-safehouse"}
                      Choose City for Permanent Safehouse (6 BU)
                    {:else if pendingCityPurchase.kind === "counter-surveillance"}
                      Choose City for Counter-Surveillance Sticker (3 BU)
                    {:else}
                      Assign City for {pack.assetById[pendingCityPurchase.asset].name}
                      {pendingCityPurchase.sovietOnly ? " (Soviet Cities Only)" : ""}
                    {/if}
                  </strong>
                  <button type="button" class="btn-secondary" onclick={() => (pendingCityPurchase = null)}>
                    Back
                  </button>
                </div>

                {#if pendingCityPurchase.kind !== "permanent-safehouse"}
                  <div class="region-filter-row">
                    {#each ["all", "north-america", "south-america", "europe", "africa", "asia", "pacific-rim"] as const as reg (reg)}
                      <button
                        type="button"
                        class="reg-btn"
                        aria-pressed={cityFilterRegion === reg}
                        onclick={() => (cityFilterRegion = reg)}
                      >
                        {reg === "all" ? "All Regions" : pack.regionNames[reg]}
                      </button>
                    {/each}
                  </div>
                {/if}

                <div class="city-chip-grid">
                  {#each candidateCitiesForPending.slice(0, 24) as c (c.id)}
                    <button
                      type="button"
                      class="city-pick-btn"
                      data-aff={c.affiliation}
                      onclick={() => {
                        if (!pendingCityPurchase) return;
                        if (pendingCityPurchase.kind === "permanent-safehouse") {
                          sendPurchase({ t: "permanent-safehouse", city: c.id });
                        } else if (pendingCityPurchase.kind === "counter-surveillance") {
                          sendPurchase({ t: "counter-surveillance", city: c.id });
                        } else {
                          sendPurchase({
                            t: "asset",
                            passport: targetPassport,
                            affiliation: targetAffiliation,
                            asset: pendingCityPurchase.asset,
                            city: c.id,
                          });
                        }
                      }}
                      data-testid={`upkeep-city-${c.id}`}
                    >
                      {c.name}
                    </button>
                  {:else}
                    <p class="waiting-copy">No eligible cities in this region.</p>
                  {/each}
                </div>
              </div>
            {:else if upkeepTab === "gear" || upkeepTab === "contact" || upkeepTab === "visa"}
              {@const items = availableByCategory[upkeepTab]}
              <div class="asset-grid">
                {#each items.slice(0, 12) as assetId (assetId)}
                  {@const def = pack.assetById[assetId]}
                  {@const artUrl = getCardArtUrl("asset", assetId)}
                  {@const disabled = def.cost > budgetRemaining || targetAliasFull}
                  <InspectSlip {palette} compact stamp={`${def.category.toUpperCase()} · ${def.cost} BU`} headline={def.name}>
                    <p class="slip-copy"><RulesCopy text={def.text} /></p>
                    {#snippet trigger()}
                      <button
                        type="button"
                        class="asset-card"
                        {disabled}
                        onclick={() => clickAssetBuy(assetId)}
                        data-testid={`upkeep-buy-${assetId}`}
                      >
                        <img class="asset-thumb" src={artUrl} alt={def.name} draggable="false" />
                        <div class="asset-meta">
                          <strong>{def.name}</strong>
                          <span class="asset-cost">{def.cost} BU{def.needsCity ? " · City" : ""}</span>
                        </div>
                      </button>
                    {/snippet}
                  </InspectSlip>
                {:else}
                  <p class="waiting-copy">No {upkeepTab} assets remaining in supply.</p>
                {/each}
              </div>
            {:else if upkeepTab === "board"}
              <div class="sticker-grid">
                <button
                  type="button"
                  class="sticker-buy-card"
                  disabled={budgetRemaining < 6 || campaign.availablePermanentSafehouses <= 0 || upkeep.safehouseCities.length === 0}
                  onclick={() => {
                    pendingCityPurchase = { kind: "permanent-safehouse" };
                    soundscape.playFoley("radio-click");
                  }}
                  data-testid="upkeep-buy-perm-safehouse"
                >
                  <strong>Permanent Safehouse · 6 BU</strong>
                  <span>
                    Supply: {campaign.availablePermanentSafehouses} · Eligible cities: {upkeep.safehouseCities.length}
                  </span>
                </button>
                <button
                  type="button"
                  class="sticker-buy-card"
                  disabled={budgetRemaining < 3 || campaign.availableCounterSurveillance <= 0}
                  onclick={() => {
                    cityFilterRegion = "all";
                    pendingCityPurchase = { kind: "counter-surveillance" };
                    soundscape.playFoley("radio-click");
                  }}
                  data-testid="upkeep-buy-counter-surv"
                >
                  <strong>Counter-Surveillance Sticker · 3 BU</strong>
                  <span>Supply: {campaign.availableCounterSurveillance} · Permanently reduce city Surveillance by 1</span>
                </button>
              </div>
            {:else}
              <div class="receipt-list">
                {#each upkeep.bought as entry, idx (`${idx}-${entry.cost}`)}
                  <div class="receipt-row">
                    <span>{describePurchase(entry.purchase)}</span>
                    <div class="receipt-right">
                      <b>{entry.cost} BU</b>
                      <button
                        type="button"
                        class="btn-secondary"
                        onclick={() => {
                          soundscape.playFoley("ui-undo");
                          session.sendAsActive((player) => ({ type: "REFUND", player, index: idx }));
                        }}
                        data-testid={`upkeep-refund-${idx}`}
                      >
                        Refund
                      </button>
                    </div>
                  </div>
                {:else}
                  <p class="waiting-copy">No requisitions logged yet this month.</p>
                {/each}
              </div>
            {/if}

            <footer class="dossier-foot">
              <span class="foot-status">
                Ready Sign-Off: <strong>{upkeepDoneCount}/{game.seats.length}</strong>
                {#if budgetRemaining > 0}· {budgetRemaining} BU unspent{/if}
              </span>
              <button
                type="button"
                class="btn-primary"
                disabled={viewerUpkeepDone}
                data-testid="finish-upkeep"
                onclick={() => {
                  soundscape.playFoley("stamp-thump");
                  session.sendAsActive((player) => ({ type: "FINISH_UPKEEP", player }));
                }}
              >
                {viewerUpkeepDone ? "Signed Off · Waiting on Table" : "Finish Upkeep"}
              </button>
            </footer>
          </section>
        </PaperSheet>
      {/if}
    </div>
  </div>
{/if}

<style>
  .threat-setup-dock {
    position: fixed;
    top: 4.95rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-hud);
    width: min(36rem, calc(100vw - 2rem));
  }

  .threat-dock-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.9rem;
    padding: 0.65rem 0.9rem;
    color: var(--ink-paper);
  }

  .threat-dock-copy {
    display: grid;
    gap: 0.14rem;
  }

  .threat-dock-copy strong {
    font-family: var(--font-display);
    font-size: 0.98rem;
    font-weight: 800;
  }

  .threat-dock-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    flex-shrink: 0;
  }

  .campaign-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem 1.25rem;
    background: color-mix(in srgb, var(--surface-desk) 58%, transparent);
    transition: background var(--dur-quick) var(--ease-mechanical);
  }

  .campaign-backdrop.aside {
    background: transparent;
    pointer-events: none;
  }

  .campaign-sheet-shell {
    width: min(64rem, 100%);
    max-height: calc(100vh - 2rem);
  }

  .dossier-pad {
    padding: 0.95rem 1.15rem 1rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.72rem;
  }

  .dossier-pad.compact {
    max-width: 52rem;
    margin-inline: auto;
  }

  .dossier-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    padding-bottom: 0.5rem;
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .kicker {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.09em;
    color: var(--signal-espionage-deep);
    text-transform: uppercase;
  }

  .dossier-head h2 {
    margin: 0.12rem 0 0;
    font-family: var(--font-display);
    font-size: 1.24rem;
    font-weight: 800;
    letter-spacing: 0.02em;
  }

  .head-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    flex-shrink: 0;
  }

  .disc-group {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.2rem 0.45rem;
    border: 1.2px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: color-mix(in srgb, var(--surface-map-margin) 55%, transparent);
  }

  .disc-label {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    margin-right: 0.15rem;
  }

  .disc-box {
    width: 1.7rem;
    height: 1.5rem;
    border: 1.3px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    cursor: pointer;
  }

  .disc-box[aria-pressed="true"] {
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .events-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(8.4rem, 1fr));
    gap: 0.52rem;
  }

  .event-card-tile {
    display: grid;
    gap: 0.25rem;
    padding: 0.28rem;
    border: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--dur-quick) var(--ease-mechanical),
      border-color var(--dur-quick) var(--ease-mechanical);
  }

  .event-card-tile:hover {
    transform: translateY(-2px);
  }

  .event-card-tile[aria-pressed="true"] {
    border-color: var(--surface-blueprint-deep);
    box-shadow: 0 0 0 2px var(--surface-blueprint-deep), var(--shadow-lifted);
  }

  .event-art-frame {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 10;
    overflow: hidden;
    background: var(--surface-desk);
  }

  .event-art-frame img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .pick-badge {
    position: absolute;
    right: 0.22rem;
    bottom: 0.22rem;
    padding: 0.08rem 0.34rem;
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  .pick-badge[data-picked="true"] {
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
  }

  .event-name {
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    line-height: 1.18;
  }

  .alias-cards-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
    gap: 0.75rem;
  }

  .alias-choice-card {
    display: grid;
    grid-template-columns: 5.8rem minmax(0, 1fr);
    gap: 0.65rem;
    padding: 0.55rem;
    border: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .alias-choice-card:hover {
    border-color: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
  }

  .alias-cover-img {
    width: 100%;
    height: auto;
    display: block;
    box-shadow: var(--shadow-slip);
  }

  .alias-choice-body {
    display: grid;
    gap: 0.2rem;
    align-content: start;
  }

  .alias-choice-body strong {
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 800;
  }

  .aff-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    width: fit-content;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
  }

  .occ-line {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--surface-blueprint-deep);
  }

  .occ-text {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.32;
    color: var(--ink-paper-muted);
  }

  .cover-line {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
  }

  .temp-alias-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
    gap: 0.65rem;
  }

  .temp-card {
    display: grid;
    grid-template-columns: 4.5rem minmax(0, 1fr);
    gap: 0.6rem;
    padding: 0.55rem;
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .temp-card:hover {
    border-color: var(--ink-paper);
  }

  .temp-art img {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    display: block;
  }

  .temp-body {
    display: grid;
    gap: 0.18rem;
    align-content: start;
  }

  .temp-body strong {
    font-family: var(--font-display);
    font-size: 0.94rem;
    font-weight: 800;
  }

  .temp-body p {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.32;
  }

  .eval-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 15rem;
    gap: 1rem;
    align-items: center;
  }

  .eval-left {
    display: grid;
    gap: 0.55rem;
  }

  .eval-reason {
    margin: 0;
    font-size: 0.92rem;
    line-height: 1.4;
  }

  .eval-obj-list {
    display: grid;
    gap: 0.3rem;
  }

  .eval-obj-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.88rem;
  }

  .obj-mark {
    font-family: var(--font-typewriter);
    font-weight: 800;
    color: var(--signal-safe);
  }

  .eval-obj-row[data-status="failed"] .obj-mark {
    color: var(--signal-espionage-deep);
  }

  .eval-stats-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.85rem;
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
  }

  .eval-right {
    display: grid;
    justify-items: center;
    gap: 0.5rem;
  }

  .eval-stamp {
    padding: 0.6rem 1.05rem;
    border: 3px double var(--signal-safe);
    color: var(--signal-safe);
    text-align: center;
    display: grid;
    gap: 0.1rem;
  }

  .eval-stamp[data-tier="ADEQUATE"] {
    border-color: var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
  }

  .eval-stamp[data-tier="FAILING"] {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .eval-stamp strong {
    font-family: var(--font-display);
    font-size: 1.35rem;
    font-weight: 900;
    letter-spacing: 0.1em;
  }

  .eval-stamp span {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
  }

  .eval-delta {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    font-weight: 700;
    text-align: center;
  }

  .alias-target-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .bar-label {
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    font-weight: 700;
  }

  .target-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.24rem 0.56rem;
    border: 1.3px solid color-mix(in srgb, var(--ink-paper) 36%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 700;
    cursor: pointer;
  }

  .target-chip[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    border-color: var(--ink-paper);
  }

  .target-chip:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .seat-dot {
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 999px;
    background: var(--seat-green);
  }

  .seat-dot[data-color="black"] {
    background: var(--seat-black);
  }
  .seat-dot[data-color="pink"] {
    background: var(--seat-pink);
  }
  .seat-dot[data-color="white"] {
    background: var(--seat-white);
    border: 1px solid var(--ink-paper);
  }

  .upkeep-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .cat-tab {
    padding: 0.3rem 0.68rem;
    border: 1.3px solid color-mix(in srgb, var(--ink-paper) 40%, transparent);
    background: color-mix(in srgb, var(--surface-map-margin) 78%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .cat-tab[aria-selected="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .asset-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(13.5rem, 1fr));
    gap: 0.5rem;
  }

  .asset-card {
    display: grid;
    grid-template-columns: 3.4rem minmax(0, 1fr);
    gap: 0.5rem;
    align-items: center;
    padding: 0.38rem 0.48rem;
    border: 1.3px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .asset-card:hover:not(:disabled) {
    border-color: var(--ink-paper);
  }

  .asset-card:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .asset-thumb {
    width: 3.4rem;
    height: 3.4rem;
    object-fit: cover;
    display: block;
  }

  .asset-meta {
    display: grid;
    gap: 0.14rem;
  }

  .asset-meta strong {
    font-family: var(--font-display);
    font-size: 0.88rem;
    font-weight: 800;
    line-height: 1.16;
  }

  .asset-cost {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    color: var(--surface-blueprint-deep);
  }

  .sticker-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }

  .sticker-buy-card {
    display: grid;
    gap: 0.25rem;
    padding: 0.75rem 0.85rem;
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 36%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
  }

  .sticker-buy-card strong {
    font-family: var(--font-display);
    font-size: 0.94rem;
  }

  .sticker-buy-card span {
    font-size: 0.84rem;
    color: var(--ink-paper-muted);
  }

  .sticker-buy-card:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .city-picker-panel {
    display: grid;
    gap: 0.55rem;
    padding: 0.65rem;
    border: 1.3px solid color-mix(in srgb, var(--ink-paper) 32%, transparent);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
  }

  .city-picker-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .region-filter-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.32rem;
  }

  .reg-btn {
    padding: 0.2rem 0.5rem;
    border: 1.2px solid color-mix(in srgb, var(--ink-paper) 32%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    cursor: pointer;
  }

  .reg-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .city-chip-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .city-pick-btn {
    padding: 0.28rem 0.6rem;
    border: 1.3px solid color-mix(in srgb, var(--ink-paper) 42%, transparent);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 700;
    cursor: pointer;
  }

  .city-pick-btn[data-aff="soviet"] {
    border-color: var(--signal-espionage-deep);
  }

  .city-pick-btn:hover {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .receipt-list {
    display: grid;
    gap: 0.4rem;
  }

  .receipt-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.42rem 0.6rem;
    border: 1.2px solid color-mix(in srgb, var(--ink-paper) 28%, transparent);
    background: var(--surface-map-margin);
    font-size: 0.88rem;
  }

  .receipt-right {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
  }

  .dossier-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding-top: 0.55rem;
    border-top: 1.5px solid color-mix(in srgb, var(--ink-paper) 22%, transparent);
  }

  .foot-status,
  .waiting-copy,
  .slip-copy {
    margin: 0;
    font-size: 0.86rem;
    line-height: 1.35;
  }

  .btn-primary,
  .btn-secondary {
    padding: 0.42rem 0.92rem;
    border: 1.4px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .btn-primary {
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
    border-color: var(--ink-passport-foil);
  }

  .btn-primary:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .btn-secondary {
    background: var(--surface-map-margin);
    color: var(--ink-paper);
  }

  .return-pill {
    position: fixed;
    bottom: 1.1rem;
    left: 50%;
    transform: translateX(-50%);
    pointer-events: auto;
    padding: 0.5rem 1.05rem;
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.85rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow: var(--shadow-document);
    cursor: pointer;
  }
</style>
