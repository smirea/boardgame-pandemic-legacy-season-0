<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getAsset, type PassportAssetSlot, type TravelStamp } from "./passportData.ts";
  import VisaImprint from "./VisaImprint.svelte";
  import { contactPhoto, fitLine } from "./prints.ts";

  type Slot = PassportAssetSlot & { checkedBoxes: number; dead: boolean };
  let { palette, assets, stamps, onstrike, oncharge }: {
    palette: Palette;
    assets: Slot[];
    stamps: TravelStamp[];
    onstrike?: () => void;
    oncharge?: (id: Slot["assetId"], used: number) => void;
  } = $props();
  const featured = $derived(assets.length === 1 ? assets[0] : undefined);
  const impressions = $derived.by(() => {
    if (!featured?.city) return stamps.slice(-2);
    const city = featured.city.toUpperCase();
    const matching = stamps.find((s) => s.city === city);
    return matching ? [matching, ...stamps.filter((s) => s !== matching).slice(-1)] : stamps.slice(-2);
  });
</script>

{#snippet caption(slot: Slot)}
  {@const def = getAsset(slot.assetId)}
  <div class="caption" class:dead={slot.dead}>
    <strong>{def.name}{slot.city && slot !== featured ? " · " + slot.city : ""}</strong>
    {#if def.category === "contact" && onstrike}
      <button type="button" class="strike" onclick={onstrike}>{slot.dead ? "Restore" : "Strike"}</button>
    {/if}
    {#if def.maxBoxes}
      <span class="charges" aria-label={def.maxBoxes - slot.checkedBoxes + " charges remaining"}>
        {#each Array(def.maxBoxes) as _, i (i)}
          <button
            type="button"
            disabled={!oncharge}
            aria-label={`Charge ${i + 1}`}
            aria-pressed={i < slot.checkedBoxes}
            onclick={() => oncharge?.(def.id, i < slot.checkedBoxes ? i : i + 1)}
          >{i < slot.checkedBoxes ? "☒" : "☐"}</button>
        {/each}
      </span>
    {/if}
    <span class="ability"><RulesCopy text={def.text} /></span>
  </div>
{/snippet}

{#snippet print(slot: Slot)}
  {@const def = getAsset(slot.assetId)}
  <figure class:contact={def.category === "contact"} class:dead={slot.dead}>
    <img src={def.category === "contact" ? contactPhoto(def.id) : getCardArtUrl("asset", def.id)} alt="" />
    {#if slot === featured && slot.city}
      <figcaption><span {@attach fitLine}>{slot.city}</span></figcaption>
    {/if}
  </figure>
{/snippet}

{#if featured}
  <article class="souvenir" class:unstamped={!impressions.length} {@attach feedback("PassportAsset", () => ({ id: featured?.assetId }))}>
    {@render print(featured)}
    {#if impressions.length}
      <div class="postmarks">
        {#each impressions as stamp (stamp.city)}
          <VisaImprint {palette} {stamp} seed={stamps.indexOf(stamp)} />
        {/each}
      </div>
    {/if}
    {@render caption(featured)}
  </article>
{:else}
  {#each assets as slot (slot.assetId)}
    <article class="sticker" {@attach feedback("PassportAsset", () => ({ id: slot.assetId }))}>
      {@render print(slot)}
      {@render caption(slot)}
    </article>
  {/each}
{/if}

<style>
  .souvenir {
    height: 44%;
    display: grid;
    grid-template-columns: 46% minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
    gap: var(--space-2) var(--space-3);
    min-height: 0;
  }
  .postmarks {
    min-height: 0;
    display: grid;
    grid-auto-rows: minmax(0, 1fr);
    padding: var(--space-1);
  }
  .postmarks :global(canvas) { scale: 1.36 1.08; }
  .souvenir:not(.unstamped) .caption { grid-column: 1/-1; }
  .unstamped { grid-template-rows: minmax(0, 1fr); }
  .unstamped .caption { align-self: center; rotate: 2deg; }
  .sticker, .caption {
    font-size: var(--font-size-card-title);
    line-height: 1.08;
  }
  .sticker {
    display: grid;
    grid-template-columns: 19% 1fr;
    gap: var(--space-3);
    align-items: center;
    min-height: 4.35rem;
  }
  .caption {
    padding: var(--space-2) var(--space-3);
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    box-shadow: 0.04rem 0.09rem 0.2rem var(--surface-ashtray);
    border-radius: 0.15rem;
  }
  .sticker:nth-child(even) .caption { rotate: 0.8deg; }
  .sticker:nth-child(odd) .caption { rotate: -1deg; }
  .sticker:nth-child(odd) figure { rotate: 4deg; }
  .sticker figure {
    height: 100%;
    max-height: 5.5rem;
  }
  figure {
    display: flex;
    flex-direction: column;
    min-height: 0;
    rotate: -5deg;
    padding: var(--space-1);
    background: var(--light-lamp) var(--paper);
    box-shadow: 0.1rem 0.15rem 0.27rem var(--surface-cigar);
    background-blend-mode: multiply;
  }
  .souvenir figure {
    padding: var(--space-2);
    border-radius: 0.12rem 0.4rem 0.25rem 0.15rem;
    width: 84%;
    justify-self: center;
  }
  figcaption {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    font-family: var(--font-signature);
    font-size: var(--font-size-hero);
    line-height: 1;
    color: var(--surface-passport-neutral);
  }
  figcaption span { width: max-content; }
  img {
    min-height: 0;
    width: 100%;
    flex: 1;
    object-fit: contain;
    mix-blend-mode: multiply;
  }
  .contact img { object-fit: cover; object-position: 50% 20%; filter: sepia(0.46) contrast(1.04); }
  .sticker img { position: absolute; inset: 4%; width: 92%; height: 92%; }
  .dead { text-decoration: line-through; text-decoration-color: var(--ink-stamp-soviet); }
  .dead img { filter: grayscale(1); }
  figure.dead::before, figure.dead::after {
    content: "";
    position: absolute;
    top: 48%;
    width: 95%;
    height: 0.22rem;
    background: var(--ink-stamp-soviet);
    rotate: 38deg;
    z-index: 1;
  }
  figure.dead::after { rotate: -43deg; }
  strong { color: var(--surface-passport-allied); }
  strong::after { content: " · "; }
  .charges { float: right; font-family: var(--font-ui); }
  button { color: var(--ink-stamp-soviet); }
  button:enabled { cursor: pointer; }
  .strike { margin-left: var(--space-2); float: right; text-decoration: underline; }
  .charges button { padding-inline: var(--space-1); font-size: var(--font-size-sheet-title); }
  @container booklet (height < 46rem) {
    .sticker { min-height: 3.65rem; }
    .caption { font-size: var(--font-size-body); padding: var(--space-1) var(--space-2); }
    figcaption { font-size: var(--font-size-display); }
  }
</style>
