<script lang="ts">
  import { T } from "@threlte/core";
  import { rad } from "../three.ts";

  type Props = { position: [number, number, number]; turn: number; wax: string; paper: string };
  let { position, turn, wax, paper }: Props = $props();

  const RADIUS = 0.0052;
  const BODY = 0.13;
  const WRAP = 0.016;
  const POINT = 0.008;
</script>

<!-- The pencil that made the marks on the map, left where it was last put down. -->
<T.Group position={[position[0], position[1] + RADIUS, position[2]]} rotation.y={rad(turn)}>
  <T.Mesh rotation.z={Math.PI / 2} castShadow>
    <T.CylinderGeometry args={[RADIUS, RADIUS, BODY, 6]} />
    <T.MeshStandardMaterial color={wax} roughness={0.42} flatShading />
  </T.Mesh>
  <T.Mesh position.x={-BODY / 2 - WRAP / 2} rotation.z={Math.PI / 2} castShadow>
    <T.CylinderGeometry args={[RADIUS * 0.5, RADIUS * 0.94, WRAP, 16]} />
    <T.MeshStandardMaterial color={paper} roughness={0.95} />
  </T.Mesh>
  <T.Mesh position.x={-BODY / 2 - WRAP - POINT / 2} rotation.z={Math.PI / 2}>
    <T.CylinderGeometry args={[RADIUS * 0.12, RADIUS * 0.5, POINT, 12]} />
    <T.MeshStandardMaterial color={wax} roughness={0.7} />
  </T.Mesh>
</T.Group>
