<script lang="ts">
  import type { Group } from "three";
  import { T } from "@threlte/core";
  import { miniatures, type MiniatureId } from "#lib/pieces/inventory.ts";
  import { tag3D } from "../feedback3d.ts";
  import PieceBeacon from "./PieceBeacon.svelte";
  import ThreatMarker from "./ThreatMarker.svelte";
  import { CUBE_BADGE_WIDTH, CUBE_FACE_WIDTH, type PieceKit } from "./pieceKit.ts";

  let { kit, id, cubeCount = 0, highlighted = false, ghost = false, onhoverchange }: {
    kit: PieceKit;
    id: MiniatureId;
    cubeCount?: number;
    highlighted?: boolean;
    ghost?: boolean;
    onhoverchange?: (over: boolean) => void;
  } = $props();

  const piece = $derived(miniatures[id]);
  const palette = $derived(kit.palette);
  const object = $derived.by(() => {
    const { templates } = kit;
    switch (piece.kind) {
      case "agent": return templates.agent.object.clone(true);
      case "van": return templates.van[piece.affiliation].object.clone(true);
      case "safehouse": return templates.safePerm.object.clone(true);
      case "temporary": return templates.safeTemp.object.clone(true);
      case "satellite": return templates.satellite.object.clone(true);
      case "surveillance": return kit.surveillanceEye.clone(true);
    }
  });
  let source = $state<Group>();
  let template = $state.raw<Group>();
  $effect(() => {
    if (ghost && source) template = kit.outlineTemplate(id, source);
  });
  const outline = $derived(ghost && template?.clone());
</script>

