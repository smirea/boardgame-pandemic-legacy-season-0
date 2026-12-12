<script lang="ts">
  import type { FieldFilesProps } from "#lib/game/surfaces.ts";
  import DecisionSheet from "./DecisionSheet.svelte";
  import Folio from "./Folio.svelte";
  import { intelligence, personnel, reserve, pendingFile } from "./documents.ts";
  import { manual } from "./manual.ts";

  let { view, section, palette, onanswer, onclose }: FieldFilesProps = $props();
  const decision = $derived(section === "decision" ? pendingFile(view) : null);
  const identity = $derived(JSON.stringify([section, decision, view.viewer, view.campaign.readingsCount, !!onanswer]));
  let inspecting = $state("");
  const files = $derived(section === "decision" && inspecting === identity ? "intelligence" : section);
  const titles = { intelligence: "Intelligence", personnel: "Personnel", reserve: "Reserve", manual: "Field manual" };
  const leaves = $derived.by(() => {
    switch (files) {
      case "decision": return [];
      case "intelligence": return intelligence(view.campaign).reverse();
      case "personnel": return personnel(view.campaign).reverse();
      case "reserve": return reserve(view);
      case "manual": return manual(view.campaign);
    }
  });
</script>

<div class="desk">
  <div class="tabs">
    {#if decision && view.campaign.intelFile.length}
      <button type="button" onclick={() => inspecting = inspecting === identity ? "" : identity}>
        {files === "decision" ? "Open intelligence" : "Return to form"}
      </button>
    {/if}
    {#if onclose}<button type="button" onclick={onclose}>Close ×</button>{/if}
  </div>
  <div class="spread">
    {#key identity}
      {#if decision}
        <div class="form" hidden={files !== "decision"}>
          <DecisionSheet {decision} {palette} {onanswer} />
        </div>
      {:else if files === "decision"}
        <p>No decision pending</p>
      {/if}
      {#if files !== "decision"}
        <Folio title={titles[files]} {leaves} {palette} />
      {/if}
    {/key}
  </div>
</div>

<style>
  .desk {
    height: 100%; width: 100%; display: grid; container-type: size; grid-template-rows: auto minmax(0, 1fr);
    padding: var(--space-3) var(--space-6) var(--space-5); gap: var(--space-2); color: var(--ink-primary);
    font-size: var(--font-size-body); font-variant-numeric: tabular-nums;
  }
  .spread { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; }
  .form { width: 100%; }
  .tabs { display: flex; justify-content: end; gap: var(--space-2); }
  button { background: var(--surface-chrome); box-shadow: var(--shadow-slip); padding: var(--space-1) var(--space-3); cursor: pointer; }
  button:hover { color: var(--signal-attention); }
</style>
