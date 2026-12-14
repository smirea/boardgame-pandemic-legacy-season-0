<script lang="ts">
  import { pack, type Affiliation, type RegionId } from "@repo/game";
  import { paintCityBadge } from "#lib/board/cityBadge.ts";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import { ICON_SIZE_VARS, type IconSizeName } from "#lib/design/tokens.ts";
  import { pages } from "#lib/files/manual.ts";
  import { readPalette } from "#lib/scene/palette.ts";
  import SymbolTrack from "#lib/symbols/SymbolTrack.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
  import { ALL_SYMBOLS, type AnySymbolId } from "#lib/symbols/symbols.ts";
  import { TRACED_ICONS, type TracedIconId } from "#lib/symbols/tracedIcons.generated.ts";

  const palette = readPalette();
  function badge(canvas: HTMLCanvasElement, region: RegionId, affiliation: Affiliation) {
    const paint = canvas.getContext("2d");
    if (!paint) throw new Error("Cannot paint city badge");
    paintCityBadge(paint, palette, region, affiliation, canvas.width / 2, canvas.height / 2, canvas.width);
  }

  const groups = Object.entries(Object.groupBy(ALL_SYMBOLS, (symbol) => symbol.group));
  const icons = Object.keys(TRACED_ICONS) as TracedIconId[];
  const rules = pages.filter((page) => page.rule);
  let size = $state<IconSizeName>("3xl");
  let pinned = $state<AnySymbolId>();
</script>

<main>
  <nav>
    <a href="#cities">Cities</a>
    <a href="#symbols">{ALL_SYMBOLS.length} symbols</a>
    <a href="#glyphs">{icons.length} traced icons</a>
    <a href="#rules">{rules.length} rule stickers</a>
    <label>Size
      <select bind:value={size}>
        <option value="base">In text</option>
        <option value="3xl">Index</option>
        <option value="6xl">Enlarged</option>
      </select>
    </label>
  </nav>
  <p>Filled symbols show progress or remaining supply. Outlines show empty slots.</p>
  <section id="cities">
    <h2>City badges</h2>
    <p>Shape and rim color identify the region. The center glyph identifies affiliation. Compare the inline badge on the left with the map print on the right.</p>
    <table>
      <thead><tr><th>Affiliation</th>
        {#each pack.regions as region (region)}<th>{palette.region[region].label}</th>{/each}
      </tr></thead>
      <tbody>
        <tr><th>Region</th>
          {#each pack.regions as region (region)}
            <td><CityBadge {region} {size} labeled /><CityBadge {region} {size} outline /></td>
          {/each}
        </tr>
        {#each pack.affiliations as affiliation (affiliation)}
          <tr>
            <th>{palette.affiliation[affiliation].label}</th>
            {#each pack.regions as region (region)}
              <td><CityBadge {region} {affiliation} {size} labeled /><canvas width="168" height="168" style:width={ICON_SIZE_VARS[size]}
                aria-label={`${palette.region[region].label} · ${palette.affiliation[affiliation].label}`}
                {@attach canvas => badge(canvas, region, affiliation)}></canvas></td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
  <div id="symbols">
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
                <button type="button" aria-pressed={pinned === symbol.id} aria-describedby={`meaning-${symbol.id}`}
                  onclick={() => pinned = pinned === symbol.id ? undefined : symbol.id}>
                  <SymbolTrack id={symbol.id} {size} filled={1} total={2} /> {symbol.label}
                </button>
                <span hidden id={`meaning-${symbol.id}`}>{symbol.meaning}</span>
              {/snippet}
              <p><RulesCopy text={symbol.meaning} /></p>
              <code>{symbol.id} · {symbol.tokenHint}</code>
            </InspectSlip>
          {/each}
        </div>
      </section>
    {/each}
  </div>

  <section id="glyphs">
    <h2>Traced icons · {icons.length}</h2>
    <div class="grid">
      {#each icons as id (id)}
        <figure>
          <TracedIcon {id} {size} label={id} />
          <figcaption>{id}</figcaption>
        </figure>
      {/each}
    </div>
  </section>

  <section id="rules">
    <h2>Rule stickers · {rules.length}</h2>
    {#each rules as rule (rule.rule)}
      <article>
        <h3>{rule.source} · {rule.title}</h3>
        <p><RulesCopy text={rule.text} /></p>
      </article>
    {/each}
  </section>
</main>

<style>
  table { margin-top: var(--space-3); }
  th, td { padding: var(--space-1) var(--space-4); }
  td { background: var(--surface-map-land); }
  canvas { display: inline-block; vertical-align: -0.22em; margin-left: var(--space-1); }
  main { padding: 0 var(--space-6) var(--space-5); }
  nav, label { display: flex; align-items: center; gap: var(--space-3); }
  nav { position: sticky; top: 0; z-index: 1; background: var(--surface-desk); padding: var(--space-2) 0; }
  label { margin-left: auto; }
  select { cursor: pointer; background: var(--surface-chrome); padding: var(--space-1); }
  a { color: var(--signal-attention); }
  a:hover { text-decoration: underline; }
  section { padding-top: var(--space-4); }
  [id], button { scroll-margin-top: 3.5rem; }
  article { display: grid; grid-template-columns: 18rem minmax(0, 70ch); gap: var(--space-5); padding: var(--space-4); }
  article:nth-child(even) { background: var(--surface-chrome); }
  article p { white-space: pre-line; }
  h3 { font-weight: 600; }
  h2 { font-size: var(--font-size-sheet-title); font-weight: 600; text-transform: capitalize; margin-bottom: var(--space-2); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr)); gap: var(--space-2); }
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
  code { display: block; overflow-wrap: anywhere; font-size: var(--font-size-label); margin-top: var(--space-2); }
</style>
