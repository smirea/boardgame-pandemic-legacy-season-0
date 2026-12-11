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
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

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
  data-branch={branch}
  {@attach feedback("AnnualReviewSpread", () => ({
    live: Boolean(live),
    branch,
    finalScore,
    bracket: bracketNumber,
    filed,
  }))}
>
  <!-- Left Artifact: 12-08 Annual Review Score Card tucking cleanly behind the layered Personnel File pocket -->
  <div class="review-column">
    <div class="finale-pocket-mask">
      <div
        class="review-sheet-motion"
        style:transform={pose.tuck > 0.01 ? `translateY(${pose.tuck * 52}px) scale(${1 - pose.tuck * 0.025})` : undefined}
      >
        <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.35} seed={1208}>
          <section class="card-pad" aria-label="12-08 Annual Review Score Card">
            <header class="card-head">
              <div>
                <span class="kicker">LEGACY 12-08 · {isSabik ? "PROJECT ZODIAC" : "CIA LANGLEY"}</span>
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
                  <strong>12-08</strong>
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

            {#if stamped}
              <div
                class="stamp-imprint"
                style:opacity={Math.min(1, pose.stamp * 1.4)}
                style:transform={`rotate(-4deg) scale(${1.35 - pose.stamp * 0.35})`}
                aria-hidden="true"
              >
                <canvas bind:this={stampCanvas}></canvas>
              </div>
            {/if}

            {#if !filed}
              <div class="card-cta-row">
                <span class="record-note">Keep in Personnel File as permanent record.</span>
                <button
                  type="button"
                  class="stamp-btn"
                  data-testid="finale-file-btn"
                  onclick={toggleFileReview}
                >
                  Stamp &amp; File Annual Review
                </button>
              </div>
            {/if}
          </section>
        </PaperSheet>
      </div>
    </div>

    <!-- Layered Manila Personnel Folder Pocket Front Lip (always in front of the sliding 12-08 card) -->
    <div
      class="personnel-pocket-lip"
      class:archived={filed}
      {@attach feedback("PersonnelFolderPocket", () => ({ filed }))}
    >
      <div class="pocket-left">
        <span class="pocket-ear">PERSONNEL FILE</span>
        <span class="pocket-caption">
          {filed ? `D${bracketNumber} ${bracketMeta.stamp} · FILED` : "1962 PERMANENT RECORD POCKET"}
        </span>
      </div>
      {#if filed}
        <button type="button" class="pocket-pull-btn" data-testid="finale-pull-btn" onclick={toggleFileReview}>
          Pull Card Back
        </button>
      {/if}
    </div>
  </div>

  <!-- Right Artifact: Archival Debrief Epilogue & Operative Dossier Clipping -->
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
            <span><b>{stats.totalIncidents}</b> Incidents</span>
            <span><b>{stats.totalOutbreaks}</b> Outbreaks</span>
            <span><b>{campaign.openedBoxes.length}/8</b> Boxes</span>
            <span><b>{campaign.openedDoors.length}</b> Doors</span>
            <span><b>{campaign.pearlOpenedDoors.length}/14</b> PEARL</span>
          </div>
        {/if}

        <div class="operative-strip" {@attach feedback("OperativeFinalRoster", () => ({ count: operatives.length }))}>
          {#each operatives as op (op.seat)}
            <div class="op-chip" data-seat={op.seat}>
              <AgentPortrait {palette} seat={op.seat} width={88} height={106} />
              <div class="op-info">
                <strong>{op.name}</strong>
                <span>{op.occName}</span>
                <small>
                  {op.assetCount} {op.assetCount === 1 ? "Asset" : "Assets"}
                  {op.burnedCount > 0 ? ` · ${op.burnedCount} Burned` : " · Cover Intact"}
                  {op.chronic > 0 ? ` · Chronic` : ""}
                </small>
              </div>
            </div>
          {/each}
        </div>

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
    width: min(72rem, calc(100vw - 2.5rem));
    display: grid;
    grid-template-columns: 0.94fr 1.06fr;
    gap: 0.9rem;
    align-items: start;
    color: var(--ink-paper);
  }

  .review-column {
    position: relative;
    display: grid;
  }

  .finale-pocket-mask {
    overflow: hidden;
    padding: 0.25rem 0.25rem 0;
  }

  .review-sheet-motion {
    will-change: transform;
  }

  .card-pad,
  .clipping-pad {
    position: relative;
    padding: 0.72rem 0.92rem 0.76rem;
    display: grid;
    gap: 0.42rem;
    color: var(--ink-paper);
  }

  .card-head,
  .clipping-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.65rem;
    padding-bottom: 0.42rem;
    border-bottom: 1.5px solid var(--border-paper);
  }

  .kicker {
    display: block;
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.09em;
    color: var(--signal-espionage-deep);
  }

  .card-head h2,
  .clipping-head h3 {
    margin: 0.08rem 0 0;
    font-family: var(--font-display);
    font-size: 1.24rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    line-height: 1.05;
  }

  .score-badge {
    display: inline-flex;
    align-items: baseline;
    gap: 0.22rem;
    padding: 0.2rem 0.56rem;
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
    font-size: 1.35rem;
    font-weight: 800;
    line-height: 1;
  }

  .score-badge span {
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .specimen-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.35rem;
  }

  .mini-group {
    display: flex;
    gap: 0.24rem;
  }

  .mini-btn {
    padding: 0.18rem 0.44rem;
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .mini-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .art-frame {
    border: 1.4px solid var(--border-paper);
    overflow: hidden;
    max-height: 5.2rem;
  }

  .art-frame img {
    display: block;
    width: 100%;
    height: 5.2rem;
    object-fit: cover;
    object-position: center 35%;
  }

  .score-ledger {
    display: grid;
    gap: 0.16rem;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
  }

  .ledger-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.16rem 0;
    border-bottom: 1px solid color-mix(in srgb, var(--border-paper) 55%, transparent);
  }

  .ledger-row.total {
    margin-top: 0.14rem;
    padding-top: 0.28rem;
    border-top: 2px solid var(--ink-paper);
    border-bottom: none;
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .stamp-imprint {
    position: absolute;
    right: 1.15rem;
    top: 9.2rem;
    pointer-events: none;
    z-index: var(--z-above);
  }

  .stamp-imprint canvas {
    display: block;
    width: 13.2rem;
    height: auto;
  }

  .card-cta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.55rem;
    padding-top: 0.28rem;
  }

  .record-note {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    color: var(--ink-paper-muted);
  }

  .stamp-btn {
    padding: 0.4rem 0.82rem;
    border: 2px solid var(--ink-paper);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    flex-shrink: 0;
  }

  .personnel-pocket-lip {
    position: relative;
    z-index: var(--z-bar);
    margin-top: -0.6rem;
    padding: 0.44rem 0.8rem;
    background: var(--surface-manila-deep);
    border: 2px solid var(--ink-paper);
    border-top: 3px double var(--ink-paper);
    box-shadow: var(--shadow-document);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
  }

  .personnel-pocket-lip.archived {
    border-color: var(--signal-espionage-deep);
  }

  .pocket-left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .pocket-ear {
    padding: 0.1rem 0.46rem;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.07em;
  }

  .pocket-caption {
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.07em;
    color: var(--ink-paper);
  }

  .pocket-pull-btn {
    padding: 0.22rem 0.56rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .epilogue-passages {
    display: grid;
    gap: 0.42rem;
  }

  .epilogue-text {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.77rem;
    line-height: 1.38;
  }

  .epilogue-text.tail {
    padding-top: 0.36rem;
    border-top: 1px solid color-mix(in srgb, var(--border-paper) 65%, transparent);
    font-style: italic;
  }

  .eval-quote {
    margin: 0;
    padding: 0.42rem 0.56rem;
    border-left: 3px solid var(--surface-blueprint-deep);
    background: color-mix(in srgb, var(--surface-manila) 55%, transparent);
    font-family: var(--font-typewriter);
    font-size: 0.75rem;
    line-height: 1.35;
  }

  .annual-spread[data-branch="sabik"] .eval-quote {
    border-left-color: var(--signal-espionage-deep);
  }

  .year-metrics {
    display: flex;
    flex-wrap: wrap;
    gap: 0.38rem 0.72rem;
    padding: 0.3rem 0.45rem;
    border-top: 1px solid var(--border-paper);
    border-bottom: 1px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    color: var(--ink-paper-muted);
  }

  .year-metrics b {
    color: var(--ink-paper);
  }

  .operative-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
    gap: 0.4rem;
  }

  .op-chip {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.3rem 0.44rem;
    border: 1.2px solid var(--border-paper);
    border-left: 3.5px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
  }

  .op-chip :global(.agent-portrait) {
    width: 2.85rem;
    height: auto;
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
    gap: 0.04rem;
    min-width: 0;
  }

  .op-info strong {
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .op-info span,
  .op-info small {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    color: var(--ink-paper-muted);
  }

  .clipping-foot {
    display: flex;
    justify-content: flex-end;
    gap: 0.48rem;
    padding-top: 0.22rem;
  }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 0.34rem 0.72rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    text-decoration: none;
    cursor: pointer;
    flex-shrink: 0;
  }
</style>
