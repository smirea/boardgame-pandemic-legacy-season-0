<script lang="ts">
  import { pack, type CityId, type Command, type OptionItem, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { destination, readable, verb } from "./orders.ts";

  let { view, palette, title, choices, onchoose, oncommit, oncancel }: {
    view: PlayerView;
    palette: Palette;
    title: string;
    choices: OptionItem[];
    onchoose: (title: string, options: OptionItem[]) => void;
    oncommit: (command: Command) => void;
    oncancel: () => void;
  } = $props();
  const single = $derived(choices.length === 1 ? choices[0] : null);
  const cities = $derived.by(() => {
    const groups = new Map<CityId, OptionItem[]>();
    for (const item of choices) {
      const city = destination(view, item.command);
      if (!city) return null;
      const group = groups.get(city) ?? [];
      group.push(item);
      groups.set(city, group);
    }
    return groups.size > 1 ? [...groups.entries()] : null;
  });
  let list = $state(false);
  const spread = $derived(!single && (cities ? list : choices.length > 8));
</script>

<section class:spread aria-label="Choose an order" {@attach feedback("OrderSheet", () => ({ title, count: choices.length }))}>
  <PaperSheet {palette} seed={9} stock="security" tilt={-0.6} elevated>
    <div class="slip">
      <header>
        <h2>{title}</h2>
        <button type="button" onclick={oncancel} aria-label="Cancel order">×</button>
      </header>
      {#if single}
        <p>{readable(view, single.label)}</p>
        <button type="button" class="commit" onclick={() => oncommit(single.command)}>{verb(single.command)} →</button>
      {:else if cities && (!list && cities.length > 8)}
        <p>Choose one of the {cities.length} marked cities.</p>
        <button class="choice" type="button" onclick={() => list = true}>List destinations</button>
      {:else}
        <div class="choices">
          {#if cities}
            {#each cities as [city, group] (city)}
              <button class="choice" type="button" onclick={() => onchoose(pack.cityById[city].name, group)}>{pack.cityById[city].name}</button>
            {/each}
          {:else}
            {#each choices as item (item.key)}
              <button class="choice" type="button" onclick={() => onchoose(title, [item])}>{readable(view, item.label)}</button>
            {/each}
          {/if}
        </div>
      {/if}
      <button class="cancel" type="button" onclick={oncancel}>Cancel</button>
    </div>
  </PaperSheet>
</section>

<style>
  section { position: absolute; right: var(--space-3); top: var(--space-4); width: 15.75rem; z-index: var(--z-pick); }
  section.spread { top: 15%; right: 10%; width: 80%; }
  .slip { display: grid; gap: var(--space-3); padding: var(--space-3); }
  header { display: flex; justify-content: space-between; gap: var(--space-2); border-bottom: 1px solid var(--border-paper); align-items: center; }
  h2 { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; font-weight: 700; line-height: 1.1; }
  button { cursor: pointer; }
  header button { font-size: var(--font-size-overlay-title); }
  .choices { display: grid; gap: var(--space-1); }
  .spread .choices { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .choice, .commit { padding: var(--space-2); background: var(--surface-manila); font-weight: 500; text-align: left; line-height: 1.25; }
  .commit { background: var(--ink-stamp-allied); color: var(--ink-primary); text-align: center; }
  .choice:hover, .commit:hover { color: var(--signal-attention); background: var(--ink-paper); }
  .cancel { text-decoration: underline; font-size: var(--font-size-label); justify-self: center; }
</style>
