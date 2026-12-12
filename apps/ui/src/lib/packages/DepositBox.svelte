<script lang="ts">
  import type { BoxId } from "@repo/game";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paintSafeDepositBox, type BoxSlotState } from "./packageData.ts";

  let { id, palette, state }: { id: BoxId; palette: Palette; state: BoxSlotState } = $props();

  function paint(node: HTMLElement) {
    node.replaceChildren(paintSafeDepositBox(palette, id, state));
  }
</script>

<span aria-hidden="true" {@attach paint}></span>

<style>
  span, span :global(canvas) { display: block; width: 100%; aspect-ratio: 160 / 114; }
  span { box-shadow: var(--shadow-slip); }
</style>
