<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { tableInspection } from "#lib/game/tableFocus.svelte.ts";
  import { SHORTCUTS } from "./shortcuts.ts";

  let { onclose }: { onclose: () => void } = $props();
  const inspection = tableInspection(() => true);
</script>

<Scrim bind:element={inspection.element} label="Keyboard shortcuts" kind="top" {onclose} clickaway rise>
  <article {@attach feedback("Shortcuts")}>
    <header>
      <h1>Keyboard shortcuts</h1>
      <button type="button" onclick={onclose}>Close · Esc</button>
    </header>
    {#each SHORTCUTS as section (section.heading)}
      <section>
        <h2>{section.heading}</h2>
        <dl>
          {#each section.rows as row (row.label)}
            <dt>
              {#each row.keys as key, index (key)}
                {#if index}<span>{row.join ?? "/"}</span>{/if}
                <kbd>{key}</kbd>
              {/each}
            </dt>
            <dd>{row.label}</dd>
          {/each}
        </dl>
      </section>
    {/each}
  </article>
</Scrim>

<style>
  article { width: 40rem; padding: var(--space-8); background: var(--surface-desk); color: var(--ink-primary); box-shadow: var(--shadow-document); }
  header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-5); }
  h1 { font-family: var(--font-display); font-size: var(--font-size-overlay-title); font-weight: 700; text-transform: uppercase; }
  button { cursor: pointer; padding: var(--space-2) var(--space-3); background: var(--surface-chrome); }
  button:hover { background: var(--surface-saffron); color: var(--ink-paper); }
  section { margin-top: var(--space-5); border-top: 1px solid var(--border-strong); padding-top: var(--space-4); }
  h2 { margin-bottom: var(--space-3); font-size: var(--font-size-label); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); }
  dl { display: grid; grid-template-columns: 11rem 1fr; align-items: center; gap: var(--space-2) var(--space-5); }
  dt { display: flex; align-items: center; justify-content: flex-end; gap: var(--space-1); }
  dt span { color: var(--ink-muted); }
  kbd { min-width: 2rem; padding: var(--space-1) var(--space-2); border: 1px solid var(--border-strong); background: var(--surface-chrome); color: var(--signal-attention); font-size: var(--font-size-control); text-align: center; white-space: nowrap; }
</style>
