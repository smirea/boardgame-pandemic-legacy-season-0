<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { getDeckSettings } from "./editionContext.svelte.ts";
  import { editions } from "./editions.ts";

  const settings = getDeckSettings();
  const progress = $derived(settings.progress);
</script>

<fieldset {@attach feedback("DeckSettings")}>
  <legend>Card editions · This browser</legend>
  {#if progress?.required}
    <p>{progress.unlocked ? "Double Agent unlocked" : "Unlock Double Agent"} · {progress.completed} / {progress.required} regions</p>
  {/if}
  {#if !progress?.unlocked}
    <p>Riviera Post is in use. Stamp every city in a region in the same booklet. One booklet can earn all six regions for the team.</p>
  {:else}
    {#each (["player", "threat"] as const) as deck (deck)}
      <div role="group" aria-label={deck === "player" ? "Player deck" : "Threat deck"}>
        <span>{deck === "player" ? "Player" : "Threat"}</span>
        {#each (["riviera", "double-agent"] as const) as edition (edition)}
          <button type="button" aria-pressed={settings.selected[deck] === edition}
            onclick={() => settings.choose(deck, edition)}>{editions[edition]}</button>
        {/each}
      </div>
    {/each}
  {/if}
</fieldset>

<style>
  fieldset { margin-block: var(--space-3); max-width: 28rem; background: var(--surface-chrome); color: var(--ink-primary); padding: var(--space-3) var(--space-4); font-size: var(--font-size-body); font-variant-numeric: tabular-nums; }
  legend { float: left; font-weight: 600; }
  p { clear: both; font-size: var(--font-size-label); }
  div { display: grid; grid-template-columns: 4rem 1fr 1fr; gap: var(--space-2); align-items: center; margin-top: var(--space-2); }
  button { cursor: pointer; background: var(--surface-desk); padding: var(--space-1); }
  button:hover, button[aria-pressed="true"] { background: var(--surface-saffron); color: var(--ink-paper); }
</style>
