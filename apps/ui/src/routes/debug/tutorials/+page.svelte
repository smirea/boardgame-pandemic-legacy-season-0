<script lang="ts">
  import {
    createMilestoneScenario, createSeatedCampaign, optionsFor, pack, phaseOf, readingForPlayers, toSave,
  } from "@repo/game";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { registerSessionFeedback } from "#lib/feedback.ts";
  import { groups, type Card } from "#lib/cards/catalog.ts";
  import HeldCard from "#lib/cards/HeldCard.svelte";
  import { loadCardStock } from "#lib/cards/print.ts";
  import Campaign from "#lib/game/Campaign.svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import { loadDeskAssets } from "#lib/scene/deskAssets.svelte.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import StoryScene from "#lib/story/StoryScene.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { cardTopics } from "#lib/tutorial/cards.ts";
  import { dialogue } from "#lib/tutorial/dialogue.ts";
  import { provideDeckSettings } from "#lib/cards/editionContext.svelte.ts";
  import { provideSessionGuide } from "#lib/tutorial/guide.svelte.ts";
  import MechanicSlip from "#lib/tutorial/MechanicSlip.svelte";
  import { cardMechanics, mechanicIndex, referencedMechanics } from "#lib/tutorial/mechanics.ts";
  import FieldGuide from "#lib/tutorial/FieldGuide.svelte";
  import RuleCard from "#lib/tutorial/RuleCard.svelte";
  import NotePanel from "#lib/tutorial/NotePanel.svelte";
  import { forgeSequence, sequences } from "#lib/tutorial/sequences.ts";
  import { notes, type Topic } from "#lib/tutorial/topics.ts";
  import { lines } from "../story/readings.ts";
  import { lineKey } from "#lib/tutorial/terms.ts";

  const palette = readPalette();
  const stock = loadCardStock();
  const cards = groups.map(group => ({
    ...group,
    cards: group.cards.map(card => ({ card, slips: cardMechanics(card), front: cardTopics(card, false), back: cardTopics(card, true) })),
  }));
  const jobs = [...pack.occupations, ...pack.specializations].map(job => ({
    job, slips: referencedMechanics(job.text),
  }));
  const topics = Object.keys(notes) as Topic[];
  const examples = lines.filter(l => dialogue[lineKey(l.reading.ref, l.index)]?.length);
  const opener = lines.find(l => l.reading.ref === "legacy/00-01")!;
  let ref = $state("");
  const match = $derived(lines.find(l => lineKey(l.reading.ref, l.index) === ref.trim()));
  const cardMatch = $derived(groups.flatMap(g => g.cards).find(card => card.id === ref.trim()));
  let current = $state.raw(opener);
  let revision = $state(0);
  let autoplay = $state(false);
  let session = $state.raw<GameSession>();
  let face = $state.raw<Card>();
  let reverse = $state(false);
  let showGuide = $state(false);
  let desk = $state.raw<ReturnType<typeof loadDeskAssets>>();
  let top = $state<HTMLElement>();
  provideDeckSettings(() => session?.view, true);
  const guide = provideSessionGuide(() => session);
  $effect(() => {
    const active = session;
    if (!active) return;
    return registerSessionFeedback("debug-tutorials", () => active);
  });

  function stop() {
    guide.closeHandbook();
    soundscape.stopVoice();
    session?.close();
    session = undefined;
    face = undefined;
    showGuide = false;
  }

  function inspect(card: Card, back = false) {
    stop();
    face = card;
    reverse = back;
    top?.scrollIntoView();
  }

  function openGuide() {
    stop();
    showGuide = true;
    top?.scrollIntoView();
  }

  function show(entry: typeof current, voice = false) {
    stop();
    current = entry;
    revision++;
    autoplay = voice;
    top?.scrollIntoView();
  }

  function stage(start: "training" | "forge" | "january" | "turn") {
    stop();
    const engine = start === "training" ? createSeatedCampaign(2, 42)
      : createMilestoneScenario(start === "turn" ? "january-play" : "january-forge", { seed: 42, playerCount: 2 });
    if (start === "training") {
      const result = engine.dispatch({ type: "START_GAME", player: "p1" });
      if (!result.ok) throw new Error(result.error);
    }
    if (start !== "forge") {
      while (phaseOf(engine.state.world) === "setup.legacy") {
        const world = engine.state.world;
        const choice = world.table.seats.flatMap(s => optionsFor(world, s.player, 0)).find(o => o.category === "decision");
        if (!choice) throw new Error("Missing January setup choice");
        const result = engine.dispatch(choice.command);
        if (!result.ok) throw new Error(result.error);
      }
    }
    desk = loadDeskAssets();
    session = new GameSession({ mode: "solo", player: "p1", save: toSave(engine), persist: false });
    top?.scrollIntoView();
  }

  onDestroy(() => { stop(); soundscape.stopScore(); });
