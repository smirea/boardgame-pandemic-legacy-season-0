<script lang="ts" module>
  import { pack, type ReadingEntry } from "@repo/game";
  import { getCard, inspectionCopy } from "#lib/cards/catalog.ts";
  import { normalizeReadingRef } from "./dispositions.ts";

  function isObjective(reading: ReadingEntry) {
    return reading.kind === "legacy" && /\n\n\[BACK\]\n\w+ OBJECTIVE \d+\b/.test(reading.text);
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
  import { getContext, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { intelligencePrint } from "#lib/cards/intelligence.ts";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import PackageInsert from "./PackageInsert.svelte";
  import StoryArt from "./StoryArt.svelte";
  import { packagePrint } from "./inserts.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { dialogue } from "#lib/tutorial/dialogue.ts";
  import { getReading, provideReading } from "#lib/tutorial/reading.svelte.ts";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { cardTopics } from "#lib/tutorial/cards.ts";
  import NotePanel from "#lib/tutorial/NotePanel.svelte";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import { lineKey, passagesFor, ruleTerms } from "#lib/tutorial/terms.ts";

  import type { storyLine } from "./reading.ts";
  import { briefingCopy, readingRestriction, readingTitle, replacementObjectives } from "./digital.ts";

  let { reading, line, palette, current, sheet, page = $bindable(0), introduce = false, paused = false, captionInPrint = $bindable(false) }: {
    introduce?: boolean;
    paused?: boolean;
    reading: ReadingEntry;
    line: number;
    page?: number;
    sheet?: number;
    palette: Palette;
    current?: ReturnType<typeof storyLine>;
    captionInPrint?: boolean;
  } = $props();
  const prepare = getContext<((local?: boolean) => void) | undefined>("prepareReading");
  const caption = $derived(current?.line.text);
  const speaker = getReading();
  const guide = getGuide();
  const ref = $derived(normalizeReadingRef(reading.ref));
  const moment = $derived(`${reading.id}/${ref}/${line}`);
  const mentions = $derived(dialogue[lineKey(ref, line)]);
  const archived = $derived(current === undefined && !introduce);
  const copy = $derived(briefingCopy(reading, line, archived));
  const print = $derived(!copy || replacementObjectives.has(ref) ? printedCard(reading) : null);
  const inserts = $derived(packagePrint(reading, current === undefined));
  const legacy = $derived(pack.legacyArchive[ref]);
  const evaluation = $derived(reading.kind === "operations" ? readingRestriction(ref) : undefined);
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

  let flipped = $state(false);
  const reverse = $derived(startsBack !== flipped);
  const topics = $derived(guide?.enabled && print ?
    cardTopics(print, reverse).filter(t => guide.allows(t) && !speaker?.topics.includes(t)) : []);
  const coaching = $derived(introduce && topics.length > 0);
  const canTurn = $derived(print && !copy && !singleSide && !!sides[1]);
  const turnLabel = $derived(objective
    ? (reverse ? "Show setup" : "Show objective")
    : (reverse ? "Show front" : "Show back"));
  const face = $derived(reverse && !singleSide ? sides[1] ?? "" : sides[0]!);
  // The printed back of 10-04 numbers the British exporter as Objective 2. The briefing issues it as Objective 3.
  const corrected = $derived(ref === "legacy/10-04" && reverse ? face.replace("OCTOBER OBJECTIVE 2", "OCTOBER OBJECTIVE 3") : face);
  const text = $derived(copy ? copy.quote ?? "" : corrected.replace(/^\[(FRONT|BACK)\]\n/, "").replaceAll("\n\n---\n\n", "\n\n")
    .replace('sigh."Look...', 'sigh. "Look...')
    .replace(/OPEN\s+(000\d)\s+and read its contents\./g, "Open box $1 and read its contents.")
    .replace(/THEN, DESTROY\n0005\nwithout opening it\./, "Then destroy box 0005 without opening it.")
    .replace(/Open the following door(s?):\n/g, "Open door$1 ").trim());
  const divider = $derived(!!legacy && ref.includes("end-of-"));
  const heading = $derived(copy ? copy.title : divider ? text.split("\n", 1)[0] : legacy && text.match(/^([A-Z][A-Z ’'0-9-]+)\n/)?.[1]);
  const body = $derived(heading && !copy ? text.slice(heading.length).trimStart() : text);
  const passages = $derived(copy ? [] : passagesFor(evaluation && !reverse ? evaluation.text : body, ref, reverse));
  const related = $derived.by(() => {
    if (!coaching) return [];
    const terms = copy?.detail ? ruleTerms(copy.detail) :
      passages.flatMap(part => part.annotations ?? (part.quoted ? [] : ruleTerms(part.text)));
    return terms.map(term => term.topic);
  });
  const entrance = $derived(!!inserts && ref === "door/47");
  const area = $derived.by(() => {
    if (reading.kind !== "room") return;
    const rooms = reading.text.split("\n\n").map(part => {
      const [title, ...lines] = part.split("\n");
      return { title: title!, instruction: lines.join("\n") };
    });
    return { number: Number(ref.replace(/^pearl\/door-/, "")), rooms };
  });
  const leaf = $derived(!!inserts || splitBriefing(ref) || !!print);
  const side = $derived(splitBriefing(ref) ? line : print ? Number(reverse) : 0);
  // A spoken line gets its own sheet. A result added under the last line stays on the sheet it completes.
  const spoken = $derived(copy && !print && !splitBriefing(ref) && copy.quote !== briefingCopy(reading, 0)?.quote ? line : 0);
  let columns = $state(1);
  const pages = $derived(inserts?.length ?? columns);
  const reader = untrack(() => introduce) ?
    provideReading(() => ({ id: `${moment}/${reverse}/${page}`, topics, related, paused })) : speaker;
  let previousPage = untrack(() => page);

  $effect.pre(() => {
    if (previousPage !== page) speaker?.dismiss();
    previousPage = page;
  });

  $effect.pre(() => {
    void moment;
    flipped = false;
    page = sheet ?? 0;
    columns = 1;
  });

  function words(value: string) {
    return value.toLowerCase().replace(/\bprojekt medusa\b/g, "project medusa").replace(/[^a-z0-9]/g, "");
  }

  $effect.pre(() => {
    const quoted = passages.filter(p => p.quoted).map(p => p.text).join("");
    // Repeating a full-page quote in the tape panel can squeeze the paper into more pages.
    captionInPrint = !!caption && !inserts && !copy?.photo && (copy?.quote === caption ||
      (pages === 1 && (words(text).includes(words(caption)) || words(quoted).includes(words(caption)))));
  });

  function measure(element: HTMLElement) {
    void guide?.enabled;
    const measurePages = () => {
      if (!element.clientWidth) return;
      columns = Math.max(1, Math.round(element.scrollWidth / element.clientWidth));
      page = Math.min(page, pages - 1);
    };
    const observer = new ResizeObserver(measurePages);
    observer.observe(element);
    function followFocus(event: FocusEvent) {
      if (!(event.target instanceof HTMLElement) || columns < 2) return;
      const delta = event.target.getBoundingClientRect().left - element.getBoundingClientRect().left;
      page = Math.min(columns - 1, Math.max(0, Math.floor(delta / element.clientWidth)));
    }
    element.addEventListener("focusin", followFocus);
    measurePages();
    document.fonts.addEventListener("loadingdone", measurePages);
    return () => {
      observer.disconnect();
      element.removeEventListener("focusin", followFocus);
      document.fonts.removeEventListener("loadingdone", measurePages);
    };
  }

  function turn() {
    reader?.dismiss();
    prepare?.(true);
    flipped = !flipped;
    page = 0;
    columns = 1;
    soundscape.playFoley("card-flip");
  }

  let previous = $state<HTMLButtonElement>();
  export function hasLocalPage() {
    return sheet === undefined && page + 1 < pages;
  }

  export function focusPrevious() {
    previous?.focus({ preventScroll: true });
  }

  export function move(delta: -1 | 1) {
    const next = page + delta;
    if (next < 0 || next >= pages || (sheet !== undefined && next > sheet)) return;
    prepare?.(true);
    page = next;
    if (delta > 0 && page === sheet) focusPrevious();
    soundscape.playFoley("paper-slide");
  }
</script>

{#snippet printedPassages()}
  {#each passages as passage, index (index)}
    <RulesCopy text={passage.text} help quoted={passage.quoted} annotations={passage.annotations} />
  {/each}
{/snippet}

<div class="evidence" class:coaching class:archived class:plain={!canTurn && !topics.length && pages === 1}
  {@attach feedback("ReadingPrint", () => ({ ref, line }))}>
  {#key inserts ? page : `${moment}/${reverse}`}
  <div class="object"
    data-withdrawal={entrance ? "" : undefined}
    data-motion={prepare ? entrance ? actor("slot", "entrance-sheet") :
      actor(leaf ? "leaf" : "paper", `${reading.id}/${ref}/${inserts ? page : side}/${spoken}`) : undefined}>
    {#if area}
      <PaperSheet {palette} elevated crease>
        <article class="area">
          <h2>PEARL<small>Area {area.number}</small></h2>
          {#each area.rooms as room (room.title)}
            <section>
              <h3>{room.title}</h3>
              <p><RulesCopy text={room.instruction} help /></p>
            </section>
          {/each}
        </article>
      </PaperSheet>
    {:else if inserts}
      <PaperSheet {palette} elevated crease>
        <PackageInsert sheet={inserts[page]!} source={reading.title} {mentions} entrance={entrance && !!prepare} />
      </PaperSheet>
    {:else if evaluation}
      <PaperSheet {palette} elevated crease>
        <article class="evaluation" class:reverse>
          {#if reverse}
            <h2>Operations <strong>{evaluation.opsNumber}</strong></h2>
          {:else}
            <header>
              <small>Evaluation</small>
              <small>Operations {evaluation.opsNumber}</small>
            </header>
            <h2>{evaluation.name.replace(/^Evaluation: /, "")}</h2>
            <p>{@render printedPassages()}</p>
            <strong class="stamp">Restriction</strong>
          {/if}
        </article>
      </PaperSheet>
    {:else}
      <PaperSheet {palette} elevated crease stock={reading.kind === "debrief" ? "security" : "manila"}>
        <article class:briefing={!!legacy && !!caption} class:edited={!!copy} class:dossier={!!copy?.photo}>
          <h2>{heading ?? readingTitle(reading)}{#if copy?.subtitle}<small>{copy.subtitle}</small>{:else if heading && !legacy}<small>{reading.title}</small>{/if}</h2>
          {#if copy?.photo}
            <figure class="file-photo">
              <div class="snapshot">
                <svg class="clip" viewBox="0 0 36 84" aria-hidden="true">
                  <path d="M12 64V22a8 8 0 0 1 16 0v44a12 12 0 0 1-24 0V28" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" />
                </svg>
                <StoryArt kind="card" load={() => copy.photo!.src}>
                  {#snippet children(src)}<img {src} alt={copy.photo!.caption} />{/snippet}
                </StoryArt>
              </div>
              <figcaption>{copy.photo.caption}</figcaption>
            </figure>
          {/if}
          {#if !copy?.photo || archived}
            <div class="mask">
              {#key text}
                <div class="copy" {@attach measure} style:transform={`translateX(${-100 * page}%)`}>
                  {#if copy}
                    {#if copy.quote}<RulesCopy text={copy.quote} {mentions} help quoted />{/if}
                    {#if copy.detail}<p class:result={!!copy.quote}><RulesCopy text={copy.detail} help /></p>{/if}
                  {:else}
                    {@render printedPassages()}
                  {/if}
                </div>
              {/key}
            </div>
          {/if}
        </article>
      </PaperSheet>
    {/if}
  </div>
  {/key}
  {#if coaching}
    <div class="annotations"><NotePanel {palette} /><RuleLinks {topics} /></div>
  {/if}
  <nav aria-label="Inspect locally">
    {#if !coaching && topics.length}
      <RuleLinks {topics} />
    {/if}
    {#if canTurn}<button type="button" onclick={turn}>{turnLabel}</button>{/if}
    {#if pages > 1}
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
  .coaching { grid-template-columns: minmax(0, 1fr) minmax(0, 25rem); }
  .coaching nav { grid-column: 1; }
  .coaching .object { grid-row: 1; }
  .archived { padding-top: var(--space-12); }
  .plain { grid-template-rows: minmax(0, 1fr); gap: 0; }
  .plain nav { display: none; }
  .object { position: relative; display: grid; place-items: center; container-type: size; }
  .annotations { display: grid; align-content: center; gap: var(--space-3); }
  .annotations :global(.terms) { padding: var(--space-3); background: var(--surface-desk); }
  article { display: grid; grid-template-rows: auto minmax(0, 1fr); padding: var(--space-6); width: min(96cqw, 43rem); min-height: min(95cqh, 24rem); max-height: min(95cqh, 39rem); }
  h2 { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); font-family: var(--font-display); text-transform: uppercase; font-size: var(--font-size-overlay-title); white-space: pre-line; line-height: 1.15;
    border-bottom: double var(--ink-stamp-soviet); padding-bottom: var(--space-2); margin-bottom: var(--space-4); }
  small { font-size: var(--font-size-label); font-family: var(--font-typewriter); white-space: nowrap; }
  .evaluation { width: min(94cqw, 34rem); min-height: min(95cqh, 18rem); grid-template-rows: auto auto 1fr auto; }
  .evaluation header { display: flex; justify-content: space-between; text-transform: uppercase; letter-spacing: .08em; }
  .evaluation h2 { font-size: var(--font-size-display); margin-top: var(--space-2); }
  .evaluation p { font-size: var(--font-size-sheet-title); line-height: 1.4; text-wrap: pretty; }
  .stamp { justify-self: end; margin-top: var(--space-4); padding: var(--space-1) var(--space-3); transform: rotate(-4deg);
    font-weight: 700; font-size: var(--font-size-body); font-family: var(--font-typewriter); text-transform: uppercase; letter-spacing: .1em;
    border: 2px solid; color: var(--ink-stamp-soviet); }
  .reverse { grid-template-rows: 1fr; }
  .reverse h2 { display: grid; place-content: center; justify-items: center; margin: 0; padding: 0;
    border: 3px double var(--ink-paper-muted); letter-spacing: .12em; font-size: var(--font-size-sheet-title); }
  .reverse strong { font-size: var(--font-size-poster); font-variant-numeric: tabular-nums; }
  .dossier { width: min(92cqw, 31rem); }
  .archived .dossier { width: min(94cqw, 54rem); grid-template-columns: 18rem minmax(0, 1fr); column-gap: var(--space-6); }
  .archived .dossier h2 { grid-column: 1 / -1; }
  .file-photo { display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-items: center; gap: var(--space-4); padding-block: var(--space-2); }
  .snapshot { position: relative; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    max-width: min(100%, 19rem); max-height: 100%; aspect-ratio: 3 / 4;
    padding: var(--space-2); background: var(--surface-sticker); box-shadow: var(--shadow-document); transform: rotate(-1.5deg); }
  .snapshot img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .clip { position: absolute; top: -1.1rem; right: 1.25rem; width: 1.65rem; height: 3.8rem; color: var(--ink-paper-muted); transform: rotate(12deg); pointer-events: none; z-index: 1; }
  .file-photo figcaption { font-family: var(--font-typewriter); font-style: italic; font-size: var(--font-size-body); color: var(--ink-paper); text-align: center; }
  .area { grid-template-rows: none; align-content: start; min-height: 0; font-size: var(--font-size-card-title); line-height: 1.4; }
  .area small { color: var(--ink-stamp-soviet); font-weight: 700; }
  .area h3 { font-family: var(--font-display); font-size: var(--font-size-sheet-title); font-weight: 700; text-transform: uppercase; line-height: 1.1; }
  .area p { margin-top: var(--space-1); white-space: pre-line; }
  .area section + section { margin-top: var(--space-5); }
  .mask { overflow: clip; }
  .briefing .copy { font-size: var(--font-size-sheet-title); }
  .edited { min-height: 0; max-height: min(95cqh, 43rem); }
  .result { margin-top: var(--space-4); padding-top: var(--space-3); border-top: 1px solid var(--border-paper); font-weight: 600; }
  .copy { height: 100%; column-width: 100cqw; column-gap: 0; column-fill: auto; white-space: pre-line; overflow-wrap: anywhere;
    font-size: var(--font-size-card-title); line-height: 1.4; transition: transform var(--duration-standard) var(--ease-mechanical); }
  nav { display: flex; justify-content: center; align-items: center; gap: var(--space-2); }
  nav button { flex: none; }
  button, span { color: var(--ink-primary); background: var(--surface-chrome); padding: var(--space-2) var(--space-3); font-variant-numeric: tabular-nums; }
  button { cursor: pointer; }
  button:enabled:not([aria-disabled="true"]):hover { color: var(--signal-attention); }
  button:disabled, button[aria-disabled="true"] { color: var(--ink-muted); cursor: default; }
</style>
