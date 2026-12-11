<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import "@fontsource/mrs-saint-delafield/latin-400.css";
  import type { Affiliation } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { stepItem } from "#lib/debug/keys.ts";
  import { readPalette } from "#lib/scene/palette.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import Passport from "./Passport.svelte";
  import Portrait from "./Portrait.svelte";
  import { openFiles, cuts, frames, hats, papers, suits, fitLine, type Look, type Identity } from "./wardrobe.ts";
  import brush from "./art/item-brush.webp";
  import horn from "./art/item-horn.webp";
  import wire from "./art/item-wire.webp";
  import sun from "./art/item-sun.webp";
  import beret from "./art/item-beret.webp";
  import ushanka from "./art/item-ushanka.webp";
  import tailleur from "./art/item-tailleur.webp";
  import flight from "./art/item-flight.webp";
  import wool from "./art/item-wool.webp";

  const palette = readPalette();
  const stock = stickerPaperTextureUrl(palette);
  const items = { horn, wire, sun, beret, ushanka, tailleur, flight, wool, bare: beret, none: horn };
  const affiliations: Affiliation[] = ["allied", "neutral", "soviet"];
  const agents = $state(openFiles());
  let index = $state(0);
  let affiliation = $state<Affiliation>("allied");
  const agent = $derived(agents[index]!);
  const other = $derived(agents[1 - index]!);
  const look = $derived(agent.aliases[affiliation]);
  const paper = $derived(papers[affiliation]);

  function cycle<K extends keyof Look>(key: K, options: readonly Identity[K][], direction: 1 | -1) {
    look[key] = stepItem(options, look[key], direction);
  }

  const choices = $derived([
    { category: "Outfit", label: suits[look.suit].label, image: items[look.suit],
      change: (d: 1 | -1) => cycle("suit", ["tailleur", "flight", "wool"], d) },
    { category: "Hair", label: cuts[look.hair].label, image: brush,
      change: (d: 1 | -1) => cycle("hair", agent.styles, d) },
    { category: "Hat", label: hats[look.hat].label, image: items[look.hat], off: look.hat === "bare",
      change: (d: 1 | -1) => cycle("hat", ["bare", "beret", "ushanka"], d) },
    { category: "Eyewear", label: frames[look.glasses].label, image: items[look.glasses], off: look.glasses === "none",
      change: (d: 1 | -1) => cycle("glasses", ["horn", "sun", "wire", "none"], d) },
  ]);
</script>

<svelte:head>
  <title>2D Wardrobe &amp; Identity</title>
</svelte:head>

