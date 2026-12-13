<script lang="ts" module>
  import type { PrintFailures } from "./print.ts";
  export { printNotice };

  function returnFocus(button: HTMLButtonElement, selector: string) {
    const scope = button.closest("dialog, main");
    return () => {
      if (document.activeElement === button) {
        scope?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
      }
    };
  }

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
  import { cityCardContext } from "#lib/board/cityInfo.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { originalSide, type Card } from "./catalog.ts";
  import { NO_MARKS, type CardMarks } from "./cityCard.ts";
  import { MissingArtwork, printCard, scan, type CardStock } from "./print.ts";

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
    return [title, "city", cityCardContext(face.city), here && `Here · ${here}`, shown && "Shown", counted && `${counted.place} of ${counted.of}`,
      ruledOut && "Ruled out", target && "Target", locked && "Locked", report && `${report.agents} agents`,
      report?.safehouse && "Safehouse", report?.incident && "Incident", report?.team && `${report.team} team`,
      report?.surveillance && `Surveillance ${report.surveillance}`].filter(Boolean).join(" · ");
  });

  const identity = $derived.by(() => {
    if (backing || card?.face.kind === "infection") return label;
    if (card?.face.kind === "satellite") return `${card.title} Satellite`;
    return card?.title;
  });

  let attempt = $state(0);
  const retry = () => attempt++;
  const missing = $derived(stock.failures?.has(retry));

  // A retry replaces the bitmap. Keep its notice and focus until this face loads or leaves.
  $effect(() => {
    const { failures } = stock;
    if (!failures) return;
    void id;
    void src;
    return () => failures.delete(retry);
  });

  function watchScan(element: HTMLElement) {
    const { failures } = stock;
    if (!failures) return;
    let current = true;
    // Catch ArchivePrint's error at the image, including late events after a turn.
    const image = element.querySelector("img")!;
    image.addEventListener("load", () => {
      if (current) failures.delete(retry);
    }, { once: true });
    image.addEventListener("error", event => {
      event.stopImmediatePropagation();
      if (current) failures.set(retry, "archive scans");
    }, { capture: true, once: true });
    return () => { current = false; };
  }

  function paint(element: HTMLElement) {
    let current = true;
    const { failures } = stock;
    const print = printCard(stock, card, reverse, marks, thumbnail ? 1 : 3);
    void print.then((canvas) => {
      if (!current) return;
      failures?.delete(retry);
      element.replaceChildren(canvas);
    }, error => {
      if (!failures || !(error instanceof MissingArtwork)) throw error;
      if (current) failures.set(retry, stock.mapBase ? "card artwork" : error.message);
    });
    // The layout conductor may still need the detached bitmap for a departing sheet.
    return () => { current = false; };
  }
</script>

{#snippet printNotice(failures: PrintFailures, focusTarget?: string, compact = false)}
  {#if failures.size}
    <div class="notice">
      <span class:sr-only={compact} role="alert">Unavailable · {[...new Set(failures.values())].join(", ")}</span>
      <button type="button" onclick={event => failures.retry(focusTarget ? returnFocus(event.currentTarget, focusTarget) : undefined)}>Retry images</button>
    </div>
  {/if}
{/snippet}

<span
  class="playing-card"
  class:missing
  class:wide={card?.face.kind === "reference"}
  data-card={id}
  role="img"
  aria-label={missing ? `${label} · Image unavailable` : label}
  {@attach thumbnail === "gallery" ? observeThumbnail : undefined}
  {@attach feedback("PlayingCard", () => ({ id, reverse, original, marks: reverse || original ? undefined : marks }))}
>
  {#key attempt}
    {#if src}
      {#key src}
        <span class="scan" {@attach watchScan}><ArchivePrint {src} {label} lazy={!!thumbnail && !attempt} /></span>
      {/key}
    {:else}
      {#key id}
        <span class="print" {@attach paint}></span>
      {/key}
    {/if}
  {/key}
  {#if missing}
    <span class="unavailable">
      <span class="mark" aria-hidden="true">
        {#if !reverse && card?.face.kind === "satellite"}
          <InlineSymbol id="satellite" size="fill" />
        {:else if !reverse && card?.face.kind === "escalation"}
          <strong>!</strong>
        {:else}
          ?
        {/if}
      </span>
      <span class="identity">{identity}</span>
    </span>
  {/if}
</span>

<style>
  .notice {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    padding: var(--space-1) var(--space-2);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-size: var(--font-size-control);
  }
  .notice button {
    background: var(--surface-desk);
    color: var(--ink-primary);
    padding: var(--space-1) var(--space-2);
    white-space: nowrap;
    cursor: pointer;
  }
  .notice button:hover { color: var(--signal-attention); }
  .scan { display: contents; }
  .missing .scan, .missing .print { display: none; }
  :global([data-hand-card]) > .playing-card:has(+ :global(.loading)) .unavailable { display: none; }
  .missing { container-type: inline-size; }
  .unavailable {
    display: grid;
    place-items: center;
    height: 100%;
    text-align: center;
    font-size: var(--font-size-body);
    color: var(--ink-primary);
  }
  .identity { padding: var(--space-2); overflow-wrap: anywhere; }
  .mark { display: none; }
  @container (width < 6rem) {
    .identity { display: none; }
    .mark {
      display: grid;
      place-items: center;
      width: 66%;
      aspect-ratio: 1;
      font-size: var(--font-size-card-title);
      line-height: 1;
    }
    .mark strong {
      display: grid;
      place-items: center;
      width: 100%;
      aspect-ratio: 1;
      border-radius: 50%;
      background: var(--ink-stamp-soviet);
      color: var(--surface-manila);
      font-size: var(--font-size-sheet-title);
    }
  }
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
  .wide.missing { aspect-ratio: 2000 / 1569; }
  .print, .print :global(canvas) { display: block; width: 100%; height: 100%; }
  .wide .print, .wide :global(canvas), .wide :global(img) { height: auto; }
  .playing-card:not(.wide):global([data-distant]) > :global(*) { display: none; }
</style>
