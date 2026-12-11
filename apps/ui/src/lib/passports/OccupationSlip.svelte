<script lang="ts">
  import { pack, type OccupationId } from "@repo/game";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { occupationPrint, fitLine } from "./prints.ts";
  let { id }: { id: OccupationId } = $props();
  const occupation = $derived(pack.occupationById[id]);
</script>

<section>
  <h2><span {@attach fitLine}>{occupation.name}</span></h2>
  <img src={occupationPrint(id)} alt="" />
  <p><RulesCopy text={occupation.text} /></p>
  <i aria-hidden="true"></i>
</section>

<style>
  section {
    min-height: 0;
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: var(--space-1-5);
    padding: var(--space-3-5);
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    outline: 1px solid var(--ink-stamp-neutral);
    outline-offset: -0.4rem;
    rotate: -1.4deg;
    box-shadow: var(--shadow-document);
    font-style: italic;
    line-height: 1.1;
    border-radius: 2%;
  }
  h2 {
    display: flex;
    color: var(--surface-passport-allied);
    font-size: var(--font-size-overlay-title);
    width: 84%;
    min-width: 0;
  }
  span {
    flex: none;
    width: max-content;
    transform-origin: left;
    border-bottom: 0.15rem solid var(--signal-classified-deep);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  p {
    font-size: var(--font-size-body);
  }
  i,
  i::before {
    position: absolute;
    border: 0.17rem solid var(--ink-passport-foil);
    border-radius: 2rem;
    box-shadow:
      inset 0.04rem 0.09rem 0.12rem var(--surface-coffee),
      0.08rem 0.16rem 0.13rem var(--surface-cigar);
  }
  i {
    width: 7%;
    height: 32%;
    top: -12%;
    right: 6%;
    rotate: 12deg;
  }
  i::before {
    content: "";
    inset: 15% 14% 4%;
    border-top: none;
  }
</style>
