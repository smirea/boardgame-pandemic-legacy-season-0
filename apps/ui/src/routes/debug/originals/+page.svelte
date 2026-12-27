<script lang="ts">
  import { page } from "$app/state";
  import { onMount, tick } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import Illustration from "#lib/Illustration.svelte";
  import { stepItem } from "#lib/debug/keys.ts";
  import { assetUrl, loadCatalog, normalize, titleCase, type Original } from "./catalog.ts";

  let archive = $state.raw<Awaited<ReturnType<typeof loadCatalog>>>();
  let error = $state("");
  let family = $state("");
  let kind = $state("");
  let format = $state("");
  let field = $state<keyof Original["text"]>("all");
  let query = $state("");
  let selected = $state("");
  let input: HTMLInputElement;
  let list = $state<HTMLElement>();
  let detail = $state<HTMLElement>();
  let zoom: HTMLDialogElement;
  let enlarged = $state<{ file: string; title: string }>();
  let natural = $state(false);
  const failed = new SvelteSet<string>();

  const words = $derived(normalize(query).match(/"[^"]+"|\S+/g)?.map(word => word.replace(/^"|"$/g, "")).filter(Boolean) ?? []);
  const phrase = $derived(words.join(" "));
  const filtered = $derived(!!(words.length || family || kind || format));
  const matches = $derived.by(() => {
    const found = (archive?.entries ?? []).filter(item => {
      if (family && item.family !== family || kind && item.kind !== kind) return false;
      if (format === "images" && !item.thumbnail || format === "text" && item.files.length) return false;
      if (format === "models" && !item.source?.mesh || format === "pdf" && !item.files.some(f => f.includes(".pdf"))) return false;
      return words.every(word => item.text[field].includes(word));
    });
    if (!phrase) return found;
    function rank(item: Original) {
      const code = item.source?.printedCode;
      if (normalize(item.id) === phrase || normalize(item.title) === phrase ||
        code && [normalize(code), normalize(`${item.family}/${code}`)].includes(phrase)) return 0;
      return item.text[field].includes(phrase) ? 1 : 2;
    }
    return found.sort((a, b) => rank(a) - rank(b));
  });
  const active = $derived(matches.find(entry => entry.id === selected) ?? matches[0]);
  const matchPattern = $derived(words.length && new RegExp(`(${[...new Set([phrase, ...words])].map(word => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll("'", "['’]").replaceAll(" ", "\\s+");
    return words.length > 1 && /^\w{1,2}$/.test(word) ? `\\b${escaped}\\b` : escaped;
  }).join("|")})`, "gi"));

  async function load() {
    error = "";
    try {
      archive = await loadCatalog();
      const group = page.url.searchParams.get("collection");
      if (group && archive.families.includes(group)) family = group;
      const id = page.url.searchParams.get("id");
      if (id) choose(id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
  }
  onMount(() => { void load(); });

  function changed() {
    selected = "";
    list?.scrollTo(0, 0);
    detail?.scrollTo(0, 0);
  }

  function clear() {
    query = family = kind = format = "";
    field = "all";
    changed();
    input.focus();
  }

  function choose(id: string) {
    if (!matches.some(entry => entry.id === id)) clear();
    selected = id;
    detail?.scrollTo(0, 0);
    void tick().then(() => list?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: "nearest" }));
  }

  function seek(event: KeyboardEvent) {
    if (event.isComposing || !active || !["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
    event.preventDefault();
    choose(stepItem(matches, active, event.key === "ArrowUp" || event.shiftKey ? -1 : 1).id);
  }

  function preview(item: Original) {
    const { content, description } = item.excerpts;
    const showDescription = field === "description" || (field === "all" && words.length && !words.some(word => item.text.content.includes(word)));
    const text = showDescription ? description || content : content || description;
    const exact = phrase ? normalize(text).indexOf(phrase) : -1;
    const found = exact >= 0 ? exact : matchPattern ? text.search(matchPattern) : -1;
    const start = Math.max(0, found - 32);
    return (start ? "…" : "") + text.slice(start, start + 108) + (text.length > start + 108 ? "…" : "");
  }

  function inspect(file: string, title: string) {
    enlarged = { file, title };
    natural = false;
    zoom.showModal();
  }
</script>

{#snippet marked(value: string)}
  {#if matchPattern}
    {#each value.split(matchPattern) as part, index (index)}
      {#if index % 2}<mark>{part}</mark>{:else}{part}{/if}
    {/each}
  {:else}
    {value}
  {/if}
{/snippet}

<main>
  <div class="toolbar">
    <label>Search originals
      <input bind:this={input} type="search" autocomplete="off" placeholder="Words, printed code, ID or filename"
        bind:value={query} oninput={changed} onkeydown={seek} />
    </label>
    <label>Search in
      <select bind:value={field} onchange={changed}>
        <option value="all">Everything</option><option value="content">Content</option><option value="description">Description</option>
      </select>
    </label>
    <label>Collection
      <select bind:value={family} onchange={changed}>
        <option value="">All collections</option>
        {#each archive?.families ?? [] as id (id)}<option value={id}>{id === "media" ? "Loose images" : titleCase(id)}</option>{/each}
      </select>
    </label>
    <label>Kind
      <select bind:value={kind} onchange={changed}>
        <option value="">All kinds</option>
        {#each archive?.kinds ?? [] as type (type)}<option value={type}>{titleCase(type)}</option>{/each}
      </select>
    </label>
    <label>Media
      <select bind:value={format} onchange={changed}>
        <option value="">All media</option><option value="images">Has image</option>
        <option value="models">3D model</option><option value="pdf">PDF</option><option value="text">No media</option>
      </select>
    </label>
    <button disabled={!filtered && field === "all"} onclick={clear}>Clear filters</button>
  </div>
  {#if error}
    <p role="alert">{error} <button onclick={load}>Retry</button></p>
  {:else if !archive}
    <p role="status">Loading originals…</p>
  {:else}
    <div class="results">
      <div class="status">
        <strong role="status">{matches.length.toLocaleString("en")} {matches.length === 1 ? "result" : "results"}</strong>
        {#if failed.size}
          <button onclick={() => failed.clear()}>Retry missing images ({failed.size})</button>
        {:else}
          <span>{archive.count.toLocaleString("en")} records · {archive.loose} loose images</span>
        {/if}
      </div>
      <nav bind:this={list} aria-label="Originals">
        {#each matches as item (item.id)}
          <button aria-current={item === active} onclick={() => choose(item.id)} aria-label={item.id}>
            <span class="thumbnail">
              {#if item.thumbnail && !failed.has(item.thumbnail)}
                {const file = $derived(item.thumbnail)}
                <Illustration src={assetUrl(file)} label="" lazy onmissing={() => failed.add(file)} />
              {:else}
                <span>{titleCase(item.kind)}</span>
              {/if}
            </span>
            <span class="summary">
              <strong>{@render marked(item.title)}</strong>
              {#if item.title !== item.id && item.source}<small>{@render marked(item.id)}</small>{/if}
              <span>{@render marked(preview(item))}</span>
            </span>
          </button>
        {:else}
          <p>No matching originals.</p>
          <button onclick={clear}>Show everything</button>
        {/each}
      </nav>
    </div>
    <article bind:this={detail} aria-label="Selected original">
      {#if active}
        {const source = $derived(active.source)}
        <header>
          <div>
            <h1>{@render marked(active.title)}</h1>
            <small>{@render marked(active.id)} · {titleCase(active.kind)}{#if source} · {source.count} {source.count === 1 ? "copy" : "copies"}{/if}</small>
          </div>
          {#if source?.marker}<strong>{source.marker}</strong>{/if}
          {#if source?.mesh}<a href={assetUrl(source.mesh.file)} download>Download OBJ</a>{/if}
        </header>
        {#if active.description}<p class="description">{@render marked(active.description)}</p>{/if}
        {#if active.faces.length}
          <div class={['faces', { single: active.faces.length === 1 }]}>
            {#each active.faces as face (active.id + "/" + face.id)}
              {const file = $derived(face.image)}
              <section>
                <h2>{titleCase(face.id)} <small>{titleCase(face.role)}</small></h2>
                {#if file?.includes(".pdf")}
                  <a href={assetUrl(file)} target="_blank" rel="noreferrer">Open rulebook · {face.id === "field-manual" ? "PDF" : titleCase(face.id)} ↗</a>
                {:else if file}
                  {#if failed.has(file)}
                    <div role="alert">Image unavailable. <button onclick={() => failed.delete(file)}>Retry {face.id}</button></div>
                  {:else}
                    <button class="image" aria-label={`Enlarge ${face.id}`} onclick={() => inspect(file, `${active!.title} · ${face.id}`)}>
                      <Illustration src={assetUrl(file)} label={`${active.title} · ${face.id}`} lazy onmissing={() => failed.add(file)} />
                    </button>
                  {/if}
                  <small class="file">{@render marked(file.split("/").at(-1)!)}</small>
                {/if}
                {#if face.imageNote}<p class="note">{@render marked(face.imageNote)}</p>{/if}
                {#if face.transcription}<p>{@render marked(face.transcription)}</p>{/if}
                {#if face.flavor && !face.transcription.includes(face.flavor)}<p><em>{@render marked(face.flavor)}</em></p>{/if}
              </section>
            {/each}
          </div>
        {/if}
        {#each source?.clarifications ?? [] as note, i (i)}
          <section><h2>{titleCase(note.authority)}</h2><p>{@render marked(note.text)}</p><small>{note.attribution}</small></section>
        {/each}
        {#if active.incoming.length || source?.edges.length}
          <section>
            <h2>Related components</h2>
            <div class="links">
              {#each active.incoming as id (id)}<button onclick={() => choose(id)}>From {id}</button>{/each}
              {#each source?.edges ?? [] as link, i (i)}
                <button onclick={() => choose(link.targetId)}>{link.label || titleCase(link.type)} · {link.targetId}</button>
              {/each}
            </div>
          </section>
        {/if}
        {#if source}
          <small>{titleCase(source.censusKey)}{#if source.sourceGuid} · GUID {@render marked(source.sourceGuid)}{/if}</small>
        {/if}
      {/if}
    </article>
  {/if}
</main>

<dialog bind:this={zoom} aria-label="Original image" onclose={() => enlarged = undefined}>
  {#if enlarged}
    {const file = $derived(enlarged.file)}
    <header>
      <strong>{enlarged.title}</strong>
      <button onclick={() => natural = !natural}>{natural ? "Fit image" : "Actual size"}</button>
      <button onclick={() => zoom.close()}>Close</button>
    </header>
    <div class={['viewer', { natural }]}>
      {#if failed.has(file)}
        <p role="alert">Image unavailable. <button onclick={() => failed.delete(file)}>Retry image</button></p>
      {:else}
        <Illustration src={assetUrl(file)} label={enlarged.title} onmissing={() => failed.add(file)} />
      {/if}
    </div>
  {/if}
</dialog>

<style>
  main { height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr); grid-template-columns: 33% minmax(0, 1fr);
    font-size: var(--font-size-body); }
  .toolbar, header, .status, .links { display: flex; align-items: center; gap: var(--space-3); }
  .toolbar { grid-column: 1 / -1; align-items: end; padding: var(--space-3) var(--space-4); border-bottom: 1px solid var(--border-strong); }
  label { display: grid; gap: var(--space-1); font-size: var(--font-size-label); color: var(--ink-muted); }
  label:first-child { flex: 1; }
  input, select, button, a { color: var(--ink-primary); background: var(--surface-chrome); padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-body); line-height: 1.3; cursor: pointer; }
  input { cursor: text; min-width: 0; }
  button:enabled:hover, a:hover { color: var(--signal-attention); }
  button:disabled { opacity: 0.5; cursor: default; }
  .results { min-height: 0; display: grid; grid-template-rows: auto 1fr; border-right: 1px solid var(--border-strong); }
  .status { justify-content: space-between; padding: var(--space-3) var(--space-4); font-variant-numeric: tabular-nums; }
  nav, article { overflow: auto; scrollbar-color: var(--border-strong) transparent; }
  nav button { display: flex; gap: var(--space-3); border-bottom: 1px solid var(--border-strong); text-align: left; width: 100%;
    content-visibility: auto; contain-intrinsic-size: auto 7.5rem; }
  nav button[aria-current=true] { background: var(--surface-desk); box-shadow: inset 0.25rem 0 var(--signal-attention); }
  .thumbnail { display: grid; place-items: center; width: 5.5rem; height: 6.25rem; flex: none; text-align: center;
    background: var(--surface-desk); color: var(--ink-muted); font-size: var(--font-size-label); }
  .thumbnail :global(img) { min-height: 0; }
  .summary, section { display: grid; gap: var(--space-1); align-content: start; overflow-wrap: anywhere; }
  .summary > span, small, .status span, .note { color: var(--ink-muted); font-size: var(--font-size-label); }
  article { padding: var(--space-5); }
  header { justify-content: space-between; overflow-wrap: anywhere; }
  h1, h2 { font-family: var(--font-display); font-size: var(--font-size-display); }
  h2 { font-size: var(--font-size-sheet-title); display: flex; align-items: baseline; justify-content: space-between; }
  .description { margin-top: var(--space-3); color: var(--ink-muted); }
  .faces { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: var(--space-4); }
  section { margin-block: var(--space-4); padding-top: var(--space-3); border-top: 1px solid var(--border-strong); gap: var(--space-3); }
  .image { display: block; padding: 0; width: 100%; height: min(35vh, 24rem); cursor: zoom-in; }
  .single .image { height: 44vh; }
  p { white-space: pre-wrap; line-height: 1.45; overflow-wrap: anywhere; }
  main > p, nav > p { padding: var(--space-4); }
  .links { flex-wrap: wrap; gap: var(--space-2); }
  mark { background: var(--surface-saffron); color: var(--ink-paper); }
  dialog { width: 95vw; height: 94dvh; margin: auto; padding: var(--space-3); color: var(--ink-primary); background: var(--surface-desk); }
  dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--space-3); }
  dialog::backdrop { background: var(--surface-valise-well); }
  dialog strong { margin-right: auto; }
  .viewer { overflow: auto; }
  .natural :global(img) { width: auto; height: auto; max-width: none; max-height: none; margin: auto; }
</style>