</script>

<main bind:this={top}>
  <nav>
    <span>Teach only visible words. Keep inspection available with tutorials off.</span>
    <button onclick={() => show(opener, true)}>Coop · voice</button>
    <button onclick={() => show(opener)}>Silent briefing</button>
    <button onclick={() => openGuide()} aria-pressed={showGuide}>Field guide</button>
    <button onclick={() => stage("training")}>Prologue setup</button>
    <button onclick={() => stage("forge")}>January aliases</button>
    <button onclick={() => stage("january")}>January setup</button>
    <button onclick={() => stage("turn")}>First turn</button>
    <button onclick={() => guide.toggle()} aria-pressed={guide.enabled}>Tutorials {guide.enabled ? "on" : "off"}</button>
    <button onclick={() => guide.reset()}>Forget tips</button>
    <button onclick={() => document.getElementById("notes")?.scrollIntoView()}>All notes ↓</button>
    <button onclick={() => document.getElementById("mechanics")?.scrollIntoView()}>Mechanics ↓</button>
    <button onclick={() => document.getElementById("script")?.scrollIntoView()}>Dialogue ↓</button>
    <button onclick={() => document.getElementById("cards")?.scrollIntoView()}>Cards ↓</button>
    {#if soundscape.voicePlaying}<output>{soundscape.voiceSeconds.toFixed(1)} s</output>{/if}
  </nav>
  <div class="stage">
    {#if showGuide}
      <div class="guide-stage">
        <FieldGuide {palette} onclose={() => show(opener)} />
      </div>
    {:else if face}
      {const id = $derived(`${face.id}/${reverse}`)}
      {const covered = $derived(cardTopics(face, reverse))}
      <div class="spread">
        {#await stock then assets}
          <div class="card">
            <HeldCard stock={assets} card={face} flipped={reverse} onturn={() => reverse = !reverse} />
          </div>
        {/await}
        {#if covered.length && guide.enabled}
          <NotePanel {palette} standalone={{ id, topics: covered, paused: false }} />
        {:else}
          <p>{reverse ? "Back" : `${face.title} · Front`} · {guide.enabled ? "No applicable notes" : "Tutorials off"}</p>
        {/if}
      </div>
    {:else if session && desk}
      {#await desk}
        Preparing the desk…
      {:then assets}
        {#if session?.view}
          {#key session}
            <Campaign {session} {assets} onmenu={() => show(opener)} />
          {/key}
        {/if}
      {/await}
    {:else}
      {#key revision}
        <StoryScene reading={readingForPlayers(current.reading, current.index)} line={current.index} autoplayVoice={autoplay}
          onadvance={() => show(lines[lines.indexOf(current) + 1] ?? opener, autoplay)} />
      {/key}
    {/if}
  </div>
</main>
<section id="notes">
  <h1>Field notes</h1>
  <form onsubmit={e => {
    e.preventDefault();
    if (match) show(match, true);
    else if (cardMatch) inspect(cardMatch);
  }}>
    <label>Reference <input bind:value={ref} placeholder="debrief/101 or player/paris" /></label>
    <button type="submit" disabled={!match && !cardMatch}>{match ? "Play line" : "Inspect card"}</button>
    {#if match}<button type="button" onclick={() => show(match)}>Read silently</button>{/if}
    {#if cardMatch && match}<button type="button" onclick={() => inspect(cardMatch)}>Inspect card</button>{/if}
  </form>
  <p><RulesCopy help text="At a safehouse, assemble a team. Check surveillance, then share intel." /></p>
  <div class="notes">
    {#each topics as topic (topic)}
      <RuleCard {topic} {palette} />
    {/each}
  </div>
  <h2 id="mechanics">Mechanic slips · {mechanicIndex.length}</h2>
  <p>Hover or focus for the slip. Open a row to read the copy. Card rows below also show their front’s matches.</p>
  <div class="notes">
    {#each mechanicIndex as item (item.id)}
      <details>
        <summary>{item.title}<MechanicSlip items={[item]} {palette} disabled={!guide.enabled} /></summary>
        <p>{item.summary}</p>
      </details>
    {/each}
  </div>
  <h2>Occupations and specializations · {jobs.length}</h2>
  {#each jobs as { job, slips }}
    <details>
      <summary>
        {job.name} · {slips.map(item => item.title).join(" · ") || "No slips"}
        <MechanicSlip items={slips} {palette} disabled={!guide.enabled} />
      </summary>
      <p>{job.text}</p>
    </details>
  {/each}
  <h2>Table sequences</h2>
  {#each sequences as sequence (sequence.id)}
    <p><strong>{sequence.phase ?? sequence.decision}</strong> · {sequence.steps.map(s => notes[s.topic].title).join(" → ")}</p>
  {/each}
  <p><strong>{forgeSequence.label}</strong> · {forgeSequence.steps.map(topic => notes[topic].title).join(" → ")}</p>
  <h2 id="script">Dialogue · {examples.length} annotated of {lines.length}</h2>
  {#each lines as item (lineKey(item.reading.ref, item.index))}
    {const key = $derived(lineKey(item.reading.ref, item.index))}
    <article>
      <button onclick={() => show(item, true)}>{key} ↗</button>
      <p><RulesCopy text={item.line.text} mentions={dialogue[key]} help quoted /></p>
    </article>
  {/each}
  <h2 id="cards">Cards · {cards.reduce((count, group) => count + group.cards.length, 0)}</h2>
  {#each cards as group (group.id)}
    <h3>{group.name} · {group.cards.length}</h3>
    {#each group.cards as { card, slips, front, back } (card.id)}
      <article>
        <button onclick={() => inspect(card)}>
          {card.id} ↗
          {#if slips.length}<MechanicSlip items={slips} {palette} disabled={!guide.enabled} />{/if}
        </button>
        <p>{card.title} · {front.map(topic => notes[topic].title).join(" · ") || "No notes"}
          {#if slips.length} · Slips · {slips.map(item => item.title).join(" · ")}{/if}
        </p>
        {#if card.back}
          <button onclick={() => inspect(card, true)}>Back · {back.map(topic => notes[topic].title).join(" · ") || "No notes"} ↗</button>
        {/if}
      </article>
    {/each}
  {/each}
  <button onclick={() => top?.scrollIntoView()}>Rehearse ↑</button>
</section>

<style>
  main { width: 100%; height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  nav, article, form { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); }
  nav { flex-wrap: wrap; }
  input { width: 18rem; padding: var(--space-1) var(--space-2); background: var(--surface-chrome); }
  button { padding: var(--space-1) var(--space-3); color: var(--ink-primary); background: var(--surface-chrome); cursor: pointer; }
  button:hover, button[aria-pressed=true] { color: var(--signal-attention); }
  button:disabled { opacity: 0.5; cursor: default; }
  output { font-variant-numeric: tabular-nums; }
  .stage { position: relative; min-height: 0; }
  .guide-stage { height: 100%; display: grid; place-items: center; }
  .guide-stage > :global(section) { max-width: 86rem; height: auto; }
  .spread { display: grid; height: 100%; grid-template-columns: minmax(0, 33rem) minmax(0, 28rem); justify-content: center;
    align-items: center; gap: var(--space-8); }
  .card { width: min(100%, 40vh); justify-self: center; }
  section { padding: var(--space-6); display: grid; gap: var(--space-3); }
  .notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(27rem, 1fr)); gap: var(--space-4); }
  h1, h2 { font-family: var(--font-display); font-size: var(--font-size-display); }
  summary { cursor: pointer; }
  article { align-items: start; border-top: 1px solid var(--border-strong); }
  article button { min-width: 12rem; }
  article p { flex: 1; }
</style>
