<script lang="ts">
  import {
    createMilestoneScenario, createSeatedCampaign, optionsFor, phaseOf, readingForPlayers, toSave,
  } from "@repo/game";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Campaign from "#lib/game/Campaign.svelte";
  import { readPalette } from "#lib/scene/palette.ts";
  import { loadDeskAssets } from "#lib/scene/deskAssets.svelte.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import StoryScene from "#lib/story/StoryScene.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { dialogue } from "#lib/tutorial/dialogue.ts";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";
  import RuleCard from "#lib/tutorial/RuleCard.svelte";
  import { sequences } from "#lib/tutorial/sequences.ts";
  import { notes, type Topic } from "#lib/tutorial/topics.ts";
  import { lines } from "../story/readings.ts";
  import { lineKey } from "#lib/tutorial/terms.ts";

  const palette = readPalette();
  const topics = Object.keys(notes) as Topic[];
  const examples = lines.filter(l => dialogue[lineKey(l.reading.ref, l.index)]?.length);
  const opener = lines.find(l => l.reading.ref === "legacy/00-01")!;
  let current = $state.raw(opener);
  let revision = $state(0);
  let autoplay = $state(false);
  let session = $state.raw<GameSession>();
  let desk = $state.raw<ReturnType<typeof loadDeskAssets>>();
  let top = $state<HTMLElement>();
  const guide = provideGuide(() => session?.view?.campaign);

  function stop() {
    soundscape.stopVoice();
    session?.close();
    session = undefined;
  }

  function show(entry: typeof current, voice = false) {
    stop();
    current = entry;
    revision++;
    autoplay = voice;
    top?.scrollIntoView();
  }

  function stage(start: "training" | "january" | "turn") {
    stop();
    const engine = start === "training" ? createSeatedCampaign(2, 42)
      : createMilestoneScenario(start === "turn" ? "january-play" : "january-forge", { seed: 42, playerCount: 2 });
    if (start === "training") {
      const result = engine.dispatch({ type: "START_GAME", player: "p1" });
      if (!result.ok) throw new Error(result.error);
    }
    while (phaseOf(engine.state.world) === "setup.legacy") {
      const world = engine.state.world;
      const choice = world.table.seats.flatMap(s => optionsFor(world, s.player, 0)).find(o => o.category === "decision");
      if (!choice) throw new Error("Missing January setup choice");
      const result = engine.dispatch(choice.command);
      if (!result.ok) throw new Error(result.error);
    }
    desk = loadDeskAssets();
    session = new GameSession({ mode: "solo", player: "p1", save: toSave(engine), persist: false });
    top?.scrollIntoView();
  }

  onDestroy(() => { stop(); soundscape.stopScore(); });
</script>

<main bind:this={top}>
  <nav>
    <button onclick={() => show(opener, true)}>Coop · voice</button>
    <button onclick={() => show(opener)}>Silent briefing</button>
    <button onclick={() => stage("training")}>Prologue setup</button>
    <button onclick={() => stage("january")}>January setup</button>
    <button onclick={() => stage("turn")}>First turn</button>
    <button onclick={() => guide.toggle()} aria-pressed={guide.enabled}>Tutorials {guide.enabled ? "on" : "off"}</button>
    <button onclick={() => guide.reset()}>Forget tips</button>
    <button onclick={() => document.getElementById("notes")?.scrollIntoView()}>All notes ↓</button>
    {#if soundscape.voicePlaying}<output>{soundscape.voiceSeconds.toFixed(1)} s</output>{/if}
  </nav>
  <div class="stage">
    {#if session && desk}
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
          onadvance={() => show(examples[examples.indexOf(current) + 1] ?? opener, autoplay)} />
      {/key}
    {/if}
  </div>
</main>
<section id="notes">
  <h1>Field notes</h1>
  <p><RulesCopy help text="At a safehouse, assemble a team. Check surveillance, then share intel." /></p>
  <div class="notes">
    {#each topics as topic (topic)}
      <RuleCard {topic} {palette} />
    {/each}
  </div>
  <h2>Table sequences</h2>
  {#each sequences as sequence (sequence.id)}
    <p><strong>{sequence.phase ?? sequence.decision}</strong> · {sequence.steps.map(s => notes[s.topic].title).join(" → ")}</p>
  {/each}
  <h2>Dialogue references</h2>
  {#each examples as item (lineKey(item.reading.ref, item.index))}
    {@const key = lineKey(item.reading.ref, item.index)}
    <article>
      <button onclick={() => show(item, true)}>{key} ↗</button>
      <p><RulesCopy text={item.line.text} mentions={dialogue[key]} help quoted /></p>
    </article>
  {/each}
  <button onclick={() => top?.scrollIntoView()}>Rehearse ↑</button>
</section>

<style>
  main { width: 100%; height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  nav, article { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); }
  button { padding: var(--space-1) var(--space-3); color: var(--ink-primary); background: var(--surface-chrome); cursor: pointer; }
  button:hover, button[aria-pressed=true] { color: var(--signal-attention); }
  output { font-variant-numeric: tabular-nums; }
  .stage { position: relative; min-height: 0; }
  section { padding: var(--space-6); display: grid; gap: var(--space-3); }
  .notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(27rem, 1fr)); gap: var(--space-4); }
  h1, h2 { font-family: var(--font-display); font-size: var(--font-size-display); }
  article { align-items: start; border-top: 1px solid var(--border-strong); }
  article button { min-width: 12rem; }
</style>
