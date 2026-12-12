<svelte:head><title>Project Medusa</title></svelte:head>

<main>
  <div class="poster" aria-hidden="true"></div>
  <section>
    <header>
      <span>1962 &nbsp; / &nbsp; Cold War</span>
      <h1>Project<br /><em>Medusa</em></h1>
    </header>
    <nav>
      <a href="/character-builder">Character builder <span aria-hidden="true">→</span></a>
      <a href="/debug">Debug <span aria-hidden="true">→</span></a>
    </nav>
  </section>
</main>

<style>
  main {
    position: fixed;
    inset: 0;
    display: grid;
    align-items: center;
    overflow: hidden;
    font-family: var(--font-display);
    color: var(--surface-manila);
  }
  .poster {
    position: absolute;
    inset: 0;
    background: url("../lib/game/art/riviera.webp") center / cover;
    animation: establish 2.4s var(--ease-mechanical) both;
  }
  @keyframes establish { from { transform: scale(1.055); filter: brightness(0.62); } }
  @media (prefers-reduced-motion: reduce) { .poster { animation: none; } }
  section {
    position: relative;
    left: 6vw;
    width: max-content;
    display: grid;
    gap: var(--space-10);
  }
  header {
    font-weight: 800;
    text-transform: uppercase;
    transform: skewY(-5deg);
    letter-spacing: 0.28em;
    font-size: var(--font-size-card-title);
  }
  h1 {
    margin: var(--space-3) 0 0;
    font-size: 7rem; /* lint-design:allow-display-size */
    font-style: italic;
    letter-spacing: -0.045em;
    line-height: 0.88;
    text-shadow: 0.05em 0.07em var(--surface-desk);
  }
  em { color: var(--surface-saffron); }
  nav { width: min(24vw, 22rem); display: grid; gap: var(--space-3); }
  a {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: var(--space-2) var(--space-4);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    font-style: italic;
    text-transform: uppercase;
    box-shadow: var(--shadow-document);
  }
  a:first-child { background: var(--surface-saffron); }
  a:hover { background: var(--signal-attention); }
</style>
