<script lang="ts" module>
  import { pack, type ReadingEntry } from "@repo/game";
  import { getCard, inspectionCopy } from "#lib/cards/catalog.ts";
  import { normalizeReadingRef } from "./dispositions.ts";
  import { loadCardStock } from "#lib/cards/print.ts";

  function isObjective(reading: ReadingEntry) {
    return reading.kind === "legacy" && /\n\n\[BACK\]\n\w+ OBJECTIVE \d+\b/.test(reading.text);
  }

  let stock: ReturnType<typeof loadCardStock> | undefined;

  function cardStock() {
    return stock ??= loadCardStock().catch(error => {
      stock = undefined;
      throw error;
    });
  }

  function splitBriefing(ref: string) {
    return ref === "legacy/12-02" || ref === "legacy/sealed-12-02";
  }

  function printedCard(reading: ReadingEntry) {
    const ref = normalizeReadingRef(reading.ref);
    if (reading.kind !== "legacy" && reading.kind !== "operations") return null;
    if (reading.kind === "legacy" && !splitBriefing(ref) && !reading.text.startsWith("[FRONT]")) return null;
    const id = reading.kind === "operations" ? pack.operationsArchive[Number(ref.split("/")[1])]?.id : ref;
    const card = id && getCard(id);
    if (!card) throw new Error(`Missing printed card for ${ref}`);
    return card;
  }
</script>

