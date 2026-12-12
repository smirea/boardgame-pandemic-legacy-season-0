<script lang="ts" module>
  import { readPalette } from "#lib/scene/palette.ts";
  let sharedPalette: ReturnType<typeof readPalette> | undefined;
</script>

<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { useCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { onMount, untrack } from "svelte";
  import AssessmentSlip from "#lib/files/AssessmentSlip.svelte";
  import AudioMixer from "#lib/audio/AudioMixer.svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import CastPortrait from "#lib/characters/CastPortrait.svelte";
  import type { StorySceneProps } from "#lib/game/surfaces.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import { provideReading } from "#lib/tutorial/reading.svelte.ts";
  import RuleCard from "#lib/tutorial/RuleCard.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import ReadingPrint from "./ReadingPrint.svelte";
  import { sheetCount } from "./boxPlan.ts";
  import { storyLine } from "./reading.ts";

  let { reading, line, sheet, assessment, speed = 1, onadvance, autoplayVoice = true, paused = false }: StorySceneProps = $props();
  const palette = sharedPalette ??= readPalette();
  const current = $derived(storyLine(reading.ref, line));
  const id = $derived(`${reading.id}/${reading.ref}/${line}`);
  const position = $derived(`${id}/${sheet ?? 0}`);
  const moreSheets = $derived(sheet !== undefined && sheet + 1 < sheetCount(reading));
  let page = $state(0);
  const reviewing = $derived(sheet !== undefined && page < sheet);
  let previousSheet = untrack(() => sheet);
  $effect(() => {
    if (sheet && previousSheet !== undefined && sheet > previousSheet) soundscape.playFoley("paper-slide");
    previousSheet = sheet;
  });
  const portrait = $derived(current?.pose && !current.memo ? current.pose : undefined);
  const recorded = $derived(!portrait && !!current?.line.voiceUrl);
  let portraitInPrint = $state(false);
  let captionInPrint = $state(false);
  let scan = $state(false);
  const reader = provideReading(() => ({ id, ref: reading.ref, line, paused }));
  const annotated = $derived(reader.entries.length > 0);
  const solo = $derived(!assessment && !annotated && (!portrait || portraitInPrint));
  const hiddenCaption = $derived(captionInPrint && !(scan && annotated));
  const speaking = $derived(soundscape.auditioningBeatId === id);
  const voiceFailed = $derived(current?.line.voiceUrl === soundscape.voiceError);
  const stage = new Stage();
  const paper = $derived(stage.poses.paper?.p ?? 0);
  const entrance = $derived(stage.poses.actor?.p ?? 0);
  const mixer = $props.id();
  const covers = useCovers();
  let openMixer = $state<HTMLElement>();
  $effect(() => {
    const current = openMixer;
    if (current) return covers?.add(() => current.hidePopover());
  });
  let submitted = $state<string>();
  let pressedFor: string | undefined;
  let lastAdvance = -Infinity;

  $effect(() => { stage.speed = speed; });
  onMount(() => attachStageRaf(stage));

  $effect.pre(() => {
    if (!onadvance || submitted !== position) submitted = undefined;
  });

  function advance(event: MouseEvent) {
    const origin = pressedFor;
    pressedFor = undefined;
    if (!onadvance || (origin && origin !== position) || submitted === position) return;
    // The host can replace a line between the two presses of one gesture.
    if (event.timeStamp - lastAdvance < 200) return;
    lastAdvance = event.timeStamp;
    if (reviewing) {
      page = sheet!;
      soundscape.playFoley("paper-slide");
      return;
    }
    submitted = position;
    onadvance();
  }

  function replay() {
    if (current?.line.voiceUrl) soundscape.playStoryVoice(current.actor.id, id, current.line.voiceUrl);
  }

  function dismissNote(event: KeyboardEvent) {
    if (event.key !== "Escape" || !reader.active || event.defaultPrevented || paused) return;
    event.preventDefault();
    reader.dismiss();
  }

  $effect(() => {
    const moment = id;
    const reduced = soundscape.prefersReduced;
    untrack(() => {
      stage.reset();
      stage.add("paper", { p: reduced ? 1 : 0 });
      stage.add("actor", { p: reduced ? 1 : 0 });
      if (reduced) return;
      const ms = { routine: 160, beat: 220, setpiece: 300, showstopper: 420 }[current?.beat.pacing ?? "routine"];
      stage.play({ name: moment, steps: [{ together: [
        { move: "paper", to: { p: 1 }, ms, ease: "toss" },
        { move: "actor", to: { p: 1 }, ms: ms + 60, ease: "snap" },
      ] }] }, "passing");
    });
  });

  $effect(() => {
    const moment = id;
    if (autoplayVoice) untrack(() => { if (!sheet && soundscape.unlocked) replay(); });
    return () => {
      if (soundscape.auditioningBeatId === moment) soundscape.stopVoice();
    };
  });
</script>

<svelte:window onkeydown={dismissNote} />

<section
  class="scene" class:solo class:reduced={soundscape.prefersReduced} data-speaker={current?.actor.id}
  aria-label={reading.title} style:background-image={`url(${deskBackdropUrl(palette)})`}
  {@attach feedback("StoryScene", () => ({ ref: reading.ref, line }))}
>
  <div class="print" style:transform={`translateY(${(1 - paper) * 2}rem) rotate(${(paper - 1) * 4}deg)`} style:opacity={paper}>
    {#key id}
      <ReadingPrint {reading} {line} {sheet} bind:page {palette} {current} bind:captionInPrint bind:portraitInPrint bind:scan />
    {/key}
  </div>
  <div class="stage" class:scoring={assessment && portrait && !portraitInPrint}>
    {#if assessment}
      <div class="tally" style:opacity={entrance} style:transform={`translateY(${(1 - entrance) * 3}rem)`}>
        {#key id}<AssessmentSlip score={assessment} {palette} {speed} animate={!soundscape.prefersReduced} />{/key}
      </div>
    {/if}
    {#if current && portrait && !portraitInPrint}
      <div class="picture" class:explaining={annotated} class:written={current.medium !== null} style:opacity={entrance} style:transform={`translateY(${(1 - entrance) * 3}rem)`}>
        {#key id}
          <CastPortrait pose={portrait} name={current.actor.name} />
        {/key}
      </div>
    {/if}
    {#if current && (portrait || recorded || annotated)}
      <article>
        {#if reader.active}
          {@const index = reader.topics.indexOf(reader.active)}
          <div class="reference" aria-live="polite" aria-atomic="true">
            <RuleCard {palette} topic={reader.active}>
              {#snippet controls()}
                {#if reader.topics.length > 1}
                  <button type="button" aria-label="Previous explanation" disabled={index < 1}
                    onclick={() => reader.select(reader.topics[index - 1]!)}>←</button>
                  <span>{index + 1} / {reader.topics.length}</span>
                  <button type="button" aria-label="Next explanation" disabled={index + 1 === reader.topics.length}
                    onclick={() => reader.select(reader.topics[index + 1]!)}>→</button>
                {/if}
                <button type="button" class="hide" onclick={() => reader.dismiss()}>Close</button>
              {/snippet}
            </RuleCard>
          </div>
        {/if}
        {#if recorded}
          <div class="tape" class:rolling={speaking && !soundscape.voiceLoading && !soundscape.prefersReduced} aria-hidden="true">
            {#each [0, 1] as reel (reel)}
              <div class="reel" data-ambient-animation>
                {#each [0, 120, 240] as angle (angle)}<i style:transform={`rotate(${angle}deg)`}></i>{/each}
              </div>
            {/each}
          </div>
        {/if}
        <h2>
          {current.actor.name}
          {#if current.medium}<small>{current.medium}</small>{/if}
        </h2>
        <p aria-live="polite" aria-atomic="true" class:sr-only={hiddenCaption} class:long={current.line.text.length > 350}>
          {#if hiddenCaption}{current.line.text}{:else}<RulesCopy text={current.line.text} help quoted />{/if}
        </p>
      </article>
    {/if}
    <footer>
      {#if current?.line.voiceUrl}
        <button type="button" disabled={!soundscape.canSpeak} onclick={replay}>{voiceFailed ? "Retry voice" : "Replay line"}</button>
        {#if speaking}
          <button type="button" onclick={() => soundscape.stopVoice()}>{soundscape.voiceLoading ? "Cancel loading" : "Stop voice"}</button>
        {:else if voiceFailed}
          <span role="alert">Voice unavailable</span>
        {/if}
      {/if}
      {#if soundscape.recordingsFailed}
        <button type="button" onclick={() => soundscape.retryRecordings()}>Retry score & effects</button>
      {/if}
      <button type="button" popovertarget={mixer}>{soundscape.muted ? "Muted" : "Sound"}</button>
      <div popover="auto" id={mixer} onbeforetoggle={event => openMixer = event.newState === "open" ? event.currentTarget : undefined}>
        <AudioMixer />
      </div>
      {#if onadvance}
        <button type="button" class="advance" aria-disabled={submitted === position}
          onpointerdown={() => pressedFor = position}
          onkeydown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            if (event.repeat) event.preventDefault();
            else pressedFor = position;
          }}
          onclick={advance}>
          {reviewing ? "Return to shared page" : moreSheets ? "Turn page" : current && line + 1 < current.beat.dialogue.length ? "Next line" : "Continue"} →
        </button>
      {/if}
    </footer>
  </div>
</section>

<style>
  .scene {
    --accent: var(--surface-saffron);
    display: grid; grid-template-columns: 46% minmax(0, 1fr); gap: var(--space-6);
    width: 100%; height: 100%; padding: var(--space-6); overflow: clip; background-size: cover;
    isolation: isolate; position: relative;
  }
  [data-speaker=morris] { --accent: var(--surface-vermilion); }
  [data-speaker=sabik] { --accent: var(--light-window); }
  .scene:not(.solo)::before {
    content: ""; position: absolute; inset: 0; z-index: -1; background: var(--surface-lagoon);
    clip-path: polygon(66% 0,100% 0,100% 100%,42% 100%); opacity: 0.62;
  }
  .print, .picture { min-height: 0; min-width: 0; }
  .stage { display: grid; grid-template-rows: minmax(0, 1fr) auto auto; min-height: 0; }
  .stage article { grid-row: 2; }
  .stage footer { grid-row: 3; }
  .reference { position: absolute; bottom: calc(100% + var(--space-3)); right: 0; width: min(100%, 30rem);
    animation: offer var(--duration-fast) var(--ease-mechanical); }
  .reference button { font-size: var(--font-size-label); padding: var(--space-1) var(--space-3); color: var(--ink-primary); }
  .reference button:disabled { opacity: 0.4; }
  .reference .hide { margin-left: auto; }
  .reference span { font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  @keyframes offer { from { opacity: 0; transform: translateY(0.5rem) rotate(1deg); } }
  .tally { display: grid; align-items: center; justify-content: center; }
  .scoring { grid-template-columns: max-content minmax(0, 1fr); column-gap: var(--space-4); }
  .scoring article, .scoring footer { grid-column: 1 / -1; }
  .picture { margin-top: var(--space-8); display: grid; place-items: center; grid-template-rows: minmax(0, 1fr); container-type: size; }
  .picture.explaining { margin-top: var(--space-3); }
  .picture::before { content: ""; position: absolute; width: min(86cqw, 93cqh); aspect-ratio: 1;
    border-radius: 50%; background: var(--accent); z-index: -1; }
  .written :global(img) { filter: sepia(0.75) contrast(1.15); }
  .tape {
    float: left; width: 4.75rem; margin: 0 var(--space-4) var(--space-1) 0; aspect-ratio: 1.9; display: flex; align-items: center; justify-content: space-evenly;
    background: var(--surface-reference-card); border: 0.15rem solid var(--surface-cover-foil); box-shadow: var(--shadow-document);
    border-radius: var(--space-2);
  }
  .reel { position: relative; width: 42%; aspect-ratio: 1; background: var(--surface-cover-foil); border-radius: 50%;
    border: 0.1rem solid var(--ink-paper); box-shadow: var(--shadow-slip); }
  .reel::before { content: ""; position: absolute; inset: 42%; border-radius: 50%; background: var(--surface-reference-card); }
  i { position: absolute; inset: 8% 37% 65%; background: var(--surface-coffee); border-radius: 50%; transform-origin: 50% 155%; }
  .rolling .reel { animation: roll 4s linear infinite; }
  @keyframes roll { to { transform: rotate(360deg); } }
  .reduced :global(*) { animation: none; transition: none; }
  article, footer { background: var(--surface-desk); padding: var(--space-4) var(--space-6); position: relative; }
  article { display: flow-root; border-top: 0.35rem solid var(--accent); }
  h2 { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--space-3);
    font-size: var(--font-size-overlay-title); font-family: var(--font-display); text-transform: uppercase; line-height: 1.1; }
  small { font-size: var(--font-size-body); color: var(--light-window); }
  p { margin-top: var(--space-2); font-size: var(--font-size-sheet-title); line-height: 1.35; }
  p.long { font-size: var(--font-size-card-title); }
  footer { display: flex; align-items: center; gap: var(--space-2); padding-top: var(--space-3); flex-wrap: wrap; }
  button { padding: var(--space-2) var(--space-3); background: var(--surface-chrome); cursor: pointer; }
  button:enabled:hover { color: var(--signal-attention); }
  button:disabled { color: var(--ink-muted); cursor: default; }
  button.advance { margin-left: auto; background: var(--surface-saffron); color: var(--ink-paper); font-weight: 600; }
  button.advance:hover { background: var(--signal-attention); color: var(--ink-paper); }
  button.advance[aria-disabled=true] { cursor: progress; background: var(--surface-manila-deep); }
  [popover] { margin: auto; width: 21rem; box-shadow: var(--shadow-document); }
  .solo { grid-template-columns: minmax(0, 65rem); justify-content: center; grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-1); }
  .solo .stage { display: block; width: min(100%, 46rem); justify-self: center; }
  .solo .stage:has(p:not(.sr-only)) { width: 100%; }
  .solo footer { padding: var(--space-3); }
</style>
