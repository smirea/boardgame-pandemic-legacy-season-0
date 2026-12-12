<script lang="ts">
  import { pack, type InfiltrationSiteId, type ObjectiveView, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AudioMenu from "#lib/audio/AudioMenu.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { BoardRiskSpotlight } from "#lib/scene/parts/BoardPieces.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";

  const SITE_SHORT_NAME: Record<InfiltrationSiteId, string> = {
    "sabik-safehouse": "SAFEHOUSE",
    "sabik-hq": "SABIK HQ",
    pearl: "PEARL",
    langley: "LANGLEY",
  };

  let {
    view,
    palette,
    chatCount = 0,
    logOpen = false,
    chatOpen = false,
    onspotlight,
    ontogglelog,
    ontogglechat,
    onopenbox,
    onopenfolders,
    onopensite,
    onhelpfromsabik,
    onleave,
  }: {
    view: PlayerView;
    palette: Palette;
    chatCount?: number;
    logOpen?: boolean;
    chatOpen?: boolean;
    onspotlight?: (spotlights: readonly BoardRiskSpotlight[]) => void;
    ontogglelog?: () => void;
    ontogglechat?: () => void;
    onopenbox?: () => void;
    onopenfolders?: () => void;
    onopensite?: (siteId: InfiltrationSiteId) => void;
    onhelpfromsabik?: () => void;
    onleave?: () => void;
  } = $props();

  const campaign = $derived(view.campaign);
  const game = $derived(view.game);
  const insights = $derived(game?.insights ?? null);
  const stats = $derived(view.campaignStats);
  const activeSites = $derived<InfiltrationSiteId[]>(
    game ? (Object.keys(game.infiltrationSites) as InfiltrationSiteId[]) : [],
  );
  const canUseSabikHelp = $derived(
    view.options.some((o) => o.command.type === "ACTION" && o.command.action.a === "use-help-from-sabik"),
  );

  const pct = (p: number) => `${Math.round(p * 100)}%`;

  const monthBadge = $derived(
    campaign.month === 0
      ? "PROLOGUE"
      : `${campaign.monthName.slice(0, 3).toUpperCase()}${campaign.attempt === 2 ? " · II" : ""}`,
  );

  const atRiskSpotlights = $derived.by<BoardRiskSpotlight[]>(() => {
    if (!insights) return [];
    return insights.threat.atRisk.map((r) => ({
      city: r.city,
      pct: Math.round(r.odds * 100),
      kind: r.kind,
    }));
  });

  const atRiskCount = $derived(insights?.threat.atRisk.length ?? 0);

  const incidentsPlaced = $derived(game ? pack.supplies.incidentOutbreakTokens - game.supplies.incidentOutbreakTokens : 0);

  const fieldTitles: Partial<Record<string, string>> = {
    "00-03": "Retrieve the MEDUSA sample",
    "00-04": "Locate Sabik",
    "03-03": "Stop Sabik’s sale",
    "05-03": "Intercept the delivery",
    "06-04": "Enter Sabik’s safehouse",
    "07-02": "Stop the defector",
    "07-03": "Protect Sabik’s captors",
    "09-03": "Stop all trials",
    "09-04": "Read Sabik’s records",
    "10-02": "Find the MEDUSA cure",
    "10-03": "Interrogate the KGB officer",
    "10-04": "Hunt the exporter",
    "11-04": "Sabotage production",
    "11-06": "Trace the deployment plan",
    "sealed-11-03": "Sabotage production",
    "sealed-11-04": "Trace the deployment plan",
  };

  const pursuit = $derived(pack.cities.filter((c) => game?.cities[c.id].pursuit));

  function shortObjectiveProgress(obj: ObjectiveView): string {
    if (obj.status === "completed") return "✓";
    if (obj.status === "failed") return "✗";
    if (obj.kind === "disrupt-trial") return `${obj.trialCities.length} trials`;
    if (obj.kind === "unknown-city") {
      return obj.targetRevealed && obj.revealedTargetCity
        ? pack.cityById[obj.revealedTargetCity].name
        : `${obj.remainingCandidates?.length ?? "?"} cities`;
    }
    if (obj.targetCities?.length) return obj.targetCities.map((id) => pack.cityById[id].name).join(" + ");
    if (obj.kind === "infiltration" && obj.infiltrationRoom) return pack.roomById[obj.infiltrationRoom].name;
    if (obj.kind === "pursuit") return pursuit.length === 1 ? pursuit[0]!.name : pursuit.length + " pursuit tokens";
    return "";
  }

  function highlightObjectiveTargets(obj: ObjectiveView) {
    const spots: BoardRiskSpotlight[] = [];
    if (obj.revealedTargetCity) {
      spots.push({ city: obj.revealedTargetCity, pct: 100, kind: "target" });
    }
    if (obj.infiltrationSite) spots.push({ city: pack.sites[obj.infiltrationSite].city, pct: 100, kind: "target" });
    if (obj.kind === "pursuit") {
      for (const c of pursuit) spots.push({ city: c.id, pct: 100, kind: "target" });
    }
    for (const c of obj.targetCities ?? []) spots.push({ city: c, pct: 100, kind: "target" });
    for (const c of obj.trialCities) spots.push({ city: c, pct: 100, kind: "target" });
    if (spots.length > 0) onspotlight?.(spots);
  }
</script>

<header
  class="top-center-band"
  {@attach feedback("TopTelemetryBar", () => ({
    month: campaign.month,
    phase: view.phase,
    playerDeck: game?.playerDeckCount ?? 0,
    threatDeck: game?.threatDeckCount ?? 0,
    atRisk: atRiskCount,
  }))}
>
  <div class="mission-slip-wrap">
    <PaperSheet {palette} stock="manila" tilt={-0.3} seed={29}>
      <div class="mission-strip">
        <div
          class="strip-row-primary"
          class:compact={(game?.objectives.length ?? 0) > 2}
          {@attach feedback("MissionObjectivesBar", () => ({
            month: campaign.monthName,
            objectives: game?.objectives.length ?? 0,
          }))}
        >
          <!-- Month & 12-Month Campaign Chronicle Hover -->
          <InspectSlip
            {palette}
            stamp={campaign.branch === "sabik" ? "ZODIAC CHRONICLE" : "CAMPAIGN CHRONICLE"}
            headline={`${campaign.monthName} · Attempt ${campaign.attempt}`}
            compact
          >
            <div class="slip-grid">
              <p class="slip-line">
                Record: <strong>{stats.succeedingCount}S</strong> · <strong>{stats.adequateCount}A</strong> · <strong>{stats.failingCount}F</strong> · Projected Score: <strong>{stats.projectedScore.total}</strong>
              </p>
              <p class="slip-line">
                Boxes opened: <strong>{campaign.openedBoxes.length}/8</strong> · Doors: <strong>{campaign.openedDoors.length}</strong> · Passports burned: <strong>{stats.burnedAliases}</strong>
              </p>
              {#if campaign.results.length > 0}
                <div class="chronicle-row">
                  {#each campaign.results.slice(-6) as res (`${res.month}-${res.attempt}`)}
                    <span class="chron-pill" data-eval={res.evaluation}>
                      {(pack.monthNames[res.month] ?? `M${res.month}`).slice(0, 3)} {res.evaluation.slice(0, 1)}
                    </span>
                  {/each}
                </div>
              {/if}
            </div>
            {#snippet trigger()}
              <span class="strip-month">{monthBadge}</span>
            {/snippet}
          </InspectSlip>

          {#if game && game.objectives.length > 0}
            <span class="strip-sep" aria-hidden="true">·</span>
            {#each game.objectives as obj (obj.id)}
              <span
                role="presentation"
                onpointerenter={() => highlightObjectiveTargets(obj)}
                onpointerleave={() => onspotlight?.([])}
              >
                <InspectSlip
                  {palette}
                  stamp={`OPS ${obj.cardCode} · ${obj.status.toUpperCase()}`}
                  headline={obj.title}
                  compact
                >
                  <div class="slip-grid">
                    <p class="slip-line">{obj.description}</p>
                    {#if obj.remainingCandidates && obj.remainingCandidates.length > 0 && !obj.targetRevealed}
                      <p class="slip-line">
                        Candidates ({obj.remainingCandidates.length}):
                        <strong>{obj.remainingCandidates.slice(0, 8).map((c) => pack.cityById[c].name).join(", ")}{obj.remainingCandidates.length > 8 ? "…" : ""}</strong>
                      </p>
                    {/if}
                    {#if obj.hint}
                      <p class="slip-line"><em>{obj.hint}</em></p>
                    {/if}
                  </div>
                  {#snippet trigger()}
                    <span class="mission-chip" data-status={obj.status}>
                      <InlineSymbol id="target" size="xs" />
                      <span>{fieldTitles[obj.cardCode] ?? obj.title}</span>
                      {#if shortObjectiveProgress(obj)}<b>{shortObjectiveProgress(obj)}</b>{/if}
                    </span>
                  {/snippet}
                </InspectSlip>
              </span>
            {/each}
          {/if}
        </div>

        <div
          class="strip-row-ledger"
          {@attach feedback("TelemetryLedger", () => ({
            deck: game?.playerDeckCount ?? 0,
            threat: game?.threatLevel ?? 0,
            incidents: incidentsPlaced,
            funding: campaign.funding,
          }))}
        >
          {#if game && insights}
            {#if view.phase === "setup.threat"}
              <span class="ledger-item">Opening threats <b>{game.openingThreatsLeft}</b></span>
            {:else if !view.phase.startsWith("setup.") || game.playerDeckCount > 0}
            <InspectSlip
              {palette}
              stamp={`PLAYER DECK · ${game.playerDeckCount} CARDS`}
              headline={`${insights.playerDeck.turnsLeft} Turns Remaining`}
              compact
            >
              <div class="slip-grid">
                <p class="slip-line">
                  Next draw Escalation: <strong>{pct(insights.playerDeck.escalationNextDraw)}</strong>
                  {#if insights.playerDeck.escalationWithin !== null}
                    (certain in ≤<strong>{insights.playerDeck.escalationWithinTurns}</strong>t / {insights.playerDeck.escalationWithin} cards)
                  {/if}
                </p>
                {#if insights.playerDeck.satellitesLeft > 0}
                  <p class="slip-line">
                    Satellites in deck: <strong>{insights.playerDeck.satellitesLeft}</strong> (next turn: <strong>{pct(insights.playerDeck.satelliteNextDraw)}</strong>)
                  </p>
                {/if}
                <p class="slip-line">
                  Remaining: <strong>{insights.playerDeck.byKind.city}</strong> Cities (A:{insights.playerDeck.byAffiliation.allied} N:{insights.playerDeck.byAffiliation.neutral} S:{insights.playerDeck.byAffiliation.soviet}) · <strong>{insights.playerDeck.byKind.event}</strong> Events
                  {#if insights.playerDeck.byKind.relapse > 0}· <strong>RELAPSE</strong>{/if}
                </p>
              </div>
              {#snippet trigger()}
                <span class="ledger-item interactive" aria-label={`Player deck: ${game.playerDeckCount} cards (${insights.playerDeck.turnsLeft} turns)`}>
                  <InlineSymbol id="debrief" size="xs" />
                  Deck <b>{game.playerDeckCount}</b>
                </span>
              {/snippet}
            </InspectSlip>

            {/if}

            <!-- Threat Deck & Intensified Strata Hover -->
            <InspectSlip
              {palette}
              stamp={`THREAT LEVEL ${game.threatLevel} · ${game.threatDeckCount} LEFT`}
              headline="Intensified Threat Memory"
              compact
            >
              <div class="slip-grid">
                {#if insights.threat.strata.length > 0}
                  {#each insights.threat.strata.slice(0, 3) as stratum, idx (idx)}
                    <p class="slip-line">
                      Tier {idx + 1} ({stratum.size} cards):
                      <strong>{stratum.cards.slice(0, 6).map((c) => pack.cityById[c.city].name).join(", ")}{stratum.cards.length > 6 ? "…" : ""}</strong>
                    </p>
                  {/each}
                {:else}
                  <p class="slip-line">Unintensified Threat deck ({game.threatDeckCount} cards remaining).</p>
                {/if}
                <p class="slip-line">
                  Threat Discard: <strong>{game.threatDiscard.length}</strong> · Exiled: <strong>{game.gameEndArea.length}</strong>
                </p>
              </div>
              {#snippet trigger()}
                <span class="ledger-item interactive" aria-label={`Threat level ${game.threatLevel}, ${game.threatDeckCount} cards left`}>
                  <InlineSymbol id="agent" size="xs" />
                  Threat <b>{game.threatLevel}</b>
                </span>
              {/snippet}
            </InspectSlip>

            <!-- At-Risk Cities Badge with 3D Board Spotlight -->
            {#if atRiskCount > 0}
              <span
                role="presentation"
                onpointerenter={() => onspotlight?.(atRiskSpotlights)}
                onpointerleave={() => onspotlight?.([])}
              >
                <InspectSlip
                  {palette}
                  stamp="PRIMED FLASHPOINTS"
                  headline={`${atRiskCount} Cities at Incident / Outbreak Risk`}
                  tone="refusal"
                  compact
                >
                  <div class="slip-grid">
                    {#each insights.threat.atRisk.slice(0, 8) as risk (`${risk.city}-${risk.kind}`)}
                      <p class="slip-line">
                        <InlineSymbol id={risk.kind} size="sm" />
                        <strong>{pack.cityById[risk.city].name}</strong>: {pct(risk.odds)} {risk.kind === "outbreak" ? "Outbreak" : "Incident"}
                        {#if risk.kind === "outbreak" && risk.chainCities.length > 1}
                          (chain: +{risk.chainCities.length - 1} {risk.chainCities.length - 1 === 1 ? "city" : "cities"})
                        {/if}
                      </p>
                    {/each}
                  </div>
                  {#snippet trigger()}
                    <span class="risk-tag">!{atRiskCount}</span>
                  {/snippet}
                </InspectSlip>
              </span>
            {/if}

            <span class="ledger-item" data-warn={incidentsPlaced >= 5} aria-label={`Incidents: ${incidentsPlaced} of 8`}>
              <InlineSymbol id="incident" size="xs" />
              Incidents <b>{incidentsPlaced}/8</b>
            </span>
          {/if}

          <span class="ledger-item" aria-label={`Funding level ${campaign.funding}`}>
            <InlineSymbol id="action" size="xs" />
            Funding <b>{campaign.funding}</b>
          </span>

          {#if game && game.activeRestrictions.length > 0}
            <InspectSlip
              {palette}
              stamp="PSYCH OVERSIGHT"
              headline={`${game.activeRestrictions.length} Active Restriction${game.activeRestrictions.length === 1 ? "" : "s"}`}
              tone="refusal"
              compact
            >
              <div class="slip-grid">
                {#each game.activeRestrictions as rid (rid)}
                  {@const rdef = pack.restrictions.find((r) => r.id === rid)}
                  <p class="slip-line"><strong>{rdef?.name ?? rid}:</strong> {rdef?.text ?? ""}</p>
                {/each}
              </div>
              {#snippet trigger()}
                <span class="restriction-tag">OVR {game.activeRestrictions.length}</span>
              {/snippet}
            </InspectSlip>
          {/if}

          {#if onopensite && activeSites.length > 0}
            {#each activeSites as sId (sId)}
              <button
                type="button"
                class="ledger-link site-link"
                onclick={() => onopensite(sId)}
                data-testid={`hud-site-${sId}`}
              >
                {SITE_SHORT_NAME[sId]}
              </button>
            {/each}
          {/if}
          {#if campaign.helpFromSabikBoxesLeft !== null && campaign.helpFromSabikBoxesLeft > 0 && onhelpfromsabik}
            <button
              type="button"
              class="ledger-link sabik-link"
              disabled={!canUseSabikHelp}
              onclick={onhelpfromsabik}
              aria-label={`Help from Sabik: ignore one Restriction this turn (${campaign.helpFromSabikBoxesLeft} uses left)`}
              data-testid="hud-help-sabik"
            >
              SABIK ({campaign.helpFromSabikBoxesLeft})
            </button>
          {/if}
        </div>
      </div>
    </PaperSheet>
  </div>
  <div class="tools-slip">
    <PaperSheet {palette} stock="manila" tilt={0.7} seed={51}>
      <nav aria-label="Table tools">
          {#if onopenbox}
            <button type="button" class="ledger-link" onclick={onopenbox} data-receive="legacyDeck" data-testid="hud-box-btn">BOX</button>
          {/if}
          {#if onopenfolders}
            <button type="button" class="ledger-link" onclick={onopenfolders} data-receive="manual" data-testid="hud-folders-btn">FILES</button>
          {/if}
          {#if ontogglelog}
            <button type="button" class="ledger-link" aria-pressed={logOpen} onclick={ontogglelog}>LOG</button>
          {/if}
          {#if ontogglechat}
            <button type="button" class="ledger-link" aria-pressed={chatOpen} onclick={ontogglechat}>
              CHAT{chatCount > 0 ? `(${chatCount})` : ""}
            </button>
          {/if}
          <AudioMenu surface="paper" {palette} />
          {#if onleave}
            <button type="button" class="ledger-link" onclick={onleave}>LOBBY</button>
          {/if}
      </nav>
    </PaperSheet>
  </div>
</header>

<style>
  .top-center-band {
    position: fixed;
    left: 0.6vw;
    right: 7.6vw;
    top: 0.6vh;
    z-index: var(--z-bar);
    pointer-events: none;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  .mission-slip-wrap {
    pointer-events: auto;
    width: fit-content;
    max-width: 52vw;
  }

  .tools-slip {
    pointer-events: auto;
  }

  nav {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-3);
  }

  .mission-strip {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-0-5);
    padding: var(--space-1) var(--space-3);
    color: var(--ink-paper);
  }

  .strip-row-primary,
  .strip-row-ledger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }

  .strip-row-ledger {
    flex-wrap: wrap;
    row-gap: 0;
    padding-top: var(--space-0-5);
    border-top: 1px solid color-mix(in srgb, var(--ink-paper) 20%, transparent);
  }

  .strip-month {
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--surface-blueprint-deep);
    white-space: nowrap;
    cursor: help;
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
    padding: 0 var(--space-1-5);
    border-left: 0.3rem solid var(--surface-vermilion);
    color:var(--ink-paper);
    font-family:var(--font-display);
    font-size:var(--font-size-sheet-title);
    font-weight:800;
    font-style:italic;
    line-height:1.1;
    text-align:left;
    cursor: help;
  }

  .compact .mission-chip {
    display: grid;
    grid-template-columns: auto 1fr;
    font-size: var(--font-size-card-title);
    row-gap: 0;
  }

  .compact .mission-chip > span {
    grid-column: 2;
  }

  .compact .mission-chip b {
    grid-column: 2;
    padding-left: 0;
  }

  .mission-chip[data-status="completed"] {
    border-color: var(--signal-positive);
    background: color-mix(in srgb, var(--signal-positive) 18%, var(--surface-map-margin));
  }

  .mission-chip[data-status="failed"] {
    border-color: var(--signal-espionage-deep);
    opacity: 0.72;
  }

  .mission-chip b {
    padding-left: var(--space-2);
    text-transform: uppercase;
    font-style:normal;
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    color: var(--surface-blueprint-deep);
  }

  .ledger-item {
    display: inline-flex;
    align-items: center;
    gap: var(--space-0-5);
    text-transform:uppercase;
    font-family: var(--font-display);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .ledger-item.interactive {
    cursor: help;
    border-bottom: 1px dotted color-mix(in srgb, var(--ink-paper) 35%, transparent);
  }

  .ledger-item b {
    color: var(--ink-paper);
    font-size: var(--font-size-telemetry);
  }

  .ledger-item[data-warn="true"] b {
    color: var(--signal-espionage-deep);
  }

  .risk-tag,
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
    white-space: nowrap;
  }

  .ledger-link:hover,
  .ledger-link[aria-pressed="true"] {
    border-bottom-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .ledger-link.site-link {
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
  }

  .ledger-link.site-link:hover {
    background: var(--surface-blueprint);
    color: var(--ink-blueprint);
  }

  .ledger-link.sabik-link {
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--signal-classified);
    color: var(--surface-map-margin);
  }

  .ledger-link.sabik-link:disabled {
    opacity: 0.55;
    cursor: default;
  }

  .slip-grid {
    display: grid;
    gap: var(--space-1);
  }

  .slip-line {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.32;
    color: var(--ink-paper);
  }

  .chronicle-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .chron-pill {
    padding: var(--space-0-5) var(--space-1);
    border: 1px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .chron-pill[data-eval="SUCCEEDING"] {
    background: color-mix(in srgb, var(--signal-positive) 22%, var(--surface-map-margin));
  }

  .chron-pill[data-eval="FAILING"] {
    background: color-mix(in srgb, var(--signal-espionage) 22%, var(--surface-map-margin));
  }
</style>
