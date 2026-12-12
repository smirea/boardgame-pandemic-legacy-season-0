<script lang="ts" module>
  import { pack, type ReadingEntry } from "@repo/game";
  import { groups } from "#lib/cards/catalog.ts";
  import { normalizeReadingRef } from "./dispositions.ts";
  import { loadCardStock } from "#lib/cards/print.ts";

  const cards = new Map(groups.flatMap((group) => group.cards.map((card) => [card.id, card] as const)));
  let stock: ReturnType<typeof loadCardStock> | undefined;

  function printedCard(reading: ReadingEntry) {
    const ref = normalizeReadingRef(reading.ref);
    if (reading.kind !== "legacy" && reading.kind !== "operations") return null;
    if (reading.kind === "legacy" && !reading.text.startsWith("[FRONT]")) return null;
    const id = reading.kind === "operations" ? pack.operationsArchive[Number(ref.split("/")[1])]?.id : ref;
    const card = id && cards.get(id);
    if (!card) throw new Error(`Missing printed card for ${ref}`);
    stock ??= loadCardStock();
    return { card, stock };
  }
</script>

<script lang="ts">
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { disclosedText } from "./reading.ts";

  let { reading, line, palette }: { reading: ReadingEntry; line: number; palette: Palette } = $props();
  const ref = $derived(normalizeReadingRef(reading.ref));
  const print = $derived(printedCard(reading));
  const text = $derived(disclosedText(reading, line));
  const sealed = $derived(ref === "legacy/sealed-12-02");
  const legacy = $derived(pack.legacyArchive[ref]);
  const startsBack = $derived(sealed ? line === 1 : !!legacy?.back &&
    (legacy.marker !== "continue" || (!legacy.frontFlavor && !!legacy.backFlavor) || ref === "legacy/00-01"));
  let turns = $state(0);
  const flipped = $derived(turns % 2 === 1);
  let transcript = $state(false);
  let page = $state(0);
  let pages = $state(1);

  function measure(element: HTMLElement) {
    const measurePages = () => {
      if (!element.clientWidth) return;
      pages = Math.max(1, Math.round(element.scrollWidth / element.clientWidth));
      page = Math.min(page, pages - 1);
    };
    const observer = new ResizeObserver(measurePages);
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", measurePages);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measurePages);
    };
  }

  function turn() {
    turns++;
    soundscape.playFoley("card-flip");
  }

  function move(delta: number) {
    page += delta;
    soundscape.playFoley("paper-slide");
  }
</script>

<div class="evidence">
  <div class="object">
    {#if print && !transcript}
      {#await print.stock then assets}
        {#key turns}
          <div class="card" class:turned={turns > 0} style:--angle={flipped ? "68deg" : "-68deg"}>
            <PlayingCard stock={assets} card={print.card} reverse={startsBack !== flipped} />
          </div>
        {/key}
      {/await}
    {:else}
      <PaperSheet {palette} elevated crease stock={reading.kind === "debrief" ? "security" : "manila"}>
        <article>
          <h2>{reading.title}</h2>
          <div class="mask">
            <div class="copy" {@attach measure} style:transform={`translateX(${-100 * page}%)`}><RulesCopy {text} /></div>
          </div>
        </article>
      </PaperSheet>
    {/if}
  </div>
  <nav aria-label="Inspect locally">
    {#if print}
      {#if !transcript && !sealed}
        <button type="button" onclick={turn}>{startsBack !== flipped ? "Show front" : "Show back"}</button>
      {/if}
      <button type="button" onclick={() => { transcript = !transcript; soundscape.playFoley("paper-slide"); }}>
        {transcript ? "Show card" : "Read print"}
      </button>
    {/if}
    {#if (!print || transcript) && pages > 1}
      <button type="button" disabled={page === 0} onclick={() => move(-1)} aria-label="Previous page">←</button>
      <span aria-live="polite">{page + 1} / {pages}</span>
      <button type="button" disabled={page + 1 === pages} onclick={() => move(1)} aria-label="Next page">→</button>
    {/if}
  </nav>
</div>

<style>
  .evidence { height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) 3.5rem; gap: var(--space-3); }
  .object { display: grid; place-items: center; container-type: size; }
  .card { width: min(97cqw, 68cqh); transform: rotate(-2deg); }
  .turned { animation: turn var(--duration-standard) var(--ease-mechanical); }
  @keyframes turn { from { transform: perspective(40rem) rotateY(var(--angle)) rotate(-5deg); } }
  article { display: grid; grid-template-rows: auto minmax(0, 1fr); padding: var(--space-6); width: 96cqw; height: min(96cqh, 44rem); }
  h2 { font-family: var(--font-display); text-transform: uppercase; font-size: var(--font-size-overlay-title);
    border-bottom: double var(--ink-stamp-soviet); padding-bottom: var(--space-2); margin-bottom: var(--space-4); }
  .mask { overflow: clip; }
  .copy { height: 100%; column-width: 100cqw; column-gap: 0; column-fill: auto; white-space: pre-line; overflow-wrap: anywhere;
    font-size: var(--font-size-card-title); line-height: 1.4; transition: transform var(--duration-standard) var(--ease-mechanical); }
  nav { display: flex; justify-content: center; align-items: center; gap: var(--space-2); }
  button, span { background: var(--surface-chrome); padding: var(--space-2) var(--space-3); font-variant-numeric: tabular-nums; }
  button { cursor: pointer; }
  button:enabled:hover { color: var(--signal-attention); }
  button:disabled { color: var(--ink-muted); cursor: default; }
</style>
