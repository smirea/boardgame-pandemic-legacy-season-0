<script lang="ts">
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy } from "svelte";
  import { SRGBColorSpace, TextureLoader, type Texture } from "three";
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

  const { renderer, invalidate } = useThrelte();
  let engraving = $state.raw<Texture | null>(null);
  let destroyed = false;
  const loadedEngraving = new TextureLoader().load(kremlinUrl, (texture) => {
    if (destroyed) {
      texture.dispose();
      return;
    }
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.needsUpdate = true;
    engraving = texture;
    invalidate();
  });
  onDestroy(() => {
    destroyed = true;
    loadedEngraving.dispose();
  });

  const paper = tileOnSheet({ x: KREMLIN.x, y: KREMLIN.y - 27 }, 180, 156);
  const priorAgents = $derived(previous?.find(group => group.item.miniature === "agent")?.slots);
</script>

{#each groups as { item, slots } (item.key)}
  {@const available = visibleSupply(item, previous).count}
  {@const agents = item.miniature === "agent"}
  {#if agents && engraving}
    {@const critical = available <= CRITICAL_AGENTS}
    <T.Group position={[paper.x, paper.y, paper.z]} rotation={[paper.rx, 0, paper.rz]}>
      <T.Mesh rotation.x={-Math.PI / 2} receiveShadow raycast={() => {}}>
        <T.PlaneGeometry args={[180 * SHEET_SCALE, 156 * SHEET_SCALE]} />
        <T.MeshStandardMaterial map={engraving} color={critical ? kit.palette.stamp : kit.palette.margin}
          transparent opacity={critical ? 0.98 : 0.64} depthWrite={false} roughness={0.94} />
      </T.Mesh>
    </T.Group>
  {/if}
  {#each (agents ? visibleAgents(slots, priorAgents, progress) : slots) as slot, index (index)}
    {@const spot = sheetToDesk(slot)}
    <T.Group position={[spot.x, spot.y + slot.lift, spot.z]} rotation={[slot.rx, slot.ry, slot.rz]} scale={slot.size}
      userData={tag3D(item.label, "src/lib/scene/parts/SupplyShelf.svelte", () => ({ index, available }))}>
      <Miniature {kit} id={item.miniature} ghost={!agents && index >= available} />
    </T.Group>
  {/each}
{/each}