<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { areaPrint, inserts as pocketStickers } from "#lib/packages/pocketPrints.ts";
  import { getContext, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import HeldCard from "#lib/cards/HeldCard.svelte";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import StoryArt from "./StoryArt.svelte";
  import PackageInsert, { blankBoxes } from "./PackageInsert.svelte";
  import { packagePrint, printedFields } from "./inserts.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  import { intelligencePrint } from "#lib/cards/intelligence.ts";
  import type { storyLine } from "./reading.ts";

  let { reading, line, palette, current, sheet, page = $bindable(0), portraitInPrint = $bindable(false), captionInPrint = $bindable(false) }: {
    reading: ReadingEntry;
    line: number;
    page?: number;
    sheet?: number;
    palette: Palette;
    current?: ReturnType<typeof storyLine>;
    portraitInPrint?: boolean;
    captionInPrint?: boolean;
  } = $props();
  const prepare = getContext<((local?: boolean) => void) | undefined>("prepareReading");
  const caption = $derived(current?.line.voiceUrl ? current.line.text : undefined);
  const ref = $derived(normalizeReadingRef(reading.ref));
  const moment = $derived(`${reading.id}/${ref}/${line}`);
  const print = $derived(printedCard(reading));
  const inserts = $derived(packagePrint(reading, current === undefined));
  const legacy = $derived(pack.legacyArchive[ref]);
  const sides = $derived(reading.kind === "operations" && print
    ? [intelligencePrint(ref, reading.text), inspectionCopy(print, true)]
    : reading.text.split("\n\n[BACK]\n"));
  const singleSide = $derived(sides.length === 1 && (splitBriefing(ref) || !!legacy?.back));
  const objective = $derived(isObjective(reading));
  const startsBack = $derived.by(() => {
    if (singleSide) return splitBriefing(ref) && line === 1;
    if (!legacy?.back) return false;
    return objective || legacy.marker !== "continue" || (!legacy.frontFlavor && !!legacy.backFlavor) ||
      ref === "legacy/00-01" || (ref === "legacy/00-05" && !!caption);
  });

  function hasHeadshot(back: boolean) {
    const speaker = current?.actor.id;
    if (!legacy || (speaker !== "coop" && speaker !== "morris")) return false;
    // The pink follow-up is the only quoted handler report without a clipped photograph.
    return ref !== "legacy/05-06" && /^["“]/.test(back ? legacy.backFlavor : legacy.frontFlavor);
  }

  let localTranscript = $state<boolean>();
  const transcript = $derived(localTranscript ?? hasHeadshot(startsBack));
  let flipped = $state(false);
  const reverse = $derived(startsBack !== flipped);
  const turnLabel = $derived(objective
    ? (reverse ? "Show setup" : "Show objective")
    : (reverse ? "Show front" : "Show back"));
  const face = $derived(reverse && !singleSide ? sides[1] ?? "" : sides[0]!);
  const exporter = $derived(ref === "legacy/10-04" && reverse);
  const corrected = $derived(exporter ? face.replace("OCTOBER OBJECTIVE 2", "OCTOBER OBJECTIVE 3") : face);
  const text = $derived(corrected.replace(/^\[(FRONT|BACK)\]\n/, "").replaceAll("\n\n---\n\n", "\n\n")
    .replace('sigh."Look...', 'sigh. "Look...')
    .replace(/OPEN\s+(000\d)\s+and read its contents\./g, "Open box $1 and read its contents.")
    .replace(/THEN, DESTROY\n0005\nwithout opening it\./, "Then destroy box 0005 without opening it.")
    .replace(/Open the following door(s?):\n/g, "Open door$1 ").trim());
  const divider = $derived(legacy && ref.includes("end-of-"));
  const heading = $derived(divider ? text.split("\n", 1)[0] : legacy && text.match(/^([A-Z][A-Z ’'0-9-]+)\n/)?.[1]);
  const body = $derived(heading ? text.slice(heading.length).trimStart() : text);
  const fields = $derived(printedFields(ref, reverse, body));
  const side = $derived(splitBriefing(ref) ? line : transcript ? Number(reverse) : 0);
  const entrance = $derived(!!inserts && ref === "door/47");
  const area = $derived.by(() => {
    if (reading.kind !== "room") return;
    const number = Number(ref.replace(/^pearl\/door-/, ""));
    const rooms = reading.text.split("\n\n").map(part => {
      const [title, ...lines] = part.split("\n");
      return { title, instruction: lines.join("\n") };
    });
    const overlay = number === 8 && rooms.some(r => r.title?.endsWith(" · DOOR 41")) ? pocketStickers("41")[0] : undefined;
    return { number, rooms, overlay, src: areaPrint(number).url };
  });
  const leaf = $derived(!!inserts || splitBriefing(ref) || (transcript && !!print));
  const filingNote = $derived.by(() => {
    if (!legacy) return;
    if (exporter) return "Correction · Objective 3 is the British exporter from the briefing.";
    const instruction = text.match(/add the following Event card(s?)\b/i);
    if (instruction) return instruction[1] ? "The Event cards follow in the Legacy deck." : "The Event card follows in the Legacy deck.";
    if (!reverse && pack.events.some(event => event.unlockedBy === ref)) return "Legacy deck → Event pool";
  });
  const passages = $derived((fields?.intro ?? body).split(/("[^"]*"|“[^”]*”)/g));
  let ready = $state(false);
  $effect.pre(() => {
    if (ready) untrack(() => prepare?.(localTranscript !== undefined));
  });
  let columns = $state(1);
  const pages = $derived(inserts?.length ?? columns);

  $effect.pre(() => {
    void moment;
    localTranscript = undefined;
    flipped = false;
    page = sheet ?? 0;
    columns = 1;
  });

  function words(value: string) {
    return value.toLowerCase().replace(/\bprojekt medusa\b/g, "project medusa").replace(/[^a-z0-9]/g, "");
  }

  $effect.pre(() => {
    const legible = !print || transcript ? pages === 1 : !!text;
    const quoted = passages.filter((_, index) => index % 2 === 1).join("");
    portraitInPrint = !!print && !transcript && hasHeadshot(reverse);
    captionInPrint = !!caption && legible &&
      (words(text).includes(words(caption)) || words(quoted).includes(words(caption)));
  });

  function measure(element: HTMLElement) {
    const measurePages = () => {
      if (!element.clientWidth) return;
      columns = Math.max(1, Math.round(element.scrollWidth / element.clientWidth));
      page = Math.min(page, pages - 1);
    };
    const observer = new ResizeObserver(measurePages);
    observer.observe(element);
    measurePages();
    document.fonts.addEventListener("loadingdone", measurePages);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measurePages);
    };
  }

  function turn() {
    if (transcript) prepare?.(true);
    flipped = !flipped;
    page = 0;
    columns = 1;
    soundscape.playFoley("card-flip");
  }

  function togglePrint() {
    prepare?.(true);
    if (!transcript && !sides[1]) flipped = false;
    localTranscript = !transcript;
    soundscape.playFoley("paper-slide");
  }

  let previous = $state<HTMLButtonElement>();
  export function hasLocalPage() {
    return sheet === undefined && (!print || transcript) && page + 1 < pages;
  }

  export function move(delta: -1 | 1) {
    const next = page + delta;
    if (next < 0 || next >= pages || (sheet !== undefined && next > sheet)) return;
    prepare?.(true);
    page = next;
    if (delta > 0 && page === sheet) previous?.focus({ preventScroll: true });
    soundscape.playFoley("paper-slide");
  }
</script>

<div class="evidence" class:filing={!!filingNote} class:archived={current === undefined} class:plain={!print && pages === 1}
  {@attach feedback("ReadingPrint", () => ({ ref, line }))}>
  {#key print && !transcript ? (splitBriefing(ref) ? line : "card") : inserts ? page : text}
  <div class="object"
    data-pending-print={prepare && (area || (print && !transcript)) && !ready ? "" : undefined}
    data-withdrawal={entrance ? "" : undefined}
    data-motion={prepare ? entrance ? actor("slot", "entrance-sheet") :
      actor(leaf ? "leaf" : "paper", `${reading.id}/${ref}/${transcript}/${inserts ? page : side}/${ref === "debrief/123" ? line : 0}`) : undefined}>
    {#if area}
      <StoryArt kind="card" load={() => area!} bind:ready fallback={reading.text}>
        {#snippet children(piece)}
          <PaperSheet {palette} elevated crease>
            <div class="area">
              <figure aria-hidden="true">
                <ArchivePrint src={piece.src} label="" />
                {#if piece.overlay}
                  <div class="overlay"><ArchivePrint src={piece.overlay} label="" /></div>
                {/if}
              </figure>
              <section>
                <small>PEARL · Area {piece.number}</small>
                {#each piece.rooms as room (room.title)}
                  <h2>{room.title}</h2>
                  <p><RulesCopy text={room.instruction} /></p>
                {/each}
              </section>
            </div>
          </PaperSheet>
        {/snippet}
      </StoryArt>
    {:else if print && !transcript}
      {#if text}
        <p class="sr-only">{text}
          {#if fields?.boxes}{fields.boxes} empty boxes.{:else if fields?.choices}All choices unmarked.{/if}
        </p>
      {/if}
      <StoryArt kind="card" load={cardStock} bind:ready fallback={captionInPrint ? caption : undefined}>
        {#snippet children(assets)}
          <div class="card">
            {#if singleSide}
              <PlayingCard stock={assets} card={print} {reverse} />
            {:else}
              <HeldCard stock={assets} card={print} flipped={reverse} onturn={turn} />
            {/if}
          </div>
        {/snippet}
      </StoryArt>
    {:else if inserts}
      <PaperSheet {palette} elevated crease>
        {#key page}
          <PackageInsert sheet={inserts[page]!} source={reading.title} />
        {/key}
      </PaperSheet>
    {:else}
      <PaperSheet {palette} elevated crease stock={reading.kind === "debrief" ? "security" : "manila"}>
        <article class:briefing={!!legacy && !!caption}>
          <h2>{heading ?? reading.title}{#if heading && !divider}<small>{reading.title}</small>{/if}</h2>
          <div class="mask">
            {#key text}
              <div class="copy" class:reports={ref === "debrief/123" && line === 1} {@attach measure} style:transform={`translateX(${-100 * page}%)`}>
                {#each passages as passage, index (index)}
                  {#if index % 2 === 1}{passage}{:else}<RulesCopy text={passage} />{/if}
                {/each}
                {#if fields?.boxes}
                  <div class="marks">
                    {@render blankBoxes(fields.boxes)}
                    <RulesCopy text={fields.footer} />
                  </div>
                {:else if fields?.choices}
                  <ul>
                    {#each fields.choices as choice (choice)}
                      <li>{@render blankBoxes(1)}{choice}</li>
                    {/each}
                  </ul>
                {/if}
              </div>
            {/key}
          </div>
        </article>
      </PaperSheet>
    {/if}
  </div>
  {/key}
  {#if filingNote}<p class="destination">{filingNote}</p>{/if}
  <nav aria-label="Inspect locally">
    {#if print}
      {#if !singleSide && (!transcript || sides[1])}
        <button type="button" onclick={turn} disabled={!transcript && !ready}>{turnLabel}</button>
      {/if}
      <button type="button" onclick={togglePrint} aria-label={divider && !transcript ? `Read print · ${text}` : undefined}>
        {transcript ? "Show card" : "Read print"}
      </button>
    {/if}
    {#if (!print || transcript) && pages > 1}
      <button bind:this={previous} type="button" aria-disabled={page === 0} onclick={() => move(-1)} aria-label="Previous page">←</button>
      <span aria-live="polite">{page + 1} / {pages}</span>
      {#if sheet === undefined || page < sheet}
        <button type="button" aria-disabled={page + 1 === pages} onclick={() => move(1)} aria-label="Next page">{inserts?.[page + 1]?.title ?? ""} →</button>
      {/if}
    {/if}
  </nav>
</div>

<style>
  .evidence { height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) 3.5rem; gap: var(--space-3); }
  .filing { grid-template-rows: minmax(0, 1fr) auto 3.5rem; gap: var(--space-1); }
  .destination { justify-self: center; padding: var(--space-1) var(--space-3); color: var(--ink-paper);
    background: var(--surface-saffron); font-family: var(--font-typewriter); font-size: var(--font-size-body); }
  .archived { padding-top: var(--space-12); }
  .plain { grid-template-rows: minmax(0, 1fr); gap: 0; }
  .plain nav { display: none; }
  .object { position: relative; display: grid; place-items: center; container-type: size; }
  .object[data-pending-print] { z-index: 1; }
  .object :global(.art .notice) { position: relative; z-index: 1; }
  .card { width: max-content; transform: rotate(-1deg); perspective: 80rem; }
  /* Let the visible scan size HeldCard. The two sides can have opposite orientations. */
  .card :global(.playing-card) { aspect-ratio: auto; width: max-content; }
  .card :global(img) { width: auto; height: auto; max-width: 96cqw; max-height: 95cqh; }
  .card :global(button > span) { display: grid; place-content: center; grid-template: max-content / max-content; }
  .card :global(.flipped .front) { position: absolute; inset: 0; }
  .card :global(.flipped .back) { position: static; }
  article { display: grid; grid-template-rows: auto minmax(0, 1fr); padding: var(--space-6); width: min(96cqw, 43rem); min-height: min(95cqh, 24rem); max-height: min(95cqh, 39rem); }
  h2 { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); font-family: var(--font-display); text-transform: uppercase; font-size: var(--font-size-overlay-title);
    border-bottom: double var(--ink-stamp-soviet); padding-bottom: var(--space-2); margin-bottom: var(--space-4); }
  small { font-size: var(--font-size-label); font-family: var(--font-typewriter); white-space: nowrap; }
  .area { width: min(94cqw, 48rem); display: grid; align-items: center; grid-template-columns: 39% minmax(0, 1fr);
    gap: var(--space-6); padding: var(--space-6); font-size: var(--font-size-card-title); line-height: 1.4; }
  .area figure { margin: 0; justify-self: center; width: max-content; max-width: 100%;
    position: relative; box-shadow: var(--shadow-slip); transform: rotate(-2deg); }
  .area figure > :global(img) { width: auto; height: auto; max-width: 100%; max-height: min(24rem, 74cqh); }
  .area .overlay { position: absolute; inset: 0 3% 51% 4%; }
  .area .overlay :global(img) { object-fit: fill; }
  .area small { color: var(--ink-stamp-soviet); font-weight: 700; text-transform: uppercase; }
  .area h2 { margin: var(--space-2) 0; line-height: 1.1; }
  .area p + h2 { margin-top: var(--space-5); }
  .mask { overflow: clip; }
  .briefing .copy { font-size: var(--font-size-sheet-title); }
  .marks, ul { break-inside: avoid; margin-top: var(--space-2); }
  .marks { display: grid; gap: var(--space-2); }
  li { display: flex; align-items: center; gap: var(--space-2); border-top: 1px solid var(--border-paper); }
  .copy { height: 100%; column-width: 100cqw; column-gap: 0; column-fill: auto; white-space: pre-line; overflow-wrap: anywhere;
    font-size: var(--font-size-card-title); line-height: 1.4; transition: transform var(--duration-standard) var(--ease-mechanical); }
  .reports { font-size: var(--font-size-body); line-height: 1.32; }
  nav { display: flex; justify-content: center; align-items: center; gap: var(--space-2); }
  button, span { color: var(--ink-primary); background: var(--surface-chrome); padding: var(--space-2) var(--space-3); font-variant-numeric: tabular-nums; }
  button { cursor: pointer; }
  button:enabled:not([aria-disabled="true"]):hover { color: var(--signal-attention); }
  button:disabled, button[aria-disabled="true"] { color: var(--ink-muted); cursor: default; }
</style>
