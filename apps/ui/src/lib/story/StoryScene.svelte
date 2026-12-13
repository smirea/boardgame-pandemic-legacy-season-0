<script lang="ts" module>
  import { readPalette } from "#lib/scene/palette.ts";
  let sharedPalette: ReturnType<typeof readPalette> | undefined;
</script>

<script lang="ts">
  import { ownsRetryFocus } from "#lib/surfaces/retryFocus.ts";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { useCovers } from "@stefan.inc/boardgame-engine/svelte";
  import { setContext, untrack } from "svelte";
  import AssessmentSlip from "#lib/files/AssessmentSlip.svelte";
  import AudioMixer from "#lib/audio/AudioMixer.svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { CharacterId, CharacterPose } from "#lib/characters/cast.ts";
  import CastPortrait from "#lib/characters/CastPortrait.svelte";
  import type { StorySceneProps } from "#lib/game/surfaces.ts";
  import { actor, liveMotion, watchLayout } from "#lib/motion/layout.svelte.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import { provideReading } from "#lib/tutorial/reading.svelte.ts";
  import { ruleTerms } from "#lib/tutorial/terms.ts";
  import NotePanel from "#lib/tutorial/NotePanel.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import ReadingPrint from "./ReadingPrint.svelte";
  import { sheetCount } from "./boxPlan.ts";
  import { storyLine } from "./reading.ts";
  import { briefingCopy, nextAction, readingTitle } from "./digital.ts";

  let { reading, line, sheet, assessment, speed = 1, narrator, onadvance, autoplayVoice = true, paused = false, restored = false }: StorySceneProps & { restored?: boolean } = $props();
  const palette = sharedPalette ??= readPalette();
  const current = $derived(storyLine(reading.ref, line));
  const documentKey = $derived(`${reading.id}/${reading.ref}`);
  const id = $derived(`${documentKey}/${line}`);
  const position = $derived(`${id}/${sheet ?? 0}`);
  const moreSheets = $derived(sheet !== undefined && sheet + 1 < sheetCount(reading));
  let page = $state(0);
  let paper = $state<ReturnType<typeof ReadingPrint>>();
  const localPage = $derived(paper?.hasLocalPage());
  const advanceKey = $derived(`${position}/${page}/${localPage}`);
  const reviewing = $derived(sheet !== undefined && page < sheet);
  let previousSheet = untrack(() => sheet);
  $effect(() => {
    if (sheet && (campaign?.moving() ?? true) && previousSheet !== undefined && sheet > previousSheet) soundscape.playFoley("paper-slide");
    previousSheet = sheet;
  });
  const portrait = $derived(current?.pose && !current.memo ? current.pose : undefined);
  const copy = $derived(current && briefingCopy(reading, line));
  const conversation = $derived(!!portrait && !assessment && !!copy?.conversation);
  const related = $derived(copy?.detail ? ruleTerms(copy.detail).map(term => term.topic) : []);
  const recorded = $derived(!portrait && !!current?.line.voiceUrl);
  let captionInPrint = $state(false);
  const printed = $derived(!conversation && captionInPrint);
  let openMixer = $state<HTMLElement>();
  const covered = $derived(paused || !!openMixer);
  const campaign = liveMotion();
  // Autoplay runs before the tutorial reader samples the player, so a voiced line waits for its spoken cue.
  $effect(() => {
    const moment = id;
    if (autoplayVoice && !restored) untrack(() => { if (!sheet && soundscape.unlocked && (campaign?.moving() ?? true)) replay(); });
    return () => {
      if (soundscape.auditioningBeatId === moment) soundscape.stopVoice();
    };
  });
  const reader = provideReading(() => ({ id, ref: reading.ref, line, voiceUrl: current?.line.voiceUrl, paused: covered, related }));
  const annotated = $derived(reader.entries.length > 0);
  const solo = $derived(!assessment && !annotated && !portrait);
  const speaking = $derived(soundscape.auditioningBeatId === id);
  const voiceFailed = $derived(current?.line.voiceUrl === soundscape.voiceError);
  let scene = $state<HTMLElement>();
  type Picture = { speaker: CharacterId; name: string; pose: CharacterPose; written: boolean; ready: boolean };
  let pictures = $state<Picture[]>([]);
  const incoming = $derived(pictures.at(-1));
  const onStage = $derived(incoming?.ready ? [incoming] : pictures);
  $effect.pre(() => {
    const pose = portrait;
    const speaker = current;
    const replace = restored || (campaign && !campaign.moving());
    untrack(() => {
      if (!pose || !speaker) {
        pictures = [];
        return;
      }
      const next = pictures.find(p => p.pose.src === pose.src) ?? {
        speaker: speaker.actor.id, name: speaker.actor.name, pose, written: false, ready: false,
      };
      next.written = speaker.medium !== null;
      const last = !replace && !next.ready && pictures.findLast(p => p.ready);
      pictures = last ? [last, next] : [next];
    });
  });

  const change = () => [position, incoming?.ready, conversation, annotated, captionInPrint, page];
  const prepare = campaign?.prepare ?? watchLayout(() => scene, change, {
    frame: () => position, speed: () => speed, reduced: () => soundscape.prefersReduced, quiet: () => restored,
  });
  setContext("prepareReading", prepare);
  if (campaign) {
    $effect.pre(() => {
      change();
      untrack(prepare);
    });
  }
  const mixer = $props.id();
  const covers = useCovers();
  let retry = $state<HTMLButtonElement>();
  let sound: HTMLButtonElement;

  $effect.pre(() => {
    if (!soundscape.recordingsFailed && ownsRetryFocus(retry)) sound.focus({ preventScroll: true });
  });

  $effect(() => {
    const current = openMixer;
    if (paused) {
      current?.hidePopover();
      return;
    }
    if (current) return covers?.add(() => {
      current.hidePopover();
      sound.focus({ preventScroll: true });
    });
  });
  let submitted = $state.raw<{ position: string; advance: () => void }>();
  let pressedFor: string | undefined;
  let lastAdvance = -Infinity;

  $effect.pre(() => {
    if (submitted && (submitted.advance !== onadvance || submitted.position !== position)) submitted = undefined;
  });

  function advance(event: MouseEvent) {
    const origin = pressedFor;
    pressedFor = undefined;
    if ((origin && origin !== advanceKey) || !!submitted) return;
    // The host can replace a line between the two presses of one gesture.
    if (event.timeStamp - lastAdvance < 200) return;
    lastAdvance = event.timeStamp;
    if (localPage) {
      paper?.move(1);
      if (!onadvance && !paper?.hasLocalPage()) paper?.focusPrevious();
      return;
    }
    if (reviewing) {
      prepare(true);
      page = sheet!;
      if (!onadvance) paper?.focusPrevious();
      soundscape.playFoley("paper-slide");
      return;
    }
    if (!onadvance) return;
    submitted = { position, advance: onadvance };
    onadvance();
  }

  function replay() {
    if (current?.line.voiceUrl) soundscape.playStoryVoice(current.actor.id, id, current.line.voiceUrl);
  }
