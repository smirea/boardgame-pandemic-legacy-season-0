<script module lang="ts">
  import { BoxGeometry, PlaneGeometry } from "three";
  import { CARD_SIZE } from "../layout.ts";
  import { CARD_THICKNESS as STOCK } from "../table.svelte.ts";

  const cardBodyGeo = new BoxGeometry(CARD_SIZE.width, STOCK * 0.82, CARD_SIZE.height);
  const cardFaceGeo = new PlaneGeometry(CARD_SIZE.width, CARD_SIZE.height);
</script>

<script lang="ts">
  import { T } from "@threlte/core";
  import type { Texture } from "three";
  import type { Channels } from "#lib/motion/sequence.ts";
  import type { Feedback3DTag } from "../feedback3d.ts";
  import { rad } from "../three.ts";

  type Props = {
    pose: Channels;
    face: Texture;
    back: Texture;
    edge: string;
    glow: string;
    feedbackTag?: Feedback3DTag;
    onpick: () => void;
    onhot: (hot: boolean) => void;
  };
  let { pose, face, back, edge, glow, feedbackTag, onpick, onhot }: Props = $props();

  const flat = -Math.PI / 2;

  // The lamp is aimed at the desk, so a card lifted to the lens would go dark just as it is meant to be read.
  // Its face brightens with height instead, as paper does when it is tilted up into the light.
  const lift = $derived(Math.min(1, Math.max(0, (pose.y! - 0.04) / 0.5)) * 0.9);
</script>

<T.Group
  position={[pose.x!, pose.y!, pose.z!]}
  rotation={[rad(pose.rx!), rad(pose.ry!), rad(pose.rz!)]}
  userData={feedbackTag ? { feedback: feedbackTag } : {}}
  onclick={(event) => {
    event.stopPropagation();
    onpick();
  }}
  onpointerenter={() => onhot(true)}
  onpointerleave={() => onhot(false)}
>
  <T.Mesh castShadow={pose.y! < 0.2}>
    <T is={cardBodyGeo} dispose={false} />
    <T.MeshStandardMaterial color={edge} roughness={0.9} />
  </T.Mesh>
  <T.Mesh position.y={STOCK * 0.48} rotation.x={flat} receiveShadow>
    <T is={cardFaceGeo} dispose={false} />
    <T.MeshStandardMaterial map={face} roughness={0.8} emissive={glow} emissiveMap={face} emissiveIntensity={lift} />
  </T.Mesh>
  <T.Group rotation.z={Math.PI}>
    <T.Mesh position.y={STOCK * 0.48} rotation.x={flat} receiveShadow>
      <T is={cardFaceGeo} dispose={false} />
      <T.MeshStandardMaterial map={back} roughness={0.6} />
    </T.Mesh>
  </T.Group>
</T.Group>
