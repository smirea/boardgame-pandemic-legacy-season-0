<script lang="ts">
  import "@fontsource/eb-garamond/latin-600.css";
  import "@fontsource/eb-garamond/latin-600-italic.css";
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import { valiseFeltTextureUrl, valiseLeatherTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import type { Arrival } from "./arrivals.svelte.ts";
  import { play, unveiling } from "./motion.svelte.ts";
  import Impression from "./Impression.svelte";
  import Poster from "./Poster.svelte";
  import Proof from "./Proof.svelte";

  let { visit, palette, paused, writing, reduced, onfinish }: {
    visit: Arrival; palette: Palette; paused: boolean; writing: boolean; reduced: boolean; onfinish: () => void;
  } = $props();
  const world = $derived(visit.outfits[0]);
  const prints = $derived([...visit.regional, ...visit.outfits.slice(1)]);
  const city = $derived(pack.cityById[visit.entry.city]);
  const region = $derived(pack.regionNames[city.region]);
  let inspecting = $state(false);
  const motion = play(unveiling(untrack(() => !!world)), () => paused || inspecting, finish, undefined, () => reduced, () => writing);
  const frame = $derived(motion.pose);
  let dialog: HTMLDialogElement;
  let resume = $state<HTMLButtonElement>();

  function dismiss() {
    motion.dismiss({ open: 0 });
  }

  function finish() {
    dialog.close();
    onfinish();
  }

  $effect(() => {
    if (motion.hidden) {
      resume?.focus({ preventScroll: true });
      return;
    }
    const surface = dialog;
    surface.showModal();
    return () => surface.close();
  });
</script>

<dialog bind:this={dialog} class={{ reduced, world: !!world, single: prints.length === 1 && !world }} aria-labelledby="travel-title"
  onkeydown={(event) => { if (event.key === "Escape") event.stopPropagation(); }}
  oncancel={(event) => { event.preventDefault(); dismiss(); }}
  {@attach feedback("TravelReward", () => ({ city: city.id, book: visit.book, outfit: world?.item.id }))}>
  {#if world}
    <div class="cinema" style:clip-path={`inset(${(1 - frame.open) * 50}% 0)`}>
      <Poster {visit} {palette} light={frame.light} model={frame.model} drift={frame.drift} />
      <section class="credits">
        <div class="titles" style:opacity={frame.type} style:translate={`${(1 - frame.type) * 15}% 0`}>
          {@render traveler()}
          <p class="complete">All {pack.cities.length} cities</p>
          <h2 id="travel-title">{world.item.label}</h2>
          <p class="wardrobe">{world.fresh ? "New outfit in" : "Outfit in"} the shared wardrobe</p>
        </div>
        <div class="last" style:opacity={frame.prints}>
          {city.name} · {region} complete
        </div>
        {@render proofs()}
      </section>
    </div>
  {:else}
    <div class="case" style:background-image={`url(${valiseLeatherTextureUrl(palette)})`}
      style:opacity={frame.open}
      style:transform={`perspective(60rem) translateY(${(1-frame.open) * 40}%) rotateX(${(1-frame.open)*36}deg) rotate(-1deg)`}>
      <div class="felt" style:background-image={`url(${valiseFeltTextureUrl(palette)})`}>
        <section class="ticket" style:transform={`rotate(${3 * frame.model}deg) translateY(${(1-frame.model) * 18}%)`}>
          {@render traveler()}
          <h2 id="travel-title">{region}</h2>
          <p class="complete">Region complete</p>
          <div class="mark"><Impression {palette} {visit} /></div>
        </section>
        <section class="collection" style:opacity={frame.type}>
          <p class="wardrobe">{visit.regional[0]!.fresh ? "New in" : "In"} the shared wardrobe</p>
          {@render proofs()}
        </section>
        {#if frame.light < 1}
          <div class="lid" style:background-image={`url(${valiseLeatherTextureUrl(palette)})`}
            style:transform={`perspective(70rem) rotateX(${frame.light * 94}deg)`}></div>
        {/if}
      </div>
    </div>
  {/if}
  <footer style:opacity={frame.open}>
    <button type="button" aria-disabled={motion.dismissing} onclick={dismiss}>Continue <span aria-hidden="true">→</span></button>
    <button type="button" aria-disabled={motion.dismissing} onclick={() => { if (!motion.dismissing) inspecting = true; }}>Inspect board</button>
  </footer>
</dialog>
{#if inspecting && !paused}
  <button type="button" bind:this={resume} class="resume" onclick={() => inspecting = false}>Return to reward</button>
{/if}

{#snippet traveler()}
  <div class="traveler">
    <InlineSymbol id={visit.book.affiliation} size="xl" />
    <span>{visit.name} · {visit.book.affiliation}</span>
  </div>
{/snippet}

{#snippet proofs()}
  <div class="proofs">
    {#each prints as edition, index (edition.item.id)}
      <Proof {palette} {edition} seat={visit.book.color} {index} total={prints.length} progress={frame.prints} />
    {/each}
  </div>
{/snippet}

<style>
  dialog {
    position: fixed;
    inset: 0;
    margin: auto;
    padding: 0;
    width: min(72rem, 80vw);
    max-width: none;
    max-height: none;
    background: transparent;
    border: none;
    overflow: visible;
    pointer-events: auto;
    color: var(--surface-map-margin);
    font-family: var(--font-print);
    text-align: center;
    line-height: 1;
  }
  dialog::backdrop {
    background: color-mix(in srgb, var(--surface-desk) 68%, transparent);
  }
  dialog.reduced { transition: none; }
  @media (prefers-reduced-motion: no-preference) {
    dialog:not(.reduced) {
      transition: display var(--duration-fast) allow-discrete, overlay var(--duration-fast) allow-discrete, translate var(--duration-fast) var(--ease-mechanical), opacity var(--duration-fast);
    }
    dialog:not(.reduced):not([open]) { translate: 0 2rem; opacity: 0; pointer-events: none; }
    @starting-style {
      dialog:not(.reduced)[open] { translate: 0 2rem; opacity: 0; }
    }
  }
  .single { width: min(54rem, 72vw); }
  .single .ticket { width: 46%; }
  .world { width: 100vw; height: 100vh; overflow: hidden; }
  .cinema {
    position: absolute;
    inset: 0;
    background: var(--surface-desk) url("../../game/art/linen.webp") center/cover;
    background-blend-mode: luminosity;
  }
  .credits {
    position: absolute;
    inset: 8% 4.5% 12% 53%;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: stretch;
    gap: var(--space-6);
  }
  .titles {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    rotate: -3deg;
  }
  .traveler, .last, .complete, button {
    font-family: var(--font-display);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
  }
  .traveler, .last {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    font-size: var(--font-size-card-title);
    line-height: 1.2;
  }
  .traveler { overflow-wrap: anywhere; }
  .complete { font-size: var(--font-size-overlay-title); color: var(--ink-stamp-soviet); }
  .titles .complete {
    color: var(--surface-saffron);
    border-block: 0.1rem solid;
    padding-block: var(--space-1-5);
    letter-spacing: 0.23em;
  }
  h2 {
    font-style: italic;
    font-weight: 600;
    font-size: var(--font-size-poster);
    letter-spacing: -0.036em;
  }
  .titles h2 {
    font-size: 5rem; /* lint-design:allow-display-size */
    line-height: 0.94;
    color: var(--surface-map-margin);
    text-shadow: 0.14rem 0.2rem var(--surface-vermilion);
  }
  .wardrobe { font-size: var(--font-size-overlay-title); font-style: italic; }
  .last { margin-top: var(--space-4); color: var(--surface-saffron); }
  .last::after, .last::before { content: ""; flex: 1; border-top: 1px solid; }
  .case {
    padding: var(--space-6);
    border-radius: 1.75rem;
    border: 0.18rem solid var(--surface-ashtray);
    outline: 0.13rem dashed var(--ink-passport-foil);
    outline-offset: -0.75rem;
    box-shadow: 0 0.4rem var(--surface-ashtray), 0 1.4rem var(--surface-desk-wood-grain), var(--shadow-lifted);
  }
  .felt {
    position: relative;
    display: flex;
    align-items: center;
    height: min(26rem, 52vh);
    padding: var(--space-6);
    gap: var(--space-4);
    border-radius: 0.7rem;
    box-shadow: inset 0.15rem 0.55rem 1.2rem var(--surface-desk);
  }
  .lid {
    position: absolute;
    inset: 0;
    transform-origin: center top;
    border: 0.15rem solid var(--surface-ashtray);
    backface-visibility: hidden;
    box-shadow: var(--shadow-lifted);
  }
  .case::after, .lid::after {
    position: absolute;
    content: "";
    width: 12%;
    height: 6%;
    background: var(--ink-passport-foil) url("../../game/art/grain.svg");
    border: 0.18rem outset var(--surface-ashtray);
    box-shadow: 0 0.2rem var(--surface-coffee);
    left: 44%;
    bottom: -4%;
    border-radius: 0.25rem;
  }
  .ticket {
    width: 34%;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--space-3);
    color: var(--ink-paper);
    background: var(--surface-map-margin) url("../../game/art/grain.svg");
    outline: 0.19rem double var(--surface-ashtray);
    outline-offset: -0.65rem;
    box-shadow: var(--shadow-document);
    padding: var(--space-6) var(--space-4);
  }
  .mark { width: min(12rem, 21vh); mix-blend-mode: multiply; }
  .collection {
    flex: 1;
    display: grid;
    gap: var(--space-4);
    color: var(--surface-map-margin);
  }
  .proofs {
    display: flex;
    height: min(18rem, 32vh);
    gap: var(--space-2);
    justify-content: center;
    --proof-width: min(15rem, 25vh);
  }
  .credits .proofs {
    height: min(14rem, 24vh);
    --proof-width: min(11rem, 19vh);
  }
  footer {
    position: absolute;
    top: calc(100% + 2.75rem);
    right: 0;
    display: flex;
    flex-direction: row-reverse;
    gap: var(--space-3);
  }
  button {
    padding: var(--space-3) var(--space-5);
    font-size: var(--font-size-button);
    background: var(--surface-map-margin) url("../../game/art/grain.svg");
    color: var(--ink-paper);
    cursor: pointer;
    box-shadow: var(--shadow-lifted);
  }
  button:hover { background-color: var(--surface-saffron); }
  .world footer { top: auto; bottom: 4vh; right: 4.5%; }
  .resume { position: fixed; bottom: 12rem; left: 50%; translate: -50% 0; z-index: var(--z-show); }
</style>