</script>

{#snippet cast()}
  {#if incoming}
    <div class="cast">
      {#each onStage as picture (picture.pose.src)}
        {@const waiting = picture !== incoming}
        <div class="picture" class:posed={picture.ready} class:explaining={annotated} class:written={picture.written} data-speaker={picture.speaker}
          class:standby={waiting && picture.speaker !== incoming.speaker} aria-hidden={waiting || undefined} inert={waiting}
          data-motion={picture.ready ? actor("portrait", picture.speaker) : undefined}>
          <CastPortrait pose={picture.pose} name={picture.name} bind:ready={picture.ready} />
        </div>
      {/each}
    </div>
  {/if}
{/snippet}

<section
  bind:this={scene} data-story-scene data-choreography={campaign ? undefined : ""}
  class="scene" class:conversation class:solo class:reduced={soundscape.prefersReduced} data-speaker={current?.actor.id}
  aria-label={readingTitle(reading)} style:background-image={`url(${deskBackdropUrl(palette)})`}
  {@attach feedback("StoryScene", () => ({ ref: reading.ref, line }))}
>
  {#if conversation}
    {@render cast()}
  {:else}
    <div class="print" data-ping={`reading:${reading.ref}`}>
      {#key `${documentKey}/${!current && !assessment}`}
        <ReadingPrint bind:this={paper} {reading} {line} {sheet} bind:page {palette} {current} introduce={!current && !assessment} paused={covered} bind:captionInPrint />
      {/key}
    </div>
  {/if}
  <div class="stage" class:scoring={assessment && portrait}>
    {#if assessment}
      <div class="tally" data-ping={`assessment:${assessment.which}`} data-motion={actor("sheet", assessment.which)}>
        {#key assessment.which}<AssessmentSlip score={assessment} {palette} {speed} animate={!soundscape.prefersReduced && (campaign?.moving() ?? true)} />{/key}
      </div>
    {/if}
    {#if !conversation}{@render cast()}{/if}
    {#if current && (portrait || recorded || annotated)}
      <div class="dialogue">
        <NotePanel {palette} above />
        {#key id}
        <article data-ping={`dialogue:${reading.ref}:${line}`} data-motion={actor("dialogue", id)} aria-live="polite" aria-atomic="true">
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
          <p class:sr-only={printed} class:long={current.line.text.length > 350}>
            {#if printed}{current.line.text}{:else}<RulesCopy text={current.line.text} help quoted />{/if}
          </p>
        </article>
        {/key}
      </div>
    {/if}
    <footer data-motion={actor("panel", "transport")}>
      {#if current?.line.voiceUrl}
        <button type="button" disabled={!soundscape.canSpeak} onclick={replay}>{voiceFailed ? "Retry voice" : "Replay line"}</button>
        {#if speaking}
          <button type="button" onclick={() => soundscape.stopVoice()}>{soundscape.voiceLoading ? "Cancel loading" : "Stop voice"}</button>
        {:else if voiceFailed}
          <span role="alert">Voice unavailable</span>
        {/if}
      {/if}
      {#if soundscape.recordingsFailed}
        <button bind:this={retry} type="button" aria-disabled={soundscape.retryingRecordings} onclick={() => soundscape.retryRecordings()}>
          {soundscape.retryingRecordings ? "Loading sound…" : "Retry score & effects"}
        </button>
      {/if}
      <button bind:this={sound} data-story-sound type="button" popovertarget={mixer}>{soundscape.muted ? "Muted" : "Sound"}</button>
      <div data-table-modal tabindex="-1" popover="auto" id={mixer} onbeforetoggle={event => openMixer = event.newState === "open" ? event.currentTarget : undefined}>
        <AudioMixer />
      </div>
      {#if narrator}
        <span class="narrator" role="status" data-ping="story:narrator">Narration Master <strong>{narrator}</strong></span>
      {/if}
      {#if onadvance || reviewing || localPage}
        <button type="button" class="advance" data-story-advance data-ping="story:advance" data-ping-fallback="story:narrator" aria-keyshortcuts="Space" aria-disabled={!!submitted}
          onpointerdown={() => pressedFor = advanceKey}
          onkeydown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            if (event.repeat) event.preventDefault();
            else pressedFor = advanceKey;
          }}
          onclick={advance}>
          {reviewing ? "Return to shared page" : moreSheets || localPage ? "Turn page" : current && line + 1 < current.beat.dialogue.length ? "Next line" : nextAction(reading.ref)} →
        </button>
      {/if}
    </footer>
  </div>
</section>

<style>
  .scene {
    display: grid; grid-template-columns: 46% minmax(0, 1fr); gap: var(--space-6);
    width: 100%; height: 100%; padding: var(--space-6); overflow: clip; background-size: cover;
    isolation: isolate; position: relative;
  }
  .scene, .picture { --accent: var(--surface-saffron); }
  [data-speaker=morris] { --accent: var(--surface-vermilion); }
  [data-speaker=sabik] { --accent: var(--light-window); }
  .scene::before {
    content: ""; position: absolute; inset: 0; z-index: -1; background: var(--surface-lagoon);
    clip-path: polygon(66% 0,100% 0,100% 100%,42% 100%); opacity: 0.62; transition: opacity var(--duration-standard) var(--ease-mechanical);
  }
  .scene.solo::before { opacity: 0; }
  .conversation { grid-template-columns: minmax(0, 39%) minmax(0, 1fr); gap: 0; padding: var(--space-10); }
  .conversation .cast { margin-bottom: calc(-1 * var(--space-10)); }
  .conversation .picture { margin-top: var(--space-6); }
  .conversation .stage { align-self: end; padding-bottom: var(--space-6); max-width: 55rem; }
  .conversation article { padding: var(--space-6) var(--space-8); }
  .conversation footer { padding: 0 var(--space-8) var(--space-6); }
  .conversation p { white-space: pre-line; }
  .print, .cast, .picture { min-height: 0; min-width: 0; }
  .stage { display: grid; grid-template-rows: minmax(0, 1fr) auto auto; min-height: 0; }
  .dialogue { grid-row: 2; position: relative; }
  .stage footer { grid-row: 3; }
  .tally { display: grid; align-items: center; justify-content: center; }
  .scoring { grid-template-columns: max-content minmax(0, 1fr); column-gap: var(--space-4); }
  .scoring .dialogue, .scoring footer { grid-column: 1 / -1; }
  .cast { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .picture { grid-area: 1 / 1; position: relative; isolation: isolate; margin-top: var(--space-8); display: grid; place-items: center; grid-template-rows: minmax(0, 1fr); container-type: size; }
  .picture.explaining { margin-top: var(--space-3); }
  .picture.standby { filter: saturate(0.4) brightness(0.65); transition: filter var(--duration-standard) var(--ease-mechanical); }
  .picture :global(.image) { transition: none; }
  .picture :global(.notice) { place-self: end center; margin-bottom: var(--space-4); }
  .picture.posed::before { content: ""; position: absolute; width: min(86cqw, 93cqh); aspect-ratio: 1;
    border-radius: 50%; background: var(--accent); z-index: -1; }
  .written :global(img) { filter: sepia(0.75) contrast(1.15); }
  article:has(.tape) { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: var(--space-4); }
  .tape {
    grid-row: 1 / 3; width: 4.75rem; align-self: start; aspect-ratio: 1.9; display: flex; align-items: center; justify-content: space-evenly;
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
  .narrator { margin-left: auto; text-align: right; font-size: var(--font-size-label); color: var(--light-window); }
  .narrator strong { display: block; color: var(--ink-primary); font-size: var(--font-size-body); overflow-wrap: anywhere; }
  .narrator + button.advance { margin-left: var(--space-2); }
  button.advance { min-width: 8rem; margin-left: auto; background: var(--surface-saffron); color: var(--ink-paper); font-weight: 600; }
  button.advance:hover { background: var(--signal-attention); color: var(--ink-paper); }
  button.advance[aria-disabled=true] { cursor: progress; background: var(--surface-manila-deep); }
  [popover] { margin: auto; width: 21rem; box-shadow: var(--shadow-document); }
  .solo { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-1); }
  .solo .print { width: min(100%, 65rem); justify-self: center; }
  .solo .stage { display: block; width: calc(54% - var(--space-6)); justify-self: end; }
</style>
