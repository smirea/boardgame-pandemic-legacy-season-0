<script lang="ts">
  import { appearanceFor, booklet, gearById, gearSlots, type AliasView, type PassportColor, type Wardrobe } from "@repo/game";
  import type { Snippet } from "svelte";
  import type { PassportDeskProps } from "#lib/game/surfaces.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { sealOnLeft } from "#lib/agents/builderCatalog.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import CoverStrip from "./CoverStrip.svelte";
  import { fitLine, papers } from "./prints.ts";
  import crown from "./art/crown.webp";
  import seal from "./art/seal.webp";
  import diplomatic from "./art/diplomatic.webp";

  let { alias, palette, wardrobe, color, draft, infections, scratch, onfit, nameField, signature }: {
    alias: AliasView;
    palette: Palette;
    wardrobe: Wardrobe;
    color: PassportColor;
    draft: boolean;
    infections: number;
    scratch?: PassportDeskProps["scratch"];
    onfit?: () => void;
    nameField?: Snippet;
    signature?: Snippet;
  } = $props();
  const affiliation = $derived(alias.affiliation);
  const appearance = $derived(appearanceFor(wardrobe, { color, affiliation }));
  const parts = $derived(alias.name.trim().split(/\s+/));
  let photoWidth = $state(0);
  let photoHeight = $state(0);
  let inspecting = $state(false);
</script>

