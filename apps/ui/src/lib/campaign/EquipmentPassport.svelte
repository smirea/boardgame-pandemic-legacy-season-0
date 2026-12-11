<script lang="ts">
  import { pack, type Affiliation, type PassportColor, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { fitLine } from "#lib/passports/prints.ts";
  import PassportIdentityPage from "#lib/passports/PassportIdentityPage.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import { leatherTextureUrl, passportPageTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  export type Recipient = { color: PassportColor; affiliation: Affiliation };

  let { palette, view, recipients, target, select }: {
    palette: Palette;
    view: PlayerView;
    recipients: Recipient[];
    target: Recipient;
    select: (recipient: Recipient) => void;
  } = $props();

  const alias = $derived(view.campaign.passports[target.color].aliases[target.affiliation]);
  const leather = $derived(leatherTextureUrl(palette, target.affiliation));
  const page = $derived(passportPageTextureUrl(palette, target.affiliation));
</script>

<div class="book" {@attach feedback("EquipmentPassport", () => ({ ...target, filled: alias.assets.length }))}>
  <div class="portraits" role="group" aria-label="Target passport">
    {#each recipients as recipient (recipient.color + recipient.affiliation)}
      {@const { color, affiliation } = recipient}
      {@const page = view.campaign.passports[color].aliases[affiliation]}
      <button
        type="button"
        class="print"
        aria-label={`${page.name}, ${affiliation}, ${page.assets.length} assets`}
        aria-pressed={color === target.color && affiliation === target.affiliation}
        onclick={() => {
          select(recipient);
          soundscape.playFoley("paper-slide");
        }}
        data-testid={`upkeep-target-${color}-${affiliation}`}
        {@attach feedback("UpkeepTargetPassport", () => ({ color, affiliation, slotsUsed: page.assets.length }))}
      >
        <div class="head"><AgentPortrait {palette} seat={color} {affiliation} fill /></div>
        <span><InlineSymbol id={affiliation} size="lg" /></span>
      </button>
    {/each}
  </div>
  {#key target.color + target.affiliation}
    <article class="deal-in" style:background-image={`url("${leather}")`}>
      <div class="page" style:background-image={`url("${page}")`}>
        <PassportIdentityPage
          {palette}
          seat={target.color}
          affiliation={target.affiliation}
          name={alias.name}
          appearance={agentRoster[target.color].aliases[target.affiliation].appearance}
        />
        <div class="assets">
          {#each [0, 1, 2] as slot (slot)}
            {@const asset = alias.assets[slot]}
            {#if asset}
              {@const def = pack.assetById[asset.id]}
              {#key asset.id}
                <div class="equipped deal-in" class:dead={asset.dead} {@attach feedback("EquippedAsset", () => ({ id: asset.id }))}>
                  <img src={getCardArtUrl("asset", asset.id)} alt="" />
                  <div>
                    <strong {@attach fitLine}>{def.name}</strong>
                    {#if asset.city}<em>{pack.cityById[asset.city].name}</em>{/if}
                    {#if def.maxBoxes}
                      <em>{def.maxBoxes - asset.boxesChecked} uses left</em>
                    {/if}
                  </div>
                </div>
              {/key}
            {:else}
              <div class="space">Empty slot</div>
            {/if}
          {/each}
        </div>
      </div>
    </article>
  {/key}
</div>

<style>
  .book {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-4);
    min-height: 0;
    font-family: var(--font-print);
    font-weight: 600;
    rotate: -1.5deg;
  }
  .portraits {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .print {
    position: relative;
    padding: var(--space-1);
    width: 4.9rem;
    background: var(--stock);
    box-shadow: var(--shadow-slip);
    transition: translate var(--duration-fast);
  }
  .print:is(:hover, [aria-pressed="true"]) {
    background: var(--surface-saffron);
    translate: 0 -0.25rem;
  }
  .print[aria-pressed="true"] { outline: 0.12rem solid var(--surface-vermilion); }
  .head { height: min(4.2rem, 7dvh); }
  .head :global(canvas) { height: 100%; object-fit: cover; object-position: center 22%; }
  .print span { position: absolute; bottom: -0.25rem; right: -0.25rem; }
  article {
    display: grid;
    padding: var(--space-2-5);
    background-size: cover;
    box-shadow: var(--shadow-document);
    border-radius: 0.45rem 1rem 1rem 0.45rem;
  }
  .page {
    min-height: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    padding: var(--space-4);
    gap: var(--space-2);
    border-radius: 0.2rem 0.75rem 0.75rem 0.2rem;
    background-size: 100% 100%;
    box-shadow: var(--shadow-slip);
  }
  .assets { display: grid; gap: var(--space-1); }
  .equipped, .space {
    height: min(3.65rem, 6.3dvh);
    display: grid;
    align-items: center;
    gap: var(--space-2);
  }
  .equipped {
    background: var(--surface-sticker) var(--paper);
    background-blend-mode: multiply;
    box-shadow: 0 0.08rem 0.2rem var(--border-paper);
    grid-template-columns: 4rem minmax(0, 1fr);
    line-height: 1;
    padding: 0 var(--space-2);
    rotate: 0.6deg;
  }
  .equipped:nth-child(2) { rotate: -0.7deg; }
  .equipped img { width: 100%; height: 100%; min-height: 0; object-fit: contain; mix-blend-mode: multiply; }
  .equipped div { display: grid; grid-template-columns: minmax(0, 1fr); }
  .equipped strong { font-size: var(--font-size-card-title); width: max-content; transform-origin: left; }
  .dead { text-decoration: line-through; color: var(--ink-stamp-soviet); }
  .space {
    border: 1px dashed var(--border-paper);
    color: var(--ink-paper-muted);
    text-align: center;
    font-style: italic;
  }
</style>
