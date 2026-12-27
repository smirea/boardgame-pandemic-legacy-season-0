<script lang="ts" module>
  import type { Card } from "#lib/cards/catalog.ts";

  export type CardOption = {
    card: Card;
    ping: string;
    label: string;
    group?: string;
    selected: boolean;
    reason?: string;
    pick: () => void;
  };
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import PlayingCard from "#lib/cards/PlayingCard.svelte";
  import type { CardStock } from "#lib/cards/print.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";

  let { stock, options, prompt, passive = false }: {
    stock: CardStock;
    options: CardOption[];
    prompt: string;
    passive?: boolean;
  } = $props();
  let spread: HTMLDivElement;
  onMount(() => {
    if (!passive) spread.querySelector<HTMLButtonElement>('button[aria-disabled="false"]')?.focus({ preventScroll: true });
  });
  const groups = $derived(Map.groupBy(options, option => option.group));
</script>

<div data-card-pick data-ping-fallback="hud:orders" {@attach feedback("CardPick", () => ({ prompt, count: options.length }))}>
  <strong aria-live="polite">{prompt} · {options.filter(option => option.selected).length} selected</strong>
  <div bind:this={spread} class={['spread', { grouped: groups.size > 1 }]}>
    {#each groups as [group, cards] (group)}
      <div class="row" role="group" aria-label={group ?? prompt}>
        {#if group}<b>{group}</b>{/if}
        {#each cards as option (option.ping)}
          <InspectSlip palette={stock.palette} headline={option.label} disabled={!option.reason} tone="refusal" subtle>
            {#snippet trigger()}
              <button type="button" data-ping={option.ping} aria-label={option.label} aria-pressed={option.selected}
                aria-disabled={!!option.reason || passive} onclick={() => { if (!option.reason && !passive) option.pick(); }}>
                <PlayingCard {stock} card={option.card} thumbnail />
                <span>{option.label}</span>
                {#if option.selected}
                  <b data-response>✓</b>
                  <Beacon shape="box" preset="selected" />
                {:else if !option.reason && !passive}<Beacon shape="box" preset="nextAction" />{/if}
              </button>
            {/snippet}
            {option.reason}
          </InspectSlip>
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  [data-card-pick] { min-width: 0; width: 100%; font-variant-numeric: tabular-nums; }
  .spread { max-height: 46vh; overflow: auto; padding: var(--space-3); } /* lint-design:allow-scroll */
  .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-3); }
  .grouped { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(25rem, 100%), 1fr)); gap: var(--space-4); }
  .grouped .row { align-content: start; }
  .grouped .row > b { width: 100%; text-align: center; }
  .grouped button { width: 5.25rem; }
  .row > b { width: 7rem; overflow-wrap: anywhere; }
  button {
    position: relative; width: 6rem; cursor: pointer; display: grid; gap: var(--space-1);
    font-size: var(--font-size-label); line-height: 1.1; transition: transform var(--duration-fast);
  }
  button[aria-pressed="true"] { transform: translateY(-0.4rem); }
  @media (hover: hover) {
    button:hover { transform: translateY(-0.4rem); }
  }
  @container campaign (width < 84rem) or (height < 49rem) {
    [data-card-pick] {
      grid-column: 1; grid-row: 1 / -1; display: grid; grid-template-rows: auto minmax(0, 1fr);
    }
    .row { gap: var(--space-4); }
    .spread { max-height: none; overscroll-behavior: contain; }
  }
  button[aria-disabled="true"] { opacity: 0.55; cursor: default; }
  button b { position: absolute; right: 0; top: 0; padding: var(--space-1) var(--space-2); background: var(--signal-attention); color: var(--ink-paper); }
</style>
