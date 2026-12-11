<script lang="ts">
  import { T } from "@threlte/core";
  import type { Texture } from "three";
  import { SHEET_H, SHEET_W } from "#lib/board/mapData.ts";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { tag3D } from "../feedback3d.ts";
  import { MAP_YAW, SHEET_SCALE, THREAT_RATES, THREAT_TRACK, threatSlotCenter, tileOnSheet } from "../layout.ts";
  import type { Palette } from "../palette.ts";
  import { rad } from "../three.ts";

  type Props = {
    discs: readonly Texture[];
    marker: Channels;
    palette: Palette;
    onselect: (index: number) => void;
    onhot: (hot: boolean) => void;
  };
  let { discs, marker, palette, onselect, onhot }: Props = $props();

  const radius = THREAT_TRACK.radius * SHEET_SCALE;
  const thickness = THREAT_TRACK.thickness;
  const flat = -Math.PI / 2;

  const slots = THREAT_RATES.map((rate, index) => {
    const center = threatSlotCenter(index);
    const pose = tileOnSheet(center, THREAT_TRACK.radius * 2, THREAT_TRACK.radius * 2);
    return {
      index,
      rate,
      localX: (center.x - SHEET_W / 2) * SHEET_SCALE,
      localZ: (center.y - SHEET_H / 2) * SHEET_SCALE,
      y: pose.y,
      rx: pose.rx,
      rz: pose.rz,
    };
  });

  // Short bar segments linking each adjacent disc pair, following local paper folds.
  const railAnchors = slots.map((slot) => ({ x: slot.localX, y: slot.y + thickness * 0.45, z: slot.localZ }));
  const rails = railAnchors.slice(0, -1).map((from, index) => {
    const to = railAnchors[index + 1]!;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    return {
      index,
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
      z: (from.z + to.z) / 2,
      length,
      rz: Math.atan2(dy, dx),
    };
  });
</script>

<T.Group userData={tag3D("ThreatTrack", "src/lib/scene/parts/ThreatTrack.svelte:56")}>
  <T.Group rotation.y={rad(MAP_YAW)}>
    {#each rails as rail (rail.index)}
      <T.Mesh position={[rail.x, rail.y, rail.z]} rotation.z={rail.rz} castShadow>
        <T.BoxGeometry args={[rail.length, 0.0011, 0.0028]} />
        <T.MeshStandardMaterial color={palette.ink} roughness={0.55} />
      </T.Mesh>
    {/each}

    {#each slots as slot (slot.index)}
      <T.Group
        position={[slot.localX, slot.y, slot.localZ]}
        rotation.x={slot.rx}
        rotation.z={slot.rz}
        userData={tag3D(`ThreatSlot · ${slot.index + 1}`, "src/lib/scene/parts/ThreatTrack.svelte:65", () => ({
          slot: slot.index + 1,
          rate: slot.rate,
        }))}
        onclick={(event) => {
          event.stopPropagation();
          onselect(slot.index);
        }}
        onpointerenter={() => onhot(true)}
        onpointerleave={() => onhot(false)}
      >
        <T.Mesh position.y={thickness / 2} castShadow receiveShadow>
          <T.CylinderGeometry args={[radius, radius * 1.03, thickness, 32]} />
          <T.MeshStandardMaterial color={palette.margin} roughness={0.8} />
        </T.Mesh>
        <T.Mesh position.y={thickness + 0.00015} rotation.x={flat} receiveShadow>
          <T.CircleGeometry args={[radius, 32]} />
          <T.MeshStandardMaterial map={discs[slot.index]} roughness={0.8} />
        </T.Mesh>
      </T.Group>
    {/each}
  </T.Group>

  <!-- Physical 3D brass-and-enamel collar framing the active Threat Level rate without obscuring the numeral. -->
  <T.Group
    position={[marker.x!, marker.y! + thickness, marker.z!]}
    userData={tag3D("ThreatMarker", "src/lib/scene/parts/ThreatTrack.svelte:94")}
  >
    <T.Group rotation.y={rad(MAP_YAW)}>
      <T.Group rotation.x={marker.rx!} rotation.z={marker.rz!}>
        <T.Mesh position.y={0.0014} rotation.x={Math.PI / 2} castShadow>
          <T.TorusGeometry args={[radius * 1.06, 0.0026, 16, 36]} />
          <T.MeshStandardMaterial color={palette.ink} roughness={0.42} metalness={0.2} />
        </T.Mesh>
        <T.Mesh position.y={0.0034} rotation.x={Math.PI / 2} castShadow>
          <T.TorusGeometry args={[radius * 1.04, 0.0016, 16, 36]} />
          <T.MeshStandardMaterial color={palette.attention} roughness={0.32} metalness={0.35} />
        </T.Mesh>
      </T.Group>
    </T.Group>
  </T.Group>
</T.Group>
