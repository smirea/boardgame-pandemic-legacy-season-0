<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import { CITY_NAME_SIZE } from "#lib/board/mapTexture.ts";
  import { DEBUG_ENDPOINT_BY_SLUG, DEBUG_GROUP_BY_ID } from "#lib/debug/catalog.ts";
  import { isEditableTarget, stepItem } from "#lib/debug/keys.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import { CAMERA, SEATS, SHEET_SCALE } from "#lib/scene/layout.ts";
  import { loadDeskModels } from "#lib/scene/models.ts";
  import type { DeskModels } from "#lib/scene/models.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { Table } from "#lib/scene/table.svelte.ts";

  const entry = DEBUG_ENDPOINT_BY_SLUG.renderer;
  const group = DEBUG_GROUP_BY_ID[entry.group];
  const table = new Table();
  const ASPECT = 16 / 10;
  const FULL_WIDTH = 1440;

  let palette = $state<Palette>();
  let models = $state.raw<DeskModels>();
  let mapBase = $state.raw<HTMLImageElement>();
  let ambient = $state<"auto" | "on" | "off">("auto");
  let moving = $state(false);
  let width = $state(0);

  // A handle for whoever cannot watch: `__desk.stage.poses` can be sampled every frame to prove nothing jumped.
  onMount(() => {
    const host = window as typeof window & { __desk?: Table };
    host.__desk = table;
    return () => delete host.__desk;
  });

  onMount(async () => {
    const read = readPalette();
    // Everything the desk shows is in hand before the desk is: a cup or map that arrived late would be a pop-in.
    const [loaded, loadedMap] = await Promise.all([loadDeskModels(), loadMapBase(), loadPaintFonts(read)]);
    models = loaded;
    mapBase = loadedMap;
    palette = read;
  });

  // How many screen pixels a city name is tall at the middle of the map, from the camera's own numbers.
  const home = CAMERA.home;
  const distance = Math.hypot(home.tx - home.x, home.ty - home.y, home.tz - home.z);
  const metresAcross = 2 * distance * Math.tan((CAMERA.fov * Math.PI) / 360) * ASPECT;
  const namePx = (canvasWidth: number) => ((CITY_NAME_SIZE * SHEET_SCALE * canvasWidth) / metresAcross).toFixed(1);

  const seatLabel = $derived(`${table.inHand[0]!.toUpperCase()}${table.inHand.slice(1)}`);
</script>

<svelte:head>
  <title>{entry.title} — Season 0 /debug</title>
</svelte:head>

<svelte:window
  onkeydown={(event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (event.key === "z" || event.key === "Z") {
      table.undo();
    } else if (event.key === "Escape" && table.open) {
      table.closePassport();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const delta = event.key === "ArrowLeft" ? -1 : 1;
      if (table.open) {
        table.togglePassport(stepItem(SEATS, table.open, delta));
      } else {
        table.pickPawn(stepItem(SEATS, table.inHand, delta));
      }
    }
  }}
/>

