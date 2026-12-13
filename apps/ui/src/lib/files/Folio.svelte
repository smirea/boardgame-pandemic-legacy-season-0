<script lang="ts">
  import { tick } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { getCard } from "#lib/cards/catalog.ts";
  import PencilMarks from "#lib/cards/PencilMarks.svelte";
  import PlayingCard, { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { loadCardStock, PrintFailures } from "#lib/cards/print.ts";
  import type { Folder } from "#lib/game/surfaces.ts";
  import { watchPrint } from "#lib/passports/prints.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { bookGutterTextureUrl, paperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import type { Leaf } from "./documents.ts";

  let { title, leaves, palette, section }: {
    title: string; leaves: Leaf[]; palette: Palette; section: Folder;
  } = $props();
  let query = $state("");
  let cursor = $state<string>();
  const pageSize = 5;
  let jumping = $state(false);
  let search = $state<HTMLInputElement>();
  let previousPage = $state<HTMLButtonElement>();
  let nextPage = $state<HTMLButtonElement>();
  let textBlock = $state<HTMLElement>();
  let part = $state<number | "last">(0);
  let columns = $state(1);
  const column = $derived(part === "last" ? columns - 1 : Math.min(part, columns - 1));
  let transcript = $state<string>();
  let copy = $state<string>();
  let enlargement = $state<HTMLDialogElement>();
  let flip = $state<HTMLButtonElement>();
  const failures = new PrintFailures();

  function bookmark(item: Leaf) {
    return item.id ?? (typeof item.card === "string" ? item.card : item.card?.id) ?? JSON.stringify([item.title, item.source, item.text]);
  }

  const term = $derived(query.trim().toLowerCase().replace(/^page (\d)\b/, "page 0$1"));
  const entries = $derived(leaves.map((item, position) => ({
    item, position, key: bookmark(item),
    text: [item.title, item.text, item.source, item.mark,
      ...(item.stock?.map(s => s.name) ?? [])].join("\n").toLowerCase(),
  })));
  const matches = $derived(term ? entries.filter(entry => entry.text.includes(term)) : entries);
  const current = $derived(matches.find(entry => entry.key === cursor) ?? matches[0] ??
    entries.find(entry => entry.key === cursor) ?? entries[0]);
  const index = $derived(current?.position ?? 0);
  const leaf = $derived(current?.item);
  const symbols = $derived(section === "manual" && leaf && !["Page 01", "Page 02", "Page 03"].includes(leaf.source));
  const passages = $derived.by(() => {
    if (!leaf) return [];
    const body = leaf.text.toLowerCase();
    let offset = 0;
    return leaf.text.split(/(?<=\n|[.!?,;] )/).map(text => {
      const begin = offset;
      offset += text.length;
      const found = term && body.slice(begin, offset + term.length - 1).includes(term);
      return { text, found };
    });
  });
  const key = $derived(current?.key);
  const match = $derived(matches.findIndex(entry => entry.position === index));
  const start = $derived(term ? Math.max(0, Math.min(match - 2, matches.length - pageSize)) :
    Math.floor(index / pageSize) * pageSize);
  const card = $derived(leaf?.references?.find(item => item.card.id === copy)?.card ??
    (typeof leaf?.card === "string" ? getCard(leaf.card) : leaf?.card));
  const needsStock = $derived(!!card || !!leaf?.faceDown);
  const stock = $derived(needsStock ? loadCardStock(failures) : null);
  const jumps = $derived.by(() => {
    const groups = new Map<string, number>();
    for (const { item, position } of entries) {
      const source = item.source.split(" · ")[0]!;
      const group = item.links ? (source === "Correction" ? "Corrections" : "Clarifications") :
        source.replace(/^Operations \d+$/, "Operations");
      if (!groups.has(group)) groups.set(group, position);
    }
    return groups;
  });

  $effect(() => { cursor = key; });

  // The campaign scrim and the shared decision have no native dialog or main for printNotice.
  $effect.pre(() => {
    if (!failures.size && nextPage?.closest("article")?.querySelector(".notice :focus")) {
      (flip ?? search)?.focus({ preventScroll: true });
    }
  });

  function select(position: number, end = false) {
    const entry = entries[position];
    if (!entry) return;
    jumping = false;
    cursor = entry.key;
    part = end ? "last" : 0;
    if (entry.item.references) transcript = term && entry.item.text.toLowerCase().includes(term) ? entry.key : undefined;
    if (term) void tick().then(() => {
      const hit = textBlock?.querySelector<HTMLElement>(".found");
      if (hit && textBlock?.clientWidth) part = Math.floor(hit.offsetLeft / textBlock.clientWidth);
    });
  }

  function find(value: string) {
    const previous = term;
    jumping = false;
    query = value;
    if (term !== previous && matches.length && (term || leaf?.references)) select(index);
  }

  function clear() {
    find("");
    search?.focus();
  }

  function step(delta: number) {
    if (!matches.length) return;
    const next = (match + delta + matches.length) % matches.length;
    select(matches[next]!.position);
  }

  function turn(delta: number) {
    const next = column + delta;
    if (next >= 0 && next < columns) part = next;
    else if (entries[index + delta]) {
      const origin = document.activeElement;
      query = "";
      select(index + delta, delta < 0);
      void tick().then(() => {
        if (origin && !origin.isConnected && document.activeElement === document.body) {
          (delta < 0 ? previousPage : nextPage)?.focus();
        }
      });
    }
  }

  function keyboard(event: KeyboardEvent) {
    if (event.isComposing || event.defaultPrevented) return;
    if (enlargement?.open) {
      if (event.key !== "Escape") return;
      enlargement.close();
    } else if (event.key === "Escape" && (query || jumping)) clear();
    else if (event.key === "PageDown") turn(1);
    else if (event.key === "PageUp") turn(-1);
    else if (event.target === search && term) {
      if (event.key === "Enter") step(event.shiftKey ? -1 : 1);
      else if (event.key === "ArrowDown") step(1);
      else if (event.key === "ArrowUp") step(-1);
      else return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  function measure(node: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (node.clientWidth) {
        columns = Math.round(node.scrollWidth / node.clientWidth);
      }
    });
    observer.observe(node);
    return () => { observer.disconnect(); columns = 1; };
  }
</script>

<div class="folder" class:manual={section === "manual"} onkeydown={keyboard} style:background-image={`url(${paperTextureUrl(palette, "manila-deep")})`}
  {@attach feedback("Field file", () => ({ title, source: leaf?.source }))}>
  <section data-preview class="index">
    <h2>{title}</h2>
    {#if leaves.length}
      <div class="search">
        <input bind:this={search} type="search" autocomplete="off" placeholder="Find in file" aria-label={"Find in " + title}
          value={query} oninput={event => find(event.currentTarget.value)} />
        {#if query}
          <button type="button" aria-label="Clear search" onclick={clear}>Clear</button>
        {:else if (section === "manual" || section === "reserve") && jumps.size > 1}
          <button type="button" aria-expanded={jumping} onclick={() => jumping = !jumping}>{jumping ? "Back" : "Jump to…"}</button>
        {/if}
      </div>
      {#if jumping}
        <nav class="jumps" aria-label={"Jump in " + title}>
          {#each jumps as [name, position] (name)}
            <button type="button" onclick={() => { select(position); search?.focus(); }}>{name}</button>
          {/each}
        </nav>
      {:else}
        {#if term}
          <div data-response class="results">
            <button type="button" aria-label="Previous match" disabled={matches.length < 2} onclick={() => step(-1)}>↑</button>
            <span role="status">{matches.length ? `Match ${match + 1} of ${matches.length}` : "No matches"}</span>
            <button type="button" aria-label="Next match" disabled={matches.length < 2} onclick={() => step(1)}>↓</button>
          </div>
        {/if}
        <nav aria-label={title}>
          {#each matches.slice(start, start + pageSize) as entry (entry.position)}
            <button type="button" aria-current={index === entry.position} onclick={() => select(entry.position)}>
              <span>{entry.item.source}</span>
              {entry.item.title}
            </button>
          {/each}
        </nav>
        {#if !term && entries.length > pageSize}
          <div class="turn">
            <button type="button" aria-label="Previous index page" aria-disabled={!start} onclick={() => select(start - pageSize)}>←</button>
            <span>Index {start + 1}–{Math.min(start + pageSize, entries.length)} / {entries.length}</span>
            <button type="button" aria-label="Next index page" aria-disabled={start + pageSize >= entries.length} onclick={() => select(start + pageSize)}>→</button>
          </div>
        {/if}
      {/if}
    {/if}
  </section>
  <div class="fold" style:background-image={`url(${bookGutterTextureUrl(palette)})`}></div>
  <div class="leaf">
    {#if leaf}
      <PaperSheet {palette} stock={leaf.links ? "security" : "margin"} seed={index % 4 + 2} crease={!!leaf.card}>
        <article class:reference={!!leaf.references}>
          {#key key}
            <header aria-live="polite">
              {#if leaf.card}
                <button bind:this={flip} type="button" class="flip" onclick={() => transcript = transcript === key ? undefined : key}>
                  {transcript === key ? "View card" : "Read text"}
                </button>
              {/if}
              {#if leaf.references}
                <div class="issued" role="group" aria-label="Issued reference cards">
                  {#each leaf.references as item (item.card.id)}
                    <button type="button" aria-label={`${item.owner} · ${item.card.title}`} aria-pressed={item.card.id === card?.id}
                      onclick={() => { copy = item.card.id; transcript = undefined; }}>
                      {#if item.card.face.kind === "reference"}
                        <i style:background={palette.seat[item.card.face.seat].color}></i>
                      {/if}
                      {item.owner}
                    </button>
                  {/each}
                </div>
              {:else}
                <span>{leaf.source}</span>
                <h3>{leaf.title}</h3>
              {/if}
            </header>
            {#if card && stock && transcript !== key}
              <div data-preview class="print" class:landscape={card.face.kind === "operations" && !leaf.pencilMarks}>
                {#await stock then ready}
                  {#if leaf.references}
                    <button type="button" class="enlarge" aria-label="Enlarge reference card" onclick={() => enlargement?.showModal()}>
                      <PlayingCard stock={ready} {card} />
                    </button>
                    <dialog bind:this={enlargement} aria-label="Action reference">
                      <button type="button" aria-label="Close enlargement" onclick={() => enlargement?.close()}>
                        <PlayingCard stock={ready} {card} />
                      </button>
                    </dialog>
                  {:else if leaf.pencilMarks}
                    <div class="checked-card">
                      <PlayingCard stock={ready} {card} reverse={leaf.pencilMarks.card === "legacy/03-07"} />
                      {#if !failures.size}
                        <PencilMarks {...leaf.pencilMarks} />
                      {/if}
                    </div>
                  {:else}
                    <PlayingCard stock={ready} {card} />
                  {/if}
                  {@render printNotice(failures, ".folder .flip")}
                {/await}
              </div>
            {:else if leaf.faceDown && stock}
              <div data-preview class="print">
                {#await stock then ready}
                  <PlayingCard stock={ready} reverse card={null} />
                {/await}
              </div>
            {:else if leaf.stock}
              <dl>
                {#each leaf.stock as item (item.name)}
                  <div>
                    <dt><InlineSymbol id={item.symbol} /> {item.name}</dt>
                    <dd>{item.count}</dd>
                  </div>
                {/each}
              </dl>
            {:else}
              {#if leaf.art}
                <div class="art">
                  <img src={leaf.art} alt={leaf.title} {@attach watchPrint(failures, () => leaf.title)} />
                  {@render printNotice(failures, ".folder input")}
                </div>
              {/if}
              {#if leaf.mark}<strong>☒ {leaf.mark}</strong>{/if}
              <div data-preview class="pane">
                <div class="text" class:typed={section !== "manual"} {@attach measure} bind:this={textBlock}
                  style:translate={`${-column * 100}% 0`}>
                  {#each passages as { text, found }, i (i)}
                    <span class:found>{#if symbols}<RulesCopy {text} />{:else}{text}{/if}</span>
                  {/each}
                </div>
              </div>
              {#if leaf.links}
                <div class="links">
                  {#each leaf.links as url (url)}
                    <a href={url} target="_blank" rel="noreferrer">BGG #{url.split("/").at(-1)} ↗</a>
                  {/each}
                </div>
              {/if}
            {/if}
          {/key}
          <div class="turn">
            <button bind:this={previousPage} type="button" aria-disabled={index === 0 && !column} aria-label="Previous page"
              onclick={() => turn(-1)}>← Prev</button>
            <span aria-live="polite">{index + 1} / {entries.length}{columns > 1 ? ` · Part ${column + 1} of ${columns}` : ""}</span>
            <button bind:this={nextPage} type="button" aria-disabled={index === entries.length - 1 && column === columns - 1} aria-label="Next page"
              onclick={() => turn(1)}>Next →</button>
          </div>
        </article>
      </PaperSheet>
    {:else}
      <p>Nothing filed</p>
    {/if}
  </div>
</div>

<style>
  .folder {
    display: grid; grid-template-columns: 36% 3% 1fr; contain: size; width: min(100%, 59rem); height: min(100%, 42rem);
    padding: var(--space-4); background-size: cover; color: var(--ink-paper);
    border-radius: 0.4rem; box-shadow: var(--shadow-document); position: relative;
  }
  .manual { width: min(100%, 66rem); height: min(100%, 46rem); grid-template-columns: 21rem 3% minmax(0, 1fr); }
  .index, article { display: flex; flex-direction: column; min-height: 0; }
  .index { padding: var(--space-2) var(--space-5) var(--space-2) var(--space-3); }
  h2, h3 { font-family: var(--font-display); font-weight: 700; line-height: 1.1; text-transform: uppercase; }
  h2 { font-size: var(--font-size-hero); color: var(--ink-stamp-soviet); border-top: 0.35rem solid; padding: var(--space-2) 0; }
  .search, .results { display: flex; align-items: center; justify-content: space-between; }
  .search button { padding: var(--space-1) var(--space-2); font-weight: 600; text-decoration: underline; }
  .results { margin-top: var(--space-2); border-bottom: 1px solid var(--border-paper); }
  .results button { font-size: var(--font-size-sheet-title); padding: 0 var(--space-3); }
  .jumps { display: grid; grid-template-columns: repeat(2, 1fr); }
  input::-webkit-search-cancel-button { display: none; }
  input { flex: 1; min-width: 0; border-bottom: 0.12rem solid; padding: var(--space-1) var(--space-2); background: var(--border-strong); }
  input::placeholder { color: var(--ink-paper-muted); }
  nav { margin-top: var(--space-2); }
  nav button { outline-offset: -0.15rem; width: 100%; padding: var(--space-2); border-bottom: 1px solid var(--border-paper); text-align: left; font-weight: 600; line-height: 1.15; }
  nav button[aria-current=true] { background: var(--ink-stamp-allied); color: var(--surface-sticker); box-shadow: var(--shadow-slip); transform: rotate(-0.7deg); }
  nav span, header span, .results span, .turn span, .links { font-family: var(--font-typewriter); font-size: var(--font-size-label); }
  nav span, header span { display: block; font-weight: 400; }
  button:not(:disabled, [aria-disabled=true]), a { cursor: pointer; }
  button:not(:disabled, [aria-disabled=true]):hover { background: var(--signal-attention); color: var(--ink-paper); }
  button:disabled, button[aria-disabled=true] { opacity: 0.35; }
  :focus-visible { outline-color: var(--ink-stamp-soviet); }
  .fold { background-size: 100% 100%; mix-blend-mode: multiply; margin: calc(-1 * var(--space-4)) 0; }
  .leaf { padding-left: var(--space-3); min-height: 0; min-width: 0; display: grid; place-items: center; grid-template-rows: minmax(0, 1fr); }
  .leaf > :global(.paper-sheet) {
    width: 100%; height: 100%; box-shadow: 0.1rem 0.16rem var(--surface-security-paper), 0.2rem 0.27rem var(--surface-sticker), var(--shadow-document);
    transform-origin: left center; animation: lift var(--duration-fast) var(--ease-mechanical);
  }
  article { height: 100%; padding: var(--space-6) var(--space-7) var(--space-4); gap: var(--space-3); }
  header { border-bottom: 0.25rem double; padding-bottom: var(--space-2); }
  header span { color: var(--ink-stamp-soviet); margin-bottom: var(--space-1); }
  h3 { font-size: var(--font-size-display); }
  .print, .pane { min-height: 0; flex: 1; overflow: clip; }
  .print { position: relative; container-type: size; display: grid; place-items: center; grid-template-columns: minmax(0, 1fr); justify-content: center; }
  .print :global(.notice) { position: absolute; top: var(--space-2); }
  .print :global(.playing-card) { width: min(100cqw, 70cqh); }
  .checked-card { position: relative; display: grid; }
  .reference { padding: var(--space-3); gap: var(--space-2); }
  .issued { display: flex; flex-wrap: wrap; gap: var(--space-1); }
  .issued button { display: flex; max-width: 100%; overflow-wrap: anywhere; align-items: center; gap: var(--space-1); padding: 0 var(--space-2); font-weight: 600; }
  .issued i { flex: none; width: 0.8em; height: 0.8em; border: 1px solid currentColor; border-radius: 50%; }
  .issued button[aria-pressed=true] { background: var(--ink-stamp-allied); color: var(--surface-sticker); }
  .reference :global(.playing-card) { width: fit-content; }
  .reference :global(canvas) { width: auto; max-width: 98cqw; max-height: 98cqh; }
  .enlarge { cursor: zoom-in; outline-offset: -0.2rem; }
  .enlarge, dialog button { border-radius: 3.5% / 2.5%; }
  dialog { margin: auto; background: transparent; border: 0; max-width: none; max-height: none; padding: 0; }
  dialog::backdrop { background: color-mix(in srgb, var(--surface-desk) 85%, transparent); }
  dialog button { display: block; cursor: zoom-out; outline-offset: -0.25rem; }
  .reference dialog :global(canvas) { max-width: 96vw; max-height: 96vh; }
  .landscape :global(.playing-card) { width: min(98cqw, 135cqh); aspect-ratio: 1022 / 725; transform: rotate(-1deg); }
  .flip { float: right; color: var(--ink-stamp-allied); font-weight: 600; padding: 0 var(--space-2); text-decoration: underline; }
  .art { height: 38%; position: relative; display: grid; place-items: center; }
  .art :global(.notice) { position: absolute; }
  img { height: 100%; width: 100%; min-height: 0; object-fit: contain; transform: rotate(-2deg); }
  .text { transition: translate var(--duration-fast) var(--ease-mechanical); position: relative; height: 100%; columns: 1; column-fill: auto; column-gap: 0; white-space: pre-line; line-height: 1.38; font-size: var(--font-size-card-title); overflow-wrap: anywhere; }
  .found { background: color-mix(in srgb, var(--signal-attention) 45%, transparent); }
  .typed { font-family: var(--font-typewriter); font-size: var(--font-size-body); }
  strong { color: var(--ink-stamp-allied); font-size: var(--font-size-overlay-title); transform: rotate(-1.5deg); }
  .turn, dl div, .links { display: flex; align-items: center; gap: var(--space-2); justify-content: space-between; }
  .links { flex-wrap: wrap; text-decoration: underline; color: var(--ink-stamp-allied); }
  .turn { margin-top: auto; border-top: 1px solid var(--border-paper); }
  .turn button { font-size: var(--font-size-card-title); font-weight: 600; padding: var(--space-1) var(--space-2); line-height: 1.3; }
  dl div { padding: var(--space-2); border-bottom: 1px solid var(--border-paper); font-size: var(--font-size-card-title); }
  dd { font-weight: 700; color: var(--ink-stamp-allied); }
  p { font-family: var(--font-typewriter); transform: rotate(-7deg); border: 0.2rem double; padding: var(--space-2) var(--space-4); color: var(--ink-paper-muted); }
  @container (height < 40rem) {
    nav button { padding: var(--space-1) var(--space-2); }
    .index { padding: 0 var(--space-3) 0 0; }
    h2 { font-size: var(--font-size-display); }
  }
  @media (prefers-reduced-motion: reduce) { .leaf > :global(.paper-sheet) { animation: none; } }
  @keyframes lift { from { transform: perspective(60rem) rotateY(-20deg); opacity: 0.75; } }
</style>
