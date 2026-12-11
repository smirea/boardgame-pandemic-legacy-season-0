<script lang="ts">
  import { T } from "@threlte/core";
  import type { Texture } from "three";
  import type { Channels } from "#lib/motion/sequence.ts";
  import { tag3D } from "../feedback3d.ts";
  import { PASSPORT } from "../layout.ts";
  import { rad } from "../three.ts";

  type Props = {
    pose: Channels;
    leather: string;
    paper: string;
    cover: Texture;
    /** Height of the cover's pressing, so the lamp catches the embossed name. */
    relief: Texture;
    bearer: Texture;
    identity: Texture;
    seat?: string;
    owner?: string;
    affiliation?: string;
    stackIndex?: number;
    stackTotal?: number;
    onopen: () => void;
    onhot: (hot: boolean) => void;
  };
  let {
    pose,
    leather,
    paper,
    cover,
    relief,
    bearer,
    identity,
    seat,
    owner,
    affiliation,
    stackIndex = 0,
    stackTotal = 1,
    onopen,
    onhot,
  }: Props = $props();

  const { width, height } = PASSPORT;
  const BOARD = 0.0012;
  const PAGES = 0.0026;
  const HINGE = BOARD + PAGES + BOARD / 2;
  // A little past flat, so the far edge of the open cover reaches the desk instead of hovering at hinge height.
  const FLAT = Math.PI + Math.asin(HINGE / width);
  const flat = -Math.PI / 2;

  // The sequence overshoots when the cover lands. A cover cannot pass through a desk, so the overshoot bounces back up.
  const swing = $derived((pose.open! > 1 ? 2 - pose.open! : pose.open!) * FLAT);
</script>

<T.Group
  position={[pose.x!, pose.y!, pose.z!]}
  rotation.y={rad(pose.ry!)}
  userData={tag3D(
    owner
      ? stackTotal > 1 && affiliation
        ? `Passport · ${owner} (${affiliation[0]!.toUpperCase()}${affiliation.slice(1)})`
        : `Passport · ${owner}`
      : "Passport",
    "src/lib/scene/parts/Passport.svelte:38",
    () => ({
      seat,
      owner,
      affiliation,
      stackIndex,
      stackTotal,
      open: (pose.open ?? 0) > 0.1,
    }),
  )}
  onclick={(event) => {
    event.stopPropagation();
    onopen();
  }}
  onpointerenter={() => onhot(true)}
  onpointerleave={() => onhot(false)}
>
  <T.Mesh position={[width / 2, BOARD / 2, 0]} castShadow receiveShadow>
    <T.BoxGeometry args={[width, BOARD, height]} />
    <T.MeshStandardMaterial color={leather} roughness={0.62} />
  </T.Mesh>
  <T.Mesh position={[width / 2 - 0.001, BOARD + PAGES / 2, 0]}>
    <T.BoxGeometry args={[width - 0.004, PAGES, height - 0.006]} />
    <T.MeshStandardMaterial color={paper} roughness={0.95} />
  </T.Mesh>
  <T.Mesh position={[width / 2 - 0.001, BOARD + PAGES + 0.0002, 0]} rotation.x={flat} receiveShadow>
    <T.PlaneGeometry args={[width - 0.004, height - 0.006]} />
    <T.MeshStandardMaterial map={identity} roughness={0.92} />
  </T.Mesh>

  <T.Group position={[0, HINGE, 0]} rotation.z={swing}>
    <T.Mesh position={[width / 2, 0, 0]} castShadow>
      <T.BoxGeometry args={[width, BOARD, height]} />
      <T.MeshStandardMaterial color={leather} roughness={0.62} />
    </T.Mesh>
    <T.Mesh position={[width / 2, BOARD / 2 + 0.0002, 0]} rotation.x={flat}>
      <T.PlaneGeometry args={[width, height]} />
      <T.MeshStandardMaterial map={cover} bumpMap={relief} bumpScale={2.2} roughness={0.55} />
    </T.Mesh>
    <!-- The inside of the cover, turned over so it reads the right way up once the cover lies open. -->
    <T.Group rotation.z={Math.PI}>
      <T.Mesh position={[-width / 2, BOARD / 2 + 0.0002, 0]} rotation.x={flat}>
        <T.PlaneGeometry args={[width - 0.004, height - 0.006]} />
        <T.MeshStandardMaterial map={bearer} roughness={0.92} />
      </T.Mesh>
    </T.Group>
  </T.Group>
</T.Group>
