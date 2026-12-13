<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { pack, PASSPORT_COLORS, type CityId } from "@repo/game";
  import { tick } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import PieceTray from "#lib/pieces/PieceTray.svelte";
  import SecurityToken, { securityTokenLabel } from "#lib/pieces/SecurityToken.svelte";
  import { cubeBoxes, inventory, securityBoxes, type SecurityBox, type TrayPiece } from "#lib/pieces/inventory.ts";
  import { loadDeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";
  import CityMarker from "#lib/board/CityMarker.svelte";
  import type { CityStickerState } from "#lib/board/mapTexture.ts";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { printGroups, type PiecePrint } from "#lib/pieces/prints.ts";
  import { retryFocus } from "#lib/surfaces/retryFocus.ts";

  const palette = readPalette();
  function loadTray() {
    const fonts = loadPaintFonts(palette);
    return { fonts, modelsReady: Promise.all([loadDeskModels(), fonts]) };
  }

  let tray = $state.raw(loadTray());
  let modelsSection: HTMLElement;
  const modelFocus = retryFocus();
  const boxes = Object.keys(securityBoxes) as SecurityBox[];
  const columns = 9;
  const supply = pack.supplies;
  let angle = $state(0);
  let highlighted = $state(false);
  let matched = $state(false);
  let hidden = $state<Record<string, boolean>>({});
  let selected = $state.raw<TrayPiece>();
  let zoom = $state<HTMLDialogElement>();

  afterNavigate(async ({ to }) => {
    const hash = to?.url.hash;
    if (!hash) return;
    await Promise.allSettled([tray.modelsReady, tray.fonts]);
    await tick();
    if (location.href === to.url.href) document.getElementById(hash.slice(1))?.scrollIntoView();
  });

  function reset() {
    angle = 0;
    highlighted = false;
    matched = false;
    hidden = {};
  }

  const example = pack.cities.find((city) => !city.printedSafehouse)!;
  const flags = {
    permanentSafehouse: "Permanent safehouse",
    contaminated: "Contaminated",
    counterSurveillance: "Counter-surveillance",
    controlCenter: "Control center",
    bugged: "Bugged",
    trial: "Trial",
    target: "Target",
    eliminated: "Eliminated",
  } satisfies Record<Exclude<keyof CityStickerState, "exposedIntensity">, string>;
  const keys = Object.keys(flags) as (keyof typeof flags)[];
  const exposures = [0, 1, 2, 3];
  const variants = [
    ...keys.map((key) => ({
      label: flags[key],
      stickers: key === "bugged" ? { controlCenter: true, bugged: true } : { [key]: true },
    })),
    ...exposures.map((exposedIntensity) => ({
      label: exposedIntensity ? `Exposed · ${exposedIntensity}` : "Exposed · unnumbered",
      stickers: { exposedIntensity },
    })),
  ];

  let markerZoom = $state<HTMLDialogElement>();
  let markerCity = $state<CityId>(example.id);
  let marks = $state<CityStickerState>({});
  const city = $derived(pack.cityById[markerCity]);

  function inspect(id: CityId, stickers: CityStickerState = {}) {
    markerCity = id;
    marks = { ...stickers };
    markerZoom?.showModal();
  }

  let print = $state.raw<PiecePrint>();
  let inspection: HTMLDialogElement;
  let enlarge: HTMLButtonElement;
  const printFocus = retryFocus();
  let enlarged = $state(false);
  const groups = printGroups.map((group) => ({ ...group, id: group.title.replaceAll(" ", "-") }));
  const missing = new SvelteSet<string>();

  function watchScan(element: HTMLElement, url: string) {
    const image = element.querySelector("img")!;
    // ArchivePrint throws on error, including for a detached image from an earlier attempt.
    image.addEventListener("error", (event) => {
      event.stopImmediatePropagation();
      if (image.isConnected) missing.add(url);
    }, { capture: true, once: true });
  }
</script>

{#snippet scan(piece: PiecePrint, lazy = false)}
  {#if missing.has(piece.url)}
    {#if lazy}
      <span role="alert">Print unavailable · Open to retry</span>
    {:else}
      <div role="alert">
        <p>Unable to load {piece.id} · {piece.url}</p>
        <button type="button" {@attach printFocus.restore} onclick={event => {
          printFocus.start(event.currentTarget, enlarge);
          missing.delete(piece.url);
        }}>Retry print</button>
      </div>
    {/if}
  {:else}
    <span class="print" {@attach element => watchScan(element, piece.url)}>
      <ArchivePrint src={piece.url} label={piece.label} {lazy} />
    </span>
  {/if}
{/snippet}

{#snippet viewControls()}
  <label>Rotate <input type="range" min="-180" max="180" step="1" bind:value={angle} /></label>
  <label><input type="checkbox" bind:checked={highlighted} /> Highlight</label>
  <button type="button" onclick={reset}>Reset tray</button>
{/snippet}

<main>
  <nav>
    <a href="#models">Models</a>
    <a href="#security">Security tokens</a>
    <a href="#cities">City markers</a>
    <a href="#prints">Printed pieces</a>
    {@render viewControls()}
  </nav>
  <section id="models" bind:this={modelsSection} tabindex="-1" aria-label="Models">
    {#await tray.modelsReady}
      <p>Loading models…</p>
    {:then [models]}
      {@const items = inventory(models)}
      <header>
        <strong>{items.length} variants</strong>
        <span>{supply.agents} agents · {supply.safehouses} safehouses · {supply.incidentOutbreakTokens} shared Incident / Outbreak tokens</span>
        <span>Disease cubes · {cubeBoxes.map(([box, grant]) => `Box ${box} × ${grant.cubes}`).join(" · ")}</span>
      </header>
      <div class="tray" style:height={`${Math.ceil(items.length / columns) * 10.5}rem`}>
        <PieceTray {models} {palette} {items} {columns} pilot={PASSPORT_COLORS[0]} {angle} {highlighted} />
        <div class="cells" style:grid-template-columns={`repeat(${columns}, minmax(0, 1fr))`}>
          {#each items as item (item.label)}
            <button type="button" onclick={() => { selected = item; zoom?.showModal(); }}>
              {item.kind === "stand" ? `Stand · ${item.label}` : item.label}
            </button>
          {/each}
        </div>
      </div>

      <dialog bind:this={zoom} aria-label={selected?.label} onbeforetoggle={event => {
        if (event.newState === "closed") selected = undefined;
      }}>
        <header>
          <strong>{selected?.label}</strong>
          {#if selected?.kind === "vehicle"}
            {@const model = selected.vehicle}
            <label>Driver
              <select value={selected.seat} onchange={(event) => {
                const driver = event.currentTarget.value;
                selected = items.find(item => item.kind === "vehicle" && item.vehicle === model && item.seat === driver);
              }}>
                {#each PASSPORT_COLORS as seat (seat)}
                  <option value={seat}>{seat}</option>
                {/each}
              </select>
            </label>
          {/if}
          <button type="button" onclick={() => zoom?.close()}>Close</button>
        </header>
        {#if selected}
          <div class="model">
            <PieceTray {models} {palette} items={[selected]} columns={1} pilot={PASSPORT_COLORS[0]} {angle} {highlighted} />
          </div>
          <footer>{@render viewControls()}</footer>
        {/if}
      </dialog>
    {:catch error}
      <p role="alert">Unable to load pieces · {String(error)}
        <button type="button" {@attach modelFocus.restore} onclick={event => {
          modelFocus.start(event.currentTarget, modelsSection);
          tray = loadTray();
        }}>Retry loading</button>
      </p>
    {/await}
  </section>

  {#await tray.fonts then}
    <section id="security">
      <header>
        <h2>Security tokens</h2>
        <label><input type="checkbox" bind:checked={matched} /> Matched</label>
        <button type="button" onclick={() => hidden = Object.fromEntries(boxes.flatMap(box =>
          securityBoxes[box].map((_, i) => [`${box}-${i}`, true])))}>Hide all</button>
        <button type="button" onclick={() => hidden = {}}>Reveal all</button>
      </header>
      {#each boxes as box (box)}
        <h3>Box {box} · {securityBoxes[box].length}</h3>
        <div class="tokens">
          {#each securityBoxes[box] as symbol, i (i)}
            {@const id = `${box}-${i}`}
            <figure>
              <SecurityToken {palette} symbol={hidden[id] ? null : symbol} {box} flipped={!hidden[id]}
                {matched} size="lg" onclick={() => hidden[id] = !hidden[id]} />
              <figcaption>{hidden[id] ? "Facedown" : symbol.kind === "region" ? pack.regionNames[symbol.region] : securityTokenLabel(symbol)}</figcaption>
            </figure>
          {/each}
        </div>
      {/each}
    </section>
    <section id="cities">
      <h2>City markings · {variants.length}</h2>
      <div class="markers">
        {#each variants as { label, stickers } (label)}
          <button type="button" onclick={() => inspect(example.id, stickers)}>
            <CityMarker {palette} city={example.id} {stickers} />
            {label}
          </button>
        {/each}
      </div>
      <h2>City markers · {pack.cities.length}</h2>
      <div class="markers">
        {#each pack.cities as item (item.id)}
          <button type="button" aria-label={item.name} onclick={() => inspect(item.id)}>
            <CityMarker {palette} city={item.id} />
          </button>
        {/each}
      </div>

      <dialog class="marker-zoom" bind:this={markerZoom} aria-label={city.name}>
        <header>
          <strong>{city.name} · {city.affiliation} · {pack.regionNames[city.region]}</strong>
          <button type="button" onclick={() => marks = {}}>Clear markings</button>
          <button type="button" onclick={() => markerZoom?.close()}>Close</button>
        </header>
        <CityMarker {palette} city={markerCity} stickers={marks} />
        <div class="controls">
          {#each keys as key (key)}
            {@const printed = key === "permanentSafehouse" && city.printedSafehouse}
            <label>
              <input type="checkbox" checked={printed || !!marks[key]} disabled={printed}
                onchange={(event) => {
                  const checked = event.currentTarget.checked;
                  marks[key] = checked;
                  if (key === "bugged" && checked) marks.controlCenter = true;
                  if (key === "controlCenter" && !checked) marks.bugged = false;
                }} />
              {flags[key]}
            </label>
          {/each}
          <label>Exposed
            <select value={marks.exposedIntensity ?? -1} onchange={(event) => {
              const value = Number(event.currentTarget.value);
              marks.exposedIntensity = value < 0 ? null : value;
            }}>
              <option value={-1}>None</option>
              {#each exposures as level (level)}
                <option value={level}>{level || "Unnumbered"}</option>
              {/each}
            </select>
          </label>
        </div>
      </dialog>
    </section>
  {:catch error}
    <p role="alert">Unable to paint tokens and city markers · {String(error)}</p>
  {/await}
  <section id="prints">
    <h2>Printed pieces</h2>
    <p>The archive includes {supply.incidentOutbreakTokens} starting Incident tokens and a second set in Box 0001.
      In play, the Outbreak stickers go on the original tokens. Counts below include duplicate prints in each group.</p>
    <nav aria-label="Printed collections">
      {#each groups as group (group.id)}
        <a href={`#${group.id}`}>{group.title}</a>
      {/each}
    </nav>
    {#each groups as group (group.id)}
      <section id={group.id}>
        <h3>{group.title} · {group.prints.length} {group.prints.length === 1 ? "print" : "prints"}</h3>
        <div class="sheets">
          {#each group.prints as piece (piece.id)}
            <button type="button" class="art" aria-label={`${group.title} · ${piece.label} · ${piece.id} × ${piece.count}`}
              onclick={() => { print = piece; enlarged = false; inspection.showModal(); }}>
              {@render scan(piece, true)}
              <span>{piece.label.length <= 24 ? piece.label : piece.id.split("/").at(-1)}{piece.count > 1 ? ` × ${piece.count}` : ""}</span>
            </button>
          {/each}
        </div>
      </section>
    {/each}

    <dialog class="inspection" bind:this={inspection} aria-label={print?.label} onbeforetoggle={event => {
      if (event.newState !== "closed") return;
      printFocus.clear();
      print = undefined;
    }}>
      <header>
        <strong>{print?.id} × {print?.count}</strong>
        <button type="button" bind:this={enlarge} aria-pressed={enlarged} onclick={() => enlarged = !enlarged}>Enlarge</button>
        <button type="button" onclick={() => inspection.close()}>Close</button>
      </header>
      {#if print}
        <div class="detail">
          <div class="scan" tabindex="0" role="region" aria-label="Print">
            <div class:enlarged={enlarged && !missing.has(print.url)}>{@render scan(print)}</div>
          </div>
          <div class="copy" tabindex="0" role="region" aria-label="Archive text">
            {#if !print.text.startsWith(print.label)}<strong>{print.label}</strong>{/if}
            {#if print.text}<p>{print.text}</p>{/if}
            {#if print.records.length > 1}
              <details>
                <summary>Archive records · {print.records.length}</summary>
                <p>{print.records.join(" · ")}</p>
              </details>
            {/if}
          </div>
        </div>
      {/if}
    </dialog>
  </section>
</main>

<style>
  main { font-variant-numeric: tabular-nums; }
  nav, header, footer, label { display: flex; align-items: center; gap: var(--space-2); }
  nav, header, footer { padding: var(--space-2) var(--space-4); background: var(--surface-chrome); gap: var(--space-4); flex-wrap: wrap; }
  main > nav { position: sticky; top: 0; z-index: 1; background: var(--surface-desk); }
  nav a:last-of-type, h2 { margin-right: auto; }
  header, footer { justify-content: space-between; }
  header span, #prints > p { color: var(--ink-muted); }
  header, footer, .cells, figcaption { font-size: var(--font-size-label); }
  label, input, button, select { cursor: pointer; }
  input { accent-color: var(--signal-attention); }
  button, select { background: var(--surface-desk); padding: var(--space-1) var(--space-2); }
  nav button { background: var(--surface-chrome); }
  button:hover, a { color: var(--signal-attention); }
  a:hover { text-decoration: underline; }
  main :global(button), section, a { scroll-margin-top: 3.5rem; }
  main > section:not(#models) { padding: var(--space-4); }
  .tray { position: relative; }
  .cells { position: absolute; inset: 0; display: grid; grid-auto-rows: 1fr; }
  .cells button {
    display: flex;
    justify-content: center;
    align-items: end;
    padding-bottom: var(--space-1);
    border: 1px solid var(--wash-subtle);
    text-transform: capitalize;
    background: transparent;
    cursor: zoom-in;
  }
  .cells button:hover, .cells button:focus-visible { background: var(--wash-subtle); }
  .tokens { display: grid; grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr)); gap: var(--space-3); }
  figure { display: grid; justify-items: center; gap: var(--space-1); }
  h2 { font-size: var(--font-size-sheet-title); }
  h3 { margin-block: var(--space-3); }
  dialog { margin: auto; width: 42rem; background: var(--surface-desk); color: var(--ink-primary); }
  dialog header { text-transform: capitalize; }
  dialog::backdrop { background: var(--signal-attention-halo); }
  .model { height: 60vh; }

  #cities h2 { margin-bottom: var(--space-3); }
  .marker-zoom { width: 48rem; }
  .controls { background: var(--surface-chrome); padding: var(--space-3); display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4); }
  .markers { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-2); margin-bottom: var(--space-5); }
  .markers button { background: var(--surface-chrome); padding: 0 0 var(--space-2); cursor: zoom-in; }
  .markers button:hover, .art:hover, button:focus-visible { outline: 1px solid var(--signal-attention); }

  #prints nav { margin-block: var(--space-3); font-size: var(--font-size-label); gap: var(--space-3); padding: 0; background: none; }
  #prints section { padding-top: var(--space-3); }
  #prints h3 { font-size: var(--font-size-card-title); margin: 0 0 var(--space-2); }
  .sheets { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: var(--space-2); }
  .art {
    background: var(--surface-chrome);
    padding: var(--space-2);
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    height: 11rem;
    gap: var(--space-2);
    font-size: var(--font-size-label);
    cursor: zoom-in;
    overflow-wrap: anywhere;
  }
  .inspection { width: 90vw; }
  .print { display: block; height: 100%; min-height: 0; }
  [role="alert"] { padding: var(--space-2); overflow-wrap: anywhere; }
  .scan [role="alert"] { display: grid; justify-items: start; gap: var(--space-3); background: var(--surface-chrome); }
  .inspection header { text-transform: none; }
  .inspection header strong { margin-right: auto; }
  .inspection button[aria-pressed=true], summary { color: var(--signal-attention); }
  .detail { display: grid; grid-template-columns: minmax(0, 1fr) 25rem; height: 78vh; }
  .scan, .copy { overflow: auto; }
  .scan > div { width: 100%; height: 100%; }
  .scan > .enlarged { width: 200%; height: 200%; }
  .copy { padding: var(--space-4); overflow-wrap: anywhere; }
  .copy p { white-space: pre-line; margin-block: var(--space-3); }
  summary { cursor: pointer; }
</style>
