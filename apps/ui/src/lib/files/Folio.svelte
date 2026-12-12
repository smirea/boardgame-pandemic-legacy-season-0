<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { getCard } from "#lib/cards/catalog.ts";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import { loadCardStock } from "#lib/cards/print.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { bookGutterTextureUrl, paperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import type { Leaf } from "./documents.ts";

  let { title, leaves, palette }: { title: string; leaves: Leaf[]; palette: Palette } = $props();
  const pageSize = 6;
  let query = $state("");
  let cursor = $state<string>();
  function bookmark(item: Leaf) {
    return item.id ?? (typeof item.card === "string" ? item.card : item.card?.id) ?? JSON.stringify([item.title, item.source, item.text]);
  }
  const matches = $derived(leaves.filter(item =>
    [item.title, item.text, item.source, item.mark ?? "", ...(item.stock?.map(s => s.name) ?? [])]
      .some(text => text.toLowerCase().includes(query.trim().toLowerCase()))));
  const index = $derived(Math.max(0, matches.findIndex(item => bookmark(item) === cursor)));
  const start = $derived(Math.floor(Math.max(0, index) / pageSize) * pageSize);
  const leaf = $derived(matches[index]);
  const key = $derived(leaf && bookmark(leaf));
  const card = $derived(typeof leaf?.card === "string" ? getCard(leaf.card) : leaf?.card);
  const stock = $derived(card || leaf?.faceDown ? loadCardStock() : null);
  let transcript = $state<string>();

  $effect(() => { cursor = key; });

  function select(position: number) {
    cursor = bookmark(matches[position]!);
  }
  let column = $state(0);
  let columns = $state(1);

  function measure(node: HTMLElement) {
    column = 0;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth) {
        columns = Math.round(node.scrollWidth / node.clientWidth);
        column = Math.min(column, columns - 1);
      }
    });
    observer.observe(node);
    return () => { observer.disconnect(); column = 0; columns = 1; };
  }
</script>

