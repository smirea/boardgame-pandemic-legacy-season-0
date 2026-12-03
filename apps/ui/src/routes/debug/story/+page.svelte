<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { AudioMenu, GameAudio } from "#lib/audio/index.ts";
  import type { RadioBark, StoryScene } from "#lib/contracts.ts";
  import {
    CAST_LIST,
    RADIO_BARKS,
    RadioLine,
    STORY_SCENES,
    StoryStage,
    monthLabel,
    voicePlayer,
  } from "#lib/story/index.ts";
  import { onDestroy } from "svelte";

  const audio = new GameAudio();
  let activeScene = $state<StoryScene | null>(null);
  let activeBark = $state<RadioBark | null>(null);
  let selectedMonth = $state<number | "all">("all");

  const offDuck = voicePlayer.onDuckingChange((active) => audio.setVoiceDucking(active));
  onDestroy(() => {
    offDuck();
    voicePlayer.stop();
    audio.stop();
  });

  const filteredScenes = $derived(
    selectedMonth === "all"
      ? STORY_SCENES
      : STORY_SCENES.filter((s) => s.month === selectedMonth),
  );

  function auditionBark(bark: RadioBark) {
    activeBark = bark;
    voicePlayer.play(bark.id, {
      onEnd: () => {
        if (activeBark?.id === bark.id) activeBark = null;
      },
    });
  }
</script>

<svelte:head>
  <title>Story & Voice Audition — Pandemic Legacy: Season 0</title>
</svelte:head>

<main
  class="story-debug-page"
  {@attach feedback("Story & Voice Audition Workbench", () => ({
    selectedMonth,
    activeScene: activeScene?.id ?? null,
  }))}
>
  <header class="page-head">
    <div>
      <p class="eyebrow">1962 CAMPAIGN NARRATIVE &amp; GEMINI 3.8 VOICE STUDIO</p>
      <h1>STORY STAGE &amp; VOICE AUDITION ({STORY_SCENES.length} SCENES · {RADIO_BARKS.length} BARKS)</h1>
    </div>
    <div class="head-links">
      <AudioMenu />
      <a href="/debug" class="nav-link">Debug Hub</a>
      <a href="/debug/audio" class="nav-link">Audio Director</a>
      <a href="/" class="primary-link">Live Table</a>
    </div>
  </header>

  <section class="panel">
    <h2>Cast Voice Lineup</h2>
    <div class="cast-row">
      {#each CAST_LIST as member (member.id)}
        <div class="cast-card">
          <span class="tag">{member.callsign}</span>
          <strong>{member.name}</strong>
          <small>{member.title}</small>
          <p>{member.voiceBrief.label}</p>
        </div>
      {/each}
    </div>
  </section>

  <section class="panel">
    <div class="filter-head">
      <h2>Campaign Scenes</h2>
      <div class="month-pills">
        <button type="button" class:active={selectedMonth === "all"} onclick={() => (selectedMonth = "all")}>
          All ({STORY_SCENES.length})
        </button>
        {#each Array.from({ length: 13 }, (_, i) => i) as m (m)}
          <button type="button" class:active={selectedMonth === m} onclick={() => (selectedMonth = m)}>
            {monthLabel(m).slice(0, 3)}
          </button>
        {/each}
      </div>
    </div>

    <div class="scene-grid">
      {#each filteredScenes as scene (scene.id)}
        <button type="button" class="scene-card" onclick={() => (activeScene = scene)}>
          <span class="tag">M{scene.month} · {scene.triggerRef} · {scene.tier.toUpperCase()}</span>
          <strong>{scene.title}</strong>
          <small>{scene.lines.length} voiced line{scene.lines.length === 1 ? "" : "s"} · {scene.stationery}</small>
        </button>
      {/each}
    </div>
  </section>

  <section class="panel">
    <h2>Reactive Field Radio Barks ({RADIO_BARKS.length})</h2>
    <div class="bark-grid">
      {#each RADIO_BARKS as bark (bark.id)}
        <button type="button" class="bark-btn" onclick={() => auditionBark(bark)}>
          <span class="tag">{bark.speaker.toUpperCase()} · {bark.trigger}</span>
          <span>{bark.text}</span>
        </button>
      {/each}
    </div>
  </section>

  {#if activeScene}
    <StoryStage
      scene={activeScene}
      onDuckingChange={(active) => audio.setVoiceDucking(active)}
      ondone={() => (activeScene = null)}
      onclose={() => (activeScene = null)}
    />
  {/if}

  {#if activeBark}
    <div class="radio-dock">
      <RadioLine bark={activeBark} ondismiss={() => { voicePlayer.stop(); activeBark = null; }} />
    </div>
  {/if}
</main>

<style>
  .story-debug-page {
    min-height: 100dvh;
    padding: 1.5rem 2rem 3rem;
    max-width: 82rem;
    margin: 0 auto;
    display: grid;
    gap: 1.25rem;
    background: var(--surface-desk);
    color: var(--ink-primary);
  }

  .page-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    border-bottom: 2px solid var(--border-strong);
    padding-bottom: 0.85rem;
  }

  .eyebrow {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    color: var(--ink-muted);
  }

  h1 {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    font-size: 2rem;
    line-height: 1;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.3rem;
    text-transform: uppercase;
  }

  .head-links {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .nav-link {
    padding: 0.45rem 0.8rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    text-decoration: none;
  }

  .primary-link {
    padding: 0.48rem 0.9rem;
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-weight: 800;
    text-decoration: none;
    text-transform: uppercase;
  }

  .panel {
    padding: 1.1rem 1.25rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-strong);
    display: grid;
    gap: 0.8rem;
  }

  .cast-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.65rem;
  }

  .cast-card {
    padding: 0.75rem;
    background: var(--surface-panel-solid);
    border: 1px solid var(--border-subtle);
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .cast-card p {
    margin: 0.25rem 0 0;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    color: var(--ink-muted);
  }

  .filter-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .month-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }

  .month-pills button {
    padding: 0.24rem 0.5rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-desk);
    color: var(--ink-muted);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    cursor: pointer;
  }

  .month-pills button.active {
    background: var(--signal-attention);
    color: var(--ink-paper);
    border-color: var(--signal-attention);
    font-weight: 700;
  }

  .scene-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15.5rem, 1fr));
    gap: 0.55rem;
  }

  .scene-card,
  .bark-btn {
    padding: 0.65rem 0.75rem;
    border: 1px solid var(--border-strong);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    cursor: pointer;
  }

  .scene-card:hover,
  .bark-btn:hover {
    border-color: var(--signal-attention);
  }

  .tag {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    color: var(--signal-attention);
    font-weight: 700;
  }

  .scene-card strong {
    font-family: var(--font-display);
    font-size: 1rem;
  }

  .scene-card small {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-muted);
  }

  .bark-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
    gap: 0.5rem;
  }

  .bark-btn {
    font-size: 0.78rem;
    line-height: 1.35;
  }

  .radio-dock {
    position: fixed;
    right: 1rem;
    bottom: 1rem;
    z-index: var(--z-show);
  }
</style>
