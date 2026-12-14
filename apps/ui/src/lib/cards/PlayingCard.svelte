<script lang="ts" module>
  import { pack } from "@repo/game";
  import type { Card } from "./catalog.ts";
  import type { PrintFailures } from "./print.ts";
  export { printNotice, incidentNote };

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
  import { untrack } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { cityCardContext } from "#lib/board/cityInfo.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { cardMechanics } from "#lib/tutorial/mechanics.ts";
  import MechanicSlip from "#lib/tutorial/MechanicSlip.svelte";
  import { backingFor } from "./catalog.ts";
  import { getEditions, getKeypads, type Edition } from "./editions.ts";
  import { CARD, NO_MARKS, type CardMarks } from "./cityCard.ts";
  import { INSERT_EDGE, insertArtHeight } from "./deckCards.ts";
  import { cardPrintKey, MissingArtwork, peekPrintedCard, printCard, type CardStock } from "./print.ts";

  let {
    stock, card, marks = NO_MARKS, reverse = false, thumbnail = false, mechanics, sample,
  }: {
    stock: CardStock;
    marks?: CardMarks;
    thumbnail?: boolean | "gallery";
    mechanics?: boolean;
    sample?: Edition;
  } & ({ card: Card; reverse?: boolean } | { card: null; reverse: true }) = $props();

  const editions = getEditions();
  const keypads = getKeypads();
  const guide = getGuide();
  const showMechanics = $derived(mechanics ?? (!thumbnail && !reverse));
  const referenced = $derived(showMechanics
    ? cardMechanics(card, reverse, topic => guide?.allows(topic) ?? true)
    : []);

  const backing = $derived(backingFor(card, reverse));
  const insert = $derived(!reverse && card && "effect" in card.face ? card.face : null);
  const edition = $derived(sample ?? editions().player);
  const id = $derived(backing ? `back/${backing.toLowerCase().replace(" ", "-")}` : card!.id);
  const label = $derived.by(() => {
    if (backing) return `${backing} card · face down`;
    const { title, face } = card!;
    if (reverse) return `${title} · reverse`;
    if (face.kind === "infection") return `${title} · Infection`;
    if (insert) return `${title} · ${face.kind} · ${insert.effect}`;
    if (face.kind === "threat") return `${title} · Threat · If drawn from the bottom · ${card!.text}`;
    if (face.kind === "reference") return [title, ...face.stickers.map(s => s.title)].join(" · ");
    if (face.kind !== "city") return `${title} · ${face.kind}`;
    const { here, shown, counted, ruledOut, target, report, locked } = marks;
    return [title, "city", cityCardContext(face.city, keypads()), here && `Here · ${here}`, shown && "Shown", counted && `${counted.place} of ${counted.of}`,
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
    return () => failures.delete(retry);
  });

  // Measure the unscaled text so a moving hand can resize the print without changing its line breaks.
  function fitEffect(copy: HTMLElement) {
    const panel = copy.parentElement!;
    const observer = new ResizeObserver(() => {
      if (!copy.offsetWidth) return;
      const width = panel.clientWidth * 0.93 / copy.scrollWidth;
      const height = panel.clientHeight * 0.92 / copy.offsetHeight;
      const scale = Math.min(width, height);
      copy.style.scale = String(Math.abs(scale - 1) < 0.02 ? 1 : scale);
    });
    observer.observe(panel);
    observer.observe(copy);
    return () => observer.disconnect();
  }

  const resolution = $derived(thumbnail ? 1 : 3);
  const printKey = $derived.by(() => {
    const prints = sample ? { player: sample, threat: sample } : editions();
    return cardPrintKey(card, reverse, marks, resolution, prints, keypads(), thumbnail === true);
  });

  function blit(element: HTMLElement, source: HTMLCanvasElement) {
    let target = element.firstElementChild as HTMLCanvasElement | null;
    if (!target || target.tagName !== "CANVAS") {
      target = document.createElement("canvas");
      element.replaceChildren(target);
    }
    if (target.width !== source.width) target.width = source.width;
    if (target.height !== source.height) target.height = source.height;
    const ctx = target.getContext("2d");
    if (!ctx) throw new Error("Cannot print a tabletop card");
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(source, 0, 0);
  }

  function paint(element: HTMLElement) {
    const key = printKey;
    const currentStock = stock;
    let current = true;
    const { failures } = currentStock;
    const cached = peekPrintedCard(currentStock.palette, key);
    if (cached) {
      failures?.delete(retry);
      blit(element, cached);
      return;
    }
    const print = untrack(() => {
      const prints = sample ? { player: sample, threat: sample } : { ...editions() };
      return printCard(currentStock, card, reverse, marks, resolution, prints, keypads(), thumbnail === true);
    });
    void print.then((canvas) => {
      if (!current) return;
      failures?.delete(retry);
      blit(element, canvas);
    }, error => {
      if (!failures || !(error instanceof MissingArtwork)) throw error;
      if (current) failures.set(retry, currentStock.mapBase ? "card artwork" : error.message);
    });
    // The layout conductor may still need the detached bitmap for a departing sheet.
    return () => { current = false; };
  }
</script>

{#snippet incidentNote(card: Card)}
  {#if card.face.kind === "threat"}
    {@const city = pack.cityById[card.face.city]}
    <span class="incident-note"><b>Bottom card · {city.incidentTitle}</b> {city.incidentText}</span>
  {:else if card.face.kind === "infection"}
    <span class="incident-note">Bottom card · No Incident effect</span>
  {/if}
{/snippet}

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
  class:landscape={backing === "Threat" || card?.face.kind === "threat" || card?.face.kind === "infection"}
  class:wide={card?.face.kind === "reference"}
  data-card={id}
  role="img"
  aria-label={missing ? `${label} · Image unavailable` : label}
  {@attach thumbnail === "gallery" ? observeThumbnail : undefined}
  {@attach feedback("PlayingCard", () => ({ id, reverse, marks: reverse ? undefined : marks }))}
>
  {#key attempt}
    {#key id}
      <span class="print" {@attach paint}></span>
    {/key}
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
  {#if insert && !missing}
    <span class="effect" class:covert={edition === "double-agent"}
      class:compact={insert.effect.length > 52 || insert.kind === "satellite" || insert.kind === "relapse"}
      class:long={insert.effect.length > 45}
      style:left={INSERT_EDGE / CARD.width * 100 + "%"}
      style:top={insertArtHeight(insert, edition) / CARD.height * 100 + "%"}>
      <span {@attach fitEffect}>{insert.effect}</span>
    </span>
  {/if}
  {#if !reverse && marks.locked && card?.face.kind !== "symptom"}<span class="locked" aria-hidden="true">Locked</span>{/if}
  {#if referenced.length}
    <MechanicSlip items={referenced} palette={stock.palette} />
  {/if}
</span>

<style>
  .incident-note { display: block; text-align: center; font-size: var(--font-size-label); line-height: 1.25; text-wrap: balance; }
  .incident-note b { display: block; font-weight: 800; }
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
  .missing .print { display: none; }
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
  .locked {
    position: absolute; top: 15%; right: 0; padding-inline: var(--space-2); text-align: center;
    background: var(--surface-chrome); color: var(--signal-attention);
    font-weight: 700; font-size: var(--font-size-label); font-family: var(--font-display); text-transform: uppercase;
  }
  @container (width < 5rem) {
    .locked { display: none; }
  }
  .playing-card {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 250 / 350;
    overflow: hidden;
    border-radius: 3.5% / 2.5%;
    box-shadow: var(--shadow-slip);
    background: var(--surface-chrome);
  }
  .landscape { aspect-ratio: 350 / 250; border-radius: 2.5% / 3.5%; }
  .wide { aspect-ratio: auto; }
  .wide.missing { aspect-ratio: 2000 / 1569; }
  .effect {
    position: absolute;
    right: 0;
    bottom: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    color: var(--ink-paper);
    pointer-events: none;
  }
  .effect.covert { color: var(--ink-primary); }
  .effect span {
    flex: none;
    width: 5.25rem;
    text-align: left;
    text-transform: none;
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    font-weight: 600;
    letter-spacing: -0.018em;
    line-height: 1.07;
    padding-top: var(--space-1);
  }
  .effect.long span { font-size: var(--font-size-label); }
  .effect.compact span { font-family: var(--font-display); }
  .print, .print :global(canvas) { display: block; width: 100%; height: 100%; }
  .wide .print, .wide :global(canvas) { height: auto; }
  .playing-card:not(.wide):global([data-distant]) > :global(*) { display: none; }
</style>
