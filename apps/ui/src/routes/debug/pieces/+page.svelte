<script lang="ts">
  import { pack, PASSPORT_COLORS, type PassportColor } from "@repo/game";
  import CityMarker from "#lib/board/CityMarker.svelte";
  import type { CityStickerState } from "#lib/board/mapTexture.ts";
  import ArchivePrint from "#lib/ArchivePrint.svelte";
  import { printGroups, type PiecePrint } from "#lib/pieces/prints.ts";
  import PieceTray from "#lib/pieces/PieceTray.svelte";
  import SecurityToken from "#lib/pieces/SecurityToken.svelte";
  import { inventory, securityBoxes, type SecurityBox, type TrayPiece } from "#lib/pieces/inventory.ts";
  import { loadDeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";

  const palette = readPalette();
  const modelsReady = Promise.all([loadDeskModels(), loadPaintFonts(palette)]);
  const boxes = Object.keys(securityBoxes) as SecurityBox[];
  const columns = 9;
  const example = pack.cities.find((city) => !city.printedSafehouse)!;
  const states = {
    permanentSafehouse: ["Permanent safehouse", { permanentSafehouse: true }],
    exposedIntensity: ["Exposed · 1", { exposedIntensity: 1 }],
    contaminated: ["Contaminated", { contaminated: true }],
    counterSurveillance: ["Counter-surveillance", { counterSurveillance: true }],
    controlCenter: ["Control center", { controlCenter: true }],
    bugged: ["Bugged", { controlCenter: true, bugged: true }],
    trial: ["Trial", { trial: true }],
    target: ["Target", { target: true }],
    eliminated: ["Eliminated", { eliminated: true }],
  } satisfies Record<keyof CityStickerState, [string, CityStickerState]>;
  const variants: [string, CityStickerState][] = [
    ...Object.values(states), ["Exposed · 2", { exposedIntensity: 2 }], ["Exposed · 3", { exposedIntensity: 3 }],
  ];
  let angle = $state(0);
  let highlighted = $state(false);
  let pilot = $state<PassportColor>(PASSPORT_COLORS[0]);
  let hidden = $state<Record<string, boolean>>({});
  let print = $state.raw<PiecePrint>();
  let inspection = $state<HTMLDialogElement>();
  let selected = $state.raw<TrayPiece>();
  let zoom = $state<HTMLDialogElement>();
</script>

{#snippet viewControls()}
  <label>Rotate <input type="range" min="-180" max="180" step="1" bind:value={angle} /></label>
  <button type="button" onclick={() => angle = 0}>Reset</button>
  <label>Driver
    <select bind:value={pilot}>
      {#each PASSPORT_COLORS as color (color)}
        <option value={color}>{color}</option>
      {/each}
    </select>
  </label>
  <label><input type="checkbox" bind:checked={highlighted} /> Highlight</label>
{/snippet}

<main id="models">
  {#await modelsReady}
    <p>Loading models…</p>
  {:then [models]}
    {@const items = inventory(models)}
    <header>
      <strong>{items.length} models</strong>
      <span>{pack.supplies.agents} agents · {pack.supplies.safehouses} safehouses · {pack.supplies.incidentOutbreakTokens} incident / outbreak tokens</span>
      <a href="#prints">Printed pieces ↓</a>
      {@render viewControls()}
    </header>
    <section aria-label="Pieces and vehicles">
      <PieceTray {models} {palette} {items} {columns} {pilot} {angle} {highlighted} />
      <div class="cells" style:grid-template-columns={`repeat(${columns}, 1fr)`}>
        {#each items as item (item.label)}
          <button type="button" onclick={() => { selected = item; zoom?.showModal(); }}>{item.label}</button>
        {/each}
      </div>
    </section>
    <footer>
      {#each boxes as box (box)}
        <div class="box">
          <b>Box {box} · {securityBoxes[box].length}</b>
          <div class="tokens">
            {#each securityBoxes[box] as symbol, i (i)}
              {@const id = `${box}-${i}`}
              <SecurityToken
                {palette} {symbol} {box} flipped={!hidden[id]} size="sm"
                onclick={() => hidden[id] = !hidden[id]}
              />
            {/each}
          </div>
        </div>
      {/each}
      <button type="button" onclick={() => hidden = {}}>Reveal all</button>
    </footer>

    <dialog bind:this={zoom} onclose={() => selected = undefined} aria-label={selected?.label}>
      {#if selected}
        <header>
          <strong>{selected.label}</strong>
          <button type="button" onclick={() => zoom?.close()}>Close</button>
        </header>
        <div class="model">
          <PieceTray {models} {palette} items={[selected]} columns={1} {pilot} {angle} {highlighted} />
        </div>
        <footer>{@render viewControls()}</footer>
      {/if}
    </dialog>
  {/await}
</main>
<div id="prints">
  <a href="#models">Models &amp; tokens ↑</a>
  {#await modelsReady then}
    <h2>City markings · {variants.length}</h2>
    <div class="markers">
      {#each variants as [label, stickers] (label)}
        <figure>
          <CityMarker {palette} city={example.id} {stickers} />
          <figcaption>{label}</figcaption>
        </figure>
      {/each}
    </div>
    <h2>City markers · {pack.cities.length}</h2>
    <div class="markers">
      {#each pack.cities as city (city.id)}
        <figure><CityMarker {palette} city={city.id} /></figure>
      {/each}
    </div>
  {/await}
  {#each printGroups as group (group.title)}
    <h2>{group.title} · {group.prints.length}</h2>
    <div class="sheets">
      {#each group.prints as piece (piece.id)}
        <button type="button" class="art" onclick={() => { print = piece; inspection?.showModal(); }}>
          <ArchivePrint src={piece.url} label={piece.label} lazy />
          <span>{piece.id.split("/").at(-1)}</span>
        </button>
      {/each}
    </div>
  {/each}
</div>
<dialog class="inspection" bind:this={inspection} aria-label={print?.label} onclose={() => print = undefined}>
  {#if print}
    <header>
      <strong>{print.label}</strong>
      <button type="button" onclick={() => inspection?.close()}>Close</button>
    </header>
    <div class="art"><ArchivePrint src={print.url} label={print.label} /></div>
  {/if}
</dialog>

<style>
  main { height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
  main > p { padding: var(--space-4); }
  header, footer, label, .tokens { display: flex; align-items: center; gap: var(--space-2); }
  header, footer { padding: var(--space-2) var(--space-4); background: var(--surface-chrome); gap: var(--space-4); }
  header span { color: var(--ink-muted); margin-right: auto; }
  header, footer, .cells { font-size: var(--font-size-label); }
  label, input, button, select { cursor: pointer; }
  input { accent-color: var(--signal-attention); }
  select, header button, footer button { background: var(--surface-desk); padding: var(--space-1) var(--space-2); }
  button:hover { color: var(--signal-attention); }
  section { position: relative; min-height: 0; background: var(--surface-desk); }
  .cells { position: absolute; inset: 0; display: grid; grid-auto-rows: 1fr; }
  .cells button {
    display: flex;
    justify-content: center;
    align-items: end;
    padding-bottom: var(--space-1);
    border: 1px solid var(--wash-subtle);
    text-transform: capitalize;
    cursor: zoom-in;
  }
  .cells button:hover { background: var(--wash-subtle); }
  .tokens { gap: var(--space-0-5); }
  .box { display: grid; gap: var(--space-1); }
  footer { justify-content: space-between; }
  dialog { margin: auto; width: 42rem; background: var(--surface-desk); color: var(--ink-primary); }
  dialog header { justify-content: space-between; text-transform: capitalize; }
  dialog::backdrop { background: var(--signal-attention-halo); }
  .model { height: 60vh; }
  a { color: var(--signal-attention); }
  a:hover { text-decoration: underline; }
  #prints { padding: var(--space-4); }
  #prints a { float: right; }
  h2 { font-size: var(--font-size-sheet-title); margin-bottom: var(--space-3); }
  figure { text-align: center; background: var(--surface-chrome); padding-bottom: var(--space-2); }
  .sheets, .markers {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: var(--space-2);
    margin-bottom: var(--space-5);
  }
  .markers { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .art { background: var(--surface-chrome); padding: var(--space-2); }
  .sheets .art {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    height: 11rem;
    gap: var(--space-2);
    font-size: var(--font-size-label);
    cursor: zoom-in;
  }
  .inspection { width: min(80vw, 68rem); }
  .inspection .art { height: 78vh; }
</style>
