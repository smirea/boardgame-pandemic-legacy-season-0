<script lang="ts">
  import { appearanceFor, gearById, gearSlots, people, type AliasView, type PassportColor, type Wardrobe } from "@repo/game";
  import type { PassportDeskProps } from "#lib/game/surfaces.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import CoverStrip from "./CoverStrip.svelte";
  import { fitLine, papers } from "./prints.ts";
  import crown from "./art/crown.webp";
  import compass from "./art/compass.webp";
  import seal from "./art/seal.webp";
  import diplomatic from "./art/diplomatic.webp";

  let { alias, palette, wardrobe, color, draft, infections, scratch, onfit }: {
    alias: AliasView;
    palette: Palette;
    wardrobe: Wardrobe;
    color: PassportColor;
    draft: boolean;
    infections: number;
    scratch?: PassportDeskProps["scratch"];
    onfit?: PassportDeskProps["onfit"];
  } = $props();
  const affiliation = $derived(alias.affiliation);
  const appearance = $derived(appearanceFor(wardrobe, { color, affiliation }));
  const parts = $derived(alias.name.trim().split(/\s+/));
  let inspecting = $state(false);
</script>

<section aria-label="Identity" style:color={'var(--surface-passport-' + affiliation + ')'}>
  <div class="upper">
    <figure>
      <InspectSlip {palette} headline="Outfit" pinned={inspecting} ondismiss={() => inspecting = false}>
        {#snippet trigger()}
          <button class="portrait" type="button" aria-label="Inspect outfit"
            onclick={() => inspecting = !inspecting} onblur={() => inspecting = false}>
            <span aria-hidden="true"><AgentPortrait {palette} seat={color} {appearance} {affiliation} fill /></span>
            <img class="seal" src={affiliation === "allied" ? diplomatic : seal} alt="" />
          </button>
        {/snippet}
        <p>{people[appearance.baseId].cuts[appearance.hair]}</p>
        {#each gearSlots as slot (slot)}
          {#if appearance[slot] !== "none"}
            <p>{gearById(appearance[slot]).label}</p>
          {:else if slot === "wardrobe"}<p>Day suit</p>{/if}
        {/each}
      </InspectSlip>
    </figure>
    <div class="details">
      <header>
        <img src={crown} alt="" />
        {papers[affiliation].heading} <br />Passport
      </header>
      <div class="name">
        <strong {@attach fitLine}>{parts.at(-1)}</strong>
        {#if parts.length > 1}<em {@attach fitLine}>{parts.slice(0, -1).join(" ")}</em>{/if}
      </div>
      <div class="origin"><InlineSymbol id={affiliation} />{affiliation}</div>
      {#if draft}<strong class="status">Unsigned</strong>
      {:else if alias.burned}<strong class="status">Burned</strong>
      {:else if !onfit}<img class="compass" src={compass} alt="" />{/if}
      {#if onfit && !draft && !scratch}
        <button type="button" onclick={() => onfit?.(affiliation)}>Change outfit</button>
      {/if}
      {#if infections}<strong class="illness">Chronic infection × {infections}</strong>{/if}
    </div>
  </div>
  <div class="signature">
    {#if !draft}<span {@attach fitLine}>{alias.name}</span>{/if}
  </div>
  {#key scratch?.index}<CoverStrip {alias} {palette} {scratch} />{/key}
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
  figure :global(canvas.agent-portrait) { height: 100%; object-fit: cover; object-position: top; filter: sepia(12%); }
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
  .name em, .origin { font-size: var(--font-size-overlay-title); }
  .name > *, .signature span { white-space: nowrap; width: max-content; }
  .origin { display: flex; align-items: center; gap: var(--space-2); text-transform: capitalize; }
  .compass { width: 4.2rem; mix-blend-mode: multiply; }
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
  .illness, .status {
    color: var(--ink-stamp-soviet);
    text-transform: uppercase;
    line-height: 1.1;
  }
  .illness { width: 80%; text-wrap: balance; }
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
  button:hover, button:focus-visible { color: var(--ink-stamp-soviet); }
</style>
