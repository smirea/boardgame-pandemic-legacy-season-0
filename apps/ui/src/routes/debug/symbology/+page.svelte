<script lang="ts">
  import { readPalette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
  import { ALL_SYMBOLS, type AnySymbolId } from "#lib/symbols/symbols.ts";
  import { TRACED_ICONS, type TracedIconId } from "#lib/symbols/tracedIcons.generated.ts";

  const palette = readPalette();
  const groups = Object.entries(Object.groupBy(ALL_SYMBOLS, (symbol) => symbol.group));
  const icons = Object.keys(TRACED_ICONS) as TracedIconId[];
  let pinned = $state<AnySymbolId>();
</script>

<main>
  {#each groups as [group, symbols] (group)}
    <section>
      <h2>{group}</h2>
      <div class="grid">
        {#each symbols! as symbol (symbol.id)}
          <InspectSlip
            {palette}
            headline={symbol.label}
            pinned={pinned === symbol.id}
            ondismiss={() => { if (pinned === symbol.id) pinned = undefined; }}
          >
            {#snippet trigger()}
              <button type="button" aria-pressed={pinned === symbol.id} onclick={() => pinned = pinned === symbol.id ? undefined : symbol.id}>
                <InlineSymbol id={symbol.id} size="xl" /> {symbol.label}
              </button>
            {/snippet}
            <p><RulesCopy text={symbol.meaning} /></p>
            <code>{symbol.tokenHint}</code>
          </InspectSlip>
        {/each}
      </div>
    </section>
  {/each}

  <section>
    <h2>Traced icons · {icons.length}</h2>
    <div class="grid">
      {#each icons as id (id)}
        <figure>
          <TracedIcon {id} size="xl" label={id} />
          <figcaption>{id}</figcaption>
        </figure>
      {/each}
    </div>
  </section>
</main>

<style>
  main { padding: var(--space-5) var(--space-6); }
  section + section { margin-top: var(--space-5); }
  h2 { font-size: var(--font-size-sheet-title); font-weight: 600; text-transform: capitalize; margin-bottom: var(--space-2); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: var(--space-2); }
  button, figure {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 6.25rem;
    padding: var(--space-2);
    font-size: var(--font-size-control);
    background: var(--surface-chrome);
  }
  button { cursor: pointer; }
  button:hover, button[aria-pressed="true"] { color: var(--signal-attention); outline: 1px solid currentColor; }
  code { display: block; font-size: var(--font-size-label); margin-top: var(--space-2); }
</style>
