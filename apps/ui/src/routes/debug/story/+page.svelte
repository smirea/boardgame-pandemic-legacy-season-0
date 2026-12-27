<script lang="ts">
  import { AFFILIATIONS, bareLook, people, peopleIds, createMilestoneScenario, readingForPlayers, type ReadingEntry } from "@repo/game";
  import { REPLAY_SPEEDS } from "@stefan.inc/boardgame-engine";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { printedSide } from "#lib/archive.ts";
  import debriefIndex from "../../../../../../docs/game/records/debrief/index.json";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { assetLabel, contactDeliveries, contactIds, contactReactions, contacts } from "#lib/audio/contacts.ts";
  import { teamDeliveries, teamReactions, teams } from "#lib/audio/teams.ts";
  import { contactPhoto } from "#lib/passports/prints.ts";
  import { deliveries, operativeId, operativeText, profiles, reactions } from "#lib/audio/operatives.ts";
  import AudioMixer from "#lib/audio/AudioMixer.svelte";
  import { DEFAULT_AUDIO_SNAPSHOT, type AudioPeriod, type AudioStateSnapshot } from "#lib/audio/contract.ts";
  import { followsBoard, tension } from "#lib/audio/composer.ts";
  import { MILESTONES, radioLine, type Handler, type Milestone } from "#lib/audio/radio.ts";
  import { FOLEY_CATALOG, RADIO_GAP, RADIO_REPEAT, STINGER_CATALOG, soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { PERIOD_SCORES } from "#lib/audio/theory.ts";
  import CastPortrait from "#lib/characters/CastPortrait.svelte";
  import { CAST_ROSTER } from "#lib/characters/cast.ts";
  import { readPalette } from "#lib/scene/palette.ts";
  import { ordinaryDialogue } from "#lib/session/attendance.ts";
  import ReadingPrint from "#lib/story/ReadingPrint.svelte";
  import StoryScene from "#lib/story/StoryScene.svelte";
  import { readingHandoff } from "#lib/story/digital.ts";
  import { getReadingDisposition, normalizeReadingRef } from "#lib/story/dispositions.ts";
  import { sheetCount } from "#lib/story/boxPlan.ts";
  import { storyLine } from "#lib/story/reading.ts";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";
  import { catalog, extras, lines, readings } from "./readings.ts";

  const sections = ["legacy", "operations", "debrief", "box", "door", "room", "system", "rule", "cast", "operatives", "contacts", "teams", "sound", "radio", "recordings"] as const;
  const periods = Object.keys(PERIOD_SCORES) as AudioPeriod[];
  const milestones = Object.keys(MILESTONES) as Milestone[];
  const presets: Record<string, Partial<AudioStateSnapshot>> = {
    "Quiet table": { period: "act1-espionage" },
    "Last two turns": { period: "act1-espionage", turnsLeft: 2, incidents: 4, agentLoad: 0.75, minCoverLeft: 1 },
    "Escalation": { period: "medusa-dawn", escalationActive: true, diseaseLoad: 0.8, outbreaks: 2, resolvingThreats: true },
    "Infiltration": { period: "infiltration", inInfiltration: true, pursuitCities: 5, satellitesActive: 2, threatLevel: 3 },
    "Upkeep": { period: "upkeep" },
  };
  const accents = $state<Record<string, (typeof AFFILIATIONS)[number]>>({});
  let handler = $state<Handler | null>("coop");
  let cooldown = $state(false);
  const pressure = $derived(Math.round(tension(soundscape.snapshot) * 100));
  let browser = $state<HTMLElement>();
  const originalIndex = `/debug/originals?id=${encodeURIComponent(debriefIndex.id)}`;
  const index = printedSide(debriefIndex, "front");
  let query = $state("");
  let history = $state.raw<readonly ReadingEntry[]>([]);
  let reading = $state.raw(readings.find((entry) => entry.ref === "legacy/00-01")!);
  let line = $state(0);
  let page = $state(0);
  const sheets = $derived(sheetCount(reading));
  let revision = $state(0);
  let restored = $state(true);
  let reader = $state("solo");
  let filed = $state(false);
  let door41 = $state(false);
  const shown = $derived(readingForPlayers(reading, line, door41));
  const palette = readPalette();
  provideGuide();
  let autoplayVoice = $state(true);
  let complete = $state(false);
  let hold = $state(false);
  let requests = $state(0);
  const current = $derived(storyLine(reading.ref, line));
  const position = $derived(history.indexOf(reading));
  const sheet = $derived(sheets > 1 ? page : undefined);
  const ordinary = $derived(ordinaryDialogue(
    { kind: "reading", reading: shown, line, sheet },
    current && line + 1 < current.beat.dialogue.length
      ? { kind: "reading", reading: readingForPlayers(reading, line + 1, door41), line: line + 1 }
      : undefined,
    !!readingHandoff(reading.ref) || !!history[position + 1],
  ));
  const term = $derived(query.trim().toLowerCase());
  const matchIndex = $derived(!!term && [debriefIndex.id, "Debrief index sheet", index.text].some(s => s.toLowerCase().includes(term)));
  const matches = $derived(readings.filter((entry) => {
    return [entry.ref, entry.title, entry.text].some((s) => s.toLowerCase().includes(term)) ||
      entry.ref === normalizeReadingRef(term);
  }));

  function jump(id: string) {
    browser?.querySelector(`[data-jump="${id}"]`)?.scrollIntoView({ block: "start" });
  }

  function show(entry: ReadingEntry, index = 0, sequence: readonly ReadingEntry[] = []) {
    soundscape.stopVoice();
    restored = false;
    requests = 0;
    complete = false;
    if (reading === entry && line === index) revision++;
    history = sequence;
    reading = entry;
    line = index;
    page = 0;
    const hint = storyLine(entry.ref, index)?.beat.moodHint;
    if (hint) soundscape.setPeriod(hint);
  }

  function advance() {
    restored = false;
    requests = 0;
    if (page + 1 < sheets) page++;
    else if (current && line + 1 < current.beat.dialogue.length) line++;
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
    const stopMeter = soundscape.observeMeter();
    soundscape.setPeriod("prologue");
    if (location.hash === "#operatives" || location.hash === "#contacts" || location.hash === "#teams") jump(location.hash.slice(1));
    return () => {
      stopMeter();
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
        if (matchIndex && (!first || term === debriefIndex.id)) void goto(originalIndex);
        else if (first) {
          jump(first.ref);
          if (getReadingDisposition(first.ref) !== "decoy") show(first);
        }
      }}>
        <input type="search" autocomplete="off" placeholder="Find a reference or phrase" aria-label="Find a reading" bind:value={query} />
        <button disabled={!matches.length && !matchIndex}>Find ({matches.length + Number(matchIndex)})</button>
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
        {#if kind === "debrief"}
          <div data-jump={debriefIndex.id}>
            <a href={originalIndex}><b>{debriefIndex.id}</b> Original index sheet ↗</a>
          </div>
        {/if}
        {#each items as item (item.ref)}
          {const disposition = $derived(getReadingDisposition(item.ref))}
          {const decoy = $derived(disposition === "decoy")}
          {const beat = $derived(!decoy && storyLine(item.ref, 0)?.beat)}
          <div data-jump={item.ref}>
            <button type="button" data-debug-fixture disabled={decoy} aria-pressed={reading.ref === item.ref} onclick={() => show(item)}>
              <b>{item.ref}</b>
              {#if beat}
                {beat.dialogue.map((part) => part.speaker).join(" → ")} · {beat.voiceUrl ? beat.pacing : "written"}
              {:else if item.ref.includes("end-of-")}
                divider
              {:else}
                {disposition}
              {/if}
            </button>
            {#if item.ref === "campaign/intro"}
              <button type="button" data-debug-fixture onclick={() => show({ ...item, month: 1 }, 4)}>Skip training · Coop’s notes</button>
            {/if}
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
      <h2 data-jump="operatives">Operatives · {peopleIds.length}</h2>
      <p>Compare a line across covers. Select it again to stop.</p>
      <button class="take" type="button" disabled={!soundscape.canSpeak}
        aria-pressed={soundscape.auditioningBeatId === "operatives/marcel-allied-early"}
        onclick={() => soundscape.fieldVoice({
          person: "marcel", affiliation: "allied", reaction: "early",
          reply: { person: "helen", affiliation: "neutral", reaction: "reply" },
        }, "audition")}>
        <b>Early rendezvous · Jack and Helen</b>{profiles.marcel.lines.early} — {profiles.helen.lines.reply}
      </button>
      <div class="tuning">
        <label>Jump to
          <select value="" onchange={event => {
            jump(event.currentTarget.value);
            event.currentTarget.value = "";
          }}>
            <option value="" disabled>Operative</option>
            {#each peopleIds as person (person)}
              <option value={person}>{people[person].name}</option>
            {/each}
          </select>
        </label>
      </div>
      {#each peopleIds as person (person)}
        {const profile = $derived(profiles[person])}
        {const name = $derived(people[person].name)}
        <section data-jump={person}>
          <div class="performer">
            <AgentPortrait {palette} seat="black" appearance={{ ...bareLook(person), baseId: person }} label={name} size="md" />
            <div><strong>{name}</strong><br />{profile.american}<br />{profile.european}<br />Russian from Moscow</div>
          </div>
          {#each reactions as reaction (reaction)}
            {const row = $derived(`${person}-${reaction}`)}
            <div class="takes">
              <b>{deliveries[reaction][0]}</b>
              {operativeText({ person, affiliation: accents[row] ?? "allied", reaction })}
              <div>
                {#each AFFILIATIONS as affiliation (affiliation)}
                  {const take = $derived({ person, affiliation, reaction })}
                  <button type="button" disabled={!soundscape.canSpeak}
                    aria-label={`${name} · ${affiliation} · ${deliveries[reaction][0]}`}
                    aria-pressed={soundscape.auditioningBeatId === "operatives/" + operativeId(take)}
                    onclick={() => { accents[row] = affiliation; soundscape.fieldVoice(take, "audition"); }}>{affiliation}</button>
                {/each}
              </div>
            </div>
          {/each}
        </section>
      {/each}
      <h2 data-jump="contacts">Contacts · {contactIds.length}</h2>
      <p>Hear the greeting used on recruitment, visits under different identities and both takes of each ability.</p>
      {#each contactIds as contact (contact)}
        <section>
          <div class="performer">
            <img src={contactPhoto(contact)} alt="" />
            <strong>{assetLabel(contact)}</strong>
          </div>
          {#each contactReactions as reaction (reaction)}
            <button class="take" type="button" disabled={!soundscape.canSpeak}
              aria-label={contacts[contact].name + " · " + contactDeliveries[reaction][0]}
              aria-pressed={soundscape.auditioningBeatId === "contacts/" + contact + "-" + reaction}
              onclick={() => soundscape.fieldVoice({ contact, reaction }, "audition")}>
              <b>{contactDeliveries[reaction][0]}</b>{contacts[contact].lines[reaction]}
            </button>
          {/each}
        </section>
      {/each}
      <h2 data-jump="teams">Team radio · {AFFILIATIONS.length}</h2>
      <p>Each team keeps its own call sign wherever it travels. Only one team reports a shared sweep.</p>
      {#each AFFILIATIONS as team (team)}
        <section>
          <strong>{teams[team].name} · {team}</strong>
          {#each teamReactions as reaction (reaction)}
            <button class="take" type="button" disabled={!soundscape.canSpeak}
              aria-label={teams[team].name + " · " + teamDeliveries[reaction][0]}
              aria-pressed={soundscape.auditioningBeatId === "teams/" + team + "-" + reaction}
              onclick={() => soundscape.fieldVoice({ team, reaction }, "audition")}>
              <b>{teamDeliveries[reaction][0]}</b>{teams[team].lines[reaction]}
            </button>
          {/each}
        </section>
      {/each}
      <h2 data-jump="sound">Sound</h2>
      <AudioMixer />
      <h2 data-jump="radio">Live radio</h2>
      <p>Only disclosed handlers call in. Dialogue takes priority. Fast replay skips calls.</p>
      <div class="tuning">
        <label>Handler
          <select bind:value={handler} onchange={() => soundscape.stopBoardVoice()}>
            <option value={null}>Undisclosed</option>
            {#each CAST_ROSTER.filter(actor => actor.id !== "narrator") as actor (actor.id)}
              <option value={actor.id}>{actor.name}</option>
            {/each}
          </select>
        </label>
        <label><input type="checkbox" bind:checked={cooldown} /> Live cooldown · {RADIO_GAP}s / repeat {RADIO_REPEAT}s</label>
        <label>Tension {pressure}%
          <input type="range" min="0" max="100" value={pressure}
            oninput={(e) => {
              if (!followsBoard(soundscape.snapshot)) soundscape.setPeriod("act1-espionage");
              soundscape.updateSnapshot({ auditionPressure: e.currentTarget.valueAsNumber / 100 });
              soundscape.startScore();
            }} />
        </label>
        {#if soundscape.scoreInfo}<p>{soundscape.scoreInfo}</p>{/if}
        {#if soundscape.voiceError}<p role="alert">Voice unavailable · Select the line to retry</p>{/if}
        {#each Object.entries(presets) as [name, preset] (name)}
          <button type="button" onclick={() => soundscape.syncState({ ...DEFAULT_AUDIO_SNAPSHOT, ...preset })}>{name}</button>
        {/each}
      </div>
      {#each milestones as event (event)}
        {const line = $derived(radioLine(event, handler))}
        <button type="button" onclick={() => soundscape.react(event, handler, !cooldown)}>
          <b>{MILESTONES[event].label}</b>{line ?? "Effects only"}
        </button>
      {/each}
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
        <button type="button" data-debug-fixture onclick={() => show(item.reading, item.index)}>
          <b>{item.reading.ref} · {item.index}</b> {item.actor.id} {item.pose?.id ?? ""}
          <br />{item.line.voiceUrl ?? "Written only"}<br />{item.line.text}
        </button>
      {/each}
      <h3>Outside the story · {extras.length}</h3>
      {#each extras as { key, clip, member, text } (key)}
        <button type="button" disabled={!soundscape.canSpeak} aria-pressed={soundscape.auditioningBeatId === key}
          onclick={() => soundscape.auditionVoice(member.id, key)}>
          <b>{key}</b> {member.name}<br />
          {#if soundscape.voiceError === clip.src}<span role="alert">Voice unavailable · Retry</span><br />{/if}
          {text}
        </button>
      {/each}
    </div>
  </aside>

  <div class="bench" data-debug-stage>
    <header data-debug-tools>
      <strong>{reading.ref} · line {line}{sheets > 1 ? ` · shared page ${page + 1} of ${sheets}` : ""}</strong>
      <label><input type="checkbox" bind:checked={autoplayVoice} /> Autoplay voice</label>
      <select aria-label="Narration role" bind:value={reader}>
        <option value="solo">One screen</option>
        <option value="master">Narration Master</option>
        <option value="listener">Seated player</option>
        <option value="replay">Read only</option>
      </select>
      <label><input type="checkbox" bind:checked={filed} /> Filed copy</label>
      {#if reading.ref === "pearl/door-8"}
        <label><input type="checkbox" bind:checked={door41} /> Door 41 sticker</label>
      {/if}
      <label><input type="checkbox" bind:checked={soundscape.prefersReduced} disabled={prefersReducedMotion()} /> Reduced motion</label>
      <button type="button" onclick={() => { restored = true; revision++; complete = false; requests = 0; }}>Rejoin</button>
      <label><input type="checkbox" bind:checked={hold} disabled={requests > 0} /> Hold advances</label>
      {#if hold}
        <button type="button" disabled={!requests} onclick={advance}>Deliver ({requests})</button>
      {/if}
      <button type="button" onclick={() => finale("finished-cia")}>CIA ending</button>
      <button type="button" onclick={() => finale("finished-sabik")}>Sealed ending</button>
      {#if complete}<strong>Advance received</strong>{/if}
    </header>
    {#key revision}
      {#if filed}
        <div class="filed"><ReadingPrint reading={shown} {line} {palette} /></div>
      {:else}
        <StoryScene {restored} reading={shown} {line} {sheet} {autoplayVoice}
          narrator={ordinary ? undefined : reader === "master" ? "Jo (you)" : reader === "listener" ? "Jo" : undefined}
          onadvance={reader === "replay" || (reader === "listener" && !ordinary) || complete ? undefined : requestAdvance} />
      {/if}
    {/key}
    {#if history.length}
      <div class="history" data-debug-tools>
        <span>Seed 42 · {position + 1}/{history.length}</span>
        <select aria-label="Campaign history" value={position} onchange={(e) => show(history[Number(e.currentTarget.value)]!, 0, history)}>
          {#each history as entry, index (entry.id)}
            <option value={index}>{entry.id} · {entry.title}</option>
          {/each}
        </select>
      </div>
    {/if}
    <footer data-debug-tools>
      <button type="button" disabled={soundscape.recordingsFailed} onclick={() => soundscape.toggleScore()}>{soundscape.playing ? "Stop" : "Start"} score</button>
      <button type="button" onclick={() => soundscape.toggleMute()}>{soundscape.muted ? "Unmute" : "Mute"}</button>
      <button type="button" disabled={!soundscape.voicePlaying} onclick={() => soundscape.stopVoice()}>Silence</button>
      <label>Threat <select value={soundscape.snapshot.threatLevel} onchange={(e) => soundscape.updateMix({ threatLevel: Number(e.currentTarget.value) as 2 | 3 | 4 })}>
        {#each [2, 3, 4] as level (level)}<option>{level}</option>{/each}
      </select></label>
      <label>Replay <select value={soundscape.replaySpeed} onchange={(e) => soundscape.hushForReplay(Number(e.currentTarget.value))}>
        {#each REPLAY_SPEEDS as rate (rate)}<option value={rate}>{rate}×</option>{/each}
      </select></label>
      <span>{soundscape.unlocked ? soundscape.period : "Awaiting gesture"} · tension {pressure}% · {soundscape.voiceLoading ? "Loading" : soundscape.voicePlaying ? soundscape.auditioningCast ?? soundscape.auditioningBeatId : "No voice"} · music {Math.round(soundscape.musicDuck * 100)}%</span>
      <meter aria-label="Output" min="0" max="1" value={soundscape.meterLevel}></meter>
    </footer>
  </div>
</main>

<style>
  .browser a { display: block; padding: var(--space-2) var(--space-3); color: var(--signal-attention); font-size: var(--font-size-label); }
  main { display: grid; grid-template-columns: 26rem minmax(0, 1fr); height: 100%; font-size: var(--font-size-body); }
  aside, .bench { display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: 0; }
  .filed { place-self: center; width: 44rem; height: 66vh; }
  aside { border-right: 1px solid var(--border-strong); }
  .browser { overflow: auto; }
  .tuning { padding: var(--space-2) var(--space-3); font-size: var(--font-size-label); }
  .tuning label { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-2); }
  .tuning input[type=range] { flex: 1; accent-color: var(--surface-saffron); }
  .browser .tuning button { width: auto; padding: var(--space-1) var(--space-2); }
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
  .performer img { width: 3rem; height: 3rem; object-fit: cover; }
  .take { display: block; width: 100%; text-align: left; }
  .take, .performer, .takes { padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--border-subtle); font-size: var(--font-size-label); }
  .performer { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: var(--space-3); background: var(--surface-chrome); }
  .takes div { display: flex; gap: var(--space-1); margin-top: var(--space-1); }
  .takes button { border: 1px solid var(--border-subtle); flex: 1; text-transform: capitalize; }
  .poses { display: flex; text-align: center; }
  figure { width: 33%; }
  .history select { max-width: 42rem; }
  meter { width: 5rem; }
</style>
