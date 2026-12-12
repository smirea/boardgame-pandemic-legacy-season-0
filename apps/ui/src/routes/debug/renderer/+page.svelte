<script lang="ts">
  import { onMount } from "svelte";
  import { isEditableTarget, stepItem } from "#lib/debug/keys.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import { loadDeskAssets } from "#lib/scene/deskAssets.svelte.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import { Table } from "#lib/scene/table.svelte.ts";

  const table = new Table();
  const assets = loadDeskAssets();
  let ambient = $state<"auto" | "on" | "off">("auto");

  onMount(() => {
    const host = window as typeof window & { __desk?: Table };
    host.__desk = table;
    return () => { delete host.__desk; };
  });

  function keydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) return;
    if (event.key.toLowerCase() === "z") table.undo();
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      table.pickPawn(stepItem(SEATS, table.inHand, event.key === "ArrowLeft" ? -1 : 1));
    }
  }
</script>

<svelte:window onkeydown={keydown} />

<main>
  {#await assets}
    <p>Loading table…</p>
  {:then { palette, models, mapBase }}
    <Desk {table} {palette} {models} {mapBase} {ambient} />
  {/await}
  <footer>
    <span>Move</span>
    {#each SEATS as seat (seat)}
      <button type="button" aria-pressed={table.inHand === seat} onclick={() => table.pickPawn(seat)}>{seat}</button>
    {/each}
    <button type="button" onclick={() => table.clickDeck()}>{table.deck.length ? `Draw · ${table.deck.length}` : "Restack"}</button>
    <button type="button" disabled={!table.stage.canUndo} onclick={() => table.undo()}>Undo (Z)</button>
    <output>{table.stats.fps} fps · {table.stats.calls} calls</output>
    <label>Smoke &amp; steam
      <select bind:value={ambient}>
        {#each ["auto", "on", "off"] as mode (mode)}<option value={mode}>{mode}</option>{/each}
      </select>
    </label>
  </footer>
</main>

<style>
  main { height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) auto; }
  p { place-self: center; }
  footer { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-4); }
  output { margin-left: auto; font-variant-numeric: tabular-nums; color: var(--ink-muted); }
  button, select {
    padding: var(--space-1) var(--space-3);
    background: var(--surface-chrome);
    cursor: pointer;
    text-transform: capitalize;
  }
  button[aria-pressed="true"], button:hover:enabled { color: var(--signal-attention); }
  button:disabled { opacity: 0.45; cursor: default; }
</style>
