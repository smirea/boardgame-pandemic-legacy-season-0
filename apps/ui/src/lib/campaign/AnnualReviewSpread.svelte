<script lang="ts">
  import { pack, type PassportColor, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount, untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import { paintRubberStamp } from "#lib/passports/passportData.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  export type AnnualReviewLiveProps = {
    view: PlayerView;
    onstepaside: () => void;
    onleave?: () => void;
  };

  let {
    palette,
    live,
  }: {
    palette: Palette;
    live?: AnnualReviewLiveProps;
  } = $props();

  const CANONICAL_BRACKETS = {
    236: { range: "800+", stamp: "EXEMPLARY", sample: 865 },
    237: { range: "650–799", stamp: "EXPECTATIONS EXCEEDED", sample: 730 },
    238: { range: "450–649", stamp: "ADEQUATE", sample: 540 },
    239: { range: "300–449", stamp: "POOR", sample: 385 },
    240: { range: "≤ 299", stamp: "NO EVALUATION · MIA", sample: 210 },
  } as const;

  type EvalBracket = 236 | 237 | 238 | 239 | 240;

  let debugBranch = $state<"cia" | "sabik">("cia");
  let debugBracket = $state<EvalBracket>(236);
  let filed = $state(false);
  let stamped = $state(false);
  let tuckSoundTimer: ReturnType<typeof setTimeout> | null = null;

  const stage = new Stage();
  stage.add("review", { stamp: 0, tuck: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(() => {
    detachRaf();
    if (tuckSoundTimer) clearTimeout(tuckSoundTimer);
  });
  const pose = $derived(stage.poses.review ?? { stamp: 0, tuck: 0 });

  const view = $derived(live?.view ?? null);
  const campaign = $derived(view?.campaign ?? null);
  const stats = $derived(view?.campaignStats ?? null);
  const breakdown = $derived(view?.campaignStats.projectedScore ?? null);
  const branch = $derived<"cia" | "sabik">(
    campaign ? (campaign.branch === "sabik" ? "sabik" : "cia") : debugBranch,
  );
  const isSabik = $derived(branch === "sabik");

  const finalScore = $derived(
    campaign
      ? (campaign.finalScore ?? breakdown?.total ?? 0)
      : CANONICAL_BRACKETS[debugBracket].sample,
  );

  const bracketNumber = $derived.by<EvalBracket>(() => {
    if (!campaign) return debugBracket;
    const engineBracket = campaign.finalEvaluationDebrief;
    if (
      engineBracket === 236 ||
      engineBracket === 237 ||
      engineBracket === 238 ||
      engineBracket === 239 ||
      engineBracket === 240
    ) {
      return engineBracket;
    }
    if (finalScore >= 800) return 236;
    if (finalScore >= 650) return 237;
    if (finalScore >= 450) return 238;
    if (finalScore >= 300) return 239;
    return 240;
  });

  const bracketMeta = $derived(CANONICAL_BRACKETS[bracketNumber]);

  const evaluationEntry = $derived(pack.debriefArchive[bracketNumber]);
  const evaluationText = $derived(
    (evaluationEntry?.fullText || evaluationEntry?.flavor || "").replace(/\s+/g, " ").trim(),
  );

  const epilogueNums = $derived<readonly number[]>(
    campaign && campaign.endingDebriefs.length > 0
      ? campaign.endingDebriefs
      : isSabik
        ? [246, 251]
        : [243, 249],
  );

  const epilogueEntries = $derived(
    epilogueNums.map((num) => {
      const entry = pack.debriefArchive[num];
      return {
        num,
        text: (entry?.flavor || entry?.fullText || `Debrief ${num}`).replace(/\s+/g, " ").trim(),
      };
    }),
  );

  const operatives = $derived.by(() => {
    if (view && campaign) {
      return view.table.seats.map((ts) => {
        const pColor = passportForSeat(view, ts.seat);
        const pass = campaign.passports[pColor];
        const aliases = Object.values(pass.aliases).filter((a) => a.created);
        const burnedCount = aliases.filter((a) => a.burned).length;
        const assetCount = aliases.reduce((n, a) => n + a.assets.length, 0);
        const primaryAlias = aliases[aliases.length - 1];
        const occName = primaryAlias?.occupation
          ? (pack.occupationById[primaryAlias.occupation]?.name ?? primaryAlias.occupation)
          : "Field Operative";
        const rosterName = agentRoster[pColor].surname;
        const displayName =
          ts.name && !/^Agent\s+\d+$/i.test(ts.name.trim()) ? ts.name : rosterName;
        return {
          seat: pColor,
          name: displayName,
          occName,
          assetCount,
          burnedCount,
          chronic: pass.chronicInfections,
        };
      });
    }
    return SEATS.slice(0, 3).map((seat) => ({
      seat: seat as PassportColor,
      name: agentRoster[seat].surname,
      occName: "Field Operative",
      assetCount: 2,
      burnedCount: 0,
      chronic: 0,
    }));
  });

  const reviewArtUrl = $derived(getCardArtUrl("story", "12-08-annual-review"));
  const pocketBgUrl = $derived(paperTextureUrl(palette, "manila-deep", { seed: 1299 }));

  let stampCanvas = $state<HTMLCanvasElement | null>(null);
  $effect(() => {
    const el = stampCanvas;
    if (!el || !stamped) return;
    const p = palette;
    const w = 264;
    const h = 84;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = w * dpr;
    el.height = h * dpr;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintRubberStamp(ctx, p, {
      width: w,
      height: h,
      color: isSabik ? p.stampDeep : p.stampBlue,
      shape: "box",
      title: bracketMeta.stamp,
      subtitle: `${finalScore} PTS · D${bracketNumber}`,
      seed: bracketNumber * 7,
    });
  });

  onMount(() => {
    if (live) {
      untrack(() => {
        soundscape.updateSnapshot({ period: "epilogue", confrontationDrop: false });
        soundscape.playStinger("epilogue");
      });
    }
  });

  function toggleFileReview() {
    if (tuckSoundTimer) {
      clearTimeout(tuckSoundTimer);
      tuckSoundTimer = null;
    }
    if (!filed) {
      filed = true;
      stamped = true;
      soundscape.playFoley("stamp-thump");
      tuckSoundTimer = setTimeout(() => {
        soundscape.playFoley("folder-tuck");
        tuckSoundTimer = null;
      }, 210);
      if (stage.poses.review) stage.poses.review.stamp = 0;
      stage.play({
        name: "Stamp and file 1962 Annual Review into Personnel Folder",
        steps: [
          { move: "review", to: { stamp: 1 }, ms: 200, ease: "drop" },
          { move: "review", to: { tuck: 1 }, ms: 300, ease: "glide" },
        ],
      });
    } else {
      filed = false;
      soundscape.playFoley("paper-slide");
      stage.play({
        name: "Pull 1962 Annual Review back onto desk",
        steps: [{ move: "review", to: { tuck: 0 }, ms: 240, ease: "settle" }],
      });
    }
  }

  function setDebugBracket(num: EvalBracket) {
    debugBracket = num;
    stamped = true;
    soundscape.playFoley("stamp-thump");
    if (stage.poses.review) stage.poses.review.stamp = 0;
    stage.play({
      name: `Stamp bracket D${num}`,
      steps: [{ move: "review", to: { stamp: 1 }, ms: 200, ease: "drop" }],
    });
  }
</script>

<div
  class="annual-spread"
  class:is-live={Boolean(live)}
  data-branch={branch}
  {@attach feedback("AnnualReviewSpread", () => ({
    live: Boolean(live),
    branch,
    finalScore,
    bracket: bracketNumber,
    filed,
  }))}
>
  <!-- Left Artifact: 1962 Annual Review Score Card tucking cleanly behind the fixed canvas-grained Personnel File sleeve -->
  <div class="review-column">
    <div class="finale-pocket-mask">
      <div
        class="review-sheet-motion"
        style:transform={pose.tuck > 0.01 ? `translateY(${pose.tuck * 24}px) scale(${1 - pose.tuck * 0.018})` : undefined}
      >
        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.35} seed={1208}>
          <section class="card-pad" aria-label="1962 Annual Review Score Card">
            <header class="card-head">
              <div>
                <span class="kicker">DECEMBER 1962 · {isSabik ? "PROJECT ZODIAC" : "CIA LANGLEY"}</span>
                <h2>1962 Annual Review</h2>
              </div>
              <div class="score-badge" data-branch={branch}>
                <strong>{finalScore}</strong>
                <span>PTS</span>
              </div>
            </header>

            {#if !live}
              <div class="specimen-controls">
                <div class="mini-group">
                  <button type="button" class="mini-btn" aria-pressed={!isSabik} onclick={() => (debugBranch = "cia")}>
                    CIA
                  </button>
                  <button type="button" class="mini-btn" aria-pressed={isSabik} onclick={() => (debugBranch = "sabik")}>
                    ZODIAC
                  </button>
                </div>
                <div class="mini-group">
                  {#each ([236, 237, 238, 239, 240] as const) as num (num)}
                    <button
                      type="button"
                      class="mini-btn"
                      aria-pressed={bracketNumber === num}
                      onclick={() => setDebugBracket(num)}
                    >
                      D{num}
                    </button>
                  {/each}
                </div>
              </div>
            {/if}

            {#if reviewArtUrl}
              <div class="art-frame">
                <img src={reviewArtUrl} alt="1962 Annual Review archival record" />
              </div>
            {/if}

            <div class="score-ledger" {@attach feedback("FinalScoreLedger", () => ({ finalScore, bracket: bracketNumber }))}>
              {#if breakdown}
                <div class="ledger-row">
                  <span>SUCCEEDING months ({breakdown.succeedingCount} × +85)</span>
                  <strong>+{breakdown.succeedingCount * 85}</strong>
                </div>
                <div class="ledger-row">
                  <span>ADEQUATE months ({breakdown.adequateCount} × +55)</span>
                  <strong>+{breakdown.adequateCount * 55}</strong>
                </div>
                <div class="ledger-row">
                  <span>Early FAILING attempts ({breakdown.failingAttempt1Count} × −40)</span>
                  <strong>{breakdown.failingAttempt1Count > 0 ? `−${breakdown.failingAttempt1Count * 40}` : "0"}</strong>
                </div>
                <div class="ledger-row">
                  <span>MEDUSA Genome &amp; LION'S TOOTH (+25 each)</span>
                  <strong>+{(breakdown.genomeDone ? 25 : 0) + (breakdown.lionDone ? 25 : 0)}</strong>
                </div>
                <div class="ledger-row">
                  <span>Exposed ({breakdown.exposedCount}) &amp; Contaminated ({breakdown.contaminatedCount}) × −10</span>
                  <strong>{(breakdown.exposedCount + breakdown.contaminatedCount) > 0 ? `−${(breakdown.exposedCount + breakdown.contaminatedCount) * 10}` : "0"}</strong>
                </div>
              {:else}
                <div class="ledger-row">
                  <span>85 pts / SUCCEEDING · 55 pts / ADEQUATE · −40 / Early FAILING</span>
                  <strong>ANNUAL</strong>
                </div>
                <div class="ledger-row">
                  <span>+25 LION'S TOOTH · +25 MEDUSA Genome · −10 / Scarred City</span>
                  <strong>{bracketMeta.range}</strong>
                </div>
              {/if}
              <div class="ledger-row total">
                <span>FINAL EVALUATION · D{bracketNumber} ({bracketMeta.range})</span>
                <strong>{finalScore} PTS</strong>
              </div>
            </div>

            <!-- Fixed-height footer well so stamping & filing never collapses layout or teleports the folder pocket -->
            <div class="card-cta-row">
              <div class="stamp-well">
                {#if stamped}
                  <div
                    class="stamp-imprint"
                    style:opacity={Math.min(1, pose.stamp * 1.4)}
                    style:transform={`rotate(-3deg) scale(${1.28 - pose.stamp * 0.28})`}
                    aria-hidden="true"
                  >
                    <canvas bind:this={stampCanvas}></canvas>
                  </div>
                {:else}
                  <span class="record-note">Keep in Personnel File as permanent record.</span>
                {/if}
              </div>
              <button
                type="button"
                class="stamp-btn"
                class:tucked={filed}
                disabled={filed}
                data-testid="finale-file-btn"
                onclick={toggleFileReview}
              >
                Stamp &amp; File Annual Review
              </button>
            </div>
          </section>
        </PaperSheet>
      </div>
    </div>

    <!-- Fixed Canvas-Grained Manila Personnel Folder Sleeve (never moves; card glides behind its upper lip) -->
    <div
      class="personnel-pocket-sleeve"
      class:archived={filed}
      style:background-image={`url(${pocketBgUrl})`}
      {@attach feedback("PersonnelFolderPocket", () => ({ filed }))}
    >
      <span class="folder-tab-ear" style:background-image={`url(${pocketBgUrl})`}>PERSONNEL FILE</span>
      <div class="pocket-bar-inner">
        <span class="pocket-caption">
          {filed ? `D${bracketNumber} ${bracketMeta.stamp} · FILED` : "1962 PERMANENT RECORD SLEEVE"}
        </span>
        <button
          type="button"
          class="pocket-pull-btn"
          class:hidden-pull={!filed}
          disabled={!filed}
          data-testid="finale-pull-btn"
          onclick={toggleFileReview}
        >
          Pull Card Back
        </button>
      </div>
    </div>

    <!-- Operative Roster Strip anchored cleanly below the Personnel File sleeve so 2P/3P/4P balance both columns at 1280x720 -->
    <div class="roster-slip-wrap">
      <PaperSheet {palette} stock="manila" elevated tilt={0.2} seed={1210}>
        <div class="operative-strip" {@attach feedback("OperativeFinalRoster", () => ({ count: operatives.length }))}>
          {#each operatives as op (op.seat)}
            <div class="op-chip" data-seat={op.seat}>
              <AgentPortrait {palette} seat={op.seat} size="xs" transparent />
              <div class="op-info">
                <strong>{op.name}</strong>
                <span>{op.occName}</span>
                <small>
                  {op.assetCount} {op.assetCount === 1 ? "Asset" : "Assets"}
                  {op.burnedCount > 0 ? ` · ${op.burnedCount} Burned` : " · Intact"}
                  {op.chronic > 0 ? " · Chronic" : ""}
                </small>
              </div>
            </div>
          {/each}
        </div>
      </PaperSheet>
    </div>
  </div>

  <!-- Right Artifact: Archival Debrief Epilogue & 1962 Year Metrics Clipping -->
  <div class="epilogue-column">
    <PaperSheet {palette} stock="security" elevated tilt={0.35} seed={1209}>
      <section class="clipping-pad" aria-label="Campaign Epilogue and 1962 Operative Record">
        <header class="clipping-head">
          <div>
            <span class="kicker">
              {isSabik ? "ZODIAC EPILOGUE" : "LANGLEY EPILOGUE"} · DEBRIEF {epilogueNums.join(" → ")}
            </span>
            <h3>{isSabik ? "Aftermath of the Schism" : "Closing Dispatch · Dec. 1962"}</h3>
          </div>
          {#if live}
            <button
              type="button"
              class="btn-secondary"
              data-testid="finale-inspect-map"
              onclick={live.onstepaside}
            >
              Inspect Final Map
            </button>
          {/if}
        </header>

        <div class="epilogue-passages" {@attach feedback("FinaleEpilogueCopy", () => ({ debriefs: [...epilogueNums] }))}>
          {#each epilogueEntries as item, i (item.num)}
            <p class="epilogue-text" class:tail={i > 0}>{item.text}</p>
          {/each}
        </div>

        <p class="eval-quote">
          <strong>D{bracketNumber} ({bracketMeta.stamp}):</strong> {evaluationText}
        </p>

        {#if stats && campaign}
          <div class="year-metrics" {@attach feedback("YearDossierMetrics", () => ({ games: stats.monthGames, turns: stats.totalTurns }))}>
            <span><b>{stats.monthGames}</b> Missions</span>
            <span><b>{stats.totalTurns}</b> Turns</span>
            <span class="sym-metric" aria-label={`${stats.totalIncidents} Incidents`}>
              <InlineSymbol id="incident" size="base" />
              <b>{stats.totalIncidents}</b>
            </span>
            <span class="sym-metric" aria-label={`${stats.totalOutbreaks} Outbreaks`}>
              <InlineSymbol id="outbreak" size="base" />
              <b>{stats.totalOutbreaks}</b>
            </span>
            <span><b>{campaign.openedBoxes.length}/8</b> Boxes</span>
            <span><b>{campaign.openedDoors.length}</b> Doors</span>
            <span><b>{campaign.pearlOpenedDoors.length}/14</b> PEARL</span>
          </div>
        {/if}

        {#if live}
          <footer class="clipping-foot">
            <a class="btn-secondary" href="/replay?src=library" data-testid="finale-replay-link">
              Time-Lapse Replay
            </a>
            {#if live.onleave}
              <button type="button" class="btn-secondary" onclick={live.onleave} data-testid="finale-leave">
                Situation Room
              </button>
            {/if}
          </footer>
        {/if}
      </section>
    </PaperSheet>
  </div>
</div>

<style>
  .annual-spread {
    width: min(72rem, 100%);
    display: grid;
    grid-template-columns: 0.94fr 1.06fr;
    gap: var(--space-3-5);
    align-items: start;
    color: var(--ink-paper);
  }

  .annual-spread.is-live {
    width: min(72rem, calc(100vw - 2.5rem));
  }

  .review-column {
    position: relative;
    display: grid;
  }

  .finale-pocket-mask {
    overflow: hidden;
    padding: var(--space-1) var(--space-1) 0;
  }

  .review-sheet-motion {
    will-change: transform;
  }

  .card-pad,
  .clipping-pad {
    position: relative;
    padding: var(--space-2-5) var(--space-3-5) var(--space-3);
    display: grid;
    gap: var(--space-1-5);
    color: var(--ink-paper);
  }

  .card-pad {
    padding-bottom: var(--space-5);
  }

  .card-head,
  .clipping-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-2-5);
    padding-bottom: var(--space-1-5);
    border-bottom: 1.5px solid var(--border-paper);
  }

  .kicker {
    display: block;
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--signal-espionage-deep);
  }

  .card-head h2,
  .clipping-head h3 {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    line-height: 1.05;
  }

  .score-badge {
    display: inline-flex;
    align-items: baseline;
    gap: var(--space-1);
    padding: var(--space-0-5) var(--space-2);
    border: 2px solid var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
    font-family: var(--font-display);
    flex-shrink: 0;
  }

  .score-badge[data-branch="sabik"] {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .score-badge strong {
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    line-height: 1;
  }

  .score-badge span {
    font-size: var(--font-size-telemetry);
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .specimen-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-1-5);
  }

  .mini-group {
    display: flex;
    gap: var(--space-1);
  }

  .mini-btn {
    padding: var(--space-0-5) var(--space-1-5);
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .mini-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .art-frame {
    border: 1.4px solid var(--border-paper);
    overflow: hidden;
    max-height: 3.4rem;
  }

  .art-frame img {
    display: block;
    width: 100%;
    height: 3.4rem;
    object-fit: cover;
    object-position: center 35%;
  }

  .score-ledger {
    display: grid;
    gap: var(--space-0-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
  }

  .ledger-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-0-5) 0;
    border-bottom: 1px solid color-mix(in srgb, var(--border-paper) 55%, transparent);
  }

  .ledger-row.total {
    margin-top: var(--space-0-5);
    padding-top: var(--space-1);
    border-top: 2px solid var(--ink-paper);
    border-bottom: none;
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .card-cta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    height: 3.55rem;
    padding-top: var(--space-0-5);
  }

  .stamp-well {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
  }

  .stamp-imprint {
    pointer-events: none;
    transform-origin: left center;
  }

  .stamp-imprint canvas {
    display: block;
    width: 11.4rem;
    height: auto;
  }

  .record-note {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
  }

  .stamp-btn {
    padding: var(--space-1-5) var(--space-3);
    border: 2px solid var(--ink-paper);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    flex-shrink: 0;
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  .stamp-btn.tucked {
    opacity: 0;
    pointer-events: none;
  }

  .personnel-pocket-sleeve {
    position: relative;
    z-index: var(--z-bar);
    margin-top: calc(-1 * var(--space-2));
    padding: var(--space-2) var(--space-3-5) var(--space-2);
    background-color: var(--surface-manila-deep);
    background-size: 280px 280px;
    border: 2px solid var(--ink-paper);
    border-top: 3px double var(--ink-paper);
    box-shadow: var(--shadow-document);
  }

  .personnel-pocket-sleeve.archived {
    border-color: var(--signal-espionage-deep);
  }

  .folder-tab-ear {
    position: absolute;
    right: 0.85rem;
    top: -1.32rem;
    padding: var(--space-0-5) var(--space-2-5) var(--space-0-5);
    background-color: var(--surface-manila-deep);
    background-size: 280px 280px;
    border: 2px solid var(--ink-paper);
    border-bottom: none;
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.08em;
    line-height: 1.1;
  }

  .personnel-pocket-sleeve.archived .folder-tab-ear {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .pocket-bar-inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2-5);
  }

  .pocket-caption {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.06em;
    color: var(--ink-paper);
  }

  .pocket-pull-btn {
    padding: var(--space-1) var(--space-2-5);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  .pocket-pull-btn.hidden-pull {
    opacity: 0;
    pointer-events: none;
  }

  .epilogue-passages {
    display: grid;
    gap: var(--space-1-5);
  }

  .epilogue-text {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.34;
  }

  .epilogue-text.tail {
    padding-top: var(--space-1);
    border-top: 1px solid color-mix(in srgb, var(--border-paper) 65%, transparent);
    font-style: italic;
  }

  .eval-quote {
    margin: 0;
    padding: var(--space-1-5) var(--space-2);
    border-left: 3px solid var(--surface-blueprint-deep);
    background: color-mix(in srgb, var(--surface-manila) 55%, transparent);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.32;
  }

  .annual-spread[data-branch="sabik"] .eval-quote {
    border-left-color: var(--signal-espionage-deep);
  }

  .year-metrics {
    display: flex;
    flex-wrap: nowrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-1);
    border-top: 1px solid var(--border-paper);
    border-bottom: 1px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .year-metrics b {
    color: var(--ink-paper);
  }

  .roster-slip-wrap {
    margin-top: var(--space-2);
  }

  .sym-metric {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  .operative-strip {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1-5) var(--space-2);
    padding: var(--space-2) var(--space-2-5);
  }

  .op-chip {
    display: flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-0-5) var(--space-1) var(--space-0-5) var(--space-2);
    border-left: 3.5px solid var(--ink-paper);
  }

  .op-chip :global(.agent-portrait) {
    flex-shrink: 0;
  }

  .op-chip[data-seat="green"] {
    border-left-color: var(--seat-green);
  }

  .op-chip[data-seat="black"] {
    border-left-color: var(--seat-black);
  }

  .op-chip[data-seat="pink"] {
    border-left-color: var(--seat-pink);
  }

  .op-chip[data-seat="white"] {
    border-left-color: var(--seat-white);
  }

  .op-info {
    display: grid;
    gap: var(--space-0-5);
    min-width: 0;
  }

  .op-info strong {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .op-info span,
  .op-info small {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }

  .clipping-foot {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    padding-top: var(--space-0-5);
  }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: var(--space-1-5) var(--space-3);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    text-decoration: none;
    cursor: pointer;
    flex-shrink: 0;
  }
</style>
