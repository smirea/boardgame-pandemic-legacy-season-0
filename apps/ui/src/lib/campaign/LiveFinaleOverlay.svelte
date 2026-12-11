<script lang="ts">
  import { pack, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintRubberStamp } from "#lib/passports/passportData.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TabletopOverlay from "#lib/surfaces/TabletopOverlay.svelte";

  let {
    view,
    palette,
    steppedAside = $bindable(false),
    onleave,
  }: {
    view: PlayerView;
    palette: Palette;
    steppedAside?: boolean;
    onleave?: () => void;
  } = $props();

  const campaign = $derived(view.campaign);
  const stats = $derived(view.campaignStats);
  const score = $derived(stats.projectedScore);
  const finalTotal = $derived(campaign.finalScore ?? score.total);

  let filed = $state(false);
  let activeTab = $state<"review" | "epilogue" | "stats">("review");
  let stampCanvas = $state<HTMLCanvasElement | null>(null);

  const stage = new Stage();
  stage.add("finale", { stamp: 0, tuck: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.finale ?? { stamp: 1, tuck: 0 });

  const bracketNumber = $derived<236 | 237 | 238 | 239 | 240>(
    finalTotal >= 900 ? 236 : finalTotal >= 750 ? 237 : finalTotal >= 600 ? 238 : finalTotal >= 450 ? 239 : 240,
  );
  const bracketTitle = $derived(
    bracketNumber === 236
      ? "DISTINGUISHED"
      : bracketNumber === 237
        ? "COMMENDABLE"
        : bracketNumber === 238
          ? "SATISFACTORY"
          : bracketNumber === 239
            ? "PROBATIONARY"
            : "DISAVOWED",
  );

  const reviewDebrief = $derived(pack.debriefArchive[bracketNumber]);
  const epilogueEntries = $derived.by(() => {
    const nums =
      campaign.endingDebriefs.length > 0
        ? campaign.endingDebriefs
        : campaign.branch === "sabik"
          ? [246, 251]
          : [243, 249];
    return nums
      .map((n) => ({ num: n, entry: pack.debriefArchive[n] }))
      .filter((x) => Boolean(x.entry));
  });

  $effect(() => {
    const canvas = stampCanvas;
    if (!canvas) return;
    const w = 224;
    const h = 94;
    const dpr = 2;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    paintRubberStamp(ctx, palette, {
      width: w,
      height: h,
      color: campaign.branch === "sabik" ? palette.stampDeep : palette.stampInk.allied,
      shape: "box",
      title: bracketTitle,
      subtitle: `${finalTotal} PTS · 1962`,
      seed: 1208,
    });
    ctx.restore();
  });

  // Trigger dramatic stamp slam when first presented.
  let initialized = false;
  $effect(() => {
    if (initialized) return;
    initialized = true;
    untrack(() => {
      soundscape.playStinger("epilogue");
      stage.play({
        name: "Slam 1962 Annual Review evaluation seal",
        steps: [{ move: "finale", to: { stamp: 1 }, ms: 240, ease: "drop" }],
      });
    });
  });

  function toggleFileIntoPersonnel() {
    filed = !filed;
    soundscape.playFoley(filed ? "stamp-thump" : "paper-slide");
    if (filed) {
      setTimeout(() => soundscape.playFoley("folder-tuck"), 180);
      stage.play({
        name: "File 1962 Annual Review into Personnel Folder",
        steps: [{ move: "finale", to: { tuck: 1, stamp: 1 }, ms: 280, ease: "glide" }],
      });
    } else {
      stage.play({
        name: "Withdraw Annual Review onto desk",
        steps: [{ move: "finale", to: { tuck: 0, stamp: 1 }, ms: 240, ease: "settle" }],
      });
    }
  }
</script>

<TabletopOverlay
  origin="folders"
  label="1962 Campaign Retrospective and Annual Review"
  returnLabel="Return to Annual Review"
  bind:steppedAside
>
  <section
    class="finale-stage"
    aria-label="1962 Campaign Retrospective"
    {@attach feedback("LiveFinaleRetrospective", () => ({
      branch: campaign.branch,
      score: finalTotal,
      bracket: bracketNumber,
      tab: activeTab,
      filed,
    }))}
  >
    <div class="finale-nav" role="tablist" aria-label="Retrospective dossier views">
      {#each [
        { id: "review", label: "Annual Review" },
        { id: "epilogue", label: campaign.branch === "sabik" ? "ZODIAC Epilogue" : "CIA Epilogue" },
        { id: "stats", label: "1962 Dossier Stats" },
      ] as tab (tab.id)}
        <button
          type="button"
          role="tab"
          class="nav-tab"
          aria-selected={activeTab === tab.id}
          onclick={() => {
            activeTab = tab.id as "review" | "epilogue" | "stats";
            soundscape.playFoley("paper-slide");
          }}
          data-testid={`finale-tab-${tab.id}`}
          {@attach feedback("FinaleTab", () => ({ tab: tab.id }))}
        >
          {tab.label}
        </button>
      {/each}

      <button
        type="button"
        class="nav-tab secondary"
        onclick={() => {
          steppedAside = true;
          soundscape.playFoley("paper-slide");
        }}
        data-testid="finale-step-aside"
      >
        Inspect Final Map
      </button>
    </div>

    <div
      class="finale-sheet-wrap"
      style:transform={pose.tuck > 0.01 ? `translateY(${pose.tuck * 36}px) scale(${1 - pose.tuck * 0.03})` : undefined}
    >
      <PaperSheet {palette} stock="manila-deep" elevated tilt={-0.24} seed={1208}>
        <article class="finale-pad">
          <header class="finale-head">
            <div>
              <span class="kicker">
                DECEMBER 1962 · {campaign.branch === "sabik" ? "PROJECT ZODIAC" : "CIA DIRECTORATE"}
              </span>
              <h2>1962 Campaign Annual Review</h2>
            </div>
            <div class="stamp-box" {@attach feedback("FinaleStamp", () => ({ score: finalTotal, bracket: bracketTitle }))}>
              <canvas
                bind:this={stampCanvas}
                class="stamp-canvas"
                aria-label={`${bracketTitle} ${finalTotal} points`}
                style:transform={`rotate(-5deg) scale(${1.24 - pose.stamp * 0.24})`}
                style:opacity={Math.max(0.1, pose.stamp)}
              ></canvas>
            </div>
          </header>

          {#if activeTab === "review"}
            <div class="review-grid">
              <div class="tally-col" {@attach feedback("FinaleScoreBreakdown", () => score)}>
                <div class="tally-row">
                  <span>Succeeding Months ({score.succeedingCount} × 85)</span>
                  <strong>+{score.succeedingCount * 85}</strong>
                </div>
                <div class="tally-row">
                  <span>Adequate Months ({score.adequateCount} × 55)</span>
                  <strong>+{score.adequateCount * 55}</strong>
                </div>
                <div class="tally-row">
                  <span>Early Failing Attempts ({score.failingAttempt1Count} × −40)</span>
                  <strong>{score.failingAttempt1Count * -40}</strong>
                </div>
                <div class="tally-row">
                  <span>MEDUSA Genome & LION'S TOOTH Bonuses</span>
                  <strong>+{(score.genomeDone ? 25 : 0) + (score.lionDone ? 25 : 0)}</strong>
                </div>
                <div class="tally-row">
                  <span>Exposed ({score.exposedCount}) & Contaminated ({score.contaminatedCount}) Cities</span>
                  <strong>{(score.exposedCount + score.contaminatedCount) * -10}</strong>
                </div>
                <div class="tally-row total">
                  <span>Final 1962 Score</span>
                  <strong>{finalTotal} pts</strong>
                </div>
              </div>

              <div class="verdict-col" {@attach feedback("FinaleBracketVerdict", () => ({ bracket: bracketNumber }))}>
                <img
                  class="review-still"
                  src={getCardArtUrl("story", "12-08-annual-review")}
                  alt="1962 Langley Annual Review desk"
                  draggable="false"
                />
                <p class="verdict-copy">
                  {reviewDebrief?.flavor?.replace(/\n+/g, " ").trim() ||
                    reviewDebrief?.fullText?.replace(/\n+/g, " ").trim() ||
                    `Final evaluation recorded at ${finalTotal} points.`}
                </p>
              </div>
            </div>

          {:else if activeTab === "epilogue"}
            <div class="epilogue-col" {@attach feedback("FinaleEpilogue", () => ({ branch: campaign.branch, debriefs: epilogueEntries.map((e) => e.num) }))}>
              {#each epilogueEntries as item (item.num)}
                <div class="epilogue-block">
                  <span class="kicker">DEBRIEF {item.num}</span>
                  <p class="epilogue-copy">
                    {(item.entry?.flavor || item.entry?.fullText || "").replace(/\s+/g, " ").trim()}
                  </p>
                </div>
              {/each}
            </div>

          {:else}
            <div class="stats-grid" {@attach feedback("FinaleCampaignStats", () => ({ months: stats.monthGames, boxes: campaign.openedBoxes.length }))}>
              <div class="stat-col">
                <div class="tally-row"><span>Missions Played</span><strong>{stats.monthGames} ({stats.totalTurns} turns)</strong></div>
                <div class="tally-row"><span>Incidents · Outbreaks</span><strong>{stats.totalIncidents} · {stats.totalOutbreaks}</strong></div>
                <div class="tally-row"><span>Safe Deposit Boxes Opened</span><strong>{campaign.openedBoxes.length} / 8</strong></div>
                <div class="tally-row"><span>Dossier Doors Peeled</span><strong>{campaign.openedDoors.length}</strong></div>
                <div class="tally-row"><span>PEARL Areas Entered</span><strong>{campaign.pearlOpenedDoors.length} / 14</strong></div>
                <div class="tally-row"><span>Campaign Branch</span><strong>{campaign.branch === "sabik" ? "Sabik / ZODIAC" : "CIA Langley"}</strong></div>
              </div>
              <div class="stat-col">
                {#each view.table.seats as s (s.seat)}
                  {@const pColor = passportForSeat(view, s.seat)}
                  {@const pData = campaign.passports[pColor]}
                  {@const alliedName = pData?.aliases.allied.name || agentRoster[pColor].surname}
                  <div class="tally-row">
                    <span>{alliedName} ({s.name})</span>
                    <strong>{pData?.chronicInfections ?? 0} Chronic · {pData?.aliases.allied.assets.length ?? 0} Assets</strong>
                  </div>
                {/each}
              </div>
            </div>
          {/if}

          <footer class="finale-foot">
            <div class="foot-left">
              <a class="btn-secondary link-btn" href="/replay?src=library" data-testid="finale-open-replay">
                Time-Lapse Replay
              </a>
              {#if onleave}
                <button type="button" class="btn-secondary" onclick={onleave} data-testid="finale-lobby">
                  Situation Room
                </button>
              {/if}
            </div>
            <button
              type="button"
              class="btn-primary"
              data-testid="finale-file-review"
              onclick={toggleFileIntoPersonnel}
            >
              {filed ? "Withdraw from Personnel File" : "Stamp & File Annual Review"}
            </button>
          </footer>
        </article>
      </PaperSheet>
    </div>

    {#if filed}
      <div class="pocket-strip" role="status">
        <span>PERSONNEL FILE · 1962 ANNUAL REVIEW ARCHIVED</span>
      </div>
    {/if}
  </section>
</TabletopOverlay>

<style>
  .finale-stage {
    width: min(60rem, 100%);
    display: grid;
    gap: 0.72rem;
  }

  .finale-nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .nav-tab {
    padding: 0.36rem 0.8rem;
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .nav-tab[aria-selected="true"] {
    background: var(--surface-manila);
    color: var(--ink-paper);
    border-color: var(--ink-paper);
  }

  .nav-tab.secondary {
    margin-left: auto;
  }

  .finale-pad {
    display: grid;
    gap: 0.8rem;
    padding: 1rem 1.25rem 1.05rem;
    color: var(--ink-paper);
  }

  .finale-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-bottom: 0.55rem;
    border-bottom: 1.5px solid var(--border-paper);
  }

  .kicker {
    display: block;
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  .finale-head h2 {
    margin: 0.08rem 0 0;
    font-family: var(--font-display);
    font-size: 1.52rem;
    font-weight: 800;
    line-height: 1.1;
  }

  .stamp-canvas {
    width: 11.8rem;
    height: auto;
    display: block;
  }

  .review-grid,
  .stats-grid {
    display: grid;
    grid-template-columns: 1.08fr 1fr;
    gap: 1.15rem;
    align-items: start;
  }

  .tally-col,
  .stat-col {
    display: grid;
    border-top: 1px solid var(--border-paper);
  }

  .tally-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.8rem;
    padding: 0.44rem 0.1rem;
    border-bottom: 1px solid var(--border-paper);
    font-size: 0.9rem;
  }

  .tally-row.total {
    border-top: 2px solid var(--ink-paper);
    border-bottom: 2px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 1.08rem;
    font-weight: 800;
  }

  .verdict-col {
    display: grid;
    gap: 0.55rem;
  }

  .review-still {
    width: 100%;
    max-height: 10rem;
    object-fit: cover;
    border: 1.5px solid var(--border-paper);
    display: block;
  }

  .verdict-copy,
  .epilogue-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    line-height: 1.46;
    color: var(--ink-paper);
  }

  .epilogue-col {
    display: grid;
    gap: 0.72rem;
  }

  .epilogue-block {
    display: grid;
    gap: 0.25rem;
    padding-bottom: 0.65rem;
    border-bottom: 1px solid var(--border-paper);
  }

  .finale-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding-top: 0.55rem;
    border-top: 1.5px solid var(--border-paper);
  }

  .foot-left {
    display: flex;
    gap: 0.45rem;
  }

  .btn-primary {
    padding: 0.46rem 0.94rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .btn-secondary {
    padding: 0.4rem 0.78rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .link-btn {
    text-decoration: none;
    display: inline-flex;
    align-items: center;
  }

  .pocket-strip {
    justify-self: center;
    padding: 0.3rem 0.9rem;
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    letter-spacing: 0.08em;
  }
</style>
