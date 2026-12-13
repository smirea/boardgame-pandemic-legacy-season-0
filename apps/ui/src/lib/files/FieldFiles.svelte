<script lang="ts">
  import { tick } from "svelte";
  import type { FieldFilesProps } from "#lib/game/surfaces.ts";
  import { stockOf, type Stock } from "#lib/scene/cardMoves.ts";
  import DecisionSheet from "./DecisionSheet.svelte";
  import Folio from "./Folio.svelte";
  import { discarded, operations, intelligence, personnel, reserve, pendingFile } from "./documents.ts";
  import { manual } from "./manual.ts";

  let { view, section, stock, palette, solo, ballot, proposals, onnavigate, onanswer, onclose }: FieldFilesProps & { stock?: Stock } = $props();
  const decision = $derived(section === "decision" ? pendingFile(view) : null);
  const identity = $derived(JSON.stringify([section, decision, section === "decision" ? view.viewer : !!view.viewerSeat, !!onanswer]));
  let desk: HTMLDivElement;
  $effect.pre(() => {
    void identity;
    const origin = document.activeElement;
    if (section === "decision" || !origin || !desk?.querySelector("[data-file-content]")?.contains(origin)) return;
    void tick().then(() => {
      if (origin.isConnected || document.activeElement !== document.body || !desk?.isConnected) return;
      const target = desk.querySelector<HTMLElement>('input[type="search"]') ?? desk.querySelector<HTMLElement>('button[aria-pressed="true"]');
      target?.focus({ preventScroll: true });
    });
  });
  const answers = $derived.by(() => {
    if (decision?.t !== "psych-questions") return [];
    const first = Math.min(...decision.questions.map(q => q.number));
    const personnelFile = view.campaign.personnelFile.filter(({ text }) => text.split("\n").every(line => {
      const question = /^Q(\d+): .+ -> .+$/.exec(line);
      return question && Number(question[1]) < first;
    }));
    return personnel({ ...view.campaign, personnelFile }).reverse();
  });
  let inspecting = $state<"intelligence" | "personnel">();
  $effect.pre(() => {
    void identity;
    inspecting = undefined;
  });
  const files = $derived(inspecting ?? section);

  async function inspect(folder: "intelligence" | "personnel") {
    inspecting = folder;
    await tick();
    desk?.querySelector<HTMLElement>(".tabs [data-vote-return]")?.focus({ preventScroll: true });
  }

  async function returnToForm() {
    inspecting = undefined;
    await tick();
    const form = desk?.querySelector(".form");
    const target = form?.querySelector<HTMLElement>("input:checked:enabled, button[aria-pressed=true]:enabled")
      ?? form?.querySelector<HTMLElement>("[data-briefing-step]:enabled")
      ?? form?.querySelector<HTMLElement>("[data-vote-return]");
    target?.focus({ preventScroll: true });
  }
  const titles = {
    operations: "Operations", intelligence: "Intelligence", personnel: "Personnel", reserve: "Reserve", manual: "Field manual",
    player: "Player discard", threat: "Threat discard", end: "Game end area",
  };
  const library = ["intelligence", "personnel", "reserve", "manual"] as const;
  const piles = ["player", "threat", "end"] as const;
  const issued = $derived(operations(view));
  const sections = $derived([...library, ...(issued.length ? ["operations" as const] : []), ...(view.game ? piles : [])]);
  $effect(() => {
    if (section !== "decision" && !sections.some(id => id === section)) onclose?.();
  });
  const leaves = $derived.by(() => {
    switch (files) {
      case "decision": return [];
      case "player": case "threat": case "end": return discarded(stock ?? stockOf(view.game), files);
      case "intelligence": return intelligence(view.campaign).reverse();
      case "personnel": return decision ? answers : personnel(view.campaign).reverse();
      case "reserve": return reserve(view, stock?.infections);
      case "operations": return issued;
      case "manual": return manual(view);
    }
  });
</script>

<div class="desk" bind:this={desk}>
  <div class="tabs" class:shared={!!decision && !solo}>
    {#if onnavigate}
      <nav aria-label="Field files">
        {#each sections as id (id)}
          <button type="button" data-ping={`file-tab:${id}`} aria-pressed={section === id} onclick={() => onnavigate?.(id)}>{titles[id]}</button>
        {/each}
      </nav>
    {/if}
    {#if inspecting}
      <button type="button" data-vote-return onclick={returnToForm}>Return to form</button>
    {:else if decision}
      <div class="references">
        {#if view.campaign.intelFile.length}
          <button type="button" onclick={() => inspect("intelligence")}>Open intelligence</button>
        {/if}
        {#if answers.length}
          <button type="button" onclick={() => inspect("personnel")}>Open personnel</button>
        {/if}
      </div>
    {/if}
    {#if onclose}<button type="button" onclick={onclose}>Close ×</button>{/if}
  </div>
  <div class="spread" data-file-content>
    {#key identity}
      {#if decision}
        <div class="form" data-present hidden={files !== "decision"}>
          <DecisionSheet {decision} {palette} {solo} {ballot} {proposals} {onanswer} />
        </div>
      {:else if files === "decision"}
        <p>No decision pending</p>
      {/if}
      {#if files !== "decision"}
        <Folio title={titles[files]} section={files} {leaves} {palette} />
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
  .tabs.shared { padding-left: var(--space-10); }
  .tabs { display: flex; justify-content: space-between; gap: var(--space-2); }
  nav, .references { display: flex; gap: var(--space-2); }
  nav button[aria-pressed="true"] { background: var(--surface-manila); color: var(--ink-paper); }
  button { background: var(--surface-chrome); box-shadow: var(--shadow-slip); padding: var(--space-1) var(--space-3); cursor: pointer; }
  button:hover { color: var(--signal-attention); }
</style>
