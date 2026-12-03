<script lang="ts" module>
  import { LatheGeometry, Vector2 } from "three";

  const profile: [number, number][] = [
    [0, 0],
    [0.0115, 0],
    [0.0122, 0.003],
    [0.0108, 0.007],
    [0.0062, 0.016],
    [0.0042, 0.03],
    [0.0064, 0.036],
    [0.0036, 0.0385],
  ];
  const HEAD = { y: 0.0475, radius: 0.0098 };
  for (let step = 0; step <= 10; step++) {
    const angle = -1.05 + (step / 10) * (Math.PI / 2 + 1.05);
    profile.push([Math.cos(angle) * HEAD.radius, HEAD.y + Math.sin(angle) * HEAD.radius]);
  }
  const geometry = new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    40,
  );
</script>

<script lang="ts">
  import { T } from "@threlte/core";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { rad } from "../three.ts";

  type Props = { pose: Channels; color: string; felt: string; onpick: () => void; onhot: (hot: boolean) => void };
  let { pose, color, felt, onpick, onhot }: Props = $props();

  // Sized so four agents stand inside one city tile, as on a real board, and a little taller than true so they still stand out.
  const SIZE = { across: 0.48, up: 0.56 };
  const FELT = { radius: 0.0132, height: 0.0016 };
</script>

<T.Group
  position={[pose.x!, pose.y!, pose.z!]}
  rotation={[rad(pose.rx!), 0, rad(pose.rz!)]}
  scale={[SIZE.across, SIZE.up, SIZE.across]}
  onclick={(event) => {
    event.stopPropagation();
    onpick();
  }}
  onpointerenter={() => onhot(true)}
  onpointerleave={() => onhot(false)}
>
  <!-- A dark felt foot, so a pale pawn still has an edge against pale paper. -->
  <T.Mesh position.y={FELT.height / 2} castShadow>
    <T.CylinderGeometry args={[FELT.radius, FELT.radius, FELT.height, 40]} />
    <T.MeshStandardMaterial color={felt} roughness={1} />
  </T.Mesh>
  <T.Mesh position.y={FELT.height} castShadow>
    <T is={geometry} dispose={false} />
    <T.MeshStandardMaterial {color} roughness={0.3} />
  </T.Mesh>
</T.Group>
