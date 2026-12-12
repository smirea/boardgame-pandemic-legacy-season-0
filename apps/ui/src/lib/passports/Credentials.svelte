<script lang="ts">
  import { pack, type AliasView, type EntryStamp } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { contactPhoto, fitLine, occupationPrint } from "./prints.ts";
  import { paintContactStrike } from "./passportData.ts";
  import Impression from "./travel/Impression.svelte";
  import clip from "./art/brass.webp";

  const brass = $props.id();
  let { alias, palette, stamps, used }: {
    alias: AliasView;
    palette: Palette;
    stamps: EntryStamp[];
    used: readonly string[];
  } = $props();
  const job = $derived(alias.occupation && pack.occupationById[alias.occupation]);
  const special = $derived(alias.specialization && pack.specializationById[alias.specialization]);
  const crowded = $derived(alias.assets.length + alias.liabilities.length >= 3);
  function strike(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot cross out contact");
    paintContactStrike(ctx, palette, canvas.width, canvas.height, 1);
  }
</script>

<section class:crowded aria-label="Credentials" {@attach feedback("PassportCredentials", () => ({ occupation: alias.occupation }))}>
  {#if job}
    <article>
      <h2><span {@attach fitLine}>{job.name}</span></h2>
      <img class="plate" src={occupationPrint(job.id)} alt="" />
      <p><RulesCopy text={job.text} />
        {#if used.includes(job.id === "aluminum-salesperson" ? "aluminum-take" : job.id)}
          <strong>Used this turn</strong>
        {/if}
      </p>
      <svg width="0" height="0" aria-hidden="true">
        <filter id={brass} color-interpolation-filters="sRGB">
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 -5 5 0" />
        </filter>
      </svg>
      <img class="clip" src={clip} alt="" style:filter={'url(#' + brass + ') drop-shadow(0.12rem 0.2rem 0.11rem var(--surface-coffee))'} />
    </article>
  {/if}
  {#if special}
    <p class="special"><strong>{special.name}</strong> <RulesCopy text={special.text} /></p>
  {/if}
  {#if alias.assets.length || alias.liabilities.length || stamps.length}
    <div class="records">
      {#each alias.assets as item (item.id)}
        {@const asset = pack.assetById[item.id]}
        <InspectSlip {palette} headline={asset.name} align="right" placement="top" compact>
          {#snippet trigger()}
            <button type="button" class:dead={item.dead} class:photo={asset.category === "contact"}>
              {#if asset.category === "contact"}
                <img src={contactPhoto(item.id)} alt="" />
              {/if}
              <span>
                <strong>{asset.name}</strong>
                {#if item.city}<em>{pack.cityById[item.city].name}</em>{/if}
                {#if item.dead}<em>Deceased</em>{/if}
                {#if used.includes(item.id)}<em>Used this turn</em>{/if}
                {#if asset.maxBoxes}
                  <span class="uses" aria-label={item.boxesChecked + " of " + asset.maxBoxes + " used"}>
                    {#each Array(asset.maxBoxes) as _, n (n)}<i>{n < item.boxesChecked ? "×" : ""}</i>{/each}
                  </span>
                {/if}
              </span>
              {#if item.dead}<canvas width="280" height="176" aria-hidden="true" {@attach strike}></canvas>{/if}
            </button>
          {/snippet}
          {#if item.dead}<b>Deceased</b>{/if}
          <RulesCopy text={asset.text} />
          {#if asset.maxBoxes}<p>{item.boxesChecked} of {asset.maxBoxes} used</p>{/if}
        </InspectSlip>
      {/each}
      {#each alias.liabilities as item (item.id)}
        {@const liability = pack.liabilityById[item.id]}
        <InspectSlip {palette} headline={liability.name} stamp="Liability" tone="refusal" align="right" placement="top" compact>
          {#snippet trigger()}
            <button type="button" class="liability">
              <strong>{liability.name}</strong>
              {#if item.region}<em>{pack.regionNames[item.region]}</em>{/if}
            </button>
          {/snippet}
          <RulesCopy text={liability.text} />
        </InspectSlip>
      {/each}
      {#if !crowded}
        {#each stamps.slice(-2) as entry, i (entry.city)}
          <div class="imprint">
            <Impression {palette} visit={{ entry, index: stamps.length - Math.min(stamps.length, 2) + i }} />
          </div>
        {/each}
      {/if}
    </div>
  {/if}
</section>

<style>
  section {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    line-height: 1.1;
  }
  article {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    flex: 1;
    min-height: 0;
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-5);
    outline: 1px solid var(--surface-passport-allied);
    outline-offset: -0.65rem;
    border-radius: 0.8rem;
    box-shadow: 0 0.16rem var(--surface-ashtray), var(--shadow-slip);
    rotate: -1.8deg;
  }
  h2 {
    width: 83%;
    color: var(--surface-passport-allied);
    font-style: italic;
    font-size: var(--font-size-hero);
    display: grid;
    justify-items: start;
    grid-template-columns: minmax(0, 1fr);
    margin-bottom: var(--space-2);
  }
  h2 span { width: max-content; transform-origin: left; }
  h2::after { content: ""; width: 68%; height: 0.19rem; background: var(--surface-vermilion); }
  .plate { width: 100%; height: 100%; object-fit: cover; min-height: 0; }
  .clip {
    position: absolute;
    top: -2.85rem;
    right: 10%;
    width: 7.8%;
    rotate: 10deg;
  }
  article p {
    margin-top: var(--space-2);
    font-style: italic;
    font-size: var(--font-size-sheet-title);
  }
  .special {
    border-block: 0.18rem double var(--surface-ashtray);
    padding: var(--space-2) var(--space-1);
    font-size: var(--font-size-card-title);
    color: var(--surface-coffee);
  }
  .special strong {
    margin-right: var(--space-2);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-stamp-allied);
  }
  .records {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-2);
    height: 31%;
    align-items: stretch;
  }
  .records > :global(*) { grid-column: span 3; justify-content: center; min-width: 0; min-height: 0; }
  .crowded .records > :global(.inspect-anchor:has(button:not(.liability))) { grid-column: span 2; }
  .records:has(> :nth-child(3)) { grid-auto-rows: 1fr; }
  .records > :global(.inspect-anchor:nth-child(odd)) { rotate: -2deg; }
  .records > :global(.inspect-anchor:nth-child(even)) { rotate: 1.6deg; }
  .imprint { display: flex; align-items: center; }
  .imprint :global(canvas) { max-height: 100%; object-fit: contain; }
  button {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    position: relative;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    cursor: help;
    box-shadow: 0 0.12rem 0.32rem var(--surface-ashtray);
    background: var(--surface-sticker) var(--paper);
    background-blend-mode: multiply;
    color: var(--surface-coffee);
    padding: var(--space-2);
    font-size: var(--font-size-body);
    line-height: 1.02;
  }
  button:hover, button:focus-visible { outline: 0.13rem solid var(--ink-stamp-allied); translate: 0 -0.15rem; }
  .photo { flex-direction: row; }
  .photo > span { min-width: 0; overflow-wrap: anywhere; }
  .photo img { width: 40%; height: 100%; min-height: 0; object-fit: cover; object-position: 50% 32%; }
  .dead canvas { position: absolute; inset: 0 auto 0 0; height: 100%; width: 49%; }
  .dead strong { text-decoration: line-through; }
  em { display: block; color: var(--ink-stamp-allied); }
  .liability {
    color: var(--ink-stamp-soviet);
    outline: 0.2rem double;
    outline-offset: -0.3rem;
    text-transform: uppercase;
    letter-spacing: 0.025em;
  }
  .liability em { color: inherit; text-transform: none; }
  .uses { display: flex; justify-content: center; gap: var(--space-1); margin-top: var(--space-1); }
  i { width: 1em; height: 1em; border: 1px solid; }
</style>
