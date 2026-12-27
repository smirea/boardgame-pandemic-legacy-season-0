<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { pack, PASSPORT_COLORS, type CityId } from "@repo/game";
  import { tick } from "svelte";
  import PieceTray from "#lib/pieces/PieceTray.svelte";
  import SecurityToken, { securityTokenLabel } from "#lib/pieces/SecurityToken.svelte";
  import { cubeBoxes, inventory, securityBoxes, type SecurityBox, type TrayPiece } from "#lib/pieces/inventory.ts";
  import { loadDeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";
  import CityMarker from "#lib/board/CityMarker.svelte";
  import type { CityStickerState } from "#lib/board/mapTexture.ts";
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
  let ghost = $state(false);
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
    ghost = false;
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
    infiltration: "Infiltrate",
    quarantine: "Quarantine",
    bugCenter: "Bug CC",
    pursuit: "Pursuit",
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
    { label: "Target + Trial", stickers: { target: true, trial: true } },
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

</script>

{#snippet viewControls()}
  <label>Rotate <input type="range" min="-180" max="180" step="1" bind:value={angle} /></label>
  <label><input type="checkbox" bind:checked={highlighted} /> Highlight</label>
  <label><input type="checkbox" bind:checked={ghost} /> Outline</label>
  <button type="button" onclick={reset}>Reset tray</button>
{/snippet}

<main>
  <nav>
    <a href="#models">Models</a>
    <a href="#security">Security tokens</a>
    <a href="#cities">City markers</a>
    <a href="/debug/originals?collection=tile">Original tiles ↗</a>
    {@render viewControls()}
  </nav>
  <section id="models" bind:this={modelsSection} tabindex="-1" aria-label="Models">
    {#await tray.modelsReady}
      <p>Loading models…</p>
    {:then [models]}
      {const items = $derived(inventory(models))}
      <header>
        <strong>{items.length} variants</strong>
        <span>{supply.agents} agents · {supply.safehouses} safehouses · {supply.incidentOutbreakTokens} shared Incident / Outbreak tokens</span>
        <span>Disease cubes · {cubeBoxes.map(([box, grant]) => `Box ${box} × ${grant.cubes}`).join(" · ")}</span>
      </header>
      <div class={['tray', { ghost }]} style:height={`${Math.ceil(items.length / columns) * 10.5}rem`}>
        <PieceTray {models} {palette} {items} {columns} pilot={PASSPORT_COLORS[0]} {angle} {highlighted} {ghost} />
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
            {const model = $derived(selected.vehicle)}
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
          <div class={['model', { ghost }]}>
            <PieceTray {models} {palette} items={[selected]} columns={1} pilot={PASSPORT_COLORS[0]} {angle} {highlighted} {ghost} />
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
            {const id = $derived(`${box}-${i}`)}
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
            {const printed = $derived(key === "permanentSafehouse" && city.printedSafehouse)}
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
</main>

<style>
  main { font-variant-numeric: tabular-nums; }
  nav, header, footer, label { display: flex; align-items: center; gap: var(--space-2); }
  nav, header, footer { padding: var(--space-2) var(--space-4); background: var(--surface-chrome); gap: var(--space-4); flex-wrap: wrap; }
  main > nav { position: sticky; top: 0; z-index: 1; background: var(--surface-desk); }
  nav a:last-of-type, h2 { margin-right: auto; }
  header, footer { justify-content: space-between; }
  header span { color: var(--ink-muted); }
  header, footer, .cells, figcaption { font-size: var(--font-size-label); }
  label, input, button, select { cursor: pointer; }
  input { accent-color: var(--signal-attention); }
  button, select { background: var(--surface-desk); padding: var(--space-1) var(--space-2); }
  nav button { background: var(--surface-chrome); }
  button:hover, a { color: var(--signal-attention); }
  a:hover { text-decoration: underline; }
  main :global(button), section, a { scroll-margin-top: 3.5rem; }
  main > section:not(#models) { padding: var(--space-4); }
  .ghost { background: var(--surface-manila); color: var(--ink-paper); }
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
  .cells button:hover { background: var(--wash-subtle); }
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
  .markers button:hover { outline: 1px solid var(--signal-attention); }
</style>
