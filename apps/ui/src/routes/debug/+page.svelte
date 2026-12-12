<script lang="ts">
  import { sections } from "#lib/debug/catalog.ts";
</script>

<main>
  <h1>Debug</h1>
  <p>Use the game pieces here without changing a campaign. Press F8 to hide or restore the controls.</p>
  <ul>
    {#each sections as section (section.slug)}
      <li><a href={section.href}>{section.title}<span aria-hidden="true">→</span></a></li>
    {/each}
  </ul>
</main>

<style>
  main { width: min(38rem, 90%); padding: var(--space-10) 0; margin: 0 auto; }
  h1 { margin-bottom: var(--space-5); font-family: var(--font-display); font-size: var(--font-size-hero); }
  p { color: var(--ink-muted); margin-bottom: var(--space-4); }
  li { border-top: 1px solid var(--border-strong); }
  a { display: flex; justify-content: space-between; padding: var(--space-3) 0; font-size: var(--font-size-sheet-title); }
  a:hover, span { color: var(--signal-attention); }
</style>
