<script lang="ts">
  import { createMilestoneScenario, readingForPlayers, type ReadingEntry } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { onMount } from "svelte";
  import AudioMixer from "#lib/audio/AudioMixer.svelte";
  import { DEFAULT_AUDIO_SNAPSHOT, type AudioPeriod } from "#lib/audio/contract.ts";
  import { FOLEY_CATALOG, STINGER_CATALOG, soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { PERIOD_SCORES } from "#lib/audio/theory.ts";
  import CastPortrait from "#lib/characters/CastPortrait.svelte";
  import { CAST_ROSTER } from "#lib/characters/cast.ts";
  import { voiceManifest } from "#lib/characters/voices.generated.ts";
  import { readPalette } from "#lib/scene/palette.ts";
  import ReadingPrint from "#lib/story/ReadingPrint.svelte";
  import StoryScene from "#lib/story/StoryScene.svelte";
  import { getReadingDisposition, normalizeReadingRef } from "#lib/story/dispositions.ts";
  import { storyLine } from "#lib/story/reading.ts";
  import { catalog, lines, readings } from "./readings.ts";

  const sections = ["legacy", "operations", "debrief", "box", "door", "room", "system", "rule", "cast", "sound", "recordings"] as const;
  const periods = Object.keys(PERIOD_SCORES) as AudioPeriod[];
  const clips = new Map(lines.map((item) => [item.line.voiceUrl, item]));
  const extras = Object.entries(voiceManifest).filter(([, clip]) => !clips.has(clip.src));
  let browser = $state<HTMLElement>();
  let query = $state("");
  let history = $state.raw<readonly ReadingEntry[]>([]);
  let reading = $state.raw(readings.find((entry) => entry.ref === "legacy/00-01")!);
  let line = $state(0);
  let revision = $state(0);
  let readOnly = $state(false);
  let filed = $state(false);
  const isPackage = $derived(reading.kind === "box" || reading.kind === "door");
  const palette = readPalette();
  let autoplayVoice = $state(true);
  let complete = $state(false);
  let hold = $state(false);
  let requests = $state(0);
  const current = $derived(storyLine(reading.ref, line));
  const position = $derived(history.indexOf(reading));
  const matches = $derived(readings.filter((entry) => {
    const term = query.trim().toLowerCase();
    return [entry.ref, entry.title, entry.text].some((s) => s.toLowerCase().includes(term)) ||
      entry.ref === normalizeReadingRef(term);
  }));

  function jump(id: string) {
    browser?.querySelector(`[data-jump="${id}"]`)?.scrollIntoView({ block: "start" });
  }

  function show(entry: ReadingEntry, index = 0, sequence: readonly ReadingEntry[] = []) {
    soundscape.stopVoice();
    requests = 0;
    complete = false;
    if (reading === entry && line === index) revision++;
    history = sequence;
    reading = entry;
    line = index;
    const hint = storyLine(entry.ref, index)?.beat.moodHint;
    if (hint) soundscape.setPeriod(hint);
  }

  function advance() {
    requests = 0;
    if (current && line + 1 < current.beat.dialogue.length) line++;
    else if (history[position + 1]) show(history[position + 1]!, 0, history);
    else {
      soundscape.stopVoice();
      complete = true;
    }
  }

  function requestAdvance() {
    if (hold) requests++;
    else advance();
  }

  function finale(branch: "finished-cia" | "finished-sabik") {
    const entries = createMilestoneScenario(branch).state.world.campaign.readings;
    show(entries.find((entry) => entry.ref.endsWith("12-06"))!, 0, entries);
  }

  function score(period: AudioPeriod) {
    soundscape.setPeriod(period);
    soundscape.startScore();
  }

  onMount(() => {
    soundscape.setPeriod("prologue");
    return () => {
      soundscape.stopVoice();
      soundscape.stopScore();
      soundscape.updateSnapshot(DEFAULT_AUDIO_SNAPSHOT);
      soundscape.hushForReplay(1);
      soundscape.prefersReduced = prefersReducedMotion();
    };
  });
</script>

<main>
  <aside>
    <nav>
      <form onsubmit={(event) => {
        event.preventDefault();
        const first = matches.find((entry) => entry.ref === normalizeReadingRef(query)) ?? matches[0];
        if (first) {
          jump(first.ref);
          if (getReadingDisposition(first.ref) !== "decoy") show(first);
        }
      }}>
        <input type="search" autocomplete="off" placeholder="Find a reference or phrase" aria-label="Find a reading" bind:value={query} />
        <button disabled={!matches.length}>Find ({matches.length})</button>
      </form>
      <div class="links">
        {#each sections as section (section)}
          <button type="button" onclick={() => jump(section)}>{section}</button>
        {/each}
      </div>
    </nav>
    <div class="browser" bind:this={browser}>
      {#each Object.entries(catalog) as [kind, items] (kind)}
        <h2 data-jump={kind}>{kind} · {items.length}</h2>
        {#each items as item (item.ref)}
          {@const disposition = getReadingDisposition(item.ref)}
          {@const decoy = disposition === "decoy"}
          {@const beat = !decoy && storyLine(item.ref, 0)?.beat}
          <div data-jump={item.ref}>
            <button type="button" disabled={decoy} aria-pressed={reading.ref === item.ref} onclick={() => show(item)}>
              <b>{item.ref}</b>
              {#if beat}
                {beat.dialogue.map((part) => part.speaker).join(" → ")} · {beat.voiceUrl ? beat.pacing : "written"}
              {:else if item.ref.includes("end-of-")}
                divider
              {:else}
                {disposition}
              {/if}
            </button>
            {#if decoy}<p>{item.text}</p>{/if}
          </div>
        {/each}
      {/each}
      <h2 data-jump="cast">Cast & poses</h2>
      {#each CAST_ROSTER as actor (actor.id)}
        <h3>{actor.name}</h3>
        <div class="poses">
          {#each actor.poses ?? [] as pose (pose.id)}
            <figure>
              <div><CastPortrait {pose} name={actor.name} /></div>
              <figcaption>{pose.id}</figcaption>
            </figure>
          {:else}
            Off camera
          {/each}
        </div>
      {/each}
      <h2 data-jump="sound">Sound</h2>
      <AudioMixer />
      <h3>Score · {periods.length}</h3>
      {#each periods as period (period)}
        <button type="button" disabled={soundscape.recordingsFailed} aria-pressed={soundscape.playing && soundscape.period === period} onclick={() => score(period)}>
          <b>{period}</b> {PERIOD_SCORES[period].bpm} bpm
        </button>
      {/each}
      <h3>Stingers · {STINGER_CATALOG.length}</h3>
      {#each STINGER_CATALOG as cue (cue.id)}
        <button type="button" onclick={() => soundscape.playStinger(cue.id)}>{cue.label}</button>
      {/each}
      <h3>Foley · {FOLEY_CATALOG.length}</h3>
      {#each FOLEY_CATALOG as cue (cue.id)}
        <button type="button" onclick={() => soundscape.playFoley(cue.id)}>
          <b>{cue.label}</b> {cue.family}<br />{cue.detail}
        </button>
      {/each}
      <h2 data-jump="recordings">Dialogue · {lines.length} lines</h2>
      {#each lines as item (`${item.reading.ref}/${item.index}`)}
        <button type="button" onclick={() => show(item.reading, item.index)}>
          <b>{item.reading.ref} · {item.index}</b> {item.actor.id} {item.pose?.id ?? ""}
          <br />{item.line.voiceUrl ?? "Written only"}<br />{item.line.text}
        </button>
      {/each}
      <h3>Outside the story · {extras.length}</h3>
      {#each extras as [key, clip] (key)}
        {@const member = CAST_ROSTER.find((actor) => actor.id === clip.speaker)!}
        <button type="button" disabled={!soundscape.canSpeak} aria-pressed={soundscape.auditioningBeatId === key}
          onclick={() => soundscape.auditionVoice(member.id, key)}>
          <b>{key}</b> {member.name}<br />
          {#if soundscape.voiceError === clip.src}<span role="alert">Voice unavailable · Retry</span><br />{/if}
          {member.beats.find((beat) => beat.id === key)?.line ?? "Intelligence file slip · automatic"}
        </button>
      {/each}
    </div>
  </aside>

  <div class="bench">
    <header>
      <strong>{reading.ref} · line {line}</strong>
      <label><input type="checkbox" bind:checked={autoplayVoice} /> Autoplay voice</label>
      <label><input type="checkbox" bind:checked={readOnly} /> Read only</label>
      {#if isPackage}
        <label><input type="checkbox" bind:checked={filed} /> Filed copy</label>
      {/if}
      <label><input type="checkbox" bind:checked={soundscape.prefersReduced} disabled={prefersReducedMotion()} /> Reduced motion</label>
      <button type="button" onclick={() => { revision++; complete = false; requests = 0; }}>Rejoin</button>
      <label><input type="checkbox" bind:checked={hold} disabled={requests > 0} /> Hold advances</label>
      {#if hold}
        <button type="button" disabled={!requests} onclick={advance}>Deliver ({requests})</button>
      {/if}
      <button type="button" onclick={() => finale("finished-cia")}>CIA ending</button>
      <button type="button" onclick={() => finale("finished-sabik")}>Sealed ending</button>
      {#if complete}<strong>Advance received</strong>{/if}
    </header>
    {#key revision}
      {#if filed && isPackage}
        {#key reading}
          <div class="filed"><ReadingPrint reading={readingForPlayers(reading, line)} {line} {palette} /></div>
        {/key}
      {:else}
        <StoryScene reading={readingForPlayers(reading, line)} {line} {autoplayVoice} onadvance={readOnly || complete ? undefined : requestAdvance} />
      {/if}
    {/key}
    {#if history.length}
      <div class="history">
        <span>Seed 42 · {position + 1}/{history.length}</span>
        <select aria-label="Campaign history" value={position} onchange={(e) => show(history[Number(e.currentTarget.value)]!, 0, history)}>
          {#each history as entry, index (entry.id)}
            <option value={index}>{entry.id} · {entry.title}</option>
          {/each}
        </select>
      </div>
    {/if}
    <footer>
      <button type="button" disabled={soundscape.recordingsFailed} onclick={() => soundscape.toggleScore()}>{soundscape.playing ? "Stop" : "Start"} score</button>
      <button type="button" onclick={() => soundscape.toggleMute()}>{soundscape.muted ? "Unmute" : "Mute"}</button>
      <button type="button" disabled={!soundscape.voicePlaying} onclick={() => soundscape.stopVoice()}>Silence</button>
      <label>Threat <select value={soundscape.snapshot.threatLevel} onchange={(e) => soundscape.updateMix({ threatLevel: Number(e.currentTarget.value) as 2 | 3 | 4 })}>
        {#each [2, 3, 4] as level (level)}<option>{level}</option>{/each}
      </select></label>
      <label>Replay <select value={soundscape.replaySpeed} onchange={(e) => soundscape.hushForReplay(Number(e.currentTarget.value))}>
        {#each [1, 2, 4] as rate (rate)}<option value={rate}>{rate}×</option>{/each}
      </select></label>
      <span>{soundscape.unlocked ? soundscape.period : "Awaiting gesture"} · {soundscape.voicePlaying ? soundscape.auditioningCast : "No voice"} · music {Math.round(soundscape.musicDuck * 100)}%</span>
      <meter aria-label="Output" min="0" max="1" value={soundscape.meterLevel}></meter>
    </footer>
  </div>
</main>

<style>
  main { display: grid; grid-template-columns: 21rem minmax(0, 1fr); height: 100%; font-size: var(--font-size-body); }
  aside, .bench { display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: 0; }
  .filed { place-self: center; width: 44rem; height: 66vh; }
  aside { border-right: 1px solid var(--border-strong); }
  .browser { overflow: auto; }
  header, footer, .links, .history, form { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  nav, header, footer, .history { padding: var(--space-2); background: var(--surface-chrome); font-size: var(--font-size-label); }
  form { margin-bottom: var(--space-2); }
  input[type=search] { min-width: 0; flex: 1; }
  button, input[type=search], select { padding: var(--space-1) var(--space-2); background: var(--surface-desk); }
  button, select { cursor: pointer; }
  button:disabled { cursor: default; color: var(--ink-muted); }
  button:enabled:hover, button[aria-pressed=true] { color: var(--signal-attention); background: var(--wash-subtle); }
  .links { gap: var(--space-1); text-transform: capitalize; }
  h2, h3, p, .browser > button, .browser > div > button { text-align: left; padding: var(--space-2) var(--space-3); width: 100%; }
  .browser > button, .browser > div > button { font-size: var(--font-size-label); border-bottom: 1px solid var(--border-subtle); overflow-wrap: anywhere; }
  h2 { text-transform: capitalize; font-size: var(--font-size-sheet-title); background: var(--surface-chrome); }
  b { margin-right: var(--space-2); }
  .poses { display: flex; text-align: center; }
  figure { width: 33%; }
  .history select { max-width: 42rem; }
  meter { width: 5rem; }
</style>
