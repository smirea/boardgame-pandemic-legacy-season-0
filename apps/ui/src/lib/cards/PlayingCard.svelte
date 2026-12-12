<script lang="ts" module>
  // Feedback copies even lazy images. Keep each gallery slot and accessible name in place
  // while keeping hundreds of offscreen bitmaps out of the screenshot.
  const galleries = new WeakMap<Element, IntersectionObserver>();
  function observeThumbnail(element: HTMLElement) {
    const gallery = element.closest(".gallery");
    if (!gallery) throw new Error("Gallery thumbnail outside a gallery");
    let observer = galleries.get(gallery);
    if (!observer) {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.toggleAttribute("data-distant", !entry.isIntersecting);
      }, { root: gallery, rootMargin: "320px" });
      galleries.set(gallery, observer);
    }
    observer.observe(element);
    return () => observer.unobserve(element);
  }
</script>

<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { cityContext } from "#lib/board/cityInfo.ts";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { originalSide, type Card } from "./catalog.ts";
  import { NO_MARKS, type CardMarks } from "./cityCard.ts";
  import { printCard, scan, type CardStock } from "./print.ts";

  let {
    stock, card, marks = NO_MARKS, reverse = false, thumbnail = false, original = false,
  }: {
    stock: CardStock;
    marks?: CardMarks;
    thumbnail?: boolean | "gallery";
    original?: boolean;
  } & ({ card: Card; reverse?: boolean } | { card: null; reverse: true }) = $props();

  const src = $derived(card && (original ? originalSide(card, reverse).url : scan(card, reverse)));
  const backing = $derived.by(() => {
    if (!card || (reverse && card.back === "player")) return "Player";
    if (!reverse) return;
    if (card.face.kind === "threat" || card.face.kind === "infection") return "Threat";
    if (card.face.kind === "alias") return "Temporary alias";
  });
  const id = $derived(backing ? `back/${backing.toLowerCase().replace(" ", "-")}` : card!.id);
  const label = $derived.by(() => {
    if (backing) return `${backing} card · face down`;
    const { title, face } = card!;
    if (reverse || original) return `${title} · ${reverse ? "reverse" : "original"}`;
    if (face.kind === "infection") return `${title} · Infection · Starting intensity ${face.intensity}`;
    if (face.kind === "reference") return [title, ...face.stickers.map(s => s.title)].join(" · ");
    if (face.kind !== "city") return `${title} · ${face.kind}`;
    const { here, shown, counted, ruledOut, target, report, locked } = marks;
    return [title, "city", cityContext(face.city), here && `Here · ${here}`, shown && "Shown", counted && `${counted.place} of ${counted.of}`,
      ruledOut && "Ruled out", target && "Target", locked && "Locked", report && `${report.agents} agents`,
      report?.safehouse && "Safehouse", report?.incident && "Incident", report?.team && `${report.team} team`,
      report?.surveillance && `Surveillance ${report.surveillance}`].filter(Boolean).join(" · ");
  });

  function paint(element: HTMLElement) {
    let current = true;
    const print = printCard(stock, card, reverse, marks, thumbnail ? 1 : 3);
    void print.then((canvas) => {
      if (current) element.replaceChildren(canvas);
    });
    return () => {
      current = false;
      element.replaceChildren();
    };
  }
</script>

<span
  class="playing-card"
  class:wide={card?.face.kind === "reference"}
  data-card={id}
  role="img"
  aria-label={label}
  {@attach thumbnail === "gallery" ? observeThumbnail : undefined}
  {@attach feedback("PlayingCard", () => ({ id, reverse, original, marks: reverse || original ? undefined : marks }))}
>
  {#if src}
    {#key src}<ArchivePrint {src} {label} lazy={!!thumbnail} />{/key}
  {:else}
    <span class="print" {@attach paint}></span>
  {/if}
</span>

<style>
  .playing-card {
    display: block;
    width: 100%;
    aspect-ratio: 250 / 350;
    overflow: hidden;
    border-radius: 3.5% / 2.5%;
    box-shadow: var(--shadow-slip);
    background: var(--surface-chrome);
  }
  .wide { aspect-ratio: auto; }
  .print, .print :global(canvas) { display: block; width: 100%; height: 100%; }
  .wide .print, .wide :global(canvas), .wide :global(img) { height: auto; }
  .playing-card:not(.wide):global([data-distant]) > :global(*) { display: none; }
</style>
