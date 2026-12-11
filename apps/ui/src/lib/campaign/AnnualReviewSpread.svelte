<script lang="ts">
  import { pack, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { onMount } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import { fitLine } from "#lib/passports/prints.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import { paperTextureUrl, stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import EvaluationStamp from "./EvaluationStamp.svelte";
  import corniche from "./corniche.webp";
  import "./campaign.css";

  export type AnnualReviewLiveProps = {
    view: PlayerView;
    onstepaside: () => void;
    onleave?: () => void;
  };

  let { palette, live }: { palette: Palette; live?: AnnualReviewLiveProps } = $props();

  const brackets = {
    236: { range: "800+", stamp: "Exemplary", sample: 865 },
    237: { range: "650–799", stamp: "Expectations exceeded", sample: 730 },
    238: { range: "450–649", stamp: "Adequate", sample: 540 },
    239: { range: "300–449", stamp: "Poor", sample: 385 },
    240: { range: "≤ 299", stamp: "No evaluation · MIA", sample: 210 },
  } as const;

  let sampleBranch = $state<"cia" | "sabik">("cia");
  let sampleBracket = $state<keyof typeof brackets>(236);
  let filed = $state(false);
  let stamped = $state(false);
  let leaf = $state(0);
  const stage = new Stage();
  stage.add("review", { tuck: 0 });
  const tuck = $derived(stage.poses.review!.tuck!);
  const view = $derived(live?.view);
  const campaign = $derived(view?.campaign);
  const stats = $derived(view?.campaignStats);
  const score = $derived(stats?.projectedScore);
  const branch = $derived(campaign ? campaign.branch : sampleBranch);
  const bracket = $derived.by(() => {
    if (!campaign) return sampleBracket;
    const id = campaign.finalEvaluationDebrief;
    if (id === 236 || id === 237 || id === 238 || id === 239 || id === 240) return id;
    throw new Error("Missing annual evaluation in finished campaign");
  });
  const grade = $derived(brackets[bracket]);
  const finalScore = $derived.by(() => {
    if (!campaign) return grade.sample;
    if (campaign.finalScore === null) throw new Error("Missing score in finished campaign");
    return campaign.finalScore;
  });
  const entries = $derived(campaign ? campaign.endingDebriefs : branch === "sabik" ? [246, 251] : [243, 249]);
  const entry = $derived.by(() => {
    const id = entries[leaf];
    const passage = id && pack.debriefArchive[id]?.flavor;
    if (!passage) throw new Error(`Missing campaign epilogue at leaf ${leaf + 1}`);
    return passage;
  });
  const review = $derived(pack.debriefArchive[bracket]!.flavor);
  const operatives = $derived.by(() => {
    if (!view) return SEATS.slice(0, 3).map((seat) => ({
      seat, name: agentRoster[seat].surname, job: agentRoster[seat].trade, assets: 2, burned: 0, chronic: 0,
    }));
    const current = view;
    return current.table.seats.map((s) => {
      const seat = passportForSeat(current, s.seat);
      const passport = current.campaign.passports[seat];
      const aliases = Object.values(passport.aliases).filter((a) => a.created);
      const player = current.game?.players[s.seat];
      const identity = player?.activeAlias && passport.aliases[player.activeAlias];
      const occupation = player?.tempAlias ?? identity?.occupation;
      return {
        seat,
        name: /^Agent\s+\d+$/i.test(s.name.trim()) ? agentRoster[seat].surname : s.name,
        job: occupation ? pack.occupationById[occupation].name : agentRoster[seat].trade,
        assets: aliases.reduce((n, a) => n + a.assets.length, 0),
        burned: aliases.filter((a) => a.burned).length,
        chronic: passport.chronicInfections,
      };
    });
  });

  const archiveArt = getCardArtUrl("story", "12-08-annual-review");
  let tuckSound: ReturnType<typeof setTimeout> | undefined;

  onMount(() => {
    const detach = attachStageRaf(stage);
    if (live) {
      soundscape.updateSnapshot({ period: "epilogue", confrontationDrop: false });
      soundscape.playStinger("epilogue");
    }
    return () => {
      clearTimeout(tuckSound);
      detach();
    };
  });

  function file() {
    filed = !filed;
    clearTimeout(tuckSound);
    if (filed) {
      stamped = true;
      tuckSound = setTimeout(() => soundscape.playFoley("folder-tuck"), prefersReducedMotion() ? 0 : 210);
    } else {
      soundscape.playFoley("paper-slide");
    }
    stage.play({
      name: filed ? "File the annual review" : "Pull the review from the file",
      steps: filed
        ? [
            { move: "review", to: { tuck: 0 }, ms: 210, ease: "settle" },
            { move: "review", to: { tuck: 1 }, ms: 370, ease: "glide" },
          ]
        : [{ move: "review", to: { tuck: 0 }, ms: 280, ease: "settle" }],
    });
  }

  function turn(by: number) {
    leaf += by;
    soundscape.playFoley("paper-slide");
  }
</script>

<div
  class="campaign-table"
  style:--paper={`url("${stickerPaperTextureUrl(palette, 37)}")`}
  style:--stock={`url("${paperTextureUrl(palette, "manila", { seed: 1208 })}")`}
  style:--folder={`url("${paperTextureUrl(palette, "manila-deep", { seed: 1299 })}")`}
  {@attach feedback("AnnualReviewSpread", () => ({ live: !!live, branch, finalScore, bracket, filed }))}
>
  <div class="spread">
    <div class="left">
      <section class="file" aria-label="1962 annual review">
        <div class="pocket">
          <img class="archive" src={archiveArt} alt="" />
          <article style:transform={`translateY(calc(${tuck} * (100% - 5.8rem))) rotate(${-tuck}deg)`}>
            <header>
              <div>
                <span class="type">December 1962</span>
                <h2 class="headline">Annual review</h2>
              </div>
              <b class="headline total">{finalScore} <small>pts</small></b>
            </header>
            <div class="ledger" {@attach feedback("FinalScoreLedger", () => ({ finalScore, bracket }))}>
              {#if score}
                {@const bonus = Number(score.genomeDone) + Number(score.lionDone)}
                {@const losses = score.exposedCount + score.contaminatedCount}
                <div><span>Succeeding · {score.succeedingCount} × 85</span><b>+{score.succeedingCount * 85}</b></div>
                <div><span>Adequate · {score.adequateCount} × 55</span><b>+{score.adequateCount * 55}</b></div>
                <div><span>Early failures · {score.failingAttempt1Count} × −40</span><b>{score.failingAttempt1Count * -40}</b></div>
                <div><span>MEDUSA genome &amp; Lion’s Tooth · {bonus} × 25</span><b>+{bonus * 25}</b></div>
                <div><span>Exposed ({score.exposedCount}) &amp; contaminated ({score.contaminatedCount}) × −10</span><b>{losses * -10}</b></div>
              {:else}
                <div>
                  {#each ["cia", "sabik"] as choice}
                    <button type="button" class="action" onclick={() => (sampleBranch = choice === "cia" ? "cia" : "sabik")}>
                      {choice === "cia" ? "CIA" : "Zodiac"}
                    </button>
                  {/each}
                </div>
                <div>
                  {#each ([236, 237, 238, 239, 240] as const) as number}
                    <button type="button" class="action" onclick={() => {
                      sampleBracket = number;
                      stamped = true;
                    }}>D{number}</button>
                  {/each}
                </div>
              {/if}
            </div>
            <div class="verdict">
              <span class="type">D{bracket} · {grade.range}</span>
              <p>{review}</p>
            </div>
          </article>
        </div>
        <div class="lip" {@attach feedback("PersonnelFolderPocket", () => ({ filed }))}>
          {#if stamped}
            {#key bracket}
              <div class="seal">
                <EvaluationStamp {palette} title={grade.stamp.toUpperCase()} subtitle={`${finalScore} PTS · D${bracket}`}
                  color={branch === "sabik" ? palette.stampDeep : palette.stampBlue} seed={bracket * 7} />
              </div>
            {/key}
          {:else}
            <span class="type">Personnel file</span>
          {/if}
          {#if filed}
            <button class="action" type="button" data-testid="finale-pull-btn" onclick={file}>Pull card back ↑</button>
          {:else}
            <button class="action primary" type="button" data-testid="finale-file-btn" onclick={file}>Stamp &amp; file annual review</button>
          {/if}
        </div>
      </section>
      <div class="roster" class:pair={operatives.length === 2} {@attach feedback("OperativeFinalRoster", () => ({ count: operatives.length }))}>
        {#each operatives as op, i (op.seat)}
          <figure class="deal-in" style:--delay={`${i * 65}ms`}>
            <div class="portrait"><AgentPortrait {palette} seat={op.seat} fill /></div>
            <figcaption>
              <strong {@attach fitLine}>{op.name}</strong>
              <span {@attach fitLine}>{op.job}</span>
              <span {@attach fitLine}>
                {op.assets} {op.assets === 1 ? "asset" : "assets"} · {op.burned ? op.burned + " burned" : "intact"}{op.chronic ? " · chronic" : ""}
              </span>
            </figcaption>
          </figure>
        {/each}
      </div>
    </div>

    <section class="letter" aria-label="Campaign epilogue and operative record">
      <img src={corniche} alt="A car follows the coast at sunset" />
      <div class="heading">
        <h2 class="headline">{branch === "sabik" ? "Zodiac" : "Langley"} epilogue</h2>
        <nav aria-label="Epilogue pages">
          <button type="button" aria-label="Previous dispatch" disabled={leaf === 0} onclick={() => turn(-1)}>←</button>
          <span class="type">{leaf + 1} / {entries.length}</span>
          <button type="button" aria-label="Next dispatch" disabled={leaf === entries.length - 1} onclick={() => turn(1)}>→</button>
        </nav>
      </div>
      {#key entry}
        <div class="passage deal-in" aria-live="polite" {@attach feedback("FinaleEpilogueCopy", () => ({ number: entries[leaf] }))}>
          {#each entry.trim().split(/\n+/) as paragraph}
            <p>{paragraph}</p>
          {/each}
        </div>
      {/key}
      {#if stats && campaign}
        <div class="year" {@attach feedback("YearDossierMetrics", () => ({ games: stats.monthGames, turns: stats.totalTurns }))}>
          <span>{stats.monthGames} missions</span>
          <span>{stats.totalTurns} turns</span>
          <span aria-label={`${stats.totalIncidents} incidents`}><InlineSymbol id="incident" /> {stats.totalIncidents}</span>
          <span aria-label={`${stats.totalOutbreaks} outbreaks`}><InlineSymbol id="outbreak" /> {stats.totalOutbreaks}</span>
          <span>{campaign.openedBoxes.length}/8 boxes</span>
          <span>{campaign.openedDoors.length} doors</span>
          <span>{campaign.pearlOpenedDoors.length}/14 PEARL</span>
        </div>
      {/if}
      {#if live}
        <footer>
          <button type="button" class="action quiet" data-testid="finale-inspect-map" onclick={live.onstepaside}>Inspect final map</button>
          <a class="action" href="/replay?src=library" data-testid="finale-replay-link">Time-lapse replay</a>
          {#if live.onleave}
            <button type="button" class="action primary" onclick={live.onleave} data-testid="finale-leave">Situation room →</button>
          {/if}
        </footer>
      {/if}
    </section>
  </div>
</div>

<style>
  .spread {
    display: grid;
    grid-template-columns: 34.5rem minmax(0, 1fr);
    gap: var(--space-6);
    width: min(74rem, 100%);
    height: min(47rem, 90dvh);
  }
  .left, .file {
    min-height: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .left { gap: var(--space-4); }
  .file {
    rotate: -1.4deg;
    padding: var(--space-2) var(--space-2) 0;
    background: var(--folder) center/cover;
    box-shadow: var(--shadow-document);
  }
  .pocket {
    position: relative;
    overflow: hidden;
    padding: var(--space-1) var(--space-2) 0;
  }
  .archive {
    position: absolute;
    width: 96%;
    height: 83%;
    inset: 0 2%;
    object-fit: cover;
    border: 0.4rem solid var(--surface-sticker);
    rotate: 1deg;
    box-shadow: var(--shadow-slip);
  }
  article {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--space-2);
    background: var(--stock) center/cover;
    padding: var(--space-4) var(--space-5);
    box-shadow: var(--shadow-slip);
  }
  header, .ledger > div, .lip, .heading, .year, footer, nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  header {
    padding-bottom: var(--space-2);
    border-bottom: 0.2rem solid;
  }
  .type { color: var(--signal-espionage-deep); }
  .total.headline {
    font-size: var(--font-size-poster);
    color: var(--surface-lagoon);
  }
  .total small { font-size: var(--font-size-overlay-title); }
  .ledger {
    flex: 1;
    display: grid;
    grid-auto-rows: 1fr;
    align-content: stretch;
  }
  .ledger > div {
    padding: var(--space-1) 0;
    font-weight: 500;
    border-bottom: 1px solid var(--border-paper);
  }
  .ledger b { font-family: var(--font-typewriter); }
  .verdict p {
    font-family: var(--font-print);
    font-weight: 600;
    font-style: italic;
    font-size: var(--font-size-card-title);
    line-height: 1.1;
    margin-top: var(--space-1);
  }
  .lip {
    z-index: 1;
    margin: 0 calc(-1 * var(--space-2));
    padding: 0 var(--space-4);
    height: 4.6rem;
    background: var(--light-lamp) var(--folder);
    background-blend-mode: multiply;
    box-shadow: 0 -0.2rem 0.85rem var(--border-paper);
    border-top: 1px solid var(--border-paper);
  }
  .lip .type { color: var(--ink-paper); }
  .seal { width: 14.5rem; }
  .roster {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  figure {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    padding: var(--space-1-5);
    gap: var(--space-2);
    background: var(--stock);
    box-shadow: var(--shadow-slip);
    rotate: 1deg;
  }
  figure:nth-child(even) { rotate: -1deg; }
  .portrait { width: min(4.7rem, 8.5dvh); }
  .pair .portrait { width: min(7rem, 12dvh); }
  figcaption {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: center;
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 600;
  }
  figcaption > * { width: max-content; transform-origin: left; }
  figcaption strong { font-size: var(--font-size-sheet-title); text-transform: uppercase; font-weight: 800; }
  .letter {
    min-height: 0;
    padding: var(--space-4) var(--space-5);
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto auto auto auto;
    gap: var(--space-4);
    rotate: 1.05deg;
    background: var(--stock) center/cover;
    box-shadow: var(--shadow-document);
  }
  .letter > img { width: 100%; height: 100%; object-fit: cover; }
  nav { gap: var(--space-2); }
  nav button {
    width: 2.4rem;
    height: 2.1rem;
    background: var(--ink-paper);
    color: var(--ink-primary);
    font-size: var(--font-size-sheet-title);
  }
  nav button:disabled { opacity: 0.35; }
  nav button:enabled:hover { background: var(--surface-vermilion); }
  .passage {
    min-height: 20rem;
    font-family: var(--font-print);
    font-size: var(--font-size-sheet-title);
    font-weight: 600;
    line-height: 1.18;
  }
  .passage p + p { margin-top: var(--space-3); }
  .passage p:first-child::first-letter {
    color: var(--ink-stamp-soviet);
    float: left;
    font-size: var(--font-size-poster);
    line-height: 0.95;
    margin-right: var(--space-1-5);
  }
  .year {
    padding: var(--space-2) 0;
    border-block: 1px solid var(--border-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 700;
    text-transform: uppercase;
  }
  @media (max-height: 50rem) {
    .passage {
      font-size: var(--font-size-card-title);
      min-height: 17rem;
      line-height: 1.15;
    }
  }
</style>
