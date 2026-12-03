<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { AudioDirectorDebug, AudioMenu } from "#lib/audio/index.ts";
</script>

<svelte:head>
  <title>Audio Score Director — Pandemic Legacy: Season 0</title>
</svelte:head>

<main class="audio-debug-page" {@attach feedback("Audio Score Director Workbench", () => undefined)}>
  <header class="page-head">
    <div>
      <p class="eyebrow">1962 CINEMATIC ADAPTIVE FILM SCORE STUDIO</p>
      <h1>SCORE DIRECTOR WORKBENCH</h1>
    </div>
    <div class="head-links">
      <AudioMenu />
      <a href="/debug" class="nav-link">Debug Hub</a>
      <a href="/debug/story" class="nav-link">Story Stage</a>
      <a href="/" class="primary-link">Live Table</a>
    </div>
  </header>

  <AudioDirectorDebug />
</main>

<style>
  .audio-debug-page {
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
    font-size: 2.1rem;
    line-height: 1;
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
</style>
