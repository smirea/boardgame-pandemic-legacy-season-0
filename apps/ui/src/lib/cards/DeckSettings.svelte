<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import type { CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { getCard } from "./catalog.ts";
  import { getDeckSettings } from "./editionContext.svelte.ts";
  import { editions } from "./editions.ts";
  import PlayingCard from "./PlayingCard.svelte";
  import type { CardStock } from "./print.ts";

  let { samples }: { samples?: { stock: CardStock; city: CityId; dealt: number } } = $props();
  const settings = getDeckSettings();
  const progress = $derived(settings.progress);
  const examples = $derived(samples && {
    player: getCard("player/" + samples.city),
    threat: getCard(samples.city === "tokyo" ? "threat/paris" : "threat/tokyo"),
  });
</script>

<fieldset class={{ proofs: !!samples }} {@attach feedback("DeckSettings")}>
  <legend class={{ 'sr-only': !!samples }}>Deck settings · This browser</legend>
  {#if progress?.required && !samples}
    <p>{progress.unlocked ? "Double Agent unlocked" : "Unlock Double Agent"} · {progress.completed} / {progress.required} regions</p>
  {/if}
  {#if !progress?.unlocked}
    <p>Riviera Post is in use. Stamp every city in a region in the same booklet. Every completed region counts toward the team total.</p>
  {:else}
    {#each (["player", "threat"] as const) as deck, row (deck)}
      {const label = $derived(deck === "player" ? "Player" : "Threat")}
      <div role="group" aria-label={label + " deck"}>
        <span>{label}</span>
        {#each (["riviera", "double-agent"] as const) as edition, col (edition)}
          {const selected = $derived(settings.selected[deck] === edition)}
          {const lift = $derived(samples ? 1 - Math.min(1, Math.max(0, samples.dealt - (col * 2 + row) * 0.53)) : 0)}
          <button type="button" disabled={lift === 1} aria-pressed={selected} aria-label={editions[edition]} data-ping={`edition:${deck}:${edition}`}
            style:opacity={1 - lift} style:transform={lift ? `translate(${-65 * lift}%, ${18 * lift}%) rotate(${-13 * lift}deg)` : undefined}
            onclick={() => {
              if (selected) return;
              settings.choose(deck, edition);
              soundscape.playFoley("card-flip");
            }}>
            {#if samples && examples}
              <span class={['example', { map: deck === "threat" }]}>
                {#if selected}<Beacon shape="box" preset="selected" />{/if}
                <PlayingCard stock={samples.stock} card={examples[deck]} sample={edition} mechanics={false} />
              </span>
            {/if}
            <strong>{editions[edition]}</strong>
          </button>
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
  strong { font-weight: 600; }
  fieldset:not(.proofs) button:is(:hover, [aria-pressed="true"]) { background: var(--surface-saffron); color: var(--ink-paper); }
  .proofs { max-width: none; background: none; color: var(--ink-paper); margin: 0; padding: 0; }
  .proofs div { grid-template-columns: 2rem 1fr 1fr; gap: var(--space-4); margin: 0; }
  .proofs div + div { margin-top: var(--space-4); padding-top: var(--space-4); border-top: 1px solid var(--ink-paper-muted); }
  .proofs div > span {
    writing-mode: vertical-rl; rotate: 180deg; text-transform: uppercase; letter-spacing: 0.14em;
    font-weight: 800; font-size: var(--font-size-card-title); font-family: var(--font-display); color: var(--ink-stamp-soviet);
  }
  .proofs button { display: grid; justify-items: center; gap: var(--space-2); background: none; padding: 0; }
  .example { position: relative; display: block; width: min(16vh, 10.5rem); rotate: -3deg; box-shadow: var(--shadow-lifted); border-radius: 4%; }
  .example.map { width: min(22vh, 15rem); }
  .proofs button:last-child .example { rotate: 2deg; }
  .proofs button:hover .example { rotate: 0deg; translate: 0 -0.25rem; }
  .proofs strong { padding: var(--space-1) var(--space-3); font-family: var(--font-display); font-weight: 700; font-size: var(--font-size-button); }
  .proofs button[aria-pressed="true"] strong { background: var(--surface-desk); color: var(--surface-manila); }
  .proofs button[aria-pressed="true"] strong::before { content: "✓ "; color: var(--surface-saffron); }
</style>
