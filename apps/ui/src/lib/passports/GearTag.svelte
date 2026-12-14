<script lang="ts">
  import { awardById, pack, unlockedBy, type Booklet, type Wardrobe } from "@repo/game";
  import { anchoredTopLayer, claimTopLayer, releaseTopLayer } from "@stefan.inc/boardgame-engine/browser";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { assignmentLabel, type Choice } from "./cabinet.ts";

  let { id, anchor, item, wardrobe, workbench, wearerName, fresh, ondismiss }: {
    id: string;
    anchor: HTMLButtonElement;
    item: Choice;
    wardrobe: Wardrobe;
    workbench: boolean;
    wearerName: (owner: Booklet) => string;
    fresh: boolean;
    ondismiss: () => void;
  } = $props();
  const award = $derived(awardById.get(item.value));
  const source = $derived(award && unlockedBy(wardrobe, award));

  function ownHint(node: HTMLElement) {
    const dismiss = ondismiss;
    claimTopLayer(dismiss, node);
    return () => releaseTopLayer(dismiss);
  }
</script>

<aside {id} class="tag" data-response role="tooltip" {@attach ownHint}
  {@attach anchoredTopLayer(() => anchor, { align: "left", placement: "top" })}>
  <strong>{item.label}</strong>
  {#if fresh}<b class="new">New</b>{/if}
  {#if award}
    <p>
      {#if source}
        {source.books.map(wearerName).join(" & ")} · <span class="date">{pack.monthNames[source.date.month]} 1962{source.date.attempt === 2 ? " (retry)" : ""}</span>
      {:else}
        <span class="book">Locked · <InlineSymbol id={award.affiliation} /> {award.color} {award.affiliation}</span>
      {/if}
    </p>
    <p>{award.region === "world" ? "Full passport" : `All ${award.cities.length} ${pack.regionNames[award.region]} stamps`}</p>
  {:else if workbench && (item.gear || item.slot === "wardrobe")}
    <p>Starting collection</p>
  {/if}
  {#if item.wearer}<p>{assignmentLabel(item)} {wearerName(item.wearer)}</p>{/if}
</aside>

<style>
  .tag {
    position: fixed;
    inset: auto;
    margin: 0;
    width: max-content;
    max-width: 20rem;
    padding: var(--space-2) var(--space-3);
    pointer-events: none;
    z-index: var(--z-tooltip);
    background: var(--surface-sticker) var(--paper);
    background-blend-mode: multiply;
    color: var(--ink-paper);
    border: 1px solid var(--border-paper);
    border-radius: 0.18rem;
    box-shadow: var(--shadow-lifted);
    line-height: 1.16;
    overflow-wrap: anywhere;
  }
  .tag strong { font-size: var(--font-size-sheet-title); color: var(--surface-passport-allied); font-style: italic; }
  .tag p { font-family: var(--font-ui); font-weight: 500; font-size: var(--font-size-body); margin-top: var(--space-0-5); }
  .book { text-transform: capitalize; }
  .date { white-space: nowrap; }
  .new {
    margin-left: var(--space-1);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    color: var(--ink-stamp-soviet);
  }
</style>
