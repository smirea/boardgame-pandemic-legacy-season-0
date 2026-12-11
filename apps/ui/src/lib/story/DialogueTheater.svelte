<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { CharacterId, CharacterPose, PoseId } from "#lib/characters/cast.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paintNagraPlate } from "#lib/surfaces/materials.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";

  export type DialogueBeat = {
    id: string;
    voiceBeatId: string;
    voiceUrl?: string;
    speaker: CharacterId;
    speakerName: string;
    speakerRole: string;
    side: "left" | "right" | "center";
    bustUrl?: string | null;
    partnerBustUrl?: string | null;
    partnerSide?: "left" | "right";
    partnerName?: string;
    month: string;
    title: string;
    line: string;
    tone: "amber" | "crimson" | "steel" | "medusa";
    poseLabel?: string;
    actionLabel?: string;
    onaction?: () => void;
  };

  type Props = {
    palette: Palette;
    beats: readonly DialogueBeat[];
    beatIndex?: number;
    actLabel?: string;
    locationLabel?: string;
    poses?: readonly CharacterPose[];
    activePoseId?: PoseId;
    autoPlay?: boolean;
    stepAsideLabel?: string;
    continueLabel?: string;
    skipAllLabel?: string;
    onselectpose?: (id: PoseId) => void;
    onselectbeat?: (idx: number) => void;
    onstep?: (delta: -1 | 1) => void;
    onstepaside?: () => void;
    oncontinue?: () => void;
    onskipall?: () => void;
  };

  let {
    palette,
    beats,
    beatIndex = $bindable(0),
    actLabel,
    locationLabel,
    poses,
    activePoseId,
    autoPlay = false,
    stepAsideLabel,
    continueLabel,
    skipAllLabel,
    onselectpose,
    onselectbeat,
    onstep,
    onstepaside,
    oncontinue,
    onskipall,
  }: Props = $props();

  const beat = $derived(beats[beatIndex] ?? beats[0]!);
  const isPlaying = $derived(soundscape.auditioningBeatId === beat.voiceBeatId);

  let nagraCanvasEl = $state<HTMLCanvasElement | null>(null);
  let reelAngle = $state(0.35);
  let elapsedSec = $state(0);
  let windowActive = $state(true);

  const stage = new Stage();
  stage.add("dialogue", { enter: 1 });
  const detachRaf = attachStageRaf(stage);

  function triggerEnter() {
    if (prefersReducedMotion()) return;
    if (stage.poses.dialogue) stage.poses.dialogue.enter = 0;
    stage.play({
      name: `Dialogue beat ${beat.title}`,
      steps: [{ move: "dialogue", to: { enter: 1 }, ms: 260, ease: "glide" }],
    });
  }

  let prevBeatKey = "";
  let lastAutoPlayedId = "";
  $effect(() => {
    const key = `${beat.id}:${beat.bustUrl ?? ""}`;
    if (prevBeatKey && prevBeatKey !== key) {
      triggerEnter();
    }
    prevBeatKey = key;
    if (autoPlay && windowActive && beat.voiceUrl && lastAutoPlayedId !== beat.id) {
      lastAutoPlayedId = beat.id;
      elapsedSec = 0;
      soundscape.playStoryVoice(beat.speaker, beat.voiceBeatId, beat.voiceUrl);
    }
  });

  onMount(() => {
    const syncFocus = () => {
      const active = !document.hidden && document.hasFocus() && !document.documentElement.hasAttribute("data-window-inactive");
      windowActive = active;
      if (!active && soundscape.auditioningCast) soundscape.stopVoice();
    };
    syncFocus();
    const observer = new MutationObserver(syncFocus);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-window-inactive"] });
    window.addEventListener("focus", syncFocus);
    window.addEventListener("blur", syncFocus);
    document.addEventListener("visibilitychange", syncFocus);
    return () => {
      observer.disconnect();
      window.removeEventListener("focus", syncFocus);
      window.removeEventListener("blur", syncFocus);
      document.removeEventListener("visibilitychange", syncFocus);
    };
  });

  onDestroy(() => {
    detachRaf();
    if (soundscape.auditioningCast) soundscape.stopVoice();
  });

  // Focus-gated RAF loop for Nagra III tape reels & live VU meter while voice plays.
  $effect(() => {
    if (!isPlaying || !windowActive || prefersReducedMotion()) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsedSec += dt;
      reelAngle = (reelAngle + dt * 2.4) % (Math.PI * 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });

  $effect(() => {
    const el = nagraCanvasEl;
    if (!el || beat.speaker !== "narrator") return;
    const plate = paintNagraPlate(
      palette,
      reelAngle,
      isPlaying ? Math.max(0.32, soundscape.meterLevel, 0.4 + Math.abs(Math.sin(elapsedSec * 5.2)) * 0.45) : 0.1,
    );
    el.width = plate.width;
    el.height = plate.height;
    el.getContext("2d")?.drawImage(plate, 0, 0);
  });

  function toggleVoice() {
    if (isPlaying) {
      soundscape.stopVoice();
      return;
    }
    elapsedSec = 0;
    if (beat.voiceUrl) {
      soundscape.playStoryVoice(beat.speaker, beat.voiceBeatId, beat.voiceUrl);
    } else {
      soundscape.playBeatVoice(beat.speaker, beat.voiceBeatId);
    }
  }

  function pickBeat(idx: number) {
    if (soundscape.auditioningCast) soundscape.stopVoice();
    soundscape.playFoley("paper-slide");
    if (onselectbeat) onselectbeat(idx);
    else beatIndex = idx;
  }

  function step(delta: -1 | 1) {
    if (soundscape.auditioningCast) soundscape.stopVoice();
    soundscape.playFoley("paper-slide");
    if (onstep) {
      onstep(delta);
    } else {
      beatIndex = (beatIndex + delta + beats.length) % beats.length;
    }
  }

  const leftBust = $derived.by(() => {
    if (beat.side === "left" && beat.bustUrl) return { src: beat.bustUrl, name: beat.speakerName, active: true };
    if (beat.partnerSide === "left" && beat.partnerBustUrl) {
      return { src: beat.partnerBustUrl, name: beat.partnerName ?? "", active: false };
    }
    return null;
  });

  const rightBust = $derived.by(() => {
    if (beat.side === "right" && beat.bustUrl) return { src: beat.bustUrl, name: beat.speakerName, active: true };
    if (beat.partnerSide === "right" && beat.partnerBustUrl) {
      return { src: beat.partnerBustUrl, name: beat.partnerName ?? "", active: false };
    }
    return null;
  });

  const dualBusts = $derived(Boolean(leftBust && rightBust));

  const enterPose = $derived(stage.poses.dialogue?.enter ?? 1);

  function vuHeight(idx: number): number {
    if (!isPlaying || !windowActive) return 24;
    if (prefersReducedMotion()) return 56;
    return 24 + Math.round(Math.abs(Math.sin(elapsedSec * (4.8 + idx * 1.1) + idx * 0.85)) * 74);
  }
</script>

<section
  class="dialogue-stage"
  data-tone={beat.tone}
  data-side={beat.side}
  aria-label={`Dialogue: ${beat.speakerName}`}
  {@attach feedback("DialogueTheater", () => ({
    beat: beat.id,
    speaker: beat.speaker,
    pose: activePoseId ?? beat.poseLabel ?? null,
    playing: isPlaying,
  }))}
>
  {#if actLabel || locationLabel}
    <header
      class="stage-meta"
      class:align-right={!dualBusts && beat.side === "left"}
      class:align-left={!dualBusts && beat.side === "right"}
    >
      {#if actLabel}
        <span class="meta-act">{actLabel}</span>
      {/if}
      {#if locationLabel}
        <span class="meta-loc">{locationLabel}</span>
      {/if}
    </header>
  {/if}

  <!-- Massive Full-Height Background-Free Character Busts on Left & Right Flanks -->
  <div class="bust-flank left">
    {#if leftBust}
      <div
        class="bust-wrap"
        class:active={leftBust.active}
        class:listener={!leftBust.active}
        style:transform={leftBust.active
          ? `translateX(${-(1 - enterPose) * 28}px) scale(${0.98 + enterPose * 0.04})`
          : undefined}
        {@attach feedback("SpeakerBust", () => ({ side: "left", name: leftBust.name, active: leftBust.active, src: leftBust.src }))}
      >
        <img class="bust-img" src={leftBust.src} alt={leftBust.name} draggable="false" />
      </div>
    {/if}
  </div>

  <div class="bust-flank right">
    {#if rightBust}
      <div
        class="bust-wrap"
        class:active={rightBust.active}
        class:listener={!rightBust.active}
        style:transform={rightBust.active
          ? `translateX(${(1 - enterPose) * 28}px) scale(${0.98 + enterPose * 0.04})`
          : undefined}
        {@attach feedback("SpeakerBust", () => ({ side: "right", name: rightBust.name, active: rightBust.active, src: rightBust.src }))}
      >
        <img class="bust-img" src={rightBust.src} alt={rightBust.name} draggable="false" />
      </div>
    {/if}
  </div>

  <!-- Center Nagra III Reel-to-Reel Tape Deck for unseen Archive Narrator -->
  {#if beat.speaker === "narrator"}
    <div
      class="nagra-center"
      class:has-meta={Boolean(actLabel || locationLabel)}
      {@attach feedback("NagraDeck", () => ({ playing: isPlaying }))}
    >
      <canvas bind:this={nagraCanvasEl} class="nagra-canvas" aria-label="Nagra III field tape recorder"></canvas>
    </div>
  {/if}

  <!-- Season 2-Style 1962 Dialogue Speech Card (no blank beige file-cabinet sheet!) -->
  <div class="dialogue-dock side-{beat.side}">
    <article
      class="speech-card"
      class:is-tape={beat.speaker === "narrator"}
      data-tone={beat.tone}
      style:transform={`translateY(${(1 - enterPose) * 12}px)`}
      {@attach feedback("DialogueCard", () => ({ speaker: beat.speakerName, beat: beat.id, tone: beat.tone }))}
    >
      <div class="speaker-bar">
        <strong class="speaker-name">{beat.speakerName}</strong>
        <span class="speaker-role">{beat.speakerRole}</span>
        <span class="beat-stamp">{beat.month}</span>
        {#if isPlaying}
          <span class="live-badge">LIVE</span>
        {/if}
      </div>

      <blockquote class="speech-line" class:tape-line={beat.speaker === "narrator"}>
        “{beat.line}”
      </blockquote>

      <footer class="speech-footer">
        <div class="left-controls">
          <button
            type="button"
            class="voice-btn"
            class:playing={isPlaying}
            onclick={toggleVoice}
          >
            {isPlaying ? "■ Stop" : "▶ Play"}
          </button>

          {#if isPlaying}
            <span class="vu-bars" aria-label="Voice playing">
              {#each [0, 1, 2, 3, 4] as idx (idx)}
                <i style:height={`${vuHeight(idx)}%`}></i>
              {/each}
            </span>
          {/if}

          {#if poses && poses.length > 1 && onselectpose}
            <div class="pose-strip" role="group" aria-label="Character pose and expression">
              {#each poses as p (p.id)}
                <button
                  type="button"
                  class="pose-chip"
                  aria-pressed={activePoseId === p.id}
                  onclick={() => onselectpose(p.id)}
                >
                  {p.label}
                </button>
              {/each}
            </div>
          {/if}
        </div>

        <div class="right-controls">
          {#if beats.length > 1}
            <div class="beat-pips" role="tablist" aria-label="Dialogue lines">
              {#each beats as entry, idx (entry.id)}
                <InspectSlip
                  {palette}
                  compact
                  stamp={entry.month.split(" · ")[0]}
                  headline={entry.title}
                  placement="top"
                >
                  <p class="slip-copy">Line {idx + 1} of {beats.length}</p>
                  {#snippet trigger()}
                    <button
                      type="button"
                      class="beat-pip"
                      class:active={idx === beatIndex}
                      class:done={idx < beatIndex}
                      aria-label={`${entry.month.split(" · ")[0]}: ${entry.title}`}
                      onclick={() => pickBeat(idx)}
                    ></button>
                  {/snippet}
                </InspectSlip>
              {/each}
            </div>
          {/if}

          {#if onstepaside}
            <button type="button" class="nav-btn" onclick={onstepaside} data-testid="story-step-aside">
              {stepAsideLabel ?? "Inspect Board"}
            </button>
          {/if}

          {#if onskipall && skipAllLabel}
            <button
              type="button"
              class="nav-btn"
              onclick={() => {
                if (soundscape.auditioningCast) soundscape.stopVoice();
                onskipall();
              }}
              data-testid="story-skip-all"
            >
              {skipAllLabel}
            </button>
          {/if}

          {#if beat.actionLabel && beat.onaction}
            <button type="button" class="nav-btn accent" onclick={beat.onaction}>
              {beat.actionLabel}
            </button>
          {/if}

          {#if oncontinue && beatIndex >= beats.length - 1}
            {#if beats.length > 1}
              <button type="button" class="nav-btn" onclick={() => step(-1)} aria-label="Previous line">←</button>
            {/if}
            <button
              type="button"
              class="nav-btn primary"
              data-testid="story-continue"
              onclick={() => {
                if (soundscape.auditioningCast) soundscape.stopVoice();
                oncontinue();
              }}
            >
              {continueLabel ?? "Continue"}
            </button>
          {:else if beats.length > 1 || onstep}
            <button type="button" class="nav-btn" onclick={() => step(-1)} aria-label="Previous line">←</button>
            <button type="button" class="nav-btn primary" data-testid="story-next" onclick={() => step(1)}>Next →</button>
          {/if}
        </div>
      </footer>
    </article>
  </div>
</section>

<style>
  .dialogue-stage {
    position: relative;
    width: 100%;
    height: clamp(24rem, 56vh, 34.5rem);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    --speaker-accent: var(--ink-passport-foil);
  }

  .dialogue-stage[data-tone="crimson"] {
    --speaker-accent: var(--signal-espionage);
  }

  .dialogue-stage[data-tone="steel"] {
    --speaker-accent: var(--signal-blueprint);
  }

  .dialogue-stage[data-tone="medusa"] {
    --speaker-accent: var(--signal-medusa);
  }

  .stage-meta {
    position: absolute;
    top: 0.7rem;
    left: 1rem;
    right: 1rem;
    z-index: 1;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: var(--space-2);
    pointer-events: none;
  }

  .stage-meta.align-right {
    justify-content: flex-end;
  }

  .stage-meta.align-left {
    justify-content: flex-start;
  }

  .meta-act,
  .meta-loc {
    padding: var(--space-0-5) var(--space-2);
    background: color-mix(in srgb, var(--surface-desk) 86%, transparent);
    border: 1px solid color-mix(in srgb, var(--speaker-accent) 45%, transparent);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--surface-map-margin);
  }

  /* === Big Background-Free Character Busts on Screen Flanks === */
  .bust-flank {
    position: absolute;
    bottom: 0;
    z-index: 0;
    height: 96%;
    width: clamp(18rem, 34vw, 27rem);
    display: flex;
    align-items: flex-end;
    pointer-events: none;
  }

  .bust-flank.left {
    left: 0.5rem;
    justify-content: flex-start;
  }

  .bust-flank.right {
    right: 0.5rem;
    justify-content: flex-end;
  }

  .bust-wrap {
    height: 100%;
    max-width: 100%;
    display: flex;
    align-items: flex-end;
    transform-origin: bottom center;
    pointer-events: auto;
    transition:
      filter var(--duration-standard) var(--ease-mechanical),
      opacity var(--duration-standard) var(--ease-mechanical);
  }

  .bust-wrap.listener {
    transition:
      filter var(--duration-standard) var(--ease-mechanical),
      opacity var(--duration-standard) var(--ease-mechanical),
      transform var(--duration-standard) var(--ease-mechanical);
  }

  .bust-img {
    display: block;
    max-height: 100%;
    max-width: 100%;
    width: auto;
    height: 100%;
    object-fit: contain;
    object-position: bottom;
  }

  .bust-wrap.active .bust-img {
    filter: drop-shadow(0 14px 28px color-mix(in srgb, var(--ink-paper) 82%, transparent))
      drop-shadow(0 0 18px color-mix(in srgb, var(--speaker-accent) 26%, transparent));
  }

  .bust-wrap.listener {
    opacity: 0.84;
    transform: translateY(10px) scale(0.92);
    filter: brightness(0.54) contrast(1.12) saturate(0.44)
      drop-shadow(0 0 16px color-mix(in srgb, var(--signal-blueprint) 38%, transparent))
      drop-shadow(0 12px 24px color-mix(in srgb, var(--ink-paper) 82%, transparent));
  }

  /* Flow Nagra III reel-to-reel deck cleanly above the speech card so the VU meter is never occluded */
  .nagra-center {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--space-3-5) var(--space-4) var(--space-2-5);
    z-index: 1;
    pointer-events: auto;
  }

  .nagra-center.has-meta {
    padding-top: var(--space-10);
  }

  .nagra-canvas {
    display: block;
    width: auto;
    height: 100%;
    max-height: 13.4rem;
    min-height: 0;
    aspect-ratio: 220 / 186;
    filter: drop-shadow(0 12px 24px color-mix(in srgb, var(--ink-paper) 82%, transparent));
  }

  @media (max-height: 780px), (max-width: 1340px) {
    .bust-wrap.listener {
      transform: translateY(-22px) scale(0.93);
    }

    .dialogue-dock {
      margin-bottom: var(--space-2-5);
    }

    .speech-card {
      gap: var(--space-2);
      padding: var(--space-3) var(--space-4) var(--space-2-5);
    }

    .nagra-center {
      padding: var(--space-2-5) var(--space-4) var(--space-2);
    }

    .nagra-center.has-meta {
      padding-top: var(--space-10);
    }

    .nagra-canvas {
      max-height: 10.6rem;
    }
  }

  /* === 1962 Dialogue Speech Bubble Dock === */
  .dialogue-dock {
    position: relative;
    z-index: 1;
    width: min(44rem, calc(100% - 2.4rem));
    margin: 0 auto var(--space-4);
    pointer-events: auto;
  }

  .dialogue-dock.side-left {
    /* lint-design:allow-layout-math */
    margin-left: clamp(14rem, 23vw, 21.5rem);
    margin-right: var(--space-5);
    width: auto;
    max-width: 44rem;
  }

  .dialogue-dock.side-right {
    /* lint-design:allow-layout-math */
    margin-right: clamp(14rem, 23vw, 21.5rem);
    margin-left: var(--space-5);
    width: auto;
    max-width: 44rem;
  }

  .speech-card {
    position: relative;
    display: grid;
    gap: var(--space-2-5);
    padding: var(--space-4) var(--space-5) var(--space-3-5);
    background: color-mix(in srgb, var(--surface-desk) 95%, var(--surface-chrome));
    border: 1.5px solid color-mix(in srgb, var(--speaker-accent) 68%, var(--border-strong));
    border-left: 4px solid var(--speaker-accent);
    box-shadow: var(--shadow-lifted);
    color: var(--ink-primary);
  }

  .side-right .speech-card {
    border-left-width: 1.5px;
    border-right: 4px solid var(--speaker-accent);
  }

  .speech-card.is-tape {
    border-left-width: 1.5px;
    border-right-width: 1.5px;
    border-top: 3px solid var(--speaker-accent);
  }

  .slip-copy {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.32;
  }

  /* Speech tail pointing directly toward the active flanking bust */
  .side-left .speech-card::before,
  .side-right .speech-card::before {
    content: "";
    position: absolute;
    bottom: 1.65rem;
    width: 0.95rem;
    height: 0.95rem;
    background: color-mix(in srgb, var(--surface-desk) 95%, var(--surface-chrome));
    border: 1.5px solid color-mix(in srgb, var(--speaker-accent) 68%, var(--border-strong));
    transform: rotate(45deg);
  }

  .side-left .speech-card::before {
    left: -0.58rem;
    border-top: 0;
    border-right: 0;
    border-left: 3px solid var(--speaker-accent);
    border-bottom: 1.5px solid var(--speaker-accent);
  }

  .side-right .speech-card::before {
    right: -0.55rem;
    border-bottom: 0;
    border-left: 0;
  }

  .speaker-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2) var(--space-3);
  }

  .speaker-name {
    font-family: var(--font-display);
    font-size: var(--font-size-xl);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--speaker-accent);
  }

  .speaker-role {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .beat-stamp {
    margin-left: auto;
    padding: var(--space-0-5) var(--space-1-5);
    border: 1px solid color-mix(in srgb, var(--border-strong) 80%, transparent);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--surface-map-margin);
  }

  .live-badge {
    padding: var(--space-0-5) var(--space-1-5);
    background: color-mix(in srgb, var(--speaker-accent) 24%, transparent);
    border: 1px solid var(--speaker-accent);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--speaker-accent);
  }

  .speech-line {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-base);
    line-height: 1.48;
    color: var(--surface-map-margin);
  }

  .speech-line.tape-line {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-base);
    line-height: 1.52;
  }

  .speech-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2-5);
    padding-top: var(--space-2);
    border-top: 1px solid color-mix(in srgb, var(--border-subtle) 65%, transparent);
  }

  .left-controls,
  .right-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1-5);
  }

  .voice-btn {
    padding: var(--space-1-5) var(--space-3);
    border: 1.5px solid var(--speaker-accent);
    background: var(--speaker-accent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .voice-btn.playing {
    background: var(--signal-espionage);
    border-color: var(--signal-espionage);
    color: var(--surface-map-margin);
  }

  .vu-bars {
    display: inline-flex;
    align-items: flex-end;
    gap: var(--space-0-5);
    height: 1.3rem;
    padding: 0 var(--space-1);
  }

  .vu-bars i {
    display: block;
    width: var(--space-0-5);
    background: var(--speaker-accent);
    transition: height 90ms linear;
  }

  .pose-strip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    margin-left: var(--space-1);
  }

  .pose-chip {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .pose-chip[aria-pressed="true"] {
    border-color: var(--speaker-accent);
    background: color-mix(in srgb, var(--speaker-accent) 22%, transparent);
    color: var(--surface-map-margin);
  }

  .beat-pips {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    margin-right: var(--space-1);
  }

  .beat-pip {
    width: 0.5rem;
    height: 0.5rem;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--ink-muted) 40%, transparent);
    cursor: pointer;
    transition: width var(--duration-fast) var(--ease-mechanical), background var(--duration-fast) var(--ease-mechanical);
  }

  .beat-pip.done {
    background: color-mix(in srgb, var(--surface-map-margin) 62%, transparent);
  }

  .beat-pip.active {
    width: 1.35rem;
    background: var(--speaker-accent);
  }

  .nav-btn {
    padding: var(--space-1) var(--space-2-5);
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .nav-btn:hover {
    border-color: var(--speaker-accent);
  }

  .nav-btn.primary {
    border-color: var(--surface-map-margin);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
  }

  .nav-btn.accent {
    border-color: var(--signal-classified);
    background: color-mix(in srgb, var(--signal-classified) 24%, transparent);
    color: var(--surface-map-margin);
  }
</style>
