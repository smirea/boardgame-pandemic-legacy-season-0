<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paperGrain, roundedRect, spaced } from "#lib/board/paint.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TableConsensusGate from "#lib/surfaces/TableConsensusGate.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import ScanPeek from "#lib/symbols/ScanPeek.svelte";
  import {
    ALL_DEBRIEF_NUMBERS,
    DEBRIEF_HIGHLIGHTS,
    debriefEntry,
    FIELD_REPORT_PAIRS,
    MORAL_FORKS,
    operationsEntry,
    type StoryMode,
  } from "./storyData.ts";

  let {
    palette,
    mode = $bindable<StoryMode>("debrief"),
    debriefNumber = $bindable(123),
    spoilerMask = true,
  }: {
    palette: Palette;
    mode?: StoryMode;
    debriefNumber?: number;
    spoilerMask?: boolean;
  } = $props();

  let scanOpen = $state(false);
  let activeReportPair = $state<"jan" | "may" | "aug">("jan");
  let filedSide = $state<"A" | "B" | null>(null);
  let ripCanvasEl = $state<HTMLCanvasElement | null>(null);
  let activeForkId = $state<"schism" | "standoff">("schism");
  let seatVotes = $state<Record<PassportColor, "A" | "B">>({
    green: "A",
    black: "A",
    pink: "B",
    white: "A",
  });
  let forkCommitted = $state<"A" | "B" | null>(null);

  const stage = new Stage();
  stage.add("story", { fileSlide: 0, ripSplit: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);

  const pose = $derived(stage.poses.story ?? { fileSlide: 0, ripSplit: 0 });
  const JAG = Array.from({ length: 19 }, (_, i) => Math.sin(i * 2.3 + 0.5) * 6.5 + Math.cos(i * 4.1) * 3);

  const activeDebrief = $derived(debriefEntry(debriefNumber));
  const highlightMeta = $derived(DEBRIEF_HIGHLIGHTS.find((h) => h.number === debriefNumber));
  const debriefIdx = $derived(Math.max(0, ALL_DEBRIEF_NUMBERS.indexOf(debriefNumber)));
  const adjacentEntries = $derived.by(() => {
    const start = Math.max(0, debriefIdx - 2);
    return ALL_DEBRIEF_NUMBERS.slice(start, start + 5);
  });

  function stepDebrief(delta: -1 | 1) {
    const nextIdx = (debriefIdx + delta + ALL_DEBRIEF_NUMBERS.length) % ALL_DEBRIEF_NUMBERS.length;
    debriefNumber = ALL_DEBRIEF_NUMBERS[nextIdx]!;
    soundscape.playFoley("paper-slide");
  }

  function firstSentence(text: string): string {
    const clean = text.replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
    const match = /^[^.!?]+[.!?]["”]?/.exec(clean);
    let out = match ? match[0] : clean;
    const straightCount = (out.match(/"/g) ?? []).length;
    if (straightCount % 2 === 1) out = `${out}"`;
    const openCurly = (out.match(/“/g) ?? []).length;
    const closeCurly = (out.match(/”/g) ?? []).length;
    if (openCurly > closeCurly) out = `${out}”`;
    return out;
  }

  function paragraphs(text: string): string[] {
    return text
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\n+/g, " ").trim())
      .filter(Boolean);
  }

  const uniqueEdges = $derived.by(() => {
    const seen = new Set<string>();
    const out: { targetId: string; label: string }[] = [];
    for (const edge of activeDebrief.edges) {
      const key = edge.label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(edge);
    }
    return out.slice(0, 3);
  });

  function jumpEdge(targetId: string, label: string) {
    const debriefMatch = /^debrief\/(\d+)$/.exec(targetId);
    if (debriefMatch) {
      debriefNumber = Number(debriefMatch[1]);
      soundscape.playFoley("paper-slide");
      return;
    }
    if (targetId.startsWith("operations/")) {
      if (label.includes("60") || label.includes("61")) activeReportPair = "jan";
      else if (label.includes("62") || label.includes("63")) activeReportPair = "may";
      else if (label.includes("64") || label.includes("65")) activeReportPair = "aug";
      mode = label.includes("76") ? "forks" : "reports";
      soundscape.playFoley("paper-slide");
    }
  }

  function selectReportPair(id: "jan" | "may" | "aug") {
    activeReportPair = id;
    filedSide = null;
    if (stage.poses.story) {
      stage.poses.story.fileSlide = 0;
      stage.poses.story.ripSplit = 0;
    }
    soundscape.playFoley("paper-slide");
  }

  function commitReport(side: "A" | "B") {
    filedSide = side;
    soundscape.playFoley("folder-tuck");
    setTimeout(() => soundscape.playFoley("paper-rip"), 160);
    stage.play({
      name: `File Field Report ${side} into Intelligence Folder and rip rival report in half`,
      steps: [{ move: "story", to: { fileSlide: 1, ripSplit: 1 }, ms: 380, ease: "toss" }],
    });
  }

  function resetReports() {
    filedSide = null;
    stage.play({
      name: "Restore both Field Reports intact side-by-side",
      steps: [{ move: "story", to: { fileSlide: 0, ripSplit: 0 }, ms: 200, ease: "settle" }],
    });
  }

  const reportPair = $derived(FIELD_REPORT_PAIRS.find((p) => p.id === activeReportPair) ?? FIELD_REPORT_PAIRS[0]!);
  const opsA = $derived(operationsEntry(reportPair.opsA));
  const opsB = $derived(operationsEntry(reportPair.opsB));
  const rippedEntry = $derived(filedSide === "A" ? opsB : filedSide === "B" ? opsA : null);

  function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const out: string[] = [];
    for (const para of paragraphs(text)) {
      const words = para.split(/\s+/);
      let line = "";
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width <= maxWidth) line = next;
        else {
          if (line) out.push(line);
          line = word;
        }
      }
      if (line) out.push(line);
      out.push("");
    }
    if (out.at(-1) === "") out.pop();
    return out;
  }

  // Paint physically torn rival Field Report on transparent canvas split into two jagged drifting halves
  $effect(() => {
    const el = ripCanvasEl;
    const entry = rippedEntry;
    if (!el || !entry || mode !== "reports") return;
    const dpr = 2;
    const w = 440;
    const h = 324;
    el.width = w * dpr;
    el.height = h * dpr;
    const paint = el.getContext("2d");
    if (!paint) return;
    paint.save();
    paint.scale(dpr, dpr);
    paint.clearRect(0, 0, w, h);

    const cx0 = 26;
    const cy0 = 28;
    const cw = 388;
    const ch = 266;
    const seamY = 162;
    const sep = pose.ripSplit * 22;
    const rot = pose.ripSplit * 0.065;

    const drawHalf = (side: "top" | "bottom") => {
      paint.save();
      paint.translate(w / 2, seamY + (side === "top" ? -sep : sep));
      paint.rotate(side === "top" ? -rot : rot);
      paint.translate(-w / 2, -seamY);

      const trace = () => {
        paint.beginPath();
        if (side === "top") {
          paint.moveTo(cx0, cy0);
          paint.lineTo(cx0 + cw, cy0);
          paint.lineTo(cx0 + cw, seamY);
          for (let i = JAG.length - 1; i >= 0; i--) {
            const px = cx0 + (i / (JAG.length - 1)) * cw;
            paint.lineTo(px, seamY + JAG[i]!);
          }
        } else {
          paint.moveTo(cx0, cy0 + ch);
          paint.lineTo(cx0 + cw, cy0 + ch);
          paint.lineTo(cx0 + cw, seamY);
          for (let i = JAG.length - 1; i >= 0; i--) {
            const px = cx0 + (i / (JAG.length - 1)) * cw;
            paint.lineTo(px, seamY + JAG[i]!);
          }
        }
        paint.closePath();
      };

      paint.save();
      paint.shadowColor = palette.ink;
      paint.shadowBlur = 14;
      paint.shadowOffsetY = 6;
      trace();
      paint.fillStyle = palette.manilaDeep;
      paint.fill();
      paint.restore();

      trace();
      paint.clip();

      paint.fillStyle = palette.manilaDeep;
      paint.fillRect(cx0, cy0, cw, ch);
      paperGrain(paint, w, h, entry.number * 13, 0.2);

      // Authentic Ops 65f circular CIA emblem + FIELD REPORT header
      paint.strokeStyle = palette.ink;
      paint.lineWidth = 1.4;
      paint.beginPath();
      paint.arc(cx0 + 38, cy0 + 36, 22, 0, Math.PI * 2);
      paint.stroke();
      paint.beginPath();
      paint.arc(cx0 + 38, cy0 + 36, 15, 0, Math.PI * 2);
      paint.stroke();
      paint.fillStyle = palette.ink;
      paint.font = `800 8px ${palette.font.display}`;
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillText("CIA", cx0 + 38, cy0 + 37);

      paint.textAlign = "left";
      paint.textBaseline = "top";
      paint.font = `800 18px ${palette.font.display}`;
      spaced(paint, 1.2);
      paint.fillText("FIELD REPORT", cx0 + 72, cy0 + 18);
      paint.font = `700 11px ${palette.font.typewriter}`;
      spaced(paint, 0.5);
      paint.fillText(`${reportPair.month}, 1962`, cx0 + 72, cy0 + 40);

      roundedRect(paint, cx0 + cw - 66, cy0 + 14, 52, 18, 2);
      paint.fillStyle = palette.margin;
      paint.fill();
      paint.fillStyle = palette.ink;
      paint.font = `700 9.5px ${palette.font.typewriter}`;
      paint.textAlign = "center";
      paint.fillText(`Ops ${entry.number}f`, cx0 + cw - 40, cy0 + 18);

      paint.beginPath();
      paint.moveTo(cx0 + 14, cy0 + 64);
      paint.lineTo(cx0 + cw - 14, cy0 + 64);
      paint.stroke();

      paint.textAlign = "left";
      paint.fillStyle = palette.ink;
      paint.font = `500 11px ${palette.font.typewriter}`;
      const lines = wrapLines(paint, entry.flavor, cw - 30);
      lines.forEach((line, idx) => {
        if (line) paint.fillText(line, cx0 + 16, cy0 + 74 + idx * 14.5);
      });

      paint.restore();
    };

    drawHalf("top");
    drawHalf("bottom");

    // Pale fibrous tear edge highlight along the bottom of the upper half
    paint.save();
    paint.translate(w / 2, seamY - sep);
    paint.rotate(-rot);
    paint.translate(-w / 2, -seamY);
    paint.strokeStyle = palette.margin;
    paint.lineWidth = 2;
    paint.beginPath();
    for (let i = 0; i < JAG.length; i++) {
      const px = cx0 + (i / (JAG.length - 1)) * cw;
      if (i === 0) paint.moveTo(px, seamY + JAG[i]!);
      else paint.lineTo(px, seamY + JAG[i]!);
    }
    paint.stroke();
    paint.restore();

    paint.restore();
  });

  const activeFork = $derived(MORAL_FORKS.find((f) => f.id === activeForkId) ?? MORAL_FORKS[0]!);
  const outcomeDebrief = $derived(
    forkCommitted
      ? debriefEntry(forkCommitted === "A" ? activeFork.optionA.outcomeDebrief : activeFork.optionB.outcomeDebrief)
      : null,
  );