<main style:--paper={`url("${stock}")`} {@attach feedback("Wardrobe2D", () => ({ index, affiliation }))}>
  <figure class="poster" {@attach feedback("WardrobePoster")}>
    <div class="scene" style:background-image={`url("${paper.scene}")`}>
      {#key look}
        <Portrait {look} crop="poster" label={`${agent.name} as ${look.given} ${look.surname}`} />
      {/key}
      <a href="/debug" aria-label="Back to debug workbenches">←</a>
    </div>
    <figcaption>
      <button class="swap" type="button" onclick={() => (index = 1 - index)} aria-label={`Switch operative to ${other.name}`}>
        <div class="identity">
          <span>{agent.name}</span>
          <small>Age {1962 - agent.born}</small>
        </div>
        <span class="arrows" aria-hidden="true">⇄</span>
        <div class="alternate"><Portrait look={other.aliases[affiliation]} crop="photo" /></div>
      </button>
    </figcaption>
  </figure>

  <div class="papers">
    <nav aria-label="Cover identity" {@attach feedback("WardrobeAliases")}>
      {#each affiliations as id (id)}
        <button
          type="button"
          class="tab"
          aria-pressed={id === affiliation}
          aria-label={`${id} alias, ${agent.aliases[id].surname}`}
          onclick={() => (affiliation = id)}
        >
          <InlineSymbol {id} size="2xl" />
          <span class="tab-name"><span {@attach fitLine}>{agent.aliases[id].surname}</span></span>
        </button>
      {/each}
    </nav>
    {#key look}
      <Passport bind:identity={agent.aliases[affiliation]} {affiliation} born={agent.born} {palette} />
    {/key}
  </div>

  <section class="rack" aria-label="Wardrobe" {@attach feedback("WardrobeChoices")}>
    {#each choices as item (item.category)}
      <div class="slip" role="group" aria-label={item.category}>
        <button type="button" class="back" aria-label={`Previous ${item.category.toLowerCase()}`} onclick={() => item.change(-1)}>‹</button>
        <button type="button" class="sample" aria-label={`${item.category}, ${item.label}`} onclick={() => item.change(1)}>
          <span class="category">{item.category}</span>
          {#key item.label}
            <div class="item" class:off={item.off}><img src={item.image} alt="" /></div>
          {/key}
          <span class="selection" aria-live="polite">{item.label}</span>
        </button>
        <button type="button" class="next" aria-label={`Next ${item.category.toLowerCase()}`} onclick={() => item.change(1)}>›</button>
      </div>
    {/each}
  </section>
</main>

<style>
  main {
    --font-print: "EB Garamond";
    --font-signature: "Mrs Saint Delafield";
    height: 100dvh;
    display: grid;
    grid-template-columns: minmax(0, 1fr) min(61vw, 99vh);
    grid-template-rows: auto 1fr;
    gap: var(--space-4) var(--space-6);
    padding: var(--space-6) var(--space-8);
    color: var(--ink-paper);
    font-family: var(--font-ui);
    background: url("./art/desk.webp") center / cover;
    overflow: hidden;
  }
  button { cursor: pointer; }
  .poster, .tab, .slip {
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    box-shadow: var(--shadow-lifted);
  }
  .poster {
    min-width: 0;
    min-height: 0;
    grid-row: 1 / -1;
    padding: var(--space-3);
    padding-bottom: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    rotate: -1.15deg;
  }
  .scene {
    position: relative;
    background-size: 100% 100%;
    overflow: hidden;
    box-shadow: inset 0 0 0.75rem var(--border-paper);
  }
  .scene :global(svg) {
    animation: develop var(--duration-standard) var(--ease-mechanical);
  }
  @keyframes develop {
    from { transform: translateX(-2%); filter: sepia(0.4); }
  }
  a {
    position: absolute;
    top: var(--space-2);
    left: var(--space-2);
    font-size: var(--font-size-overlay-title);
    display: grid;
    place-items: center;
    width: var(--icon-size-3xl);
    height: var(--icon-size-3xl);
    background: var(--surface-coffee);
    color: var(--light-lamp);
    border-radius: 50%;
    opacity: 0.83;
  }
  a:hover { opacity: 1; }
  .swap {
    display: flex;
    align-items: center;
    width: 100%;
    height: 10vh;
    justify-content: space-around;
    gap: var(--space-2);
    line-height: 1.05;
  }
  .identity { text-align: left; }
  .identity span {
    font-family: var(--font-display);
    font-size: var(--font-size-hero);
    font-weight: 800;
    text-transform: uppercase;
    display: block;
    transform: skew(-9deg);
  }
  small {
    font-size: var(--font-size-label);
    text-transform: uppercase;
    font-family: var(--font-typewriter);
    font-weight: 700;
    color: var(--ink-stamp-soviet);
    letter-spacing: 0.15em;
  }
  .arrows { font-size: var(--font-size-display); }
  .alternate {
    height: 86%;
    aspect-ratio: 0.86;
    padding: var(--space-1);
    background: var(--surface-sticker);
    box-shadow: var(--shadow-slip);
    rotate: 6deg;
    transition: transform var(--duration-fast);
  }
  .alternate :global(svg) {
    background: var(--surface-map-ocean);
    filter: sepia(0.5);
  }
  .swap:hover .alternate { transform: translateY(-12%) rotate(-9deg); }
  .papers {
    display: grid;
    grid-template-rows: 7.3vh auto;
  }
  .papers :global(.book) { aspect-ratio: 1.55; }
  nav {
    display: flex;
    justify-content: center;
    gap: var(--space-1);
    align-items: flex-start;
  }
  .tab {
    width: 30%;
    height: 131%;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: var(--space-3);
    padding-bottom: var(--space-3);
    font-family: var(--font-display);
    text-transform: uppercase;
    font-size: var(--font-size-overlay-title);
    font-weight: 700;
    letter-spacing: 0.06em;
    border-radius: 0.6rem 0.6rem 0 0;
    filter: brightness(0.72);
    transform: translateY(10%);
    transition: filter var(--duration-fast), transform var(--duration-fast);
  }
  .tab:hover { filter: brightness(0.93); transform: translateY(4%); }
  .tab-name {
    max-width: 74%;
    display: flex;
    justify-content: center;
    white-space: nowrap;
  }
  .tab[aria-pressed="true"] {
    transform: none;
    filter: none;
    border-top: 0.3rem solid var(--signal-espionage-deep);
    padding-bottom: var(--space-4);
  }
  .rack {
    display: grid;
    align-self: center;
    height: 100%;
    max-height: 12rem;
    grid-template-columns: repeat(4, minmax(0,1fr));
    gap: var(--space-4);
    padding-inline: var(--space-3);
    min-height: 0;
  }
  .slip {
    display: grid;
    grid-template-columns: 17% 1fr 17%;
    min-height: 0;
    grid-template-rows: minmax(0, 1fr);
    rotate: -1.5deg;
    outline: 1px solid var(--border-paper);
    outline-offset: -0.36rem;
    border-radius: 0.2rem;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }
  .slip:nth-child(2) { rotate: 2deg; }
  .slip:nth-child(3) { rotate: -2.3deg; }
  .slip:nth-child(4) { rotate: 1.3deg; }
  .slip:hover { transform: translateY(-0.32rem); }
  .back, .next {
    font-size: var(--font-size-hero);
    font-family: var(--font-print);
    color: var(--ink-stamp-soviet);
  }
  .back:hover, .next:hover { color: var(--signal-espionage); }
  .sample {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    justify-items: center;
    gap: var(--space-1);
    padding-block: var(--space-3);
    white-space: nowrap;
  }
  .item {
    position: relative;
    width: 100%;
    min-height: 0;
    animation: lay var(--duration-fast) var(--ease-mechanical);
  }
  @keyframes lay {
    from { transform: scale(0.93) rotate(-8deg); }
  }
  .item img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 0.16rem 0.12rem var(--border-paper));
  }
  .off img { opacity: 0.47; filter: sepia(1); }
  .off::after {
    content: "";
    position: absolute;
    height: 0.15rem;
    width: 85%;
    left: 7.5%;
    top: 50%;
    background: var(--ink-stamp-soviet);
    rotate: -32deg;
  }
  .category {
    font-size: var(--font-size-label);
    text-transform: uppercase;
    letter-spacing: 0.16em;
    font-weight: 700;
    color: var(--ink-stamp-soviet);
  }
  .selection {
    font-family: var(--font-print);
    font-style: italic;
    font-size: var(--font-size-sheet-title);
    line-height: 1.1;
    font-weight: 600;
  }
  @media (max-height: 50rem), (max-width: 84rem) {
    main { padding: var(--space-4) var(--space-6); gap: var(--space-3) var(--space-5); }
    .rack { gap: var(--space-3); }
    .tab { font-size: var(--font-size-sheet-title); }
    .identity span { font-size: var(--font-size-display); }
    .selection { font-size: var(--font-size-card-title); }
  }
</style>
