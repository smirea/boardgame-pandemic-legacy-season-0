<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import Illustration from "#lib/Illustration.svelte";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import StickerStrip from "#lib/packages/StickerStrip.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { ruleNotes } from "#lib/tutorial/references.ts";
  import type { Mention } from "#lib/tutorial/dialogue.ts";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { notes } from "#lib/tutorial/topics.ts";
  import type { Insert } from "./inserts.ts";
  import StoryArt from "./StoryArt.svelte";

  let { sheet, source, mentions, entrance = false, outerManagedIllustration = false }: {
    sheet: Insert;
    source: string;
    mentions?: readonly Mention[];
    entrance?: boolean;
    outerManagedIllustration?: boolean;
  } = $props();
  const guide = getGuide();
  let entranceReady = $state(false);
</script>

{#snippet blankBoxes(count: number)}
  <span class="boxes" aria-label={count === 1 ? "Empty box" : `${count} empty boxes`} role="img">
    {#each Array(count) as _, i (i)}<i></i>{/each}
  </span>
{/snippet}

{#snippet print(url: string)}
  {#if outerManagedIllustration}
    <Illustration src={url} label="" />
  {:else}
    <StoryArt kind="card" load={() => url}>
      {#snippet children(src)}<Illustration {src} label="" />{/snippet}
    </StoryArt>
  {/if}
{/snippet}

{#snippet copy(text: string)}
  {#if guide?.enabled}
    <RulesCopy {text} help />
  {:else}
    {#each text.split(/(Cover Occupation|Deep Cover|Counter Surveillance)/gi) as part, i (i)}
      {#if i % 2}{part}{:else}<RulesCopy text={part} />{/if}
    {/each}
  {/if}
{/snippet}

<article {@attach feedback("PackageInsert", () => ({ source, title: sheet.title }))}>
  <header>
    <h2>{sheet.title}</h2>
    {#if source.toLowerCase() !== sheet.title.toLowerCase()}<small>{source}</small>{/if}
  </header>
  {#if sheet.quote}
    <div class="lead">
      {#if sheet.illustration}<div class="photo">{@render print(sheet.illustration)}</div>{/if}
      <p><RulesCopy text={sheet.quote} help quoted {mentions} /></p>
    </div>
  {:else if sheet.illustration}
    {#if entrance && !outerManagedIllustration}
      <!-- Keep the issued card on the stock while StoryArt decodes the reading. -->
      <div class="plan entrance" data-motion={actor("slot", "entrance-47")}
        style:background-image={entranceReady ? undefined : `url(${sheet.illustration})`}>
        <StoryArt kind="card" load={() => sheet.illustration!} bind:ready={entranceReady}>
          {#snippet children(src)}<Illustration {src} label="" />{/snippet}
        </StoryArt>
      </div>
    {:else}
      <div class="plan" class:entrance data-motion={entrance ? actor("slot", "entrance-47") : undefined}>
        {@render print(sheet.illustration)}
      </div>
    {/if}
  {/if}
  {#if sheet.stickers}
    <StickerStrip stickers={sheet.stickers} />
  {/if}
  {#each sheet.slips ?? [] as slip, index (index)}
    {@const topic = slip.rule && ruleNotes[slip.rule]}
    <section class:illustrated={!!slip.art}>
      {#if slip.art}<div class="photo">{@render print(slip.art)}</div>{/if}
      <div>
        <div class="label">
          <h3>
            {#if topic && guide?.allows(topic)}
              <RuleTerm {topic} symbol={slip.icon ?? notes[topic].symbol} text={slip.title} />
            {:else}
              {#if slip.icon}<InlineSymbol id={slip.icon} />{/if}{slip.title}
            {/if}
          </h3>
          {#if slip.mark}<small>{slip.mark}</small>{/if}
          {#if slip.cost !== undefined}<b>Cost {slip.cost}{slip.each ? " each" : ""}</b>{/if}
        </div>
        {#each slip.text.split("\n\n").filter(Boolean) as paragraph, i (i)}
          {#if paragraph === "Discovering new areas of PEARL" || paragraph === "Hatchways"}
            <h4>{paragraph}</h4>
          {:else}
            <p>{@render copy(paragraph)}</p>
          {/if}
        {/each}
        {#if slip.example}
          <figure>
            <figcaption>Restriction · Example only</figcaption>
            <blockquote>
              <strong>{slip.example.title}</strong>
              <p>{slip.example.text}</p>
            </blockquote>
          </figure>
        {/if}
        {#if slip.city}<small class="city">City</small>{/if}
        {#if slip.boxes}<div class="marks">{@render blankBoxes(slip.boxes)}</div>{/if}
      </div>
    </section>
  {/each}
</article>

<style>
  article {
    width: min(96cqw, 43rem); padding: var(--space-6); font-size: var(--font-size-card-title); line-height: 1.35;
    font-variant-numeric: tabular-nums; overflow-wrap: normal; white-space: normal;
  }
  header, .label { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); flex-wrap: wrap; }
  header { padding-bottom: var(--space-2); margin-bottom: var(--space-4); border-bottom: double var(--ink-stamp-soviet); }
  h2, h3 { font-family: var(--font-display); text-transform: uppercase; font-weight: 700; line-height: 1.15; }
  h2 { font-size: var(--font-size-display); }
  h3 { display: flex; gap: var(--space-1); align-items: center; font-size: var(--font-size-sheet-title); }
  h4 { font-weight: 700; margin-top: var(--space-2); color: var(--ink-stamp-allied); }
  small { font-size: var(--font-size-label); font-family: var(--font-typewriter); font-weight: 700; text-transform: uppercase; }
  header small { color: var(--ink-stamp-soviet); }
  .lead, .illustrated { display: flex; align-items: center; gap: var(--space-4); }
  .lead { font-weight: 600; font-size: var(--font-size-overlay-title); line-height: 1.25; font-family: var(--font-print); }
  .lead p { white-space: pre-line; }
  .photo { display: grid; place-items: center; width: 8rem; min-height: 6rem; flex: none; }
  .photo:has(:global(img)) { height: 6rem; mix-blend-mode: multiply; }
  .lead .photo { width: 11rem; height: 9rem; }
  .plan { height: min(14rem, 33cqh); }
  .entrance {
    margin-inline: auto;
    aspect-ratio: 5 / 7;
    background: var(--surface-blueprint-deep) center / contain no-repeat;
    box-shadow: var(--shadow-slip);
    border: 0.3rem solid var(--surface-sticker);
  }
  .entrance :global(.image) { transition: none; }
  section {
    background: var(--surface-sticker); border-left: 0.25rem solid var(--ink-stamp-allied); box-shadow: var(--shadow-slip);
    padding: var(--space-3) var(--space-4); margin-top: var(--space-3);
  }
  section small { color: var(--ink-stamp-allied); }
  section p { white-space: pre-line; margin-top: var(--space-1); text-wrap: pretty; }
  p + p { margin-top: var(--space-2); }
  b { white-space: nowrap; padding: var(--space-1) var(--space-3); background: var(--ink-paper); color: var(--surface-sticker); }
  .city { display: block; width: 10rem; margin-top: var(--space-2); border-bottom: 1px solid; }
  figure { margin: var(--space-4) auto 0; max-width: 26rem; font-size: var(--font-size-body); }
  figcaption { color: var(--ink-stamp-allied); font-family: var(--font-typewriter); font-weight: 700; text-transform: uppercase; }
  blockquote { padding: var(--space-3); border: 1px solid var(--border-paper); background: var(--surface-manila); }
  .marks { margin-top: var(--space-2); }
  .boxes { display: flex; gap: var(--space-2); }
  i { width: 1em; height: 1em; border: 1px solid; background: var(--surface-sticker); }
  @container (width < 38rem) or (height < 34rem) {
    article { padding: var(--space-4); font-size: var(--font-size-body); line-height: 1.28; }
    section { padding: var(--space-2) var(--space-3); }
    h2 { font-size: var(--font-size-overlay-title); }
    header { margin-bottom: var(--space-3); }
  }
</style>
