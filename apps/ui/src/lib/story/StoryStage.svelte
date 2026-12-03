<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { useCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, untrack } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { fade, fly } from "svelte/transition";
  import type { SpeakerId, StoryLine, StoryScene } from "../contracts.ts";
  import { originals, scanForRef } from "../scans.svelte.ts";
  import { monthLabel } from "./beats.ts";
  import { CAST, portraitForSpeaker } from "./cast.ts";
  import { voicePlayer } from "./voice.svelte.ts";
  import type { DuckingListener } from "./voice.svelte.ts";

  type Props = {
    scene: StoryScene;
    /** Optional resolved URL for the scene plate backdrop; defaults to `/scenes/<scenePlate>.webp`. */
    scenePlateSrc?: string | null;
    /** Label for the final advance button (defaults to "Continue"). */
    finishLabel?: string;
    /** Optional hook to hand off original scan inspection to the host viewer; falls back to inline preview. */
    onPeekScan?: (ref: string) => void;
    /** Forwarded to the voice player so the adaptive score ducks smoothly during dialogue. */
    onDuckingChange?: DuckingListener;
    /** Notifies the audio director whenever the active speaker or music cue changes. */
    onCueChange?: (cue: {
      speaker: SpeakerId;
      musicCue?: StoryLine["musicCue"];
      dramaticSilence: boolean;
    }) => void;
    /** Called when the player completes or skips the scene. */
    ondone?: () => void;
    /** Called when the player closes/dismisses the scene early. */
    onclose?: () => void;
  };

  let {
    scene,
    scenePlateSrc,
    finishLabel = "Continue",
    onPeekScan,
    onDuckingChange,
    onCueChange,
    ondone,
    onclose,
  }: Props = $props();

  let index = $state(0);
  let peekingBoard = $state(false);
  let showInlineScan = $state(false);
  let scanSide = $state<"front" | "back">("front");
  let failedPortraits = $state<Record<string, boolean>>({});
  let plateFailed = $state(false);
  let revealedChars = $state(0);
  let revealComplete = $state(false);
  let lastSceneId = "";
  let revealTimer: ReturnType<typeof setInterval> | null = null;
  let autoTimer: ReturnType<typeof setTimeout> | null = null;

  const reducedMotion =
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const line = $derived(scene.lines[index] ?? scene.lines[0]!);
  const speaker = $derived(CAST[line.speaker]);
  const portraitSrc = $derived(portraitForSpeaker(line.speaker, Boolean(scene.unmaskedSabik)));
  const portraitVisible = $derived(Boolean(portraitSrc && !failedPortraits[portraitSrc]));
  const isLast = $derived(index >= scene.lines.length - 1);
  const scan = $derived(scanForRef(scene.triggerRef));
  const showingScan = $derived((showInlineScan || originals.held) && Boolean(scan));
  const resolvedPlate = $derived(
    scenePlateSrc !== undefined
      ? scenePlateSrc
      : scene.scenePlate
        ? `/scenes/${scene.scenePlate}.webp`
        : null,
  );
  const visibleText = $derived(revealComplete ? line.text : line.text.slice(0, revealedChars));
  const isSpeakingThis = $derived(voicePlayer.speaking && voicePlayer.playingId === line.id);
  const hasVoiceClip = $derived(voicePlayer.hasAudio(line.id));

  const stationeryLabel = $derived.by(() => {
    switch (scene.stationery) {
      case "cooper-manila":
        return "CMO MEMORANDUM // DEPT. OF SABOTAGE";
      case "morris-update":
        return "UPDATE // CIA DIRECTORATE";
      case "sabik-note":
        return scene.unmaskedSabik ? "UNLISTED CONTACT // DIRECT" : "HANDWRITTEN INTERCEPT";
      case "debrief-tape":
        return "DEBRIEF BOOK N4245.4 // RECORD";
    }
  });

  function clearTimers() {
    if (revealTimer !== null) {
      clearInterval(revealTimer);
      revealTimer = null;
    }
    if (autoTimer !== null) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
  }

  function finishReveal() {
    if (revealTimer !== null) {
      clearInterval(revealTimer);
      revealTimer = null;
    }
    revealedChars = line.text.length;
    revealComplete = true;
  }

  function startReveal(text: string) {
    if (revealTimer !== null) {
      clearInterval(revealTimer);
      revealTimer = null;
    }
    if (reducedMotion || text.length === 0) {
      revealedChars = text.length;
      revealComplete = true;
      return;
    }
    revealedChars = 0;
    revealComplete = false;
    const step = Math.max(2, Math.ceil(text.length / 42));
    revealTimer = setInterval(() => {
      revealedChars = Math.min(text.length, revealedChars + step);
      if (revealedChars >= text.length) {
        revealComplete = true;
        if (revealTimer !== null) {
          clearInterval(revealTimer);
          revealTimer = null;
        }
      }
    }, 16);
  }

  export function next() {
    if (!revealComplete) {
      finishReveal();
      return;
    }
    clearTimers();
    voicePlayer.stop();
    if (index < scene.lines.length - 1) {
      index += 1;
    } else if (ondone) {
      ondone();
    } else {
      onclose?.();
    }
  }

  export function prev() {
    clearTimers();
    voicePlayer.stop();
    if (index > 0) index -= 1;
  }

  export function skip() {
    clearTimers();
    voicePlayer.stop();
    if (ondone) ondone();
    else onclose?.();
  }

  export function replayVoice() {
    clearTimers();
    voicePlayer.play(line.id, { onDuckingChange });
  }

  function togglePeekBoard() {
    peekingBoard = !peekingBoard;
    if (peekingBoard) showInlineScan = false;
  }

  function handleInspectScan() {
    if (onPeekScan) {
      onPeekScan(scene.triggerRef);
      return;
    }
    if (!scan) return;
    scanSide = "front";
    showInlineScan = !showInlineScan;
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

    if (event.key === "p" || event.key === "P") {
      event.preventDefault();
      togglePeekBoard();
      return;
    }
    if (peekingBoard) return;

    if (event.key === "ArrowRight" || event.key === " " || event.key === "Enter") {
      if (target?.tagName === "BUTTON") return;
      event.preventDefault();
      next();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      prev();
    } else if (event.key === "r" || event.key === "R") {
      if (hasVoiceClip) {
        event.preventDefault();
        replayVoice();
      }
    } else if (event.key === "Escape") {
      if (showInlineScan) {
        event.preventDefault();
        showInlineScan = false;
      } else if (onclose) {
        event.preventDefault();
        clearTimers();
        voicePlayer.stop();
        onclose();
      }
    }
  }

  const covers = useCovers();
  $effect(() => {
    if (!covers) return;
    return covers.add(() => {
      if (showInlineScan) {
        showInlineScan = false;
      } else if (peekingBoard) {
        peekingBoard = false;
      } else if (onclose) {
        clearTimers();
        voicePlayer.stop();
        onclose();
      }
    });
  });

  $effect(() => {
    const id = scene.id;
    if (id !== lastSceneId) {
      lastSceneId = id;
      index = 0;
      peekingBoard = false;
      showInlineScan = false;
      plateFailed = false;
    }
  });

  $effect(() => {
    const current = line;
    const currentIndex = index;
    const total = scene.lines.length;
    clearTimers();
    if (!current) return;

    untrack(() => {
      startReveal(current.text);
      onCueChange?.({
        speaker: current.speaker,
        musicCue: current.musicCue,
        dramaticSilence: current.musicCue === "silence",
      });

      const isWeighty = current.musicCue === "silence" || scene.tier === "showstopper";
      voicePlayer.play(current.id, {
        onDuckingChange,
        onEnd: () => {
          if (peekingBoard || isWeighty || currentIndex >= total - 1) return;
          autoTimer = setTimeout(() => {
            if (index === currentIndex && !peekingBoard && index < total - 1) {
              index += 1;
            }
          }, 700);
        },
      });
    });

    return () => {
      clearTimers();
    };
  });

  onDestroy(() => {
    clearTimers();
    voicePlayer.stop();
  });