<div class="folder" style:background-image={`url(${paperTextureUrl(palette, "manila-deep")})`}
  {@attach feedback("Field file", () => ({ title, source: leaf?.source }))}>
  <section class="index">
    <h2>{title}</h2>
    {#if leaves.length}
      <input type="search" autocomplete="off" placeholder="Find in file" aria-label={"Find in " + title}
        bind:value={query} oninput={() => cursor = undefined} />
      <nav aria-label={title}>
        {#each matches.slice(start, start + pageSize) as item, i (item)}
          <button type="button" aria-current={index === start + i} onclick={() => select(start + i)}>
            <span>{item.source}</span>
            {item.title}
          </button>
        {/each}
      </nav>
      {#if matches.length > pageSize}
        <div class="turn">
          <button type="button" aria-label="Previous index page" disabled={start === 0} onclick={() => select(start - pageSize)}>←</button>
          <span>{start + 1} – {Math.min(start + pageSize, matches.length)} / {matches.length}</span>
          <button type="button" aria-label="Next index page" disabled={start + pageSize >= matches.length} onclick={() => select(start + pageSize)}>→</button>
        </div>
      {/if}
    {/if}
  </section>
  <div class="fold" style:background-image={`url(${bookGutterTextureUrl(palette)})`}></div>
  <div class="leaf">
    {#key key}
      {#if leaf}
        <PaperSheet {palette} stock={leaf.links ? "security" : "margin"} seed={index % 4 + 2} crease={!!leaf.card}>
          <article>
            <header aria-live="polite">
              {#if leaf.card}
                <button type="button" class="flip" onclick={() => transcript = transcript === key ? undefined : key}>
                  {transcript === key ? "View card" : "Read text"}
                </button>
              {/if}
              <span>{leaf.source}</span>
              <h3>{leaf.title}</h3>
            </header>
            {#if card && stock && transcript !== key}
              <div class="print" class:landscape={card.face.kind === "operations"}>
                {#await stock then ready}
                  <PlayingCard stock={ready} {card} />
                {/await}
              </div>
            {:else if leaf.faceDown && stock}
              <div class="print">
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
              {#if leaf.art}<img src={leaf.art} alt={leaf.title} />{/if}
              {#if leaf.mark}<strong>☒ {leaf.mark}</strong>{/if}
              <div class="pane">
                <div class="text" class:typed={title !== "Field manual"} {@attach measure}
                  style:translate={`${-column * 100}% 0`}>{#if title === "Field manual" && !["Page 01", "Page 02", "Page 03"].includes(leaf.source)}<RulesCopy text={leaf.text} />{:else}{leaf.text}{/if}</div>
              </div>
              {#if leaf.links}
                <div class="links">
                  {#each leaf.links as url (url)}
                    <a href={url} target="_blank" rel="noreferrer">BGG #{url.split("/").at(-1)} ↗</a>
                  {/each}
                </div>
              {/if}
            {/if}
            <div class="turn">
              <button type="button" disabled={index === 0 && !column} aria-label="Previous leaf"
                onclick={() => { if (column) column--; else select(index - 1); }}>←</button>
              <span>{index + 1} / {matches.length}{columns > 1 ? ` · Part ${column + 1} of ${columns}` : ""}</span>
              <button type="button" disabled={index === matches.length - 1 && column === columns - 1} aria-label="Next leaf"
                onclick={() => { if (column + 1 < columns) column++; else select(index + 1); }}>→</button>
            </div>
          </article>
        </PaperSheet>
      {:else}
        <p>{leaves.length ? "No matching entries" : "Nothing filed"}</p>
      {/if}
    {/key}
  </div>
</div>

<style>
  .folder {
    display: grid; grid-template-columns: 36% 3% 1fr; contain: size; width: min(100%, 59rem); height: min(100%, 42rem);
    padding: var(--space-4); background-size: cover; color: var(--ink-paper);
    border-radius: 0.4rem; box-shadow: var(--shadow-document); position: relative;
  }
  .index, article { display: flex; flex-direction: column; min-height: 0; }
  .index { padding: var(--space-2) var(--space-5) var(--space-2) var(--space-3); }
  h2, h3 { font-family: var(--font-display); font-weight: 700; line-height: 1.1; text-transform: uppercase; }
  h2 { font-size: var(--font-size-hero); color: var(--ink-stamp-soviet); border-top: 0.35rem solid; padding: var(--space-2) 0; }
  input { border-bottom: 0.12rem solid; padding: var(--space-1) var(--space-2); background: var(--border-strong); }
  input::placeholder { color: var(--ink-paper-muted); }
  nav { margin-top: var(--space-2); }
  nav button { width: 100%; padding: var(--space-2); border-bottom: 1px solid var(--border-paper); text-align: left; font-weight: 600; line-height: 1.15; }
  nav button[aria-current=true] { background: var(--ink-stamp-allied); color: var(--surface-sticker); box-shadow: var(--shadow-slip); transform: rotate(-0.7deg); }
  span, .links { font-family: var(--font-typewriter); font-size: var(--font-size-label); }
  span { display: block; font-weight: 400; }
  button:not(:disabled), a { cursor: pointer; }
  button:not(:disabled):hover { background: var(--signal-attention); color: var(--ink-paper); }
  button:disabled { opacity: 0.35; }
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
  .print { container-type: size; display: grid; place-items: center; grid-template-columns: minmax(0, 1fr); justify-content: center; }
  .print :global(.playing-card) { width: min(100cqw, 70cqh); }
  .landscape :global(.playing-card) { width: min(98cqw, 135cqh); aspect-ratio: 1022 / 725; transform: rotate(-1deg); }
  .flip { float: right; color: var(--ink-stamp-allied); font-weight: 600; padding: 0 var(--space-2); text-decoration: underline; }
  img { height: 38%; object-fit: contain; transform: rotate(-2deg); }
  .text { height: 100%; columns: 1; column-fill: auto; column-gap: 0; white-space: pre-line; line-height: 1.38; font-size: var(--font-size-card-title); overflow-wrap: anywhere; }
  .typed { font-family: var(--font-typewriter); font-size: var(--font-size-body); }
  strong { color: var(--ink-stamp-allied); font-size: var(--font-size-overlay-title); transform: rotate(-1.5deg); }
  .turn, dl div, .links { display: flex; align-items: center; gap: var(--space-2); justify-content: space-between; }
  .links { flex-wrap: wrap; text-decoration: underline; color: var(--ink-stamp-allied); }
  .turn { margin-top: auto; border-top: 1px solid var(--border-paper); }
  .turn button { font-size: var(--font-size-overlay-title); padding: 0 var(--space-3); line-height: 1.3; }
  dl div { padding: var(--space-2); border-bottom: 1px solid var(--border-paper); font-size: var(--font-size-card-title); }
  dd { font-weight: 700; color: var(--ink-stamp-allied); }
  p { font-family: var(--font-typewriter); transform: rotate(-7deg); border: 0.2rem double; padding: var(--space-2) var(--space-4); color: var(--ink-paper-muted); }
  @container (height < 40rem) {
    nav button { padding: var(--space-1) var(--space-2); }
    .index { padding: 0 var(--space-3) 0 0; }
    h2 { font-size: var(--font-size-display); }
  }
  @keyframes lift { from { transform: perspective(60rem) rotateY(-20deg); opacity: 0.75; } }
</style>