<section aria-label="Identity" style:color={'var(--surface-passport-' + affiliation + ')'}>
  <div class="upper">
    <figure data-ping={`passport-photo:${color}:${affiliation}`}>
      <InspectSlip {palette} headline="Outfit" pinned={inspecting} ondismiss={() => inspecting = false}>
        {#snippet trigger()}
          <button class="portrait" type="button" aria-label={onfit ? "Change outfit" : "Inspect outfit"}
            data-change-outfit={onfit ? "" : undefined}
            onclick={() => onfit ? onfit() : inspecting = !inspecting} onblur={() => inspecting = false}>
            <span aria-hidden="true" bind:clientWidth={photoWidth} bind:clientHeight={photoHeight}>
              <AgentPortrait {palette} seat={color} {appearance} {affiliation} fill
                photoRatio={photoWidth && photoHeight ? photoWidth / photoHeight : undefined} />
            </span>
            <img class={['seal', { left: sealOnLeft(appearance) }]} src={affiliation === "allied" ? diplomatic : seal} alt="" />
          </button>
        {/snippet}
        <div class="outfit">
          <div class="drawing" aria-hidden="true">
            <AgentPortrait {palette} seat={color} {appearance} {affiliation} poster fill />
          </div>
          <div>
            {#each gearSlots.flatMap((slot) => appearance[slot]) as piece}
              {#if piece !== "none"}<p>{gearById(piece).label}</p>{/if}
            {/each}
            {#if appearance.wardrobe === "none"}<p>Day suit</p>{/if}
          </div>
        </div>
      </InspectSlip>
    </figure>
    <div class={['details', { issued: !draft }]}>
      {#if alias.burned}
        <strong class="status" data-ink>Burned<br />Permanently</strong>
      {:else}
        <header>
          <img src={crown} alt="" />
          {papers[affiliation].heading} <br />Passport
        </header>
      {/if}
      {#if nameField}
        {@render nameField()}
      {:else}
        <div class="name">
          <strong {@attach fitLine}>{parts.at(-1)}</strong>
          {#if parts.length > 1}<em {@attach fitLine}>{parts.slice(0, -1).join(" ")}</em>{/if}
        </div>
      {/if}
      <div class="origin"><InlineSymbol id={affiliation} labeled /></div>
      {#if !draft}
        <dl aria-label="Service record">
          <dt>Missions</dt><dd>{alias.stats?.missions ?? 0}</dd>
          <dt>Cities</dt><dd>{booklet(wardrobe, { color, affiliation }).stamps.length}</dd>
          <dt>Neutralized</dt><dd>{alias.stats?.neutralized ?? 0}</dd>
          <dt>Teams driven</dt><dd>{alias.stats?.teamsDriven ?? 0}</dd>
        </dl>
      {/if}
      {#if infections}<strong class="illness" data-ink>Chronic infection × {infections}</strong>{/if}
    </div>
  </div>
  <div class="signature">
    {#if signature}{@render signature()}
    {:else if !draft}<span {@attach fitLine}>{alias.name}</span>{/if}
  </div>
  <CoverStrip {alias} {color} {palette} {scratch} />
</section>

<style>
  section {
    display: grid;
    height: 100%;
    grid-template-rows: minmax(0, 1fr) 20% auto;
    text-align: center;
  }
  .upper { display: grid; grid-template-columns: 55% minmax(0, 1fr); gap: var(--space-5); min-height: 0; }
  figure {
    position: relative;
    rotate: -4.5deg;
    padding: var(--space-3);
    box-shadow: 0 0.12rem var(--surface-ashtray), var(--shadow-slip);
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    top: 4%;
    height: 96%;
    min-height: 0;
  }
  figure :global(.inspect-anchor), .portrait, .portrait > span { display: block; width: 100%; height: 100%; }
  .portrait { cursor: zoom-in; }
  .portrait[data-change-outfit] { cursor: pointer; }
  figure { transition: translate var(--duration-fast), rotate var(--duration-fast); }
  figure:has([data-change-outfit]:hover) { translate: 0 -0.2rem; rotate: -3.4deg; }
  .portrait :global(canvas.agent-portrait) { height: 100%; filter: sepia(12%); }
  .outfit {
    display: grid;
    grid-template-columns: 12rem 1fr;
    align-items: center;
    gap: var(--space-2);
    text-align: left;
  }
  .drawing { aspect-ratio: 430 / 658; }
  .seal {
    position: absolute;
    width: 47%;
    right: -7%;
    bottom: -9%;
    rotate: 13deg;
    border-radius: 50%;
    background: var(--surface-manila);
    opacity: 0.9;
  }
  .seal.left { left: -9%; right: auto; width: 30%; }
  .details {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    rotate: 2deg;
    mix-blend-mode: multiply;
    min-width: 0;
  }
  header {
    font-size: var(--font-size-overlay-title);
    line-height: 1;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    font-style: italic;
  }
  header img { width: 3rem; margin: 0 auto var(--space-1); mix-blend-mode: multiply; }
  .name, .signature { width: 100%; display: grid; justify-items: center; grid-template-columns: minmax(0, 1fr); }
  .name {
    color: var(--surface-coffee);
    border-block: 0.18rem double;
    padding: var(--space-3) 0;
    line-height: 1.08;
  }
  .name strong { font-size: var(--font-size-display); text-transform: uppercase; }
  .name em { font-size: var(--font-size-overlay-title); }
  .name > *, .signature span { white-space: nowrap; width: max-content; }
  .origin { font-size: var(--font-size-poster); line-height: 1; }
  .issued .origin { font-size: var(--font-size-display); }
  .issued .name { padding-block: var(--space-1); }
  dl {
    display: grid;
    grid-template-columns: 1fr auto;
    width: 94%;
    margin: 0;
    font-size: var(--font-size-label);
    font-variant-numeric: tabular-nums;
    line-height: 1.35;
    text-align: left;
  }
  dt, dd { border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
  dd { margin: 0; text-align: right; font-weight: 700; }
  .signature {
    align-items: center;
    font-family: var(--font-signature);
    font-size: var(--font-size-poster);
    font-weight: 400;
    rotate: -2deg;
    color: var(--surface-passport-neutral);
    line-height: 1;
  }
  .signature:empty::before { content: ""; width: 80%; border-bottom: 1px solid var(--surface-ashtray); }
  @container booklet (width < 62rem) {
    .upper { grid-template-columns: 51% minmax(0, 1fr); gap: var(--space-2); }
    figure { padding: var(--space-2); }
    header { font-size: var(--font-size-card-title); letter-spacing: normal; }
    header img { width: 2rem; }
    .origin, .issued .origin, .signature { font-size: var(--font-size-display); }
    .name { padding-block: var(--space-1); }
    .name strong { font-size: var(--font-size-sheet-title); }
    .name em { font-size: var(--font-size-body); }
  }
  .illness, .status {
    color: var(--ink-stamp-soviet);
    text-transform: uppercase;
    line-height: 1.1;
  }
  .illness { font-size: var(--font-size-label); text-wrap: balance; }
  .status {
    rotate: -9deg;
    border: 0.22rem double;
    font-size: var(--font-size-sheet-title);
    padding: var(--space-1) var(--space-2);
  }
  button {
    cursor: pointer;
    font-size: var(--font-size-card-title);
    text-decoration: underline;
    text-underline-offset: 0.22em;
    font-style: italic;
  }
  button:hover { color: var(--ink-stamp-soviet); }
</style>
