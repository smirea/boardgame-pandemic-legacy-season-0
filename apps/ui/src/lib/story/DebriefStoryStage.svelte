<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paperGrain, roundedRect, spaced } from "#lib/board/paint.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import { paintNagraPlate } from "#lib/surfaces/materials.ts";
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
    STORY_THEATER_SCENES,
    type StoryMode,
  } from "./storyData.ts";

  let {
    palette,
    mode = $bindable<StoryMode>("theater"),
    debriefNumber = $bindable(123),
    spoilerMask = true,
  }: {
    palette: Palette;
    mode?: StoryMode;
    debriefNumber?: number;
    spoilerMask?: boolean;
  } = $props();

  // Story Theater state
  let activeSceneIdx = $state(0);
  let activeBeatIdx = $state(0);
  let nagraCanvasEl = $state<HTMLCanvasElement | null>(null);
  let reelAngle = $state(0.35);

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
  stage.add("story", { fileSlide: 0, ripSplit: 0, enter: 1 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(() => {
    detachRaf();
    if (soundscape.auditioningCast) soundscape.stopVoice();
  });

  const pose = $derived(stage.poses.story ?? { fileSlide: 0, ripSplit: 0, enter: 1 });
  const JAG = Array.from({ length: 19 }, (_, i) => Math.sin(i * 2.3 + 0.5) * 6.5 + Math.cos(i * 4.1) * 3);

  const activeScene = $derived(STORY_THEATER_SCENES[activeSceneIdx] ?? STORY_THEATER_SCENES[0]!);
  const activeBeat = $derived(activeScene.beats[activeBeatIdx] ?? activeScene.beats[0]!);
  const isPlayingActiveBeat = $derived(soundscape.auditioningBeatId === activeBeat.voiceBeatId);

  // Drive shared canvas-painted Nagra III tape plate for Narrator scenes; completely cancels RAF when unfocused, hidden, or under reduced motion.
  $effect(() => {
    if (mode !== "theater" || activeBeat.speaker !== "narrator" || !isPlayingActiveBeat || prefersReducedMotion()) {
      return;
    }
    let raf = 0;
    let last = performance.now();

    const isInactive = () =>
      document.hidden || !document.hasFocus() || document.documentElement.hasAttribute("data-window-inactive");

    const stopLoop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const tick = (now: number) => {
      if (isInactive()) {
        raf = 0;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      reelAngle = (reelAngle + dt * 2.4) % (Math.PI * 2);
      last = now;
      raf = requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (isInactive()) {
        stopLoop();
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const observer = new MutationObserver(syncLoop);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-window-inactive"] });
    window.addEventListener("focus", syncLoop);
    window.addEventListener("blur", stopLoop);
    document.addEventListener("visibilitychange", syncLoop);
    syncLoop();

    return () => {
      stopLoop();
      observer.disconnect();
      window.removeEventListener("focus", syncLoop);
      window.removeEventListener("blur", stopLoop);
      document.removeEventListener("visibilitychange", syncLoop);
    };
  });

  $effect(() => {
    const el = nagraCanvasEl;
    if (!el || mode !== "theater" || activeBeat.speaker !== "narrator") return;
    const plate = paintNagraPlate(palette, reelAngle, isPlayingActiveBeat ? Math.max(0.28, soundscape.meterLevel) : 0.12);
    el.width = plate.width;
    el.height = plate.height;
    el.getContext("2d")?.drawImage(plate, 0, 0);
  });

  function triggerTheaterEntrance() {
    if (stage.poses.story) stage.poses.story.enter = 0;
    stage.play({
      name: `Stage theater beat ${activeBeat.title}`,
      steps: [{ move: "story", to: { enter: 1 }, ms: 320, ease: "glide" }],
    });
  }

  function selectScene(idx: number) {
    if (soundscape.auditioningCast) soundscape.stopVoice();
    activeSceneIdx = idx;
    activeBeatIdx = 0;
    soundscape.playFoley("paper-slide");
    triggerTheaterEntrance();
  }

  function stepTheaterBeat(delta: -1 | 1) {
    if (soundscape.auditioningCast) soundscape.stopVoice();
    const nextBeat = activeBeatIdx + delta;
    if (nextBeat >= 0 && nextBeat < activeScene.beats.length) {
      activeBeatIdx = nextBeat;
    } else if (delta > 0) {
      activeSceneIdx = (activeSceneIdx + 1) % STORY_THEATER_SCENES.length;
      activeBeatIdx = 0;
    } else {
      activeSceneIdx = (activeSceneIdx - 1 + STORY_THEATER_SCENES.length) % STORY_THEATER_SCENES.length;
      activeBeatIdx = Math.max(0, STORY_THEATER_SCENES[activeSceneIdx]!.beats.length - 1);
    }
    soundscape.playFoley("paper-slide");
    triggerTheaterEntrance();
  }

  function toggleVoicePlayback() {
    if (isPlayingActiveBeat) {
      soundscape.stopVoice();
      return;
    }
    soundscape.playBeatVoice(activeBeat.speaker, activeBeat.voiceBeatId);
  }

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
      paint.fillText(`Ops ${entry.number}`, cx0 + cw - 40, cy0 + 18);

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

<DeskSurface {palette} padded={false}>
  <div
    class="story-desk"
    data-stage-pose={JSON.stringify(pose)}
    {@attach feedback("DebriefStoryStage", () => ({
      mode,
      activeScene: activeScene.id,
      activeBeat: activeBeat.id,
      voicePlaying: isPlayingActiveBeat,
      debriefNumber,
      spoilerMask,
      activeReportPair,
      filedSide,
      activeForkId,
      forkCommitted,
    }))}
  >
    {#if mode === "theater"}
      <!-- 1962 TABLETOP STORY THEATER: Transparent Cutouts + Real paintNagraPlate + Speaker-Authentic PaperSheet Dossiers Directly on Walnut Wood -->
      <div class="theater-wrap">
        <div class="folder-tabs" role="tablist" aria-label="Campaign Story Theater Chapters">
          {#each STORY_THEATER_SCENES as scene, idx (scene.id)}
            <button
              type="button"
              role="tab"
              class="manila-tab"
              aria-selected={activeSceneIdx === idx}
              onclick={() => selectScene(idx)}
            >
              {scene.tabLabel}
            </button>
          {/each}
          <span class="desk-location-slip">{activeScene.location}</span>
        </div>

        <section class="tabletop-stage" aria-label="1962 Espionage Story Theater">
          <!-- Open-desk Actor Stage directly over the sunlit walnut DeskSurface (ZERO dark web-player box!) -->
          <div class="actors-open-desk">
            {#if activeBeat.speaker === "narrator"}
              <div
                class="nagra-hardware"
                style:transform={`translateY(${(1 - pose.enter) * 14}px) rotate(-0.8deg)`}
                style:opacity={0.35 + pose.enter * 0.65}
              >
                <canvas
                  bind:this={nagraCanvasEl}
                  class="nagra-canvas"
                  aria-label="Nagra III 1962 field tape recorder playing Debrief Book N4245.4"
                ></canvas>
              </div>
            {:else}
              {#if activeBeat.partnerCutoutUrl && activeBeat.partnerSide}
                <img
                  class="actor-cutout partner"
                  class:left={activeBeat.partnerSide === "left"}
                  class:right={activeBeat.partnerSide === "right"}
                  src={activeBeat.partnerCutoutUrl}
                  alt={activeBeat.partnerName ?? "Supporting character"}
                />
              {/if}

              {#if activeBeat.cutoutUrl}
                <img
                  class="actor-cutout speaker"
                  class:left={activeBeat.side === "left"}
                  class:right={activeBeat.side === "right"}
                  class:speaking={isPlayingActiveBeat}
                  src={activeBeat.cutoutUrl}
                  alt={activeBeat.speakerName}
                  style:transform={`translateX(${(1 - pose.enter) * (activeBeat.side === "left" ? -34 : 34)}px)`}
                  style:opacity={0.25 + pose.enter * 0.75}
                />
              {/if}
            {/if}
          </div>

          <!-- Speaker-Authentic Physical PaperSheet Transcript & Voice Dossier resting on walnut wood -->
          <div class="transcript-mount">
            <PaperSheet
              {palette}
              stock={activeBeat.speaker === "morris" ? "manila-deep" : activeBeat.speaker === "narrator" ? "security" : "manila"}
              coffeeRing={activeBeat.speaker === "coop"}
              crease={activeBeat.speaker === "sabik"}
              tilt={activeBeat.speaker === "sabik" ? -0.45 : activeBeat.speaker === "morris" ? 0 : 0.25}
              seed={activeSceneIdx * 23 + activeBeatIdx * 11 + 7}
              elevated
            >
              <article class="transcript-sheet" data-speaker={activeBeat.speaker}>
                {#if activeBeat.speaker === "morris"}
                  <div class="morris-rule" aria-hidden="true"></div>
                {/if}

                <header class="transcript-head">
                  <div class="speaker-identity">
                    <strong class="speaker-name">{activeBeat.speakerName}</strong>
                    <span class="speaker-role">{activeBeat.speakerRole}</span>
                  </div>
                  <div class="beat-meta">
                    <span>{activeBeat.month}</span>
                    {#if activeScene.beats.length > 1}
                      <span class="beat-index">BEAT {activeBeatIdx + 1} / {activeScene.beats.length}</span>
                    {/if}
                  </div>
                </header>

                <p class="dialogue-line" class:dead-drop={activeBeat.speaker === "sabik"}>“{activeBeat.line}”</p>

                <footer class="transcript-controls">
                  <div class="voice-cluster">
                    <button
                      type="button"
                      class="voice-btn"
                      aria-pressed={isPlayingActiveBeat}
                      onclick={toggleVoicePlayback}
                    >
                      {isPlayingActiveBeat ? "■ Stop Tape" : "▶ Play Voice"}
                    </button>
                    <div class="vu-bars" aria-hidden="true">
                      {#each ([0.25, 0.45, 0.65, 0.85, 1] as const) as threshold, idx (idx)}
                        <span
                          class="vu-seg"
                          data-hot={isPlayingActiveBeat && soundscape.meterLevel >= threshold * 0.45}
                        ></span>
                      {/each}
                    </div>
                  </div>

                  <div class="step-cluster">
                    {#if activeBeat.jumpToFork}
                      <button
                        type="button"
                        class="fork-jump-btn"
                        onclick={() => {
                          if (soundscape.auditioningCast) soundscape.stopVoice();
                          activeForkId = activeBeat.jumpToFork!;
                          mode = "forks";
                          soundscape.playFoley("stamp-thump");
                        }}
                      >
                        Convene Table Moral Fork →
                      </button>
                    {/if}
                    <button type="button" class="step-btn" onclick={() => stepTheaterBeat(-1)}>← Prev</button>
                    <button type="button" class="step-btn primary" onclick={() => stepTheaterBeat(1)}>Next →</button>
                  </div>
                </footer>
              </article>
            </PaperSheet>
          </div>
        </section>
      </div>
    {:else if mode === "debrief"}
      <!-- Punched 3-Hole Newsprint Debrief Book N4245.4 Spread sized to fit cleanly inside 1280x720 -->
      <div class="debrief-wrap">
        <PaperSheet {palette} stock="manila" tilt={-0.2} seed={debriefNumber * 7}>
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
                <span>ENTRY {activeDebrief.number}</span>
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
                          <span class="censor-bar" aria-label={`Entry ${num} masked to prevent spoilers`}>██████████████</span>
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
                    <div class="debrief-paragraphs" class:two-col={activeDebrief.flavor.length > 520}>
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
      </div>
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
                      <span class="ops-code-pill">Ops {item.entry.number}</span>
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
      <!-- Synced Table Moral Forks with Unboxed Elevated Character-Portrait Voting -->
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
    padding: 0.48rem 1.25rem;
  }

  /* ============================================================== */
  /* 1962 TABLETOP STORY THEATER — OPEN WALNUT DESK + PAPERSHEET    */
  /* ============================================================== */
  .theater-wrap {
    max-width: 50rem;
    width: 100%;
    margin-inline: auto;
    display: grid;
    gap: 0.72rem;
  }

  .desk-location-slip {
    margin-left: auto;
    padding: 0.22rem 0.54rem;
    background: var(--surface-manila-deep);
    border: 1.2px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    white-space: nowrap;
    box-shadow: var(--shadow-slip);
  }

  .tabletop-stage {
    position: relative;
    margin-top: 0.85rem;
    display: grid;
    grid-template-rows: 14.4rem auto;
    align-items: end;
    overflow: visible;
  }

  .actors-open-desk {
    position: relative;
    height: 14.4rem;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: visible;
    pointer-events: none;
  }

  .actor-cutout {
    position: absolute;
    bottom: -1.1rem;
    height: 15.2rem;
    width: auto;
    max-width: 44%;
    object-fit: contain;
    pointer-events: none;
    transition: filter var(--duration-fast) var(--ease-mechanical);
  }

  .actor-cutout.left {
    left: 6%;
  }

  .actor-cutout.right {
    right: 6%;
  }

  .actor-cutout.speaker {
    z-index: 1;
    filter: drop-shadow(0 14px 20px color-mix(in srgb, var(--surface-desk) 90%, transparent));
  }

  .actor-cutout.speaker.speaking {
    filter: drop-shadow(0 0 16px color-mix(in srgb, var(--signal-attention) 42%, transparent))
      drop-shadow(0 14px 20px color-mix(in srgb, var(--surface-desk) 90%, transparent));
  }

  .actor-cutout.partner {
    height: 14.5rem;
    opacity: 0.45;
    filter: brightness(0.65) saturate(0.55) drop-shadow(0 10px 16px var(--surface-desk));
  }

  .nagra-hardware {
    align-self: center;
    padding: 0.32rem;
    background: var(--surface-desk-wood);
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-document);
  }

  .nagra-canvas {
    display: block;
    width: 17.6rem;
    height: auto;
  }

  .transcript-mount {
    position: relative;
    z-index: 1;
  }

  .transcript-sheet {
    padding: 0.88rem 1.2rem 0.92rem;
    display: grid;
    gap: 0.54rem;
    color: var(--ink-paper);
  }

  .morris-rule {
    height: 2.5px;
    background: var(--signal-espionage-deep);
    margin-bottom: -0.15rem;
  }

  .transcript-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.8rem;
    padding-bottom: 0.34rem;
    border-bottom: 1.4px solid var(--border-paper);
  }

  .speaker-identity {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.65rem;
  }

  .speaker-name {
    font-family: var(--font-display);
    font-size: 1.35rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .speaker-role {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .beat-meta {
    display: flex;
    align-items: center;
    gap: 0.52rem;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .beat-index {
    padding: 0.1rem 0.42rem;
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
  }

  .dialogue-line {
    margin: 0;
    font-family: var(--font-ui);
    font-size: 1.04rem;
    font-weight: 500;
    line-height: 1.46;
    color: var(--ink-paper);
  }

  .dialogue-line.dead-drop {
    font-family: var(--font-typewriter);
    font-style: italic;
  }

  .transcript-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.65rem;
    padding-top: 0.36rem;
    border-top: 1px dashed var(--border-paper);
  }

  .voice-cluster,
  .step-cluster {
    display: flex;
    align-items: center;
    gap: 0.48rem;
  }

  .voice-btn {
    padding: 0.34rem 0.82rem;
    border: 1.6px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .voice-btn[aria-pressed="true"] {
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .vu-bars {
    display: flex;
    align-items: flex-end;
    gap: 0.2rem;
    height: 1.2rem;
  }

  .vu-seg {
    width: 0.3rem;
    height: 0.42rem;
    background: color-mix(in srgb, var(--ink-paper) 25%, transparent);
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  .vu-seg:nth-child(2) {
    height: 0.62rem;
  }
  .vu-seg:nth-child(3) {
    height: 0.84rem;
  }
  .vu-seg:nth-child(4) {
    height: 1.04rem;
  }
  .vu-seg:nth-child(5) {
    height: 1.2rem;
  }

  .vu-seg[data-hot="true"] {
    background: var(--signal-espionage-deep);
  }

  .step-btn,
  .fork-jump-btn {
    padding: 0.32rem 0.7rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .step-btn.primary {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .fork-jump-btn {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  /* ============================================================== */
  /* PUNCHED 3-HOLE NEWSPRINT DEBRIEF BOOK N4245.4                  */
  /* ============================================================== */
  .debrief-wrap {
    max-width: 55rem;
    width: 100%;
    margin-inline: auto;
  }

  .debrief-book {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr);
    color: var(--ink-paper);
  }

  .binder-holes {
    display: flex;
    flex-direction: column;
    justify-content: space-around;
    align-items: center;
    padding: 1.2rem 0;
    border-right: 1px dashed var(--border-paper);
  }

  .binder-holes span {
    width: 0.85rem;
    height: 0.85rem;
    border-radius: 50%;
    background: var(--surface-desk);
    border: 1.2px solid var(--border-paper);
    box-shadow: inset 0 1px 2px var(--ink-paper);
  }

  .book-body {
    padding: 0.36rem 0.72rem 0.42rem;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.24rem;
  }

  .book-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 0.24rem;
    border-bottom: 1.5px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .secret-spaced {
    letter-spacing: 0.24em;
    color: var(--ink-paper);
  }

  .book-columns {
    display: grid;
    grid-template-columns: 10.6rem minmax(0, 1fr);
    gap: 0.62rem;
    align-items: start;
  }

  .index-col {
    display: grid;
    gap: 0.3rem;
    padding-right: 0.62rem;
    border-right: 1px solid var(--border-paper);
  }

  .col-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .neighbor-list {
    display: grid;
    gap: 0.24rem;
  }

  .neighbor-item {
    padding: 0.24rem 0.4rem;
    border: 1.2px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 65%, transparent);
    color: var(--ink-paper);
    display: grid;
    grid-template-columns: 2.3rem minmax(0, 1fr);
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
    font-size: 0.94rem;
    font-weight: 800;
  }

  .neighbor-snippet {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    line-height: 1.22;
  }

  .censor-bar {
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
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
    font-size: 0.78rem;
    font-weight: 800;
    cursor: pointer;
  }

  .entry-col {
    display: grid;
    gap: 0.22rem;
  }

  .entry-title-bar {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 2px solid var(--ink-paper);
    padding-bottom: 0.1rem;
  }

  .entry-num {
    font-family: var(--font-display);
    font-size: 1.42rem;
    font-weight: 800;
    line-height: 1;
  }

  .act-chip {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .debrief-paragraphs {
    display: grid;
    gap: 0.24rem;
  }

  .debrief-paragraphs.two-col {
    display: block;
    columns: 2;
    column-gap: 1.05rem;
    column-rule: 1px solid color-mix(in srgb, var(--border-paper) 65%, transparent);
  }

  .debrief-paragraphs.two-col .debrief-flavor + .debrief-flavor {
    margin-top: 0.26rem;
  }

  .debrief-flavor {
    margin: 0;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 0.84rem;
    line-height: 1.24;
  }

  .debrief-rules {
    margin: 0;
    font-size: 0.84rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .entry-foot {
    padding-top: 0.28rem;
    border-top: 1px dashed var(--border-paper);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.36rem;
  }

  .edge-jumps {
    display: flex;
    flex-wrap: wrap;
    gap: 0.32rem;
  }

  .jump-btn {
    padding: 0.24rem 0.52rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    cursor: pointer;
  }

  /* ============================================================== */
  /* FIELD REPORTS & MORAL FORKS                                    */
  /* ============================================================== */
  .reports-stage {
    max-width: 62rem;
    width: 100%;
    margin-inline: auto;
    display: grid;
    gap: 0.72rem;
  }

  .fork-stage {
    max-width: 65rem;
    width: 100%;
    margin-inline: auto;
    display: grid;
    gap: 0.72rem;
  }

  .folder-tabs {
    display: flex;
    flex-wrap: nowrap;
    gap: 0.34rem;
    align-items: center;
  }

  .manila-tab {
    padding: 0.3rem 0.64rem;
    border: 1.4px solid var(--border-paper);
    border-bottom: 2px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-manila-deep) 88%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    white-space: nowrap;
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
    gap: 1.2rem;
    align-items: start;
  }

  .report-envelope {
    display: grid;
  }

  .field-report-card {
    padding: 0.84rem 1rem;
    display: grid;
    gap: 0.58rem;
    color: var(--ink-paper);
  }

  .fr-header {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.6rem;
    align-items: center;
    padding-bottom: 0.42rem;
    border-bottom: 1.6px solid var(--ink-paper);
  }

  .cia-crest {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    border: 1.8px solid var(--ink-paper);
    outline: 1px solid var(--ink-paper);
    outline-offset: -4px;
    display: grid;
    place-items: center;
    font-family: var(--font-display);
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .fr-titles {
    display: grid;
    gap: 0.06rem;
  }

  .fr-titles strong {
    font-family: var(--font-display);
    font-size: 1.2rem;
    font-weight: 800;
    letter-spacing: 0.05em;
  }

  .fr-titles span {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .ops-code-pill {
    padding: 0.14rem 0.48rem;
    background: var(--surface-map-margin);
    border: 1.2px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
  }

  .fr-body {
    display: grid;
    gap: 0.44rem;
  }

  .ops-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    line-height: 1.44;
  }

  .fr-foot {
    padding-top: 0.42rem;
    border-top: 1px dashed var(--border-paper);
    display: grid;
    gap: 0.38rem;
  }

  .fr-option-note {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .commit-btn {
    padding: 0.42rem 0.7rem;
    border: 1.6px solid var(--ink-paper);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    cursor: pointer;
  }

  .filed-stamp {
    padding: 0.34rem 0.56rem;
    border: 2px solid var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
    font-family: var(--font-display);
    font-size: 0.9rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-align: center;
  }

  .ripped-well {
    display: grid;
    gap: 0.3rem;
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
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--signal-espionage);
  }

  .fork-scene,
  .consensus-panel {
    padding: 0.88rem 1.02rem;
    display: grid;
    gap: 0.52rem;
    color: var(--ink-paper);
    overflow: visible;
  }

  .fork-head {
    display: flex;
    gap: 0.72rem;
    align-items: center;
  }

  .fork-portrait {
    width: 4rem;
    height: 4.8rem;
    object-fit: cover;
    border: 2px solid var(--surface-map-margin);
    outline: 1.5px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    flex-shrink: 0;
  }

  h3 {
    margin: 0.12rem 0 0;
    font-family: var(--font-display);
    font-size: 1.22rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .fork-prose {
    display: grid;
    gap: 0.36rem;
  }

  .fork-quote {
    margin: 0;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 0.86rem;
    line-height: 1.44;
  }

  .outcome-box {
    padding: 0.5rem 0.66rem;
    border-left: 3px solid var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--surface-map-margin) 78%, transparent);
    display: grid;
    gap: 0.28rem;
  }

  .outcome-flavor {
    margin: 0;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 0.82rem;
    line-height: 1.38;
  }

  .outcome-rules {
    margin: 0;
    font-size: 0.86rem;
    font-weight: 700;
    line-height: 1.36;
  }
</style>
