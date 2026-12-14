<script lang="ts">
  import { T } from "@threlte/core";
  import { tag3D } from "../feedback3d.ts";
  import { sheetToDesk } from "../layout.ts";
  import { visibleSupply, type SupplyGroup } from "../supplyShelf.ts";
  import type { PieceKit } from "./pieceKit.ts";
  import Miniature from "./Miniature.svelte";

  let { kit, groups, previous }: {
    kit: PieceKit;
    groups: readonly SupplyGroup[];
    previous?: readonly SupplyGroup[];
  } = $props();
</script>

{#each groups as { item, slots } (item.key)}
  {@const available = visibleSupply(item, previous).count}
  {#each (item.miniature === "agent" ? slots.slice(0, available) : slots) as slot, index (index)}
    {@const spot = sheetToDesk(slot)}
    <T.Group position={[spot.x, spot.y + slot.lift, spot.z]} rotation={[slot.rx, slot.ry, slot.rz]} scale={slot.size}
      userData={tag3D(item.label, "src/lib/scene/parts/SupplyShelf.svelte", () => ({ index, available }))}>
      <Miniature {kit} id={item.miniature} ghost={index >= available} />
    </T.Group>
  {/each}
{/each}
