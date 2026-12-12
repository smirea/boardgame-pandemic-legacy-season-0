<script lang="ts">
  import { pack, type OccupationId } from "@repo/game";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { occupationPrint, fitLine } from "./prints.ts";
  import brass from "./art/brass.webp";
  let { id, large = false }: { id: OccupationId; large?: boolean } = $props();
  const occupation = $derived(pack.occupationById[id]);
</script>

<section class:large>
  <h2 class:long={occupation.name.length > 20}><span {@attach fitLine}>{occupation.name}</span></h2>
  <img class="scene" src={occupationPrint(id)} alt="" />
  <p><RulesCopy text={occupation.text} /></p>
  <img class="clip" src={brass} alt="" />
</section>

<style>
  section {
    min-height: 0;
    min-width: 0;
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1-5);
    padding: var(--space-3-5);
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    outline: 1px solid var(--ink-stamp-neutral);
    outline-offset: -0.45rem;
    rotate: -1.5deg;
    box-shadow: 0 0.08rem 0.08rem var(--surface-cigar), 0.08rem 0.35rem 0.48rem var(--surface-ashtray);
    font-style: italic;
    line-height: 1.08;
    border-radius: 0.75rem 1rem 0.8rem 0.55rem;
  }
  .large {
    padding: var(--space-5) var(--space-6);
    outline-offset: -0.75rem;
    gap: var(--space-2);
    border-radius: 1.15rem;
  }
  h2 {
    display: flex;
    color: var(--surface-passport-allied);
    font-size: var(--font-size-overlay-title);
    width: 84%;
    min-width: 0;
  }
  .large h2 {
    font-size: var(--font-size-poster);
  }
  .large .long {
    font-size: var(--font-size-hero);
  }
  span {
    flex: none;
    width: max-content;
    transform-origin: left;
    border-bottom: 0.08em solid var(--surface-vermilion);
    border-radius: 0 0 30% 3%;
  }
  .scene {
    width: 100%;
    height: 100%;
    object-fit: cover;
    mix-blend-mode: multiply;
  }
  p {
    font-size: var(--font-size-body);
    text-wrap: pretty;
  }
  .large p {
    font-size: var(--font-size-sheet-title);
  }
  .clip {
    clip-path: polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, 22% 15%, 22% 84%, 25% 88%, 32% 90%, 47% 92%, 57% 92%, 68% 90%, 75% 87%, 78% 84%, 78% 15%, 76% 12%, 71% 10%, 64% 8%, 51% 7%, 38% 8%, 29% 10%, 23% 13%, 22% 15%, 0 0);
    position: absolute;
    height: min(37%, 21cqh);
    top: -13%;
    right: 8%;
    rotate: 9deg;
    filter: drop-shadow(0.16rem 0.34rem 0.18rem var(--surface-cigar));
    mix-blend-mode: multiply;
    border-radius: 4rem;
    pointer-events: none;
  }
  @container booklet (height < 46rem) {
    .large {
      gap: var(--space-1-5);
      padding: var(--space-3-5) var(--space-4);
      outline-offset: -0.55rem;
    }
    .large p { font-size: var(--font-size-card-title); }
    .large h2 { font-size: var(--font-size-hero); }
    .large .long { font-size: var(--font-size-display); }
  }
</style>