</script>

<svelte:window onkeydown={handleKeydown} />

<section
  class="story-stage"
  class:peeking={peekingBoard}
  data-testid="story-stage"
  data-scene={scene.id}
  data-stationery={scene.stationery}
  data-speaker={speaker.id}
  data-original-active={showingScan ? "true" : undefined}
  aria-label={`Story briefing: ${scene.title}`}
  aria-modal={peekingBoard ? undefined : "true"}
  {@attach feedback(`Story: ${scene.title}`, () => ({
    sceneId: scene.id,
    triggerRef: scene.triggerRef,
    month: scene.month,
    speaker: speaker.id,
    lineIndex: index,
  }))}
>
  {#if peekingBoard}
    <div class="peek-dock" in:fly={{ y: 12, duration: 180, easing: cubicOut }}>
      <div class="peek-meta">
        <span class="peek-kicker">{monthLabel(scene.month)}</span>
        <strong>{scene.title}</strong>
      </div>
      <button
        type="button"
        class="btn primary"
        onclick={togglePeekBoard}
        data-testid="story-return-dossier"
      >
        Return to Dossier
      </button>
    </div>
  {:else}
    <div class="scrim" transition:fade={{ duration: 220 }}>
      {#if resolvedPlate && !plateFailed}
        <img
          class="scene-plate"
          src={resolvedPlate}
          alt=""
          aria-hidden="true"
          onerror={() => {
            plateFailed = true;
          }}
        />
      {/if}
    </div>

    <div class="stage-frame">
      <div class="top-utility">
        <span class="ref-tag">{scene.triggerRef.toUpperCase()}</span>
        <div class="utility-actions">
          {#if scan || onPeekScan}
            <button
              type="button"
              class="util-btn"
              class:active={showInlineScan}
              onclick={handleInspectScan}
              data-testid="story-peek-scan"
            >
              {showInlineScan ? "Hide Scan" : "Inspect Scan"}
            </button>
          {/if}
          <button
            type="button"
            class="util-btn"
            onclick={togglePeekBoard}
            data-testid="story-peek-board"
          >
            Peek Board
          </button>
          {#if onclose}
            <button
              type="button"
              class="util-btn close-pill has-tip"
              data-tip="Close Briefing"
              onclick={() => {
                clearTimers();
                voicePlayer.stop();
                onclose();
              }}
              aria-label="Close briefing"
              data-testid="story-close"
            >
              ×
            </button>
          {/if}
        </div>
      </div>

      <div class="dossier-layout" class:with-scan={showingScan}>
        <article
          class="sheet kind-{scene.stationery}"
          class:unmasked={Boolean(scene.unmaskedSabik)}
          style:--paper-accent={`var(${speaker.paperAccentToken})`}
          style:--speaker-accent={`var(${speaker.accentToken})`}
          in:fly={{ y: 18, duration: 260, easing: cubicOut }}
        >
          {#if scene.stationery === "cooper-manila"}
            <svg class="coffee-ring" viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="44" fill="none" stroke="currentColor" stroke-width="4.5" />
              <circle
                cx="62"
                cy="58"
                r="46"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-dasharray="48 14 28 18"
              />
            </svg>
          {:else if scene.stationery === "sabik-note"}
            <svg class="fold-lines" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
              <line x1="0" y1="130" x2="400" y2="128" stroke="currentColor" stroke-width="1" />
              <line x1="202" y1="0" x2="198" y2="260" stroke="currentColor" stroke-width="1" />
            </svg>
          {/if}

          <header class="sheet-head">
            <div class="head-copy">
              <div class="meta-row">
                <span class="stationery-kicker">{stationeryLabel}</span>
                <span class="month-stamp">{monthLabel(scene.month)}</span>
              </div>
              <h2 class="scene-title">{scene.title}</h2>
              {#if scene.subtitle}
                <p class="scene-sub">{scene.subtitle}</p>
              {/if}
            </div>

            {#if scene.stationery === "morris-update"}
              <span class="update-stamp" aria-hidden="true">UPDATE</span>
            {:else if scene.stationery === "debrief-tape"}
              <span class="tape-stamp" aria-hidden="true">N4245.4</span>
            {/if}
          </header>

          <div class="sheet-body">
            <aside class="portrait-col" class:narrator-col={line.speaker === "narrator"}>
              <div
                class="portrait-frame"
                class:clipped={scene.stationery === "cooper-manila"}
                class:red-ruled={scene.stationery === "morris-update"}
                class:unmasked-frame={Boolean(scene.unmaskedSabik && line.speaker === "sabik")}
              >
                {#if portraitVisible && portraitSrc}
                  <img
                    class="portrait-img"
                    src={portraitSrc}
                    alt={speaker.name}
                    onerror={() => {
                      failedPortraits = { ...failedPortraits, [portraitSrc]: true };
                    }}
                  />
                {:else}
                  <div class="portrait-fallback" aria-hidden="true">
                    {#if line.speaker === "narrator"}
                      <svg class="fallback-icon" viewBox="0 0 48 48">
                        <circle cx="16" cy="24" r="9" fill="none" stroke="currentColor" stroke-width="2" />
                        <circle cx="16" cy="24" r="2.5" fill="currentColor" />
                        <circle cx="32" cy="24" r="9" fill="none" stroke="currentColor" stroke-width="2" />
                        <circle cx="32" cy="24" r="2.5" fill="currentColor" />
                        <line x1="12" y1="36" x2="36" y2="36" stroke="currentColor" stroke-width="2" />
                      </svg>
                    {:else}
                      <svg class="fallback-icon" viewBox="0 0 48 48">
                        <circle cx="24" cy="17" r="7.5" fill="none" stroke="currentColor" stroke-width="2" />
                        <path
                          d="M11 39c1.5-7 6.5-11 13-11s11.5 4 13 11"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                      </svg>
                    {/if}
                    <span class="fallback-mono">{speaker.monogram}</span>
                  </div>
                {/if}

                {#if scene.stationery === "cooper-manila"}
                  <svg class="paperclip" viewBox="0 0 24 46" aria-hidden="true">
                    <path
                      d="M8 38V11a5 5 0 0 1 10 0v23a7 7 0 0 1-14 0V13"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.1"
                      stroke-linecap="round"
                    />
                  </svg>
                {/if}
              </div>

              <div class="speaker-caption">
                <strong class="speaker-name">{speaker.name}</strong>
                <span class="speaker-title">{speaker.title}</span>
                {#if isSpeakingThis}
                  <span class="live-meter" aria-label="Voice speaking" data-ambient-animation>
                    <i></i><i></i><i></i><i></i>
                    <span>ON WIRE</span>
                  </span>
                {/if}
              </div>
            </aside>

            <div class="dialogue-col">
              <div class="line-header">
                <span class="callsign">{speaker.callsign}</span>
                <span class="line-counter">
                  {String(index + 1).padStart(2, "0")} / {String(scene.lines.length).padStart(2, "0")}
                </span>
              </div>

              {#key line.id}
                <button
                  type="button"
                  class="line-copy"
                  onclick={() => {
                    if (!revealComplete) finishReveal();
                  }}
                  data-testid="story-line"
                  in:fade={{ duration: 140 }}
                >
                  <p class="speech-text">{visibleText}</p>
                </button>
              {/key}

              <footer class="sheet-controls">
                <div class="pips" role="tablist" aria-label="Briefing lines">
                  {#each scene.lines as entry, idx (entry.id)}
                    <button
                      type="button"
                      class="pip"
                      class:current={idx === index}
                      class:seen={idx < index}
                      aria-label={`Line ${idx + 1} of ${scene.lines.length}`}
                      onclick={() => {
                        clearTimers();
                        voicePlayer.stop();
                        index = idx;
                      }}
                    ></button>
                  {/each}
                </div>

                <div class="control-row">
                  {#if hasVoiceClip}
                    <button
                      type="button"
                      class="btn ghost"
                      onclick={replayVoice}
                      data-testid="story-replay-voice"
                    >
                      Replay Voice
                    </button>
                  {/if}
                  <button
                    type="button"
                    class="btn ghost"
                    class:voice-off={!voicePlayer.enabled}
                    onclick={() => voicePlayer.toggleEnabled()}
                    data-testid="story-voice-toggle"
                  >
                    {voicePlayer.enabled ? "Voice On" : "Voice Off"}
                  </button>
                  {#if index > 0}
                    <button type="button" class="btn ghost" onclick={prev} data-testid="story-back">
                      Back
                    </button>
                  {/if}
                  {#if !isLast}
                    <button type="button" class="btn ghost" onclick={skip} data-testid="story-skip">
                      Skip
                    </button>
                    <button
                      type="button"
                      class="btn primary"
                      onclick={next}
                      data-testid="story-next"
                    >
                      {revealComplete ? "Next" : "Reveal"}
                    </button>
                  {:else}
                    <button
                      type="button"
                      class="btn primary"
                      onclick={next}
                      data-testid="story-finish"
                    >
                      {revealComplete ? finishLabel : "Reveal"}
                    </button>
                  {/if}
                </div>
              </footer>
            </div>
          </div>
        </article>

        {#if showingScan && scan}
          <aside class="scan-sheet" in:fly={{ x: 18, duration: 220, easing: cubicOut }}>
            <header class="scan-head">
              <span>ORIGINAL PRINT // {scan.code ?? scan.id}</span>
              {#if scan.back}
                <button
                  type="button"
                  class="btn ghost small"
                  onclick={() => (scanSide = scanSide === "front" ? "back" : "front")}
                >
                  {scanSide === "front" ? "Flip Back" : "Flip Front"}
                </button>
              {/if}
            </header>
            <img
              class="scan-img"
              src={scanSide === "back" && scan.back ? scan.back : scan.front}
              alt={`Original printed scan for ${scene.title}`}
            />
          </aside>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .story-stage {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: grid;
    place-items: center;
    padding: 1.5rem;
    font-family: var(--font-ui);
  }

  .story-stage.peeking {
    pointer-events: none;
    place-items: end start;
    padding: 1.25rem;
  }

  .scrim {
    position: fixed;
    inset: 0;
    background: color-mix(in srgb, var(--surface-desk) 84%, transparent);
    backdrop-filter: blur(4px);
    overflow: hidden;
  }

  .scene-plate {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.24;
    filter: saturate(0.75) contrast(1.06);
  }

  .stage-frame {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    width: min(52rem, calc(100vw - 2.5rem));
    max-height: calc(100vh - 2.5rem);
  }

  .top-utility {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .ref-tag {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.14em;
    color: var(--ink-muted);
    padding: 0.24rem 0.55rem;
    background: var(--surface-panel);
    border: 1px solid var(--border-subtle);
  }

  .utility-actions {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .util-btn {
    padding: 0.34rem 0.72rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-panel);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: 0.76rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .util-btn:hover,
  .util-btn.active {
    background: var(--surface-chrome);
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .close-pill {
    position: relative;
    padding: 0.25rem 0.62rem;
    font-size: 1.05rem;
    line-height: 1;
  }

  .has-tip::after {
    content: attr(data-tip);
    position: absolute;
    top: calc(100% + 0.4rem);
    right: 0;
    z-index: var(--z-tooltip);
    padding: 0.24rem 0.5rem;
    background: var(--surface-panel-solid);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-slip);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  .has-tip:hover::after,
  .has-tip:focus-visible::after {
    opacity: 1;
  }

  .dossier-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
    align-items: start;
  }

  .dossier-layout.with-scan {
    grid-template-columns: minmax(0, 1.35fr) minmax(15rem, 0.85fr);
  }

  .sheet {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
    padding: 1.6rem 1.85rem 1.45rem;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 1px solid var(--border-paper);
    box-shadow: var(--shadow-document);
  }

  .sheet.kind-cooper-manila {
    background: linear-gradient(
      165deg,
      var(--surface-manila) 0%,
      color-mix(in srgb, var(--surface-manila-deep) 65%, var(--surface-manila)) 100%
    );
    border-top: 4px solid var(--signal-classified-deep);
  }

  .sheet.kind-morris-update {
    background: var(--surface-security-paper);
    border-top: 5px solid var(--signal-espionage-deep);
    box-shadow:
      var(--shadow-document),
      inset 0 2px 0 var(--surface-security-paper),
      inset 0 4px 0 var(--signal-espionage-deep);
  }

  .sheet.kind-sabik-note {
    background: linear-gradient(
      142deg,
      var(--surface-manila-deep) 0%,
      var(--surface-security-paper) 56%,
      var(--surface-manila-deep) 100%
    );
    border: 1px dashed var(--ink-paper-muted);
    border-left: 4px solid var(--ink-paper);
  }

  .sheet.kind-sabik-note.unmasked {
    border-left-color: var(--signal-medusa);
  }

  .sheet.kind-debrief-tape {
    background: var(--surface-manila);
    border-top: 4px solid var(--signal-classified);
    border-bottom: 2px solid var(--ink-paper);
  }

  .coffee-ring {
    position: absolute;
    top: -1.6rem;
    right: -1.4rem;
    width: 9rem;
    height: 9rem;
    color: color-mix(in srgb, var(--signal-classified-deep) 16%, transparent);
    pointer-events: none;
  }

  .fold-lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    color: color-mix(in srgb, var(--ink-paper) 12%, transparent);
    pointer-events: none;
  }

  .sheet-head {
    position: relative;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    padding-bottom: 0.85rem;
    border-bottom: 1px solid var(--border-paper);
  }

  .sheet.kind-morris-update .sheet-head {
    border-bottom: 2px solid var(--signal-espionage-deep);
  }

  .head-copy {
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    min-width: 0;
  }

  .meta-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.65rem;
  }

  .stationery-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--paper-accent);
  }

  .month-stamp {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
    text-transform: uppercase;
  }

  .scene-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.75rem, 3.2vw, 2.35rem);
    font-weight: 800;
    letter-spacing: 0.02em;
    line-height: 0.98;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .scene-sub {
    margin: 0;
    font-size: 0.82rem;
    color: var(--ink-paper-muted);
  }

  .update-stamp,
  .tape-stamp {
    flex: none;
    font-family: var(--font-display);
    font-size: 0.92rem;
    font-weight: 800;
    letter-spacing: 0.14em;
    padding: 0.2rem 0.55rem;
    border: 2px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .tape-stamp {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    border-color: var(--signal-classified);
    color: var(--signal-classified);
  }

  .sheet-body {
    position: relative;
    display: grid;
    grid-template-columns: 9.5rem minmax(0, 1fr);
    gap: 1.45rem;
    align-items: start;
  }

  .portrait-col {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .portrait-frame {
    position: relative;
    width: 9.25rem;
    aspect-ratio: 4 / 5;
    padding: 0.28rem;
    background: var(--surface-security-paper);
    border: 1px solid var(--border-paper);
    box-shadow: var(--shadow-slip);
  }

  .portrait-frame.clipped {
    transform: rotate(-2.4deg);
  }

  .portrait-frame.red-ruled {
    border: 2px solid var(--signal-espionage-deep);
    padding: 0.22rem;
  }

  .portrait-frame.unmasked-frame {
    border: 2px solid var(--signal-medusa);
  }

  .paperclip {
    position: absolute;
    top: -0.95rem;
    right: 0.65rem;
    width: 1.15rem;
    height: 2.15rem;
    color: var(--ink-paper-muted);
    pointer-events: none;
  }

  .portrait-img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 18%;
  }

  .portrait-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    background: color-mix(in srgb, var(--surface-desk) 88%, var(--surface-manila));
    color: var(--ink-primary);
  }

  .fallback-icon {
    width: 2.8rem;
    height: 2.8rem;
    color: var(--speaker-accent);
  }

  .fallback-mono {
    font-family: var(--font-display);
    font-size: 1.25rem;
    font-weight: 800;
    letter-spacing: 0.14em;
    color: var(--ink-primary);
  }

  .speaker-caption {
    display: flex;
    flex-direction: column;
    gap: 0.12rem;
  }

  .speaker-name {
    font-size: 0.86rem;
    font-weight: 700;
    color: var(--ink-paper);
    line-height: 1.2;
  }

  .speaker-title {
    font-size: 0.72rem;
    color: var(--ink-paper-muted);
    line-height: 1.25;
  }

  .live-meter {
    margin-top: 0.25rem;
    display: inline-flex;
    align-items: flex-end;
    gap: 0.16rem;
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--paper-accent);
  }

  .live-meter i {
    display: block;
    width: 2px;
    height: 0.72rem;
    background: var(--paper-accent);
    transform-origin: bottom;
    animation: meter-bar 620ms var(--ease-mechanical) infinite alternate;
  }

  .live-meter i:nth-child(2) {
    animation-delay: 140ms;
  }

  .live-meter i:nth-child(3) {
    animation-delay: 280ms;
  }

  .live-meter i:nth-child(4) {
    animation-delay: 90ms;
  }

  .live-meter span {
    margin-left: 0.25rem;
  }

  @keyframes meter-bar {
    from {
      transform: scaleY(0.28);
    }
    to {
      transform: scaleY(1);
    }
  }

  .dialogue-col {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    min-width: 0;
    min-height: 13.5rem;
  }

  .line-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  .callsign {
    font-weight: 700;
    color: var(--paper-accent);
  }

  .line-counter {
    font-variant-numeric: tabular-nums;
  }

  .line-copy {
    flex: 1;
    display: flex;
    align-items: flex-start;
    width: 100%;
    padding: 0.9rem 1rem;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 16%, transparent);
    background: color-mix(in srgb, var(--surface-security-paper) 62%, transparent);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
  }

  .sheet.kind-sabik-note .line-copy {
    border-style: dashed;
    background: color-mix(in srgb, var(--surface-manila) 45%, transparent);
  }

  .speech-text {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 1.02rem;
    line-height: 1.62;
    color: var(--ink-paper);
  }

  .sheet-controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.65rem;
    padding-top: 0.55rem;
    border-top: 1px solid var(--border-paper);
  }

  .pips {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .pip {
    width: 1.35rem;
    height: 0.32rem;
    padding: 0;
    border: 0;
    background: color-mix(in srgb, var(--ink-paper) 22%, transparent);
    cursor: pointer;
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  .pip.seen {
    background: color-mix(in srgb, var(--paper-accent) 52%, transparent);
  }

  .pip.current {
    background: var(--paper-accent);
  }

  .control-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.42rem;
  }

  .btn {
    padding: 0.42rem 0.85rem;
    border: 1px solid var(--ink-paper);
    font-family: var(--font-ui);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      opacity var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .btn.primary {
    background: var(--ink-paper);
    color: var(--surface-manila);
  }

  .btn.primary:hover {
    opacity: 0.86;
  }

  .btn.ghost {
    background: transparent;
    border-color: var(--border-paper);
    color: var(--ink-paper);
  }

  .btn.ghost:hover {
    background: color-mix(in srgb, var(--ink-paper) 8%, transparent);
    border-color: var(--ink-paper);
  }

  .btn.ghost.voice-off {
    color: var(--ink-paper-muted);
    border-style: dashed;
  }

  .btn.small {
    padding: 0.24rem 0.55rem;
    font-size: 0.68rem;
  }

  .scan-sheet {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem;
    background: var(--surface-panel-solid);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-lifted);
  }

  .scan-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    letter-spacing: 0.1em;
    color: var(--ink-muted);
  }

  .scan-head .btn.ghost {
    color: var(--ink-primary);
    border-color: var(--border-strong);
  }

  .scan-img {
    display: block;
    width: 100%;
    max-height: 24rem;
    object-fit: contain;
    background: var(--surface-desk);
  }

  .peek-dock {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.65rem 0.9rem;
    background: var(--surface-panel);
    border: 1px solid var(--signal-attention);
    box-shadow: var(--shadow-lifted);
    color: var(--ink-primary);
  }

  .peek-meta {
    display: flex;
    flex-direction: column;
    gap: 0.08rem;
  }

  .peek-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .peek-meta strong {
    font-family: var(--font-display);
    font-size: 1.05rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .peek-dock .btn.primary {
    background: var(--signal-attention);
    border-color: var(--signal-attention);
    color: var(--surface-desk);
  }

  @media (max-width: 720px) {
    .sheet-body {
      grid-template-columns: minmax(0, 1fr);
    }

    .portrait-col {
      flex-direction: row;
      align-items: center;
    }

    .portrait-frame {
      width: 4.75rem;
      flex: none;
    }

    .dossier-layout.with-scan {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