</script>

<DeskSurface {palette}>
  <div
    class="story-desk"
    data-stage-pose={JSON.stringify(pose)}
    {@attach feedback("DebriefStoryStage", () => ({
      mode,
      debriefNumber,
      spoilerMask,
      activeReportPair,
      filedSide,
      activeForkId,
      forkCommitted,
    }))}
  >
    {#if mode === "debrief"}
      <!-- Punched 3-Hole Newsprint Debrief Book N4245.4 Spread -->
      <PaperSheet {palette} stock="manila" tilt={-0.25} seed={debriefNumber * 7}>
        <div class="debrief-book">
          <div class="binder-holes" aria-hidden="true">
            <span></span>
            <span></span>
            <span></span>
          </div>

          <div class="book-body">
            <header class="book-header">
              <span>DEBRIEF BOOK · NO. N4245.4</span>
              <span class="secret-spaced">S-E-C-R-E-T</span>
              <span>ENTRY {debriefIdx + 1} / {ALL_DEBRIEF_NUMBERS.length}</span>
            </header>

            <div class="book-columns">
              <aside class="index-col">
                <span class="col-kicker">ADJACENT ENTRIES · {spoilerMask ? "SPOILERS MASKED" : "OPEN ARCHIVE"}</span>
                <div class="neighbor-list">
                  {#each adjacentEntries as num (num)}
                    {@const isCurrent = num === debriefNumber}
                    {@const entry = debriefEntry(num)}
                    <button
                      type="button"
                      class="neighbor-item"
                      aria-pressed={isCurrent}
                      onclick={() => {
                        debriefNumber = num;
                        soundscape.playFoley("paper-slide");
                      }}
                    >
                      <strong>{num}</strong>
                      {#if isCurrent || !spoilerMask}
                        <span class="neighbor-snippet">{firstSentence(entry.flavor || entry.rules)}</span>
                      {:else}
                        <span class="censor-bar" aria-label={`Entry ${num} masked to prevent spoilers`}>████████████████████</span>
                      {/if}
                    </button>
                  {/each}
                </div>
                <div class="book-nav">
                  <button type="button" class="nav-btn" onclick={() => stepDebrief(-1)}>← Prev Entry</button>
                  <button type="button" class="nav-btn" onclick={() => stepDebrief(1)}>Next Entry →</button>
                </div>
              </aside>

              <article class="entry-col">
                <div class="entry-title-bar">
                  <strong class="entry-num">{activeDebrief.number}</strong>
                  {#if highlightMeta}
                    <span class="act-chip">{highlightMeta.act} · {highlightMeta.month}</span>
                  {/if}
                </div>

                {#if activeDebrief.flavor}
                  <div class="debrief-paragraphs">
                    {#each paragraphs(activeDebrief.flavor) as para, idx (idx)}
                      <p class="debrief-flavor">{para}</p>
                    {/each}
                  </div>
                {/if}
                {#if activeDebrief.rules}
                  <p class="debrief-rules"><RulesCopy text={activeDebrief.rules} /></p>
                {/if}

                <footer class="entry-foot">
                  <div class="edge-jumps">
                    {#each uniqueEdges as edge (edge.targetId)}
                      <button type="button" class="jump-btn" onclick={() => jumpEdge(edge.targetId, edge.label)}>
                        → {edge.label}
                      </button>
                    {/each}
                  </div>

                  {#if highlightMeta?.scanPath}
                    <ScanPeek
                      {palette}
                      title={`Debrief Entry ${activeDebrief.number}`}
                      code={`D${activeDebrief.number}`}
                      scanPath={highlightMeta.scanPath}
                      caption={`Original punched Debrief Book N4245.4 page containing entry ${activeDebrief.number}.`}
                      bind:open={scanOpen}
                    />
                  {/if}
                </footer>
              </article>
            </div>
          </div>
        </div>
      </PaperSheet>
    {:else if mode === "reports"}
      <!-- Side-by-Side Printed CIA Field Reports with Physical Folder Tuck & Jagged Canvas Paper Tear -->
      <div class="reports-stage">
        <div class="folder-tabs" role="tablist" aria-label="Select Field Report pair">
          {#each FIELD_REPORT_PAIRS as pair (pair.id)}
            <button
              type="button"
              role="tab"
              class="manila-tab"
              aria-selected={activeReportPair === pair.id}
              onclick={() => selectReportPair(pair.id)}
            >
              {pair.month} · Ops {pair.opsA} / {pair.opsB}
            </button>
          {/each}
          {#if filedSide}
            <button type="button" class="manila-tab restore" onclick={resetReports}>Restore Both Reports</button>
          {/if}
        </div>

        <div class="report-duel">
          {#each ([{ side: "A" as const, entry: opsA, subtitle: reportPair.titleA }, { side: "B" as const, entry: opsB, subtitle: reportPair.titleB }]) as item (item.side)}
            {@const isFiled = filedSide === item.side}
            {@const isRipped = filedSide !== null && filedSide !== item.side}

            {#if isRipped}
              <div class="ripped-well">
                <canvas
                  bind:this={ripCanvasEl}
                  class="ripped-canvas"
                  aria-label={`Operations ${item.entry.number} physically ripped in half across the desk`}
                ></canvas>
                <span class="ripped-caption">OPS {item.entry.number} · RIPPED IN HALF & DESTROYED</span>
              </div>
            {:else}
              <div
                class="report-envelope"
                style:transform={isFiled ? `translateY(${pose.fileSlide * 10}px) scale(${1 - pose.fileSlide * 0.02})` : undefined}
              >
                <PaperSheet
                  {palette}
                  stock={isFiled ? "manila" : "manila-deep"}
                  tilt={item.side === "A" ? -0.75 : 0.75}
                  seed={item.entry.number * 13}
                >
                  <article class="field-report-card">
                    <header class="fr-header">
                      <div class="cia-crest" aria-hidden="true">
                        <span>CIA</span>
                      </div>
                      <div class="fr-titles">
                        <strong>FIELD REPORT</strong>
                        <span>{reportPair.month}, 1962</span>
                      </div>
                      <span class="ops-code-pill">Ops {item.entry.number}f</span>
                    </header>

                    <div class="fr-body">
                      {#each paragraphs(item.entry.flavor) as para, idx (idx)}
                        <p class="ops-copy"><RulesCopy text={para} /></p>
                      {/each}
                    </div>

                    <footer class="fr-foot">
                      {#if isFiled}
                        <div class="filed-stamp">FILED · INTELLIGENCE FOLDER</div>
                      {:else}
                        <span class="fr-option-note">{item.subtitle}</span>
                        <button type="button" class="commit-btn" onclick={() => commitReport(item.side)}>
                          File Ops {item.entry.number} & Rip the Other
                        </button>
                      {/if}
                    </footer>
                  </article>
                </PaperSheet>
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {:else}
      <!-- Synced Table Moral Forks (November Great Schism & December Syringe Standoff) -->
      <div class="fork-stage">
        <div class="folder-tabs" role="tablist" aria-label="Select campaign moral fork">
          {#each MORAL_FORKS as fork (fork.id)}
            <button
              type="button"
              role="tab"
              class="manila-tab"
              aria-selected={activeForkId === fork.id}
              onclick={() => {
                activeForkId = fork.id;
                forkCommitted = null;
                soundscape.playFoley("paper-slide");
              }}
            >
              {fork.badge}
            </button>
          {/each}
        </div>

        <div class="fork-grid">
          <PaperSheet {palette} stock="manila-deep" tilt={-0.3} seed={activeForkId === "schism" ? 76 : 181}>
            <article class="fork-scene">
              <header class="fork-head">
                <img class="fork-portrait" src={activeFork.portraitUrl} alt={activeFork.title} />
                <div>
                  <span class="col-kicker">{activeFork.badge}</span>
                  <h3>{activeFork.title}</h3>
                </div>
              </header>

              <div class="fork-prose">
                {#each paragraphs(activeFork.prompt) as para, idx (idx)}
                  <p class="fork-quote">{para}</p>
                {/each}
              </div>

              {#if outcomeDebrief}
                <div class="outcome-box">
                  <span class="col-kicker">RESOLVED · DEBRIEF {outcomeDebrief.number}</span>
                  {#if outcomeDebrief.flavor}
                    <p class="outcome-flavor">{outcomeDebrief.flavor.replace(/\n+/g, " ")}</p>
                  {/if}
                  {#if outcomeDebrief.rules}
                    <p class="outcome-rules"><RulesCopy text={outcomeDebrief.rules.replace(/\n+/g, " ")} /></p>
                  {/if}
                </div>
              {/if}
            </article>
          </PaperSheet>

          <PaperSheet {palette} stock="manila" tilt={0.35} seed={242}>
            <section class="consensus-panel" aria-label="Synced multi-seat moral consensus vote">
              <TableConsensusGate
                {palette}
                mode="choice"
                bind:choiceVotes={seatVotes}
                optionA={{ tag: activeFork.optionA.tag, label: activeFork.optionA.label }}
                optionB={{ tag: activeFork.optionB.tag, label: activeFork.optionB.label }}
                committedChoice={forkCommitted}
                onCommitChoice={(choice) => {
                  forkCommitted = choice;
                  soundscape.playFoley("stamp-thump");
                }}
              />
            </section>
          </PaperSheet>
        </div>
      </div>
    {/if}
  </div>
</DeskSurface>

<style>
  .story-desk {
    display: grid;
    gap: 0.65rem;
  }

  /* Punched 3-hole newsprint Debrief Book N4245.4 */
  .debrief-book {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr);
    min-height: 21.8rem;
    color: var(--ink-paper);
  }

  .binder-holes {
    display: flex;
    flex-direction: column;
    justify-content: space-around;
    align-items: center;
    padding: 1.5rem 0;
    border-right: 1px dashed var(--border-paper);
  }

  .binder-holes span {
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 50%;
    background: var(--surface-desk);
    border: 1.2px solid var(--border-paper);
    box-shadow: inset 0 1px 2px var(--ink-paper);
  }

  .book-body {
    padding: 0.52rem 0.88rem;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.44rem;
  }

  .book-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 0.3rem;
    border-bottom: 1.5px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .secret-spaced {
    letter-spacing: 0.24em;
    color: var(--ink-paper);
  }

  .book-columns {
    display: grid;
    grid-template-columns: 0.74fr 1.42fr;
    gap: 1.05rem;
    align-items: start;
  }

  .index-col {
    display: grid;
    gap: 0.42rem;
    padding-right: 0.8rem;
    border-right: 1px solid var(--border-paper);
  }

  .col-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .neighbor-list {
    display: grid;
    gap: 0.28rem;
  }

  .neighbor-item {
    padding: 0.28rem 0.42rem;
    border: 1.2px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 62%, transparent);
    color: var(--ink-paper);
    display: grid;
    grid-template-columns: 2.2rem minmax(0, 1fr);
    gap: 0.34rem;
    align-items: center;
    text-align: left;
    cursor: pointer;
  }

  .neighbor-item[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: var(--signal-attention);
  }

  .neighbor-item strong {
    font-family: var(--font-display);
    font-size: 0.9rem;
    font-weight: 800;
  }

  .neighbor-snippet {
    font-family: var(--font-typewriter);
    font-size: 0.63rem;
    line-height: 1.24;
  }

  .censor-bar {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    color: var(--ink-paper);
    background: var(--ink-paper);
    padding: 0.04rem 0.18rem;
  }

  .book-nav {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.35rem;
  }

  .nav-btn {
    padding: 0.26rem 0.44rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    cursor: pointer;
  }

  .entry-col {
    display: grid;
    gap: 0.36rem;
  }

  .entry-title-bar {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 2px solid var(--ink-paper);
    padding-bottom: 0.14rem;
  }

  .entry-num {
    font-family: var(--font-display);
    font-size: 1.55rem;
    font-weight: 800;
    line-height: 1;
  }

  .act-chip {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .debrief-paragraphs {
    display: grid;
    gap: 0.22rem;
  }

  .debrief-flavor {
    margin: 0;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 0.7rem;
    line-height: 1.26;
  }

  .debrief-rules {
    margin: 0;
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .entry-foot {
    padding-top: 0.4rem;
    border-top: 1px dashed var(--border-paper);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.42rem;
  }

  .edge-jumps {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .jump-btn {
    padding: 0.22rem 0.5rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    cursor: pointer;
  }

  /* Manila folder index tabs (replacing floating dark chrome strip) */
  .reports-stage,
  .fork-stage {
    display: grid;
    gap: 0.72rem;
  }

  .folder-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.32rem;
    align-items: flex-end;
  }

  .manila-tab {
    padding: 0.28rem 0.68rem;
    border: 1.4px solid var(--border-paper);
    border-bottom: 2px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-manila-deep) 88%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .manila-tab[aria-selected="true"] {
    background: var(--surface-manila);
    border-color: var(--ink-paper);
    border-bottom-color: var(--signal-espionage-deep);
  }

  .manila-tab.restore {
    margin-left: auto;
    background: var(--surface-map-margin);
  }

  .report-duel,
  .fork-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.05rem;
    align-items: start;
  }

  .report-envelope {
    display: grid;
  }

  /* Authentic CIA Field Report printed card matching scan Ops 65f */
  .field-report-card {
    padding: 0.74rem 0.9rem;
    display: grid;
    gap: 0.52rem;
    color: var(--ink-paper);
  }

  .fr-header {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.55rem;
    align-items: center;
    padding-bottom: 0.4rem;
    border-bottom: 1.6px solid var(--ink-paper);
  }

  .cia-crest {
    width: 2.35rem;
    height: 2.35rem;
    border-radius: 50%;
    border: 1.8px solid var(--ink-paper);
    outline: 1px solid var(--ink-paper);
    outline-offset: -4px;
    display: grid;
    place-items: center;
    font-family: var(--font-display);
    font-size: 0.62rem;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .fr-titles {
    display: grid;
    gap: 0.04rem;
  }

  .fr-titles strong {
    font-family: var(--font-display);
    font-size: 1.08rem;
    font-weight: 800;
    letter-spacing: 0.05em;
  }

  .fr-titles span {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .ops-code-pill {
    padding: 0.1rem 0.4rem;
    background: var(--surface-map-margin);
    border: 1px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
  }

  .fr-body {
    display: grid;
    gap: 0.42rem;
  }

  .ops-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    line-height: 1.42;
  }

  .fr-foot {
    padding-top: 0.38rem;
    border-top: 1px dashed var(--border-paper);
    display: grid;
    gap: 0.34rem;
  }

  .fr-option-note {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .commit-btn {
    padding: 0.38rem 0.64rem;
    border: 1.6px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .filed-stamp {
    padding: 0.3rem 0.5rem;
    border: 2px solid var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-align: center;
  }

  .ripped-well {
    display: grid;
    gap: 0.26rem;
    justify-items: center;
  }

  .ripped-canvas {
    display: block;
    width: 100%;
    max-width: 28rem;
    height: auto;
    background: transparent;
  }

  .ripped-caption {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--signal-espionage);
  }

  /* Moral Forks */
  .fork-scene,
  .consensus-panel {
    padding: 0.7rem 0.88rem;
    display: grid;
    gap: 0.44rem;
    color: var(--ink-paper);
  }

  .fork-head {
    display: flex;
    gap: 0.64rem;
    align-items: center;
  }

  .fork-portrait {
    width: 3.7rem;
    height: 4.4rem;
    object-fit: cover;
    border: 2px solid var(--surface-map-margin);
    outline: 1.5px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    flex-shrink: 0;
  }

  h3 {
    margin: 0.1rem 0 0;
    font-family: var(--font-display);
    font-size: 1.08rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .fork-prose {
    display: grid;
    gap: 0.28rem;
  }

  .fork-quote {
    margin: 0;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 0.74rem;
    line-height: 1.34;
  }

  .outcome-box {
    padding: 0.42rem 0.56rem;
    border-left: 3px solid var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--surface-map-margin) 76%, transparent);
    display: grid;
    gap: 0.24rem;
  }

  .outcome-flavor {
    margin: 0;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 0.7rem;
    line-height: 1.3;
  }

  .outcome-rules {
    margin: 0;
    font-size: 0.74rem;
    font-weight: 700;
    line-height: 1.28;
  }
</style>
