<script lang="ts">
  import { T, useThrelte } from "@threlte/core";
  import { onDestroy, untrack } from "svelte";
  import { Euler, Matrix4, PlaneGeometry, Quaternion, SRGBColorSpace, TextureLoader, Vector3, type Texture } from "three";
  import kremlinUrl from "#lib/board/kremlin.svg?url";
  import { projectWorldPoints } from "../feedback3d.ts";
  import { SHEET_SCALE, sheetToDesk, tileOnSheet } from "../layout.ts";
  import { CRITICAL_AGENTS, inTray, KREMLIN, visibleAgents, visibleSupply, type SupplyGroup } from "../supplyShelf.ts";
  import type { Table } from "../table.svelte.ts";
  import type { PieceKit } from "./pieceKit.ts";
  import { boxCornersWorld, PieceInstanceRenderer, type PieceInstanceItem } from "./pieceInstances.ts";

  let { kit, groups, previous, progress, table }: {
    kit: PieceKit;
    groups: readonly SupplyGroup[];
    previous?: readonly SupplyGroup[];
    progress: number;
    table?: Table;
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

  const kremlinGeo = new PlaneGeometry(180 * SHEET_SCALE, 156 * SHEET_SCALE);
  const shelfBatch = new PieceInstanceRenderer(untrack(() => kit), "SupplyShelfInstanced");

  onDestroy(() => {
    destroyed = true;
    loadedEngraving.dispose();
    kremlinGeo.dispose();
    shelfBatch.dispose();
  });

  const paper = tileOnSheet({ x: KREMLIN.x, y: KREMLIN.y - 27 }, 180, 156);
  const priorAgents = $derived(previous?.find(group => group.item.miniature === "agent")?.slots);

  const standing = $derived(groups.filter(group => !inTray(group.item)));
  const agentGroup = $derived(groups.find(g => g.item.miniature === "agent"));
  const agentAvailable = $derived(agentGroup ? visibleSupply(agentGroup.item, previous).count : 0);
  const criticalAgents = $derived(agentAvailable <= CRITICAL_AGENTS);

  $effect(() => {
    const items: PieceInstanceItem[] = [];
    for (const { item, slots } of standing) {
      const available = visibleSupply(item, previous).count;
      const isAgents = item.miniature === "agent";
      const list = isAgents ? visibleAgents(slots, priorAgents, progress) : slots;
      for (let index = 0; index < list.length; index++) {
        const slot = list[index]!;
        const spot = sheetToDesk(slot);
        items.push({
          id: item.miniature,
          ghost: !isAgents && index >= available,
          x: spot.x,
          y: spot.y + slot.lift,
          z: spot.z,
          rx: slot.rx,
          ry: slot.ry,
          rz: slot.rz,
          scale: slot.size,
        });
      }
    }
    shelfBatch.sync(items);
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  });

  // Project instanced shelf miniatures for Feedback Engine strictly at capture time.
  $effect(() => {
    const activeTable = table;
    if (!activeTable) return;
    const collector: Parameters<typeof activeTable.feedbackCollectors.add>[0] = (activeCamera, width, height, targets) => {
      const mat = new Matrix4();
      const pos = new Vector3();
      const euler = new Euler();
      const quat = new Quaternion();
      const scl = new Vector3();
      for (const { item, slots } of standing) {
        const available = visibleSupply(item, previous).count;
        const isAgents = item.miniature === "agent";
        const list = isAgents ? visibleAgents(slots, priorAgents, progress) : slots;
        const b = kit.boundsFor(item.miniature);
        for (let index = 0; index < list.length; index++) {
          const slot = list[index]!;
          const spot = sheetToDesk(slot);
          pos.set(spot.x, spot.y + slot.lift, spot.z);
          euler.set(slot.rx, slot.ry, slot.rz, "XYZ");
          quat.setFromEuler(euler);
          scl.setScalar(slot.size);
          mat.compose(pos, quat, scl);
          const rect = projectWorldPoints(
            boxCornersWorld(b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z, mat),
            activeCamera,
            width,
            height,
          );
          if (!rect) continue;
          targets.push({
            name: item.label,
            source: "src/lib/scene/parts/SupplyShelf.svelte",
            ...rect,
            data: { index, available },
          });
        }
      }
    };
    activeTable.feedbackCollectors.add(collector);
    return () => { activeTable.feedbackCollectors.delete(collector); };
  });
</script>

{#if agentGroup && engraving}
  <T.Group position={[paper.x, paper.y, paper.z]} rotation={[paper.rx, 0, paper.rz]}>
    <T.Mesh rotation.x={-Math.PI / 2} receiveShadow raycast={() => {}}>
      <T is={kremlinGeo} dispose={false} />
      <T.MeshStandardMaterial map={engraving} color={criticalAgents ? kit.palette.stamp : kit.palette.margin}
        transparent opacity={criticalAgents ? 0.98 : 0.64} depthWrite={false} roughness={0.94} />
    </T.Mesh>
  </T.Group>
{/if}
<T is={shelfBatch.group} dispose={false} />
