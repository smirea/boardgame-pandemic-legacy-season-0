<script lang="ts">
  import { T } from "@threlte/core";
  import { useTexture } from "@threlte/extras";
  import kremlinUrl from "#lib/board/kremlin.svg?url";
  import { tag3D } from "../feedback3d.ts";
  import { SHEET_SCALE, sheetToDesk, tileOnSheet } from "../layout.ts";
  import { CRITICAL_AGENTS, KREMLIN, visibleAgents, visibleSupply, type SupplyGroup } from "../supplyShelf.ts";
  import type { PieceKit } from "./pieceKit.ts";
  import Miniature from "./Miniature.svelte";

  let { kit, groups, previous, progress }: {
    kit: PieceKit;
    groups: readonly SupplyGroup[];
    previous?: readonly SupplyGroup[];
    progress: number;
  } = $props();

  const engraving = useTexture(kremlinUrl);
  const paper = tileOnSheet({ x: KREMLIN.x, y: KREMLIN.y - 27 }, 180, 156);
  const priorAgents = $derived(previous?.find(group => group.item.miniature === "agent")?.slots);
</script>

{#each groups as { item, slots } (item.key)}
  {@const available = visibleSupply(item, previous).count}
  {@const agents = item.miniature === "agent"}
  {#if agents}
    {@const critical = available <= CRITICAL_AGENTS}
    {#await engraving then map}
      <T.Group position={[paper.x, paper.y, paper.z]} rotation={[paper.rx, 0, paper.rz]}>
        <T.Mesh rotation.x={-Math.PI / 2} receiveShadow raycast={() => {}}>
          <T.PlaneGeometry args={[180 * SHEET_SCALE, 156 * SHEET_SCALE]} />
          <T.MeshStandardMaterial {map} color={critical ? kit.palette.stamp : kit.palette.margin}
            transparent opacity={critical ? 0.98 : 0.64} depthWrite={false} roughness={0.94} />
        </T.Mesh>
      </T.Group>
    {/await}
  {/if}
  {#each (agents ? visibleAgents(slots, priorAgents, progress) : slots) as slot, index (index)}
    {@const spot = sheetToDesk(slot)}
    <T.Group position={[spot.x, spot.y + slot.lift, spot.z]} rotation={[slot.rx, slot.ry, slot.rz]} scale={slot.size}
      userData={tag3D(item.label, "src/lib/scene/parts/SupplyShelf.svelte", () => ({ index, available }))}>
      <Miniature {kit} id={item.miniature} ghost={index >= available} />
    </T.Group>
  {/each}
{/each}