<main {@attach feedback("RendererTrial", () => ({ ambient, moving, stats: table.stats, log: table.stage.log }))}>
  <header>
    <h1>{entry.title}</h1>
    <div class="crumb-row">
      <a class="crumb" href="/debug">/debug</a>
      <span class="sep" aria-hidden="true">/</span>
      <span class="group">{group.code} · {group.label}</span>
      <span class="status-badge" data-status={entry.status}>IN PROGRESS</span>
    </div>
  </header>

  <div class="frame" bind:clientWidth={width}>
    {#if palette && models && mapBase}
      <Desk {table} {palette} {models} {mapBase} {ambient} onambient={(next) => (moving = next)} />
    {/if}
  </div>

  <div class="readouts">
    <section>
      <h2>Try</h2>
      <ul class="try">
        <li>Click a city: the {seatLabel} agent hops there. Click a pawn to take that one in hand.</li>
        <li>Click any of the twelve month chits (JAN–DEC) to cross it off in grease pencil, or any Threat Level slot to hop the marker.</li>
        <li>Click any player's passport stack at their corner of the map: it is thrown open and the camera leans in. Click it again to put it away.</li>
        <li>Click the deck to draw a card to reading distance, the card to discard it, the empty deck to restack.</li>
        <li>Start a second move before the first lands. Nothing waits and nothing jumps.</li>
      </ul>
      <button type="button" disabled={!table.stage.canUndo} onclick={() => table.undo()}>Undo, played backwards <kbd>Z</kbd></button>
    </section>

    <section class="log">
      <h2>What just moved, written by the sequence itself</h2>
      {#each table.stage.log as item (item.id)}
        <ol>
          {#each item.lines as line, index (index)}
            <li class:title={index === 0}>{line}</li>
          {/each}
        </ol>
      {:else}
        <p class="quiet">Nothing yet. Every motion describes itself here as it starts.</p>
      {/each}
    </section>

    <section>
      <h2>Renderer</h2>
      <dl>
        <dt>Drawing</dt>
        <dd>{table.stats.fps === 0 ? "At rest, 0 frames a second" : `${table.stats.fps} frames a second`}</dd>
        <dt>Per frame</dt>
        <dd>{table.stats.calls} draw calls, {table.stats.triangles.toLocaleString()} triangles</dd>
        <dt>City names</dt>
        <dd>{namePx(width)} px tall here, {namePx(FULL_WIDTH)} px on a full {FULL_WIDTH} px table</dd>
        <dt>Smoke and steam</dt>
        <dd>{moving ? "Moving, at half the display rate" : "Still"}</dd>
      </dl>
      <div class="choice" role="group" aria-label="Smoke and steam">
        {#each ["auto", "on", "off"] as const as mode (mode)}
          <button type="button" aria-pressed={ambient === mode} onclick={() => (ambient = mode)}>{mode}</button>
        {/each}
      </div>
      <p class="quiet">Auto moves them only while this window is focused, visible, and not asking for reduced motion.</p>
    </section>
  </div>
</main>

<style>
  main {
    padding: var(--space-5) var(--space-6) var(--space-12);
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3) var(--space-4);
    margin-bottom: var(--space-3);
  }

  .crumb-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
  }

  .crumb {
    color: var(--ink-muted);
    text-decoration: none;
  }

  .crumb:hover {
    color: var(--signal-attention);
  }

  .sep {
    color: var(--border-strong);
  }

  .group {
    color: var(--ink-primary);
    letter-spacing: 0.04em;
  }

  .status-badge {
    padding: var(--space-0-5) var(--space-2);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--signal-warning);
    background: color-mix(in srgb, var(--signal-warning) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--signal-warning) 45%, transparent);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-display);
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .frame {
    aspect-ratio: 16 / 10;
    max-height: calc(100vh - 5rem);
    margin: 0 auto;
    background: var(--surface-desk-wood-grain);
  }

  .readouts {
    display: grid;
    grid-template-columns: minmax(0, 4fr) minmax(0, 6fr) minmax(0, 4fr);
    gap: var(--space-8);
    margin-top: var(--space-5);
  }

  h2 {
    margin-bottom: var(--space-2-5);
  }

  ul,
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .try li {
    padding: var(--space-1-5) 0;
    border-bottom: 1px solid var(--border-subtle);
    font-size: var(--font-size-body);
    line-height: 1.4;
  }

  button {
    margin-top: var(--space-3-5);
    padding: var(--space-2) var(--space-3-5);
    border: 1px solid var(--border-strong);
    background: var(--wash-subtle);
    font-size: var(--font-size-button);
    font-weight: 600;
    color: var(--ink-primary);
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  button:disabled {
    color: var(--ink-muted);
    cursor: default;
  }

  kbd {
    margin-left: var(--space-1-5);
    padding: 0 var(--space-1-5);
    border: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
  }

  .log ol {
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--border-subtle);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.5;
    color: var(--ink-muted);
  }

  .log ol:first-of-type {
    color: var(--ink-primary);
  }

  .log .title {
    font-weight: 700;
  }

  dl {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-1-5) var(--space-4);
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.35;
  }

  dt {
    color: var(--ink-muted);
  }

  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }

  .choice {
    display: flex;
    gap: var(--space-1-5);
  }

  .choice button {
    text-transform: capitalize;
  }

  .choice button[aria-pressed="true"] {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .quiet {
    margin: var(--space-2-5) 0 0;
    font-size: var(--font-size-body);
    line-height: 1.4;
    color: var(--ink-muted);
  }
</style>