{#if outline}
  <T is={outline} dispose={false} />
{/if}
<T.Group bind:ref={source} visible={!ghost}>

{#if piece.kind === "agent"}
  <T.Group scale={0.85} rotation.y={-0.2}>
    <T.Mesh position.y={0.0005} castShadow receiveShadow>
      <T.CylinderGeometry args={[0.0068, 0.0072, 0.001, 24]} />
      <T.MeshStandardMaterial color={palette.stampDeep} roughness={0.42} />
    </T.Mesh>
    <T.Mesh position.y={0.0011} rotation.x={Math.PI / 2}>
      <T.TorusGeometry args={[0.0067, 0.00045, 8, 24]} />
      <T.MeshStandardMaterial color={palette.foil} roughness={0.26} metalness={0.78} />
    </T.Mesh>
    <T is={object!} dispose={false} />
  </T.Group>
{:else if piece.kind === "van"}
  <T.Group scale={1.06}>
    <T is={object!} dispose={false} />
    <T.Mesh position={[-0.002, 0.0199, 0]} rotation.x={-Math.PI / 2}>
      <T.CircleGeometry args={[0.0075, 28]} />
      <T.MeshBasicMaterial map={kit.vanBadges[piece.affiliation]} toneMapped={false} />
    </T.Mesh>
  </T.Group>
{:else if piece.kind === "safehouse" || piece.kind === "temporary"}
  <T.Group rotation.y={-0.45} scale={1.07}><T is={object!} dispose={false} /></T.Group>
{:else if piece.kind === "satellite"}
  <T.Group rotation={[0.24, 0, -0.18]} scale={1.15}><T is={object!} dispose={false} /></T.Group>
{:else if piece.kind === "surveillance"}
  <T.Group
    userData={tag3D("SurveillanceEye", "src/lib/scene/parts/Miniature.svelte", () => ({ highlighted }))}
    onpointerenter={(event) => {
      event.stopPropagation();
      onhoverchange?.(true);
    }}
    onpointerleave={() => onhoverchange?.(false)}
  >
    <T is={object!} dispose={false} />
    {#if highlighted && !onhoverchange}<PieceBeacon radius={0.0063} />{/if}
  </T.Group>
{:else if piece.kind === "cube"}
  {const face = $derived(cubeCount ? CUBE_BADGE_WIDTH : CUBE_FACE_WIDTH)}
  {#if highlighted && !onhoverchange}<PieceBeacon radius={face / 2} shape="box" />{/if}
  <T.Mesh position.y={piece.height} castShadow receiveShadow>
    <T is={kit.medusaCubeGeo} dispose={false} />
    <T.MeshStandardMaterial
      color={palette.medusa} emissive={palette.medusa} emissiveIntensity={0.12}
      roughness={0.22} metalness={0.08}
    />
  </T.Mesh>
  <T.Mesh position.y={piece.height * 2 + (cubeCount ? 0.0007 : 0)} rotation.x={-Math.PI / 2}>
    <T.PlaneGeometry args={[face, face]} />
    <T.MeshBasicMaterial map={kit.cubeFaces[cubeCount]} alphaTest={0.5} polygonOffset polygonOffsetUnits={-2} toneMapped={false} />
  </T.Mesh>
{:else if piece.kind === "center" || piece.kind === "bugged"}
  <T.Mesh position.y={0.0045} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.006, 0.0095, 0.009, 6]} />
    <T.MeshStandardMaterial color={palette.stampDeep} roughness={0.42} metalness={0.28} />
  </T.Mesh>
  {#if piece.kind === "bugged"}
    <T.Mesh position.y={0.0101} castShadow>
      <T.CylinderGeometry args={[0.004, 0.004, 0.0022, 16]} />
      <T.MeshStandardMaterial color={palette.foil} emissive={palette.attention} emissiveIntensity={0.38} metalness={0.82} roughness={0.2} />
    </T.Mesh>
  {/if}
{:else if piece.kind === "symptom"}
  <T.Mesh position.y={piece.height} castShadow receiveShadow>
    <T.BoxGeometry args={[0.015, 0.002, 0.02]} />
    <T.MeshStandardMaterial color={palette.margin} />
  </T.Mesh>
  <T.Mesh position.y={0.00205} rotation.x={-Math.PI / 2}>
    <T.PlaneGeometry args={[0.014, 0.019]} />
    <T.MeshBasicMaterial map={kit.symptomFace} toneMapped={false} />
  </T.Mesh>
{:else if piece.kind === "threat"}
  <ThreatMarker {palette} />
{:else if piece.kind === "checkpoint"}
  <T.Mesh position.y={0.0035} castShadow receiveShadow>
    <T.BoxGeometry args={[0.022, 0.007, 0.0055]} />
    <T.MeshStandardMaterial color={palette.steel} metalness={0.62} roughness={0.34} />
  </T.Mesh>
  <T.Mesh position.y={0.0073}>
    <T.BoxGeometry args={[0.018, 0.0018, 0.0058]} />
    <T.MeshStandardMaterial color={palette.stamp} roughness={0.4} />
  </T.Mesh>
  <T.Mesh position.y={0.00824} rotation.x={-Math.PI / 2}>
    <T.CircleGeometry args={[0.005, 28]} />
    <T.MeshStandardMaterial map={kit.discs.checkpoint} />
  </T.Mesh>
{:else}
  {const size = $derived(piece.kind === "pursuit" ? 1.32 : 1)}
  {const sides = $derived(piece.kind === "outbreak" ? 8 : 28)}
  {const color = $derived(piece.kind === "incident" ? palette.stamp : piece.kind === "outbreak" ? palette.medusa : palette.foil)}
  <T.Mesh position.y={0.0015} castShadow receiveShadow>
    <T.CylinderGeometry args={[0.0076 * size, 0.008 * size, 0.003, sides]} />
    <T.MeshStandardMaterial {color} roughness={0.3} metalness={0.22} />
  </T.Mesh>
  <T.Mesh position.y={0.00305} rotation.x={-Math.PI / 2}>
    <T.CircleGeometry args={[0.0075 * size, sides]} />
    {#if piece.kind === "outbreak" || piece.kind === "pursuit"}
      <T.MeshBasicMaterial map={kit.discs[piece.kind]} toneMapped={false} />
    {:else}
      <T.MeshStandardMaterial map={kit.discs[piece.kind]} roughness={0.46} />
    {/if}
  </T.Mesh>
{/if}
</T.Group>
