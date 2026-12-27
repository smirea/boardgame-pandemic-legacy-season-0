<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { SupplyItem } from "#lib/cards/tally.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import cell from "./art/props/tray-cell.webp";

  let { items, palette, disabled = false, onclick }: {
    items: readonly SupplyItem[];
    palette: Palette;
    disabled?: boolean;
    onclick: () => void;
  } = $props();
</script>

<div class="tray" style:--cell={`url(${cell})`} role="group" aria-label="Supply tray" data-ping="hud:supplies" data-ping-group="supplies"
  {@attach feedback("SupplyTray", () => Object.fromEntries(items.map(item => [item.key, item.count])))}>
  {#each items as item (item.key)}
    <InspectSlip {palette} headline={item.label} subtle placement="top" align="right" {disabled}>
      {#snippet trigger()}
        <button type="button" class={{ warn: item.warn }} data-ping={`supply:${item.key}`} data-ping-group="supplies" data-ping-fallback="hud:supplies"
          aria-label={`${item.label} · ${item.count} in reserve`} {onclick}>
          <InlineSymbol id={item.icon} size="lg" />
          {#key item.count}<b data-ink>{item.count}</b>{/key}
        </button>
      {/snippet}
      {item.count} in reserve
    </InspectSlip>
  {/each}
</div>

<style>
  .tray { display: flex; justify-content: center; filter: drop-shadow(0 0.2rem 0.25rem color-mix(in srgb, var(--ink-paper) 55%, transparent)); }
  .tray :global(.inspect-anchor) { flex: 0 1 2.875rem; min-width: 0; }
  button {
    display: grid; place-content: center; justify-items: center; gap: var(--space-0-5);
    width: 100%; height: 3.25rem; padding: 0; cursor: pointer; color: var(--surface-manila);
    background: var(--cell) center / 100% 100%;
  }
  button:hover { filter: brightness(1.25); }
  b { font-family: var(--font-display); font-size: var(--font-size-body); line-height: 1; font-variant-numeric: tabular-nums; }
  @container campaign (width < 84rem) or (height < 49rem) {
    button { height: 2.75rem; }
  }
  .warn b { padding-inline: var(--space-1); background: var(--ink-stamp-soviet); }
</style>
